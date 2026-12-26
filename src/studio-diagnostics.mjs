import { randomUUID, timingSafeEqual } from 'node:crypto';

export const readinessPath='/_internal/readiness';
export const diagnosticsKind='studio-diagnostics';
export const diagnosticsRetentionDays=30;
export const diagnosticsMaxEntries=200;
const recent=[];
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const tokenFormat=/^[A-Za-z0-9_-]{43}$/;
const revisionName=value=>/^[a-f0-9]{7,40}$/.test(value??'')?value:'local';
const categories=new Set(['readiness','health','mcp','journal','auth','studio-api','public-request','public-campaign','shell','other']);
const dependencies=new Set(['auth','tables','other']);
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
  if(path.startsWith('/laboratorio/iscrizione/'))return 'public-request';
  if(/^\/laboratorio\/(campagna|p|sede)\//.test(path))return 'public-campaign';
  return 'shell';
}

export async function pruneDiagnostics(db){
  const cutoff=new Date(Date.now()-diagnosticsRetentionDays*86400000).toISOString();
  await db.prepare('DELETE FROM studio_rows WHERE kind = ? AND created_at < ?').bind(diagnosticsKind,cutoff).run();
  await db.prepare('DELETE FROM studio_rows WHERE kind = ? AND id NOT IN (SELECT id FROM studio_rows WHERE kind = ? ORDER BY created_at DESC, id DESC LIMIT ?)')
    .bind(diagnosticsKind,diagnosticsKind,diagnosticsMaxEntries).run();
}

export async function saveDiagnostic(db,incident){
  const payload={reference:incident.id,when:incident.when,category:incident.category,status:incident.status,
    revision:incident.revision,elapsedMs:incident.elapsedMs};
  if(incident.dependency)payload.dependency=incident.dependency;
  if(Number.isInteger(incident.upstreamStatus))payload.upstreamStatus=incident.upstreamStatus;
  await db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .bind(diagnosticsKind,incident.id,null,JSON.stringify(payload),incident.when,incident.when).run();
  await pruneDiagnostics(db);
}

export async function listDiagnostics(db){
  await pruneDiagnostics(db);
  const result=await db.prepare('SELECT id,payload,created_at FROM studio_rows WHERE kind = ? ORDER BY created_at DESC, id DESC LIMIT ?')
    .bind(diagnosticsKind,diagnosticsMaxEntries).all();
  return (result?.results??[]).map(row=>{
    let payload={};
    try{payload=JSON.parse(row.payload);}catch{payload={};}
    const status=Number.isInteger(payload.status)&&payload.status>=400&&payload.status<=599?payload.status:500;
    const elapsed=Number.isFinite(payload.elapsedMs)&&payload.elapsedMs>=0?Math.round(payload.elapsedMs):0;
    const dependency=dependencies.has(payload.dependency)?payload.dependency:null;
    const upstream=Number.isInteger(payload.upstreamStatus)&&payload.upstreamStatus>=400&&payload.upstreamStatus<=599?payload.upstreamStatus:null;
    return {id:String(row.id),when:typeof payload.when==='string'?payload.when:row.created_at,
      category:categories.has(payload.category)?payload.category:'shell',status,revision:revisionName(payload.revision),elapsedMs:elapsed,
      ...(dependency?{dependency}:{}),...(upstream?{upstreamStatus:upstream}:{})};
  });
}

export async function clearDiagnostics(db){
  const result=await db.prepare('DELETE FROM studio_rows WHERE kind = ?').bind(diagnosticsKind).run();
  return Number(result?.meta?.changes??0);
}

export function observeStudio(path,revision,{DB}={}){
  const started=performance.now();
  let dependency,upstreamStatus,pending=Promise.resolve();
  const category=routeGroup(path);
  return {
    dependencyFailure(resource,status){
      dependency=resource==='auth'?'auth':resource==='tables'?'tables':'other';
      upstreamStatus=Number.isInteger(status)&&status>=400&&status<=599?status:undefined;
    },
    complete(response){
      if(response.status<500&&response.status!==429)return response;
      const id=randomUUID();
      const incident={id,when:new Date().toISOString(),route:category,category,status:response.status,
        revision:revisionName(revision),elapsedMs:Math.round(performance.now()-started),
        ...(dependency?{dependency}:{}),...(upstreamStatus!==undefined?{upstreamStatus}:{})};
      recent.push(incident);
      if(recent.length>32)recent.shift();
      if(DB)pending=pending.then(()=>saveDiagnostic(DB,incident)).catch(()=>{});
      const responseHeaders=new Headers(response.headers);
      responseHeaders.set('x-studio55-incident',id);
      return new Response(response.body,{status:response.status,headers:responseHeaders});
    },
    async settle(){await pending;}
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
