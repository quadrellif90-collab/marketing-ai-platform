import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_PUBLISHABLE_KEY:'test'};
const req=(path,init)=>worker.fetch(new Request('https://studio.example'+path,init),env);
test('health and public shell do not expose credentials',async()=>{const r=await req('/health');assert.equal(r.status,200);assert.equal((await r.json()).status,'ok');const h=await req('/p/example');assert.equal(h.status,200);assert.match(h.headers.get('content-security-policy'),/default-src 'none'/);assert.doesNotMatch(await h.text(),/SUPABASE_SERVICE_ROLE/);});
test('public config contains publishable key only',async()=>{const r=await req('/config');assert.deepEqual(await r.json(),{url:env.SUPABASE_URL,key:'test'});});
test('MCP rejects missing token and unknown routes',async()=>{assert.equal((await req('/mcp',{method:'POST',body:'{}'})).status,401);assert.equal((await req('/missing')).status,404);});
test('MCP validates token and does not expose contacts',async()=>{const f=globalThis.fetch;globalThis.fetch=async (url,options)=>{assert.match(String(url),/auth\/v1\/user/);assert.equal(options.headers.Authorization,'Bearer valid');return Response.json({id:'u'});};try{const r=await req('/mcp',{method:'POST',headers:{Authorization:'Bearer valid'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})});const j=await r.json();assert.deepEqual(j.result.tools.map(t=>t.name),['list_workspaces','list_campaigns']);}finally{globalThis.fetch=f;}});
