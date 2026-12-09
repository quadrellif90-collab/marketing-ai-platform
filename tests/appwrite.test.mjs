import test from 'node:test';
import assert from 'node:assert/strict';
import appwrite from '../appwrite.mjs';

const origin='https://studio55.fra.appwrite.run';
const env={APPWRITE_STUDIO_ORIGIN:origin,STUDIO_PRIMARY_ORIGIN:'https://studio55.quadrellif90.workers.dev',
  SUPABASE_URL:'https://database.example',SUPABASE_PUBLISHABLE_KEY:'test'};
const res={binary:(data,status,headers)=>({data,status,headers})};
const request=(path,extra={})=>appwrite({req:{url:origin+path,method:'GET',headers:{},...extra},res},env);

test('Appwrite serves the same shell and binary PWA assets from its own domain',async()=>{
  const shell=await request('/studio?test=1');
  assert.equal(shell.status,200);
  assert.match(shell.data.toString(),/<title>Studio55 · Marketing AI Platform<\/title>/);
  assert.match(shell.data.toString(),/studio55\.quadrellif90\.workers\.dev\/studio/);
  assert.match(shell.headers['content-security-policy'],/https:\/\/database.example/);
  const icon=await request('/icon-192.png');
  assert.equal(icon.headers['content-type'],'image/png');
  assert.equal(icon.data.readUInt32BE(16),192);
});

test('Appwrite forwards same-origin authenticated requests with their method and body',async t=>{
  t.mock.method(globalThis,'fetch',(url,options)=>{
    assert.equal(url,env.SUPABASE_URL+'/auth/v1/user');
    assert.equal(options.headers.Authorization,'Bearer test-token');
    return Response.json({id:'test-user'});
  });
  const result=await request('/mcp',{method:'POST',
    headers:{origin,authorization:'Bearer test-token','content-type':'application/json'},
    bodyBinary:Buffer.from(JSON.stringify({jsonrpc:'2.0',id:1,method:'ping'}))});
  assert.equal(result.status,200);
  assert.deepEqual(JSON.parse(result.data.toString()),{jsonrpc:'2.0',id:1,result:{}});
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
