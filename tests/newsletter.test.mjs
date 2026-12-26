import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';
import { canonicalOrigin } from '../src/canonical.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-26T10:00:00.000Z';
const contactId=(studio,email)=>createHash('sha256').update(studio+':'+email.toLowerCase()).digest('hex').slice(0,32);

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
  insertUser.run('owner-news','owner-n@example.invalid','Titolare Newsletter',await hashPassword('password owner news'),stamp);
  insertUser.run('admin-news','admin-n@example.invalid','Amministratore Newsletter',await hashPassword('password admin news'),stamp);
  insertUser.run('editor-news','editor-n@example.invalid','Editor Newsletter',await hashPassword('password editor news'),stamp);
  db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)').run('team-qa','Azienda QA',stamp);
  const insertMember=db.prepare('INSERT INTO studio_memberships (id,team_id,user_id,email,name,roles,confirm,secret,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insertMember.run('m-owner','team-qa','owner-news','owner-n@example.invalid','Titolare Newsletter',JSON.stringify(['owner']),1,null,stamp);
  insertMember.run('m-admin','team-qa','admin-news','admin-n@example.invalid','Amministratore Newsletter',JSON.stringify(['admin']),1,null,stamp);
  insertMember.run('m-editor','team-qa','editor-news','editor-n@example.invalid','Editor Newsletter',JSON.stringify(['editor']),1,null,stamp);
  const insertRow=db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)');
  const row=(kind,id,studio,payload)=>insertRow.run(kind,id,studio,JSON.stringify(payload),stamp,stamp);
  row('studio-workspaces','team-qa',null,{name:'Azienda QA',sector:'generic'});
  row('studio-workspaces','team-alt',null,{name:'Altra Azienda',sector:'generic'});
  const stampToken='a'.repeat(64);
  row('studio-contacts',contactId('team-qa','campagna@example.invalid'),'team-qa',{email:'campagna@example.invalid',name:'Cliente Campagna',
    status:'concesso',source:'campagna',date:'2026-12-20T10:00:00.000Z',token:stampToken,confirmToken:'b'.repeat(64)});
  row('studio-contacts',contactId('team-qa','import@example.invalid'),'team-qa',{email:'import@example.invalid',name:'Cliente Import',
    status:'concesso',source:'import',date:'2026-12-21T10:00:00.000Z'});
  row('studio-contacts',contactId('team-qa','attesa@example.invalid'),'team-qa',{email:'attesa@example.invalid',name:'Cliente Attesa',
    status:'in attesa',source:'campagna',date:'2026-12-22T10:00:00.000Z',token:'c'.repeat(64)});
  row('studio-contacts',contactId('team-qa','revocato@example.invalid'),'team-qa',{email:'revocato@example.invalid',name:'Cliente Revocato',
    status:'revocato',source:'campagna',date:'2026-12-23T10:00:00.000Z',token:'d'.repeat(64)});
  row('studio-contacts',contactId('team-qa','eliminato@example.invalid'),'team-qa',{email:'eliminato@example.invalid',name:'Eliminato',
    status:'concesso',source:'campagna',date:'2026-12-24T10:00:00.000Z',deleted:true});
  row('studio-contacts',contactId('team-alt','altra@example.invalid'),'team-alt',{email:'altra@example.invalid',name:'Altra',
    status:'concesso',source:'campagna',date:'2026-12-24T10:00:00.000Z'});
  row('studio-requests','req-news','team-qa',{campaign:'Offerta',name:'Da Richiesta',email:'richiesta@example.invalid',
    date:'2026-12-25T10:00:00.000Z',status:'new',consent:true});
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

const publicGet=(binding,path)=>nativeStudio(new Request(origin+'/laboratorio/'+path),{DB:binding});
const relative=link=>link.replace(canonicalOrigin+'/laboratorio/','');
const unsubscribePattern=(studio,id)=>new RegExp(canonicalOrigin.replaceAll('.','\\.')+
  '/laboratorio/iscrizione/'+studio+'/disiscrizione\\?c='+id+'&t=[a-f0-9]{64}');

