import { workspaceBackup } from '../src/workspace-backup.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { businessWorkspace } from '../src/business-workspace.mjs';
import { campaignGraphics } from '../src/campaign-graphics.mjs';
import { offerEngine } from '../src/offer.mjs';
import { nativeStudio } from '../src/studio-native.mjs';
import { marketingPlan } from '../src/marketing-plan.mjs';
import { imageProviders } from '../src/image-providers.mjs';
import { offlineStudio } from '../src/offline.mjs';
import { catalogImport } from '../src/catalog-import.mjs';
import { extractCatalogText } from '../src/public-source-reader.mjs';

const origin='https://studio55.fra.appwrite.run';
const env={APPWRITE_FUNCTION_API_ENDPOINT:'https://appwrite.example/v1',APPWRITE_FUNCTION_PROJECT_ID:'studio55'};
const root='/laboratorio/';
const request=(path,{method='GET',data,cookie,source=origin}={})=>nativeStudio(
  new Request(origin+root+path,{method,headers:{origin:source,...(cookie?{cookie:'__Host-studio55='+cookie}:{})},
    body:data===undefined?undefined:JSON.stringify(data)}),env,'runtime-key');

const input={brand:'Spiaggia 55',offer:'Settimana al mare',price:'279',list:'320',cost:'190',floor:'270',margin:'30'};
test('catalog import reads European prices and dates, validates AI evidence and merges without overwriting existing rates',()=>{
  const reader=catalogImport();
  const table=reader.csv('Voce;Prezzo;Dal;Al;Condizioni\r\n"Cabina; fronte mare";"1.250,90";14/06/2027;20/06/2027;"Su prenotazione\nminimo due notti"');
  const [rate]=reader.fromTable(table,'Listino.csv');
  assert.equal(rate.name,'Cabina; fronte mare');
  assert.equal(rate.price,125090);
  assert.equal(rate.validFrom,'2027-06-14');
  assert.equal(rate.validUntil,'2027-06-20');
  assert.equal(rate.conditions,'Su prenotazione minimo due notti');
  assert.equal(reader.date('30/02/2027'),'');
  assert.equal(reader.cents('USD 23'),null);
  const text=extractCatalogText('<script>Falso €1</script><p>Lettino € 25.50</p><p>Solo feriali</p>');
  const lines=reader.sourceLines(text);
  assert.deepEqual(lines,['Lettino € 25.50','Solo feriali']);
  assert.equal(reader.fromText(lines,'Sito')[0].price,2550);
  assert.deepEqual(reader.fromText(['Risparmia 7,00 € su Cabina','Listino comparabile 42 €','Prezzo totale 35 €'],'Sito').map(item=>item.price),[3500]);
  const response={rows:[{line:1,name:'Lettino',amount:'€ 25.50',conditions:'Solo feriali'},
    {line:1,name:'Lettino',amount:'€ 1'},{line:1,name:'Ombrellone',amount:'€ 25.50'}]};
  const candidates=reader.fromAI(JSON.stringify(response),lines,'Sito');
  assert.equal(candidates.length,1);
  assert.equal(candidates[0].conditions,'Solo feriali');
  const existing={name:rate.name,price:rate.price,conditions:'Condizioni esistenti'};
  assert.deepEqual(reader.merge([existing],[rate,candidates[0]]),[existing,{name:'Lettino',price:2550,conditions:'Solo feriali'}]);
  assert.throws(()=>reader.merge([],[{...rate,validUntil:'2027-01-01'}]),/date di validità/);
});
test('native offline access has a fixed deadline and old copies need revalidation',()=>{
  const {nativeExpiry,nativeAccessDays}=offlineStudio();
  const now=Date.parse('2026-12-14T10:00:00Z');
  const deadline=now+7*86400000;
  assert.equal(nativeAccessDays,7);
  assert.equal(nativeExpiry(undefined,now),0);
  assert.equal(nativeExpiry(now+1,now),0);
  assert.equal(nativeExpiry(now,deadline-1),deadline);
  assert.equal(nativeExpiry(now,deadline),deadline);
});
test('campaign variants use verified discounts and enforce floors and margins',()=>{
  const engine=offerEngine();
  const offer=engine.build({...input,comparable:true});
  assert.equal(offer.price,27900);
  assert.equal(offer.saving,4100);
  assert.equal(offer.variants.length,3);
  assert.equal(offer.variants[1].headline,'Risparmia 41,00 € su Settimana al mare');
  assert.equal(engine.build(input).saving,null);
  assert.doesNotMatch(offer.variants[0].body,/279|320/);
  assert.match(offer.variants[1].body,/Risparmi 41,00/);
  const editorial=engine.build({brand:input.brand,offer:input.offer,list:'320',comparable:true});
  assert.equal(editorial.price,null);
  assert.equal(editorial.saving,null);
  assert.equal(editorial.variants.length,3);
  assert.doesNotMatch(editorial.variants.map(item=>item.body).join(' '),/€/);
  assert.throws(()=>engine.build({...input,price:'260'}),/minimo/);
  assert.throws(()=>engine.build({...input,margin:'35'}),/margine/);
});

test('native studio serves its assets and rejects cross-origin writes and missing sessions',async()=>{
  const dashboard=await request('');
  assert.match(await dashboard.text(),/Laboratorio campagne/);
  assert.match(dashboard.headers.get('content-security-policy'),/script-src 'self'/);
  const head=await request('',{method:'HEAD'});
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');

  const scripts=await(await request('studio.js')).text();
  assert.match(scripts,/Scarica JPG|Studio55/);
  assert.equal((await request('api/auth/login',{method:'POST',data:{},source:'https://other.invalid'})).status,403);
  assert.equal((await request('api/me')).status,401);
});

test('native Appwrite authentication keeps session secrets in a secure cookie',async t=>{
  t.mock.method(globalThis,'fetch',(url,options)=>{
    assert.match(url,/\/account\/sessions\/email$/);
    assert.equal(options.headers['X-Appwrite-Key'],'runtime-key');
    const data=JSON.parse(options.body);
    assert.deepEqual(data,{email:'owner@example.invalid',password:'password test'});
    return Response.json({secret:'private-secret',expire:new Date(Date.now()+3600000).toISOString()});
  });
  const result=await request('api/auth/login',{method:'POST',data:{email:'owner@example.invalid',password:'password test'}});
  assert.equal(result.status,200);
  assert.match(result.headers.get('set-cookie'),/__Host-studio55=private-secret;.*Secure; HttpOnly; SameSite=Lax/);
  assert.deepEqual(await result.json(),{});
});

test('native authentication throttles repeated attempts before calling Appwrite again',async t=>{
  const outbound=t.mock.method(globalThis,'fetch',()=>new Response(null,{status:401}));
  const attempt=email=>request('api/auth/login',{method:'POST',data:{email,password:'password test'}});
  for(let i=0;i<8;i++)assert.equal((await attempt('retry@example.invalid')).status,401);
  const limited=await attempt('RETRY@example.invalid');
  assert.equal(limited.status,429);
  assert.ok(Number(limited.headers.get('retry-after'))>0);
  assert.equal(outbound.mock.callCount(),8);
  assert.equal((await attempt('another@example.invalid')).status,401);
});

test('marketing plan validates output and reuses relevant task memory',()=>{
  const engine=marketingPlan();
  const brief=engine.brief({task:'Lancio',offer:'Weekend',goal:'Prenotazioni',channel:'email'});
  const company={name:'Albergo Prova',sector:'Ospitalità'};
  const plan=engine.read(engine.draft(brief,company));
  assert.equal(plan.actions.length,3);
  assert.throws(()=>engine.read({...plan,actions:plan.actions.slice(0,1)},{minimumActions:3}),/incompleto/);
  assert.match(engine.prompt(brief,company,[{brief,plan,note:'Usare il calendario estivo'}]),/calendario estivo/);
  assert.throws(()=>engine.read({...plan,actions:[{when:'Oggi'}]}),/incompleto/);
});

