import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { NativeError } from './native-error.mjs';

const messages = {
  400: 'Controlla i dati inseriti.',
  401: 'Accesso o credenziali non validi.',
  403: 'Permessi insufficienti.',
  404: 'Elemento non trovato.',
  409: 'Dati già presenti o aggiornati altrove.',
  429: 'Limite temporaneo raggiunto. Riprova più tardi.'
};
const sessionDays = 30;
const fail = (status, message) => new NativeError(status, message ?? messages[status] ?? 'Servizio Studio55 temporaneamente non disponibile.');
const hash = value => createHash('sha256').update(value).digest('hex');
const quoteList = values => 'in.(' + values.map(value => '"' + String(value).replace(/"/g, '') + '"').join(',') + ')';

// Appwrite-compatible client over Supabase: PostgREST for rows, teams and
// sessions in Postgres, Supabase Auth (GoTrue) for passwords and account
// creation. Only the Worker holds the service key.
export function supabaseBackend(bindings, { session, jwt, diagnostics } = {}) {
  const base = (bindings.SUPABASE_URL ?? '').replace(/\/$/, '');
  const key = bindings.SUPABASE_SERVICE_KEY ?? '';
  if (!base || !key) throw new NativeError(503, 'Servizio Studio55 non disponibile.');
  const rest = base + '/rest/v1';
  const auth = base + '/auth/v1';

  async function http(url, { method = 'GET', body, headers = {}, allow = [], dependency = 'tables' } = {}) {
    let response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          apikey: key,
          authorization: 'Bearer ' + key,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'manual',
        signal: AbortSignal.timeout(8500)
      });
    } catch (error) {
      diagnostics?.dependencyFailure?.(dependency);
      throw fail(503, 'Servizio Studio55 temporaneamente non disponibile.' + (error?.message ? ' (' + String(error.message).slice(0, 140) + ')' : ''));
    }
    if (!response.ok && !allow.includes(response.status)) {
      if (response.status >= 500 || response.status === 429) diagnostics?.dependencyFailure?.(dependency, response.status);
      throw fail(response.status);
    }
    return response;
  }
  async function json(url, options) {
    const response = await http(url, options);
    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  async function sessionUser() {
    if (jwt) {
      const response = await http(auth + '/user', { headers: { authorization: 'Bearer ' + jwt }, allow: [401, 403], dependency: 'auth' });
      if (!response.ok) throw fail(401);
      const user = await response.json();
      return { $id: user.id, name: user.user_metadata?.name ?? user.name ?? '', email: user.email ?? '' };
    }
    if (!session) throw fail(401);
    const rows = await json(rest + '/studio_sessions?token_hash=eq.' + hash(session) +
      '&expires_at=gt.' + encodeURIComponent(new Date().toISOString()) + '&select=*&limit=1');
    if (!Array.isArray(rows) || !rows.length) throw fail(401);
    return { $id: rows[0].user_id, name: rows[0].name ?? '', email: rows[0].email };
  }

  async function signIn(data) {
    const response = await http(auth + '/token?grant_type=password', {
      method: 'POST', body: { email: data.email, password: data.password }, allow: [400, 401, 422], dependency: 'auth'
    });
    if (!response.ok) throw fail(401);
    const token = await response.json();
    const user = token.user ?? {};
    if (!user.id) throw fail(503, 'Risposta di accesso senza utente.');
    const secret = randomBytes(32).toString('hex');
    const expire = new Date(Date.now() + sessionDays * 86400000).toISOString();
    await http(rest + '/studio_sessions', {
      method: 'POST',
      body: { token_hash: hash(secret), user_id: user.id, email: user.email ?? data.email, name: user.user_metadata?.name ?? '', expires_at: expire }
    });
    return { secret, expire };
  }

  async function createAccount(data) {
    const response = await http(auth + '/admin/users', {
      method: 'POST',
      body: { email: data.email, password: data.password, email_confirm: true, user_metadata: { name: data.name ?? '' } },
      allow: [400, 422],
      dependency: 'auth'
    });
    if (response.status === 422) throw fail(409);
    if (response.status === 400) throw fail(400);
    const user = await response.json();
    return { $id: user.id, name: data.name ?? '', email: user.email ?? data.email };
  }

  async function logout() {
    if (session) await http(rest + '/studio_sessions?token_hash=eq.' + hash(session), { method: 'DELETE' });
    return null;
  }

  async function recovery(data, method) {
    if (method === 'POST') {
      const email = typeof data?.email === 'string' ? data.email : '';
      await http(auth + '/recover', { method: 'POST', body: { email }, allow: [400, 404, 422], dependency: 'auth' });
      return {};
    }
    throw fail(400, 'Apri il collegamento ricevuto via email per impostare la password.');
  }

  async function requireUser() {
    try {
      return await sessionUser();
    } catch {
      throw fail(401);
    }
  }

  function membershipJSON(row) {
    return {
      $id: row.id,
      userId: row.user_id ?? '',
      userName: row.name ?? row.email ?? '',
      userEmail: row.email,
      roles: row.roles ?? [],
      confirm: Boolean(row.confirm),
      joined: row.created_at
    };
  }

  async function teamList(search) {
    const me = await requireUser();
    let limit = 50;
    for (const value of search.getAll('queries[]')) {
      const query = JSON.parse(value);
      if (query.method === 'limit') limit = Math.max(1, Math.min(100, Number(query.values?.[0]) || 50));
      else if (query.method !== 'equal') throw fail(400);
    }
    const params = new URLSearchParams({ user_id: 'eq.' + me.$id, confirm: 'is.true', select: 'team_id' });
    const memberships = await json(rest + '/studio_memberships?' + params);
    const ids = [...new Set((memberships ?? []).map(item => item.team_id))];
    if (!ids.length) return { total: 0, teams: [] };
    const list = new URLSearchParams({ id: quoteList(ids), select: '*', limit: String(limit) });
    const teams = await json(rest + '/studio_teams?' + list);
    return { total: ids.length, teams: (teams ?? []).map(team => ({ $id: team.id, name: team.name })) };
  }

  async function teamGet(teamId, missing) {
    const me = await requireUser();
    const teams = await json(rest + '/studio_teams?id=eq.' + encodeURIComponent(teamId) + '&select=*&limit=1');
    if (!teams?.length) {
      if (missing) return null;
      throw fail(404);
    }
    const member = await json(rest + '/studio_memberships?team_id=eq.' + encodeURIComponent(teamId) +
      '&user_id=eq.' + encodeURIComponent(me.$id) + '&confirm=is.true&select=id&limit=1');
    if (!member?.length) {
      if (missing) return null;
      throw fail(404);
    }
    return { $id: teams[0].id, name: teams[0].name };
  }

  async function teamCreate(data) {
    const me = await requireUser();
    const response = await http(rest + '/studio_teams', {
      method: 'POST', body: { id: data.teamId, name: data.name }, headers: { prefer: 'return=representation' }, allow: [409]
    });
    if (response.status === 409) throw fail(409);
    await http(rest + '/studio_memberships', {
      method: 'POST',
      body: { id: randomUUID(), team_id: data.teamId, user_id: me.$id, email: me.email, name: me.name, roles: ['owner'], confirm: true }
    });
    return { $id: data.teamId, name: data.name };
  }

  async function memberships(teamId, search) {
    const me = await requireUser();
    const member = await json(rest + '/studio_memberships?team_id=eq.' + encodeURIComponent(teamId) +
      '&user_id=eq.' + encodeURIComponent(me.$id) + '&confirm=is.true&select=id&limit=1');
    if (!member?.length) throw fail(403);
    const params = new URLSearchParams({ team_id: 'eq.' + teamId, select: '*' });
    let limit = 50;
    for (const value of search.getAll('queries[]')) {
      const query = JSON.parse(value);
      if (query.method === 'equal' && query.attribute === 'userId') params.set('user_id', 'eq.' + String(query.values?.[0] ?? ''));
      else if (query.method === 'limit') limit = Math.max(1, Math.min(100, Number(query.values?.[0]) || 50));
      else if (query.method !== 'equal') throw fail(400);
    }
    params.set('limit', String(limit));
    const rows = await json(rest + '/studio_memberships?' + params);
    return { total: (rows ?? []).length, memberships: (rows ?? []).map(membershipJSON) };
  }

  async function membershipGet(teamId, membershipId, missing) {
    const rows = await json(rest + '/studio_memberships?team_id=eq.' + encodeURIComponent(teamId) +
      '&id=eq.' + encodeURIComponent(membershipId) + '&select=*&limit=1');
    if (!rows?.length) {
      if (missing) return null;
      throw fail(404);
    }
    return membershipJSON(rows[0]);
  }

  async function membershipCreate(teamId, data) {
    const response = await http(rest + '/studio_memberships', {
      method: 'POST',
      body: {
        id: randomUUID(),
        team_id: teamId,
        email: String(data.email ?? '').toLowerCase(),
        roles: Array.isArray(data.roles) ? data.roles : ['viewer'],
        confirm: false,
        secret: randomBytes(24).toString('hex')
      },
      allow: [409]
    });
    if (response.status === 409) throw fail(409);
    return {};
  }

  async function membershipPatch(teamId, membershipId, data) {
    const body = {};
    if (Array.isArray(data.roles)) body.roles = data.roles;
    const response = await http(rest + '/studio_memberships?team_id=eq.' + encodeURIComponent(teamId) +
      '&id=eq.' + encodeURIComponent(membershipId), { method: 'PATCH', body, headers: { prefer: 'return=representation' } });
    const rows = await response.json();
    if (!rows.length) throw fail(404);
    return membershipJSON(rows[0]);
  }

  async function membershipDelete(teamId, membershipId) {
    await http(rest + '/studio_memberships?team_id=eq.' + encodeURIComponent(teamId) + '&id=eq.' + encodeURIComponent(membershipId), { method: 'DELETE' });
    return {};
  }

  async function membershipStatus(teamId, membershipId, data) {
    const rows = await json(rest + '/studio_memberships?team_id=eq.' + encodeURIComponent(teamId) +
      '&id=eq.' + encodeURIComponent(membershipId) + '&select=*&limit=1');
    if (!rows?.length) throw fail(404);
    if (rows[0].secret && data?.secret && rows[0].secret !== data.secret) throw fail(400, 'Invito non valido.');
    await http(rest + '/studio_memberships?team_id=eq.' + encodeURIComponent(teamId) + '&id=eq.' + encodeURIComponent(membershipId), {
      method: 'PATCH', body: { user_id: data.userId, confirm: true, secret: null }
    });
    return {};
  }

  function rowJSON(record) {
    return {
      $id: record.id,
      $createdAt: record.created_at,
      $updatedAt: record.updated_at,
      $permissions: [],
      $databaseId: 'studio55-mirror',
      $tableId: record.kind,
      ...(record.studio === null || record.studio === undefined ? {} : { studio: record.studio }),
      payload: record.payload
    };
  }

  async function listRows(kind, search) {
    const params = new URLSearchParams({ kind: 'eq.' + kind, select: '*' });
    let ids = null, studio = null, limit = 100, offset = 0, order = 'id.asc', cursor = null;
    for (const value of search.getAll('queries[]')) {
      let query;
      try { query = JSON.parse(value); } catch { throw fail(400); }
      if (query.method === 'equal' && query.attribute === '$id' && Array.isArray(query.values)) ids = query.values.map(String);
      else if (query.method === 'equal' && query.attribute === 'studio' && Array.isArray(query.values)) studio = String(query.values[0]);
      else if (query.method === 'limit' && Array.isArray(query.values)) limit = Math.max(1, Math.min(500, Number(query.values[0]) || 100));
      else if (query.method === 'offset' && Array.isArray(query.values)) offset = Math.max(0, Number(query.values[0]) || 0);
      else if (query.method === 'orderDesc' && query.attribute === '$createdAt') order = 'created_at.desc,id.desc';
      else if (query.method === 'cursorAfter' && Array.isArray(query.values)) cursor = String(query.values[0]);
      else throw fail(400);
    }
    if (ids) {
      if (!ids.length) return { total: 0, rows: [] };
      params.set('id', quoteList(ids));
    }
    if (studio !== null) params.set('studio', 'eq.' + studio);
    if (cursor) {
      if (order === 'id.asc') params.set('id', 'gt.' + cursor);
      else {
        const found = await json(rest + '/studio_rows?kind=eq.' + encodeURIComponent(kind) + '&id=eq.' + encodeURIComponent(cursor) + '&select=created_at&limit=1');
        if (found?.length) {
          const stamp = '"' + found[0].created_at + '"';
          params.set('or', '(created_at.lt.' + stamp + ',and(created_at.eq.' + stamp + ',id.lt.' + cursor + '))');
        }
      }
    }
    params.set('order', order);
    params.set('limit', String(limit));
    if (offset) params.set('offset', String(offset));
    const response = await http(rest + '/studio_rows?' + params, { headers: { prefer: 'count=exact' } });
    const data = await response.json();
    const range = response.headers.get('content-range') ?? '';
    const parsed = range.includes('/') ? Number(range.split('/')[1]) : NaN;
    return { total: Number.isFinite(parsed) ? parsed : data.length, rows: data.map(rowJSON) };
  }

  async function getRow(kind, id, missing) {
    const rows = await json(rest + '/studio_rows?kind=eq.' + encodeURIComponent(kind) + '&id=eq.' + encodeURIComponent(id) + '&select=*&limit=1');
    if (!rows?.length) {
      if (missing) return null;
      throw fail(404);
    }
    return rowJSON(rows[0]);
  }

  async function insertRow(kind, id, data) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id)) throw fail(400);
    if (typeof data?.payload !== 'string') throw fail(400);
    const record = { kind, id, payload: data.payload };
    if (Object.hasOwn(data, 'studio')) record.studio = data.studio;
    const response = await http(rest + '/studio_rows', { method: 'POST', body: record, headers: { prefer: 'return=representation' }, allow: [409] });
    if (response.status === 409) throw fail(409);
    const [saved] = await response.json();
    return rowJSON(saved);
  }

  async function patchRow(kind, id, data) {
    const body = {};
    if (Object.hasOwn(data, 'payload')) body.payload = data.payload;
    if (Object.hasOwn(data, 'studio')) body.studio = data.studio;
    if (!Object.keys(body).length) throw fail(400);
    const response = await http(rest + '/studio_rows?kind=eq.' + encodeURIComponent(kind) + '&id=eq.' + encodeURIComponent(id), {
      method: 'PATCH', body, headers: { prefer: 'return=representation' }
    });
    const rows = await response.json();
    if (!rows.length) throw fail(404);
    return rowJSON(rows[0]);
  }

  async function upsertRow(kind, id, data) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id)) throw fail(400);
    if (typeof data?.payload !== 'string') throw fail(400);
    const record = { kind, id, payload: data.payload };
    if (Object.hasOwn(data, 'studio')) record.studio = data.studio;
    const response = await http(rest + '/studio_rows?on_conflict=kind,id', {
      method: 'POST', body: record, headers: { prefer: 'resolution=merge-duplicates,return=representation' }
    });
    const [saved] = await response.json();
    return rowJSON(saved);
  }

  async function deleteRow(kind, id, missing) {
    const response = await http(rest + '/studio_rows?kind=eq.' + encodeURIComponent(kind) + '&id=eq.' + encodeURIComponent(id), {
      method: 'DELETE', headers: { prefer: 'return=representation' }
    });
    const rows = await response.json();
    if (!rows.length && !missing) throw fail(404);
    return null;
  }

  async function txCreate(ttl) {
    const id = await json(rest + '/rpc/studio_tx_create', { method: 'POST', body: { p_ttl: Number.isInteger(ttl) ? ttl : 60 } });
    if (typeof id !== 'string') throw fail(503);
    return { $id: id };
  }

  async function txStage(kind, id, envelope) {
    const fields = envelope.data ?? {};
    await http(rest + '/rpc/studio_tx_stage', {
      method: 'POST',
      body: {
        p_tx: envelope.transactionId,
        p_kind: kind,
        p_id: id,
        p_payload: Object.hasOwn(fields, 'payload') ? fields.payload : null,
        p_studio: Object.hasOwn(fields, 'studio') ? fields.studio : null
      }
    });
    return {};
  }

  async function txFinish(transactionId, data) {
    if (data.rollback === true) {
      await http(rest + '/rpc/studio_tx_rollback', { method: 'POST', body: { p_tx: transactionId } });
      return {};
    }
    const committed = await json(rest + '/rpc/studio_tx_commit', { method: 'POST', body: { p_tx: transactionId } });
    if (committed !== true) throw fail(409);
    return {};
  }

  return async function client(path, { method = 'GET', data, missing = false } = {}) {
    const url = new URL(path, 'https://studio55.local');
    const pathname = url.pathname;
    if (pathname === '/account') {
      if (method === 'GET') return sessionUser();
      if (method === 'POST') return createAccount(data ?? {});
      throw fail(404);
    }
    if (pathname === '/account/sessions/email' && method === 'POST') return signIn(data ?? {});
    if (pathname === '/account/sessions/current' && method === 'DELETE') return logout();
    if (pathname === '/account/recovery') return recovery(data, method);
    if (pathname === '/teams') {
      if (method === 'GET') return teamList(url.searchParams);
      if (method === 'POST') return teamCreate(data ?? {});
      throw fail(404);
    }
    const memberMatch = /^\/teams\/([^/]+)\/memberships(?:\/([^/]+))?(\/status)?$/.exec(pathname);
    if (memberMatch) {
      const teamId = decodeURIComponent(memberMatch[1]);
      const membershipId = memberMatch[2] ? decodeURIComponent(memberMatch[2]) : null;
      if (!membershipId) {
        if (method === 'GET') return memberships(teamId, url.searchParams);
        if (method === 'POST') return membershipCreate(teamId, data ?? {});
        throw fail(404);
      }
      if (memberMatch[3] === '/status' && method === 'PATCH') return membershipStatus(teamId, membershipId, data ?? {});
      if (method === 'GET') return membershipGet(teamId, membershipId, missing);
      if (method === 'PATCH') return membershipPatch(teamId, membershipId, data ?? {});
      if (method === 'DELETE') return membershipDelete(teamId, membershipId);
      throw fail(404);
    }
    const teamMatch = /^\/teams\/([^/]+)$/.exec(pathname);
    if (teamMatch && method === 'GET') return teamGet(decodeURIComponent(teamMatch[1]), missing);
    const txMatch = /^\/tablesdb\/transactions(?:\/([^/]+))?$/.exec(pathname);
    if (txMatch) {
      if (!txMatch[1] && method === 'POST') return txCreate(data?.ttl);
      if (txMatch[1] && method === 'PATCH') return txFinish(decodeURIComponent(txMatch[1]), data ?? {});
      throw fail(404);
    }
    const rowsMatch = /^\/tablesdb\/[^/]+\/tables\/([^/]+)\/rows(?:\/([^/]+))?$/.exec(pathname);
    if (rowsMatch) {
      const kind = decodeURIComponent(rowsMatch[1]);
      const id = rowsMatch[2] ? decodeURIComponent(rowsMatch[2]) : null;
      if (!id) {
        if (method === 'GET') return listRows(kind, url.searchParams);
        if (method === 'POST') return insertRow(kind, data?.rowId, data?.data ?? {});
        throw fail(404);
      }
      if (method === 'GET') return getRow(kind, id, missing);
      if (method === 'PATCH') return data?.transactionId ? txStage(kind, id, data) : patchRow(kind, id, data?.data ?? {});
      if (method === 'PUT') return upsertRow(kind, id, data?.data ?? {});
      if (method === 'DELETE') return deleteRow(kind, id, missing);
      throw fail(404);
    }
    throw fail(404);
  };
}
