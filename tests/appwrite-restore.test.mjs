import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { database, sealAppwrite, tablePath, tables } from '../scripts/backup-appwrite.mjs';
import { planAppwriteRestore } from '../scripts/restore-appwrite.mjs';
import { nativeStudio } from '../src/studio-native.mjs';

const run=promisify(execFile);
const passphrase='Una passphrase sintetica per ripristino QA';
const source='source-project',target='isolated-test',owner='owner-qa',editor='editor-qa',team='tenant-qa';
const record=($id,payload,studio)=>({$id,$permissions:[],...(studio?{studio}:{}),payload:JSON.stringify(payload)});
const candidate={version:1,database,project:source,date:'2026-12-14T08:00:00Z',
  users:[{$id:owner,email:'owner@example.invalid',name:'Titolare QA',emailVerification:true,status:true},
    {$id:editor,email:'editor@example.invalid',name:'Editor QA',emailVerification:true,status:true}],
  teams:[{$id:team,name:'Azienda QA',memberships:[{$id:'membership-owner',userId:owner,roles:['owner'],confirm:true},
    {$id:'membership-editor',userId:editor,roles:['editor','profile-scoped','s-abcdef'],confirm:true},
    {$id:'membership-pending',userId:'pending-qa',roles:['viewer'],confirm:false}]}],
  data:{
    'studio-workspaces':[record(team,{name:'Azienda QA'}),record('legacy-offerte-qa',{teamId:team,name:'Offerte QA'})],
    'studio-campaigns':[record('campaign-qa',{status:'published',title:'Offerta QA',input:{brand:'Azienda QA',offer:'Ingresso'},copy:'Testo QA'},team)],
    'studio-requests':[record('request-qa',{campaignId:'campaign-qa',name:'Contatto QA',email:'lead@example.invalid',assignee:owner,status:'new'},team)],
    'studio-ai-tasks':[record('task-qa',{brief:{offer:'Ingresso'}},team)],
    'studio-ai-connections':[{$id:'ai-connection',$permissions:[],payload:'1.opaque-credential'}]
  }
};

function destination(){
  const state={users:new Map(),teams:new Map(),memberships:new Map(),rows:new Map(tables.map(table=>[table,new Map()]))};
  const schema=table=>{
    const studio=['studio-campaigns','studio-requests','studio-ai-tasks'].includes(table);
    return {$id:table,databaseId:database,enabled:true,$permissions:[],rowSecurity:table==='studio-ai-tasks',
      columns:[{key:'payload',type:table==='studio-ai-connections'?'text':table==='studio-ai-tasks'?'mediumtext':'longtext',required:true},
        ...(studio?[{key:'studio',type:'string',size:36,required:true}]:[])],indexes:studio?[{type:'key',columns:['studio']}]:[]};
  };
  const create=(map,id,data)=>{
    assert.ok(!map.has(id),'restore must never overwrite a record');
    const value={$id:id,...data};map.set(id,value);return value;
  };
  const filter=(url,entries)=>{
    for(const query of url.searchParams.getAll('queries[]').map(JSON.parse)){
      if(query.method==='equal')entries=entries.filter(item=>query.values.includes(item[query.attribute]));
      if(query.method==='limit')entries=entries.slice(0,query.values[0]);
    }
    return entries;
  };
  let interrupt=true,writes=0;
  const server=createServer(async(req,res)=>{
    const reply=(value,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(value));};
    try {
      assert.equal(req.headers['x-appwrite-project'],target);
      assert.equal(req.headers['x-appwrite-key'],'isolated-key');
      const url=new URL(req.url,'http://127.0.0.1');
      const path=url.pathname.slice(3);
      const [,section,id,part]=path.split('/');
      const method=req.method;
      let body;
      if(method!=='GET'){
        writes++;
        let raw='';for await (const chunk of req)raw+=chunk;
        body=JSON.parse(raw);
      }
      if(section==='users'){
        if(method==='GET')return reply({users:[...state.users.values()]});
        if(method==='POST'){
          assert.equal(body.password,undefined);
          const {userId,...data}=body;
          return reply(create(state.users,userId,{...data,emailVerification:false,status:true}),201);
        }
        assert.equal(method,'PATCH');assert.equal(part,'status');assert.deepEqual(body,{status:false});
        return reply(Object.assign(state.users.get(id),body));
      }
      if(section==='teams'){
        if(!id&&method==='GET')return reply({teams:[...state.teams.values()]});
        if(!id&&method==='POST'){
          state.memberships.set(body.teamId,new Map());
          return reply(create(state.teams,body.teamId,{name:body.name}),201);
        }
        assert.equal(part,'memberships');
        const members=state.memberships.get(id);
        if(method==='GET')return reply({memberships:[...members.values()]});
        assert.equal(state.users.get(body.userId).status,false);
        const {membershipId,...data}=body;
        return reply(create(members,membershipId,{...data,confirm:true}),201);
      }
      for(const table of tables){
        if(path===tablePath(table))return reply(schema(table));
        if(path===tablePath(table)+'/rows'){
          const rows=state.rows.get(table);
          if(method==='GET')return reply({rows:filter(url,[...rows.values()])});
          if(interrupt&&table==='studio-campaigns'){interrupt=false;return reply({},503);}
          assert.deepEqual(body.permissions,[]);
          return reply(create(rows,body.rowId,{$permissions:body.permissions,...body.data}),201);
        }
        if(path.startsWith(tablePath(table)+'/rows/')){
          const value=state.rows.get(table).get(path.split('/').at(-1));
          return reply(value??{},value?200:404);
        }
      }
      assert.fail('Unexpected path '+path);
    } catch(error){reply({error:error.message},500);}
  });
  return {state,server,writes:()=>writes};
}