test('AI Horde requires a personal token or consent and retrieves image bytes from the same API',async t=>{
  const images=imageProviders();
  const id='00000000-0000-4000-8000-000000000000';
  assert.throws(()=>images.config({provider:'horde',key:''}),/demo pubblica/);
  assert.throws(()=>images.config({provider:'horde',key:'0000000000'}),/anonimo/);
  const settings=images.config({provider:'horde',key:'',demo:true});
  let ready=false;
  t.mock.method(globalThis,'fetch',(url,options)=>{
    assert.match(url,/^https:\/\/aihorde\.net\/api\/v2\/generate\//);
    if(url.endsWith('/async')){
      assert.equal(options.headers.apikey,'0000000000');
      assert.equal(JSON.parse(options.body).r2,false);
      return Response.json({id});
    }
    assert.equal(options.headers.apikey,undefined);
    if(url.endsWith('/check/'+id))return Response.json({done:ready,queue_position:2});
    return Response.json({generations:[{state:'ok',model:'SDXL 1.0',img:'iVBORw0KGgo='}]});
  });
  assert.deepEqual(await images.start('Limone su un tavolo',settings),{job:id});
  assert.deepEqual(await images.status(id),{position:2});
  ready=true;
  const result=await images.status(id);
  assert.equal(result.image.type,'image/png');
  assert.deepEqual([...new Uint8Array(await result.image.arrayBuffer())],[137,80,78,71,13,10,26,10]);
});

test('assistant history is tenant scoped and repeat writes do not duplicate tasks',async t=>{
  const engine=marketingPlan();
  const brief=engine.brief({task:'Lancio',offer:'Weekend',goal:'Prenotazioni',channel:'email'});
  const data={brief,plan:engine.draft(brief,{name:'Studio'}),note:'Rivedere il piano',provider:'template'};
  let saved, writes=0, permitted=true;
  t.mock.method(globalThis,'fetch',(url,options)=>{
    if(url.endsWith('/account'))return Response.json({$id:'member'});
    if(url.endsWith('/studio-workspaces/rows/team'))return Response.json({$id:'team',payload:'{"name":"Team"}'});
    if(url.includes('/teams/team/memberships'))return Response.json({memberships:permitted?[{userId:'member',confirm:true,roles:['editor']}]:[]});
    if(url.endsWith('/studio-ai-tasks/rows/task'))return saved ? Response.json(saved) : new Response(null,{status:404});
    if(url.endsWith('/studio-ai-tasks/rows')){
      writes++;
      const body=JSON.parse(options.body);
      assert.deepEqual(body.permissions,[]);
      assert.equal(body.data.studio,'team');
      saved={$id:body.rowId,...body.data};
      return Response.json(saved,{status:201});
    }
    if(url.includes('/studio-ai-tasks/rows?')){
      assert(new URL(url).searchParams.getAll('queries[]').map(JSON.parse).some(x=>x.attribute==='studio'&&x.values[0]==='team'));
      return Response.json({rows:[saved]});
    }
    assert.fail('Unexpected outbound request: '+url);
  });
  const args={method:'PUT',cookie:'editor',data};
  assert.equal((await request('api/aziende/team/assistente/task',args)).status,201);
  assert.equal((await request('api/aziende/team/assistente/task',args)).status,200);
  assert.equal(writes,1);
  assert.equal((await (await request('api/aziende/team/assistente',{cookie:'editor'})).json())[0].note,data.note);
  permitted=false;
  assert.equal((await request('api/aziende/team/assistente',{cookie:'other'})).status,403);
});

test('private campaign reads check team authorization and public pages require published status',async t=>{
  let published=false;
  t.mock.method(globalThis,'fetch',(url,options)=>{
    if(url.endsWith('/account')) {
      assert.equal(options.headers['X-Appwrite-Session'],'unrelated');
      assert.ok(!options.headers['X-Appwrite-Key']);
      return Response.json({$id:'other'});
    }
    if(url.endsWith('/studio-workspaces/rows/team'))return Response.json({$id:'team',payload:'{"name":"Private","catalog":[]}'});
    if(url.includes('/teams/team/memberships'))return Response.json({memberships:[]});
    if(url.endsWith('/studio-campaigns/rows/campaign'))return Response.json({$id:'campaign',studio:'team',
      payload:JSON.stringify({input,title:'Test',copy:'<script>test</script>',status:published?'published':'draft'})});
    assert.fail('Unexpected outbound request: '+url);
  });
  assert.equal((await request('api/aziende/team/campagne/campaign',{cookie:'unrelated'})).status,403);
  assert.equal((await request('campagna/campaign')).status,404);
  published=true;
  const response=await request('campagna/campaign');
  assert.equal(response.status,200);
  assert.match(await response.text(),/&lt;script&gt;test&lt;\/script&gt;/);
});

test('legacy workshop links preserve public windows and original copy without inventing a price',async t=>{
  const legacy={input:{brand:'Spiaggia 55',price:''},title:'Originale',copy:'Testo già pubblicato',
    status:'published',startsAt:'2026-01-01T00:00:00Z',endsAt:'2099-01-01T00:00:00Z'};
  const data=(id,item)=>({$id:id,payload:JSON.stringify(item)});
  t.mock.method(globalThis,'fetch',(url)=>{
    if(url.endsWith('/studio-workspaces/rows/legacy-spiaggia-55-bellaria')) return Response.json(data('legacy-spiaggia-55-bellaria',{name:'Spiaggia 55',teamId:'legacyTeam'}));
    if(url.includes('/studio-campaigns/rows?')) return Response.json({rows:[
      data('old',legacy),data('draft',{...legacy,status:'draft'}),data('expired',{...legacy,endsAt:'2000-01-01T00:00:00Z'})
    ]});
    if(url.endsWith('/studio-campaigns/rows/old'))return Response.json(data('old',legacy));
    if(url.endsWith('/studio-campaigns/rows/expired'))return Response.json(data('expired',{...legacy,endsAt:'2000-01-01T00:00:00Z'}));
    assert.fail('Unexpected outbound request: '+url);
  });
  const result=await request('p/spiaggia-55-bellaria');
  assert.equal(result.status,200);
  const html=await result.text();
  assert.match(html,/id="campagna-old"/);
  assert.doesNotMatch(html,/campagna-(draft|expired)/);
  const page=await request('campagna/old');
  assert.match(await page.text(),/Testo già pubblicato/);
  assert.equal((await request('campagna/expired')).status,404);
});

test('public profile index is opt-in and only lists active campaigns from its own profile',async t=>{
  let enabled=false;
  const record=($id,payload)=>({$id,payload:JSON.stringify(payload)});
  const item={status:'published',profileId:'harbour',title:'Menu & terrazza',copy:'Campagna pubblica'};
  t.mock.method(globalThis,'fetch',(raw)=>{
    const url=new URL(raw);
    if(url.pathname.endsWith('/studio-workspaces/rows/team'))return Response.json(record('team',{
      name:'Azienda',profiles:[{id:'harbour',name:'Porto <Nord>',publicPage:enabled,brand:{decisions:'Nota riservata'}}]}));
    assert.match(url.pathname,/studio-campaigns\/rows$/);
    const filters=url.searchParams.getAll('queries[]').map(JSON.parse);
    assert.deepEqual(filters.find(query=>query.attribute==='studio')?.values,['team']);
    if(filters.some(query=>query.method==='offset'))return Response.json({rows:[]});
    return Response.json({rows:[record('active',item),record('base',{...item,profileId:undefined,title:'Base'}),
      record('other',{...item,profileId:'centre',title:'Altra sede'}),record('draft',{...item,status:'draft',title:'Bozza riservata'}),
      record('expired',{...item,endsAt:'2000-01-01',title:'Scaduta'}),record('scheduled',{...item,startsAt:'2100-01-01',title:'Futura'})]});
  });
  assert.equal((await request('sede/team/harbour')).status,404);
  enabled=true;
  const page=await request('sede/team/harbour?canale=instagram');
  assert.equal(page.status,200);
  const html=await page.text();
  assert.match(html,/Porto &lt;Nord&gt;/);
  assert.match(html,/campagna\/active\?canale=instagram">Menu &amp; terrazza/);
  assert.doesNotMatch(html,/Nota riservata|Base|Altra sede|Bozza riservata|Scaduta|Futura/);
  assert.equal((await request('sede/team/harbour?pagina=2')).status,404);
});

test('profile pages scan past other profiles and resume without skipping matching campaigns',async t=>{
  const record=($id,payload)=>({$id,studio:'team',payload:JSON.stringify(payload)});
  const site=record('team',{name:'Azienda',profiles:[{id:'harbour',name:'Porto',publicPage:true},{id:'centre',name:'Centro'}]});
  const campaigns=[
    ...Array.from({length:35},(_,i)=>record('other-'+i,{profileId:'centre',status:'published',title:'Altra sede'})),
    ...Array.from({length:13},(_,i)=>record('mine-'+i,{profileId:'harbour',status:i===0?'draft':'published',title:'Offerta '+i,copy:'Testo'}))
  ];
  const requests=[
    ...Array.from({length:50},(_,i)=>record('request-other-'+i,{profileId:'centre',status:'new'})),
    record('request-mine',{profileId:'harbour',status:'new'})
  ];
  const plans=[
    ...Array.from({length:20},(_,i)=>record('plan-other-'+i,{profileId:'centre'})),
    record('plan-mine',{profileId:'harbour'})
  ];
  const read=[];
  t.mock.method(globalThis,'fetch',(raw,options)=>{
    const url=new URL(raw);
    if(url.pathname.endsWith('/account'))return Response.json({$id:'member'});
    if(url.pathname.endsWith('/memberships')){
      assert.equal(options.headers['X-Appwrite-Session'],'member');
      return Response.json({memberships:[{userId:'member',roles:['owner'],confirm:true}]});
    }
    if(url.pathname.endsWith('/studio-workspaces/rows/team'))return Response.json(site);
    const table=url.pathname.split('/').at(-2);
    const source={'studio-campaigns':campaigns,'studio-requests':requests,'studio-ai-tasks':plans}[table];
    assert.ok(source);
    const queries=url.searchParams.getAll('queries[]').map(JSON.parse);
    assert.deepEqual(queries.find(item=>item.attribute==='studio')?.values,['team']);
    const value=method=>queries.find(item=>item.method===method)?.values[0];
    const cursor=value('cursorAfter');
    const offset=cursor?source.findIndex(row=>row.$id===cursor)+1:value('offset')??0;
    read.push({table,offset});
    return Response.json({rows:source.slice(offset,offset+value('limit'))});
  });
  const api=async path=>(await request('api/aziende/team/'+path,{cookie:'member'})).json();
  const browse='campagne?pagina=1&profilo=harbour';
  const first=await api(browse);
  assert.deepEqual(first,{items:[],next:'other-29'});
  assert.equal(read.length,3);
  const second=await api(browse+'&after='+first.next);
  assert.deepEqual(second.items.map(item=>item.id),campaigns.slice(35,45).map(row=>row.$id));
  assert.equal(second.next,'mine-9');
  const third=await api(browse+'&after='+second.next);
  assert.deepEqual(third.items.map(item=>item.id),['mine-10','mine-11','mine-12']);
  assert.equal(third.next,null);
  const today=await api('panoramica?oggi=1&profilo=harbour');
  assert.equal(today.resume.id,'mine-0');
  assert.equal(today.unassigned,1);
  assert.equal(today.partial,false);
  assert.deepEqual((await api('richieste?pagina=1&profilo=harbour')).items.map(item=>item.id),['request-mine']);
  assert.deepEqual((await api('assistente?pagina=1&profilo=harbour')).items.map(item=>item.id),['plan-mine']);
  campaigns.unshift(...Array.from({length:20},(_,i)=>record('public-other-'+i,{profileId:'centre',status:'published',title:'Altra sede'})));
  const html=await(await request('sede/team/harbour')).text();
  assert.match(html,/campagna\/mine-1"/);
  assert.doesNotMatch(html,/Altra sede|campagna\/mine-0"/);
});

test('Appwrite profile assignments constrain private reads, writes and role changes',async t=>{
  const record=($id,payload)=>({$id,studio:'team',payload:JSON.stringify(payload)});
  const site={name:'Azienda',archive:{prompts:[{title:'Riservato'}]},catalog:[{name:'Listino comune',price:1200}],
    profiles:[{id:'harbour',name:'Porto',catalog:[{name:'Menu Porto',price:4500}]},{id:'centre',name:'Centro'}]};
  let roles=['editor'];
  const records=[record('mine',{profileId:'harbour',title:'Porto',status:'draft',image:'private-jpeg'}),record('other',{profileId:'centre',title:'Centro',status:'draft'}),
    record('base',{title:'Aziendale'})];
  t.mock.method(globalThis,'fetch',(raw,options)=>{
    const url=new URL(raw),path=url.pathname;
    const user=options.headers['X-Appwrite-Session'];
    if(path.endsWith('/account'))return Response.json({$id:user});
    if(path.endsWith('/studio-workspaces/rows/team'))return Response.json(record('team',site));
    if(path.endsWith('/teams/team/memberships/member')){
      if(options.method==='PATCH')roles=JSON.parse(options.body).roles;
      return Response.json({roles});
    }
    if(path.endsWith('/teams/team/memberships'))return Response.json({memberships:[{userId:user,confirm:true,roles:user==='owner'?['owner']:roles}]});
    if(path.includes('/rows/other'))return Response.json(records[1]);
    if(path.endsWith('/rows/new'))return new Response(null,{status:404});
    if(path.endsWith('/rows')&&options.method==='GET')return Response.json({rows:records});
    assert.fail(`${options.method} ${raw}`);
  });
  const owner=(path,data)=>request('api/aziende/team/'+path,{method:'PATCH',cookie:'owner',data});
  const editor=(path='',method='GET',data)=>request('api/aziende/team'+(path?'/'+path:''),{cookie:'editor',method,data});
  assert.equal((await owner('membri/member',{role:'admin',profileIds:['harbour']})).status,400);
  assert.equal((await owner('membri/member',{role:'editor',profileIds:['harbour']})).status,200);
  assert.equal(roles.length,3);
  const studio=await(await editor()).json();
  assert.equal(studio.scoped,true);
  assert.deepEqual(studio.profiles.map(item=>item.id),['harbour']);
  assert.equal(studio.archive,undefined);
  assert.deepEqual(studio.catalog,[]);
  const list=await(await editor('campagne?pagina=1')).json();
  assert.deepEqual(list.items.map(item=>item.id),['mine']);
  const today=await(await editor('panoramica?oggi=1&profilo=harbour')).json();
  assert.deepEqual(today.resume,{id:'mine',title:'Porto',hasImage:true});
  assert.equal((await editor('panoramica?oggi=1&profilo=centre')).status,404);
  assert.equal((await editor('campagne/other')).status,404);
  assert.equal((await editor('campagne/other','PUT',{profileId:'harbour'})).status,404);
  assert.equal((await editor('campagne/new','PUT',{profileId:'centre'})).status,404);
  assert.equal((await editor('campagne/new','PUT',{profileId:'harbour',offlineActor:'owner'})).status,403);
  assert.equal((await editor('campagne/new','PUT',{})).status,404);
  assert.equal((await editor('listino','PUT',{catalog:[],profileId:'centre'})).status,404);
  assert.equal((await editor('archivio','PUT',{})).status,403);
  assert.equal((await editor('assistente/other','PUT',{profileId:'harbour'})).status,404);
  assert.equal((await editor('immagine-ai?profilo=centre')).status,404);
  assert.equal((await owner('membri/member',{role:'operator'})).status,200);
  const requests=await(await editor('richieste?pagina=1')).json();
  assert.deepEqual(requests.items.map(item=>item.id),['mine']);
  assert.equal((await editor('richieste/other','PATCH',{status:'replied'})).status,404);
  assert.equal((await owner('membri/member',{role:'approver'})).status,200);
  assert.equal((await editor('revisioni/other')).status,404);
  assert.equal((await owner('membri/member',{role:'editor',profileIds:null})).status,200);
  assert.equal((await editor('campagne/other')).status,200);
});

test('AI profile stores ciphertext, isolates accounts and uses a saved credential only on the free gateway',async t=>{
  const {aiProfiles,aiSettings,rewriteOnline}=await import('../src/native-ai.mjs');
  const records=new Map();
  const system=async(path,{method='GET',data}={})=>{
    if(method==='PUT')records.set(path,data.data);
    if(method==='DELETE')records.delete(path);
    return records.get(path)??null;
  };
  const secret=Buffer.alloc(32,55).toString('base64url');
  const alice=aiProfiles(system,'alice',secret);
  const bob=aiProfiles(system,'bob',secret);
  const credential='sk-or-'+('x'.repeat(43));
  const upstream=t.mock.method(globalThis,'fetch',(url,options)=>{
    if(url.endsWith('/auth/keys')){
      const data=JSON.parse(options.body);
      assert.equal(data.code_challenge_method,'S256');
      assert.equal(data.code_verifier,'v'.repeat(43));
      return Response.json({key:credential});
    }
    assert.equal(options.headers.authorization,'Bearer '+credential);
    assert.equal(JSON.parse(options.body).model,'example/model:free');
    return Response.json({choices:[{message:{content:'Una nuova proposta'}}]});
  });
  const reply=(value,status=200)=>({value,status});
  const bad=(message,status=400)=>({message,status});
  const call=(method,section,content,profile=alice)=>aiSettings({method},section,profile,async()=>content,reply,bad);
  assert.equal((await call('POST','openrouter-oauth',{code:'valid-code',verifier:'v'.repeat(43)})).status,200);
  assert.equal(JSON.stringify([...records]).includes(credential),false);
  assert.equal((await call('GET')).value.connections.openrouter,'oauth');
  assert.equal((await call('GET',undefined,undefined,bob)).value.connections.openrouter,null);
  assert.equal(JSON.stringify(await call('GET')).includes(credential),false);
  const model='example/model:free';
  await call('PUT',undefined,{onlineModel:model,textProvider:'remote'});
  assert.equal((await call('GET')).value.preferences.onlineModel,model);
  assert.equal((await rewriteOnline({model,prompt:'Una campagna'},alice,reply,bad)).value.copy,'Una nuova proposta');
  assert.equal((await rewriteOnline({model:'example/paid',prompt:'Una campagna'},alice,reply,bad)).status,400);
  assert.equal(upstream.mock.callCount(),2);
  await call('DELETE','openrouter');
  assert.equal((await call('GET')).value.connections.openrouter,null);
  assert.equal((await call('PUT','horde',{key:'0000000000'})).status,400);
});

test('Kilo public client, private OAuth rotation and free-model restrictions',async t=>{
  const {aiProfiles}=await import('../src/native-ai.mjs');
  const {kiloClientDocument,kiloDiscovery,kiloConnection,rewriteKilo}=await import('../src/native-kilo.mjs');
  const rows=new Map();
  const system=async(path,{method='GET',data}={})=>{
    if(method==='POST'){
      const address=path+'/'+data.rowId;
      if(rows.has(address))throw Object.assign(Error('Connect operation already in progress'),{status:409});
      rows.set(address,data.data);
    }
    if(method==='PUT')rows.set(path,data.data);
    if(method==='DELETE')rows.delete(path);
    return rows.get(path)??null;
  };
  const manifest=kiloClientDocument();
  const metadata=await request('oauth/kilo-client.json');
  assert.deepEqual(await metadata.json(),manifest);
  const workerOrigin='https://studio55-cloud.quadrellif90.workers.dev';
  const workerManifest=kiloClientDocument(workerOrigin);
  assert.equal(workerManifest.client_id,workerOrigin+'/laboratorio/oauth/kilo-client.json');
  assert.deepEqual(workerManifest.redirect_uris,[workerOrigin+'/laboratorio/?kilo=1','http://127.0.0.1:3000/laboratorio/?kilo=1']);
  assert.equal(kiloDiscovery(workerOrigin).clientId,workerManifest.client_id);
  assert.equal(kiloDiscovery(workerOrigin).redirectUri,workerOrigin+'/laboratorio/?kilo=1');
  assert.equal(kiloDiscovery('https://other.invalid'),null);
  const servedWorkerDoc=await nativeStudio(new Request(workerOrigin+root+'oauth/kilo-client.json'),env,'runtime-key');
  assert.deepEqual(await servedWorkerDoc.json(),workerManifest);
  const credentials=aiProfiles(system,'account',Buffer.alloc(32,44).toString('base64url'));
  const api=(method,endpoint,input)=>kiloConnection({method},endpoint,credentials,async()=>input,reply,bad);
  const reply=(value,status=200)=>({value,status});
  const bad=(message,status=400)=>({message,status});
  const calls=t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('/token')) {
      assert.equal(options.body.get('client_id'),manifest.client_id);
      const initial=options.body.get('grant_type')==='authorization_code';
      if(initial)assert.equal(options.body.get('redirect_uri'),manifest.redirect_uris[0]);
      else assert.equal(options.body.get('refresh_token'),'original');
      return Response.json({scope:'kilo-gateway:inference',token_type:'Bearer',
        access_token:initial?'access-one':'access-two',refresh_token:initial?'original':'rotated',
        expires_in:initial?5:600});
    }
    if(url.endsWith('/revoke')) {
      assert.equal(options.body.get('token'),'rotated');
      return new Response(null,{status:200});
    }
    assert.equal(url,'https://ai-gateway.kilo.ai/api/v1/chat/completions');
    assert.equal(options.headers.authorization,'Bearer access-two');
    assert.equal(JSON.parse(options.body).model,'kilo-auto/free');
    return Response.json({choices:[{message:{content:'Una prova senza costi'}}]});
  });
  const input={code:'test-code',verifier:'a'.repeat(43),redirectUri:manifest.redirect_uris[0]};
  assert.equal((await api('POST','kilo-oauth',{...input,responseIssuer:'https://wrong.invalid'})).status,400);
  const connected=await api('POST','kilo-oauth',{...input,responseIssuer:'https://uts.kiloapps.io'});
  assert.equal(connected.value.source,'oauth');
  assert.equal((await credentials.get('kilo')).clientId,manifest.client_id);
  assert.equal(JSON.stringify([...rows]).includes('access-one'),false);
  assert.equal((await rewriteKilo({prompt:'Una campagna'},credentials,reply,bad)).status,400);
  assert.equal((await rewriteKilo({model:'openai/paid',prompt:'Una campagna',allowKilo:true},credentials,reply,bad)).status,400);
  const results=await Promise.allSettled(Array.from({length:2},()=>rewriteKilo({prompt:'Una campagna',allowKilo:true},credentials,reply,bad)));
  assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
  assert.equal(results.find(result=>result.status==='rejected').reason.status,409);
  assert.equal((await credentials.get('kilo')).refresh,'rotated');
  assert.equal(calls.mock.calls.filter(call=>call.arguments[0].endsWith('/token')).length,2);
  assert.equal((await api('DELETE','kilo')).status,200);
  assert.equal(await credentials.get('kilo'),null);
});

test('campaign link attribution stays on the form and accepts only known channels',async t=>{
  const stored={studio:'co',payload:JSON.stringify({industry:'restaurant',input:{brand:'Test',offer:'Ingresso',custom:[{value:'Riservato QA'}]},title:'Ingresso',
    status:'published',booking:true,copy:'Testo dell’offerta'}),$id:'campaign-id'};
  const created=[];
  const ids=new Set();
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('/studio-campaigns/rows/campaign-id'))return Response.json(stored);
    if(url.endsWith('/studio-workspaces/rows/co'))return Response.json({$id:'co',payload:'{"name":"Test"}'});
    assert.ok(url.endsWith('/studio-requests/rows'));
    const body=JSON.parse(options.body);
    if(ids.has(body.rowId))return new Response(null,{status:409});
    ids.add(body.rowId);
    created.push(JSON.parse(body.data.payload));
    return Response.json({});
  });
  const publicPage=await request('campagna/campaign-id?canale=whatsapp');
  const markup=await publicPage.text();
  assert.match(markup,/action="[^"]+richiesta\?canale=whatsapp"/);
  assert.match(markup,/data-industry="restaurant"/);
  assert.match(markup,/Richiedi un tavolo/);
  const noticeVersion=markup.match(/name="noticeVersion" value="([a-f0-9]{64})"/)[1];
  assert.doesNotMatch(markup,/Riservato QA/);
  const hostile=await request('campagna/campaign-id?canale=%3Cimg%3E');
  assert.doesNotMatch(await hostile.text(),/\?canale|<img>/);
  const data={name:'Cliente prova',email:'test@example.invalid',consent:true,source:'instagram'};
  assert.equal((await request('campagna/campaign-id/richiesta?canale=whatsapp',{method:'POST',data:{...data,consent:'false'}})).status,400);
  assert.equal((await request('campagna/campaign-id/richiesta?canale=whatsapp',{method:'POST',data})).status,201);
  assert.equal(created[0].source,'whatsapp');
  assert.equal(created[0].consentEvidence,undefined);
  assert.equal((await request('campagna/campaign-id/richiesta?canale=whatsapp',{method:'POST',data})).status,201);
  assert.equal(created.length,1);
  assert.equal((await request('campagna/campaign-id/richiesta?canale=altro',{method:'POST',data})).status,201);
  assert.equal(created[1].source,'direct');
  assert.equal((await request('campagna/campaign-id/richiesta?canale=whatsapp',{method:'POST',data:{...data,note:'Secondo orario',noticeVersion}})).status,201);
  assert.equal(created[2].note,'Secondo orario');
  assert.equal(created[2].consentEvidence.version,noticeVersion);
  assert.equal(created[2].consentEvidence.acceptedAt,created[2].date);
});

