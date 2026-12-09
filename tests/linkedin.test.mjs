import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import { socialText as linkedinText } from '../src/social.mjs';

const origin = 'https://studio.example';
const workspace = '10000000-0000-4000-8000-000000000001';
const campaign = '20000000-0000-4000-8000-000000000001';
const account = '30000000-0000-4000-8000-000000000001';
const another = '30000000-0000-4000-8000-000000000002';
const otherWorkspace = '10000000-0000-4000-8000-000000000002';
const env = {SUPABASE_URL:'https://database.example',SUPABASE_PUBLISHABLE_KEY:'test',
  LINKEDIN_CLIENT_ID:'client-id',LINKEDIN_CLIENT_SECRET:'test-secret',
  LINKEDIN_TOKEN_KEY:Buffer.alloc(32,18).toString('base64'),LINKEDIN_REDIRECT_URI:origin+'/oauth/linkedin'};

test('LinkedIn authorization and publication are scoped, confirmed and reserved before delivery',async t=>{
  let record = {title:'Campagna di prova',body:'Descrizione',status:'published'};
  let role = 'owner';
  let box,receipt,publication;
  let exchanges=0,publications=0,publicationStatus=201;
  t.mock.method(globalThis,'fetch',async (address,options={})=>{
    const url = new URL(address);
    const method = options.method??'GET';
    if (url.hostname==='database.example') {
      if (url.pathname==='/auth/v1/user') {
        return Response.json({id:options.headers.Authorization==='Bearer other' ? another : account});
      }
      switch (url.pathname.split('/').at(-1)) {
        case 'workspace_access': return Response.json(role);
        case 'campaigns': return Response.json([record]);
        case 'workspaces': return Response.json([{slug:'studio-demo'}]);
        case 'workspace_social_accounts':
          if (method==='POST') { box=JSON.parse(options.body); return new Response(null,{status:201}); }
          if (method==='DELETE') { box=null; return new Response(null,{status:204}); }
          assert.equal(url.searchParams.get('account_id'),'eq.'+account);
          assert.equal(url.searchParams.get('workspace_id'),'eq.'+workspace);
          return Response.json(box?[box]:[]);
        case 'workspace_social_posts':
          if (method==='POST') {
            assert.equal(options.headers.Prefer,'resolution=ignore-duplicates,return=representation');
            if (receipt) return Response.json([]);
            receipt={state:'pending'};
            return Response.json([receipt]);
          }
          if (method==='PATCH') { receipt=JSON.parse(options.body); return new Response(null,{status:204}); }
          return Response.json(receipt?[receipt]:[]);
      }
    }
    if (url.pathname.endsWith('/accessToken')) {
      exchanges++;
      assert.equal(options.body.get('code'),'oauth-code');
      assert.equal(options.body.get('redirect_uri'),env.LINKEDIN_REDIRECT_URI);
      return Response.json({access_token:'test-access-token',expires_in:3600});
    }
    if (url.pathname==='/v2/userinfo') return Response.json({sub:'identity',name:'Profilo test'});
    if (url.pathname==='/v2/ugcPosts') {
      publications++;
      assert.equal(receipt.state,'pending');
      assert.equal(options.redirect,'error');
      assert.equal(options.headers.Authorization,'Bearer test-access-token');
      publication=JSON.parse(options.body);
      return new Response(null,{status:publicationStatus,headers:{'x-restli-id':'urn:li:share:123'}});
    }
    assert.fail('Unexpected endpoint '+address);
  });

  function request(method,data,options={}) {
    const endpoint=new URL('/api/social/linkedin',options.origin??origin);
    endpoint.searchParams.set('workspace_id',options.workspace??workspace);
    endpoint.searchParams.set('campaign_id',campaign);
    return worker.fetch(new Request(endpoint,{method,
      headers:options.headers??{Authorization:options.auth??'Bearer test'},
      body:data===undefined ? undefined : JSON.stringify(data)}),options.env??env);
  }
  assert.equal((await request('GET',undefined,{headers:{}})).status,401);
  assert.equal((await request('GET',undefined,{headers:{Origin:'https://elsewhere.example'}})).status,403);
  role='editor';
  assert.equal((await request('GET')).status,403);
  role='owner';
  assert.deepEqual(await (await request('GET',undefined,{env:{...env,LINKEDIN_CLIENT_SECRET:''}})).json(),{configured:false});
  assert.deepEqual(await (await request('GET',undefined,{origin:'https://wrong.example'})).json(),{configured:false});
  const flow = await (await request('POST',{action:'start'})).json();
  assert.equal(new URL(flow.url).origin,'https://www.linkedin.com');
  assert.equal(new URL(flow.url).searchParams.get('scope'),'openid profile w_member_social');
  const oauth={action:'connect',state:flow.state,code:'oauth-code'};
  assert.equal((await request('POST',oauth,{auth:'Bearer other'})).status,400);
  assert.equal((await request('POST',oauth,{workspace:otherWorkspace})).status,400);
  assert.equal((await request('POST',{...oauth,state:'wrong'})).status,400);
  assert.equal(exchanges,0);
  assert.equal((await request('POST',oauth)).status,200);
  assert.equal(exchanges,1);
  assert.ok(!JSON.stringify(box).includes('test-access-token'));
  assert.ok(!Object.hasOwn(await (await request('GET')).json(),'token_box'));

  const link=origin+'/p/studio-demo#campagna-'+campaign;
  const expectedText=linkedinText(record,link);
  const post={action:'publish',confirm:true,expectedText,expectedProfile:'Profilo test'};
  assert.equal((await request('POST',{...post,confirm:false})).status,400);
  assert.equal((await request('POST',{...post,expectedText:'testo superato'})).status,409);
  record={...record,starts_at:'2099-01-01T10:00:00Z'};
  assert.equal((await request('POST',post)).status,409);
  record={...record,starts_at:null};
  assert.equal(publications,0);
  const concurrent=await Promise.all([request('POST',post),request('POST',post)]);
  const results=await Promise.all(concurrent.map(response=>response.json()));
  assert.ok(results.some(result=>result.state==='sent'));
  assert.equal(publications,1);
  assert.equal(publication.author,'urn:li:person:identity');
  assert.equal(publication.specificContent['com.linkedin.ugc.ShareContent'].shareCommentary.text,expectedText);
  assert.equal(publication.visibility['com.linkedin.ugc.MemberNetworkVisibility'],'PUBLIC');
  assert.equal((await (await request('GET')).json()).receipt.state,'sent');

  receipt=null;
  publicationStatus=503;
  assert.equal((await (await request('POST',post)).json()).state,'unknown');
  assert.equal((await (await request('POST',post)).json()).state,'unknown');
  assert.equal(publications,2);
  assert.equal((await request('DELETE')).status,200);
  assert.equal(box,null);
});

test('LinkedIn preview preserves the public link and complete characters',()=>{
  const text=linkedinText({title:'Titolo',body:'😊'.repeat(1700)},'https://studio.example/p/demo');
  assert.ok(text.length<=3000);
  assert.ok(text.endsWith('https://studio.example/p/demo'));
  assert.ok(!/[\uD800-\uDFFF](?![\uDC00-\uDFFF])/u.test(text));
});

test('LinkedIn callback is available without a session and forbids framing and referrers',async ()=>{
  const response=await worker.fetch(new Request(origin+'/oauth/linkedin?code=example'),env);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('referrer-policy'),'no-referrer');
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.doesNotMatch(await response.text(),/code=example/);
  const script=await worker.fetch(new Request(origin+'/oauth/linkedin.js'),env);
  assert.match(await script.text(),/history\.replaceState/);
});
