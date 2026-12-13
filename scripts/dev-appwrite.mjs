import { createServer } from 'node:http';
import studio55 from '../appwrite.mjs';

const port=Number(process.env.STUDIO55_DEV_PORT || 3000);
if (!Number.isInteger(port) || port<1024 || port>65535) throw Error('STUDIO55_DEV_PORT deve essere tra 1024 e 65535.');

const origin='http://127.0.0.1:'+port;
const runtimeKey=process.env.APPWRITE_LOCAL_KEY;
const hostedOrigin='https://studio55.fra.appwrite.run';
const proxyEnabled=!runtimeKey && process.env.STUDIO55_APPWRITE_PROXY==='true';
const bindings={
  APPWRITE_STUDIO_ORIGIN:origin,
  APPWRITE_FUNCTION_API_ENDPOINT:process.env.APPWRITE_ENDPOINT,
  APPWRITE_FUNCTION_PROJECT_ID:process.env.APPWRITE_PROJECT_ID,
  STUDIO55_AI_VAULT_KEY:process.env.STUDIO55_AI_VAULT_KEY,
  APP_REVISION:'local'
};
if (runtimeKey && (!bindings.APPWRITE_FUNCTION_API_ENDPOINT || !bindings.APPWRITE_FUNCTION_PROJECT_ID)) {
  throw Error('Configura APPWRITE_ENDPOINT e APPWRITE_PROJECT_ID insieme alla chiave locale.');
}
if (bindings.APPWRITE_FUNCTION_API_ENDPOINT && new URL(bindings.APPWRITE_FUNCTION_API_ENDPOINT).protocol!=='https:') {
  throw Error('APPWRITE_ENDPOINT deve usare HTTPS.');
}

const limit=1_200_000;
const sessionCookie='__Host-studio55';
const hostedRoutes=/^\/laboratorio\/(api\/|p\/|sede\/|campagna\/)/;
async function proxyAppwrite(req,res,url,body) {
  const readonly=req.method==='GET'||req.method==='HEAD';
  const source=req.headers.origin;
  if ((!readonly || source) && source!==origin) {
    res.writeHead(403,{'cache-control':'no-store'}).end();
    return;
  }
  const headers=new Headers();
  for (const key of ['accept','content-type']) {
    if (typeof req.headers[key]==='string') headers.set(key,req.headers[key]);
  }
  const session=req.headers.cookie?.split(';').map(value=>value.trim()).find(value=>value.startsWith(sessionCookie+'='));
  if (session) headers.set('cookie',session);
  if (!readonly) headers.set('origin',hostedOrigin);
  const upstream=await fetch(hostedOrigin+url.pathname+url.search,{
    method:req.method,headers,body:readonly?undefined:body,redirect:'manual',signal:AbortSignal.timeout(35000)
  });
  const responseHeaders={};
  for (const key of ['content-type','cache-control','content-security-policy','referrer-policy','x-content-type-options','retry-after']) {
    if (upstream.headers.has(key)) responseHeaders[key]=upstream.headers.get(key);
  }
  const cookie=upstream.headers.getSetCookie().filter(value=>{
    return value.startsWith(sessionCookie+'=') && !/;\s*domain=/i.test(value);
  });
  if (cookie.length) responseHeaders['set-cookie']=cookie;
  if (upstream.status>=300 && upstream.status<400) {
    const location=upstream.headers.get('location');
    if (location) {
      const target=new URL(location,hostedOrigin);
      if (target.origin===hostedOrigin) responseHeaders.location=target.pathname+target.search+target.hash;
    }
  }
  res.writeHead(upstream.status,responseHeaders).end(Buffer.from(await upstream.arrayBuffer()));
}

const server=createServer(async (req,res)=>{
  if (req.headers.host!==new URL(origin).host) {
    res.writeHead(400).end('Apri '+origin+'/laboratorio/');
    return;
  }
  const headers=new Headers(req.headers);
  headers.delete('x-appwrite-key');
  if (runtimeKey) headers.set('x-appwrite-key',runtimeKey);
  const chunks=[];
  let size=0;
  try {
    for await (const chunk of req) {
      size+=chunk.length;
      if (size>limit) {
        res.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    const url=new URL(req.url,origin);
    const body=Buffer.concat(chunks);
    if (proxyEnabled && hostedRoutes.test(url.pathname)) {
      await proxyAppwrite(req,res,url,body);
      return;
    }
    await studio55({
      req:{url:url.href,method:req.method,headers,bodyBinary:body},
      res:{binary(data,status,headers){res.writeHead(status,headers).end(data);}}
    },bindings);
  } catch {
    if (!res.headersSent) res.writeHead(500).end('Avvio locale Studio55: richiesta non servita.');
  }
});
server.listen(port,'127.0.0.1',()=>{
  console.log(origin+'/laboratorio/');
  if (proxyEnabled) console.log('Collegamento attivo alla dashboard Appwrite tramite la sessione Studio55.');
  else console.log(runtimeKey?'Backend Appwrite connesso tramite la configurazione locale.':'Anteprima locale. Per accedere ai dati Appwrite configura .env.local.');
});