test('workspace separates operator and approver, invalidates a changed approval and attributes test variants',async t=>{
  const team='team',other='other',campaign='campaign';
  let seq=0,staged;
  const rows=new Map();
  const key=(table,id)=>'https://appwrite.example/v1/tablesdb/studio55-mirror/tables/'+table+'/rows/'+id;
  function put(table,id,object,studio){
    rows.set(key(table,id),{$id:id,$updatedAt:'v'+(++seq),studio,payload:JSON.stringify(object)});
  }
  put('studio-workspaces',team,{name:'Stabilimento',catalog:[{name:'Riservato',price:32000}],business:{requireReview:true,separateApproval:true,requiredChecks:['price'],services:['template']}});
  put('studio-workspaces',other,{name:'Altra azienda'});
  const data={input:{offer:'Feriale',brand:'Stabilimento',price:'279',list:'320',comparable:true},image:'/9j/2Q==',booking:true,compare:true,status:'draft',launch:{confirmed:['price']}};
  const created=[];
  t.mock.method(globalThis,'fetch',async(address,options)=>{
    const url=new URL(address);
    const actor=options.headers['X-Appwrite-Session'];
    if(url.pathname.endsWith('/account'))return Response.json({$id:actor,name:actor});
    if(url.pathname.includes('/memberships')){
      const entered=url.pathname.includes('/teams/team/');
      const roles={manager:'owner',editor:'editor',reviewer:'approver',operator:'operator'};
      return Response.json({memberships:entered&&roles[actor]?[{userId:actor,confirm:true,roles:[roles[actor]]}]:[]});
    }
    if(url.pathname.endsWith('/transactions')&&options.method==='POST')return Response.json({$id:'tx'});
    if(url.pathname.endsWith('/transactions/tx')){
      if(JSON.parse(options.body).commit){rows.set(staged.key,staged.row);staged=null;}
      return Response.json({});
    }
    if(options.method==='PATCH'){
      const {data}=JSON.parse(options.body);
      const old=rows.get(address);
      staged={key:address,row:{...old,...data,$updatedAt:'v'+(++seq)}};
      return Response.json(staged.row);
    }
    if(options.method==='POST'&&url.pathname.endsWith('/rows')){
      const {rowId,data}=JSON.parse(options.body);
      const addr=address+'/'+rowId;
      const record={$id:rowId,$updatedAt:'v'+(++seq),...data};
      rows.set(addr,record);
      if(address.includes('studio-requests'))created.push(JSON.parse(data.payload));
      return Response.json(record);
    }
    return rows.has(address)?Response.json(rows.get(address)):Response.json({}, {status:404});
  });
  const call=(path,cookie,method='GET',data)=>request('api/aziende/'+path,{cookie,method,data});
  const read=(id,actor,part='')=>call(id+part,actor);
  const draftPath=team+'/campagne/'+campaign;
  const saved=await call(draftPath,'editor','PUT',data);
  assert.equal(saved.status,201);
  const version=(await saved.json()).updatedAt;
  assert.equal((await read(other,'editor')).status,403);
  const limited=await(await read(team,'operator')).json();
  assert.deepEqual(limited.catalog,[]);
  assert.equal((await call(draftPath,'operator')).status,403);
  assert.equal((await call(draftPath,'reviewer')).status,403);
  assert.equal((await call(team+'/riscrivi','editor','POST',{prompt:'Prova'})).status,403);
  assert.equal((await call(draftPath,'manager','PUT',{...data,version,status:'published'})).status,409);
  const incomplete=await call(draftPath,'editor','PUT',{...data,launch:{},version,submitReview:true});
  assert.equal(incomplete.status,409);
  const submitted=await call(draftPath,'manager','PUT',{...data,version,submitReview:true,reviewNote:'Controlla il prezzo'});
  assert.equal(submitted.status,200);
  const pending=await submitted.json();
  assert.equal(pending.review.state,'pending');
  assert.equal(pending.review.history[0].note,'Controlla il prezzo');
  assert.equal((await call(team+'/revisioni/'+campaign,'editor','GET')).status,200);
  assert.equal((await call(team+'/revisioni/'+campaign,'editor','POST',{action:'approve',version:pending.updatedAt})).status,403);
  const own=await call(team+'/revisioni/'+campaign,'manager','GET');
  assert.equal((await own.json()).separateReviewerNeeded,true);
  assert.equal((await call(team+'/revisioni/'+campaign,'manager','POST',{action:'approve',version:pending.updatedAt})).status,403);
  const final=await call(team+'/revisioni/'+campaign,'reviewer','POST',{action:'approve',version:pending.updatedAt});
  assert.equal(final.status,200);
  const approved=await final.json();
  assert.equal(approved.state,'approved');
  assert.equal(approved.alternatives.length,2);
  assert.equal((await call(draftPath,'manager','PUT',{...data,title:'Prezzo cambiato',version:approved.updatedAt,status:'published'})).status,409);
  assert.equal((await call(draftPath,'manager','PUT',{...data,version:approved.updatedAt,status:'published'})).status,200);
  const variant=await request('campagna/'+campaign+'?variante=savings&canale=whatsapp');
  const html=await variant.text();
  assert.match(html,/Risparmia 41/);
  assert.match(html,/canale=whatsapp&amp;variante=savings/);
  assert.ok(html.includes('campagna/'+campaign+'/immagine.jpg'));
  const form=await request('campagna/'+campaign+'/richiesta?variante=savings&canale=whatsapp',{
    method:'POST',data:{name:'Cliente prova',email:'tenant-test@example.invalid',consent:true}
  });
  assert.equal(form.status,201);
  assert.equal(created[0].variant,'savings');
  assert.equal(created[0].source,'whatsapp');
  const requestId=[...rows.values()].find(record=>record.payload.includes('tenant-test@example.invalid')).$id;
  const requestExport=team+'/richieste/'+requestId;
  assert.equal((await call(requestExport,'operator')).status,403);
  assert.equal((await call(other+'/richieste/'+requestId,'manager')).status,403);
  const exported=await call(requestExport,'manager');
  assert.equal(exported.status,200);
  assert.match(exported.headers.get('cache-control'),/no-store/);
  const {richiesta}=await exported.json();
  assert.equal(richiesta.email,'tenant-test@example.invalid');
  assert.deepEqual(Object.keys(richiesta).sort(),['campaign','date','email','id','name','note','source']);
  const originalVersion=html.match(/name="noticeVersion" value="([a-f0-9]{64})"/)[1];
  const company=await(await read(team,'manager')).json();
  const notice={text:'Gestiamo la richiesta <come da informativa>.',url:'https://example.invalid/privacy?a=1&b=2'};
  const input={notice,version:company.updatedAt};
  assert.equal((await call(team+'/informativa-richieste','editor','PUT',input)).status,403);
  assert.equal((await call(team+'/informativa-richieste','manager','PUT',{...input,notice:{...notice,url:'javascript:alert(1)'}})).status,400);
  const changed=await call(team+'/informativa-richieste','manager','PUT',input);
  assert.equal(changed.status,200);
  assert.deepEqual((await changed.json()).requestNotice,notice);
  assert.equal((await call(team+'/informativa-richieste','manager','PUT',input)).status,409);
  const updated=await(await request('campagna/'+campaign)).text();
  assert.match(updated,/Gestiamo la richiesta &lt;come da informativa&gt;\./);
  assert.match(updated,/https:\/\/example\.invalid\/privacy\?a=1&amp;b=2/);
  const version2=updated.match(/name="noticeVersion" value="([a-f0-9]{64})"/)[1];
  assert.notEqual(version2,originalVersion);
  const submit=version=>request('campagna/'+campaign+'/richiesta',{method:'POST',
    data:{name:'Cliente',email:'fresh-notice@example.invalid',consent:true,...(version?{noticeVersion:version}:{})}});
  assert.equal((await submit(originalVersion)).status,409);
  assert.equal((await submit()).status,409);
  assert.equal(created.length,1);
  assert.equal((await submit(version2)).status,201);
  assert.deepEqual(created[1].consentEvidence,{...notice,version:version2,acceptedAt:created[1].date,
    label:'Autorizzo l’uso dei dati per rispondere a questa richiesta.'});
});

