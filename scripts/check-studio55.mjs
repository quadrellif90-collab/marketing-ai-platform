import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function checkStudioReadiness(origin,token,revision){
  const target=new URL(origin);
  const loopback=['127.0.0.1','localhost','[::1]'].includes(target.hostname);
  if(target.username||target.password||!(target.protocol==='https:'||loopback&&target.protocol==='http:')){
    throw Error('Use HTTPS or a local loopback address for the Studio55 check.');
  }
  if(!/^[A-Za-z0-9_-]{43}$/.test(token??''))throw Error('Configure STUDIO55_MONITOR_TOKEN to run the private readiness check.');
  const response=await fetch(new URL('/_internal/readiness',target.origin),{redirect:'error',signal:AbortSignal.timeout(9000),
    headers:{'X-Studio55-Monitor-Token':token}});
  const result=await response.json().catch(()=>({}));
  if((revision&&revision!==result.revision)||!response.ok||result.status!=='ready'||result.auth!=='reachable'||result.tables!=='reachable'){
    const status=value=>value==='reachable'?value:'unavailable';
    throw Error('Studio55 readiness failed (HTTP '+response.status+', Auth '+status(result.auth)+', Database '+status(result.tables)+').');
  }
  return result;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try {
    const result=await checkStudioReadiness(process.env.STUDIO55_ORIGIN??process.env.APPWRITE_STUDIO_ORIGIN??'https://studio55-cloud.quadrellif90.workers.dev',
      process.env.STUDIO55_MONITOR_TOKEN,process.argv[2]);
    console.log(JSON.stringify(result,null,2));
  }catch(error){console.error(error.message);process.exitCode=1;}
}
