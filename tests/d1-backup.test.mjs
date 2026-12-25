import test from 'node:test';
import assert from 'node:assert/strict';
import { sealD1, openD1, verifyD1Snapshot, exportD1Sql, collectD1Counts, database, defaultDatabaseId } from '../scripts/backup-d1.mjs';

const passphrase='Una passphrase sintetica per D1 QA';
const sql=`CREATE TABLE studio_rows (kind TEXT NOT NULL, id TEXT NOT NULL, studio TEXT, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (kind, id));
CREATE TABLE studio_teams (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE studio_memberships (id TEXT PRIMARY KEY, team_id TEXT NOT NULL, user_id TEXT, email TEXT NOT NULL, name TEXT, roles TEXT NOT NULL, confirm INTEGER NOT NULL DEFAULT 0, secret TEXT, created_at TEXT NOT NULL, UNIQUE (team_id, email));
CREATE TABLE studio_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT, password TEXT NOT NULL, created_at TEXT NOT NULL);
INSERT INTO studio_rows VALUES ('studio-workspaces','team-qa',NULL,'{"name":"Azienda QA"}','2026-12-25T10:00:00.000Z','2026-12-25T10:00:00.000Z');
INSERT INTO studio_teams VALUES ('team-qa','Azienda QA','2026-12-25T10:00:00.000Z');
INSERT INTO studio_memberships VALUES ('membership-qa','team-qa','user-qa','owner@example.invalid','Titolare QA','["owner"]',1,NULL,'2026-12-25T10:00:00.000Z');
INSERT INTO studio_users VALUES ('user-qa','owner@example.invalid','Titolare QA','pbkdf2$100000$00$00','2026-12-25T10:00:00.000Z');`;
const snapshot={version:1,database,date:'2026-12-25T10:00:00.000Z',
  counts:{studio_rows:1,studio_teams:1,studio_memberships:1,studio_users:1},sql};

test('D1 backup seals the SQL dump and proves a full isolated restore',()=>{
  const restored=verifyD1Snapshot(snapshot);
  assert.equal(restored.integrity,'ok');
  assert.deepEqual(restored.counts,snapshot.counts);
  assert.equal(restored.tables,4);
  assert.throws(()=>verifyD1Snapshot({...snapshot,counts:{...snapshot.counts,studio_rows:2}}),/count differs/);
  assert.throws(()=>verifyD1Snapshot({...snapshot,sql:'CREATE TABLE broken ('}),/./);
  const encrypted=sealD1(snapshot,passphrase);
  assert.doesNotMatch(encrypted.toString('latin1'),/Azienda QA|owner@example\.invalid/);
  assert.deepEqual(openD1(encrypted,passphrase),snapshot);
  assert.throws(()=>openD1(encrypted,'passphrase sbagliata'),/./);
  const tampered=Buffer.from(encrypted);tampered[tampered.length-1]^=1;
  assert.throws(()=>openD1(tampered,passphrase),/./);
});

test('D1 export uses the Cloudflare polling API and reads live table counts',async t=>{
  let calls=0,downloads=0,queries=0;
  t.mock.method(globalThis,'fetch',async(url,options={})=>{
    const target=String(url);
    if(target.endsWith('/export')){
      calls++;
      const body=JSON.parse(options.body);
      assert.equal(body.output_format,'polling');
      if(calls===1){
        assert.equal(body.dump_options.compatibility,'d1');
        return Response.json({success:true,result:{status:'active',at_bookmark:'bookmark-1'}},{status:202});
      }
      assert.equal(body.current_bookmark,'bookmark-1');
      return Response.json({success:true,result:{status:'complete',result:{signed_url:'https://export.example/dump.sql',filename:'dump.sql'}}});
    }
    if(target==='https://export.example/dump.sql'){downloads++;return new Response(sql);}
    if(target.endsWith('/query')){
      queries++;
      const body=JSON.parse(options.body);
      if(body.sql.includes('sqlite_schema'))return Response.json({success:true,result:[{success:true,results:[{name:'studio_rows'},{name:'studio_teams'},{name:'studio_memberships'},{name:'studio_users'}]}]});
      const table=/FROM "([A-Za-z0-9_]+)"/.exec(body.sql)?.[1];
      const counts={studio_rows:1,studio_teams:1,studio_memberships:1,studio_users:1};
      return Response.json({success:true,result:[{success:true,results:[{n:counts[table]}]}]});
    }
    throw Error('Unexpected fetch '+target);
  });
  const exported=await exportD1Sql('token','a'.repeat(32),defaultDatabaseId);
  assert.equal(exported,sql);
  assert.equal(calls,2);
  assert.equal(downloads,1);
  const counts=await collectD1Counts('token','a'.repeat(32),defaultDatabaseId);
  assert.deepEqual(counts,{studio_rows:1,studio_teams:1,studio_memberships:1,studio_users:1});
  assert.equal(queries,5);
});
