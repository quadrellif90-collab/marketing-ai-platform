import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { boundedText } from './request-body.mjs';
import { bookingInsights } from './booking-insights.mjs';
import { offerEngine } from './offer.mjs';
import { drawCreative } from './creative.mjs';
import { offlineStudio } from './offline.mjs';
import { nativeBrowser } from './studio-native-browser.mjs';
import { marketingPlan } from './marketing-plan.mjs';
import { marketingBrowser } from './marketing-browser.mjs';
import { aiBrowser, generateLocalAI } from './native-ai-browser.mjs';
import { kiloClientDocument, rewriteKilo } from './native-kilo.mjs';
import { aiProfiles, aiSettings, rewriteOnline } from './native-ai.mjs';
import { imageProviders } from './image-providers.mjs';

const root='/laboratorio/';
const insight=bookingInsights();
const sharedHeaders={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const html=await readFile(new URL('./studio-native.html',import.meta.url),'utf8');
const css=await readFile(new URL('./studio-native.css',import.meta.url),'utf8');
const js=`(${nativeBrowser.toString()})(${offerEngine.toString()},${drawCreative.toString()},${offlineStudio.toString()},${marketingBrowser.toString()},(${marketingPlan.toString()})(),(${imageProviders.toString()})(),${aiBrowser.toString()},${generateLocalAI.toString()},(${bookingInsights.toString()})());`;
const protectedHTML="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://aihorde.net http://127.0.0.1:11434 http://127.0.0.1:1234 http://127.0.0.1:7860 http://127.0.0.1:8080; manifest-src 'self'; worker-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
const htmlHeaders={...sharedHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':protectedHTML};
const draftStatus = ['draft','published','archived'];
const db='/tablesdb/studio55-mirror/tables/';
const cookie='__Host-studio55';
const json=(value,status=200,extra={})=>Response.json(value,{status,headers:{...sharedHeaders,...extra}});
const bad=(message,status=400)=>json({error:message},status);
const safeID=value=>typeof value==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(value);
const clean=(value,max)=>typeof value==='string' ? value.trim().slice(0,max) : '';
const escape=value=>String(value??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[c]);
const query=(filters,limit=100,cursor,latest=false)=>'?' + new URLSearchParams([
  ...Object.entries(filters).map(([attribute,values])=>['queries[]',JSON.stringify({method:'equal',attribute,values})]),
  ['queries[]',JSON.stringify({method:'limit',values:[limit]})],
  ...(latest ? [['queries[]',JSON.stringify({method:'orderDesc',attribute:'$createdAt'})]] : []),
  ...(cursor ? [['queries[]',JSON.stringify({method:'cursorAfter',values:[cursor]})]] : [])
]);
const row=(table,id)=>db+table+'/rows'+(id ? '/'+id : '');
const unpack=value=>({...JSON.parse(value.payload),id:value.$id,updatedAt:value.$updatedAt});
const editorial = {tasks:120,content_assets:120,prompts:100};
const activePublished=(item,now=Date.now())=>item?.status==='published' &&
  (!item.startsAt||Date.parse(item.startsAt)<=now) && (!item.endsAt||Date.parse(item.endsAt)>now);

const sessionCookie=(value,seconds)=>`${cookie}=${encodeURIComponent(value)}; Max-Age=${seconds}; Path=/; Secure; HttpOnly; SameSite=Lax`;

class NativeError extends Error {
  constructor(status,message){super(message);this.status=status;}
}

function appwrite(bindings,runtime,session,jwt) {
  const endpoint=bindings.APPWRITE_FUNCTION_API_ENDPOINT;
  const project=bindings.APPWRITE_FUNCTION_PROJECT_ID;
  if (!endpoint || !project) throw new NativeError(503,'Servizio Appwrite non disponibile.');
  return async (path,{method='GET',data,admin=false,missing=false}={})=>{
    if (admin && !runtime) throw new NativeError(503,'Configurazione del server incompleta.');
    const headers={'X-Appwrite-Project':project,'content-type':'application/json'};
    if (admin) headers['X-Appwrite-Key']=runtime;
    else if (jwt) headers['X-Appwrite-JWT']=jwt;
    else if (session) headers['X-Appwrite-Session']=session;
    const response=await fetch(endpoint.replace(/\/$/,'')+path,{method,headers,
      body:data===undefined ? undefined : JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(8500)});
    if (missing && response.status===404) return null;
    if (!response.ok) {
      const problem=await response.json().catch(()=>({}));
      const messages={400:'Controlla i dati inseriti.',401:'Accesso o credenziali non validi.',403:'Permessi insufficienti.',
        404:'Elemento non trovato.',409:'Dati già presenti o aggiornati altrove.',429:'Limite temporaneo raggiunto. Riprova più tardi.'};
      if (!messages[response.status]) console.error('Studio55 Appwrite',method,path.split('?')[0],response.status,problem.type);
      throw new NativeError(response.status,messages[response.status] || 'Servizio Appwrite temporaneamente non disponibile.');
    }
    return response.status===204 ? null : response.json();
  };
}

function assets(path, revision) {
  if (path===root+'oauth/kilo-client.json') return json(kiloClientDocument(),200,{'cache-control':'public, max-age=300'});
  if (path===root) return new Response(html,{headers:htmlHeaders});
  if (path===root+'studio.js') return new Response(js,{headers:{...sharedHeaders,'content-type':'application/javascript; charset=utf-8'}});
  if (path===root+'studio.css') return new Response(css,{headers:{...sharedHeaders,'content-type':'text/css; charset=utf-8'}});
  if (path===root+'manifest.webmanifest') return json({
    name:'Studio55',short_name:'Studio55',description:'Marketing AI Platform',id:root,start_url:root,scope:root,
    display:'standalone',background_color:'#f4f3eb',theme_color:'#142e2b',
    icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'}]
  });
  if (path===root+'sw.js') return new Response(`
const key = ${JSON.stringify('studio55-native-'+revision)};
const files = ${JSON.stringify([root,root+'studio.js',root+'studio.css',root+'manifest.webmanifest'])};
self.addEventListener('install', e=>e.waitUntil((async()=>{const cache=await caches.open(key);await cache.addAll(files);await self.skipWaiting();})()));
self.addEventListener('activate', e=>e.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('studio55-native-')&&name!==key)await caches.delete(name);await self.clients.claim();})()));
self.addEventListener('fetch', e=>{const url=new URL(e.request.url);if(e.request.method==='GET'&&url.origin===self.location.origin&&!url.search&&files.includes(url.pathname))e.respondWith((async()=>{try{return await fetch(e.request);}catch{return (await caches.open(key)).match(url.pathname);}})());});
`,{headers:{...sharedHeaders,'content-type':'application/javascript; charset=utf-8'}});
}

function campaignInput(data) {
  const input={};
  for (const [name,max] of Object.entries({offer:120,brand:80,benefit:560,audience:120,period:120,conditions:800,
    goal:16,price:16,list:16,floor:16,cost:16,margin:16,channel:16,editorialDate:10,startsDate:10,endsDate:10})) input[name]=clean(data.input?.[name],max);
  input.comparable=data.input?.comparable===true;
  if (input.channel && !['instagram','facebook','whatsapp','email','google','web'].includes(input.channel)) throw new NativeError(400,'Canale non valido.');
  for(const name of ['editorialDate','startsDate','endsDate']) {
    const value=input[name];
    if(value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0,10)!==value))throw new NativeError(400,'Controlla le date della campagna.');
  }
  if(input.startsDate && input.endsDate && input.startsDate>input.endsDate)
    throw new NativeError(400,'La fine della pubblicazione precede l’inizio.');
  let variants;
  try { variants=offerEngine().build(input).variants; }
  catch (error) { throw new NativeError(400,error.message); }
  const selection=variants.find(item=>item.id===data.mode) ?? variants[0];
  const title=clean(data.title,120)||selection.headline;
  const copy=clean(data.copy,4000)||selection.body;
  const image=data.image??'';
  if (typeof image!=='string' || (image && (image.length>350000 || !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(image)))) {
    throw new NativeError(400,'La grafica allegata deve essere un JPEG compresso.');
  }
  const schedule=Object.hasOwn(data.input??{},'startsDate') || Object.hasOwn(data.input??{},'endsDate');
  const dates=schedule?{
    startsAt:input.startsDate?new Date(input.startsDate).toISOString():null,
    endsAt:input.endsDate?new Date(Date.parse(input.endsDate)+86400000).toISOString():null
  }:{};
  // Legacy calls may preserve a pre-existing window.
  if(!schedule){delete input.startsDate;delete input.endsDate;}
  return {input,mode:selection.id,title,copy,image,booking:data.booking===true,...dates};
}

