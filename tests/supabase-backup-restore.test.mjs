import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { sealSupabase, openSupabase } from '../scripts/backup-supabase.mjs';

const run=promisify(execFile);
const passphrase='Una passphrase sintetica per Supabase QA';
const stamp='2026-12-25T10:00:00.000Z';
const candidate={version:1,project:'source-project',date:stamp,
  users:[
    {id:'owner-qa',email:'owner@example.invalid',name:'Titolare QA',confirmed:true},
    {id:'editor-qa',email:'editor@example.invalid',name:'Editor QA',confirmed:false}
  ],
  data:{
    studio_teams:[{id:'tenant-qa',name:'Azienda QA',created_at:stamp}],
    studio_memberships:[
      {id:'membership-owner',team_id:'tenant-qa',user_id:'owner-qa',email:'owner@example.invalid',name:'Titolare QA',roles:['owner'],confirm:true,created_at:stamp},
      {id:'membership-editor',team_id:'tenant-qa',user_id:'editor-qa',email:'editor@example.invalid',name:'Editor QA',roles:['editor','profile-scoped','s-abcdef'],confirm:true,created_at:stamp},
      {id:'membership-pending',team_id:'tenant-qa',user_id:null,email:'pending@example.invalid',name:null,roles:['viewer'],confirm:false,created_at:stamp}
    ],
    studio_rows:[
      {kind:'studio-workspaces',id:'tenant-qa',studio:null,payload:JSON.stringify({name:'Azienda QA'}),created_at:stamp,updated_at:stamp},
      {kind:'studio-workspaces',id:'legacy-offerte-qa',studio:null,payload:JSON.stringify({teamId:'tenant-qa',name:'Offerte QA'}),created_at:stamp,updated_at:stamp},
      {kind:'studio-campaigns',id:'campaign-qa',studio:'tenant-qa',payload:JSON.stringify({status:'published',title:'Offerta QA',input:{brand:'Azienda QA',offer:'Ingresso'},copy:'Testo QA'}),created_at:stamp,updated_at:stamp},
      {kind:'studio-requests',id:'request-qa',studio:'tenant-qa',payload:JSON.stringify({campaignId:'campaign-qa',name:'Contatto QA',email:'lead@example.invalid',status:'new'}),created_at:stamp,updated_at:stamp},
      {kind:'studio-ai-tasks',id:'task-qa',studio:'tenant-qa',payload:JSON.stringify({brief:{offer:'Ingresso'}}),created_at:stamp,updated_at:stamp},
      {kind:'studio-ai-connections',id:'ai-connection',studio:null,payload:'1.opaque-credential',created_at:stamp,updated_at:stamp}
    ]
  }
};

function sourceState(){
  return {
    users:candidate.users.map(user=>({id:user.id,email:user.email,user_metadata:{name:user.name},
      email_confirmed_at:user.confirmed?stamp:null})),
    teams:candidate.data.studio_teams.map(team=>({...team})),
    memberships:candidate.data.studio_memberships.map(member=>({...member})),
    rows:candidate.data.studio_rows.map(row=>({...row})),
    writes:0
  };
}
function targetState(){
  return {users:[],teams:[],memberships:[],rows:[],writes:0,interruptRows:true};
}

