import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeMcp } from '../src/native-mcp.mjs';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';
import { observeStudio, readinessPath, studioReadiness } from '../src/studio-diagnostics.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-25T10:00:00.000Z';
const tokenPattern=/^[0-9a-f]{64}$/;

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

function row(db,kind,id,studio,payload){
  db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run(kind,id,studio,JSON.stringify(payload),stamp,stamp);
}

async function seed(){
  const {db,binding}=d1();
  const insertUser=db.prepare('INSERT INTO studio_users (id,email,name,password,created_at) VALUES (?,?,?,?,?)');
  insertUser.run('owner-mcp','owner-mcp@example.invalid','Titolare MCP',await hashPassword('password owner mcp'),stamp);
  insertUser.run('other-mcp','other-mcp@example.invalid','Altro MCP',await hashPassword('password other mcp'),stamp);
  const insertTeam=db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)');
  insertTeam.run('team-qa','Azienda QA',stamp);
  insertTeam.run('team-other','Azienda Altra',stamp);
  const insertMember=db.prepare('INSERT INTO studio_memberships (id,team_id,user_id,email,name,roles,confirm,secret,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  insertMember.run('membership-owner','team-qa','owner-mcp','owner-mcp@example.invalid','Titolare MCP',JSON.stringify(['owner']),1,null,stamp);
  insertMember.run('membership-other','team-other','other-mcp','other-mcp@example.invalid','Altro MCP',JSON.stringify(['owner']),1,null,stamp);
  row(db,'studio-workspaces','team-qa',null,{name:'Azienda QA',sector:'retail'});
  row(db,'studio-workspaces','team-other',null,{name:'Azienda Altra',sector:'generic'});
  row(db,'studio-campaigns','campaign-qa','team-qa',{status:'published',title:'Offerta QA',mode:'experience',
    input:{brand:'Azienda QA',offer:'Ombrellone',price:'20',period:'Giugno',conditions:'Condizioni QA'},
    copy:'Testo segreto campagna',image:'/9j/2Q=='});
  row(db,'studio-requests','request-qa','team-qa',{campaignId:'campaign-qa',campaign:'Offerta QA',
    name:'Cliente Segreto',email:'cliente@example.invalid',note:'Nota riservata',date:'2026-12-25',status:'new',consent:true});
  return binding;
}

async function login(binding,email,password){
  const response=await nativeStudio(new Request(origin+'/laboratorio/api/auth/login',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email,password})
  }),{DB:binding});
  assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie')??'';
  const secret=decodeURIComponent(/__Host-studio55=([^;]+);/.exec(cookie)?.[1]??'');
  assert.match(secret,tokenPattern);
  return secret;
}

function mcp(binding,payload,token){
  return nativeMcp(new Request(origin+'/mcp',{
    method:'POST',headers:{...(token?{authorization:'Bearer '+token}:{}),'content-type':'application/json'},
    body:JSON.stringify(payload)
  }),(path,value)=>nativeStudio(new Request(origin+'/laboratorio/api/'+path),{DB:binding},undefined,value),{tokenPattern});
}

function readiness(binding,token,{method='GET'}={}){
  return studioReadiness(new Request(origin+readinessPath,{method,
    headers:token?{'x-studio55-monitor-token':token}:{}}),{DB:binding,STUDIO55_MONITOR_TOKEN:'M'.repeat(43),APP_REVISION:'abc0123'});
}

