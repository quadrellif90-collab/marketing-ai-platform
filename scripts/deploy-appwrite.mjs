import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { constants } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { packageAppwrite } from './package-appwrite.mjs';
import { checkStudioReadiness } from './check-studio55.mjs';

const archiveOnly=process.argv[2]==='--archive';
if(archiveOnly && !process.argv[3])throw Error('Provide an output path for the .tar.gz archive.');
const {
  APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_FUNCTION_ID='studio55', APPWRITE_DEPLOY_KEY,
  APPWRITE_STUDIO_ORIGIN, APPWRITE_SMOKE_PATH, STUDIO55_MONITOR_TOKEN
}=process.env;
if (!archiveOnly && ![APPWRITE_ENDPOINT,APPWRITE_PROJECT_ID,APPWRITE_DEPLOY_KEY,APPWRITE_STUDIO_ORIGIN].every(Boolean)) {
  throw Error('Missing Appwrite deploy configuration');
}

const work=await mkdtemp(join(tmpdir(),'studio55-appwrite-'));
try {
  const archive=join(work,'studio55.tar.gz');
  const revision=await packageAppwrite(archive);
  for(const args of [['run','check'],['test'],['audit','--audit-level=high']]){
    execFileSync('npm',args,{stdio:'inherit'});
  }
  if(archiveOnly){
    await copyFile(archive,process.argv[3],constants.COPYFILE_EXCL);
    console.log('Packaged Studio55 revision '+revision);
  } else await deploy(archive,revision);
} finally {
  await rm(work,{recursive:true,force:true});
}

async function deploy(archive,revision){
  const target=APPWRITE_ENDPOINT.replace(/\/$/,'')+'/functions/'+encodeURIComponent(APPWRITE_FUNCTION_ID);
  const origin=new URL(APPWRITE_STUDIO_ORIGIN).origin;
  const smokePath=APPWRITE_SMOKE_PATH??(origin==='https://studio55.fra.appwrite.run'?'/laboratorio/p/spiaggia-55-bellaria':'/laboratorio/');
  if(new URL(smokePath,origin).origin!==origin)throw Error('Appwrite smoke path must be on the Studio55 origin.');
  const headers={'X-Appwrite-Project':APPWRITE_PROJECT_ID,'X-Appwrite-Key':APPWRITE_DEPLOY_KEY,'X-Appwrite-Response-Format':'1.8.0'};
  async function api(path,method='GET',data){
    const form=data instanceof FormData;
    const response=await fetch(target+path,{method,headers:form?headers:{...headers,'content-type':'application/json'},
      body:form||data===undefined?data:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(25000)});
    if(!response.ok){
      const problem=await response.json().catch(()=>({}));
      throw Error('Appwrite '+method+' '+path+' returned '+response.status+(problem.type?' ('+problem.type+')':''));
    }
    return response.json();
  }
  const {deploymentId:previous}=await api('');
  const form=new FormData();
  form.set('entrypoint','appwrite.mjs');
  form.set('activate','false');
  form.set('code',new Blob([await readFile(archive)],{type:'application/gzip'}),'studio55.tar.gz');
  const {$id:id}=await api('/deployments','POST',form);
  console.log('Uploaded Appwrite deployment '+id+' for '+revision);
  const deadline=Date.now()+240_000;
  while(true){
    const {status}=await api('/deployments/'+encodeURIComponent(id));
    if(status==='ready')break;
    if(!['waiting','processing','building'].includes(status)||Date.now()>=deadline)throw Error('Appwrite build did not complete: '+status);
    await wait(3000);
  }
  if((await api('')).deploymentId!==previous)throw Error('The active deployment changed while building.');
  try {
    await api('/deployment','PATCH',{deploymentId:id});
    const fetchStudio=path=>fetch(new URL(path,origin),{redirect:'error',signal:AbortSignal.timeout(8000)});
    let healthy=false;
    for(let i=0;i<15&&!healthy;i++){
      healthy=await fetchStudio('/health').then(async response=>response.ok&&(await response.json()).revision===revision).catch(()=>false);
      if(!healthy)await wait(2000);
    }
    if(!healthy)throw Error('The active HTTPS route did not report the expected revision.');
    const responses=await Promise.all([fetchStudio('/laboratorio/'),fetchStudio('/laboratorio/api/me'),fetchStudio(smokePath)]);
    if(!responses[0].ok||responses[1].status!==401||!responses[2].ok)throw Error('Studio55 HTTPS smoke checks failed.');
    if(STUDIO55_MONITOR_TOKEN)await checkStudioReadiness(origin,STUDIO55_MONITOR_TOKEN,revision);
  } catch(error) {
    try {
      if(previous&&(await api('')).deploymentId===id){
        await api('/deployment','PATCH',{deploymentId:previous});
        console.error('Restored the previous deployment '+previous);
      }
    } catch(rollbackError){
      throw new AggregateError([error,rollbackError],'Studio55 verification failed and rollback could not be confirmed.');
    }
    throw error;
  }
  console.log('Activated and verified Appwrite deployment '+id+' for '+revision);
}
