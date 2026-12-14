import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { collectAppwrite, database, readAppwriteBackup, tablePath, tables } from './backup-appwrite.mjs';

const production='studio55';
const connections='studio-ai-connections';
const workspaces='studio-workspaces';
const restoreTables=tables.filter(table=>table!==connections);
const idPattern=/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
const studioColumn=table=>table!==workspaces&&table!==connections;
const payloadType=table=>table===connections?'text':table==='studio-ai-tasks'?'mediumtext':'longtext';
const memberPath=id=>'/teams/'+id+'/memberships';
const emailAddress=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function index(records,section){
  const map=new Map();
  for(const record of records){
    if(typeof record?.$id!=='string'||!idPattern.test(record.$id)||map.has(record.$id)){
      throw Error('Invalid or duplicate ID in '+section+'.');
    }
    map.set(record.$id,record);
  }
  return map;
}
function privateRows(rows,section){
  if(rows.some(row=>!Array.isArray(row.$permissions)||row.$permissions.length)){
    throw Error('Unexpected row permissions in '+section+'.');
  }
  return index(rows,section);
}
function objectPayload(row,table){
  if(typeof row.payload!=='string')throw Error('Invalid record payload in '+table+'.');
  const value=JSON.parse(row.payload);
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid record payload in '+table+'.');
  return value;
}
function sourceInventory(snapshot){
  const users=index(snapshot.users,'backup users');
  const teams=index(snapshot.teams,'backup teams');
  const emails=new Set();
  for(const user of users.values()){
    const email=typeof user.email==='string'?user.email.toLowerCase():'';
    if(!emailAddress.test(email)||emails.has(email)||typeof user.name!=='string'||typeof user.status!=='boolean'){
      throw Error('Backup contains an unsupported account or duplicate email. Resolve account recovery before restoring.');
    }
    emails.add(email);
  }
  for(const team of teams.values()){
    if(typeof team.name!=='string'||!Array.isArray(team.memberships))throw Error('Invalid backup team.');
    const assigned=new Set();
    for(const member of index(team.memberships,'backup memberships').values()){
      if(member.confirm===false)continue;
      if(member.confirm!==true||!users.has(member.userId)||assigned.has(member.userId)||!Array.isArray(member.roles)||
         !member.roles.length||new Set(member.roles).size!==member.roles.length||
         member.roles.some(role=>typeof role!=='string'||!role||role.length>36))throw Error('Invalid confirmed backup membership.');
      assigned.add(member.userId);
    }
  }
  const rows=Object.fromEntries(restoreTables.map(table=>[table,privateRows(snapshot.data[table],table)]));
  for(const row of rows[workspaces].values()){
    const payload=objectPayload(row,workspaces);
    if(!teams.has(row.$id)&&!(row.$id.startsWith('legacy-')&&teams.has(payload.teamId)&&rows[workspaces].has(payload.teamId))){
      throw Error('Backup workspace or public alias refers to a missing team.');
    }
  }
  for(const table of restoreTables.filter(studioColumn)){
    for(const row of rows[table].values()){
      const payload=objectPayload(row,table);
      if(!teams.has(row.studio)||!rows[workspaces].has(row.studio))throw Error('Backup record refers to a missing workspace.');
      if(table==='studio-requests'){
        const campaign=rows['studio-campaigns'].get(payload.campaignId);
        if(campaign&&campaign.studio!==row.studio)throw Error('Backup request refers to a campaign in a different workspace.');
      }
    }
  }
  return {users,teams,rows};
}

function assertPrivateSchema(meta,table){
  const payload=meta.columns?.find(column=>column.key==='payload');
  const studio=meta.columns?.find(column=>column.key==='studio');
  const indexed=meta.indexes?.some(item=>item.type==='key'&&isDeepStrictEqual(item.columns,['studio']));
  if(meta.$id!==table||meta.databaseId!==database||meta.enabled!==true||!Array.isArray(meta.$permissions)||meta.$permissions.length||
     meta.rowSecurity!==(table==='studio-ai-tasks')||payload?.type!==payloadType(table)||payload?.required!==true||
     (studioColumn(table)&&!(studio?.type==='string'&&studio.size>=36&&studio.required&&indexed))){
    throw Error('Destination table schema or permissions are incompatible: '+table+'.');
  }
}
function assertSubset(current,desired,match,section){
  for(const [id,value] of current){
    if(!desired.has(id)||!match(value,desired.get(id)))throw Error('Destination contains unexpected or divergent '+section+'.');
  }
}
const sameRoles=(a,b)=>Array.isArray(a)&&isDeepStrictEqual(a.toSorted(),b.toSorted());

