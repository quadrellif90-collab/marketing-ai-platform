import { createServer } from 'node:http';
import studio55 from '../appwrite.mjs';

const port=Number(process.env.STUDIO55_DEV_PORT || 3000);
if (!Number.isInteger(port) || port<1024 || port>65535) throw Error('STUDIO55_DEV_PORT deve essere tra 1024 e 65535.');

const origin='http://127.0.0.1:'+port;
const runtimeKey=process.env.APPWRITE_LOCAL_KEY;
const bindings={
  APPWRITE_STUDIO_ORIGIN:origin,
  APPWRITE_FUNCTION_API_ENDPOINT:process.env.APPWRITE_ENDPOINT,
  APPWRITE_FUNCTION_PROJECT_ID:process.env.APPWRITE_PROJECT_ID,
  APP_REVISION:'local'
};
if (runtimeKey && (!bindings.APPWRITE_FUNCTION_API_ENDPOINT || !bindings.APPWRITE_FUNCTION_PROJECT_ID)) {
  throw Error('Configura APPWRITE_ENDPOINT e APPWRITE_PROJECT_ID insieme alla chiave locale.');
}
if (bindings.APPWRITE_FUNCTION_API_ENDPOINT && new URL(bindings.APPWRITE_FUNCTION_API_ENDPOINT).protocol!=='https:') {
  throw Error('APPWRITE_ENDPOINT deve usare HTTPS.');
}

const limit=1_200_000;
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
    await studio55({
      req:{url:new URL(req.url,origin).href,method:req.method,headers,bodyBinary:Buffer.concat(chunks)},
      res:{binary(data,status,headers){res.writeHead(status,headers).end(data);}}
    },bindings);
  } catch {
    if (!res.headersSent) res.writeHead(500).end('Avvio locale Studio55: richiesta non servita.');
  }
});
server.listen(port,'127.0.0.1',()=>{
  console.log(origin+'/laboratorio/');
  console.log(runtimeKey?'Backend Appwrite connesso tramite la configurazione locale.':'Anteprima locale. Per accedere ai dati Appwrite configura .env.local.');
});