test('newsletter settings list active segments, history and domain warning for owners and admins',async()=>{
  const {binding}=await seed();
  const owner=await login(binding,'owner-n@example.invalid','password owner news');
  const admin=await login(binding,'admin-n@example.invalid','password admin news');
  const editor=await login(binding,'editor-n@example.invalid','password editor news');

  const response=await call(binding,'aziende/team-qa/newsletter',{cookie:owner});
  assert.equal(response.status,200);
  const data=await response.json();
  const counts=Object.fromEntries(data.segments.map(segment=>[segment.id,segment.count]));
  assert.deepEqual(counts,{tutti:2,campagna:1,import:1,richiesta:0});
  assert.deepEqual(data.sends,[]);
  assert.match(data.from,/onboarding@resend\.dev/);
  assert.equal(data.domainUnverified,true);

  const custom=await(await call(binding,'aziende/team-qa/newsletter',{cookie:owner,
    env:{STUDIO55_EMAIL_FROM:'Azienda QA <news@example.com>'}})).json();
  assert.equal(custom.from,'Azienda QA <news@example.com>');
  assert.equal(custom.domainUnverified,false);
  assert.equal((await call(binding,'aziende/team-qa/newsletter',{cookie:admin})).status,200);
  assert.equal((await call(binding,'aziende/team-qa/newsletter',{cookie:editor})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/newsletter')).status,401);
});

test('newsletter test send validates content, sends to the account with unsubscribe link and flags unverified domains',async t=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-n@example.invalid','password owner news');
  const sent=[];
  let resendFailure=null;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(String(url),'https://api.resend.com/emails');
    assert.equal(options.headers.authorization,'Bearer re_test_key');
    if(resendFailure)return resendFailure();
    const email=JSON.parse(options.body);
    sent.push(email);
    return Response.json({id:'email-'+sent.length});
  });
  const env={RESEND_API_KEY:'re_test_key'};

  assert.equal((await call(binding,'aziende/team-qa/newsletter/prova',{cookie:owner,method:'POST',data:{subject:'',text:'Testo'},env})).status,400);
  assert.equal((await call(binding,'aziende/team-qa/newsletter/prova',{cookie:owner,method:'POST',data:{subject:'Oggetto',text:'  '},env})).status,400);
  const response=await call(binding,'aziende/team-qa/newsletter/prova',{cookie:owner,method:'POST',
    data:{subject:'Novità\ndi giugno',text:'Buongiorno,\nquesta è una prova.'},env});
  assert.equal(response.status,200);
  const result=await response.json();
  assert.deepEqual([result.sent,result.to,result.domainUnverified],[true,'owner-n@example.invalid',true]);
  assert.equal(sent.length,1);
  assert.deepEqual(sent[0].to,['owner-n@example.invalid']);
  assert.equal(sent[0].subject,'Novità di giugno');
  assert.match(sent[0].text,/Buongiorno,\nquesta è una prova\./);
  assert.match(sent[0].text,new RegExp(canonicalOrigin.replaceAll('.','\\.')+
    '/laboratorio/iscrizione/team-qa/disiscrizione\\?c=[a-f0-9]{32}&t=[a-f0-9]{64}'));
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-newsletters'").get().count,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-contacts'").get().count,6);

  resendFailure=()=>Response.json({message:'The from domain is not verified'},{status:403});
  const failed=await call(binding,'aziende/team-qa/newsletter/prova',{cookie:owner,method:'POST',
    data:{subject:'Oggetto',text:'Testo'},env:{RESEND_API_KEY:'re_test_key',STUDIO55_EMAIL_FROM:'Azienda QA <news@example.com>'}});
  const failedResult=await failed.json();
  assert.equal(failedResult.sent,false);
  assert.equal(failedResult.domainUnverified,true);
  assert.match(failedResult.message,/dominio del mittente/i);
  resendFailure=null;

  const unconfigured=await(await call(binding,'aziende/team-qa/newsletter/prova',{cookie:owner,method:'POST',
    data:{subject:'Oggetto',text:'Testo'},env:{RESEND_API_KEY:undefined}})).json();
  assert.equal(unconfigured.sent,false);
  assert.match(unconfigured.message,/Resend non è configurato/);
  assert.equal((await call(binding,'aziende/team-qa/newsletter/prova',{cookie:owner,method:'POST',
    data:{subject:'Oggetto',text:'Testo'},env})).status,200);
});

