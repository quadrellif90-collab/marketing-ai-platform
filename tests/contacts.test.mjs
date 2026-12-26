import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';
import { canonicalOrigin } from '../src/canonical.mjs';
import { observeStudio } from '../src/studio-diagnostics.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-25T10:00:00.000Z';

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
  insertUser.run('owner-contacts','owner-c@example.invalid','Titolare Contatti',await hashPassword('password owner contacts'),stamp);
  insertUser.run('admin-contacts','admin-c@example.invalid','Amministratore Contatti',await hashPassword('password admin contacts'),stamp);
  insertUser.run('editor-contacts','editor-c@example.invalid','Editor Contatti',await hashPassword('password editor contacts'),stamp);
  db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)').run('team-qa','Azienda QA',stamp);
  const insertMember=db.prepare('INSERT INTO studio_memberships (id,team_id,user_id,email,name,roles,confirm,secret,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insertMember.run('m-owner','team-qa','owner-contacts','owner-c@example.invalid','Titolare Contatti',JSON.stringify(['owner']),1,null,stamp);
  insertMember.run('m-admin','team-qa','admin-contacts','admin-c@example.invalid','Amministratore Contatti',JSON.stringify(['admin']),1,null,stamp);
  insertMember.run('m-editor','team-qa','editor-contacts','editor-c@example.invalid','Editor Contatti',JSON.stringify(['editor']),1,null,stamp);
  const insertRow=db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)');
  const row=(kind,id,studio,payload)=>insertRow.run(kind,id,studio,JSON.stringify(payload),stamp,stamp);
  row('studio-workspaces','team-qa',null,{name:'Azienda QA',sector:'generic'});
  row('studio-workspaces','legacy-alias-qa',null,{name:'Alias QA',teamId:'team-qa'});
  row('studio-workspaces','team-alt',null,{name:'Altra Azienda',sector:'generic'});
  row('studio-requests','req-1','team-qa',{campaign:'Offerta',name:'Mario Rossi',email:'mario.rossi@example.invalid',
    note:'Nota privata riservata',date:'2026-12-20T10:00:00.000Z',status:'new',consent:true});
  row('studio-requests','req-2','team-qa',{campaign:'Offerta',name:'Mario Rossi Aggiornato',email:'MARIO.ROSSI@example.invalid',
    note:'Altra nota riservata',date:'2026-12-22T11:00:00.000Z',status:'new',consent:true});
  row('studio-requests','req-3','team-qa',{campaign:'Offerta',name:'Anna Bianchi',email:'anna.bianchi@example.invalid',
    note:'Messaggio di Anna',date:'2026-12-21T09:00:00.000Z',status:'new',consent:true});
  row('studio-requests','req-alt','team-alt',{campaign:'Altra',name:'Isolata',email:'isolata@example.invalid',
    date:'2026-12-23T09:00:00.000Z',status:'new',consent:true});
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

const call=(binding,path,{cookie,method='GET',data,env={}}={})=>nativeStudio(new Request(origin+'/laboratorio/api/'+path,{
  method,headers:{origin,'content-type':'application/json',...(cookie?{cookie:'__Host-studio55='+cookie}:{})},
  body:data===undefined?undefined:JSON.stringify(data)
}),{DB:binding,...env});

const publicRequest=(binding,path,{method='GET',data,env={},sameOrigin=true}={})=>nativeStudio(
  new Request(origin+'/laboratorio/'+path,{
    method,headers:{...(method!=='GET'&&sameOrigin?{origin}:{}),'content-type':'application/json'},
    body:data===undefined?undefined:JSON.stringify(data)
  }),{DB:binding,...env});
const relative=link=>link.replace(canonicalOrigin+'/laboratorio/','');

const contactId=(studio,email)=>createHash('sha256').update(studio+':'+email.toLowerCase()).digest('hex').slice(0,32);

