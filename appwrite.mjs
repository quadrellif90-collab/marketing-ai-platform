import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pwaAsset } from './src/presentation.mjs';
import { retiredServiceWorker, studioHandoff } from './src/studio-handoff.mjs';
import { nativeStudio } from './src/studio-native.mjs';
import { offlineRecovery } from './src/recover-offline.mjs';
import { nativeMcp } from './src/native-mcp.mjs';
import { validSequence } from './src/replication.mjs';
import { observeStudio, readinessPath, studioReadiness } from './src/studio-diagnostics.mjs';

const bridge='/_internal/journal';
const releaseRevision=await readFile(new URL('./studio55-revision.txt',import.meta.url),'utf8')
  .then(value=>value.trim(),error=>{if(error.code!=='ENOENT')throw error;});

async function journal(request,bindings,runtimeKey) {
  const credential=bindings.APPWRITE_INGEST_TOKEN ?? '';
  const supplied=request.headers.get('x-studio-appwrite-token') ?? '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(credential) || !/^[A-Za-z0-9_-]{43}$/.test(supplied) ||
      !timingSafeEqual(Buffer.from(credential,'utf8'),Buffer.from(supplied,'utf8'))) {
    return new Response(null,{status:404});
  }
  if (!runtimeKey) return new Response(null,{status:503});
  const headers={'X-Appwrite-Project':bindings.APPWRITE_FUNCTION_PROJECT_ID,'X-Appwrite-Key':runtimeKey,
    'Content-Type':'application/json'};
  const target=bindings.APPWRITE_FUNCTION_API_ENDPOINT.replace(/\/$/,'')+'/databases/'
    +encodeURIComponent(bindings.APPWRITE_DATABASE_ID)+'/collections/'
    +encodeURIComponent(bindings.APPWRITE_COLLECTION_ID)+'/documents';
  const options={headers,redirect:'error',signal:AbortSignal.timeout(6000)};
  const path=new URL(request.url).pathname;
  if (request.method==='GET' && path.startsWith(bridge+'/seq-')) {
    const sequence=path.slice(bridge.length+5);
    if (!validSequence(sequence)) return new Response(null,{status:400});
    const result=await fetch(target+'/seq-'+sequence,options);
    if (!result.ok) return new Response(null,{status:result.status});
    const {$id,version,nonce,ciphertext}=await result.json();
    return Response.json({$id,version,sequence,nonce,ciphertext},{headers:{'cache-control':'no-store'}});
  }
  if (request.method!=='POST' || path!==bridge) return new Response(null,{status:404});
  const raw=await request.text();
  if (raw.length>524288) return new Response(null,{status:413});
  let envelope;
  try { envelope=JSON.parse(raw); } catch { return new Response(null,{status:400}); }
  const {documentId,data}=envelope??{};
  if (!validSequence(data?.sequence) || documentId!=='seq-'+data.sequence || data.version!==1 ||
      typeof data.nonce!=='string' || !/^[A-Za-z0-9+/]{16}$/.test(data.nonce) ||
      typeof data.ciphertext!=='string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data.ciphertext)) {
    return new Response(null,{status:400});
  }
  const {version,sequence,nonce,ciphertext}=data;
  const result=await fetch(target,{...options,method:'POST',
    body:JSON.stringify({documentId,data:{version,sequence,nonce,ciphertext},permissions:[]})});
  return new Response(null,{status:result.status});
}

export default async function studio55({req,res}, bindings = process.env) {
  if(releaseRevision)bindings={...bindings,APP_REVISION:releaseRevision};
  const origin = bindings.APPWRITE_STUDIO_ORIGIN;
  if (!origin) return res.text('Studio55 standby configuration is incomplete.',503);
  const incoming = new URL(req.url,origin);
  const url = new URL(origin);
  url.pathname = incoming.pathname;
  url.search = incoming.search;
  const headers = new Headers(req.headers);
  const method = req.method;
  const request = new Request(url,{
    method,headers,
    body:method==='GET' || method==='HEAD' ? undefined : req.bodyBinary
  });
  const diagnostics=observeStudio(url.pathname,bindings.APP_REVISION);
  const runtimeKey=headers.get('x-appwrite-key');
  let result;
  try {
    if(url.pathname===readinessPath){
      result=await studioReadiness(request,bindings,runtimeKey);
    }else if (url.pathname===bridge || url.pathname.startsWith(bridge+'/')) {
      result=await journal(request,bindings,runtimeKey);
    } else if (url.pathname==='/mcp') {
      result=await nativeMcp(request,(path,jwt)=>nativeStudio(new Request(origin+'/laboratorio/api/'+path),bindings,runtimeKey,jwt,diagnostics));
    } else {
      result=studioHandoff(request,origin);
      if (!result && ['GET','HEAD'].includes(method)) {
        if (url.pathname==='/health') result=Response.json({status:'ok',version:'0.4.1',revision:bindings.APP_REVISION??'local'},
          {headers:{'cache-control':'no-store'}});
        else result=offlineRecovery(url.pathname) ?? retiredServiceWorker(url.pathname) ??
          (/^\/icon-(192|512)\.png$/.test(url.pathname) ? pwaAsset(url.pathname) : null);
      }
      result??=await nativeStudio(request,bindings,runtimeKey,undefined,diagnostics);
      result??=Response.json({error:'Pagina non trovata.'},{status:404,headers:{'cache-control':'no-store'}});
    }
  } catch {
    result=Response.json({error:'Servizio temporaneamente non disponibile. Riprova tra poco.'},
      {status:503,headers:{'cache-control':'no-store'}});
  }
  result=diagnostics.complete(result);
  return res.binary(method==='HEAD' ? Buffer.alloc(0) : Buffer.from(await result.arrayBuffer()),result.status,Object.fromEntries(result.headers));
}