export async function planAppwriteRestore(snapshot,project,call){
  if(typeof project!=='string'||!idPattern.test(project)||project===snapshot.project||project===production){
    throw Error('Choose an isolated Appwrite project distinct from production and the source of the backup.');
  }
  const desired=sourceInventory(snapshot);
  for(const table of tables)assertPrivateSchema(await call(tablePath(table)),table);
  const target=await collectAppwrite(call,project);
  const jobs=[];
  const put=(group,method,path,body)=>jobs.push({group,method,path,body});

  const currentUsers=index(target.users,'destination users');
  assertSubset(currentUsers,desired.users,(a,b)=>a.email===b.email&&a.name===b.name&&a.emailVerification===false,'accounts');
  for(const user of desired.users.values()){
    if(!currentUsers.has(user.$id))put('accounts','POST','/users',{userId:user.$id,email:user.email,name:user.name});
    if(currentUsers.get(user.$id)?.status!==false)put('accountBlocks','PATCH','/users/'+user.$id+'/status',{status:false});
  }

  const currentTeams=index(target.teams,'destination teams');
  assertSubset(currentTeams,desired.teams,(a,b)=>a.name===b.name,'teams');
  for(const team of desired.teams.values()){
    const existing=currentTeams.get(team.$id);
    if(!existing)put('teams','POST','/teams',{teamId:team.$id,name:team.name});
    const members=index(team.memberships.filter(item=>item.confirm),'confirmed backup memberships');
    const current=index(existing?.memberships??[],'destination memberships');
    assertSubset(current,members,(a,b)=>a.confirm===true&&a.userId===b.userId&&sameRoles(a.roles,b.roles),'memberships');
    for(const member of members.values()){
      if(!current.has(member.$id))put('memberships','POST',memberPath(team.$id),{membershipId:member.$id,userId:member.userId,roles:member.roles});
    }
  }

  if(target.data[connections].length)throw Error('Destination contains AI connections. Use an isolated destination.');
  for(const table of restoreTables){
    const current=privateRows(target.data[table],table);
    const records=desired.rows[table];
    assertSubset(current,records,(a,b)=>a.payload===b.payload&&a.studio===b.studio,table+' records');
    for(const row of [...records.values()].sort((a,b)=>String(a.$createdAt??'').localeCompare(String(b.$createdAt??'')))){
      if(current.has(row.$id))continue;
      const data=studioColumn(table)?{studio:row.studio,payload:row.payload}:{payload:row.payload};
      put(table,'POST',tablePath(table)+'/rows',{rowId:row.$id,data,permissions:[]});
    }
  }
  return {jobs,skippedInvites:snapshot.teams.flatMap(team=>team.memberships).filter(member=>!member.confirm).length,
    skippedAIConnections:snapshot.data[connections].length};
}

export async function restoreAppwrite(snapshot,project,call,{write=false}={}){
  const {jobs,skippedInvites,skippedAIConnections}=await planAppwriteRestore(snapshot,project,call);
  const totals={};
  for(const job of jobs){
    totals[job.group]=(totals[job.group]??0)+1;
    if(write)await call(job.path,job.method,job.body);
  }
  if(write&&(await planAppwriteRestore(snapshot,project,call)).jobs.length){
    throw Error('Appwrite read-back differs from the planned restore. Leave the project isolated and run plan again.');
  }
  return {project,mode:write?'restored':'plan',operations:totals,skippedInvites,skippedAIConnections};
}

function connect(endpoint,project,apiKey){
  const url=new URL(endpoint);
  const loopback=['127.0.0.1','[::1]','localhost'].includes(url.hostname);
  if((url.protocol!=='https:'&&!(loopback&&url.protocol==='http:'))||url.username||url.password||url.search||url.hash||
      url.pathname.replace(/\/$/,'')!=='/v1')throw Error('Use an Appwrite /v1 endpoint over HTTPS or loopback HTTP.');
  const headers={'X-Appwrite-Project':project,'X-Appwrite-Key':apiKey,'X-Appwrite-Response-Format':'1.8.0','Content-Type':'application/json'};
  return async(path,method='GET',body)=>{
    const response=await fetch(url.href.replace(/\/$/,'')+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),
      redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Appwrite restore '+method+' returned '+response.status+'. Run plan before retrying.');
    return response.status===204?null:response.json();
  };
}

async function main(){
  const [mode,file,confirmation]=process.argv.slice(2);
  const {APPWRITE_RESTORE_ENDPOINT,APPWRITE_RESTORE_PROJECT_ID,APPWRITE_RESTORE_KEY,STUDIO55_BACKUP_PASSPHRASE}=process.env;
  if(!file||!['plan','restore'].includes(mode))throw Error('Usage: restore-appwrite.mjs plan|restore /path/to/backup.studio55-backup [target-project-id]');
  if(!APPWRITE_RESTORE_ENDPOINT||!APPWRITE_RESTORE_PROJECT_ID||!APPWRITE_RESTORE_KEY)throw Error('Missing isolated Appwrite restore configuration.');
  if(mode==='restore'&&confirmation!==APPWRITE_RESTORE_PROJECT_ID)throw Error('Pass the isolated target project ID as the final argument to execute restore.');
  const snapshot=await readAppwriteBackup(file,STUDIO55_BACKUP_PASSPHRASE);
  const call=connect(APPWRITE_RESTORE_ENDPOINT,APPWRITE_RESTORE_PROJECT_ID,APPWRITE_RESTORE_KEY);
  console.log(JSON.stringify(await restoreAppwrite(snapshot,APPWRITE_RESTORE_PROJECT_ID,call,{write:mode==='restore'})));
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try {await main();}
  catch(error){console.error(error instanceof SyntaxError?'The decrypted backup inventory is invalid.':error.message);process.exitCode=1;}
}