test('contacts list merges request proposals without duplicates and is reserved to owners and admins',async()=>{
  const {binding}=await seed();
  const owner=await login(binding,'owner-c@example.invalid','password owner contacts');
  const admin=await login(binding,'admin-c@example.invalid','password admin contacts');
  const editor=await login(binding,'editor-c@example.invalid','password editor contacts');

  const response=await call(binding,'aziende/team-qa/contatti',{cookie:owner});
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.publicUrl,canonicalOrigin+'/laboratorio/iscrizione/team-qa');
  assert.equal(data.items.length,2);
  const mario=data.items.find(item=>item.email==='mario.rossi@example.invalid');
  const anna=data.items.find(item=>item.email==='anna.bianchi@example.invalid');
  assert.ok(mario&&anna);
  assert.equal(mario.id,contactId('team-qa','mario.rossi@example.invalid'));
  assert.equal(mario.name,'Mario Rossi Aggiornato');
  assert.equal(mario.status,'in attesa');
  assert.equal(mario.source,'richiesta');
  assert.equal(mario.date,'2026-12-22T11:00:00.000Z');
  assert.deepEqual(Object.keys(mario).sort(),['date','email','id','name','source','status']);
  assert.ok(!data.items.some(item=>item.email==='isolata@example.invalid'));
  assert.doesNotMatch(JSON.stringify(data),/Nota privata|Altra nota|Messaggio di Anna|token/);

  assert.equal((await call(binding,'aziende/team-qa/contatti',{cookie:admin})).status,200);
  assert.equal((await call(binding,'aziende/team-qa/contatti',{cookie:editor})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/contatti')).status,401);
});

test('CSV preview marks invalid, existing and duplicate rows; corrected import saves once without duplicates',async()=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-c@example.invalid','password owner contacts');
  const csv=['nome;email;consenso',
    'Nuovo Cliente;nuovo@example.invalid;concesso',
    ';mario.rossi@example.invalid;',
    'Duplicato;nuovo@example.invalid;in attesa',
    'Rotto;non-email;si',
    'Altro;altro@example.invalid;boh'].join('\n');

  const preview=await(await call(binding,'aziende/team-qa/contatti/anteprima',{cookie:owner,method:'POST',data:{csv}})).json();
  assert.equal(preview.items.length,5);
  const [nuovo,esistente,duplicato,rotto,consenso]=preview.items;
  assert.deepEqual([nuovo.line,nuovo.name,nuovo.email,nuovo.status,nuovo.problem],[2,'Nuovo Cliente','nuovo@example.invalid','concesso',undefined]);
  assert.equal(esistente.existing,true);
  assert.equal(duplicato.duplicate,true);
  assert.match(rotto.problem,/Email non valida/);
  assert.match(consenso.problem,/Consenso non valido/);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-contacts'").get().count,0);

  const saved=await call(binding,'aziende/team-qa/contatti/importa',{cookie:owner,method:'POST',data:{rows:[
    {name:'Nuovo Cliente',email:'nuovo@example.invalid',status:'concesso'},
    {name:'Mario Duplicato',email:'mario.rossi@example.invalid',status:'in attesa'},
    {name:'Altro',email:'altro@example.invalid',status:'revocato'},
    {name:'Nuovo Cliente 2',email:'NUOVO@example.invalid',status:'concesso'}
  ]}});
  assert.equal(saved.status,201);
  assert.deepEqual(await saved.json(),{imported:2,skipped:2});
  const rows=db.prepare("SELECT id,studio,payload FROM studio_rows WHERE kind='studio-contacts' ORDER BY id").all();
  assert.equal(rows.length,2);
  assert.ok(rows.every(row=>row.studio==='team-qa'));
  const byEmail=new Map(rows.map(row=>[JSON.parse(row.payload).email,JSON.parse(row.payload)]));
  assert.equal(byEmail.get('nuovo@example.invalid').source,'import');
  assert.equal(byEmail.get('nuovo@example.invalid').status,'concesso');
  assert.equal(byEmail.get('altro@example.invalid').status,'revocato');
  assert.equal(rows.find(row=>JSON.parse(row.payload).email==='nuovo@example.invalid').id,contactId('team-qa','nuovo@example.invalid'));

  const list=await(await call(binding,'aziende/team-qa/contatti',{cookie:owner})).json();
  assert.equal(list.items.length,4);
  const again=await call(binding,'aziende/team-qa/contatti/importa',{cookie:owner,method:'POST',data:{rows:[
    {name:'Nuovo Cliente',email:'nuovo@example.invalid',status:'concesso'}
  ]}});
  assert.equal(again.status,200);
  assert.deepEqual(await again.json(),{imported:0,skipped:1});

  assert.equal((await call(binding,'aziende/team-qa/contatti/importa',{cookie:owner,method:'POST',data:{rows:[{email:'non-email'}]}})).status,400);
  assert.equal((await call(binding,'aziende/team-qa/contatti/importa',{cookie:owner,method:'POST',data:{rows:[{email:'ok@example.invalid',status:'boh'}]}})).status,400);
  assert.equal((await call(binding,'aziende/team-qa/contatti/importa',{cookie:owner,method:'POST',data:{rows:[]}})).status,400);
  assert.equal((await call(binding,'aziende/team-qa/contatti/anteprima',{cookie:owner,method:'POST',data:{csv:'nome;email\n"A;b@example.invalid'}})).status,400);
  const tooMany=['nome;email',...Array.from({length:501},(_,i)=>'Contatto '+i+';c'+i+'@example.invalid')].join('\n');
  assert.equal((await call(binding,'aziende/team-qa/contatti/anteprima',{cookie:owner,method:'POST',data:{csv:tooMany}})).status,400);
});

