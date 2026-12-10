import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_PUBLISHABLE_KEY:'test'};
const req=(path,init)=>worker.fetch(new Request('https://studio.example'+path,init),env);
test('health and public shell do not expose credentials',async()=>{const r=await req('/health');assert.equal(r.status,200);assert.equal((await r.json()).status,'ok');const h=await req('/');assert.equal(h.status,200);assert.match(h.headers.get('content-security-policy'),/default-src 'none'/);assert.doesNotMatch(await h.text(),/SUPABASE_SERVICE_ROLE/);});
test('Studio55 advertises its canonical address while keeping the legacy PWA available',async()=>{
  const primary='https://studio55.example';
  const legacy={...env,STUDIO_PRIMARY_ORIGIN:primary,STUDIO_LEGACY_ADDRESS:'true'};
  const get=(path,bindings=legacy)=>worker.fetch(new Request('https://old.example'+path),bindings);
  const html=await (await get('/studio')).text();
  assert.match(html,/<title>Studio55 · Marketing AI Platform<\/title>/);
  assert.match(html,/<link rel="canonical" href="https:\/\/studio55.example\/studio">/);
  assert.match(html,/Apri Studio55/);
  assert.doesNotMatch(await (await get('/studio',{...legacy,STUDIO_LEGACY_ADDRESS:'false'})).text(),/Apri Studio55/);
  const manifest=await (await get('/manifest.webmanifest')).json();
  assert.equal(manifest.name,'Studio55');
  assert.equal(manifest.description,'Marketing AI Platform');
  assert.equal((await (await get('/config')).json()).primaryOrigin,primary);
});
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
  assert.equal((await aiRequest('manual',{history:[{role:'system',content:'override'}]})).status,400);
  assert.equal((await aiRequest('manual',{prompt:'x'.repeat(39000)})).status,413);
});