test('portable backup seals only content, rejects tampering and scopes repeatable copy ids',async()=>{
  const backup=workspaceBackup();
  const data=backup.build({id:'azienda-1',name:'Azienda QA',members:['private'],
    catalog:[{id:'rate-1',name:'Giornata QA',price:12000}],
    archive:{tasks:[{id:'task-1',title:'Controllo QA',body:'Prova',completed:true}]}
  },[{id:'camp-1',title:'Test autentico',input:{offer:'Prova'},status:'published',image:'/9j/2Q==',
    review:{history:['riservato']},launch:{checks:['conditions'],confirmed:['conditions']}}]);
  assert.equal(data.campaigns[0].status,undefined);
  assert.equal(data.campaigns[0].review,undefined);
  assert.equal(data.campaigns[0].launch.confirmed,undefined);
  assert.equal(data.members,undefined);
  assert.equal(data.archive.tasks[0].completed,true);
  const passphrase='passphrase backup di test';
  const file=content=>new Blob([content]);
  const encrypted=await backup.encrypt(data,passphrase);
  assert.doesNotMatch(encrypted,/Azienda QA|Test autentico/);
  assert.deepEqual(await backup.decrypt(file(encrypted),passphrase),JSON.parse(JSON.stringify(data)));
  await assert.rejects(backup.decrypt(file(encrypted),'passphrase sbagliata'),/Passphrase errata/);
  const envelope=JSON.parse(encrypted);
  envelope.cipher=(envelope.cipher[0]==='A'?'B':'A')+envelope.cipher.slice(1);
  await assert.rejects(backup.decrypt(file(JSON.stringify(envelope)),passphrase),/file alterato/);
  await assert.rejects(backup.decrypt(file('{"catalog":[]}'),passphrase),/non è un backup/);
  const id=await backup.restoredId('azienda-2',data.workspaceId,'campaign','camp-1');
  assert.match(id,/^copy-[a-f0-9]{30}$/);
  assert.equal(await backup.restoredId('azienda-2',data.workspaceId,'campaign','camp-1'),id);
  assert.notEqual(await backup.restoredId('azienda-3',data.workspaceId,'campaign','camp-1'),id);
});

