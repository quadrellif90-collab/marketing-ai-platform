import test from 'node:test';
import assert from 'node:assert/strict';
import appwrite from '../appwrite.mjs';
import { collectAppwrite, openAppwrite, sealAppwrite } from '../scripts/backup-appwrite.mjs';

const origin='https://studio55.fra.appwrite.run';
const env={APPWRITE_STUDIO_ORIGIN:origin,STUDIO_PRIMARY_ORIGIN:'https://studio55.quadrellif90.workers.dev',
  SUPABASE_URL:'https://database.example',SUPABASE_PUBLISHABLE_KEY:'test'};
const res={binary:(data,status,headers)=>({data,status,headers})};
const request=(path,extra={})=>appwrite({req:{url:origin+path,method:'GET',headers:{},...extra},res},env);

test('private readiness probes Auth and TablesDB without exposing backend data or raw incidents',async t=>{
  const secret='M'.repeat(43),runtime='private-runtime-key';
  const bindings={...env,APP_REVISION:'abc0123',STUDIO55_MONITOR_TOKEN:secret,
    APPWRITE_FUNCTION_API_ENDPOINT:'https://appwrite.example/v1',APPWRITE_FUNCTION_PROJECT_ID:'studio55'};
  const call=(path,token,method='GET')=>appwrite({res,req:{url:origin+path,method,headers:{
    'x-appwrite-key':runtime,...(token?{'x-studio55-monitor-token':token}:{})
  }}},bindings);
  let outage=false;
  const backend=t.mock.method(globalThis,'fetch',(raw,options)=>{
    const url=new URL(raw);
    if(url.pathname==='/v1/account'){
      assert.equal(options.headers['X-Appwrite-Project'],'studio55');
      assert.equal(options.headers['X-Appwrite-Key'],undefined);
      return Response.json({type:'general_unauthorized_scope',message:'internal data'}, {status:401});
    }
    if(url.pathname.endsWith('/studio-workspaces/rows')){
      assert.deepEqual(url.searchParams.getAll('queries[]').map(JSON.parse),[
        {method:'equal',attribute:'$id',values:['studio55-readiness-probe']},
        {method:'select',values:['$id']},
        {method:'limit',values:[1]}
      ]);
      assert.equal(options.headers['X-Appwrite-Key'],runtime);
      return outage?Response.json({error:'private appwrite payload'},{status:502}):Response.json({rows:[{$id:'test-private-record'}]});
    }
    assert.match(url.pathname,/studio-campaigns\/rows\/private-customer-id$/);
    return Response.json({error:'private customer data'}, {status:502});
  });
  assert.equal((await call('/_internal/readiness')).status,404);
  assert.equal((await call('/_internal/readiness','X'.repeat(43))).status,404);
  assert.equal((await call('/_internal/readiness',secret,'HEAD')).status,404);
  assert.equal(backend.mock.callCount(),0);
  const broken=await call('/laboratorio/campagna/private-customer-id?email=private@example.invalid');
  assert.equal(broken.status,503);
  const correlation=broken.headers['x-studio55-incident'];
  assert.match(correlation,/^[a-f0-9-]{36}$/);
  const readiness=await call('/_internal/readiness',secret);
  assert.equal(readiness.status,200);
  const data=JSON.parse(readiness.data);
  assert.deepEqual([data.status,data.revision,data.auth,data.tables],['ready','abc0123','reachable','reachable']);
  const incident=data.recent.find(item=>item.id===correlation);
  assert.deepEqual([incident.route,incident.status,incident.dependency,incident.upstreamStatus],['public-campaign',503,'tables',502]);
  assert.doesNotMatch(readiness.data.toString(),/private|example|internal data/);
  outage=true;
  assert.equal((await call('/health')).status,200);
  const unavailable=await call('/_internal/readiness',secret);
  assert.equal(unavailable.status,503);
  assert.equal(JSON.parse(unavailable.data).tables,'unavailable');
});

test('Appwrite administrative backup preserves tenant data and excludes account credentials',async()=>{
  const rows=Array.from({length:51},(_,index)=>({$id:'row-'+String(index).padStart(2,'0'),studio:'team',payload:'{"status":"new"}'}));
  const snapshot=await collectAppwrite(async path=>{
    const url=new URL(path,origin);
    if(url.pathname==='/users')return {users:[{$id:'u',email:'qa@example.invalid',password:'fake-password'}]};
    if(url.pathname==='/teams')return {teams:[{$id:'team',name:'Team QA'}]};
    if(url.pathname==='/teams/team/memberships')return {memberships:[{$id:'m',userId:'u',roles:['owner'],confirm:true,secret:'fake-session'}]};
    if(url.pathname.endsWith('/studio-requests/rows')){
      const queries=url.searchParams.getAll('queries[]').map(JSON.parse);
      return {rows:queries.some(query=>query.method==='cursorAfter'&&query.values[0]==='row-49')?rows.slice(50):rows.slice(0,50)};
    }
    return {rows:[]};
  },'fixture');
  assert.equal(snapshot.data['studio-requests'].length,51);
  assert.equal(snapshot.teams[0].memberships[0].roles[0],'owner');
  assert.doesNotMatch(JSON.stringify(snapshot),/fake-password|fake-session/);
  const password='passphrase sintetica per test';
  const sealed=sealAppwrite(snapshot,password);
  assert.doesNotMatch(sealed.toString(),/qa@example.invalid/);
  assert.deepEqual(openAppwrite(sealed,password),snapshot);
  sealed[sealed.length-1]^=1;
  assert.throws(()=>openAppwrite(sealed,password));
});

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
    assert.equal(options.redirect,'manual');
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
