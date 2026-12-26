import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';
import { incrementAnalytics } from '../src/studio-analytics.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-26T10:00:00.000Z';
const profileRole=id=>'s-'+createHash('sha256').update(id).digest('hex').slice(0,32);

function database(){
  const db=new DatabaseSync(':memory:');
  db.exec(schema);
  const binding={
    prepare(sql){
      const statement=db.prepare(sql);
      const wrap=params=>({
        all:async()=>({success:true,results:statement.all(...params)}),
        run:async()=>{
          const result=statement.run(...params);
          return {success:true,meta:{changes:Number(result.changes)}};
        },
        first:async()=>statement.get(...params)??null
      });
      return {...wrap([]),bind(...params){return wrap(params);}};
    }
  };
  return {db,binding};
}

async function seed(){
  const {db,binding}=database();
  const insertUser=db.prepare('INSERT INTO studio_users (id,email,name,password,created_at) VALUES (?,?,?,?,?)');
  insertUser.run('owner-stats','owner-s@example.invalid','Titolare Statistiche',await hashPassword('password owner stats'),stamp);
  insertUser.run('admin-stats','admin-s@example.invalid','Amministratore Statistiche',await hashPassword('password admin stats'),stamp);
  insertUser.run('editor-stats','editor-s@example.invalid','Editor Statistiche',await hashPassword('password editor stats'),stamp);
  insertUser.run('operator-stats','operator-s@example.invalid','Operatore Statistiche',await hashPassword('password operator stats'),stamp);
  db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)').run('team-qa','Azienda QA',stamp);
  const insertMember=db.prepare('INSERT INTO studio_memberships (id,team_id,user_id,email,name,roles,confirm,secret,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insertMember.run('m-owner','team-qa','owner-stats','owner-s@example.invalid','Titolare Statistiche',JSON.stringify(['owner']),1,null,stamp);
  insertMember.run('m-admin','team-qa','admin-stats','admin-s@example.invalid','Amministratore Statistiche',JSON.stringify(['admin']),1,null,stamp);
  insertMember.run('m-editor','team-qa','editor-stats','editor-s@example.invalid','Editor Statistiche',JSON.stringify(['editor']),1,null,stamp);
  insertMember.run('m-operator','team-qa','operator-stats','operator-s@example.invalid','Operatore Statistiche',
    JSON.stringify(['operator','profile-scoped',profileRole('p-qa')]),1,null,stamp);
  const insertRow=db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)');
  const row=(kind,id,studio,payload)=>insertRow.run(kind,id,studio,JSON.stringify(payload),stamp,stamp);
  row('studio-workspaces','team-qa',null,{name:'Azienda QA',sector:'generic',profiles:[
    {id:'p-qa',name:'Profilo QA',publicPage:true},{id:'p-2',name:'Profilo 2',publicPage:true}]});
  const input={brand:'Azienda QA',offer:'Offerta QA',price:'20',list:'25',cost:'10',floor:'15',margin:'10',
    comparable:true,period:'Giugno',conditions:'Condizioni QA'};
  row('studio-campaigns','camp-1','team-qa',{status:'published',profileId:'p-qa',profileName:'Profilo QA',
    title:'Campagna QA',copy:'Testo pubblico',booking:true,compare:true,input});
  row('studio-campaigns','camp-2','team-qa',{status:'published',profileId:'p-2',profileName:'Profilo 2',
    title:'Campagna 2',copy:'Testo due',booking:true,input:{...input,offer:'Offerta due',price:'30',list:'35',comparable:true}});
  row('studio-campaigns','camp-3','team-qa',{status:'draft',title:'Bozza QA',copy:'Bozza',booking:false,input});
  row('studio-requests','req-keep','team-qa',{campaign:'Campagna QA',campaignId:'camp-1',name:'Cliente QA',
    email:'cliente@example.invalid',note:'Nota',date:'2026-12-26T09:00:00.000Z',status:'new',consent:true});
  return {db,binding};
}

async function login(binding,email,password){
  const response=await nativeStudio(new Request(origin+'/laboratorio/api/auth/login',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email,password})
  }),{DB:binding});
  assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie')??'';
  const secret=decodeURIComponent(/__Host-studio55=([^;]+);/.exec(cookie)?.[1]??'');
  assert.match(secret,/^[0-9a-f]{64}$/);
  return secret;
}

const call=(binding,path,{cookie,method='GET',data}={})=>nativeStudio(new Request(origin+'/laboratorio/api/'+path,{
  method,headers:{origin,'content-type':'application/json',...(cookie?{cookie:'__Host-studio55='+cookie}:{})},
  body:data===undefined?undefined:JSON.stringify(data)
}),{DB:binding});
const publicGet=(binding,path)=>nativeStudio(new Request(origin+'/laboratorio/'+path),{DB:binding});
const publicPost=(binding,path,data,{requestOrigin=origin}={})=>nativeStudio(new Request(origin+'/laboratorio/'+path,{
  method:'POST',headers:{...(requestOrigin?{origin:requestOrigin}:{}),'content-type':'application/json'},
  body:data===undefined?undefined:JSON.stringify(data)
}),{DB:binding});
const analyticsRows=db=>db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-analytics'").all().map(row=>JSON.parse(row.payload));

