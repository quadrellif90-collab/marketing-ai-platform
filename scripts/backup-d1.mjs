import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { link, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

export const database='studio55';
export const defaultDatabaseId='f50bc827-47e3-4f37-a2de-09382c2f8835';
const label=Buffer.from('STUDIO55-D1-BACKUP-1\n');
const maxBytes=96*1024*1024;
const headerBytes=32+12+16;
const accountPattern=/^[0-9a-f]{32}$/;
const databasePattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const sleep=ms=>new Promise(done=>setTimeout(done,ms));

export function sealD1(snapshot,passphrase){
  if(typeof passphrase!=='string'||passphrase.length<20)throw Error('Supply a separate backup passphrase of at least 20 characters.');
  const plain=Buffer.from(JSON.stringify(snapshot));
  if(plain.length>maxBytes)throw Error('D1 export exceeds the size supported by this backup format.');
  const salt=randomBytes(32),nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',scryptSync(passphrase,salt,32,{N:131072,r:8,p:1,maxmem:160*1024*1024}),nonce);
  cipher.setAAD(label);
  const ciphertext=Buffer.concat([cipher.update(plain),cipher.final()]);
  return Buffer.concat([label,salt,nonce,cipher.getAuthTag(),ciphertext]);
}
export function openD1(bytes,passphrase){
  if(bytes.length<=label.length+headerBytes||bytes.length>maxBytes+label.length+headerBytes||
      !bytes.subarray(0,label.length).equals(label))throw Error('Invalid Studio55 D1 backup format.');
  if(typeof passphrase!=='string'||passphrase.length<20)throw Error('Supply a separate backup passphrase of at least 20 characters.');
  const body=bytes.subarray(label.length);
  const cipher=createDecipheriv('aes-256-gcm',scryptSync(passphrase,body.subarray(0,32),32,{N:131072,r:8,p:1,maxmem:160*1024*1024}),body.subarray(32,44));
  cipher.setAAD(label);
  cipher.setAuthTag(body.subarray(44,60));
  const snapshot=JSON.parse(Buffer.concat([cipher.update(body.subarray(headerBytes)),cipher.final()]));
  if(snapshot.version!==1||snapshot.database!==database||typeof snapshot.date!=='string'||
      typeof snapshot.sql!=='string'||!snapshot.counts||typeof snapshot.counts!=='object'||
      Object.entries(snapshot.counts).some(([table,count])=>!/^[A-Za-z0-9_]+$/.test(table)||!Number.isSafeInteger(count)||count<0)){
    throw Error('Invalid Studio55 D1 backup inventory.');
  }
  return snapshot;
}
export async function readD1Backup(file,passphrase){
  const info=await stat(file);
  if(!info.isFile()||info.size>maxBytes+label.length+headerBytes)throw Error('Invalid Studio55 D1 backup file.');
  return openD1(await readFile(file),passphrase);
}

export function verifyD1Snapshot(snapshot){
  if(!snapshot||snapshot.version!==1||snapshot.database!==database||typeof snapshot.sql!=='string')throw Error('Invalid Studio55 D1 backup inventory.');
  if(!snapshot.sql.length||Buffer.byteLength(snapshot.sql)>maxBytes)throw Error('Invalid Studio55 D1 backup SQL.');
  const db=new DatabaseSync(':memory:');
  try {
    db.exec(snapshot.sql);
    const check=db.prepare('PRAGMA integrity_check').all();
    const value=check.length===1?Object.values(check[0])[0]:'';
    if(value!=='ok')throw Error('The D1 restore failed the SQLite integrity check.');
    const restored={};
    for(const table of Object.keys(snapshot.counts??{})){
      if(!/^[A-Za-z0-9_]+$/.test(table))throw Error('Invalid table name in the D1 backup manifest.');
      const row=db.prepare('SELECT COUNT(*) AS n FROM "'+table+'"').get();
      restored[table]=Number(row.n);
      if(restored[table]!==snapshot.counts[table])throw Error('D1 restore count differs for '+table+'.');
    }
    return {integrity:'ok',counts:restored,tables:Object.keys(restored).length};
  } finally {
    db.close();
  }
}

async function cloudflare(token,path,{method='GET',body}={}){
  const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+path,{method,
    headers:{authorization:'Bearer '+token,'content-type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok||!payload.success){
    const detail=Array.isArray(payload.errors)&&payload.errors[0]?.message?' ('+String(payload.errors[0].message).slice(0,160)+')':'';
    throw Error('Cloudflare D1 request '+method+' returned '+response.status+detail+'.');
  }
  return payload.result;
}

async function queryD1(token,accountId,databaseId,sql){
  const result=await cloudflare(token,'/'+accountId+'/d1/database/'+databaseId+'/query',{method:'POST',body:{sql,params:[]}});
  const first=Array.isArray(result)?result[0]:result;
  if(!first?.success)throw Error('Cloudflare D1 query failed.');
  return first.results??[];
}

export async function collectD1Counts(token,accountId,databaseId){
  const names=(await queryD1(token,accountId,databaseId,
    "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != '_cf_KV' ORDER BY name"))
    .map(row=>row.name);
  const counts={};
  for(const table of names){
    if(typeof table!=='string'||!/^[A-Za-z0-9_]+$/.test(table))throw Error('Unexpected D1 table name.');
    const rows=await queryD1(token,accountId,databaseId,'SELECT COUNT(*) AS n FROM "'+table+'"');
    counts[table]=Number(rows[0]?.n);
    if(!Number.isSafeInteger(counts[table])||counts[table]<0)throw Error('Invalid D1 row count for '+table+'.');
  }
  for(const table of ['studio_rows','studio_teams','studio_memberships','studio_users']){
    if(!Object.hasOwn(counts,table))throw Error('The D1 backup is missing the table '+table+'.');
  }
  return counts;
}

export async function exportD1Sql(token,accountId,databaseId){
  const endpoint='/'+accountId+'/d1/database/'+databaseId+'/export';
  let result=await cloudflare(token,endpoint,{method:'POST',
    body:{output_format:'polling',dump_options:{compatibility:'d1'}}});
  for(let attempt=0;attempt<120&&result?.status!=='complete';attempt++){
    if(result?.status==='error')throw Error('Cloudflare D1 export failed: '+String(result.error??'unknown').slice(0,160));
    await sleep(1000);
    result=await cloudflare(token,endpoint,{method:'POST',
      body:{output_format:'polling',current_bookmark:result?.at_bookmark}});
  }
  if(result?.status!=='complete'||typeof result.result?.signed_url!=='string')
    throw Error('Cloudflare D1 export did not complete.');
  const download=await fetch(result.result.signed_url,{signal:AbortSignal.timeout(120000)});
  if(!download.ok)throw Error('Cloudflare D1 export download returned '+download.status+'.');
  const sql=await download.text();
  if(!sql.trim()||Buffer.byteLength(sql)>maxBytes)throw Error('Cloudflare D1 export is empty or too large.');
  return sql;
}

async function main(){
  const [action,file]=process.argv.slice(2);
  const secret=process.env.STUDIO55_D1_BACKUP_PASSPHRASE??process.env.STUDIO55_BACKUP_PASSPHRASE;
  if(!file||!['export','verify'].includes(action))
    throw Error('Usage: backup-d1.mjs export|verify /path/to/backup.studio55-d1-backup');
  if(action==='verify'){
    const snapshot=await readD1Backup(file,secret);
    const restored=verifyD1Snapshot(snapshot);
    console.log(JSON.stringify({version:snapshot.version,database:snapshot.database,date:snapshot.date,
      tables:restored.tables,rows:snapshot.counts,restored:restored.counts,integrity:restored.integrity}));
    return;
  }
  if(typeof secret!=='string'||secret.length<20)throw Error('Supply a separate backup passphrase of at least 20 characters.');
  const accountId=process.env.CLOUDFLARE_ACCOUNT_ID;
  const token=process.env.CLOUDFLARE_D1_TOKEN??process.env.CLOUDFLARE_API_TOKEN;
  const databaseId=process.env.STUDIO55_D1_DATABASE_ID??defaultDatabaseId;
  if(!accountId||!accountPattern.test(accountId)||!token||!databasePattern.test(databaseId))
    throw Error('Missing Cloudflare D1 backup configuration.');
  const repo=await realpath(execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim());
  const directory=await realpath(dirname(resolve(file)));
  const fromRepo=relative(repo,directory);
  if(!(fromRepo==='..'||fromRepo.startsWith('..'+sep)||isAbsolute(fromRepo)))
    throw Error('Keep encrypted backup files outside the Git checkout.');
  const sql=await exportD1Sql(token,accountId,databaseId);
  const counts=await collectD1Counts(token,accountId,databaseId);
  const snapshot={version:1,database,date:new Date().toISOString(),counts,sql};
  verifyD1Snapshot(snapshot);
  const archive=sealD1(snapshot,secret);
  const stage=await mkdtemp(join(directory,'.studio55-d1-backup-'));
  try {
    const staged=join(stage,'backup');
    await writeFile(staged,archive,{flag:'wx',mode:0o600});
    await link(staged,resolve(file));
  } finally {
    await rm(stage,{recursive:true,force:true});
  }
  console.log('Encrypted D1 backup written and verified by restoring it into an isolated SQLite database.');
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try {await main();}
  catch(error){console.error(error instanceof SyntaxError?'The decrypted backup inventory is invalid.':error.message);process.exitCode=1;}
}