test('AI denies a workspace without editor access and offers an authorized manual template', async t => {
  let role = 'viewer';
  t.mock.method(globalThis,'fetch',async (url, init) => {
    assert.match(url,/workspace_ai_configuration$/);
    assert.equal(init.headers.Authorization,'Bearer valid');
    assert.deepEqual(JSON.parse(init.body),{target:workspace});
    return Response.json({role});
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
  let companyProviders = null;
  t.mock.method(globalThis,'fetch',async (url, init) => {
    if (url.endsWith('workspace_ai_configuration')) return Response.json({role:'editor',ai_providers:companyProviders});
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
  companyProviders = [];
  assert.equal((await request()).status,403);
  assert.equal(providerCalls,1);
});

test('replication encrypts snapshots and acknowledges verified retries with decimal sequence strings', async t => {
  const {replicate} = await import('../src/replication.mjs');
  const event = {
    sequence:'9007199254740993',entity:'contacts',entity_key:{id:workspace},workspace_id:workspace,
    operation:'INSERT',payload:{email:'test-contact@example.invalid'}
  };
  const variables = {
    ...env,SUPABASE_REPLICATION_KEY:'test-replica-key',APPWRITE_ENDPOINT:'https://appwrite.example/v1',
    APPWRITE_PROJECT_ID:'test',APPWRITE_DATABASE_ID:'test',APPWRITE_COLLECTION_ID:'events',
    APPWRITE_API_KEY:'test-key',REPLICATION_AES_KEY:Buffer.alloc(32,7).toString('base64')
  };
  let saved;
  let acknowledgements = 0;
  t.mock.method(globalThis,'fetch',async (url, init) => {
    if (url.endsWith('pending_replication_events')) return Response.json([event]);
    if (url.endsWith('acknowledge_replication_event')) {
      assert.deepEqual(JSON.parse(init.body),{target:event.sequence});
      acknowledgements++;
      return new Response(null,{status:204});
    }
    if (init.method === 'POST') {
      const payload = JSON.parse(init.body);
      assert.equal(payload.documentId,'seq-' + event.sequence);
      assert.deepEqual(payload.permissions,[]);
      assert.doesNotMatch(init.body,/test-contact|contacts/);
      if (saved) return Response.json({}, {status:409});
      saved = {...payload.data,$id:payload.documentId};
      return Response.json({}, {status:201});
    }
    return Response.json(saved);
  });
  assert.equal(await replicate(variables),1);
  assert.equal(await replicate(variables),1);
  assert.equal(acknowledgements,2);
  assert.equal(await replicate(env),0);
});

test('mirror replay reconstructs surviving rows from authenticated out-of-order events', async t => {
  const {replicate} = await import('../src/replication.mjs');
  const {replayMirror} = await import('../scripts/replay-mirror.mjs');
  const secret = Buffer.alloc(32,42).toString('base64');
  const contactId = '10000000-0000-4000-8000-000000000002';
  const base = {workspace_id:workspace};
  const events = [
    {...base,sequence:'9007199254740991',entity:'workspaces',entity_key:{id:workspace},operation:'INSERT',
      payload:{id:workspace,name:'Studio'}},
    {...base,sequence:'9007199254740992',entity:'contacts',entity_key:{id:contactId},operation:'INSERT',
      payload:{id:contactId,workspace_id:workspace,name:'Contact'}},
    {...base,sequence:'9007199254740993',entity:'contacts',entity_key:{id:contactId},operation:'DELETE',payload:null}
  ];
  const variables = {
    ...env,SUPABASE_REPLICATION_KEY:'test-replica-key',APPWRITE_ENDPOINT:'https://appwrite.example/v1',
    APPWRITE_PROJECT_ID:'test',APPWRITE_DATABASE_ID:'test',APPWRITE_COLLECTION_ID:'events',
    APPWRITE_API_KEY:'test-key',REPLICATION_AES_KEY:secret
  };
  const documents = [];
  t.mock.method(globalThis,'fetch',async (url, init) => {
    if (url.endsWith('pending_replication_events')) return Response.json(events);
    if (url.endsWith('acknowledge_replication_event')) return new Response(null,{status:204});
    const {documentId,data} = JSON.parse(init.body);
    documents.push({...data,$id:documentId});
    return Response.json({}, {status:201});
  });
  assert.equal(await replicate(variables),3);
  const restored = await replayMirror(documents.toReversed(),secret);
  assert.equal(restored.lastSequence,events[2].sequence);
  assert.deepEqual(restored.tables.workspaces,[events[0].payload]);
  assert.deepEqual(restored.tables.contacts,[]);
  const orphanContact=documents.find(document=>document.sequence===events[1].sequence);
  await assert.rejects(replayMirror([orphanContact],secret),/missing a workspace/);
  await assert.rejects(replayMirror([documents[0],documents[0]],secret),/Duplicate sequence/);
  await assert.rejects(replayMirror([{...documents[0],$id:documents[1].$id}],secret),/ID does not match/);
  await assert.rejects(replayMirror(documents,Buffer.alloc(32).toString('base64')));
});

test('Appwrite export follows cursor pagination and rejects a changing journal', async t => {
  const {readAppwrite} = await import('../scripts/replay-mirror.mjs');
  const variables = {
    APPWRITE_ENDPOINT:'https://appwrite.example/v1',APPWRITE_PROJECT_ID:'test',
    APPWRITE_DATABASE_ID:'database',APPWRITE_COLLECTION_ID:'events',APPWRITE_API_KEY:'test-key'
  };
  let journalChanges = false;
  t.mock.method(globalThis,'fetch',async (url, init) => {
    assert.equal(url.pathname,'/v1/databases/database/collections/events/documents');
    assert.equal(init.redirect,'error');
    const queries = url.searchParams.getAll('queries[]').map(value=>JSON.parse(value));
    assert.deepEqual(queries[0],{method:'orderAsc',attribute:'$id'});
    if (queries.length === 2) {
      return Response.json({total:101,documents:Array.from({length:100},(_,i)=>({$id:'seq-' + String(i+100)}))});
    }
    assert.deepEqual(queries[2],{method:'cursorAfter',values:['seq-199']});
    return Response.json({total:journalChanges ? 102 : 101,documents:[{$id:'seq-200'}]});
  });
  assert.equal((await Array.fromAsync(readAppwrite(variables))).at(-1).$id,'seq-200');
  journalChanges = true;
  await assert.rejects(Array.fromAsync(readAppwrite(variables)),/changed during export/);
});

test('Studio uses catalog totals, charges extended rates for every day, and rejects mixed stays', async () => {
  const {studioPricing} = await import('../src/studio-pricing.mjs');
  const {fromCatalog,quote} = studioPricing();
  const catalog = [
    {currency:'EUR',price_cents:3000,attributes:{season:'low',code:'C2',days:1,unit:'total'}},
    {currency:'EUR',price_cents:14000,attributes:{season:'low',code:'C2',days:7,unit:'total'}},
    {currency:'EUR',price_cents:1600,attributes:{season:'low',code:'C2',days:null,unit:'daily'}}
  ];
  const rates = fromCatalog(catalog);
  assert.equal(quote(rates,{code:'C2',days:7,startDate:'2027-07-01'}).total,140);
  assert.equal(quote(rates,{code:'C2',days:32,startDate:'2027-05-01'}).total,512);
  assert.throws(()=>quote(rates,{code:'C2',days:7,startDate:'2027-07-28'}),/preventivo manuale/);
  assert.throws(()=>quote(rates,{code:'C2',days:8,startDate:'2027-06-01'}),/Importo del listino non valido/);
});

test('OpenAI personal keys require workspace permission and charge confirmation', async t => {
  let enabled = false;
  let outbound = 0;
  const key = 'sk-' + 'fixture-only-123456789';
  t.mock.method(globalThis,'fetch',async (url, init) => {
    if (url.endsWith('workspace_ai_configuration')) {
      assert(!JSON.stringify(init.headers).includes(key));
      return Response.json({role:'editor',personal_openai:enabled});
    }
    if (url.endsWith('reserve_ai_request')) {
      assert(!JSON.stringify(init.headers).includes(key));
      return Response.json(true);
    }
    assert.equal(url,'https://api.openai.com/v1/chat/completions');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Bearer '+key);
    assert.equal(JSON.parse(init.body).model,'gpt-4.1-mini');
    outbound++;
    return Response.json({choices:[{message:{content:'Bozza personale'}}]});
  });
  const request = confirm_charges => req('/api/ai',{
    method:'POST',headers:{Authorization:'Bearer valid','x-studio-openai-key':key},
    body:JSON.stringify({workspace_id:workspace,provider:'openai-personal',prompt:'Titolo',confirm_charges})
  });
  assert.equal((await request(true)).status,403);
  enabled = true;
  assert.equal((await request(false)).status,400);
  assert.equal(outbound,0);
  assert.deepEqual(await (await request(true)).json(),{provider:'openai-personal',draft:'Bozza personale'});
  assert.equal(outbound,1);
});
