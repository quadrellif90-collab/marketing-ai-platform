import { isDeepStrictEqual } from 'node:util';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectSupabase, connectSupabase, readSupabaseBackup } from './backup-supabase.mjs';

const knownProduction=new Set(['yfevncleekmwuxxfvjja','aaqawcgyallmpecwavpw']);
const projectPattern=/^[a-z0-9][a-z0-9-]{0,62}$/;
const idPattern=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const emailAddress=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const connections='studio-ai-connections';
const workspaces='studio-workspaces';

function index(records,section,key='id'){
  const map=new Map();
  for(const record of records){
    const id=record?.[key];
    if(typeof id!=='string'||!idPattern.test(id)||map.has(id)){
      throw Error('Invalid or duplicate ID in '+section+'.');
    }
    map.set(id,record);
  }
  return map;
}
function objectPayload(row,section){
  if(typeof row.payload!=='string'||!row.payload)throw Error('Invalid record payload in '+section+'.');
  try {
    const value=JSON.parse(row.payload);
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error();
    return value;
  } catch {throw Error('Invalid record payload in '+section+'.');}
}
function rowKey(row){return row.kind+'\u0000'+row.id;}

export function sourceInventory(snapshot){
  if(!snapshot||snapshot.version!==1||!snapshot.data||!Array.isArray(snapshot.users)||
      !Array.isArray(snapshot.data.studio_rows)||!Array.isArray(snapshot.data.studio_teams)||
      !Array.isArray(snapshot.data.studio_memberships))throw Error('Invalid Studio55 Supabase backup inventory.');
  const users=new Map(),emails=new Set();
  for(const user of snapshot.users){
    if(!user||!idPattern.test(user.id??'')||typeof user.email!=='string'||!emailAddress.test(user.email.toLowerCase())||
        typeof user.name!=='string'||typeof user.confirmed!=='boolean'||users.has(user.id)||emails.has(user.email.toLowerCase())){
      throw Error('Backup contains an unsupported account or duplicate email.');
    }
    users.set(user.id,user);
    emails.add(user.email.toLowerCase());
  }
  const usersByEmail=new Map([...users.values()].map(user=>[user.email.toLowerCase(),user]));
  const teams=index(snapshot.data.studio_teams,'backup teams');
  for(const team of teams.values()){
    if(typeof team.name!=='string'||!team.name.trim())throw Error('Invalid backup team.');
  }
  const rows=new Map();
  for(const row of snapshot.data.studio_rows){
    if(!row||typeof row.kind!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(row.kind)||
        typeof row.id!=='string'||!idPattern.test(row.id)||typeof row.payload!=='string'||!row.payload||
        (row.studio!==null&&row.studio!==undefined&&!teams.has(row.studio))||rows.has(rowKey(row))){
      throw Error('Invalid or duplicate backup row.');
    }
    if(![workspaces,connections].includes(row.kind))objectPayload(row,'backup '+row.kind);
    rows.set(rowKey(row),row);
  }
  const workspaceRows=new Map([...rows.values()].filter(row=>row.kind===workspaces).map(row=>[row.id,row]));
  for(const row of rows.values()){
    if(row.kind===workspaces){
      const payload=objectPayload(row,'backup '+workspaces);
      if(!teams.has(row.id)&&!(row.id.startsWith('legacy-')&&teams.has(payload.teamId)&&workspaceRows.has(payload.teamId))){
        throw Error('Backup workspace or public alias refers to a missing team.');
      }
    } else if(row.kind!==connections){
      if(!teams.has(row.studio)||!workspaceRows.has(row.studio))throw Error('Backup record refers to a missing workspace.');
      if(row.kind==='studio-requests'){
        const payload=objectPayload(row,row.kind);
        const campaign=rows.get('studio-campaigns\u0000'+payload.campaignId);
        if(campaign&&campaign.studio!==row.studio)throw Error('Backup request refers to a campaign in a different workspace.');
      }
    }
  }
  const memberships=index(snapshot.data.studio_memberships,'backup memberships');
  for(const member of memberships.values()){
    if(!teams.has(member.team_id)||typeof member.email!=='string'||!emailAddress.test(member.email.toLowerCase())||
        !Array.isArray(member.roles)||!member.roles.length||new Set(member.roles).size!==member.roles.length||
        member.roles.some(role=>typeof role!=='string'||!role||role.length>80)||typeof member.confirm!=='boolean'){
      throw Error('Invalid backup membership.');
    }
    if(member.confirm&&!usersByEmail.has(member.email.toLowerCase()))
      throw Error('Backup membership refers to a missing account.');
  }
  return {
    users,usersByEmail,teams,rows,memberships,
    confirmedMemberships:new Set([...memberships.values()].filter(member=>member.confirm).map(member=>member.id)),
    skippedInvites:[...memberships.values()].filter(member=>!member.confirm).length,
    skippedAIConnections:[...rows.values()].filter(row=>row.kind===connections).length,
    restoredRows:[...rows.values()].filter(row=>row.kind!==connections)
  };
}

