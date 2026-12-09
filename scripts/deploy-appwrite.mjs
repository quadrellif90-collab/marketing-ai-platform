import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const {
  APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_FUNCTION_ID='studio55', APPWRITE_DEPLOY_KEY,
  APPWRITE_STUDIO_ORIGIN, STUDIO_PRIMARY_ORIGIN, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY
}=process.env;
if (![APPWRITE_ENDPOINT,APPWRITE_PROJECT_ID,APPWRITE_DEPLOY_KEY,APPWRITE_STUDIO_ORIGIN,STUDIO_PRIMARY_ORIGIN,
  SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY].every(Boolean) ||
    !SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) throw Error('Missing Appwrite deploy configuration');

const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const target=APPWRITE_ENDPOINT.replace(/\/$/,'')+'/functions/'+encodeURIComponent(APPWRITE_FUNCTION_ID);
const headers={'X-Appwrite-Project':APPWRITE_PROJECT_ID,'X-Appwrite-Key':APPWRITE_DEPLOY_KEY,'X-Appwrite-Response-Format':'1.8.0'};

async function api(path,method='GET',data) {
  const form=data instanceof FormData;
  const response=await fetch(target+path,{method,headers:form ? headers : {...headers,'content-type':'application/json'},
    body:form || data===undefined ? data : JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(25000)});
  if (!response.ok) {
    const problem=await response.json().catch(()=>({}));
    throw Error('Appwrite '+method+' '+path+' returned '+response.status+(problem.type ? ' ('+problem.type+')' : ''));
  }
  return response.json();
}

const {variables}=await api('/variables');
const values={SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,APPWRITE_STUDIO_ORIGIN,STUDIO_PRIMARY_ORIGIN,APP_REVISION:revision};
for (const [key,value] of Object.entries(values)) {
  const found=variables.find(variable=>variable.key===key);
  if (found?.value===value) continue;
  if (found) await api('/variables/'+encodeURIComponent(found.$id),'PUT',{key,value,secret:false});
  else await api('/variables','POST',{key,value,variableId:key.toLowerCase(),secret:false});
}
const work=await mkdtemp(join(tmpdir(),'studio55-appwrite-'));
try {
  const archive=join(work,'studio55.tar.gz');
  await cp(new URL('../src/',import.meta.url),join(work,'src'),{recursive:true});
  await cp(new URL('../appwrite.mjs',import.meta.url),join(work,'appwrite.mjs'));
  await writeFile(join(work,'package.json'),JSON.stringify({name:'studio55',type:'module',private:true}));
  execFileSync('tar',['-czf',archive,'-C',work,'package.json','appwrite.mjs','src']);
  const form=new FormData();
  form.set('entrypoint','appwrite.mjs');
  form.set('activate','true');
  form.set('code',new Blob([await readFile(archive)],{type:'application/gzip'}),'studio55.tar.gz');
  const deployment=await api('/deployments','POST',form);
  console.log('Appwrite deployment '+deployment.$id+' is '+deployment.status+' for '+revision);
} finally {
  await rm(work,{recursive:true,force:true});
}