async function seedSummary(binding,entry){
  for(const [type,time] of [['views',entry.views??0],['clicks',entry.clicks??0],['submissions',entry.submissions??0]])
    for(let index=0;index<time;index++)await incrementAnalytics(binding,{studio:'team-qa',campaignId:entry.campaignId??'',
      profileId:entry.profileId??'',channel:entry.channel,variant:entry.variant??'',type});
}

test('public campaign and profile pages record anonymous views, clicks and form submissions in D1',async()=>{
  const {db,binding}=await seed();
  const page=await publicGet(binding,'campagna/camp-1?canale=instagram&variante=savings');
  assert.equal(page.status,200);
  assert.equal(page.headers.get('set-cookie'),null);
  const markup=await page.text();
  assert.match(markup,/data-analytics-page="campagna"/);
  assert.match(markup,/data-analytics-campaign="camp-1"/);
  assert.match(markup,/data-analytics-channel="instagram"/);
  assert.match(markup,/data-analytics-variant="savings"/);
  assert.match(markup,/studio\.js/);
  let rows=analyticsRows(db);
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0],{campaignId:'camp-1',profileId:'p-qa',channel:'instagram',variant:'savings',views:1,clicks:0,submissions:0});

  await publicGet(binding,'campagna/camp-1?canale=instagram&variante=savings');
  await publicGet(binding,'campagna/camp-1?canale=whatsapp');
  rows=analyticsRows(db);
  assert.equal(rows.find(row=>row.channel==='instagram'&&row.variant==='savings').views,2);
  const whatsapp=rows.find(row=>row.channel==='whatsapp');
  assert.deepEqual([whatsapp.variant,whatsapp.views],[ '',1]);

  const click=await publicPost(binding,'eventi',{tipo:'clic',campagna:'camp-1',canale:'instagram',variante:'savings'});
  assert.equal(click.status,202);
  await publicPost(binding,'eventi',{tipo:'clic',campagna:'camp-1',canale:'instagram',variante:'savings'});
  assert.equal((await publicPost(binding,'eventi',{tipo:'clic',campagna:'unknown',canale:'instagram'})).status,202);
  assert.equal((await publicPost(binding,'eventi',{tipo:'clic',campagna:'camp-3',canale:'instagram'})).status,202);
  assert.equal((await publicPost(binding,'eventi',{tipo:'clic',campagna:'camp-1',canale:'instagram'},{requestOrigin:'https://other.invalid'})).status,403);
  assert.equal((await publicGet(binding,'eventi')).status,405);
  rows=analyticsRows(db);
  const instagram=rows.find(row=>row.channel==='instagram'&&row.variant==='savings');
  assert.deepEqual([instagram.views,instagram.clicks,instagram.submissions],[2,2,0]);

  const form={name:'Cliente QA',email:'cliente@example.invalid',consent:true,note:'Richiesta QA'};
  assert.equal((await publicPost(binding,'campagna/camp-1/richiesta?canale=instagram&variante=savings',form)).status,201);
  assert.equal((await publicPost(binding,'campagna/camp-1/richiesta?canale=instagram&variante=savings',form)).status,201);
  assert.equal((await publicPost(binding,'campagna/camp-1/richiesta?canale=instagram&variante=savings',{...form,consent:false})).status,400);
  rows=analyticsRows(db);
  assert.deepEqual(rows.find(row=>row.channel==='instagram'&&row.variant==='savings').submissions,1);
  assert.equal(rows.length,2);

  const profile=await publicGet(binding,'sede/team-qa/p-qa?canale=instagram');
  assert.equal(profile.status,200);
  assert.equal(profile.headers.get('set-cookie'),null);
  const profileMarkup=await profile.text();
  assert.match(profileMarkup,/data-analytics-page="profilo"/);
  assert.match(profileMarkup,/data-analytics-campaign="camp-1"/);
  assert.match(profileMarkup,/studio\.js/);
  rows=analyticsRows(db);
  const profileRow=rows.find(row=>row.campaignId===''&&row.profileId==='p-qa');
  assert.deepEqual(profileRow,{campaignId:'',profileId:'p-qa',channel:'instagram',variant:'',views:1,clicks:0,submissions:0});
});

