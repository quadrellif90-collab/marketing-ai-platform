import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { nativeStudio } from '../src/studio-native.mjs';

const origin = 'https://studio55-cloud.example.workers.dev';
const env = { SUPABASE_URL: 'https://project.supabase.co', SUPABASE_SERVICE_KEY: 'service-key' };
const root = '/laboratorio/';
const request = (path, { method = 'GET', data, cookie } = {}) => nativeStudio(
  new Request(origin + root + path, {
    method,
    headers: { origin, ...(cookie ? { cookie: '__Host-studio55=' + cookie } : {}) },
    body: data === undefined ? undefined : JSON.stringify(data)
  }), env);

test('supabase studio signs in through Supabase Auth and lists the authorized companies', async t => {
  let sessionHash = '';
  let sessionCount = 0;
  t.mock.method(globalThis, 'fetch', (input, options = {}) => {
    const url = String(input);
    const method = options.method ?? 'GET';
    const json = (value, status = 200) => Response.json(value, { status });
    assert.equal(options.headers?.apikey, 'service-key');
    assert.equal(options.headers?.authorization, 'Bearer service-key');
    if (url === 'https://project.supabase.co/auth/v1/token?grant_type=password') {
      assert.equal(method, 'POST');
      assert.deepEqual(JSON.parse(options.body), { email: 'owner@example.invalid', password: 'password test' });
      return json({ user: { id: 'user-1', email: 'owner@example.invalid', user_metadata: { name: 'Titolare' } } });
    }
    if (url === 'https://project.supabase.co/rest/v1/studio_sessions' && method === 'POST') {
      const body = JSON.parse(options.body);
      assert.equal(body.user_id, 'user-1');
      assert.match(body.token_hash, /^[0-9a-f]{64}$/);
      sessionHash = body.token_hash;
      sessionCount++;
      return new Response(null, { status: 201 });
    }
    if (url.startsWith('https://project.supabase.co/rest/v1/studio_sessions?') && method === 'GET') {
      assert.ok(url.includes('token_hash=eq.' + sessionHash));
      return json([{ user_id: 'user-1', email: 'owner@example.invalid', name: 'Titolare' }]);
    }
    if (url.startsWith('https://project.supabase.co/rest/v1/studio_memberships?') && method === 'GET') {
      return json([{ team_id: 'team-1' }]);
    }
    if (url.startsWith('https://project.supabase.co/rest/v1/studio_teams?') && method === 'GET') {
      return json([{ id: 'team-1', name: 'Spiaggia 55 Bellaria' }]);
    }
    if (url.startsWith('https://project.supabase.co/rest/v1/studio_rows?') && method === 'GET') {
      assert.match(url, /kind=eq\.studio-workspaces/);
      assert.match(url, /id=in\.%28%22team-1%22%29/);
      return json([{
        id: 'team-1',
        kind: 'studio-workspaces',
        studio: null,
        payload: JSON.stringify({ name: 'Spiaggia 55 Bellaria', sector: 'Stabilimento balneare' }),
        created_at: '2026-12-10T09:46:37.214+00:00',
        updated_at: '2026-12-13T09:22:54.941+00:00'
      }]);
    }
    throw Error('Unexpected ' + method + ' ' + url);
  });

  const login = await request('api/auth/login', { method: 'POST', data: { email: 'owner@example.invalid', password: 'password test' } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie');
  const secret = /__Host-studio55=([^;]+);/.exec(cookie)?.[1];
  assert.ok(secret);
  assert.match(cookie, /; Secure; HttpOnly; SameSite=Lax/);
  assert.equal(sessionCount, 1);
  assert.equal(createHash('sha256').update(decodeURIComponent(secret)).digest('hex'), sessionHash);

  const me = await request('api/me', { cookie: decodeURIComponent(secret) });
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), { id: 'user-1', name: 'Titolare', email: 'owner@example.invalid' });

  const companies = await request('api/aziende', { cookie: decodeURIComponent(secret) });
  assert.equal(companies.status, 200);
  assert.deepEqual(await companies.json(), [{ id: 'team-1', name: 'Spiaggia 55 Bellaria', sector: 'Stabilimento balneare' }]);
});