test('backup settings are filtered, atomically added by managers and preserve configured settings',async t=>{
  let stored={$id:'team',$updatedAt:'v1',payload:JSON.stringify({name:'QA',catalog:[{name:'Listino',price:1000}]})};
  let staged,writes=0,role='editor';
  t.mock.method(globalThis,'fetch',(address,options)=>{
    const url=new URL(address);
    if(url.pathname.endsWith('/account'))return Response.json({$id:'member'});
    if(url.pathname.endsWith('/teams/team/memberships'))return Response.json({memberships:[{userId:'member',confirm:true,roles:[role]}]});
    if(url.pathname.endsWith('/studio-workspaces/rows/team')){
      if(options.method==='PATCH'){
        const data=JSON.parse(options.body);
        assert.equal(data.transactionId,'tx');
        staged=data.data.payload;
      }
      return Response.json(stored);
    }
    if(url.pathname.endsWith('/transactions'))return Response.json({$id:'tx'});
    if(url.pathname.endsWith('/transactions/tx')){
      assert.equal(JSON.parse(options.body).commit,true);
      stored={...stored,$updatedAt:'v2',payload:staged};writes++;
      return Response.json({});
    }
    assert.fail('Unexpected outbound request: '+address);
  });
  const put=async(version,settings)=>request('api/aziende/team/impostazioni-backup',
    {method:'PUT',cookie:'actor',data:{version,settings}});
  const config={brand:{background:'#112233',accent:'#ddeeff',tone:'Tono QA',creds:'outside'},
    business:{sector:'retail',requireReview:true,recipes:[{name:'Promo QA',channel:'email'}],apiKey:'outside'}};
  assert.equal((await put('v1',config)).status,403);
  role='admin';
  assert.equal((await put('v0',config)).status,409);
  assert.equal((await put('v1',{brand:{...config.brand,logo:'invalid'}})).status,400);
  const added=await put('v1',config);
  assert.equal(added.status,200);
  const value=await added.json();
  assert.equal(value.business.recipes[0].name,'Promo QA');
  assert.equal(value.brand.tone,'Tono QA');
  assert.equal(value.catalog[0].price,1000);
  assert.doesNotMatch(stored.payload,/outside/);
  assert.equal((await put('v2',config)).status,200);
  assert.equal((await put('v2',{business:{...config.business,sector:'beach'}})).status,409);
  assert.equal(writes,1);
});

