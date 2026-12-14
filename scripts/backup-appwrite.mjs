import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { link, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const database='studio55-mirror';
export const tables=['studio-workspaces','studio-campaigns','studio-requests','studio-ai-tasks','studio-ai-connections'];
const label=Buffer.from('STUDIO55-APPWRITE-BACKUP-1\n');
const maxBytes=96*1024*1024;
const headerBytes=32+12+16;
const field=(row,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(row,key)).map(key=>[key,row[key]]));
export const tablePath=table=>'/tablesdb/'+database+'/tables/'+table;
const rowPath=table=>tablePath(table)+'/rows';
const normalized=values=>values.toSorted((a,b)=>a.$id.localeCompare(b.$id));

async function list(call,path,key){
  const items=[],seen=new Set();
  let after;
  for(;;){
    const queries=[{method:'limit',values:[50]}];
    if(after)queries.push({method:'cursorAfter',values:[after]});
    const query=new URLSearchParams(queries.map(value=>['queries[]',JSON.stringify(value)]));
    const page=(await call(path+'?'+query))[key];
    if(!Array.isArray(page)||page.length>50)throw Error('Invalid Appwrite page for '+key);
    for(const row of page){
      if(typeof row.$id!=='string'||seen.has(row.$id))throw Error('Appwrite changed during pagination for '+key);
      seen.add(row.$id);
      items.push(row);
    }
    if(page.length<50)return normalized(items);
    after=page.at(-1).$id;
  }
}

export async function collectAppwrite(call,project){
  const data={};
  for(const name of tables){
    data[name]=(await list(call,rowPath(name),'rows'))
      .map(row=>field(row,['$id','$createdAt','$updatedAt','$permissions','studio','payload']));
  }
  const users=(await list(call,'/users','users')).map(user=>field(user,['$id','email','name','emailVerification','status']));
  const teams=[];
  for(const team of await list(call,'/teams','teams')){
    const memberships=(await list(call,'/teams/'+encodeURIComponent(team.$id)+'/memberships','memberships'))
      .map(member=>field(member,['$id','userId','userEmail','roles','confirm','joined']));
    teams.push({...field(team,['$id','name']),memberships});
  }
  return {version:1,project,database,data,users,teams};
}

function key(passphrase,salt){
  if(typeof passphrase!=='string'||passphrase.length<20)throw Error('Supply a separate backup passphrase of at least 20 characters.');
  return scryptSync(passphrase,salt,32,{N:131072,r:8,p:1,maxmem:160*1024*1024});
}
export function sealAppwrite(snapshot,passphrase){
  const plain=Buffer.from(JSON.stringify(snapshot));
  if(plain.length>maxBytes)throw Error('Appwrite export exceeds the size supported by this backup format.');
  const salt=randomBytes(32),nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key(passphrase,salt),nonce);
  cipher.setAAD(label);
  const ciphertext=Buffer.concat([cipher.update(plain),cipher.final()]);
  return Buffer.concat([label,salt,nonce,cipher.getAuthTag(),ciphertext]);
}
export function openAppwrite(bytes,passphrase){
  if(bytes.length<=label.length+headerBytes||bytes.length>maxBytes+label.length+headerBytes||
      !bytes.subarray(0,label.length).equals(label))throw Error('Invalid Studio55 Appwrite backup format.');
  const body=bytes.subarray(label.length);
  const cipher=createDecipheriv('aes-256-gcm',key(passphrase,body.subarray(0,32)),body.subarray(32,44));
  cipher.setAAD(label);
  cipher.setAuthTag(body.subarray(44,60));
  const snapshot=JSON.parse(Buffer.concat([cipher.update(body.subarray(headerBytes)),cipher.final()]));
  if(snapshot.version!==1||snapshot.database!==database||!snapshot.project||
      !tables.every(name=>Array.isArray(snapshot.data?.[name]))||!Array.isArray(snapshot.users)||!Array.isArray(snapshot.teams)){
    throw Error('Invalid Studio55 Appwrite backup inventory.');
  }
  return snapshot;
}

export async function readAppwriteBackup(file,passphrase){
  const info=await stat(file);
  if(!info.isFile()||info.size>maxBytes+label.length+headerBytes)throw Error('Invalid Studio55 backup file.');
  return openAppwrite(await readFile(file),passphrase);
}

async function main(){
  const [action,file]=process.argv.slice(2);
  const secret=process.env.STUDIO55_BACKUP_PASSPHRASE;
  if(!file||!['export','verify'].includes(action))throw Error('Usage: backup-appwrite.mjs export|verify /path/to/backup.studio55-backup');
  if(action==='verify'){
    const snapshot=await readAppwriteBackup(file,secret);
    console.log(JSON.stringify({version:snapshot.version,date:snapshot.date,project:snapshot.project,
      rows:Object.fromEntries(tables.map(name=>[name,snapshot.data[name].length])),users:snapshot.users.length,teams:snapshot.teams.length}));
    return;
  }
  if(typeof secret!=='string'||secret.length<20)throw Error('Supply a separate backup passphrase of at least 20 characters.');
  const {APPWRITE_ENDPOINT,APPWRITE_PROJECT_ID,APPWRITE_BACKUP_KEY}=process.env;
  if(!APPWRITE_ENDPOINT||!APPWRITE_PROJECT_ID||!APPWRITE_BACKUP_KEY)throw Error('Missing read-only Appwrite backup configuration.');
  const target=new URL(APPWRITE_ENDPOINT);
  if(target.protocol!=='https:'||target.username||target.password||target.search||target.hash)throw Error('Expected an HTTPS Appwrite API endpoint.');
  const repo=await realpath(execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim());
  const directory=await realpath(dirname(resolve(file)));
  const fromRepo=relative(repo,directory);
  if(!(fromRepo==='..'||fromRepo.startsWith('..'+sep)||isAbsolute(fromRepo)))throw Error('Keep encrypted backup files outside the Git checkout.');
  const headers={'X-Appwrite-Project':APPWRITE_PROJECT_ID,'X-Appwrite-Key':APPWRITE_BACKUP_KEY,'X-Appwrite-Response-Format':'1.8.0'};
  const call=async path=>{
    const response=await fetch(target.href.replace(/\/$/,'')+path,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Appwrite backup read returned '+response.status);
    return response.json();
  };
  const snapshot=await collectAppwrite(call,APPWRITE_PROJECT_ID);
  if(JSON.stringify(snapshot)!==JSON.stringify(await collectAppwrite(call,APPWRITE_PROJECT_ID))){
    throw Error('Appwrite data changed during export. Retry in a quiet period.');
  }
  const archive=sealAppwrite({...snapshot,date:new Date().toISOString()},secret);
  const stage=await mkdtemp(join(directory,'.studio55-backup-'));
  try {
    const staged=join(stage,'backup');
    await writeFile(staged,archive,{flag:'wx',mode:0o600});
    await link(staged,resolve(file));
  } finally {
    await rm(stage,{recursive:true,force:true});
  }
  console.log('Encrypted Appwrite backup written. Verify it and copy it to a separate protected location.');
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try {await main();}
  catch(error){console.error(error instanceof SyntaxError?'The decrypted backup inventory is invalid.':error.message);process.exitCode=1;}
}