test('analytics summaries respect role and profile scope and reset only one campaign',async()=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-s@example.invalid','password owner stats');
  const admin=await login(binding,'admin-s@example.invalid','password admin stats');
  const editor=await login(binding,'editor-s@example.invalid','password editor stats');
  const operator=await login(binding,'operator-s@example.invalid','password operator stats');
  await seedSummary(binding,{campaignId:'camp-1',profileId:'p-qa',channel:'instagram',variant:'experience',views:10,clicks:5,submissions:2});
  await seedSummary(binding,{campaignId:'camp-1',profileId:'p-qa',channel:'instagram',variant:'savings',views:10,clicks:5,submissions:4});
  await seedSummary(binding,{campaignId:'camp-1',profileId:'p-qa',channel:'whatsapp',variant:'experience',views:20,clicks:0,submissions:0});
  await seedSummary(binding,{campaignId:'camp-2',profileId:'p-2',channel:'instagram',variant:'experience',views:4,clicks:1,submissions:1});
  await seedSummary(binding,{campaignId:'',profileId:'p-2',channel:'direct',variant:'',views:3});

  const summary=await(await call(binding,'aziende/team-qa/statistiche',{cookie:owner})).json();
  assert.deepEqual(summary.totals,{views:44,clicks:11,submissions:7,conversion:15.9});
  assert.equal(summary.profileViews,3);
  const instagram=summary.channels.find(channel=>channel.id==='instagram');
  assert.deepEqual([instagram.label,instagram.views,instagram.clicks,instagram.submissions,instagram.conversion],['Instagram',24,11,7,29.2]);
  const experience=summary.variants.find(variant=>variant.id==='experience');
  assert.deepEqual([experience.label,experience.views,experience.clicks,experience.submissions,experience.conversion],['Esperienza',34,6,3,8.8]);
  const savings=summary.variants.find(variant=>variant.id==='savings');
  assert.deepEqual([savings.label,savings.views,savings.submissions,savings.conversion],['Risparmio',10,4,40]);

  const filtered=await(await call(binding,'aziende/team-qa/statistiche?profilo=p-qa',{cookie:owner})).json();
  assert.deepEqual(filtered.totals,{views:40,clicks:10,submissions:6,conversion:15});
  assert.equal(filtered.profileViews,0);
  assert.equal(filtered.channels.find(channel=>channel.id==='instagram').conversion,30);

  const scoped=await(await call(binding,'aziende/team-qa/statistiche',{cookie:operator})).json();
  assert.deepEqual(scoped.totals,{views:40,clicks:10,submissions:6,conversion:15});
  assert.equal(scoped.profileViews,0);
  assert.equal((await call(binding,'aziende/team-qa/statistiche?profilo=p-2',{cookie:operator})).status,404);
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-1',{cookie:operator})).status,200);
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-2',{cookie:operator})).status,404);
  const campaign=await(await call(binding,'aziende/team-qa/statistiche/camp-1',{cookie:owner})).json();
  assert.deepEqual(campaign.totals,{views:40,clicks:10,submissions:6,conversion:15});
  assert.equal(campaign.channels.length,2);
  assert.equal(campaign.variants.length,2);
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-1',{cookie:editor})).status,200);
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-1')).status,401);
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-unknown',{cookie:owner})).status,404);

  const list=await(await call(binding,'aziende/team-qa/campagne?pagina=1',{cookie:owner})).json();
  const first=list.items.find(item=>item.id==='camp-1');
  const second=list.items.find(item=>item.id==='camp-2');
  const draft=list.items.find(item=>item.id==='camp-3');
  assert.deepEqual(first.analytics,{views:40,clicks:10,submissions:6,conversion:15});
  assert.deepEqual(second.analytics,{views:4,clicks:1,submissions:1,conversion:25});
  assert.equal(draft.analytics,undefined);

  const requestsBefore=db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests' AND studio='team-qa'").get().count;
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-1',{cookie:operator,method:'DELETE'})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-1',{cookie:editor,method:'DELETE'})).status,403);
  const removed=await call(binding,'aziende/team-qa/statistiche/camp-1',{cookie:owner,method:'DELETE'});
  assert.equal(removed.status,200);
  assert.deepEqual(await removed.json(),{cleared:3});
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests' AND studio='team-qa'").get().count,requestsBefore);
  assert.deepEqual(await(await call(binding,'aziende/team-qa/statistiche/camp-1',{cookie:owner})).json(),
    {totals:{views:0,clicks:0,submissions:0,conversion:0},channels:[],variants:[]});
  const afterReset=await(await call(binding,'aziende/team-qa/statistiche',{cookie:owner})).json();
  assert.deepEqual(afterReset.totals,{views:4,clicks:1,submissions:1,conversion:25});
  assert.equal(afterReset.profileViews,3);
  assert.ok(analyticsRows(db).some(row=>row.campaignId==='camp-2'));
  assert.ok(analyticsRows(db).some(row=>row.campaignId===''));

  const secondReset=await call(binding,'aziende/team-qa/statistiche/camp-2',{cookie:admin,method:'DELETE'});
  assert.equal(secondReset.status,200);
  assert.deepEqual(await secondReset.json(),{cleared:1});
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests' AND studio='team-qa'").get().count,requestsBefore);
  assert.equal((await call(binding,'aziende/team-qa/statistiche/camp-2',{cookie:owner,method:'DELETE'})).status,200);
});
