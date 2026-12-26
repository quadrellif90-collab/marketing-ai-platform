import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-25T10:00:00.000Z';
const hash=value=>createHash('sha256').update(value).digest('hex');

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
  const insert=db.prepare('INSERT INTO studio_users (id,email,name,password,created_at) VALUES (?,?,?,?,?)');
  insert.run('alice','alice@example.invalid','Alice',await hashPassword('password alice'),stamp);
  insert.run('bob','bob@example.invalid','Bob',await hashPassword('password bob'),stamp);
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

const call=(binding,path,{cookie,method='GET'}={})=>nativeStudio(new Request(origin+'/laboratorio/api/'+path,{
  method,headers:{origin,...(cookie?{cookie:'__Host-studio55='+cookie}:{})}
}),{DB:binding});

test('active sessions expose metadata, track last use and revoke every other device',async()=>{
  const {db,binding}=await seed();
  const alice1=await login(binding,'alice@example.invalid','password alice');
  const alice2=await login(binding,'alice@example.invalid','password alice');
  const bob=await login(binding,'bob@example.invalid','password bob');

  const initial=await call(binding,'me/sessioni',{cookie:alice1});
  assert.equal(initial.status,200);
  const listed=await initial.json();
  assert.equal(listed.total,2);
  assert.equal(listed.sessions.length,2);
  assert.equal(listed.sessions.filter(item=>item.current).length,1);
  assert.equal(listed.sessions.every(item=>Object.keys(item).sort().join(',')==='createdAt,current,expiresAt,lastUsedAt'),true);
  const text=JSON.stringify(listed);
  for(const secret of [alice1,alice2,bob])assert.ok(!text.includes(secret));
  for(const secret of [alice1,alice2,bob])assert.ok(!text.includes(hash(secret)));
  assert.doesNotMatch(text,/alice@example\.invalid|bob@example\.invalid|token/i);

  const old='2020-01-01T00:00:00.000Z';
  db.prepare('UPDATE studio_sessions SET last_used_at = ? WHERE user_id = ? AND token_hash = ?').run(old,'alice',hash(alice2));
  db.prepare('UPDATE studio_sessions SET last_used_at = ? WHERE user_id = ? AND token_hash = ?').run(old,'alice',hash(alice1));
  const afterOld=await (await call(binding,'me/sessioni',{cookie:alice1})).json();
  const current=afterOld.sessions.find(item=>item.current);
  const other=afterOld.sessions.find(item=>!item.current);
  assert.ok(Date.parse(current.lastUsedAt)>Date.parse(old));
  assert.equal(other.lastUsedAt,old);
  assert.equal((await call(binding,'me',{cookie:alice2})).status,200);
  const afterUse=await (await call(binding,'me/sessioni',{cookie:alice1})).json();
  assert.ok(Date.parse(afterUse.sessions.find(item=>!item.current).lastUsedAt)>Date.parse(old));

  db.prepare('INSERT INTO studio_sessions (token_hash,user_id,email,name,created_at,expires_at,last_used_at) VALUES (?,?,?,?,?,?,?)')
    .run('expired-session','alice','alice@example.invalid','Alice',old,old,old);
  const active=await (await call(binding,'me/sessioni',{cookie:alice1})).json();
  assert.equal(active.total,2);

  assert.equal((await call(binding,'me/sessioni')).status,401);
  assert.equal((await call(binding,'me/sessioni',{method:'DELETE'})).status,401);
  const revoked=await call(binding,'me/sessioni',{cookie:alice1,method:'DELETE'});
  assert.equal(revoked.status,200);
  assert.deepEqual(await revoked.json(),{revoked:2});
  const remaining=await (await call(binding,'me/sessioni',{cookie:alice1})).json();
  assert.equal(remaining.total,1);
  assert.equal(remaining.sessions[0].current,true);
  assert.equal((await call(binding,'me',{cookie:alice1})).status,200);
  assert.equal((await call(binding,'me',{cookie:alice2})).status,401);
  assert.equal((await call(binding,'me',{cookie:bob})).status,200);
});