export async function nativeStudio(request,bindings,runtimeKey,jwt) {
  const url=new URL(request.url);
  const path=url.pathname;
  if (request.method==='HEAD' && (path===root.slice(0,-1) || path.startsWith(root))) {
    const response=await nativeStudio(new Request(request.url,{headers:request.headers}),bindings,runtimeKey);
    return new Response(null,{status:response.status,headers:response.headers});
  }
  try {
    if (path==='/laboratorio') return Response.redirect(url.origin+root,308);
    if (!path.startsWith(root)) return null;
    if (request.method==='GET') {
      const asset=assets(path,bindings.APP_REVISION||'local');
      if (asset) return asset;
    }
    const publicAlias=/^p\/([a-z0-9][a-z0-9-]{2,28})$/.exec(path.slice(root.length))?.[1];
    const match=/^campagna\/([a-zA-Z0-9_-]{1,36})(\/immagine\.jpg|\/richiesta)?$/.exec(path.slice(root.length));
    const action=path.startsWith(root+'api/') ? path.slice((root+'api/').length).split('/') : [];
    if (!match && !action.length && !publicAlias) return bad('Pagina non trovata.',404);
    if (request.method!=='GET' && request.headers.get('origin')!==url.origin) return bad('Origine non autorizzata.',403);
    const token=request.headers.get('cookie')?.split(';').map(value=>value.trim()).find(value=>value.startsWith(cookie+'='))?.slice(cookie.length+1);
    const client=appwrite(bindings,runtimeKey,token && decodeURIComponent(token),jwt);
    const system=(path,options={})=>client(path,{...options,admin:true});
    const get=async (table,id)=>system(row(table,id),{missing:true});
    const add=(table,id,data)=>system(row(table),{method:'POST',data:{rowId:id,data,permissions:[]}});
    const update=(table,id,data)=>system(row(table,id),{method:'PATCH',data:{data}});
    async function updateVersioned(table,id,data,version,message) {
      const transaction=await system('/tablesdb/transactions',{method:'POST',data:{ttl:60}});
      const tx='/tablesdb/transactions/'+encodeURIComponent(transaction.$id);
      let committed=false;
      try {
        await system(row(table,id),{method:'PATCH',data:{data,transactionId:transaction.$id}});
        // Compare after staging. Appwrite rejects a commit if the staged row has changed since staging.
        const latest=await get(table,id);
        if(latest?.$updatedAt!==version)throw new NativeError(409,message);
        await system(tx,{method:'PATCH',data:{commit:true}});
        committed=true;
        return await get(table,id);
      } finally {
        if(!committed)await system(tx,{method:'PATCH',data:{rollback:true}}).catch(()=>{});
      }
    }
    async function body(limit=500000) {
      const raw=await boundedText(request,limit);
      if (raw===null) throw new NativeError(413,'Il contenuto supera il limite consentito.');
      try {
        const value=JSON.parse(raw);
        if (!value || Array.isArray(value) || typeof value!=='object') throw Error();
        return value;
      } catch {
        throw new NativeError(400,'Richiesta non valida.');
      }
    }

    if (publicAlias && request.method==='GET') {
      const row=await get('studio-workspaces','legacy-'+publicAlias);
      const alias=row && unpack(row);
      if (!alias || !safeID(alias.teamId)) return bad('Pagina non trovata.',404);
      const {rows}=await system(db+'studio-campaigns/rows'+query({studio:[alias.teamId]},100));
      const items=rows.map(unpack).filter(item=>activePublished(item));
      return campaignIndex(alias.name,items);
    }
    if (match) {
      const [,id,part]=match;
      const data=await get('studio-campaigns',id);
      const item=data && unpack(data);
      if (!activePublished(item)) return bad('Campagna non disponibile.',404);
      if (part==='/immagine.jpg' && request.method==='GET' && item.image) {
        return new Response(Buffer.from(item.image,'base64'),{headers:{...sharedHeaders,'content-type':'image/jpeg'}});
      }
      if (!part && request.method==='GET') return publicCampaign(item,insight.source(url.searchParams.get('canale')));
      if (part==='/richiesta' && item.booking && request.method==='POST') {
        return booking(item,data.studio,await body(6000),insight.source(url.searchParams.get('canale')),add);
      }
      return bad('Operazione non disponibile.',404);
    }

    const [group,id,part,itemId]=action;
    if (group==='auth' && request.method==='POST') {
      if (id==='recupera' || id==='nuova-password') {
        const data=await body(3500);
        if (id==='recupera') {
          const email=clean(data.email,254);
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Inserisci un indirizzo email.');
          try { await client('/account/recovery',{method:'POST',data:{email,url:url.origin+root}}); }
          catch(error) { if (error.status!==404) throw error; }
          return json({message:'Se l’account esiste, riceverai le istruzioni per recuperare la password.'});
        }
        if (!safeID(data.userId) || typeof data.secret!=='string' || data.secret.length<16 || data.secret.length>512 ||
            typeof data.password!=='string' || data.password.length<8 || data.password.length>256) return bad('Controlla i dati di recupero.');
        await client('/account/recovery',{method:'PUT',data:{userId:data.userId,secret:data.secret,password:data.password}});
        return json({});
      }
      if (id==='logout') {
        if (token) await client('/account/sessions/current',{method:'DELETE',missing:true}).catch(e=>{if(e.status!==401)throw e;});
        return json({},200,{'set-cookie':sessionCookie('',0)});
      }
      const data=await body(5000);
      const email=clean(data.email,254).toLowerCase();
      const password=typeof data.password==='string' ? data.password : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<8 || password.length>256) {
        return bad('Inserisci un’email e una password di almeno 8 caratteri.');
      }
      if (id==='register') await client('/account',{method:'POST',data:{userId:randomUUID(),email,password,name:clean(data.name,80)}});
      else if (id!=='login') return bad('Operazione non disponibile.',404);
      const session=await system('/account/sessions/email',{method:'POST',data:{email,password}});
      if (!session.secret) throw new NativeError(503,'Appwrite non ha restituito una sessione.');
      return json({},200,{'set-cookie':sessionCookie(session.secret,Math.max(1,Math.floor((Date.parse(session.expire)-Date.now())/1000)))});
    }

    if (!token && !jwt) return bad('Accedi a Studio55.',401);
    const account=await client('/account');
    if (group==='accetta-invito' && request.method==='POST') {
      const invite=await body(3000);
      if (!safeID(invite.teamId) || !safeID(invite.membershipId) || invite.userId!==account.$id ||
        !clean(invite.secret,512) || invite.secret.length>512) return bad('Invito non valido.');
      await client('/teams/'+invite.teamId+'/memberships/'+invite.membershipId+'/status',{
        method:'PATCH',data:{userId:account.$id,secret:invite.secret}
      });
      return json({});
    }
    const ai=aiProfiles(system,account.$id,bindings.STUDIO55_AI_VAULT_KEY);
    if (group==='ai' && !part) return await aiSettings(request,id,ai,body,json,bad);
    if (group==='me' && request.method==='GET') return json({id:account.$id,name:account.name,email:account.email});
    if (group!=='aziende' || (id && !safeID(id)) || (itemId && !safeID(itemId))) return bad('Pagina non trovata.',404);
    if (!id && request.method==='GET') {
      const {teams}=await client('/teams'+query({},50));
      if (!teams.length) return json([]);
      const {rows}=await system(row('studio-workspaces')+query({'$id':teams.map(team=>team.$id)},50));
      return json(rows.map(unpack).map(({id,name,sector})=>({id,name,sector})));
    }
    if (!id && request.method==='POST') {
      const input=await body(10000);
      const name=clean(input.name,80);
      const sector=clean(input.sector,100);
      if (!name || !safeID(input.id)) return bad('Inserisci il nome dell’azienda.');
      const current=await client('/teams/'+input.id,{missing:true});
      if (current) await role(client,input.id,account.$id,true);
      else {
        const {total}=await client('/teams'+query({},1));
        if (total>=30) return bad('Limite di aziende raggiunto.',409);
        await client('/teams',{method:'POST',data:{teamId:input.id,name}});
      }
      const existing=await get('studio-workspaces',input.id);
      if (!existing) await add('studio-workspaces',input.id,{payload:JSON.stringify({name,sector,catalog:[],archive:{}})});
      return json({id:input.id,name,sector},201);
    }

    const workspace=await get('studio-workspaces',id);
    if (!workspace) return bad('Azienda non trovata.',404);
    const access=await role(client,id,account.$id);
    if (!part && request.method==='GET') return json({...unpack(workspace),role:access});
    if (part==='assistente') {
      const table='studio-ai-tasks';
      if (request.method==='GET' && !itemId) {
        const after=url.searchParams.get('after');
        if(after && !safeID(after)) return bad('Pagina non valida.');
        const {rows}=await system(row(table)+query({studio:[id]},20,after,true));
        return json(rows.map(unpack));
      }
      if (!itemId || !safeID(itemId)) return bad('Identificativo attività non valido.');
      if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
      const existing=await get(table,itemId);
      if (existing && existing.studio!==id) return bad('Attività non trovata.',404);
      if (request.method==='DELETE' && ['owner','admin'].includes(access)) {
        if(existing) await system(row(table,itemId),{method:'DELETE'});
        return json({});
      }
      if (request.method!=='PUT') return bad('Metodo non consentito.',405);
      const data=await body(32000);
      const planner=marketingPlan();
      let payload;
      try {
        payload=JSON.stringify({brief:planner.brief(data.brief),plan:planner.read(data.plan),note:clean(data.note,600),
          provider:['local','remote','template'].includes(data.provider)?data.provider:'template'});
      } catch(error) {return bad(error.message);}
      if(existing) return existing.payload===payload ? json(unpack(existing)) : bad('Attività già salvata.',409);
      try {return json(unpack(await add(table,itemId,{studio:id,payload})),201);}
      catch(error) {
        if (error.status!==409) throw error;
        const saved=await get(table,itemId);
        if (saved?.studio===id && saved.payload===payload) return json(unpack(saved));
        return bad('Attività già salvata.',409);
      }
    }
    if (part==='riscrivi' && request.method==='POST') {
      if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
      const request=await body(18000);
      return await (request.provider==='kilo'?rewriteKilo:rewriteOnline)(request,ai,json,bad);
    }
    if(part==='immagine-ai'){
      if(!['owner','admin','editor'].includes(access))return bad('Permessi insufficienti.',403);
      const slot='photo:'+id;
      if(request.method==='GET')return json(await ai.get(slot));
      if(request.method==='DELETE'){
        if(ai.available)await ai.remove(slot);
        return json({});
      }
      if(request.method==='PUT'){
        if(!ai.available)return bad('Salvataggio della coda non disponibile.',503);
        const {id:job,task,image}=await body(45000);
        const images=imageProviders();
        if(!images.validID(job) || (task!=null && !safeID(task)) ||
           (image!=null && (typeof image!=='string'||image.length>41000||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(image))))
          return bad('Riferimento foto non valido.');
        await ai.save(slot,{id:job,task:task??null,...(image?{image}:{})});
        return json({});
      }
      if(request.method!=='POST')return bad('Metodo non consentito.',405);
      const {prompt,model}=await body(4500);
      if (typeof prompt!=='string' || !prompt.trim() || prompt.length>1000) return bad('Controlla la descrizione visiva.');
      const credential=await ai.get('horde');
      if(!credential)return bad('Salva il token di AI Horde nelle impostazioni.',422);
      const images=imageProviders();
      const settings=images.config({provider:'horde',key:credential.key,model});
      try { return json(await images.start(prompt.trim(),settings)); }
      catch(error) { return bad(error.message,502); }
    }
    if(part==='identita' && request.method==='PUT') {
      if(!['owner','admin'].includes(access))return bad('Impostazioni riservate al titolare o all’amministratore.',403);
      const data=await body(174000);
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Riaprila prima di salvare.',409);
      const current=JSON.parse(workspace.payload);
      const brand={...current.brand};
      for(const [name,max] of Object.entries({tone:160,audience:160,avoid:320,decisions:650}))brand[name]=clean(data[name],max);
      for(const name of ['background','accent']){
        if(typeof data[name]!=='string'||!/^#[0-9a-f]{6}$/i.test(data[name]))return bad('Controlla i colori.');
        brand[name]=data[name];
      }
      for(const [name,max] of [['logo',30000],['approvedPhoto',130000]]){
        if(!Object.hasOwn(data,name))continue;
        const value=data[name];
        if(typeof value!=='string' || value.length>max || (value && !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value)))
          return bad('Immagine aziendale non valida.');
        brand[name]=value;
      }
      const updated=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...current,brand})},data.version,'L’azienda è cambiata. Riaprila prima di salvare.');
      return json({brand,updatedAt:updated.$updatedAt});
    }
    if (part==='listino' && request.method==='PUT') {
      if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
      const data=await body(190000);
      if (!Array.isArray(data.catalog) || data.catalog.length>1000) return bad('Il listino supporta fino a 1000 voci.');
      const studio=unpack(workspace);
      if (data.version!==studio.updatedAt) return bad('Il listino è cambiato. Ricaricalo prima di salvare.',409);
      const catalog=data.catalog.map(item=>{
        if (!item || !Number.isSafeInteger(item.price) || item.price<0 || item.price>999999999 || !clean(item.name,160)) {
          throw new NativeError(400,'Una voce del listino contiene un prezzo o un nome non valido.');
        }
        const name=clean(item.name,160);
        const legacy=(studio.catalog??[]).find(previous=>previous.id===item.id && previous.name===name);
        return legacy ? {...legacy,name,price:item.price} : {name,price:item.price};
      });
      return json(unpack(await update('studio-workspaces',id,{payload:JSON.stringify({...JSON.parse(workspace.payload),catalog})})));
    }

    if (part==='archivio' && request.method==='PUT') {
      if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
      const data=await body(1100000);
      if (data.version!==workspace.$updatedAt) return bad('L’archivio è cambiato. Ricaricalo prima di salvare.',409);
      const entryType=data.kind;
      if (!Object.hasOwn(editorial,entryType)) return bad('Sezione archivio non valida.');
      const current=JSON.parse(workspace.payload);
      const stored=current.archive??{};
      const rows=stored[entryType]??[];
      const title=clean(data.title,200);
      const recordId=data.id ?? randomUUID();
      if (!safeID(recordId)) return bad('Identificativo non valido.');
      const original=rows.find(item=>item.id===recordId);
      if ((data.delete || data.done!==undefined) && !original) return bad('Voce non trovata.',404);
      if (!original && (!title||rows.length>=editorial[entryType])) return bad('Inserisci un titolo o rimuovi una voce.');
      if (data.delete && !['owner','admin'].includes(access)) return bad('Eliminazione riservata al titolare o all’amministratore.',403);
      let entries;
      if (data.delete) entries=rows.filter(item=>item.id!==recordId);
      else {
        const updated=original ? {...original} : {id:recordId,created_at:new Date().toISOString()};
        if (title) updated.title=title;
        if (typeof data.text==='string') updated.body=clean(data.text,20000);
        if (entryType==='tasks' && typeof data.done==='boolean') updated.completed=data.done;
        entries=original ? rows.map(item=>item.id===recordId?updated:item) : [updated,...rows];
      }
      return json(unpack(await update('studio-workspaces',id,{payload:JSON.stringify({...current,archive:{...stored,[entryType]:entries}})})));
    }
    if (part==='richieste') {
      if (!['owner','admin'].includes(access)) return bad('Permessi insufficienti.',403);
      if (request.method==='GET') {
        const offset=url.searchParams.get('after');
        if (offset && !safeID(offset)) return bad('Pagina non valida.');
        const {rows}=await system(row('studio-requests')+query({studio:[id]},50,offset,true));
        return json(rows.map(unpack));
      }
      if (!itemId) return bad('Richiesta non trovata.',404);
      const existing=await get('studio-requests',itemId);
      if (!existing || existing.studio!==id) return bad('Richiesta non trovata.',404);
      if (request.method==='DELETE') {
        await system(row('studio-requests',itemId),{method:'DELETE'});
        return json({});
      }
      if (request.method==='PATCH') {
        const data=await body(8500);
        const stored=JSON.parse(existing.payload);
        if(data.version!==undefined&&data.version!==existing.$updatedAt)
          return bad('La richiesta è stata aggiornata. Riaprila prima di salvare.',409);
        if(Object.hasOwn(data,'status')){
          if(typeof data.status!=='string'||!Object.hasOwn(insight.states,data.status))return bad('Stato non valido.');
          stored.status=data.status;
        }
        if(Object.hasOwn(data,'followUp')){
          if(data.followUp!==''&&!insight.date(data.followUp))return bad('Data promemoria non valida.');
          stored.followUp=data.followUp;
        }
        if(Object.hasOwn(data,'internalNote')){
          if(typeof data.internalNote!=='string'||data.internalNote.length>2000)return bad('Usa una nota interna fino a 2000 caratteri.');
          stored.internalNote=data.internalNote.trim();
        }
        const updated=await updateVersioned('studio-requests',itemId,{payload:JSON.stringify(stored)},
          existing.$updatedAt,'La richiesta è stata aggiornata. Riaprila prima di salvare.');
        return json(unpack(updated));
      }
      return bad('Metodo non consentito.',405);
    }

    if (part==='membri' && request.method==='POST') {
      if (access!=='owner') return bad('Invito riservato al titolare.',403);
      const data=await body(3000);
      const email=clean(data.email,254);
      const memberRole=clean(data.role,16);
      if (!['admin','editor','viewer'].includes(memberRole) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Controlla l’invito.');
      await client('/teams/'+id+'/memberships',{method:'POST',data:{email,roles:[memberRole],url:url.origin+root}});
      return json({},201);
    }

    if (part!=='campagne') return bad('Pagina non trovata.',404);
    if (!itemId && request.method==='GET') {
      const offset=url.searchParams.get('after');
      if (offset && !safeID(offset)) return bad('Pagina non valida.');
      const {rows}=await system(row('studio-campaigns')+query({studio:[id]},10,offset));
      return json(rows.map(record=>{
        const {title,status,updatedAt,id:campaign,input,legacy}=unpack(record);
        return {id:campaign,title,status,updatedAt,channel:input?.channel??legacy?.channel??'',editorialDate:input?.editorialDate??legacy?.editorial_date??''};
      }));
    }
    if (!itemId) return bad('Specifica la campagna.',400);
    const existing=await get('studio-campaigns',itemId);
    if (existing && existing.studio!==id) return bad('Campagna non trovata.',404);
    if (request.method==='GET') return existing ? json(unpack(existing)) : bad('Campagna non trovata.',404);
    if (request.method!=='PUT') return bad('Metodo non consentito.',405);
    if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
    const input=await body();
    const current=existing ? unpack(existing) : null;
    if ((current?.updatedAt??null)!==(input.version??null)) return bad('La campagna è cambiata. Riaprila prima di salvare.',409);
    if (input.status && !draftStatus.includes(input.status)) return bad('Stato non valido.');
    const status=input.status||'draft';
    if ((status!=='draft' || current?.status==='published') && !['owner','admin'].includes(access)) {
      return bad('Pubblicazione riservata a titolari e amministratori.',403);
    }
    const item=status==='archived' && existing
      ? {...JSON.parse(existing.payload),status}
      : {...(current ? {legacy:current.legacy,startsAt:current.startsAt,endsAt:current.endsAt} : {}),...campaignInput(input),status};
    const payload={payload:JSON.stringify(item)};
    const saved=existing ? await updateVersioned('studio-campaigns',itemId,payload,current.updatedAt,'La campagna è cambiata. Riaprila prima di salvare.') : await add('studio-campaigns',itemId,{studio:id,...payload});
    return json(unpack(saved),existing ? 200 : 201);
  } catch (error) {
    if (error instanceof NativeError && error.status<500) return bad(error.message,error.status);
    return bad('Servizio temporaneamente non disponibile. Riprova tra poco.',503);
  }
}