test('assistant list pricing persists without sharing the catalog snapshot in prompts',()=>{
  const planner=marketingPlan();
  const raw={task:'Crea una campagna',offer:'Postazione prova',goal:'Prenotazioni',channel:'google',
    offerSetup:{catalogRef:'Voce interna QA',list:32000,price:'279',comparable:true,strategy:'experience',goal:'book'}};
  const brief=planner.brief(raw);
  assert.deepEqual(planner.brief(JSON.parse(JSON.stringify(brief))),brief);
  assert.throws(()=>planner.brief({...raw,offerSetup:{...raw.offerSetup,price:'279,999'}}),/Controlla i dati/);
  const prompt=planner.prompt(brief,{name:'Studio'},[]);
  assert.doesNotMatch(prompt,/Voce interna QA|32000|279/);
  assert.match(prompt,/Valore prima del prezzo/);
  const withSaving=planner.prompt({...brief,offerSetup:{...brief.offerSetup,strategy:'savings'}},{name:'Studio'},[],
    {risparmio:'41 euro'});
  assert.match(withSaving,/"risparmio":"41 euro"/);
});

test('sector profiles adapt briefs, metrics, visual direction and default offers',()=>{
  const domain=businessWorkspace(),planner=marketingPlan(),offer=offerEngine();
  const businesses=[
    [{name:'Spiaggia Campione',sector:'Turismo'},'beach','Zona o fila','orizzonte diritto','prenotazioni di postazioni','Chiedi disponibilità in spiaggia'],
    [{name:'Trattoria Campione',sector:'Ristorazione'},'restaurant','Fascia oraria','luce laterale calda','coperti confermati','Richiedi un tavolo'],
    [{name:'Negozio Campione',sector:'Commercio'},'retail','Prodotto o categoria','fondale pulito','acquisti confermati','Richiedi informazioni sul prodotto']
  ];
  for(const [company,id,field,visual,metric,cta] of businesses){
    const settings=domain.workspaceConfig(company);
    const profile=domain.profile(settings.sector);
    assert.equal(settings.sector,id);
    assert.equal(settings.fields[0],field);
    const brief=planner.brief({task:'Prepara una campagna',offer:'Proposta QA',goal:'Richieste',channel:'email',
      facts:[{label:field,value:'Dettaglio verificato'}]});
    const result=planner.read(planner.draft(brief,company,null,profile),{minimumActions:3});
    assert.ok(result.imagePrompt.includes(visual));
    assert.ok(result.actions[1].metric.includes(metric));
    assert.ok(result.copy.includes(cta));
    assert.ok(result.copy.includes(field+': Dettaglio verificato'));
    assert.ok(planner.prompt(brief,company,[],undefined,profile).includes(profile.label));
    assert.ok(offer.build({offer:brief.offer,brand:company.name,goal:profile.goal},profile).variants[0].body.includes(cta));
  }
  assert.equal(domain.workspaceConfig({sector:'Ristorazione',business:{sector:'generic'}}).sector,'generic');
  assert.equal(domain.workspaceConfig({sector:'Altro'}).sector,'generic');
});

