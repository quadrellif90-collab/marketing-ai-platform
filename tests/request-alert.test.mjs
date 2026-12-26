import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-25T10:00:00.000Z';
const past='2020-01-01T00:00:00.000Z',future='2099-01-01T00:00:00.000Z';

function d1(){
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
  const {db,binding}=d1();
  const insertUser=db.prepare('INSERT INTO studio_users (id,email,name,password,created_at) VALUES (?,?,?,?,?)');
  insertUser.run('owner-alert','owner-qa@example.invalid','Titolare QA',await hashPassword('password owner qa'),stamp);
  insertUser.run('admin-alert','admin-qa@example.invalid','Amministratore QA',await hashPassword('password admin qa'),stamp);
  insertUser.run('editor-alert','editor-qa@example.invalid','Editor QA',await hashPassword('password editor qa'),stamp);
  db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)').run('team-qa','Azienda QA',stamp);
  const insertMember=db.prepare('INSERT INTO studio_memberships (id,team_id,user_id,email,name,roles,confirm,secret,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insertMember.run('membership-owner','team-qa','owner-alert','owner-qa@example.invalid','Titolare QA',JSON.stringify(['owner']),1,null,stamp);
  insertMember.run('membership-admin','team-qa','admin-alert','admin-qa@example.invalid','Amministratore QA',JSON.stringify(['admin']),1,null,stamp);
  insertMember.run('membership-editor','team-qa','editor-alert','editor-qa@example.invalid','Editor QA',JSON.stringify(['editor']),1,null,stamp);
  db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('studio-workspaces','team-qa',null,JSON.stringify({name:'Azienda QA',sector:'generic'}),stamp,stamp);
  db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('studio-campaigns','campaign-alert','team-qa',JSON.stringify({status:'published',title:'Offerta Alerta',booking:true,
      copy:'Testo pubblico',input:{brand:'Azienda QA',offer:'Offerta',period:'Giugno',conditions:'Condizioni'},
      startsAt:past,endsAt:future}),stamp,stamp);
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

const call=(binding,path,{cookie,method='GET',data,env={RESEND_API_KEY:'re_test_key'}}={})=>nativeStudio(new Request(origin+'/laboratorio/api/'+path,{
  method,headers:{origin,'content-type':'application/json',...(cookie?{cookie:'__Host-studio55='+cookie}:{})},
  body:data===undefined?undefined:JSON.stringify(data)
}),{DB:binding,...env});

const booking=(binding,data,source='whatsapp')=>nativeStudio(new Request(origin+'/laboratorio/campagna/campaign-alert/richiesta?canale='+source,{
  method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)
}),{DB:binding,RESEND_API_KEY:'re_test_key'});