test('supabase studio keeps versioned campaign updates inside a Postgres transaction', async t => {
  const secret = 'session-token';
  const row = {
    id: 'campaign-1',
    kind: 'studio-campaigns',
    studio: 'team-1',
    payload: JSON.stringify({ title: 'Bozza', status: 'draft', input: { brand: 'Spiaggia 55', offer: 'Settimana al mare', price: '279', list: '320', cost: '190', floor: '270', margin: '30', comparable: false } }),
    created_at: '2026-12-10T09:46:38.330+00:00',
    updated_at: '2026-12-13T09:22:54.941+00:00'
  };
  const rpc = [];
  t.mock.method(globalThis, 'fetch', (input, options = {}) => {
    const url = String(input);
    const method = options.method ?? 'GET';
    const json = (value, status = 200) => Response.json(value, { status });
    if (url.startsWith('https://project.supabase.co/rest/v1/studio_sessions?')) {
      return json([{ user_id: 'user-1', email: 'owner@example.invalid', name: 'Titolare' }]);
    }
    if (url.startsWith('https://project.supabase.co/rest/v1/studio_memberships?') && method === 'GET') {
      if (url.includes('select=id')) return json([{ id: 'membership-1' }]);
      return json([{ id: 'membership-1', team_id: 'team-1', user_id: 'user-1', email: 'owner@example.invalid', roles: ['owner'], confirm: true }]);
    }
    if (url.includes('kind=eq.studio-workspaces')) {
      return json([{
        id: 'team-1', kind: 'studio-workspaces', studio: null,
        payload: JSON.stringify({ name: 'Spiaggia 55 Bellaria', sector: 'Stabilimento balneare', catalog: [], archive: {} }),
        created_at: '2026-12-10T09:46:37.214+00:00', updated_at: '2026-12-13T09:22:54.941+00:00'
      }]);
    }
    if (url.includes('kind=eq.studio-campaigns') && method === 'GET') return json([row]);
    if (url === 'https://project.supabase.co/rest/v1/rpc/studio_tx_create' && method === 'POST') return json('tx-1');
    if (url === 'https://project.supabase.co/rest/v1/rpc/studio_tx_stage' && method === 'POST') {
      const body = JSON.parse(options.body);
      rpc.push(['stage', body.p_tx, body.p_kind, body.p_id]);
      return new Response(null, { status: 204 });
    }
    if (url === 'https://project.supabase.co/rest/v1/rpc/studio_tx_commit' && method === 'POST') {
      const body = JSON.parse(options.body);
      rpc.push(['commit', body.p_tx]);
      return json(true);
    }
    throw Error('Unexpected ' + method + ' ' + url);
  });
  const saved = await nativeStudio(new Request(origin + root + 'api/aziende/team-1/campagne/campaign-1', {
    method: 'PUT',
    headers: { origin, cookie: '__Host-studio55=' + secret },
    body: JSON.stringify({
      version: row.updated_at,
      status: 'draft',
      input: { brand: 'Spiaggia 55', offer: 'Settimana al mare', price: '279', list: '320', cost: '190', floor: '270', margin: '30', comparable: false },
      title: 'Bozza aggiornata',
      copy: 'Testo della bozza'
    })
  }), env);
  const body = await saved.json();
  assert.equal(saved.status, 200, JSON.stringify(body));
  assert.equal(body.id, 'campaign-1');
  assert.equal(body.updatedAt, row.updated_at);
  assert.deepEqual(rpc.map(entry => entry[0]), ['stage', 'commit']);
  assert.equal(rpc[0][1], 'tx-1');
  assert.equal(rpc[0][2], 'studio-campaigns');
  assert.equal(rpc[0][3], 'campaign-1');
});