async function role(client,id,user,forceOwner=false) {
  let membership;
  try {
    ({memberships:membership}=await client('/teams/'+id+'/memberships'+query({userId:[user]},2)));
  } catch (error) {
    if (error.status===404 || error.status===401) throw new NativeError(403,'Azienda non accessibile.');
    throw error;
  }
  const member=membership.find(item=>item.userId===user && item.confirm);
  const found=['owner','admin','editor','viewer'].find(value=>member?.roles.includes(value));
  if (!found || (forceOwner && found!=='owner')) throw new NativeError(403,'Azienda non accessibile.');
  return found;
}

function publicCampaign(item,source) {
  const engine=offerEngine();
  const price=item.input.price ? engine.build(item.input).price : null;
  const media=root+'campagna/'+item.id+'/immagine.jpg';
  const formAction=root+'campagna/'+item.id+'/richiesta'+(source==='direct'?'':'?canale='+source);
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(item.title)}</title><link rel="stylesheet" href="${root}studio.css"><body class="public studio-app"><main><p class="eyebrow">${escape(item.input.brand)}</p><h1>${escape(item.title)}</h1>${item.image?`<img src="${media}" alt="">`:''}<p class="campaign-copy">${escape(item.copy)}</p>${price===null?'':`<p><strong>Prezzo totale ${escape(engine.euro(price))}</strong></p>`}<p>${escape(item.input.period)} ${escape(item.input.conditions)}</p>${item.booking?`<form id="request-form" action="${formAction}"><h2>Chiedi disponibilità</h2><label>Nome<input name="name" required maxlength="100"></label><label>Email<input name="email" type="email" required maxlength="254"></label><label>Dettagli della richiesta<textarea name="note" maxlength="800"></textarea></label><div hidden><input name="website" tabindex="-1" autocomplete="off"></div><label class="inline"><input name="consent" type="checkbox" required> Autorizzo l’uso dei dati per rispondere a questa richiesta.</label><button>Invia richiesta</button><p id="public-status" role="status"></p></form><script src="${root}studio.js" defer></script>`:''}</main></body></html>`,{headers:htmlHeaders});
}

function campaignIndex(name,items) {
  const title=name||'Campagne attive';
  const cards=items.map(item=>`<article id="campagna-${escape(item.id)}" class="card"><h2><a href="${root}campagna/${escape(item.id)}">${escape(item.title)}</a></h2>${item.image?`<img src="${root}campagna/${escape(item.id)}/immagine.jpg" alt="">`:''}<p class="campaign-copy">${escape(item.copy)}</p></article>`).join('');
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · Studio55</title><link rel="stylesheet" href="${root}studio.css"><body class="public studio-app"><main><h1>${escape(title)}</h1>${cards||'<p>Nessuna campagna attiva.</p>'}</main></body></html>`,{headers:htmlHeaders});
}

async function booking(item,studio,data,source,add) {
  const name=clean(data.name,100);
  const email=clean(data.email,254).toLowerCase();
  if (data.website) return json({message:'Richiesta ricevuta.'},201);
  if (!data.consent || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Inserisci nome, email e consenso.');
  const id=createHash('sha256').update(item.id+':'+email+':'+new Date().toISOString().slice(0,10)).digest('hex').slice(0,36);
  try {
    await add('studio-requests',id,{studio,payload:JSON.stringify({campaign:item.title,campaignId:item.id,source,name,email,note:clean(data.note,800),date:new Date().toISOString(),status:'new',consent:true})});
  } catch (error) {
    if (error.status!==409) throw error;
  }
  return json({message:'Richiesta ricevuta. L’azienda ti risponderà via email.'},201);
}