test('MCP authenticates the new service session token and lists only authorized data',async()=>{
  const binding=await seed();
  assert.equal((await mcp(binding,{jsonrpc:'2.0',id:1,method:'ping'})).status,401);
  assert.equal((await mcp(binding,{jsonrpc:'2.0',id:1,method:'ping'},'test-token')).status,401);
  assert.equal((await mcp(binding,{jsonrpc:'2.0',id:1,method:'ping'},'f'.repeat(64))).status,401);

  const token=await login(binding,'owner-mcp@example.invalid','password owner mcp');
  const initialized=await (await mcp(binding,{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25'}},token)).json();
  assert.equal(initialized.result.protocolVersion,'2025-11-25');
  assert.equal(initialized.result.serverInfo.name,'studio55');
  assert.deepEqual(JSON.parse(await (await mcp(binding,{jsonrpc:'2.0',id:2,method:'ping'},token)).text()),{jsonrpc:'2.0',id:2,result:{}});
  const listed=await (await mcp(binding,{jsonrpc:'2.0',id:3,method:'tools/list'},token)).json();
  assert.deepEqual(listed.result.tools.map(tool=>tool.name),['list_workspaces','list_campaigns']);

  const workspaces=await (await mcp(binding,{jsonrpc:'2.0',id:4,method:'tools/call',
    params:{name:'list_workspaces',arguments:{}}},token)).json();
  assert.equal(workspaces.result.isError,false);
  const workspaceList=JSON.parse(workspaces.result.content[0].text);
  assert.deepEqual(workspaceList,[{id:'team-qa',name:'Azienda QA',sector:'retail'}]);
  assert.doesNotMatch(JSON.stringify(workspaceList),/password|owner-mcp@example\.invalid/);

  const campaigns=await (await mcp(binding,{jsonrpc:'2.0',id:5,method:'tools/call',
    params:{name:'list_campaigns',arguments:{workspace_id:'team-qa'}}},token)).json();
  assert.equal(campaigns.result.isError,false);
  const campaignList=JSON.parse(campaigns.result.content[0].text);
  assert.equal(campaignList.length,1);
  assert.equal(campaignList[0].id,'campaign-qa');
  assert.equal(campaignList[0].title,'Offerta QA');
  assert.doesNotMatch(campaigns.result.content[0].text,/Cliente Segreto|cliente@example\.invalid|Nota riservata|Testo segreto/);

  const denied=await (await mcp(binding,{jsonrpc:'2.0',id:6,method:'tools/call',
    params:{name:'list_campaigns',arguments:{workspace_id:'team-other'}}},token)).json();
  assert.equal(denied.result.isError,true);
  assert.equal(denied.result.content[0].text,'Dati non accessibili.');

  const other=await login(binding,'other-mcp@example.invalid','password other mcp');
  const otherWorkspaces=await (await mcp(binding,{jsonrpc:'2.0',id:7,method:'tools/call',
    params:{name:'list_workspaces',arguments:{}}},other)).json();
  assert.deepEqual(JSON.parse(otherWorkspaces.result.content[0].text),[{id:'team-other',name:'Azienda Altra',sector:'generic'}]);
});

test('private readiness probes the D1 auth and data tables and keeps only fixed incident categories',async()=>{
  const binding=await seed();
  const secret='M'.repeat(43);
  let touched=false;
  const untouched={prepare(){touched=true;throw Error('DB must not be queried');}};
  assert.equal((await readiness(untouched)).status,404);
  assert.equal((await readiness(untouched,'X'.repeat(43))).status,404);
  assert.equal((await readiness(untouched,secret,{method:'HEAD'})).status,404);
  assert.equal(touched,false);

  const diagnostics=observeStudio('/laboratorio/campagna/private-customer-id?email=cliente@example.invalid','abc0123');
  diagnostics.dependencyFailure('tables',502);
  const broken=diagnostics.complete(new Response('private@example.invalid',{status:503}));
  const reference=broken.headers.get('x-studio55-incident');
  assert.match(reference,/^[a-f0-9-]{36}$/);

  const ready=await readiness(binding,secret);
  assert.equal(ready.status,200);
  const data=await ready.json();
  assert.deepEqual([data.status,data.revision,data.auth,data.tables],['ready','abc0123','reachable','reachable']);
  const incident=data.recent.find(item=>item.id===reference);
  assert.deepEqual([incident.route,incident.status,incident.dependency,incident.upstreamStatus],
    ['public-campaign',503,'tables',502]);
  assert.equal(incident.revision,'abc0123');
  assert.equal(typeof incident.elapsedMs,'number');
  assert.doesNotMatch(JSON.stringify(data),/private-customer-id|cliente@example\.invalid|private@example\.invalid/);

  const authWatch=observeStudio('/laboratorio/api/me','abc0123');
  const failed=await nativeStudio(new Request(origin+'/laboratorio/api/me',{
    method:'GET',headers:{cookie:'__Host-studio55='+'a'.repeat(64)}
  }),{DB:{prepare(){throw Error('auth store down /private/path');}}},undefined,undefined,authWatch);
  assert.equal(failed.status,503);
  const authReference=authWatch.complete(failed).headers.get('x-studio55-incident');
  assert.match(authReference,/^[a-f0-9-]{36}$/);
  const after=await (await readiness(binding,secret)).json();
  const authIncident=after.recent.find(item=>item.id===authReference);
  assert.deepEqual([authIncident.route,authIncident.status,authIncident.dependency],['studio-api',503,'auth']);
  assert.doesNotMatch(JSON.stringify(after),/auth store down|private\/path/);

  const unavailable=await readiness({prepare(){throw Error('private d1 path /secret');}},secret);
  assert.equal(unavailable.status,503);
  const outage=await unavailable.json();
  assert.deepEqual([outage.status,outage.auth,outage.tables],['unavailable','unavailable','unavailable']);
  assert.doesNotMatch(JSON.stringify(outage),/private d1|secret/);
});
