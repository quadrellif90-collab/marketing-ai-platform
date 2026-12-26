import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';
import { observeStudio, pruneDiagnostics, diagnosticsMaxEntries } from '../src/studio-diagnostics.mjs';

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
  insertUser.run('owner-diag','owner-diag@example.invalid','Titolare Diag',await hashPassword('password owner diag'),stamp);
  insertUser.run('admin-diag','admin-diag@example.invalid','Admin Diag',await hashPassword('password admin diag'),stamp);
  insertUser.run('editor-diag','editor-diag@example.invalid','Editor Diag',await hashPassword('password editor diag'),stamp);
  db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)').run('team-qa','Azienda QA',stamp);
  const insertMember=db.prepare('INSERT INTO studio_memberships (id,team_id,user_id,email,name,roles,confirm,secret,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insertMember.run('membership-owner','team-qa','owner-diag','owner-diag@example.invalid','Titolare Diag',JSON.stringify(['owner']),1,null,stamp);
  insertMember.run('membership-admin','team-qa','admin-diag','admin-diag@example.invalid','Admin Diag',JSON.stringify(['admin']),1,null,stamp);
  insertMember.run('membership-editor','team-qa','editor-diag','editor-diag@example.invalid','Editor Diag',JSON.stringify(['editor']),1,null,stamp);
  db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('studio-workspaces','team-qa',null,JSON.stringify({name:'Azienda QA',sector:'generic'}),stamp,stamp);
  return {db,binding};
}

async function login(binding,email,password){
  const response=await nativeStudio(new Request(origin+'/laboratorio/api/auth/login',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email,password})
  }),{DB:binding});
  assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie')??'';
  return decodeURIComponent(/__Host-studio55=([^;]+);/.exec(cookie)?.[1]??'');
}

const call=(binding,path,{cookie,method='GET'}={})=>nativeStudio(new Request(origin+'/laboratorio/api/'+path,{
  method,headers:{origin,'x-studio55-debug':'1',...(cookie?{cookie:'__Host-studio55='+cookie}:{})}
}),{DB:binding,APP_REVISION:'abc1234'});

test('service failures are stored sanitized in D1 and only for error statuses',async()=>{
  const {db,binding}=database();
  const watcher=observeStudio('/laboratorio/campagna/private-customer-id?email=cliente@example.invalid','deadbeef',{DB:binding});
  watcher.dependencyFailure('tables',502);
  const failed=watcher.complete(new Response('segreto cliente',{status:503}));
  const reference=failed.headers.get('x-studio55-incident');
  assert.match(reference,/^[a-f0-9-]{36}$/);
  await watcher.settle();
  const rows=db.prepare("SELECT * FROM studio_rows WHERE kind='studio-diagnostics'").all();
  assert.equal(rows.length,1);
  assert.equal(rows[0].id,reference);
  assert.equal(rows[0].studio,null);
  const payload=JSON.parse(rows[0].payload);
  assert.equal(payload.reference,reference);
  assert.equal(payload.category,'public-campaign');
  assert.equal(payload.status,503);
  assert.equal(payload.revision,'deadbeef');
  assert.equal(payload.dependency,'tables');
  assert.equal(payload.upstreamStatus,502);
  assert.equal(typeof payload.elapsedMs,'number');
  assert.match(payload.when,/^\d{4}-\d{2}-\d{2}T/);
  assert.doesNotMatch(JSON.stringify(payload),/private-customer-id|cliente@example\.invalid|segreto cliente/);
  const ok=observeStudio('/health','deadbeef',{DB:binding});
  ok.complete(new Response('ok',{status:200}));
  await ok.settle();
  const limited=observeStudio('/laboratorio/api/me','deadbeef',{DB:binding});
  limited.complete(new Response('slow',{status:429}));
  await limited.settle();
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-diagnostics'").get().count,2);
});

test('the diagnostic log keeps at most 200 recent entries and removes rows older than 30 days',async()=>{
  const {db,binding}=database();
  const insert=db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)');
  for(let index=0;index<205;index++){
    const when=new Date(Date.now()-index*1000).toISOString();
    const id='diag-'+String(index).padStart(3,'0');
    insert.run('studio-diagnostics',id,null,JSON.stringify({reference:id,when,category:'shell',status:500,revision:'deadbeef',elapsedMs:1}),when,when);
  }
  const oldWhen=new Date(Date.now()-40*86400000).toISOString();
  insert.run('studio-diagnostics','diag-old',null,JSON.stringify({reference:'diag-old',when:oldWhen,category:'shell',status:503,revision:'deadbeef',elapsedMs:1}),oldWhen,oldWhen);
  await pruneDiagnostics(binding);
  const rows=db.prepare("SELECT id FROM studio_rows WHERE kind='studio-diagnostics'").all();
  assert.equal(rows.length,diagnosticsMaxEntries);
  assert.ok(!rows.some(row=>row.id==='diag-old'));
  assert.ok(rows.some(row=>row.id==='diag-000'));
  assert.ok(!rows.some(row=>row.id==='diag-204'));
});

test('only owners and admins can read or clear the diagnostic log without exposing request data',async()=>{
  const {binding}=await seed();
  const watcher=observeStudio('/laboratorio/campagna/private-customer-id?email=cliente@example.invalid','abc1234',{DB:binding});
  watcher.dependencyFailure('tables',503);
  watcher.complete(new Response('private@example.invalid',{status:503}));
  await watcher.settle();
  const owner=await login(binding,'owner-diag@example.invalid','password owner diag');
  const admin=await login(binding,'admin-diag@example.invalid','password admin diag');
  const editor=await login(binding,'editor-diag@example.invalid','password editor diag');
  const response=await call(binding,'aziende/team-qa/diagnostica',{cookie:owner});
  assert.equal(response.status,200,await response.clone().text());
  const data=await response.json();
  assert.deepEqual([data.status,data.revision],['ok','abc1234']);
  assert.equal(data.entries.length,1);
  const entry=data.entries[0];
  assert.deepEqual([entry.category,entry.status,entry.dependency,entry.upstreamStatus],['public-campaign',503,'tables',503]);
  assert.equal(entry.revision,'abc1234');
  assert.equal(typeof entry.elapsedMs,'number');
  assert.match(entry.id,/^[a-f0-9-]{36}$/);
  assert.doesNotMatch(JSON.stringify(data),/private-customer-id|cliente@example\.invalid|private@example\.invalid/);
  assert.equal((await call(binding,'aziende/team-qa/diagnostica',{cookie:admin})).status,200);
  assert.equal((await call(binding,'aziende/team-qa/diagnostica',{cookie:editor})).status,403);
  assert.equal((await call(binding,'aziende/team-qa/diagnostica')).status,401);
  assert.equal((await call(binding,'aziende/team-qa/diagnostica',{cookie:editor,method:'DELETE'})).status,403);
  const cleared=await call(binding,'aziende/team-qa/diagnostica',{cookie:owner,method:'DELETE'});
  assert.equal(cleared.status,200);
  assert.deepEqual(await cleared.json(),{cleared:1});
  const empty=await (await call(binding,'aziende/team-qa/diagnostica',{cookie:owner})).json();
  assert.deepEqual(empty.entries,[]);
});