test('guided campaign adapts the launch and copy to channel, strategy and goal',()=>{
  const plan=marketingPlan(),restaurant=businessWorkspace().profile('restaurant');
  const company={name:'Trattoria Campione',sector:'Ristorazione',brand:{decisions:'Nota interna'}};
  const base={task:'Presenta il nuovo menu',offer:'Cena del giovedì',goal:'Prenotazioni',channel:'instagram',
    facts:[{label:'Menu o formula',value:'Tre portate'}],
    offerSetup:{catalogRef:'Voce riservata',list:4200,price:'35',strategy:'experience',goal:'book'}};
  const draft=(channel,strategy,goal='book')=>plan.read(plan.draft(plan.brief({...base,channel,
    offerSetup:{...base.offerSetup,strategy,goal}}),company,null,restaurant),{minimumActions:3});
  const instagram=draft('instagram','experience');
  assert.match(instagram.copy,/^Menu o formula: Tre portate/);
  assert.match(instagram.actions[1].action,/foto.*storia/);
  assert.match(instagram.imagePrompt,/inquadratura verticale/i);
  const whatsapp=draft('whatsapp','booking');
  assert.match(whatsapp.copy,/^Cena del giovedì.*\n\nRichiedi un tavolo\./);
  assert.match(whatsapp.actions[1].action,/contatti autorizzati/);
  assert.doesNotMatch(whatsapp.copy,/35|42|Nota interna|Voce riservata/);
  const email=draft('email','experience','return');
  assert.match(email.copy,/prossima visita/);
  assert.match(email.actions[2].metric,/ritorno/);
  const manual=plan.brief({...base,offerSetup:undefined,objective:'sell'});
  assert.equal(plan.brief(JSON.parse(JSON.stringify(manual))).objective,'sell');
  assert.match(plan.draft(manual,company,null,restaurant).actions[2].metric,/Acquisti/);
  assert.equal(plan.brief({...manual,objective:'altro'}).objective,undefined);
});

test('editable graphic settings retain the bounded JPEG and default invalid controls',()=>{
  const graphics=campaignGraphics();
  const setting=graphics.normalize({format:'story',layout:'editorial',x:72,y:-10,source:'/9j/2Q==',private:'excluded'});
  assert.deepEqual(setting,{format:'story',layout:'editorial',x:72,y:0,source:'/9j/2Q=='});
  assert.deepEqual(graphics.normalize({format:'other',layout:'weird',x:'invalid'}),{format:'feed',layout:'auto',x:50,y:50});
  assert.throws(()=>graphics.normalize({source:'data:text/html;base64,abc'}),/JPEG compresso/);
  assert.throws(()=>graphics.normalize({source:'/9j/'+('a'.repeat(120000))}),/JPEG compresso/);
});