test('newsletter send targets only active consents, personalizes unsubscribe links, records counts and does not duplicate a send',async t=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-n@example.invalid','password owner news');
  const admin=await login(binding,'admin-n@example.invalid','password admin news');
  const editor=await login(binding,'editor-n@example.invalid','password editor news');
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(String(url),'https://api.resend.com/emails');
    sent.push(JSON.parse(options.body));
    return Response.json({id:'email-'+sent.length});
  });
  const env={RESEND_API_KEY:'re_test_key',STUDIO55_EMAIL_FROM:'Azienda QA <news@example.com>'};
  const payload={subject:'Offerta estate',text:'Buongiorno,\nquesta è la newsletter.',segment:'tutti'};

  assert.equal((await call(binding,'aziende/team-qa/newsletter/invia',{cookie:editor,method:'POST',data:payload,env})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',data:{...payload,segment:'inesistente'},env})).status,400);
  const empty=await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',data:{...payload,segment:'richiesta'},env});
  assert.equal(empty.status,400);
  assert.match((await empty.json()).error,/Nessun contatto/);

  const response=await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',data:payload,env});
  assert.equal(response.status,201);
  const record=await response.json();
  assert.equal(record.recipients,2);
  assert.equal(record.delivered,2);
  assert.equal(record.errors,0);
  assert.equal(record.status,'completed');
  assert.equal(record.subject,'Offerta estate');
  assert.equal(record.segment,'tutti');
  assert.equal(record.domainUnverified,false);
  assert.match(record.date,/^\d{4}-\d{2}-\d{2}T/);
  assert.equal(sent.length,2);
  assert.deepEqual(sent.map(email=>email.to[0]).sort(),['campagna@example.invalid','import@example.invalid']);
  assert.ok(!sent.some(email=>['attesa@example.invalid','revocato@example.invalid','eliminato@example.invalid','altra@example.invalid','richiesta@example.invalid'].includes(email.to[0])));
  for(const email of sent){
    const id=contactId('team-qa',email.to[0]);
    const link=email.text.match(unsubscribePattern('team-qa',id))?.[0];
    assert.ok(link,email.to[0]);
  }
  const campagnaEmail=sent.find(email=>email.to[0]==='campagna@example.invalid');
  assert.match(campagnaEmail.text,new RegExp('t='+'a'.repeat(64)));
  const importEmail=sent.find(email=>email.to[0]==='import@example.invalid');
  const importToken=/t=([a-f0-9]{64})/.exec(importEmail.text)?.[1];
  assert.ok(importToken);
  const importRow=JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(contactId('team-qa','import@example.invalid')).payload);
  assert.equal(importRow.token,importToken);

  const stored=db.prepare("SELECT id,payload FROM studio_rows WHERE kind='studio-newsletters'").all();
  assert.equal(stored.length,1);
  assert.match(stored[0].id,/^[a-f0-9]{32}$/);
  const storedPayload=JSON.parse(stored[0].payload);
  assert.equal(storedPayload.recipients,2);
  assert.doesNotMatch(JSON.stringify(storedPayload),/@example\.invalid|token/);

  const repeated=await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',data:payload,env});
  assert.equal(repeated.status,200);
  const repeatedRecord=await repeated.json();
  assert.equal(repeatedRecord.id,record.id);
  assert.equal(repeatedRecord.delivered,2);
  assert.equal(sent.length,2);

  const info=await(await call(binding,'aziende/team-qa/newsletter',{cookie:admin,env})).json();
  assert.equal(info.sends.length,1);
  assert.deepEqual([info.sends[0].recipients,info.sends[0].delivered,info.sends[0].errors], [2,2,0]);
  assert.equal(info.sends[0].date,record.date);
  assert.doesNotMatch(JSON.stringify(info),/@example\.invalid|a{64}/);

  const importOnly=await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',data:{...payload,segment:'import'},env});
  assert.equal(importOnly.status,201);
  const importRecord=await importOnly.json();
  assert.deepEqual([importRecord.recipients,importRecord.delivered,importRecord.errors],[1,1,0]);
  assert.equal(sent.length,3);
  assert.deepEqual(sent[2].to,['import@example.invalid']);

  const campagnaId=contactId('team-qa','campagna@example.invalid');
  const unsubscribeLink=sent.find(email=>email.to[0]==='campagna@example.invalid').text.match(unsubscribePattern('team-qa',campagnaId))?.[0];
  assert.ok(unsubscribeLink);
  const unsubscribed=await publicGet(binding,relative(unsubscribeLink));
  assert.equal(unsubscribed.status,200);
  assert.equal(JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-contacts' AND id=?").get(campagnaId).payload).status,'revocato');

  const secondSend=await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',
    data:{...payload,subject:'Seconda offerta'},env});
  assert.equal(secondSend.status,201);
  const secondRecord=await secondSend.json();
  assert.deepEqual([secondRecord.recipients,secondRecord.delivered,secondRecord.errors],[1,1,0]);
  assert.equal(sent.length,4);
  assert.deepEqual(sent[3].to,['import@example.invalid']);
});

test('newsletter send records errors and unverified-domain warnings from Resend',async t=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-n@example.invalid','password owner news');
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(String(url),'https://api.resend.com/emails');
    const email=JSON.parse(options.body);
    sent.push(email);
    if(email.to[0]==='campagna@example.invalid')
      return Response.json({message:'The from domain is not verified'},{status:403});
    return Response.json({id:'email-'+sent.length});
  });
  const env={RESEND_API_KEY:'re_test_key',STUDIO55_EMAIL_FROM:'Azienda QA <news@example.com>'};
  const response=await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',
    data:{subject:'Avviso importante',text:'Testo della newsletter.'},env});
  assert.equal(response.status,201);
  const record=await response.json();
  assert.equal(record.recipients,2);
  assert.equal(record.delivered,1);
  assert.equal(record.errors,1);
  assert.equal(record.status,'partial');
  assert.equal(record.domainUnverified,true);

  const stored=JSON.parse(db.prepare("SELECT payload FROM studio_rows WHERE kind='studio-newsletters'").get().payload);
  assert.equal(stored.errors,1);
  assert.equal(stored.delivered,1);
  assert.equal(stored.domainUnverified,true);
  const info=await(await call(binding,'aziende/team-qa/newsletter',{cookie:owner,env})).json();
  assert.equal(info.sends[0].domainUnverified,true);
  assert.equal(info.sends[0].errors,1);

  const repeatedStored=db.prepare('SELECT payload FROM studio_rows WHERE kind=?').get('studio-newsletters');
  await call(binding,'aziende/team-qa/newsletter/invia',{cookie:owner,method:'POST',
    data:{subject:'Avviso importante',text:'Testo della newsletter.'},env});
  assert.equal(sent.length,2);
  assert.equal(db.prepare('SELECT payload FROM studio_rows WHERE kind=?').get('studio-newsletters').payload,repeatedStored.payload);
});
