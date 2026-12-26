import { randomUUID, timingSafeEqual } from 'node:crypto';

export const readinessPath='/_internal/readiness';
const recent=[];
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const tokenFormat=/^[A-Za-z0-9_-]{43}$/;
const revisionName=value=>/^[a-f0-9]{7,40}$/.test(value??'')?value:'local';
const json=(value,status=200)=>Response.json(value,{status,headers});
const limited=promise=>{
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('Dependency timeout')),3500);
  })]).finally(()=>clearTimeout(timer));
};

function routeGroup(path){
  if(path===readinessPath)return 'readiness';
  if(path==='/health')return 'health';
  if(path==='/mcp')return 'mcp';
  if(path.startsWith('/_internal/journal'))return 'journal';
  if(path.startsWith('/laboratorio/api/auth/'))return 'auth';
  if(path.startsWith('/laboratorio/api/'))return 'studio-api';
  if(path.startsWith('/laboratorio/campagna/')&&path.endsWith('/richiesta'))return 'public-request';
  if(/^\/laboratorio\/(campagna|p|sede)\//.test(path))return 'public-campaign';
  return 'shell';
}

export function observeStudio(path,revision){
  const started=performance.now();
  let dependency,upstreamStatus;
  return {
    dependencyFailure(resource,status){
      dependency=resource==='auth'?'auth':resource==='tables'?'tables':'other';
      upstreamStatus=Number.isInteger(status)&&status>=400&&status<=599?status:undefined;
    },
    complete(response){
      if(response.status<500&&response.status!==429)return response;
      const id=randomUUID();
      recent.push({id,when:new Date().toISOString(),route:routeGroup(path),status:response.status,
        revision:revisionName(revision),elapsedMs:Math.round(performance.now()-started),dependency,upstreamStatus});
      if(recent.length>32)recent.shift();
      const responseHeaders=new Headers(response.headers);
      responseHeaders.set('x-studio55-incident',id);
      return new Response(response.body,{status:response.status,headers:responseHeaders});
    }
  };
}

export async function studioReadiness(request,bindings,runtimeKey){
  const expected=bindings.STUDIO55_MONITOR_TOKEN??'';
  const supplied=request.headers.get('x-studio55-monitor-token')??'';
  if(request.method!=='GET'||!tokenFormat.test(expected)||!tokenFormat.test(supplied)||
      !timingSafeEqual(Buffer.from(expected),Buffer.from(supplied)))return json({error:'Pagina non trovata.'},404);

  const endpoint=bindings.APPWRITE_FUNCTION_API_ENDPOINT?.replace(/\/$/,'');
  const project=bindings.APPWRITE_FUNCTION_PROJECT_ID;
  let auth='unavailable',tables='unavailable';
  if(bindings.DB){
    const probe=async(sql,value)=>{
      const statement=bindings.DB.prepare(sql);
      if(!statement||typeof statement.bind!=='function')return 'unavailable';
      const result=await limited(statement.bind(value).all());
      return result&&Array.isArray(result.results)?'reachable':'unavailable';
    };
    [auth,tables]=await Promise.all([
      probe('SELECT id FROM studio_users WHERE id = ? LIMIT 1','studio55-readiness-probe').catch(()=>'unavailable'),
      probe("SELECT id FROM studio_rows WHERE kind = 'studio-workspaces' AND id = ? LIMIT 1",'studio55-readiness-probe').catch(()=>'unavailable')
    ]);
  } else if(endpoint&&project){
    const backendHeaders={'X-Appwrite-Project':project};
    const options={headers:backendHeaders,redirect:'error',signal:AbortSignal.timeout(3500)};
    const probeAuth=async()=>{
      const response=await fetch(endpoint+'/account',options);
      if(response.status!==401)return 'unavailable';
      const data=await response.json();
      return ['general_unauthorized_scope','user_unauthorized'].includes(data.type)?'reachable':'unavailable';
    };
    const probeTables=async()=>{
      if(!runtimeKey)return 'unavailable';
      const queries=new URLSearchParams([
        ['queries[]',JSON.stringify({method:'equal',attribute:'$id',values:['studio55-readiness-probe']})],
        ['queries[]',JSON.stringify({method:'select',values:['$id']})],
        ['queries[]',JSON.stringify({method:'limit',values:[1]})]
      ]);
      const response=await fetch(endpoint+'/tablesdb/studio55-mirror/tables/studio-workspaces/rows?'+queries,
        {...options,headers:{...backendHeaders,'X-Appwrite-Key':runtimeKey}});
      return response.ok&&Array.isArray((await response.json()).rows)?'reachable':'unavailable';
    };
    [auth,tables]=await Promise.all([probeAuth().catch(()=>'unavailable'),probeTables().catch(()=>'unavailable')]);
  }
  const ready=auth==='reachable'&&tables==='reachable';
  return json({status:ready?'ready':'unavailable',revision:revisionName(bindings.APP_REVISION),auth,tables,recent},ready?200:503);
}
