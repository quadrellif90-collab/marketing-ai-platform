import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_PUBLISHABLE_KEY:'test'};
const req=(path,init)=>worker.fetch(new Request('https://studio.example'+path,init),env);
test('health and public shell do not expose credentials',async()=>{const r=await req('/health');assert.equal(r.status,200);assert.equal((await r.json()).status,'ok');const h=await req('/');assert.equal(h.status,200);assert.match(h.headers.get('content-security-policy'),/default-src 'none'/);assert.doesNotMatch(await h.text(),/SUPABASE_SERVICE_ROLE/);});
test('public config contains publishable key only',async()=>{const r=await req('/config');assert.deepEqual(await r.json(),{url:env.SUPABASE_URL,key:'test'});});
test('MCP rejects missing token and unknown routes',async()=>{assert.equal((await req('/mcp',{method:'POST',body:'{}'})).status,401);assert.equal((await req('/missing')).status,404);});
test('MCP validates token and does not expose contacts',async()=>{const f=globalThis.fetch;globalThis.fetch=async (url,options)=>{assert.match(String(url),/auth\/v1\/user/);assert.equal(options.headers.Authorization,'Bearer valid');return Response.json({id:'u'});};try{const r=await req('/mcp',{method:'POST',headers:{Authorization:'Bearer valid'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})});const j=await r.json();assert.deepEqual(j.result.tools.map(t=>t.name),['list_workspaces','list_campaigns']);}finally{globalThis.fetch=f;}});

test('PWA advertises installable icons and an offline shell', async () => {
  const manifest = await (await req('/manifest.webmanifest')).json();
  assert.equal(manifest.display, 'standalone');
  for (const {src, sizes} of manifest.icons) {
    const icon = await req(src);
    assert.equal(icon.headers.get('content-type'), 'image/png');
    const data = Buffer.from(await icon.arrayBuffer());
    const size = Number(sizes.split('x')[0]);
    assert.equal(data.readUInt32BE(16), size);
    assert.equal(data.readUInt32BE(20), size);
  }
  assert.match(await (await req('/sw.js')).text(), /Connessione assente/);
});

test('public campaigns use the anonymous key and escape stored content', async t => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(url).searchParams.get('workspace_slug'), 'eq.example');
    assert.equal(init.headers.apikey, 'test');
    assert.equal(init.headers.Authorization, undefined);
    return Response.json([{title:'<script>alert(1)</script>',body:'A & B'}]);
  });
  const result = await req('/p/example', {headers:{Authorization:'Bearer private-session'}});
  assert.equal(result.status, 200);
  assert.match(result.headers.get('content-security-policy'), /default-src 'none'/);
  const html = await result.text();
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /A &amp; B/);
  assert.doesNotMatch(html, /<script/);
});

const workspace = '10000000-0000-4000-8000-000000000001';
const aiRequest = (provider, overrides = {}) => req('/api/ai',{
  method:'POST',headers:{Authorization:'Bearer valid','content-type':'application/json'},
  body:JSON.stringify({workspace_id:workspace,provider,prompt:'Campagna di apertura',...overrides})
});

test('AI requires authentication, a permitted provider, and a bounded request', async () => {
  assert.equal((await req('/api/ai')).status,401);
  assert.equal((await aiRequest('paid-model')).status,400);
  assert.equal((await aiRequest('manual',{prompt:'x'.repeat(8100)})).status,413);
});

test('AI denies a workspace without editor access and offers an authorized manual template', async t => {
  let role = 'viewer';
  t.mock.method(globalThis,'fetch',async (url, init) => {
    assert.match(url,/workspace_access$/);
    assert.equal(init.headers.Authorization,'Bearer valid');
    assert.deepEqual(JSON.parse(init.body),{target:workspace});
    return Response.json(role);
  });
  assert.equal((await aiRequest('manual')).status,403);
  role = 'editor';
  const fallback = await aiRequest('manual');
  assert.equal(fallback.status,200);
  assert.equal((await fallback.json()).provider,'manual');
});

test('a provider runs only after a successful reservation and returns a bounded draft', async t => {
  let quota = false;
  let providerCalls = 0;
  t.mock.method(globalThis,'fetch',async (url, init) => {
    if (url.endsWith('reserve_ai_request')) {
      assert.deepEqual(JSON.parse(init.body),{target:workspace});
      return Response.json(quota);
    }
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    const data = JSON.parse(init.body);
    assert.equal(data.model,'openrouter/free');
    assert.equal(data.max_tokens,512);
    assert.equal(init.redirect,'error');
    providerCalls++;
    return Response.json({choices:[{message:{content:'Bozza verificata'}}]});
  });
  const request = () => worker.fetch(new Request('https://studio.example/api/ai',{
    method:'POST',headers:{Authorization:'Bearer valid'},body:JSON.stringify({workspace_id:workspace,prompt:'Titolo',provider:'openrouter'})
  }),{...env,OPENROUTER_API_KEY:'fake-provider-key'});
  assert.equal((await request()).status,429);
  assert.equal(providerCalls,0);
  quota = true;
  assert.deepEqual(await (await request()).json(),{provider:'openrouter',draft:'Bozza verificata'});
  assert.equal(providerCalls,1);
});