test('brand sources discover public references without treating markup or credentials as settings',async()=>{
  const {brandSources}=await import('../src/brand-sources.mjs');
  const {extractSource,publicIPv4}=await import('../src/public-source-reader.mjs');
  const source=brandSources();
  for(const ip of ['127.0.0.1','169.254.169.254','10.2.3.4','192.168.10.1','100.100.100.200','::1'])assert.equal(publicIPv4(ip),false);
  assert.equal(publicIPv4('8.8.8.8'),true);
  for(const url of ['http://example.com','https://127.0.0.1','https://company.internal','https://name:password@company.it','https://company.it?token=redacted'])
    assert.throws(()=>source.publicURL(url));
  const html='<meta content="Casa &amp; Mare" property="og:title"><meta name="theme-color" content="#e98630"><h1>Menu di stagione</h1><a href="/menu">Menu</a><a href="https://instagram.com/casaemare">Instagram</a><script>window.secret="non importare"</script>';
  const data=extractSource(html,new URL('https://casaemare.it'));
  assert.equal(data.title,'Casa & Mare');
  assert.equal(data.background,'#e98630');
  assert.ok(data.ideas.some(idea=>idea.includes('tavolo')));
  assert.deepEqual(data.links.map(item=>item.label),['Menu','Instagram']);
  assert.doesNotMatch(JSON.stringify(data),/non importare/);
  const links=source.config({links:[...data.links,data.links[0]],layout:'editorial',visual:'Luce naturale',unknown:'ignored'});
  assert.equal(links.links.length,2);
  assert.equal(links.unknown,undefined);
  const linktree=extractSource('<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{pageProps:{links:[{url:'https://casaemare.it',title:'Sito'}]}}})+'</script>',new URL('https://linktr.ee/casaemare'));
  assert.equal(linktree.links[0].label,'Sito');
});

test('public source reading checks DNS over HTTPS and every redirect before fetching',async t=>{
  const {inspectPublicSource}=await import('../src/public-source-reader.mjs');
  const calls=[];
  const dns=(...answers)=>Response.json({Status:0,Answer:answers.map(data=>({type:1,data}))});
  t.mock.method(globalThis,'fetch',async(url,options={})=>{
    const address=String(url);
    calls.push({url:address,method:options.method??'GET',redirect:options.redirect});
    if(address.startsWith('https://cloudflare-dns.com/dns-query')){
      const name=new URL(address).searchParams.get('name');
      if(name==='casaemare.it'||name==='rimando.it')return dns('93.184.216.34');
      if(name==='loop.it')return dns('93.184.216.34');
      if(name==='localtest.me')return dns('127.0.0.1');
      return Response.json({Status:3,Answer:[]});
    }
    if(address==='https://casaemare.it/')return new Response('<title>Casa &amp; Mare</title>',{status:200,headers:{'content-type':'text/html; charset=utf-8'}});
    if(address==='https://rimando.it/')return new Response(null,{status:301,headers:{location:'https://localtest.me/'}});
    if(address.startsWith('https://loop.it/'))return new Response(null,{status:302,headers:{location:'https://loop.it/again'}});
    throw Error('Unexpected fetch '+address);
  });
  const page=await inspectPublicSource('https://casaemare.it/');
  assert.equal(page.title,'Casa & Mare');
  assert.ok(calls.some(call=>call.url==='https://cloudflare-dns.com/dns-query?name=casaemare.it&type=A'));
  assert.equal(calls.find(call=>call.url==='https://casaemare.it/').redirect,'manual');
  calls.length=0;
  await assert.rejects(()=>inspectPublicSource('https://rimando.it/'),/indirizzo Internet pubblico/);
  assert.equal(calls.some(call=>call.url==='https://localtest.me/'),false);
  calls.length=0;
  await assert.rejects(()=>inspectPublicSource('https://localtest.me/'),/indirizzo Internet pubblico/);
  assert.equal(calls.some(call=>call.url==='https://localtest.me/'),false);
  await assert.rejects(()=>inspectPublicSource('https://loop.it/'),/troppi reindirizzamenti/);
  await assert.rejects(()=>inspectPublicSource('https://assente.it/'),error=>error.code==='ENOTFOUND');
});

test('catalog reader assets can be injected by the Worker runtime',async()=>{
  const {catalogReaderAsset,setCatalogReaderAssets}=await import('../src/catalog-readers.mjs');
  setCatalogReaderAssets({'pdf.worker.mjs':'export default "worker";'});
  assert.equal(await catalogReaderAsset('pdf.worker.mjs'),'export default "worker";');
  assert.equal(await catalogReaderAsset('unknown.mjs'),null);
  setCatalogReaderAssets({});
});


test('encrypted backups carry approved sources and preserve existing company inspiration',async()=>{
  const {brandSources}=await import('../src/brand-sources.mjs');
  const source=brandSources(),backup=workspaceBackup(source.config);
  const inspiration={links:[{label:'Sito',url:'https://studioprova.it'}],layout:'cover',visual:'Luce del mattino'};
  const data=backup.build({id:'azienda-qa',name:'Azienda QA',inspiration},[],businessWorkspace().config);
  const locked=await backup.encrypt(data,'passphrase sintetica fonti');
  assert.doesNotMatch(locked,/studioprova/);
  const opened=await backup.decrypt(new Blob([locked]),'passphrase sintetica fonti');
  assert.deepEqual(backup.settingsPlan({},opened.settings,businessWorkspace().config).add.inspiration,source.config(inspiration));
  const destination={inspiration:{...inspiration,layout:'editorial'}};
  assert.deepEqual(backup.settingsPlan(destination,opened.settings,businessWorkspace().config).conflicts,['inspiration']);
  const incompatible={...data,settings:{inspiration:{links:[{url:'https://127.0.0.1'}]}}};
  await assert.rejects(backup.encrypt(incompatible,'passphrase sintetica fonti'),/HTTPS pubblico/);
});


test('graphic headline avoids duplicating verified savings and automatic crop preserves product subjects',()=>{
  const graphics=campaignGraphics();
  assert.equal(graphics.headline('','Risparmia 41 € su Una giornata al mare','Una giornata al mare','Risparmia 41 € su Una giornata al mare','savings'),
    'Una giornata al mare');
  assert.equal(graphics.headline('Sabato al mare','Titolo pubblico','Offerta','Titolo pubblico','savings'),'Sabato al mare');
  assert.equal(graphics.headline('','Titolo scelto dal titolare','Offerta','Titolo automatico','savings'),'Titolo scelto dal titolare');
  assert.equal(graphics.normalize({fit:'contain',headline:' Mare '}).headline,'Mare');
  const fit=graphics.imagePlacement(512,512,1080,620,'auto',true);
  assert.deepEqual(fit,{width:620,height:620,left:230,top:0,preserve:true});
  const cover=graphics.imagePlacement(512,512,1080,620,'cover',true,50,100);
  assert.equal(cover.preserve,false);
  assert.equal(cover.top,-460);
});

test('editorial portraits fill their own frame without obscuring the campaign copy',()=>{
  const graphics=campaignGraphics();
  const image={width:400,height:600};
  for(const [width,height] of [[1080,1350],[1080,1080],[1080,1920]]){
    for(const fit of ['auto','contain','cover']){
      let photo,cta;
      const noop=()=>{};
      const ctx={fillRect:noop,measureText:text=>({width:text.length*16}),save:noop,restore:noop,
        beginPath:noop,rect:noop,clip:noop,roundRect:noop,fill:noop,
        drawImage:(_image,...bounds)=>{photo=bounds;},fillText:(text,x,y)=>{if(text==='Prenota il tavolo')cta=y;}};
      graphics.draw({getContext:()=>ctx},{width,height,image,layout:'editorial',fit,
        title:'Cena del giovedì',brand:'Trattoria',callToAction:'Prenota il tavolo'});
      const [x,y,w,h]=photo;
      if(fit==='cover'){
        assert.ok(y<0);
        continue;
      }
      assert.ok(Math.abs(w/h-image.width/image.height)<.00001);
      assert.ok(Math.abs(x+w/2-width/2)<.00001);
      assert.ok(h>height*.45);
      assert.ok(cta>y+h&&cta<height);
    }
  }
});

test('poster distinguishes the verified discount and keeps long copy readable in every format',()=>{
  const graphics=campaignGraphics(),engine=offerEngine();
  const offer=engine.build({...input,comparable:true});
  assert.deepEqual(graphics.amounts(offer,'experience',engine.euro),{});
  assert.deepEqual(graphics.amounts({...offer,saving:null},'savings',engine.euro),{price:engine.euro(27900)});
  const amounts=graphics.amounts(offer,'savings',engine.euro);
  assert.deepEqual(graphics.normalize({layout:'poster'}).layout,'poster');
  for(const [width,height] of [[1080,1350],[1080,1080],[1080,1920],[1200,628]]){
    const calls=[];
    const noop=()=>{};
    const ctx={fillRect:noop,measureText:text=>({width:text.length*(Number.parseFloat(ctx.font.split(' ')[1])||15)*.56}),
      save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,drawImage:noop,
      fillText:(value,x,y,max)=>calls.push({value,x,y,max,size:Number.parseFloat(ctx.font.split(' ')[1])})};
    graphics.draw({getContext:()=>ctx},{layout:'auto',width,height,image:{width:600,height:900},brand:'Spiaggia Campione',
      title:'Una settimana di relax sulla costa con tutta la famiglia',benefit:'Ombrellone e due lettini',
      period:'Dal 7 al 13 giugno',callToAction:'Verifica la disponibilità in spiaggia',...amounts});
    for(const text of calls){
      assert.ok(text.x>=0&&text.x+text.max<=width&&text.y>=0&&text.y+text.size<=height);
    }
    assert.equal(calls.filter(item=>item.value===amounts.saving).length,1);
    assert.equal(calls.filter(item=>item.value===amounts.price).length,1);
    assert.ok(calls.some(item=>item.value.includes('con\u00a0tutta')));
    if(height===1920)assert.ok(calls.at(-1).y+calls.at(-1).size<height*.88);
  }
});

test('campaign profiles override only selected identity and preserve dedicated catalogs and backups',async()=>{
  const {campaignProfiles}=await import('../src/campaign-profiles.mjs');
  const {brandSources}=await import('../src/brand-sources.mjs');
  const source=brandSources(),profiles=campaignProfiles(source.config);
  const base={id:'team-qa',name:'Azienda QA',brand:{tone:'Familiare',background:'#112233'},catalog:[{name:'Comune',price:1200}]};
  const center=profiles.normalize('center',{name:'Centro',tone:'Essenziale',ownCatalog:true,layout:'cover',action:'Prenota in centro'},
    {catalog:[{name:'Mezzogiorno',price:2500}]});
  const shore=profiles.normalize('shore',{name:'Mare'});
  const company={...base,profiles:[center,shore]};
  assert.deepEqual(profiles.effective(company,'center').brand,{tone:'Essenziale',background:'#112233'});
  assert.equal(profiles.effective(company,'center').action,'Prenota in centro');
  assert.equal(profiles.catalog(company,'center')[0].name,'Mezzogiorno');
  assert.equal(profiles.catalog(company,'shore')[0].name,'Comune');
  assert.throws(()=>profiles.catalogForWrite(company,'foreign'),/non disponibile/);
  const backup=workspaceBackup(source.config,profiles.portable);
  const result=backup.build({...company,brand:{...company.brand,accent:'#ddeeff'}},
    [{id:'draft-1',title:'Prova',profileId:'center'}],businessWorkspace().config);
  assert.equal(result.campaigns[0].profileId,'center');
  assert.equal(result.settings.profiles[0].catalog[0].price,2500);
});