function assertIsolated(snapshot,project){
  if(typeof project!=='string'||!projectPattern.test(project)||project===snapshot.project||knownProduction.has(project)){
    throw Error('Choose an isolated Supabase project distinct from production and the source of the backup.');
  }
}

export async function planSupabaseRestore(snapshot,project,call,{requireAccounts=false}={}){
  assertIsolated(snapshot,project);
  const source=sourceInventory(snapshot);
  const target=await collectSupabase(call,project);
  const targetUsersByEmail=new Map(),targetUserEmailByID=new Map();
  for(const user of target.users){
    if(typeof user?.email!=='string'||typeof user?.id!=='string')throw Error('Invalid destination accounts.');
    const email=user.email.toLowerCase();
    if(targetUsersByEmail.has(email)||targetUserEmailByID.has(user.id))throw Error('Invalid destination accounts.');
    targetUsersByEmail.set(email,user);
    targetUserEmailByID.set(user.id,email);
  }
  for(const [email,user] of targetUsersByEmail){
    const desired=source.usersByEmail.get(email);
    if(!desired||desired.name!==user.name||desired.confirmed!==user.confirmed)
      throw Error('Destination contains unexpected or divergent accounts.');
  }
  const targetTeams=index(target.data.studio_teams,'destination teams');
  for(const [id,team] of targetTeams){
    if(!source.teams.has(id)||source.teams.get(id).name!==team.name)
      throw Error('Destination contains unexpected or divergent teams.');
  }
  const targetMemberships=index(target.data.studio_memberships,'destination memberships');
  for(const member of targetMemberships.values()){
    const desired=source.memberships.get(member.id);
    const userEmail=targetUserEmailByID.get(member.user_id);
    if(!desired||!source.confirmedMemberships.has(member.id)||desired.team_id!==member.team_id||
        desired.email.toLowerCase()!==String(member.email).toLowerCase()||
        !isDeepStrictEqual([...(desired.roles??[])].toSorted(),[...(member.roles??[])].toSorted())||
        member.confirm!==true||!userEmail||userEmail!==desired.email.toLowerCase()){
      throw Error('Destination contains unexpected or divergent memberships.');
    }
  }
  const targetRows=new Map();
  for(const row of target.data.studio_rows){
    if(!row||typeof row.kind!=='string'||typeof row.id!=='string')throw Error('Invalid destination records.');
    if(row.kind===connections)throw Error('Destination contains AI connections. Use an isolated destination.');
    const key=rowKey(row);
    if(targetRows.has(key))throw Error('Invalid destination records.');
    targetRows.set(key,row);
  }
  const desiredRows=new Map(source.restoredRows.map(row=>[rowKey(row),row]));
  for(const row of targetRows.values()){
    const desired=desiredRows.get(rowKey(row));
    if(!desired||row.payload!==desired.payload||(row.studio??null)!==(desired.studio??null))
      throw Error('Destination contains unexpected or divergent studio_rows records.');
  }
  const jobs=[],totals={};
  const put=(group,job)=>{
    jobs.push({group,...job});
    totals[group]=(totals[group]??0)+1;
  };
  for(const user of source.users.values()){
    if(targetUsersByEmail.has(user.email.toLowerCase()))continue;
    put('accounts',{method:'POST',path:'/auth/v1/admin/users',
      body:{email:user.email.toLowerCase(),email_confirm:user.confirmed,user_metadata:{name:user.name}}});
  }
  for(const team of source.teams.values()){
    if(targetTeams.has(team.id))continue;
    put('studio_teams',{method:'POST',path:'/rest/v1/studio_teams',prefer:'return=minimal',
      body:{id:team.id,name:team.name,...(typeof team.created_at==='string'?{created_at:team.created_at}:{})}});
  }
  for(const member of source.memberships.values()){
    if(!source.confirmedMemberships.has(member.id)||targetMemberships.has(member.id))continue;
    const email=member.email.toLowerCase(),targetUser=targetUsersByEmail.get(email);
    if(!targetUser&&requireAccounts)throw Error('Missing Supabase account for '+member.email+'.');
    put('studio_memberships',{method:'POST',path:'/rest/v1/studio_memberships',prefer:'return=minimal',
      body:{id:member.id,team_id:member.team_id,user_id:targetUser?.id??null,email,
        ...(typeof member.name==='string'?{name:member.name}:{}),roles:member.roles,confirm:true,
        ...(typeof member.created_at==='string'?{created_at:member.created_at}:{})}});
  }
  for(const row of source.restoredRows){
    if(targetRows.has(rowKey(row)))continue;
    put('studio_rows',{method:'POST',path:'/rest/v1/studio_rows',prefer:'return=minimal',
      body:{kind:row.kind,id:row.id,studio:row.studio??null,payload:row.payload,
        ...(typeof row.created_at==='string'?{created_at:row.created_at}:{}),
        ...(typeof row.updated_at==='string'?{updated_at:row.updated_at}:{})}});
  }
  return {jobs,totals,skippedInvites:source.skippedInvites,skippedAIConnections:source.skippedAIConnections};
}