function serve(state){
  let userCounter=0;
  const server=createServer(async(req,res)=>{
    const reply=(value,status=200)=>{res.writeHead(status,value===undefined?{}:{'content-type':'application/json'});res.end(value===undefined?'':JSON.stringify(value));};
    try {
      const url=new URL(req.url,'http://127.0.0.1');
      const method=req.method;
      assert.equal(req.headers.apikey,state.key??'service-key');
      assert.equal(req.headers.authorization,'Bearer '+(state.key??'service-key'));
      let body;
      if(method!=='GET'){
        state.writes++;
        let raw='';for await (const chunk of req)raw+=chunk;
        body=raw?JSON.parse(raw):undefined;
      }
      if(url.pathname==='/rest/v1/studio_rows'&&method==='GET')return reply(state.rows);
      if(url.pathname==='/rest/v1/studio_teams'&&method==='GET')return reply(state.teams);
      if(url.pathname==='/rest/v1/studio_memberships'&&method==='GET')return reply(state.memberships);
      if(url.pathname==='/auth/v1/admin/users'&&method==='GET')return reply({users:state.users});
      if(url.pathname==='/auth/v1/admin/users'&&method==='POST'){
        if(Object.hasOwn(body,'password'))throw Error('restore must not invent passwords');
        const user={id:'target-user-'+(++userCounter),email:body.email,user_metadata:body.user_metadata??{},
          email_confirmed_at:body.email_confirm===true?stamp:null};
        state.users.push(user);
        return reply(user,201);
      }
      if(url.pathname==='/rest/v1/studio_teams'&&method==='POST'){
        assert.equal(req.headers.prefer,'return=minimal');
        assert.ok(!state.teams.some(team=>team.id===body.id));
        state.teams.push({...body});return reply(undefined,201);
      }
      if(url.pathname==='/rest/v1/studio_memberships'&&method==='POST'){
        assert.equal(req.headers.prefer,'return=minimal');
        assert.ok(!state.memberships.some(member=>member.id===body.id));
        const user=state.users.find(item=>item.id===body.user_id);
        assert.ok(user,'membership must reference a restored account');
        assert.equal(user.email,body.email);
        state.memberships.push({...body});return reply(undefined,201);
      }
      if(url.pathname==='/rest/v1/studio_rows'&&method==='POST'){
        assert.equal(req.headers.prefer,'return=minimal');
        if(state.interruptRows){state.interruptRows=false;return reply({error:'interrupted'},503);}
        assert.ok(!state.rows.some(row=>row.kind===body.kind&&row.id===body.id));
        state.rows.push({...body});return reply(undefined,201);
      }
      throw Error('Unexpected '+method+' '+url.pathname);
    } catch(error){reply({error:error.message},500);}
  });
  return {state,server};
}