test('contact export and delete work per contact and keep request proposals hidden after deletion',async()=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-c@example.invalid','password owner contacts');
  const editor=await login(binding,'editor-c@example.invalid','password editor contacts');
  const marioId=contactId('team-qa','mario.rossi@example.invalid');

  const exported=await call(binding,'aziende/team-qa/contatti/'+marioId,{cookie:owner});
  assert.equal(exported.status,200);
  const record=await exported.json();
  assert.deepEqual(record,{version:1,azienda:'Azienda QA',contatto:{id:marioId,name:'Mario Rossi Aggiornato',
    email:'mario.rossi@example.invalid',status:'in attesa',source:'richiesta',date:'2026-12-22T11:00:00.000Z'}});
  assert.equal((await call(binding,'aziende/team-qa/contatti/'+marioId,{cookie:editor})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/contatti/'+'0'.repeat(32),{cookie:owner})).status,404);

  const removed=await call(binding,'aziende/team-qa/contatti/'+marioId,{cookie:owner,method:'DELETE'});
  assert.equal(removed.status,200);
  const list=await(await call(binding,'aziende/team-qa/contatti',{cookie:owner})).json();
  assert.ok(!list.items.some(item=>item.email==='mario.rossi@example.invalid'));
  assert.ok(list.items.some(item=>item.email==='anna.bianchi@example.invalid'));
  const tombstone=db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(marioId);
  assert.ok(tombstone);
  assert.equal(JSON.parse(tombstone.payload).deleted,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests' AND studio='team-qa'").get().count,3);
  assert.equal((await call(binding,'aziende/team-qa/contatti/'+marioId,{cookie:owner,method:'DELETE'})).status,404);

  const importedId=contactId('team-qa','elimina@example.invalid');
  const imported=await call(binding,'aziende/team-qa/contatti/importa',{cookie:owner,method:'POST',data:{rows:[
    {name:'Da Eliminare',email:'elimina@example.invalid',status:'in attesa'}
  ]}});
  assert.equal(imported.status,201);
  assert.equal((await call(binding,'aziende/team-qa/contatti/'+importedId,{cookie:owner,method:'DELETE'})).status,200);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(importedId).count,0);
  assert.equal((await call(binding,'aziende/team-qa/contatti/'+importedId,{cookie:owner})).status,404);
});

test('public newsletter uses double opt-in, includes unsubscribe links and updates suppression immediately',async t=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-c@example.invalid','password owner contacts');
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(String(url),'https://api.resend.com/emails');
    assert.equal(options.headers.authorization,'Bearer re_test_key');
    sent.push(JSON.parse(options.body));
    return Response.json({id:'email-'+sent.length});
  });
  const env={RESEND_API_KEY:'re_test_key'};

  const page=await publicRequest(binding,'iscrizione/team-qa');
  assert.equal(page.status,200);
  const html=await page.text();
  assert.match(html,/Iscrizione newsletter/);
  assert.match(html,/Azienda QA/);
  assert.match(html,/id="newsletter-form"/);
  assert.match(html,/name="consent"/);
  assert.match(html,/name="website"/);
  const aliasPage=await publicRequest(binding,'iscrizione/alias-qa');
  assert.equal(aliasPage.status,200);
  assert.match(await aliasPage.text(),/Azienda QA/);
  assert.equal((await publicRequest(binding,'iscrizione/sconosciuta')).status,404);

  assert.equal((await publicRequest(binding,'iscrizione/team-qa',{method:'POST',sameOrigin:false,data:{name:'Giulia Verdi',email:'giulia.verdi@example.invalid',consent:true}})).status,403);
  assert.equal((await publicRequest(binding,'iscrizione/team-qa',{method:'POST',data:{name:'Giulia Verdi',email:'giulia.verdi@example.invalid',consent:false}})).status,400);
  const honeypot=await publicRequest(binding,'iscrizione/team-qa',{method:'POST',env,data:{name:'Bot',email:'bot@example.invalid',consent:true,website:'http://spam.invalid'}});
  assert.equal(honeypot.status,201);
  assert.equal(sent.length,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-contacts'").get().count,0);

  const subscribed=await publicRequest(binding,'iscrizione/team-qa',{method:'POST',env,data:{name:'Giulia Verdi',email:'Giulia.Verdi@example.invalid',consent:true}});
  assert.equal(subscribed.status,201);
  assert.match((await subscribed.json()).message,/Controlla la tua email/);
  assert.equal(sent.length,1);
  assert.deepEqual(sent[0].to,['giulia.verdi@example.invalid']);
  assert.match(sent[0].subject,/Azienda QA/);
  assert.match(sent[0].subject,/conferma/i);
  const giuliaId=contactId('team-qa','giulia.verdi@example.invalid');
  const base=canonicalOrigin+'/laboratorio/iscrizione/team-qa';
  const confirmPattern=new RegExp(base.replaceAll('.','\\.')+'/conferma\\?c='+giuliaId+'&t=[a-f0-9]{64}');
  const unsubscribePattern=new RegExp(base.replaceAll('.','\\.')+'/disiscrizione\\?c='+giuliaId+'&t=[a-f0-9]{64}');
  const confirmUrl=sent[0].text.match(confirmPattern)?.[0];
  const unsubscribeUrl=sent[0].text.match(unsubscribePattern)?.[0];
  assert.ok(confirmUrl&&unsubscribeUrl);
  assert.match(sent[0].text,/disiscriviti/i);
  const stored=JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(giuliaId).payload);
  assert.equal(stored.status,'in attesa');
  assert.equal(stored.source,'campagna');
  assert.equal(stored.email,'giulia.verdi@example.invalid');
  assert.match(stored.date,/^\d{4}-\d{2}-\d{2}T/);
  assert.match(stored.token,/^[a-f0-9]{64}$/);
  assert.match(stored.confirmToken,/^[a-f0-9]{64}$/);
  assert.notEqual(stored.token,stored.confirmToken);

  const list=await(await call(binding,'aziende/team-qa/contatti',{cookie:owner})).json();
  const giulia=list.items.find(item=>item.email==='giulia.verdi@example.invalid');
  assert.deepEqual([giulia.status,giulia.source],['in attesa','campagna']);
  const listText=JSON.stringify(list);
  assert.ok(!listText.includes(stored.token)&&!listText.includes(stored.confirmToken));
  assert.ok(!Object.hasOwn(giulia,'token')&&!Object.hasOwn(giulia,'confirmToken'));

  const wrongToken=await publicRequest(binding,'iscrizione/team-qa/conferma?c='+giuliaId+'&t='+'0'.repeat(64));
  assert.equal(wrongToken.status,404);
  const confirmed=await publicRequest(binding,relative(confirmUrl));
  assert.equal(confirmed.status,200);
  assert.match(await confirmed.text(),/Iscrizione confermata/);
  const confirmedPayload=JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(giuliaId).payload);
  assert.equal(confirmedPayload.status,'concesso');
  assert.ok(confirmedPayload.confirmedAt);
  const afterConfirm=await(await call(binding,'aziende/team-qa/contatti',{cookie:owner})).json();
  assert.equal(afterConfirm.items.find(item=>item.email==='giulia.verdi@example.invalid').status,'concesso');

  const wrongUnsubscribe=await publicRequest(binding,'iscrizione/team-qa/disiscrizione?c='+giuliaId+'&t='+'0'.repeat(64));
  assert.equal(wrongUnsubscribe.status,404);
  const unsubscribed=await publicRequest(binding,relative(unsubscribeUrl));
  assert.equal(unsubscribed.status,200);
  assert.match(await unsubscribed.text(),/Disiscrizione completata/);
  const revoked=JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(giuliaId).payload);
  assert.equal(revoked.status,'revocato');
  assert.ok(revoked.unsubscribedAt);
  const afterUnsubscribe=await(await call(binding,'aziende/team-qa/contatti',{cookie:owner})).json();
  assert.equal(afterUnsubscribe.items.find(item=>item.email==='giulia.verdi@example.invalid').status,'revocato');
  assert.equal((await publicRequest(binding,relative(unsubscribeUrl))).status,200);

  const resubscribed=await publicRequest(binding,'iscrizione/team-qa',{method:'POST',env,data:{name:'Giulia Verdi',email:'giulia.verdi@example.invalid',consent:true}});
  assert.equal(resubscribed.status,201);
  assert.equal(sent.length,2);
  const newConfirmUrl=sent[1].text.match(confirmPattern)?.[0];
  assert.ok(newConfirmUrl);
  assert.ok(sent[1].text.match(unsubscribePattern));
  const pending=JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(giuliaId).payload);
  assert.equal(pending.status,'in attesa');
  assert.notEqual(pending.confirmToken,stored.confirmToken);
  const reconfirmed=await publicRequest(binding,relative(newConfirmUrl));
  assert.equal(reconfirmed.status,200);
  assert.equal(JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(giuliaId).payload).status,'concesso');
});