export async function restoreSupabase(snapshot,project,call,{write=false}={}){
  if(!write){
    const plan=await planSupabaseRestore(snapshot,project,call);
    return {project,mode:'plan',operations:plan.totals,skippedInvites:plan.skippedInvites,
      skippedAIConnections:plan.skippedAIConnections};
  }
  const totals={};
  const execute=async job=>{
    totals[job.group]=(totals[job.group]??0)+1;
    await call(job.path,{method:job.method,body:job.body,prefer:job.prefer});
  };
  let plan=await planSupabaseRestore(snapshot,project,call);
  const accounts=plan.jobs.filter(job=>job.group==='accounts');
  for(const job of accounts)await execute(job);
  plan=await planSupabaseRestore(snapshot,project,call,{requireAccounts:true});
  for(const job of plan.jobs)await execute(job);
  const readback=await planSupabaseRestore(snapshot,project,call,{requireAccounts:true});
  if(readback.jobs.length)
    throw Error('Supabase read-back differs from the planned restore. Leave the project isolated and run plan again.');
  return {project,mode:'restored',operations:totals,skippedInvites:plan.skippedInvites,
    skippedAIConnections:plan.skippedAIConnections};
}

async function main(){
  const [mode,file,confirmation]=process.argv.slice(2);
  const {SUPABASE_RESTORE_URL,SUPABASE_RESTORE_PROJECT_ID,SUPABASE_RESTORE_KEY,STUDIO55_BACKUP_PASSPHRASE}=process.env;
  if(!file||!['plan','restore'].includes(mode))
    throw Error('Usage: restore-supabase.mjs plan|restore /path/to/backup.studio55-supabase-backup [target-project-id]');
  if(!SUPABASE_RESTORE_URL||!SUPABASE_RESTORE_PROJECT_ID||!SUPABASE_RESTORE_KEY)
    throw Error('Missing isolated Supabase restore configuration.');
  if(mode==='restore'&&confirmation!==SUPABASE_RESTORE_PROJECT_ID)
    throw Error('Pass the isolated target project ID as the final argument to execute restore.');
  const snapshot=await readSupabaseBackup(file,STUDIO55_BACKUP_PASSPHRASE);
  const call=connectSupabase(SUPABASE_RESTORE_URL,SUPABASE_RESTORE_KEY);
  console.log(JSON.stringify(await restoreSupabase(snapshot,SUPABASE_RESTORE_PROJECT_ID,call,{write:mode==='restore'})));
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try {await main();}
  catch(error){console.error(error instanceof SyntaxError?'The decrypted backup inventory is invalid.':error.message);process.exitCode=1;}
}