test('request alert settings are managed by owners and admins and send one privacy-safe email per new request',async t=>{
  const {db,binding}=await seed();
  const owner=await login(binding,'owner-qa@example.invalid','password owner qa');
  const admin=await login(binding,'admin-qa@example.invalid','password admin qa');
  const editor=await login(binding,'editor-qa@example.invalid','password editor qa');

  const resend=[];
  let failEmails=false;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(String(url)!=='https://api.resend.com/emails')throw Error('Unexpected fetch: '+url);
    if(failEmails)throw Error('Resend non raggiungibile');
    resend.push(JSON.parse(options.body));
    return Response.json({id:'email-'+resend.length});
  });

  const workspace=await (await call(binding,'aziende/team-qa',{cookie:owner})).json();
  assert.equal(workspace.requestAlert,undefined);
  assert.equal((await call(binding,'aziende/team-qa/avvisi-richieste',{cookie:editor,method:'PUT',
    data:{version:workspace.updatedAt,alert:{enabled:true,email:'editor-qa@example.invalid'}}})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/avvisi-richieste',{cookie:owner,method:'PUT',
    data:{version:workspace.updatedAt,alert:{enabled:true,email:'altro@example.invalid'}}})).status,400);

  const adminSaved=await call(binding,'aziende/team-qa/avvisi-richieste',{cookie:admin,method:'PUT',
    data:{version:workspace.updatedAt,alert:{enabled:true,email:'admin-qa@example.invalid'}}});
  assert.equal(adminSaved.status,200);
  const adminAlert=await adminSaved.json();
  assert.deepEqual(adminAlert.requestAlert,{enabled:true,email:'admin-qa@example.invalid'});
  assert.equal((await call(binding,'aziende/team-qa/avvisi-richieste',{cookie:owner,method:'PUT',
    data:{version:workspace.updatedAt,alert:{enabled:true,email:'owner-qa@example.invalid'}}})).status,409);

  const saved=await call(binding,'aziende/team-qa/avvisi-richieste',{cookie:owner,method:'PUT',
    data:{version:adminAlert.updatedAt,alert:{enabled:true,email:'owner-qa@example.invalid'}}});
  assert.equal(saved.status,200);
  const ownerAlert=await saved.json();
  assert.deepEqual(ownerAlert.requestAlert,{enabled:true,email:'owner-qa@example.invalid'});
  assert.equal((await call(binding,'aziende/team-qa',{cookie:owner})).status,200);
  const ownerWorkspace=await (await call(binding,'aziende/team-qa',{cookie:owner})).json();
  assert.deepEqual(ownerWorkspace.requestAlert,{enabled:true,email:'owner-qa@example.invalid'});
  const editorWorkspace=await (await call(binding,'aziende/team-qa',{cookie:editor})).json();
  assert.equal(editorWorkspace.requestAlert,undefined);

  const request={name:'Mario Rossi',email:'cliente.privato@example.invalid',note:'Messaggio riservato del cliente',consent:true};
  assert.equal((await booking(binding,request,'whatsapp')).status,201);
  assert.equal(resend.length,1);
  assert.deepEqual(resend[0].to,['owner-qa@example.invalid']);
  assert.match(resend[0].subject,/Offerta Alerta/);
  assert.match(resend[0].text,/Campagna: Offerta Alerta/);
  assert.match(resend[0].text,/Canale: WhatsApp/);
  assert.match(resend[0].text,/Data: \d{4}-\d{2}-\d{2}T/);
  assert.ok(resend[0].text.includes('Apri Richieste: https://studio55-cloud.quadrellif90.workers.dev/laboratorio/?pannello=richieste'));
  assert.doesNotMatch(resend[0].text,/Mario Rossi|cliente\.privato@example\.invalid|Messaggio riservato/);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests'").get().count,1);

  assert.equal((await booking(binding,request,'whatsapp')).status,201);
  assert.equal(resend.length,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests'").get().count,1);

  failEmails=true;
  assert.equal((await booking(binding,{...request,email:'secondo@example.invalid',note:'Seconda richiesta'},'instagram')).status,201);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests'").get().count,2);
  failEmails=false;

  const disabled=await call(binding,'aziende/team-qa/avvisi-richieste',{cookie:owner,method:'PUT',
    data:{version:ownerAlert.updatedAt,alert:{enabled:false,email:'owner-qa@example.invalid'}}});
  assert.equal(disabled.status,200);
  assert.deepEqual((await disabled.json()).requestAlert,{enabled:false,email:'owner-qa@example.invalid'});
  assert.equal((await booking(binding,{...request,email:'terzo@example.invalid',note:'Terza richiesta'},'web')).status,201);
  assert.equal(resend.length,1);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-requests'").get().count,3);

  assert.equal((await call(binding,'aziende/team-qa/avvisi-richieste/prova',{cookie:editor,method:'POST',
    data:{email:'owner-qa@example.invalid'}})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/avvisi-richieste/prova',{cookie:owner,method:'POST',
    data:{email:'altro@example.invalid'}})).status,400);
  const proof=await call(binding,'aziende/team-qa/avvisi-richieste/prova',{cookie:owner,method:'POST',
    data:{email:'owner-qa@example.invalid'}});
  assert.equal(proof.status,200);
  assert.deepEqual(await proof.json(),{sent:true});
  assert.equal(resend.length,2);
  assert.deepEqual(resend[1].to,['owner-qa@example.invalid']);
  assert.match(resend[1].subject,/prova avviso richieste/);
  assert.ok(resend[1].text.includes('https://studio55-cloud.quadrellif90.workers.dev/laboratorio/?pannello=richieste'));

  const unconfigured=await(await call(binding,'aziende/team-qa/avvisi-richieste/prova',{cookie:owner,method:'POST',
    data:{email:'owner-qa@example.invalid'},env:{RESEND_API_KEY:undefined}})).json();
  assert.equal(unconfigured.sent,false);
  assert.match(unconfigured.message,/Resend non è configurato/);
});