test('contact data stays out of diagnostics logs and offline workspace snapshots',async()=>{
  const {db,binding}=await seed();
  const watcher=observeStudio('/laboratorio/iscrizione/team-qa?c=abcdef&t=segretissimo','abc1234',{DB:binding});
  watcher.complete(new Response('email cliente@example.invalid',{status:503}));
  await watcher.settle();
  const rows=db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-diagnostics'").all();
  assert.equal(rows.length,1);
  const payload=JSON.parse(rows[0].payload);
  assert.equal(payload.category,'public-request');
  assert.doesNotMatch(JSON.stringify(payload),/cliente@example\.invalid|team-qa|segretissimo|iscrizione/);

  const browser=await readFile(new URL('../src/studio-native-browser.mjs',import.meta.url),'utf8');
  const studioData=/const studioData=\{[^}]*\}/.exec(browser)?.[0]??'';
  assert.ok(studioData);
  assert.doesNotMatch(studioData,/contacts|contatti/i);
  const contactsSection=browser.slice(browser.indexOf('const contactsSettings=get('),browser.indexOf('const sourceSettings=sourceBrowser('));
  assert.ok(contactsSection.length>1000);
  assert.doesNotMatch(contactsSection,/vault|snapshot\(|indexedDB|storage\./);
});