test('Supabase backup encrypts, restores into an isolated project and repeats without duplicates',async()=>{
  const source=sourceState(),sourceServer=serve(source);
  const target=targetState(),targetServer=serve(target);
  sourceServer.server.listen(0,'127.0.0.1');await once(sourceServer.server,'listening');
  targetServer.server.listen(0,'127.0.0.1');await once(targetServer.server,'listening');
  const sourceURL='http://127.0.0.1:'+sourceServer.server.address().port;
  const targetURL='http://127.0.0.1:'+targetServer.server.address().port;
  const dir=await mkdtemp(join(tmpdir(),'studio55-supabase-'));
  try {
    const file=join(dir,'fixture.studio55-supabase-backup');
    const exportEnv={...process.env,STUDIO55_BACKUP_PASSPHRASE:passphrase,
      SUPABASE_BACKUP_URL:sourceURL,SUPABASE_BACKUP_PROJECT_ID:'source-project',SUPABASE_BACKUP_KEY:'service-key'};
    const exported=await run(process.execPath,['scripts/backup-supabase.mjs','export',file],{env:exportEnv});
    assert.match(exported.stdout,/Encrypted Supabase backup written/);
    const verified=JSON.parse((await run(process.execPath,['scripts/backup-supabase.mjs','verify',file],
      {env:{...process.env,STUDIO55_BACKUP_PASSPHRASE:passphrase}})).stdout);
    assert.deepEqual(verified.rows,{studio_rows:6,studio_teams:1,studio_memberships:3});
    assert.equal(verified.users,2);
    assert.equal(verified.project,'source-project');

    const raw=await readFile(file);
    assert.doesNotMatch(raw.toString('latin1'),/Offerta QA|owner@example\.invalid/);
    assert.throws(()=>openSupabase(raw,'passphrase sbagliata'),/Unsupported state|authenticate|Unable/i);
    const tampered=Buffer.from(raw);tampered[tampered.length-1]^=1;
    assert.throws(()=>openSupabase(tampered,passphrase),/Unsupported state|authenticate|Unable/i);
    assert.equal(openSupabase(sealSupabase(candidate,passphrase),passphrase).project,'source-project');

    const restoreEnv={...process.env,STUDIO55_BACKUP_PASSPHRASE:passphrase,
      SUPABASE_RESTORE_URL:targetURL,SUPABASE_RESTORE_PROJECT_ID:'isolated-qa',SUPABASE_RESTORE_KEY:'service-key'};
    const cli=(...args)=>run(process.execPath,['scripts/restore-supabase.mjs',...args],{env:restoreEnv});
    const dry=JSON.parse((await cli('plan',file)).stdout);
    assert.equal(dry.mode,'plan');
    assert.deepEqual(dry.operations,{accounts:2,studio_teams:1,studio_memberships:2,studio_rows:5});
    assert.equal(dry.skippedInvites,1);
    assert.equal(dry.skippedAIConnections,1);
    assert.equal(target.writes,0);
    await assert.rejects(cli('restore',file,'wrong-project'),error=>/target project ID/.test(error.stderr??error.message));
    assert.equal(target.writes,0);
    await assert.rejects(cli('restore',file,'isolated-qa'),error=>/503/.test(error.stderr??error.message));
    assert.equal(target.users.length,2);
    assert.equal(target.teams.length,1);
    assert.equal(target.memberships.length,2);
    assert.equal(target.rows.length,0);
    const restored=JSON.parse((await cli('restore',file,'isolated-qa')).stdout);
    assert.equal(restored.mode,'restored');
    assert.deepEqual(restored.operations,{studio_rows:5});
    assert.equal(target.rows.length,5);
    assert.ok(!target.rows.some(row=>row.kind==='studio-ai-connections'));
    assert.deepEqual(target.memberships.find(member=>member.id==='membership-editor').roles,['editor','profile-scoped','s-abcdef']);
    assert.equal(target.memberships.find(member=>member.id==='membership-editor').user_id,
      target.users.find(user=>user.email==='editor@example.invalid').id);
    assert.equal(target.memberships.find(member=>member.id==='membership-owner').user_id,
      target.users.find(user=>user.email==='owner@example.invalid').id);
    assert.equal(JSON.parse(target.rows.find(row=>row.id==='request-qa').payload).name,'Contatto QA');
    const writes=target.writes;
    assert.deepEqual(JSON.parse((await cli('restore',file,'isolated-qa')).stdout).operations,{});
    assert.equal(target.writes,writes);
    const broken=target.rows.find(row=>row.id==='request-qa');
    broken.payload=JSON.stringify({...JSON.parse(broken.payload),name:'Alterato'});
    await assert.rejects(cli('restore',file,'isolated-qa'),error=>/divergent studio_rows/.test(error.stderr??error.message));
    assert.equal(target.writes,writes);
  } finally {
    sourceServer.server.closeAllConnections();sourceServer.server.close();
    targetServer.server.closeAllConnections();targetServer.server.close();
    await rm(dir,{recursive:true,force:true});
  }
});

test('Supabase restore rejects production, the source project and mixed tenant archives before contacting the target',async()=>{
  const {planSupabaseRestore}=await import('../scripts/restore-supabase.mjs');
  const forbidden=()=>assert.fail('Supabase must not be contacted');
  for(const project of ['source-project','yfevncleekmwuxxfvjja','aaqawcgyallmpecwavpw','isolated/unsafe']){
    await assert.rejects(planSupabaseRestore(candidate,project,forbidden),/isolated Supabase project/);
  }
  const corrupted=structuredClone(candidate);
  corrupted.data.studio_rows.find(row=>row.kind==='studio-requests').studio='other-tenant';
  await assert.rejects(planSupabaseRestore(corrupted,'isolated-qa',forbidden),/missing workspace|duplicate backup row/i);
  const orphan=structuredClone(candidate);
  orphan.data.studio_memberships[0].email='missing@example.invalid';
  await assert.rejects(planSupabaseRestore(orphan,'isolated-qa',forbidden),/missing account/);
});
