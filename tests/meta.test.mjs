import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import { socialText } from '../src/social.mjs';

const origin='https://studio.example';
const workspace='10000000-0000-4000-8000-000000000001';
const campaign='20000000-0000-4000-8000-000000000001';
const account='30000000-0000-4000-8000-000000000001';
const env={SUPABASE_URL:'https://database.example',SUPABASE_PUBLISHABLE_KEY:'test',
  META_APP_ID:'123456789',META_APP_SECRET:'test-meta-secret',META_REDIRECT_URI:origin+'/oauth/meta',
  META_TOKEN_KEY:Buffer.alloc(32,23).toString('base64')};

test('Meta authorizes the chosen page and uses its linked professional Instagram account',async t=>{
  const record={title:'Campagna test',body:'Una nuova proposta',status:'published'};
  const receipts=new Map();
  const calls=[];
  let row;
  let studioImage=false;
  let ready='FINISHED';
  t.mock.method(globalThis,'fetch',async(address,options={})=>{
    const url=new URL(address);
    const method=options.method??'GET';
    if (url.hostname==='database.example') {
      if (url.pathname==='/auth/v1/user') return Response.json({id:options.headers.Authorization==='Bearer other'
        ? '30000000-0000-4000-8000-000000000002' : account});
      switch (url.pathname.split('/').at(-1)) {
        case 'workspace_access': return Response.json('owner');
        case 'campaign_creatives': return Response.json(studioImage?[{campaign_id:campaign}]:[]);
        case 'campaigns': return Response.json([record]);
        case 'workspaces': return Response.json([{slug:'studio-demo'}]);
        case 'workspace_social_accounts':
          if (method==='POST') { row=JSON.parse(options.body); return new Response(null,{status:201}); }
          if (method==='DELETE') { row=null; return new Response(null,{status:204}); }
          return Response.json(row?[row]:[]);
        case 'workspace_social_posts': {
          const values=options.body ? JSON.parse(options.body) : {};
          const network=values.provider ?? url.searchParams.get('provider').slice(3);
          if (method==='POST') {
            if (receipts.has(network)) return Response.json([]);
            const entry={state:'pending'};
            receipts.set(network,entry);
            return Response.json([entry]);
          }
          if (method==='PATCH') {
            receipts.set(network,values);
            return new Response(null,{status:204});
          }
          return Response.json(receipts.has(network)?[receipts.get(network)]:[]);
        }
      }
    }
    assert.equal(url.origin,'https://graph.facebook.com');
    assert.equal(options.redirect,'error');
    const edge=url.pathname.slice('/v26.0/'.length);
    if (edge==='oauth/access_token') {
      assert.equal(url.searchParams.get('client_secret'),env.META_APP_SECRET);
      if (url.searchParams.has('fb_exchange_token')) return Response.json({access_token:'long-user-token',expires_in:3600});
      assert.equal(url.searchParams.get('redirect_uri'),env.META_REDIRECT_URI);
      return Response.json({access_token:'initial-user-token'});
    }
    assert.match(url.searchParams.get('appsecret_proof'),/^[0-9a-f]{64}$/);
    if (edge==='me/accounts') {
      assert.equal(options.headers.Authorization,'Bearer long-user-token');
      return Response.json({data:[
        {id:'123',name:'Pagina Uno',access_token:'page-token',tasks:['CREATE_CONTENT'],instagram_business_account:{id:'345',username:'studio.demo'}},
        {id:'789',name:'Pagina sola lettura',access_token:'other-token',tasks:['ANALYZE']}
      ]});
    }
    calls.push(edge);
    if (edge==='123/feed') {
      assert.equal(receipts.get('facebook').state,'pending');
      assert.equal(options.headers.Authorization,'Bearer page-token');
      assert.match(options.body.get('message'),/Campagna test/);
      return Response.json({id:'123_456'});
    }
    if (edge==='123/photos') {
      assert.equal(options.headers.Authorization,'Bearer page-token');
      assert.equal(options.body.get('url'),origin+'/media/campaigns/'+campaign+'.jpg');
      assert.match(options.body.get('caption'),/Campagna test/);
      return Response.json({id:'123_photo'});
    }
    assert.equal(options.headers.Authorization,'Bearer long-user-token');
    assert.equal(receipts.get('instagram').state,'pending');
    if (edge==='345/media') {
      assert.equal(options.body.get('image_url'),studioImage ? origin+'/media/campaigns/'+campaign+'.jpg' : 'https://cdn.example.com/photo.jpg');
      assert.match(options.body.get('caption'),/Campagna test/);
      return Response.json({id:'678'});
    }
    if (edge==='678') return Response.json({status_code:ready});
    if (edge==='345/media_publish') {
      assert.equal(options.body.get('creation_id'),'678');
      return Response.json({id:'876'});
    }
    assert.fail('Unexpected endpoint '+edge);
  });
  const call=(method,data,network='facebook',auth='Bearer test',bindings=env)=>{
    const query=new URLSearchParams({workspace_id:workspace,campaign_id:campaign,network});
    return worker.fetch(new Request(origin+'/api/social/meta?'+query,{method,headers:{Authorization:auth},
      body:data===undefined ? undefined : JSON.stringify(data)}),bindings);
  };

  assert.deepEqual(await (await call('GET',undefined,'facebook','Bearer test',{...env,META_APP_SECRET:''})).json(),{configured:false});
  const flow=await (await call('POST',{action:'start'})).json();
  assert.equal(new URL(flow.url).origin,'https://www.facebook.com');
  assert.match(new URL(flow.url).searchParams.get('scope'),/instagram_content_publish/);
  const connect={action:'connect',state:flow.state,code:'meta-code'};
  assert.equal((await call('POST',connect,'facebook','Bearer other')).status,400);
  const choose=await (await call('POST',connect)).json();
  assert.deepEqual(choose.choices,[{id:'123',name:'Pagina Uno',instagram:'studio.demo'}]);
  assert.ok(!JSON.stringify(choose).includes('long-user-token'));
  assert.equal((await call('POST',{action:'select',selection:choose.selection,page:'789'})).status,403);
  const select={action:'select',selection:choose.selection,page:'123'};
  assert.equal((await call('POST',select,'facebook','Bearer other')).status,400);
  assert.equal((await call('POST',select)).status,200);
  assert.equal(row.provider,'meta');
  assert.ok(!JSON.stringify(row).includes('page-token'));
  const current=await (await call('GET')).json();
  assert.equal(current.profile.instagram,'studio.demo');
  assert.equal(current.connected,true);

  const link=origin+'/p/studio-demo#campagna-'+campaign;
  const post={action:'publish',confirm:true,expectedText:socialText(record,link),expectedProfile:'Pagina Uno'};
  assert.equal((await call('POST',{...post,expectedProfile:'Altra pagina'})).status,409);
  assert.equal((await call('POST',{...post,confirm:false})).status,400);
  assert.equal((await (await call('POST',post)).json()).state,'sent');
  assert.equal((await (await call('POST',post)).json()).external_id,'123_456');
  assert.deepEqual(calls,['123/feed']);

  const ig={...post,expectedProfile:'@studio.demo',expectedText:socialText(record,link,2200)};
  assert.equal((await call('POST',{...ig,image:'https://127.0.0.1/image.jpg'},'instagram')).status,400);
  const photo={...ig,image:'https://cdn.example.com/photo.jpg'};
  ready='ERROR';
  assert.equal((await (await call('POST',photo,'instagram')).json()).state,'rejected');
  assert.deepEqual(calls,['123/feed','345/media','678']);
  receipts.delete('instagram');
  ready='FINISHED';
  assert.equal((await (await call('POST',photo,'instagram')).json()).external_id,'876');
  assert.equal((await (await call('GET',undefined,'instagram')).json()).receipt.state,'sent');
  studioImage=true;
  receipts.clear();
  assert.equal((await call('POST',post)).status,409);
  assert.equal((await (await call('POST',{...post,expectedCreative:true})).json()).external_id,'123_photo');
  assert.equal((await (await call('POST',{...ig,expectedCreative:true},'instagram')).json()).external_id,'876');

  assert.equal((await call('DELETE')).status,200);
  assert.equal(row,null);
});

test('Meta callback targets the same-origin Meta channel',async()=>{
  const script=await worker.fetch(new Request(origin+'/oauth/meta.js'),env);
  assert.match(await script.text(),/BroadcastChannel\('studio-meta'\)/);
});