test('isolated administrative restore authenticates the archive, resumes and verifies Appwrite data over HTTP',async()=>{
  const {state,server,writes}=destination();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const endpoint='http://127.0.0.1:'+server.address().port+'/v1';
  const dir=await mkdtemp(join(tmpdir(),'studio55-restore-'));
  try {
    const file=join(dir,'fixture.studio55-backup');
    await writeFile(file,sealAppwrite(candidate,passphrase),{mode:0o600});
    const env={...process.env,APPWRITE_RESTORE_ENDPOINT:endpoint,APPWRITE_RESTORE_PROJECT_ID:target,
      APPWRITE_RESTORE_KEY:'isolated-key',STUDIO55_BACKUP_PASSPHRASE:passphrase};
    const cli=(...args)=>run(process.execPath,['scripts/restore-appwrite.mjs',...args],{env});
    const dry=JSON.parse((await cli('plan',file)).stdout);
    assert.equal(dry.mode,'plan');
    assert.deepEqual(dry.operations,{accounts:2,accountBlocks:2,teams:1,memberships:2,
      'studio-workspaces':2,'studio-campaigns':1,'studio-requests':1,'studio-ai-tasks':1});
    assert.equal(dry.skippedInvites,1);
    assert.equal(dry.skippedAIConnections,1);
    assert.equal(writes(),0);
    await assert.rejects(cli('restore',file,'wrong-target'),/target project ID/);
    assert.equal(writes(),0);
    await assert.rejects(cli('restore',file,target),/503/);
    assert.equal(state.rows.get('studio-workspaces').size,2);
    const restored=JSON.parse((await cli('restore',file,target)).stdout);
    assert.deepEqual(restored.operations,{'studio-campaigns':1,'studio-requests':1,'studio-ai-tasks':1});
    assert.equal(restored.mode,'restored');
    assert.deepEqual(state.memberships.get(team).get('membership-editor').roles,['editor','profile-scoped','s-abcdef']);
    assert.ok([...state.users.values()].every(item=>item.status===false&&item.emailVerification===false));
    assert.equal(JSON.parse(state.rows.get('studio-requests').get('request-qa').payload).assignee,owner);
    assert.equal(state.rows.get('studio-ai-connections').size,0);
    const count=writes();
    assert.deepEqual(JSON.parse((await cli('restore',file,target)).stdout).operations,{});
    assert.equal(writes(),count);
    const envNative={APPWRITE_FUNCTION_API_ENDPOINT:endpoint,APPWRITE_FUNCTION_PROJECT_ID:target};
    const publicPage=await nativeStudio(new Request('https://studio.example/laboratorio/p/offerte-qa'),envNative,'isolated-key');
    assert.equal(publicPage.status,200);
    assert.match(await publicPage.text(),/campagna\/campaign-qa/);
    const row=state.rows.get('studio-requests').get('request-qa');
    row.payload=JSON.stringify({...JSON.parse(row.payload),assignee:editor});
    await assert.rejects(cli('restore',file,target),/divergent studio-requests/);
    assert.equal(writes(),count);
  } finally {
    server.closeAllConnections();server.close();
    await rm(dir,{recursive:true,force:true});
  }
});

test('restore rejects production, the source project and mixed tenant archives before contacting Appwrite',async()=>{
  const forbidden=()=>assert.fail('Appwrite must not be contacted');
  for(const project of [source,'studio55','isolated/unsafe']){
    await assert.rejects(planAppwriteRestore(candidate,project,forbidden),/isolated Appwrite project/);
  }
  const corrupted=structuredClone(candidate);
  corrupted.data['studio-requests'][0].studio='other-tenant';
  await assert.rejects(planAppwriteRestore(corrupted,target,forbidden),/missing workspace/);
  corrupted.data['studio-requests'][0].studio=team;
  corrupted.data['studio-requests'][0].$permissions=['read("any")'];
  await assert.rejects(planAppwriteRestore(corrupted,target,forbidden),/row permissions/);
});
