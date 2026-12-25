import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { link, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const dataTables=['studio_rows','studio_teams','studio_memberships'];
const label=Buffer.from('STUDIO55-SUPABASE-BACKUP-1\n');
const maxBytes=96*1024*1024;
const headerBytes=32+12+16;
const field=(row,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(row,key)).map(key=>[key,row[key]]));
const projectID=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,62}$/.test(value);
const sortRows=(rows,compare)=>rows.toSorted(compare);

function projectURL(value){
  const url=new URL(value);
  const loopback=['127.0.0.1','[::1]','localhost'].includes(url.hostname);
  if((url.protocol!=='https:'&&!(loopback&&url.protocol==='http:'))||url.username||url.password||url.search||url.hash)
    throw Error('Use a Supabase project URL over HTTPS or loopback HTTP.');
  return url.href.replace(/\/$/,'');
}

export function connectSupabase(url,key){
  const base=projectURL(url);
  if(typeof key!=='string'||key.length<10)throw Error('Missing Supabase service key.');
  return async (path,{method='GET',body,prefer}={})=>{
    const headers={apikey:key,authorization:'Bearer '+key};
    if(body!==undefined)headers['content-type']='application/json';
    if(prefer)headers.prefer=prefer;
    const response=await fetch(base+path,{method,headers,
      body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('Supabase request '+method+' returned '+response.status+'.');
    const text=await response.text();
    return text?JSON.parse(text):null;
  };
}

async function pages(call,table,order){
  const items=[];
  for(let offset=0;;offset+=500){
    const page=await call('/rest/v1/'+table+'?select=*&order='+order+'&limit=500&offset='+offset);
    if(!Array.isArray(page)||page.length>500)throw Error('Invalid Supabase page for '+table);
    items.push(...page);
    if(page.length<500)return items;
  }
}

export async function collectSupabase(call,project){
  if(!projectID(project))throw Error('Invalid Supabase project identifier.');
  const rows=await pages(call,'studio_rows','kind.asc,id.asc');
  const teams=await pages(call,'studio_teams','id.asc');
  const memberships=await pages(call,'studio_memberships','id.asc');
  const users=[];
  for(let page=1;;page++){
    const data=await call('/auth/v1/admin/users?page='+page+'&per_page=1000');
    const batch=data?.users??[];
    if(!Array.isArray(batch)||batch.length>1000)throw Error('Invalid Supabase Auth page');
    users.push(...batch);
    if(batch.length<1000)break;
  }
  return {
    version:1,
    project,
    data:{
      studio_rows:sortRows(rows.map(row=>({...field(row,['kind','id','studio','payload','created_at','updated_at']),studio:row.studio??null})),
        (a,b)=>String(a.kind).localeCompare(String(b.kind))||String(a.id).localeCompare(String(b.id))),
      studio_teams:sortRows(teams.map(row=>field(row,['id','name','created_at'])),(a,b)=>String(a.id).localeCompare(String(b.id))),
      studio_memberships:sortRows(memberships.map(row=>field(row,['id','team_id','user_id','email','name','roles','confirm','created_at'])),
        (a,b)=>String(a.id).localeCompare(String(b.id)))
    },
    users:sortRows(users.map(user=>({id:user.id,email:user.email,name:user.user_metadata?.name??user.name??'',
      confirmed:Boolean(user.email_confirmed_at??user.confirmed_at)})),
      (a,b)=>String(a.email).toLowerCase().localeCompare(String(b.email).toLowerCase()))
  };
}

function key(passphrase,salt){
  if(typeof passphrase!=='string'||passphrase.length<20)throw Error('Supply a separate backup passphrase of at least 20 characters.');
  return scryptSync(passphrase,salt,32,{N:131072,r:8,p:1,maxmem:160*1024*1024});
}
export function sealSupabase(snapshot,passphrase){
  const plain=Buffer.from(JSON.stringify(snapshot));
  if(plain.length>maxBytes)throw Error('Supabase export exceeds the size supported by this backup format.');
  const salt=randomBytes(32),nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key(passphrase,salt),nonce);
  cipher.setAAD(label);
  const ciphertext=Buffer.concat([cipher.update(plain),cipher.final()]);
  return Buffer.concat([label,salt,nonce,cipher.getAuthTag(),ciphertext]);
}
export function openSupabase(bytes,passphrase){
  if(bytes.length<=label.length+headerBytes||bytes.length>maxBytes+label.length+headerBytes||
      !bytes.subarray(0,label.length).equals(label))throw Error('Invalid Studio55 Supabase backup format.');
  const body=bytes.subarray(label.length);
  const cipher=createDecipheriv('aes-256-gcm',key(passphrase,body.subarray(0,32)),body.subarray(32,44));
  cipher.setAAD(label);
  cipher.setAuthTag(body.subarray(44,60));
  const snapshot=JSON.parse(Buffer.concat([cipher.update(body.subarray(headerBytes)),cipher.final()]));
  if(snapshot.version!==1||!projectID(snapshot.project)||typeof snapshot.date!=='string'||
      !dataTables.every(name=>Array.isArray(snapshot.data?.[name]))||!Array.isArray(snapshot.users)){
    throw Error('Invalid Studio55 Supabase backup inventory.');
  }
  return snapshot;
}
export async function readSupabaseBackup(file,passphrase){
  const info=await stat(file);
  if(!info.isFile()||info.size>maxBytes+label.length+headerBytes)throw Error('Invalid Studio55 Supabase backup file.');
  return openSupabase(await readFile(file),passphrase);
}

async function main(){
  const [action,file]=process.argv.slice(2);
  const secret=process.env.STUDIO55_BACKUP_PASSPHRASE;
  if(!file||!['export','verify'].includes(action))
    throw Error('Usage: backup-supabase.mjs export|verify /path/to/backup.studio55-supabase-backup');
  if(action==='verify'){
    const snapshot=await readSupabaseBackup(file,secret);
    console.log(JSON.stringify({version:snapshot.version,date:snapshot.date,project:snapshot.project,
      rows:Object.fromEntries(dataTables.map(name=>[name,snapshot.data[name].length])),users:snapshot.users.length}));
    return;
  }
  if(typeof secret!=='string'||secret.length<20)throw Error('Supply a separate backup passphrase of at least 20 characters.');
  const {SUPABASE_BACKUP_URL,SUPABASE_BACKUP_PROJECT_ID,SUPABASE_BACKUP_KEY}=process.env;
  if(!SUPABASE_BACKUP_URL||!SUPABASE_BACKUP_PROJECT_ID||!SUPABASE_BACKUP_KEY)
    throw Error('Missing Supabase backup configuration.');
  if(!projectID(SUPABASE_BACKUP_PROJECT_ID))throw Error('Invalid Supabase backup project identifier.');
  const repo=await realpath(execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim());
  const directory=await realpath(dirname(resolve(file)));
  const fromRepo=relative(repo,directory);
  if(!(fromRepo==='..'||fromRepo.startsWith('..'+sep)||isAbsolute(fromRepo)))
    throw Error('Keep encrypted backup files outside the Git checkout.');
  const call=connectSupabase(SUPABASE_BACKUP_URL,SUPABASE_BACKUP_KEY);
  const snapshot=await collectSupabase(call,SUPABASE_BACKUP_PROJECT_ID);
  if(JSON.stringify(snapshot)!==JSON.stringify(await collectSupabase(call,SUPABASE_BACKUP_PROJECT_ID)))
    throw Error('Supabase data changed during export. Retry in a quiet period.');
  const archive=sealSupabase({...snapshot,date:new Date().toISOString()},secret);
  const stage=await mkdtemp(join(directory,'.studio55-supabase-backup-'));
  try {
    const staged=join(stage,'backup');
    await writeFile(staged,archive,{flag:'wx',mode:0o600});
    await link(staged,resolve(file));
  } finally {
    await rm(stage,{recursive:true,force:true});
  }
  console.log('Encrypted Supabase backup written. Verify it and copy it to a separate protected location.');
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try {await main();}
  catch(error){console.error(error instanceof SyntaxError?'The decrypted backup inventory is invalid.':error.message);process.exitCode=1;}
}
