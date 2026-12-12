import test from 'node:test';
import assert from 'node:assert/strict';
import appwrite from '../appwrite.mjs';

const origin='https://studio55.fra.appwrite.run';
const env={APPWRITE_STUDIO_ORIGIN:origin,STUDIO_PRIMARY_ORIGIN:'https://studio55.quadrellif90.workers.dev',
  SUPABASE_URL:'https://database.example',SUPABASE_PUBLISHABLE_KEY:'test'};
const res={binary:(data,status,headers)=>({data,status,headers})};
const request=(path,extra={})=>appwrite({req:{url:origin+path,method:'GET',headers:{},...extra},res},env);

test('Appwrite serves its native shell and redirects legacy links without forwarding sensitive queries',async()=>{
  const shell=await request('/laboratorio/');
  assert.equal(shell.status,200);
  assert.match(shell.data.toString(),/<title>Studio55 · Marketing AI Platform<\/title>/);
  for (const [,panel] of shell.data.toString().matchAll(/data-panel="([a-z]+)"/g)) {
    assert.match(shell.data.toString(),new RegExp('id="'+panel+'"'));
  }
  assert.doesNotMatch(shell.headers['content-security-policy'],/https:\/\/database.example/);
  const old=await request('/studio?secret=private');
  assert.equal(old.status,302);
  assert.equal(old.headers.location,origin+'/laboratorio/');
  const campaign=await request('/p/spiaggia-55-bellaria');
  assert.equal(campaign.headers.location,origin+'/laboratorio/p/spiaggia-55-bellaria');
  const imageId='665840a0-09da-417d-a2c7-ebcf4319f9de';
  const image=await request('/media/campaigns/'+imageId+'.jpg');
  assert.equal(image.headers.location,origin+'/laboratorio/campagna/'+imageId+'/immagine.jpg');
  const icon=await request('/icon-192.png');
  assert.equal(icon.headers['content-type'],'image/png');
  assert.equal(icon.data.readUInt32BE(16),192);
});

test('Appwrite rejects invalid MCP credentials without contacting providers',async t=>{
  const outbound=t.mock.method(globalThis,'fetch',()=>assert.fail('Unexpected outbound call'));
  const result=await request('/mcp',{method:'POST',
    headers:{origin,authorization:'Bearer test-token','content-type':'application/json'},
    bodyBinary:Buffer.from(JSON.stringify({jsonrpc:'2.0',id:1,method:'ping'}))});
  assert.equal(result.status,401);
  assert.equal(outbound.mock.callCount(),0);
  const sw=await request('/sw.js');
  assert.match(sw.data.toString(),/unregister/);
});

test('native MCP checks the Appwrite JWT and restricts campaign access to confirmed memberships',async t=>{
  const config={...env,APPWRITE_FUNCTION_API_ENDPOINT:'https://appwrite.example/v1',APPWRITE_FUNCTION_PROJECT_ID:'studio55'};
  const outbound=t.mock.method(globalThis,'fetch',(url,{headers})=>{
    assert.match(url,/^https:\/\/appwrite\.example\/v1\//);
    if(url.endsWith('/account')){
      assert.equal(headers['X-Appwrite-JWT'],'valid.jwt.token');
      return Response.json({$id:'member'});
    }
    if(url.includes('/studio-workspaces/rows/team')){
      assert.equal(headers['X-Appwrite-Key'],'runtime-secret');
      return Response.json({$id:'team',payload:'{"name":"Team"}'});
    }
    if(url.includes('/teams/team/memberships')){
      assert.equal(headers['X-Appwrite-JWT'],'valid.jwt.token');
      return Response.json({memberships:[]});
    }
    assert.fail('Unexpected outbound call');
  });
  const reply=await appwrite({req:{url:origin+'/mcp',method:'POST',
    headers:{authorization:'Bearer valid.jwt.token','x-appwrite-key':'runtime-secret'},
    bodyBinary:Buffer.from(JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',
      params:{name:'list_campaigns',arguments:{workspace_id:'team'}}}))},res},config);
  assert.equal(reply.status,200);
  assert.equal(JSON.parse(reply.data).result.isError,true);
  assert.equal(outbound.mock.callCount(),3);
});

test('native remote AI always sends the request to the free router',async t=>{
  const config={...env,APPWRITE_FUNCTION_API_ENDPOINT:'https://appwrite.example/v1',APPWRITE_FUNCTION_PROJECT_ID:'studio55'};
  const key='sk-or-'+('x'.repeat(43));
  const outbound=t.mock.method(globalThis,'fetch',(url,options)=>{
    if(url.endsWith('/account'))return Response.json({$id:'member'});
    if(url.includes('/studio-workspaces/rows/team'))return Response.json({$id:'team',payload:'{"name":"Team"}'});
    if(url.includes('/teams/team/memberships'))return Response.json({memberships:[{userId:'member',confirm:true,roles:['editor']}]});
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(options.headers.authorization,'Bearer '+key);
    assert.equal(options.redirect,'error');
    assert.equal(JSON.parse(options.body).model,'openrouter/free');
    return Response.json({choices:[{message:{content:'Una nuova proposta'}}]});
  });
  const reply=await appwrite({req:{url:origin+'/laboratorio/api/aziende/team/riscrivi',method:'POST',
    headers:{origin,cookie:'__Host-studio55=user-session','x-appwrite-key':'runtime-secret'},
    bodyBinary:Buffer.from(JSON.stringify({key,prompt:'Brief sintetico',model:'openrouter/free'}))},res},config);
  assert.equal(reply.status,200);
  assert.deepEqual(JSON.parse(reply.data),{copy:'Una nuova proposta'});
  assert.equal(outbound.mock.callCount(),4);
  const denied=await appwrite({req:{url:origin+'/laboratorio/api/aziende/team/riscrivi',method:'POST',
    headers:{origin,cookie:'__Host-studio55=user-session','x-appwrite-key':'runtime-secret'},
    bodyBinary:Buffer.from(JSON.stringify({key,prompt:'Brief sintetico',model:'provider/paid'}))},res},config);
  assert.equal(denied.status,400);
  assert.equal(outbound.mock.callCount(),7);
});

test('Appwrite journal accepts only the replica credential and stores private envelopes',async t=>{
  const token='x'.repeat(43);
  const config={...env,APPWRITE_INGEST_TOKEN:token,APPWRITE_FUNCTION_API_ENDPOINT:'https://appwrite.example/v1',
    APPWRITE_FUNCTION_PROJECT_ID:'studio55',APPWRITE_DATABASE_ID:'mirror',APPWRITE_COLLECTION_ID:'journal'};
  const envelope={documentId:'seq-1',data:{version:1,sequence:'1',nonce:'A'.repeat(16),ciphertext:'AAAA'}};
  const calls=t.mock.method(globalThis,'fetch',(url,options)=>{
    assert.match(url,/\/collections\/journal\/documents$/);
    assert.equal(options.headers['X-Appwrite-Key'],'runtime-key');
    assert.deepEqual(JSON.parse(options.body),{...envelope,permissions:[]});
    return new Response(null,{status:201});
  });
  const put=credential=>appwrite({req:{url:origin+'/_internal/journal',method:'POST',
    headers:{'x-studio-appwrite-token':credential,'x-appwrite-key':'runtime-key'},bodyBinary:Buffer.from(JSON.stringify(envelope))},res},config);
  assert.equal((await put('bad')).status,404);
  assert.equal(calls.mock.callCount(),0);
  assert.equal((await put(token)).status,201);
  assert.equal(calls.mock.callCount(),1);
});
