import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { NativeError } from './native-error.mjs';
import { supabaseBackend } from './supabase-backend.mjs';
import { d1Backend, sendEmail } from './d1-backend.mjs';
import { protectedHTML } from './studio-csp.mjs';
import { boundedText } from './request-body.mjs';
import { businessBrowser } from './business-browser.mjs';
import { businessWorkspace } from './business-workspace.mjs';
import { bookingInsights } from './booking-insights.mjs';
import { offerEngine } from './offer.mjs';
import { campaignGraphics } from './campaign-graphics.mjs';
import { brandSources } from './brand-sources.mjs';
import { campaignProfiles } from './campaign-profiles.mjs';
import { extractCatalogText, inspectPublicSource } from './public-source-reader.mjs';
import { sourceBrowser } from './source-browser.mjs';
import { offlineStudio } from './offline.mjs';
import { nativeBrowser } from './studio-native-browser.mjs';
import { marketingPlan } from './marketing-plan.mjs';
import { marketingBrowser } from './marketing-browser.mjs';
import { aiBrowser, generateLocalAI } from './native-ai-browser.mjs';
import { kiloClientDocument, rewriteKilo } from './native-kilo.mjs';
import { aiProfiles, aiSettings, rewriteOnline } from './native-ai.mjs';
import { workspaceBackup } from './workspace-backup.mjs';
import { imageProviders } from './image-providers.mjs';
import { catalogImport } from './catalog-import.mjs';
import { catalogImportBrowser } from './catalog-import-browser.mjs';
import { catalogReaderAsset } from './catalog-readers.mjs';
import { canonicalOrigin } from './canonical.mjs';
import { clearDiagnostics, listDiagnostics } from './studio-diagnostics.mjs';
import { incrementAnalytics, campaignAnalyticsSummary, workspaceAnalyticsSummary, campaignTotalsMap, clearCampaignAnalytics } from './studio-analytics.mjs';

const root='/laboratorio/';
const insight=bookingInsights();
const business=businessWorkspace();
const sources=brandSources();
const profiles=campaignProfiles(sources.config);
const backup=workspaceBackup(sources.config,profiles.portable);
const graphics=campaignGraphics();
const catalogParser=catalogImport();
const sharedHeaders={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
let html='',css='';
export function setStudioAssets(assets={}){
  if(typeof assets.html==='string')html=assets.html;
  if(typeof assets.css==='string')css=assets.css;
}
try{
  const { readFile }=await import('node:fs/promises');
  html=await readFile(new URL('./studio-native.html',import.meta.url),'utf8');
  css=await readFile(new URL('./studio-native.css',import.meta.url),'utf8');
}catch(error){
  if(typeof WebSocketPair==='undefined')throw error;
}
const js=`(()=>{const __name=value=>value;return (${nativeBrowser.toString()})(${offerEngine.toString()},(${campaignGraphics.toString()})(),${offlineStudio.toString()},${marketingBrowser.toString()},(${marketingPlan.toString()})(),(${imageProviders.toString()})(),${aiBrowser.toString()},${generateLocalAI.toString()},(${bookingInsights.toString()})(),(${businessWorkspace.toString()})(),${businessBrowser.toString()},${workspaceBackup.toString()},(${brandSources.toString()})(),${sourceBrowser.toString()},${campaignProfiles.toString()},(${catalogImport.toString()})(),${catalogImportBrowser.toString()});})();`;
const htmlHeaders={...sharedHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':protectedHTML};
const fingerprint=item=>createHash('sha256').update(JSON.stringify([
  item.input,item.mode,item.title,item.copy,item.image,item.booking,item.startsAt??null,item.endsAt??null,item.compare===true,...(item.launch?[item.launch]:[])
])).digest('hex');
const validReview=item=>item.review?.fingerprint===fingerprint(item)?item.review.state:'';
const reviewState=item=>validReview(item)||(item.review?'stale':'');
function validateLaunch(item,config){
  const missing=business.checklist(item,config).filter(check=>!check.ready);
  if(missing.length)throw new NativeError(409,'Completa i controlli di lancio: '+missing.map(check=>check.label).join(', ')+'.');
}
function newReview(item,state,actor,note) {
  const history=[...(item.review?.history??[]),{state,by:actor.name||actor.$id,at:new Date().toISOString(),note:clean(note,800)}].slice(-30);
  return {state,fingerprint:fingerprint(item),history,
    submitter:state==='pending'?actor.$id:item.review?.submitter,
    ...(state==='approved'?{approver:actor.$id}:{})};
}
const reviewRecord=(item,config,user)=>({id:item.id,title:item.title,copy:item.copy,image:item.image,booking:item.booking,
  startsAt:item.startsAt,endsAt:item.endsAt,compare:item.compare===true,conditions:item.input?.conditions,
  price:item.input?.price??'',catalogRef:item.input?.catalogRef,updatedAt:item.updatedAt,review:item.review?.history??[],state:reviewState(item),checks:business.checklist(item,config),
  separateReviewerNeeded:config.separateApproval&&(!item.review?.submitter||item.review.submitter===user),
  alternatives:item.compare?comparison(item):[]});
function comparison(item){
  return offerEngine().build(item.input,business.profile(item.industry)).variants.filter(variant=>['experience','savings'].includes(variant.id));
}
const draftStatus = ['draft','published','archived'];
const db='/tablesdb/studio55-mirror/tables/';
const cookie='__Host-studio55';
const json=(value,status=200,extra={})=>Response.json(value,{status,headers:{...sharedHeaders,...extra}});
const bad=(message,status=400)=>json({error:message},status);
let throttleKey;
const attempts=new Map();
let nextSweep=0;
function retryAfter(scope,subject,limit,seconds) {
  const now=Date.now();
  if(now>=nextSweep){
    for(const [key,entry] of attempts)if(entry.expires<=now)attempts.delete(key);
    nextSweep=now+60_000;
  }
  const key=createHmac('sha256',throttleKey??=randomBytes(32)).update(JSON.stringify([scope,subject])).digest('hex');
  let entry=attempts.get(key);
  if(!entry||entry.expires<=now){
    if(!entry&&attempts.size>=8192)return 60;
    entry={count:0,expires:now+seconds*1000};
    attempts.set(key,entry);
  }
  if(entry.count>=limit)return Math.ceil((entry.expires-now)/1000);
  entry.count++;
  return 0;
}
const throttled=seconds=>json({error:'Troppi tentativi. Riprova tra poco.'},429,{'retry-after':String(seconds)});
const safeID=value=>typeof value==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(value);
const clean=(value,max)=>typeof value==='string' ? value.trim().slice(0,max) : '';
const escape=value=>String(value??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[c]);
const query=(filters,limit=100,cursor,latest=false,offset=0)=>'?' + new URLSearchParams([
  ...Object.entries(filters).map(([attribute,values])=>['queries[]',JSON.stringify({method:'equal',attribute,values})]),
  ['queries[]',JSON.stringify({method:'limit',values:[limit]})],
  ...(latest ? [['queries[]',JSON.stringify({method:'orderDesc',attribute:'$createdAt'})]] : []),
  ...(offset ? [['queries[]',JSON.stringify({method:'offset',values:[offset]})]] : []),
  ...(cursor ? [['queries[]',JSON.stringify({method:'cursorAfter',values:[cursor]})]] : [])
]);
const row=(table,id)=>db+table+'/rows'+(id ? '/'+id : '');
const unpack=value=>({...JSON.parse(value.payload),id:value.$id,updatedAt:value.$updatedAt});
const editorial = {tasks:120,content_assets:120,prompts:100};
const activePublished=(item,now=Date.now())=>item?.status==='published' &&
  (!item.startsAt||Date.parse(item.startsAt)<=now) && (!item.endsAt||Date.parse(item.endsAt)>now);
const profileRole=id=>'s-'+createHash('sha256').update(id).digest('hex').slice(0,32);
const allowedProfiles=(roles,info)=>roles.includes('profile-scoped')
  ? (info.profiles??[]).filter(profile=>roles.includes(profileRole(profile.id))).map(profile=>profile.id):null;
function memberRoles(role,scope,info){
  if(role==='owner'||!Object.hasOwn(business.roles,role))throw new NativeError(400,'Ruolo non valido.');
  if(scope===null)return [role];
  if(!Array.isArray(scope)||scope.length>8||new Set(scope).size!==scope.length||
    scope.some(id=>!profiles.find(info,id))||role==='admin')throw new NativeError(400,'Seleziona profili validi per questo ruolo.');
  return [role,'profile-scoped',...scope.map(profileRole)];
}

const sessionCookie=(value,seconds)=>`${cookie}=${encodeURIComponent(value)}; Max-Age=${seconds}; Path=/; Secure; HttpOnly; SameSite=Lax`;

function studioBackend(bindings,runtime,options){
  if(bindings.DB)return d1Backend(bindings,options);
  if(bindings.SUPABASE_URL&&bindings.SUPABASE_SERVICE_KEY)return supabaseBackend(bindings,options);
  return appwrite(bindings,runtime,options.session,options.jwt,options.diagnostics);
}

function appwrite(bindings,runtime,session,jwt,diagnostics) {
  const endpoint=bindings.APPWRITE_FUNCTION_API_ENDPOINT;
  const project=bindings.APPWRITE_FUNCTION_PROJECT_ID;
  if (!endpoint || !project) throw new NativeError(503,'Servizio Appwrite non disponibile.');
  return async (path,{method='GET',data,admin=false,missing=false}={})=>{
    if (admin && !runtime) throw new NativeError(503,'Configurazione del server incompleta.');
    const headers={'X-Appwrite-Project':project,'content-type':'application/json'};
    if (admin) headers['X-Appwrite-Key']=runtime;
    else if (jwt) headers['X-Appwrite-JWT']=jwt;
    else if (session) headers['X-Appwrite-Session']=session;
    const dependency=path.startsWith('/tablesdb/')?'tables':/^\/(account|teams)\b/.test(path)?'auth':'other';
    const fail=status=>diagnostics?.dependencyFailure(dependency,status);
    let response;
    try {
      response=await fetch(endpoint.replace(/\/$/,'')+path,{method,headers,
        body:data===undefined ? undefined : JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(8500)});
    } catch (error) {
      fail();
      throw error;
    }
    if (missing && response.status===404) return null;
    if (!response.ok) {
      const messages={400:'Controlla i dati inseriti.',401:'Accesso o credenziali non validi.',403:'Permessi insufficienti.',
        404:'Elemento non trovato.',409:'Dati già presenti o aggiornati altrove.',429:'Limite temporaneo raggiunto. Riprova più tardi.'};
      if(response.status>=500||response.status===429)fail(response.status);
      throw new NativeError(response.status,messages[response.status] || 'Servizio Appwrite temporaneamente non disponibile.');
    }
    return response.status===204 ? null : response.json();
  };
}

function assets(path, revision, origin) {
  if (path===root+'oauth/kilo-client.json') return json(kiloClientDocument(origin),200,{'cache-control':'public, max-age=300'});
  if (path===root) return new Response(html,{headers:htmlHeaders});
  if (path===root+'studio.js') return new Response(js.replace(/(['"])__STUDIO55_REVISION__\1/,JSON.stringify(String(revision))),{headers:{...sharedHeaders,'content-type':'application/javascript; charset=utf-8'}});
  if (path===root+'studio.css') return new Response(css,{headers:{...sharedHeaders,'content-type':'text/css; charset=utf-8'}});
  if (path===root+'manifest.webmanifest') return json({
    name:'Studio55',short_name:'Studio55',description:'Marketing AI Platform',id:root,start_url:root,scope:root,
    display:'standalone',background_color:'#f4f3eb',theme_color:'#142e2b',
    icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'}]
  });
  if (path===root+'sw.js') return new Response(`
const revision = ${JSON.stringify(revision)};
const key = ${JSON.stringify('studio55-native-'+revision)};
const files = ${JSON.stringify([root,root+'studio.js',root+'studio.css',root+'manifest.webmanifest'])};
self.addEventListener('install', e=>e.waitUntil((async()=>{const cache=await caches.open(key);await cache.addAll(files);await self.skipWaiting();})()));
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  await self.clients.claim();
  const previous=(await caches.keys()).filter(name=>name.startsWith('studio55-native-')&&name!==key);
  if(previous.length){
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of clients)client.postMessage({type:'studio55-update-ready',revision,cache:key,previous});
  }
})()));
self.addEventListener('fetch', e=>{const url=new URL(e.request.url);if(e.request.method==='GET'&&url.origin===self.location.origin&&!url.search&&files.includes(url.pathname))e.respondWith((async()=>{try{return await fetch(e.request);}catch{return (await caches.open(key)).match(url.pathname);}})());});
`,{headers:{...sharedHeaders,'content-type':'application/javascript; charset=utf-8'}});
}

function campaignInput(data,industry) {
  const input={};
  for (const [name,max] of Object.entries({offer:120,brand:80,benefit:560,audience:120,period:120,conditions:800,
    goal:16,price:16,list:16,floor:16,cost:16,margin:16,channel:16,editorialDate:10,startsDate:10,endsDate:10})) input[name]=clean(data.input?.[name],max);
  input.comparable=data.input?.comparable===true;
  if(data.input?.catalogRef && typeof data.input.catalogRef==='string')input.catalogRef=clean(data.input.catalogRef,160);

  if(Array.isArray(data.input?.custom)){
    input.custom=data.input.custom.slice(0,3).map((field,index)=>({slot:index,label:clean(field?.label,60),value:clean(field?.value,180)}));
  }
  if (input.channel && !['instagram','facebook','whatsapp','email','google','web'].includes(input.channel)) throw new NativeError(400,'Canale non valido.');
  for(const name of ['editorialDate','startsDate','endsDate']) {
    const value=input[name];
    if(value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0,10)!==value))throw new NativeError(400,'Controlla le date della campagna.');
  }
  if(input.startsDate && input.endsDate && input.startsDate>input.endsDate)
    throw new NativeError(400,'La fine della pubblicazione precede l’inizio.');
  let offer;
  try { offer=offerEngine().build(input,business.profile(industry)); }
  catch (error) { throw new NativeError(400,error.message); }
  if(data.compare===true && (offer.saving===null||data.booking!==true))
    throw new NativeError(400,'Per confrontare esperienza e risparmio servono uno sconto verificato e il modulo richieste.');
  const selection=offer.variants.find(item=>item.id===data.mode) ?? offer.variants[0];
  const title=clean(data.title,120)||selection.headline;
  const copy=clean(data.copy,4000)||selection.body;
  const image=data.image??'';
  if (typeof image!=='string' || (image && (image.length>350000 || !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(image)))) {
    throw new NativeError(400,'La grafica allegata deve essere un JPEG compresso.');
  }
  let creative;
  if(Object.hasOwn(data,'creative')){
    if(!data.creative||typeof data.creative!=='object'||Array.isArray(data.creative))throw new NativeError(400,'Composizione non valida.');
    try {creative=graphics.normalize(data.creative);}
    catch(error){throw new NativeError(400,error.message);}
  }
  let motion;
  if(Object.hasOwn(data,'motion')){
    if(!data.motion||typeof data.motion!=='object'||Array.isArray(data.motion))throw new NativeError(400,'Animazione non valida.');
    motion=graphics.motion(data.motion);
  }
  const schedule=Object.hasOwn(data.input??{},'startsDate') || Object.hasOwn(data.input??{},'endsDate');
  const dates=schedule?{
    startsAt:input.startsDate?new Date(input.startsDate).toISOString():null,
    endsAt:input.endsDate?new Date(Date.parse(input.endsDate)+86400000).toISOString():null
  }:{};
  // Legacy calls may preserve a pre-existing window.
  if(!schedule){delete input.startsDate;delete input.endsDate;}
  const checks=business.selectChecks(data.launch?.checks);
  const confirmed=business.selectChecks(data.launch?.confirmed);
  const launch=checks.length||confirmed.length?{checks,confirmed}:null;
  return {input,mode:selection.id,title,copy,image,...(creative?{creative}:{}),...(motion?{motion}:{}),booking:data.booking===true,
    ...(data.compare===true?{compare:true}:{}),...(launch?{launch}:{}),...dates};
}

export async function nativeStudio(request,bindings,runtimeKey,jwt,diagnostics) {
  const url=new URL(request.url);
  const path=url.pathname;
  if (request.method==='HEAD' && (path===root.slice(0,-1) || path.startsWith(root))) {
    const response=await nativeStudio(new Request(request.url,{headers:request.headers}),bindings,runtimeKey,jwt,diagnostics);
    return new Response(null,{status:response.status,headers:response.headers});
  }
  try {
    if (path==='/laboratorio') return Response.redirect(url.origin+root,308);
    if (!path.startsWith(root)) return null;
    if (request.method==='GET') {
      if(path.startsWith(root+'lettori/')) {
        const reader=await catalogReaderAsset(path.slice((root+'lettori/').length));
        if(reader)return new Response(reader,{headers:{...sharedHeaders,'content-type':'application/javascript; charset=utf-8'}});
      }
      const asset=assets(path,bindings.APP_REVISION||'local',url.origin);
      if (asset) return asset;
    }
    const publicAlias=/^p\/([a-z0-9][a-z0-9-]{2,28})$/.exec(path.slice(root.length))?.[1];
    const publicProfile=/^sede\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,35})\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,35})$/.exec(path.slice(root.length));
    const newsletter=/^iscrizione\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,35})(?:\/(conferma|disiscrizione))?$/.exec(path.slice(root.length));
    const eventPath=path.slice(root.length)==='eventi';
    const match=/^campagna\/([a-zA-Z0-9_-]{1,36})(\/immagine\.jpg|\/richiesta)?$/.exec(path.slice(root.length));
    const action=path.startsWith(root+'api/') ? path.slice((root+'api/').length).split('/') : [];
    if (!match && !action.length && !publicAlias && !publicProfile && !newsletter && !eventPath) return bad('Pagina non trovata.',404);
    if (request.method!=='GET' && request.headers.get('origin')!==url.origin) return bad('Origine non autorizzata.',403);
    const token=request.headers.get('cookie')?.split(';').map(value=>value.trim()).find(value=>value.startsWith(cookie+'='))?.slice(cookie.length+1);
    const client=studioBackend(bindings,runtimeKey,{session:token && decodeURIComponent(token),jwt,diagnostics});
    const system=(path,options={})=>client(path,{...options,admin:true});
    const get=async (table,id)=>system(row(table,id),{missing:true});
    const add=(table,id,data)=>system(row(table),{method:'POST',data:{rowId:id,data,permissions:[]}});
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
    async function saveContactRow(studioId,contactId,payload) {
      const existing=await get('studio-contacts',contactId);
      if(existing && existing.studio===studioId)
        return await system(row('studio-contacts',contactId),{method:'PATCH',data:{data:{payload:JSON.stringify(payload)}}});
      try { return await add('studio-contacts',contactId,{studio:studioId,payload:JSON.stringify(payload)}); }
      catch(error) {
        if(error.status!==409)throw error;
        return await system(row('studio-contacts',contactId),{method:'PATCH',data:{data:{payload:JSON.stringify(payload)}}});
      }
    }
    const trackAnalytics=(type,event)=>{
      if(!bindings?.DB)return Promise.resolve();
      return incrementAnalytics(bindings.DB,{...event,type}).catch(()=>{});
    };
    if (eventPath) {
      if(request.method!=='POST')return bad('Metodo non consentito.',405);
      const data=await body(1200);
      if(data.tipo!=='clic'||!safeID(data.campagna))return json({ok:true},202);
      const stored=await get('studio-campaigns',data.campagna);
      const item=stored&&unpack(stored);
      if(!stored||!activePublished(item))return json({ok:true},202);
      const channel=insight.source(data.canale);
      const variant=item.compare&&['experience','savings'].includes(data.variante)?data.variante:'';
      await trackAnalytics('clicks',{studio:stored.studio,campaignId:item.id,profileId:item.profileId??'',channel,variant});
      return json({ok:true},202);
    }

    if (publicProfile && request.method==='GET') {
      const [,studio,profileId]=publicProfile;
      const workspace=await get('studio-workspaces',studio);
      const profile=workspace&&profiles.find(unpack(workspace),profileId);
      if(profile?.publicPage!==true)return bad('Pagina non trovata.',404);
      const page=url.searchParams.get('pagina')??'1';
      if(!/^[1-9]\d?$/.test(page))return bad('Pagina non trovata.',404);
      const number=Number(page),limit=100;
      const {rows}=await system(row('studio-campaigns')+query({studio:[studio]},limit,null,true,(number-1)*limit));
      if(!rows.length&&number>1)return bad('Pagina non trovata.',404);
      const items=rows.map(unpack).filter(item=>item.profileId===profileId&&activePublished(item));
      const source=insight.source(url.searchParams.get('canale'));
      const response=profileIndex(profile.name,items,path,number,rows.length===limit&&number<99,source,canonicalOrigin+path,profileId);
      await trackAnalytics('views',{studio,campaignId:'',profileId,channel:source,variant:''});
      return response;
    }
    if (publicAlias && request.method==='GET') {
      const row=await get('studio-workspaces','legacy-'+publicAlias);
      const alias=row && unpack(row);
      if (!alias || !safeID(alias.teamId)) return bad('Pagina non trovata.',404);
      const {rows}=await system(db+'studio-campaigns/rows'+query({studio:[alias.teamId]},100));
      const items=rows.map(unpack).filter(item=>!item.profileId&&activePublished(item));
      return campaignIndex(alias.name,items,canonicalOrigin+root+'p/'+encodeURIComponent(publicAlias),insight.source(url.searchParams.get('canale')));
    }
    if (newsletter) {
      const [,publicId,newsletterAction]=newsletter;
      const resolved=await newsletterWorkspace(get,publicId);
      if(!resolved)return bad('Pagina non trovata.',404);
      const {studioId,info}=resolved;
      if(request.method==='GET'&&!newsletterAction)return newsletterPage(studioId,info);
      if(request.method==='POST'&&!newsletterAction){
        const data=await body(4000);
        const message='Grazie! Controlla la tua email per confermare l’iscrizione.';
        if(data.website)return json({message},201);
        const name=contactName(data.name);
        const email=contactEmail(data.email);
        if(data.consent!==true||!name||!validContactEmail(email))return bad('Inserisci nome, email e consenso.');
        const delay=retryAfter('newsletter',[studioId,email],8,600);
        if(delay)return throttled(delay);
        const contactId=contactID(studioId,email);
        const existingRow=await get('studio-contacts',contactId);
        const existing=existingRow&&existingRow.studio===studioId?parseContactRow(existingRow):null;
        const confirmed=Boolean(existing&&!existing.deleted&&existing.status==='concesso');
        const token=randomBytes(32).toString('hex');
        const confirmToken=randomBytes(32).toString('hex');
        const payload=confirmed
          ? {...existing,email,name,status:'concesso',source:existing.source||'campagna',token,confirmToken}
          : {email,name,status:'in attesa',source:'campagna',date:new Date().toISOString(),token,confirmToken};
        await saveContactRow(studioId,contactId,payload);
        const company=contactCompany(info);
        const base=canonicalOrigin+root+'iscrizione/'+encodeURIComponent(studioId);
        const confirmUrl=base+'/conferma?c='+contactId+'&t='+confirmToken;
        const unsubscribeUrl=base+'/disiscrizione?c='+contactId+'&t='+token;
        await sendEmail(bindings,email,company+' · conferma iscrizione newsletter',
          'Ciao '+name+',\n\nconferma la tua iscrizione alla newsletter di '+company+':\n'+confirmUrl+
          '\n\nSe non vuoi più ricevere messaggi, disiscriviti qui:\n'+unsubscribeUrl);
        return json({message},201);
      }
      if(request.method==='GET'&&(newsletterAction==='conferma'||newsletterAction==='disiscrizione')){
        const contactId=url.searchParams.get('c')??'';
        const token=url.searchParams.get('t')??'';
        const invalid=()=>newsletterResultPage(studioId,info,404,'Collegamento non valido','Il collegamento non è valido o non è più attivo.');
        if(!/^[a-f0-9]{32}$/.test(contactId)||!/^[a-f0-9]{64}$/.test(token))return invalid();
        const row=await get('studio-contacts',contactId);
        const contact=row&&row.studio===studioId?parseContactRow(row):null;
        if(!contact)return invalid();
        if(newsletterAction==='conferma'){
          if(contact.confirmToken!==token)return invalid();
          const updated={...contact,email:contact.email,name:contact.name||contact.email,status:'concesso',confirmedAt:contact.confirmedAt??new Date().toISOString()};
          delete updated.deleted;
          await saveContactRow(studioId,contactId,updated);
          return newsletterResultPage(studioId,info,200,'Iscrizione confermata','La tua iscrizione alla newsletter è confermata.');
        }
        if(contact.token!==token)return invalid();
        const updated={...contact,status:'revocato',unsubscribedAt:new Date().toISOString()};
        await saveContactRow(studioId,contactId,updated);
        return newsletterResultPage(studioId,info,200,'Disiscrizione completata','Non riceverai più la newsletter. Il tuo indirizzo è stato aggiunto alla lista di soppressione.');
      }
      return bad('Operazione non disponibile.',404);
    }
    if (match) {
      const [,id,part]=match;
      const data=await get('studio-campaigns',id);
      const item=data && unpack(data);
      if (!activePublished(item)) return bad('Campagna non disponibile.',404);
      if (part==='/immagine.jpg' && request.method==='GET' && item.image) {
        return new Response(Buffer.from(item.image,'base64'),{headers:{...sharedHeaders,'content-type':'image/jpeg'}});
      }
      const variant=item.compare?comparison(item).find(value=>value.id===url.searchParams.get('variante')):null;
      const submitting=part==='/richiesta'&&item.booking&&request.method==='POST';
      if(submitting){
        const delay=retryAfter('booking-campaign',id,90,60);
        if(delay)return throttled(delay);
      }
      if(submitting||!part&&request.method==='GET'){
        const workspace=item.booking&&await get('studio-workspaces',data.studio);
        const workspaceInfo=workspace&&unpack(workspace);
        const notice=workspaceInfo?.requestNotice;
        const disclosure=bookingDisclosure(notice);
        const source=insight.source(url.searchParams.get('canale'));
        if(submitting)return booking(item,data.studio,await body(6000),source,variant?.id,disclosure,add,
          {alert:workspaceInfo?.requestAlert,send:(to,subject,text)=>sendEmail(bindings,to,subject,text),
            onCreated:()=>trackAnalytics('submissions',{studio:data.studio,campaignId:item.id,profileId:item.profileId??'',channel:source,variant:variant?.id??''})});
        await trackAnalytics('views',{studio:data.studio,campaignId:item.id,profileId:item.profileId??'',channel:source,variant:variant?.id??''});
        return publicCampaign(item,source,variant,disclosure);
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
          const delay=retryAfter('recovery',email,4,300);
          if(delay)return throttled(delay);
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
      if (!['register','login'].includes(id)) return bad('Operazione non disponibile.',404);
      const delay=retryAfter('sign-in',email,8,300);
      if(delay)return throttled(delay);
      if (id==='register') await client('/account',{method:'POST',data:{userId:randomUUID(),email,password,name:clean(data.name,80)}});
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
    if (group==='me' && id==='sessioni' && !part) {
      if (request.method==='GET') return json(await client('/account/sessions'));
      if (request.method==='DELETE') return json(await client('/account/sessions/others',{method:'DELETE'}));
      return bad('Metodo non consentito.',405);
    }
    if (group==='me' && request.method==='GET' && !id) return json({id:account.$id,name:account.name,email:account.email});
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
      if (current) {
        if((await teamMembership(client,input.id,account.$id)).role!=='owner')return bad('Azienda non accessibile.',403);
      }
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
    const membership=await teamMembership(client,id,account.$id);
    const access=membership.role;
    const info=unpack(workspace);
    const config=business.workspaceConfig(info);
    const manager=business.managers.includes(access);
    const assigned=manager?null:allowedProfiles(membership.roles,info);
    const allowed=profileId=>assigned===null||assigned.includes(profileId);
    const scoped=assigned!==null;
    const matchesProfile=profileId=>profileId?item=>item.profileId===profileId:undefined;
    const validProfile=profileId=>!profileId||(allowed(profileId)&&profiles.find(info,profileId));
    function visibleWorkspace(value){
      const {requestAlert,...rest}=value;
      const {id,name,sector,updatedAt}=rest;
      const options=rest.profiles?.filter(item=>allowed(item.id))??[];
      const scope=scoped?{scoped:true,profiles:options}:{};
      if(business.limited(access))return {id,name,sector,role:access,catalog:[],business:{states:config.states},
        ...(scoped?{scoped:true,profiles:options.map(({id,name})=>({id,name}))}:{})};
      if(!scoped)return {...rest,role:access,...(manager&&requestAlert?{requestAlert}:{})};
      return {id,name,sector,updatedAt,role:access,...scope,brand:rest.brand,inspiration:rest.inspiration,
        catalog:options.some(item=>!Array.isArray(item.catalog))?rest.catalog:[],
        business:{...rest.business,recipes:[]}};
    }
    async function visibleRows(table,limit,after,latest,accept){
      const items=[];
      let next=after;
      const batches=scoped||accept?3:1;
      for(let page=0;page<batches;page++){
        const {rows}=await system(row(table)+query({studio:[id]},limit,next,latest));
        for(const [index,value] of rows.entries()){
          const item=unpack(value);
          if(!allowed(item.profileId)||(accept&&!accept(item)))continue;
          items.push(item);
          if(items.length===limit){
            return {items,next:index+1<rows.length||rows.length===limit?value.$id:null};
          }
        }
        if(rows.length<limit)return {items,next:null};
        const cursor=rows.at(-1).$id;
        if(cursor===next)throw new NativeError(503,'Paginazione temporaneamente non disponibile.');
        next=cursor;
      }
      return {items,next};
    }
    async function workspaceRows(table){
      const items=[];
      let after=null;
      for(let page=0;page<50;page++){
        const {rows}=await system(row(table)+query({studio:[id]},100,after));
        for(const value of rows)items.push(value);
        if(rows.length<100)break;
        const cursor=rows.at(-1).$id;
        if(cursor===after)break;
        after=cursor;
      }
      return items;
    }
    if(!part && request.method==='GET')return json(visibleWorkspace(info));
    if(scoped&&['archivio','impostazioni-backup'].includes(part))return bad('Sezione aziendale riservata.',403);
    if(part==='panoramica' && request.method==='GET'){
      const today=url.searchParams.get('oggi')==='1';
      const profileId=today?url.searchParams.get('profilo'):null;
      if(!validProfile(profileId))return bad('Profilo non disponibile.',404);
      const inProfile=matchesProfile(profileId);
      const reviewable=access==='approver'?item=>(!inProfile||inProfile(item))&&item.status==='draft'&&validReview(item)==='pending':inProfile;
      const [campaigns,requests]=await Promise.all([
        access!=='operator'?visibleRows('studio-campaigns',50,null,true,reviewable):{items:[]},
        business.operators.includes(access)?visibleRows('studio-requests',50,null,true,inProfile):{items:[]}
      ]);
      const visible=campaigns.items;
      const draft=today&&!business.limited(access)?visible.filter(item=>item.status==='draft')
        .sort((a,b)=>String(b.updatedAt??'').localeCompare(String(a.updatedAt??'')))[0]:null;
      return json({role:access,
        ...(draft?{resume:{id:draft.id,title:draft.title,profileName:draft.profileName,hasImage:Boolean(draft.image)}}:{}),
        review:visible.filter(item=>item.status==='draft'&&validReview(item)==='pending').length,
        approved:visible.filter(item=>item.status==='draft'&&validReview(item)==='approved').length,
        drafts:access==='approver'?null:visible.filter(item=>item.status==='draft').length,
        expiring:visible.filter(item=>activePublished(item)&&item.endsAt&&Date.parse(item.endsAt)<=Date.now()+604800000).length,
        unassigned:business.operators.includes(access)?requests.items.filter(item=>!item.assignee&&['new','replied'].includes(item.status)).length:null,
        partial:Boolean(campaigns.next||requests.next),campaignsPartial:Boolean(campaigns.next),requestsPartial:Boolean(requests.next)});
    }
    if(part==='informativa-richieste'&&request.method==='PUT'){
      if(!manager)return bad('Impostazioni riservate al titolare o all’amministratore.',403);
      const data=await body(12000);
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Riaprila prima di salvare.',409);
      let requestNotice;
      try {requestNotice=normalizeRequestNotice(data.notice);}
      catch(error){return bad(error.message);}
      const updated=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...JSON.parse(workspace.payload),requestNotice})},data.version,'L’azienda è cambiata. Riaprila prima di salvare.');
      return json({requestNotice,updatedAt:updated.$updatedAt});
    }
    if(part==='avvisi-richieste'&&!itemId&&request.method==='PUT'){
      if(!manager)return bad('Impostazioni riservate al titolare o all’amministratore.',403);
      const data=await body(3000);
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Riaprila prima di salvare.',409);
      let requestAlert;
      try {requestAlert=normalizeRequestAlert(data.alert);}
      catch(error){return bad(error.message);}
      if(!accountEmails(account).includes(requestAlert.email))return bad('Scegli l’indirizzo email dell’account.');
      const updated=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...JSON.parse(workspace.payload),requestAlert})},data.version,'L’azienda è cambiata. Riaprila prima di salvare.');
      return json({requestAlert,updatedAt:updated.$updatedAt});
    }
    if(part==='avvisi-richieste'&&itemId==='prova'&&request.method==='POST'){
      if(!manager)return bad('Impostazioni riservate al titolare o all’amministratore.',403);
      const data=await body(1000);
      const email=clean(data.email,254).toLowerCase();
      if(!accountEmails(account).includes(email))return bad('Scegli l’indirizzo email dell’account.');
      const result=await sendEmail(bindings,email,'Studio55 · prova avviso richieste',
        'Questo è un messaggio di prova per l’avviso delle nuove richieste di Studio55.\n\nApri Richieste: '+canonicalOrigin+root+'?pannello=richieste');
      return json({sent:Boolean(result.sent),...(!result.sent?{message:result.reason==='unconfigured'?
        'Resend non è configurato sul servizio.':'Invio di prova non riuscito. Controlla l’indirizzo o riprova.'}:{})});
    }
    if(part==='diagnostica'&&!itemId){
      if(!manager)return bad('Impostazioni riservate al titolare o all’amministratore.',403);
      const revision=/^[a-f0-9]{7,40}$/.test(bindings.APP_REVISION??'')?bindings.APP_REVISION:'local';
      if(request.method==='DELETE'){
        const cleared=bindings.DB?await clearDiagnostics(bindings.DB):0;
        return json({cleared});
      }
      if(request.method==='GET'){
        const entries=bindings.DB?await listDiagnostics(bindings.DB):[];
        return json({status:'ok',revision,entries});
      }
      return bad('Metodo non consentito.',405);
    }
    if(part==='organizzazione' && request.method==='PUT'){
      if(!manager)return bad('Impostazioni riservate al titolare o all’amministratore.',403);
      const data=await body(20000);
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Riaprila prima di salvare.',409);
      const settings=business.config(data.business??{});
      const updated=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...JSON.parse(workspace.payload),business:settings})},
        data.version,'L’azienda è cambiata. Riaprila prima di salvare.');
      return json({business:settings,updatedAt:updated.$updatedAt});
    }
    if(part==='revisioni'){
      if(!business.editors.includes(access)&&access!=='approver')return bad('Permessi insufficienti.',403);
      const listState=item=>access==='approver'?validReview(item):reviewState(item);
      if(!itemId&&request.method==='GET'){
        const paged=url.searchParams.get('pagina')==='1';
        const after=paged?url.searchParams.get('after'):null;
        if(after&&!safeID(after))return bad('Pagina non valida.');
        const limit=paged?30:50;
        const state=paged?url.searchParams.get('stato'):null;
        if(state&&!['pending','approved','changes','stale'].includes(state))return bad('Stato revisione non valido.');
        const match=item=>item.status==='draft'&&(state?listState(item)===state:Boolean(listState(item)));
        const {items:campaigns,next}=await visibleRows('studio-campaigns',limit,after,true,match);
        const items=campaigns.map(item=>({id:item.id,title:item.title,state:listState(item)}));
        return json(paged?{items,next}:items);
      }
      if(itemId&&request.method==='GET'){
        const data=await get('studio-campaigns',itemId);
        if(!data||data.studio!==id)return bad('Campagna non trovata.',404);
        const item=unpack(data);
        if(!allowed(item.profileId)||item.status!=='draft'||!listState(item))return bad('Revisione non disponibile.',404);
        return json(reviewRecord(item,config,account.$id));
      }
      if(!itemId||request.method!=='POST')return bad('Metodo non consentito.',405);
      const data=await body(4000);
      const rowData=await get('studio-campaigns',itemId);
      if(!rowData||rowData.studio!==id)return bad('Campagna non trovata.',404);
      const item=unpack(rowData);
      if(!allowed(item.profileId))return bad('Campagna non trovata.',404);
      if(item.status!=='draft')return bad('La revisione riguarda le bozze.',409);
      if(data.version!==item.updatedAt)return bad('La campagna è cambiata. Riaprila prima di aggiornare la revisione.',409);
      const state=data.action==='submit'?'pending':data.action==='approve'?'approved':data.action==='changes'?'changes':'';
      if(!state)return bad('Azione di revisione non valida.');
      if(state==='pending'){
        if(!business.editors.includes(access))return bad('Permessi insufficienti.',403);
      }else if(!business.approvers.includes(access)||validReview(item)!=='pending')
        return bad('La bozza richiede una revisione aperta e un approvatore.',403);
      if(state==='approved'&&config.separateApproval&&(!item.review?.submitter||item.review.submitter===account.$id))
        return bad('La versione deve essere approvata da un’altra persona.',403);
      if(state==='changes'&&!clean(data.note,800))return bad('Indica le modifiche richieste.');
      if(state!=='changes')validateLaunch(item,config);
      const review=newReview(item,state,account,data.note);
      const saved=await updateVersioned('studio-campaigns',itemId,{payload:JSON.stringify({...JSON.parse(rowData.payload),review})},
        item.updatedAt,'La revisione è cambiata. Riapri la campagna.');
      return json(reviewRecord(unpack(saved),config,account.$id));
    }
    if(part==='statistiche'){
      if(!itemId&&request.method==='GET'){
        const profileId=url.searchParams.get('profilo')??'';
        if(profileId&&!validProfile(profileId))return bad('Profilo non disponibile.',404);
        return json(await workspaceAnalyticsSummary(bindings?.DB,id,{profileId,allowedProfiles:scoped?assigned:null}));
      }
      if(!itemId)return bad('Metodo non consentito.',405);
      if(request.method==='GET'){
        const stored=await get('studio-campaigns',itemId);
        const item=stored&&stored.studio===id?unpack(stored):null;
        if(!item||!allowed(item.profileId))return bad('Campagna non trovata.',404);
        return json(await campaignAnalyticsSummary(bindings?.DB,id,itemId));
      }
      if(request.method==='DELETE'){
        if(!manager)return bad('Azzeramento riservato al titolare o all’amministratore.',403);
        const stored=await get('studio-campaigns',itemId);
        const item=stored&&stored.studio===id?unpack(stored):null;
        if(!item)return bad('Campagna non trovata.',404);
        const cleared=await clearCampaignAnalytics(bindings?.DB,id,itemId);
        return json({cleared});
      }
      return bad('Metodo non consentito.',405);
    }
    if(business.limited(access)&&!(
      access==='operator'&&['richieste','responsabili'].includes(part)))return bad('Permessi insufficienti.',403);
    if(part==='profili'&&itemId&&request.method==='PUT'){
      if(!manager)return bad('Profili riservati al titolare o all’amministratore.',403);
      const data=await body(113000);
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Riaprila prima di salvare.',409);
      const current=JSON.parse(workspace.payload);
      const existing=profiles.find(info,itemId);
      const list=current.profiles??[];
      if(!existing&&list.length>=8)return bad('Puoi creare fino a otto profili per azienda.',409);
      let profile;
      try {profile=profiles.normalize(itemId,data,existing??{});}
      catch(error){return bad(error.message);}
      if(existing?.catalog?.length&&!Array.isArray(profile.catalog))
        return bad('Rimuovi le voci dal listino dedicato prima di tornare al listino condiviso.',409);
      const values=existing?list.map(item=>item.id===itemId?profile:item):[...list,profile];
      const saved=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...current,profiles:values})},
        data.version,'L’azienda è cambiata. Riaprila prima di salvare.');
      return json({profiles:values,updatedAt:saved.$updatedAt},existing?200:201);
    }

    if (part==='assistente') {
      const table='studio-ai-tasks';
      if (request.method==='GET' && !itemId) {
        const after=url.searchParams.get('after');
        if(after && !safeID(after)) return bad('Pagina non valida.');
        const profileId=url.searchParams.get('profilo');
        if(!validProfile(profileId))return bad('Profilo non disponibile.',404);
        const match=url.searchParams.has('profilo')?item=>(item.profileId||'')===profileId:undefined;
        const {items,next}=await visibleRows(table,20,after,true,match);
        return json(url.searchParams.get('pagina')==='1'?{items,next}:items);
      }
      if (!itemId || !safeID(itemId)) return bad('Identificativo attività non valido.');
      if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
      const existing=await get(table,itemId);
      if (existing && (existing.studio!==id||!allowed(unpack(existing).profileId))) return bad('Attività non trovata.',404);
      if (request.method==='DELETE' && ['owner','admin'].includes(access)) {
        if(existing) await system(row(table,itemId),{method:'DELETE'});
        return json({});
      }
      if (request.method!=='PUT') return bad('Metodo non consentito.',405);
      const data=await body(32000);
      const planner=marketingPlan();
      const profileId=data.profileId;
      if(!allowed(profileId)||(profileId&&!profiles.find(info,profileId)))return bad('Profilo non disponibile.',404);
      let payload;
      try {
        payload=JSON.stringify({brief:planner.brief(data.brief),plan:planner.read(data.plan),note:clean(data.note,600),
          ...(profileId?{profileId}:{}),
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
      if(!allowed(request.profileId))return bad('Profilo non disponibile.',404);
      const kind=request.provider==='kilo'?'kilo':'remote';
      if(!config.services.includes(kind))return bad('Motore AI disabilitato per questa azienda.',403);
      request.maxTokens=config.limit;
      return await (kind==='kilo'?rewriteKilo:rewriteOnline)(request,ai,json,bad);
    }
    if(part==='immagine-ai'){
      if(!business.editors.includes(access))return bad('Permessi insufficienti.',403);
      const profileId=url.searchParams.get('profilo');
      if(!allowed(profileId)||(profileId&&!profiles.find(info,profileId)))return bad('Profilo non disponibile.',404);
      const slot='photo:'+id+(profileId?':'+profileId:'');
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
    if(part==='fonti'){
      if(!manager)return bad('Fonti riservate al titolare o all’amministratore.',403);
      if(itemId==='analizza'&&request.method==='POST'){
        const data=await body(4000);
        try {return json(await inspectPublicSource(data.url));}
        catch(error){
          if(error.name==='TimeoutError'||error.code||error instanceof TypeError)
            return bad('La fonte non è raggiungibile. Aprila per verificarla e aggiungi una nota.',422);
          return bad(error.message,422);
        }
      }
      if(itemId||request.method!=='PUT')return bad('Metodo non consentito.',405);
      const data=await body(26000);
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Riaprila prima di salvare.',409);
      let inspiration;
      try {inspiration=sources.config(data);}
      catch(error){return bad(error.message);}
      const updated=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...JSON.parse(workspace.payload),inspiration})},
        data.version,'L’azienda è cambiata. Riaprila prima di salvare.');
      return json({inspiration,updatedAt:updated.$updatedAt});
    }
    if(part==='identita' && request.method==='PUT') {
      if(!['owner','admin'].includes(access))return bad('Impostazioni riservate al titolare o all’amministratore.',403);
      const data=await body(174000);
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Riaprila prima di salvare.',409);
      const current=JSON.parse(workspace.payload);
      let brand;
      try {brand=backup.brand(data,current.brand);}
      catch(error){return bad(error.message);}
      const updated=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...current,brand})},data.version,'L’azienda è cambiata. Riaprila prima di salvare.');
      return json({brand,updatedAt:updated.$updatedAt});
    }
    if(part==='impostazioni-backup'&&!itemId&&request.method==='PUT'){
      if(!manager)return bad('Ripristino riservato al titolare o all’amministratore.',403);
      const data=await body(1000000);
      const targets=data.settings;
      if(!targets||typeof targets!=='object'||Array.isArray(targets)||
        !Object.keys(targets).length||Object.keys(targets).some(key=>!['brand','business','inspiration','profiles'].includes(key)||
          !targets[key]||typeof targets[key]!=='object'||Array.isArray(targets[key])!==(key==='profiles')))
        return bad('Seleziona le impostazioni da ripristinare.');
      if(data.version!==workspace.$updatedAt)return bad('L’azienda è cambiata. Verifica di nuovo il backup.',409);
      const current=JSON.parse(workspace.payload);
      let plan;
      try {plan=backup.settingsPlan(current,targets,business.config);}
      catch(error){return bad(error.message);}
      if(plan.conflicts.length)return bad('La destinazione ha già impostazioni diverse. Verifica di nuovo il backup.',409);
      if(!Object.keys(plan.add).length)return json({...info,role:access});
      const saved=await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...current,...plan.add})},
        data.version,'L’azienda è cambiata. Verifica di nuovo il backup.');
      return json({...unpack(saved),role:access});
    }
    if (part==='listino' && itemId==='leggi-fonte' && request.method==='POST') {
      if(!business.editors.includes(access))return bad('Permessi insufficienti.',403);
      const {url,profileId}=await body(4000);
      if(!validProfile(profileId))return bad('Profilo non disponibile.',404);
      if(scoped&&!profiles.catalogForWrite(info,profileId))return bad('Il listino condiviso è in sola lettura.',403);
      const delay=retryAfter('catalog-source',account.$id,8,300);
      if(delay)return throttled(delay);
      try { return json(await inspectPublicSource(url,(html,source)=>({url:source.href,text:extractCatalogText(html)}))); }
      catch { return bad('La pagina pubblica non è leggibile. Scarica il listino o incolla il testo.',422); }
    }
    if (part==='listino' && !itemId && request.method==='PUT') {
      if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
      const data=await body(950000);
      if (!Array.isArray(data.catalog) || data.catalog.length>1000) return bad('Il listino supporta fino a 1000 voci.');
      const studio=unpack(workspace);
      let listProfile;
      try {listProfile=profiles.catalogForWrite(studio,data.profileId);}
      catch(error){return bad(error.message,404);}
      if(!allowed(data.profileId))return bad('Profilo non disponibile.',404);
      if(scoped&&!listProfile)return bad('Il listino condiviso può essere modificato solo da chi accede all’intera azienda.',403);
      if(listProfile&&data.catalog.length>120)return bad('Il listino del profilo supporta fino a 120 voci.');
      if (data.version!==studio.updatedAt) return bad('Il listino è cambiato. Ricaricalo prima di salvare.',409);
      const catalog=data.catalog.map(item=>{
        if (!item || !Number.isSafeInteger(item.price) || item.price<0 || item.price>999999999 || !clean(item.name,160)) {
          throw new NativeError(400,'Una voce del listino contiene un prezzo o un nome non valido.');
        }
        const name=clean(item.name,160);
        const legacy=(listProfile?.catalog??studio.catalog??[]).find(previous=>previous.name===name&&
          (item.id?previous.id===item.id:previous.price===item.price));
        let details;
        try {details=catalogParser.details(item);}
        catch(error){throw new NativeError(400,error.message);}
        return {...legacy,name,price:item.price,...details};
      });
      const current=JSON.parse(workspace.payload);
      const fields=listProfile?{profiles:current.profiles.map(item=>item.id===listProfile.id?{...item,catalog}:item)}:{catalog};
      const saved=unpack(await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...current,...fields})},
        data.version,'Il listino è cambiato. Ricaricalo prima di salvare.'));
      return json(scoped?visibleWorkspace(saved):saved);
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
      if ((data.delete || (data.done!==undefined&&!title)) && !original) return bad('Voce non trovata.',404);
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
      return json(unpack(await updateVersioned('studio-workspaces',id,{payload:JSON.stringify({...current,archive:{...stored,[entryType]:entries}})},
        data.version,'L’archivio è cambiato. Ricaricalo prima di salvare.')));
    }
    if (part==='contatti') {
      if(!manager)return bad('Rubrica riservata al titolare o all’amministratore.',403);
      if(!itemId&&request.method==='GET'){
        const [storedRows,requestRows]=await Promise.all([workspaceRows('studio-contacts'),workspaceRows('studio-requests')]);
        return json({items:contactsDirectory(id,storedRows,requestRows),
          publicUrl:canonicalOrigin+root+'iscrizione/'+encodeURIComponent(id)});
      }
      if(!itemId)return bad('Metodo non consentito.',405);
      if(itemId==='anteprima'&&request.method==='POST'){
        const data=await body(700000);
        if(typeof data.csv!=='string')return bad('Scegli un file CSV.');
        const text=data.csv.replace(/^\uFEFF/,'');
        if(!text.trim())return bad('Il file CSV è vuoto.');
        if(text.length>300000)return bad('Il file CSV è troppo grande.');
        let table;
        try { table=catalogParser.csv(text); }
        catch(error) { return bad(error.message); }
        const [storedRows,requestRows]=await Promise.all([workspaceRows('studio-contacts'),workspaceRows('studio-requests')]);
        const existing=new Set(contactsDirectory(id,storedRows,requestRows).map(item=>item.email));
        return json({items:contactCsvRows(table,existing)});
      }
      if(itemId==='importa'&&request.method==='POST'){
        const data=await body(500000);
        if(!Array.isArray(data.rows)||!data.rows.length)return bad('Seleziona almeno una riga da importare.');
        if(data.rows.length>500)return bad('Puoi importare fino a 500 contatti per volta.');
        const rows=[];
        for(const [index,value] of data.rows.entries()){
          const name=contactName(value?.name);
          const email=contactEmail(value?.email);
          if(!email||!validContactEmail(email))return bad('Riga '+(index+1)+': email non valida.');
          const status=parseContactStatus(value?.status);
          if(!status)return bad('Riga '+(index+1)+': consenso non valido.');
          rows.push({name,email,status});
        }
        const [storedRows,requestRows]=await Promise.all([workspaceRows('studio-contacts'),workspaceRows('studio-requests')]);
        const existing=new Set(contactsDirectory(id,storedRows,requestRows).map(item=>item.email));
        const storedByEmail=new Map();
        for(const stored of storedRows){
          const parsed=parseContactRow(stored);
          if(parsed.email&&stored.$id)storedByEmail.set(parsed.email,stored);
        }
        const now=new Date().toISOString();
        let imported=0,skipped=0;
        for(const row of rows){
          if(existing.has(row.email)){skipped++;continue;}
          existing.add(row.email);
          const stored=storedByEmail.get(row.email);
          const payload={email:row.email,name:row.name,status:row.status,source:'import',date:now};
          if(stored&&parseContactRow(stored).deleted){
            await saveContactRow(id,stored.$id,payload);
          } else if(stored){
            skipped++;continue;
          } else {
            await saveContactRow(id,contactID(id,row.email),payload);
          }
          imported++;
        }
        return json({imported,skipped},imported?201:200);
      }
      if(request.method==='GET'){
        const [storedRows,requestRows]=await Promise.all([workspaceRows('studio-contacts'),workspaceRows('studio-requests')]);
        const item=contactsDirectory(id,storedRows,requestRows).find(entry=>entry.id===itemId);
        if(!item)return bad('Contatto non trovato.',404);
        return json({version:1,azienda:info.name,contatto:{id:item.id,name:item.name,email:item.email,status:item.status,source:item.source,date:item.date}});
      }
      if(request.method==='DELETE'){
        const [storedRows,requestRows]=await Promise.all([workspaceRows('studio-contacts'),workspaceRows('studio-requests')]);
        const item=contactsDirectory(id,storedRows,requestRows).find(entry=>entry.id===itemId);
        if(!item)return bad('Contatto non trovato.',404);
        const storedRow=storedRows.find(entry=>entry.$id===itemId);
        const hasRequest=requestRows.some(entry=>{
          try{return contactEmail(JSON.parse(entry.payload).email)===item.email;}catch{return false;}
        });
        if(storedRow&&!hasRequest){
          await system(row('studio-contacts',itemId),{method:'DELETE',missing:true});
        } else if(storedRow){
          await saveContactRow(id,itemId,{email:item.email,name:item.name,status:item.status,source:'richiesta',date:item.date,deleted:true});
        } else {
          await saveContactRow(id,itemId,{email:item.email,name:item.name,status:'revocato',source:'richiesta',date:item.date,deleted:true});
        }
        return json({});
      }
      return bad('Metodo non consentito.',405);
    }
    if (part==='newsletter') {
      if(!manager)return bad('Newsletter riservata al titolare o all’amministratore.',403);
      if(!itemId&&request.method==='GET'){
        const storedRows=await workspaceRows('studio-contacts');
        const active=newsletterRecipients(storedRows,'tutti');
        const segments=newsletterSegments.map(segment=>({id:segment.id,label:segment.label,
          count:segment.id==='tutti'?active.length:active.filter(entry=>entry.contact.source===segment.id).length}));
        const sendRows=await workspaceRows('studio-newsletters');
        const sends=sendRows.map(parseNewsletterRow).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,100);
        return json({segments,sends,from:senderFrom(bindings),domainUnverified:senderUnverified(bindings)});
      }
      if(!itemId)return bad('Metodo non consentito.',405);
      if(itemId==='prova'&&request.method==='POST'){
        const data=await body(30000);
        const subject=newsletterSubject(data.subject);
        const text=newsletterText(data.text);
        if(!subject)return bad('Scrivi l’oggetto della newsletter.');
        if(!text)return bad('Scrivi il testo della newsletter.');
        const to=contactEmail(account.email);
        if(!to||!validContactEmail(to))return bad('L’account non ha un indirizzo email valido.');
        let contactId=contactID(id,to);
        let token=randomBytes(32).toString('hex');
        const storedRows=await workspaceRows('studio-contacts');
        const match=storedRows.find(row=>{
          const contact=parseContactRow(row);
          return !contact.deleted&&contact.email===to;
        });
        if(match){
          contactId=match.$id;
          const contact=parseContactRow(match);
          if(/^[a-f0-9]{64}$/.test(contact.token))token=contact.token;
          else {
            const raw=parseContactPayload(match);
            raw.token=token;
            try { await saveContactRow(id,match.$id,raw); } catch {}
          }
        }
        const result=await sendEmail(bindings,to,subject,newsletterEmailText(id,text,contactId,token));
        const domainUnverified=senderUnverified(bindings)||resendUnverified(result);
        const sent=Boolean(result.sent);
        return json({sent,to,domainUnverified,...(!sent?{message:result.reason==='unconfigured'?
          'Resend non è configurato sul servizio.':domainUnverified?
          'Il dominio del mittente non è verificato: Resend consegna solo all’indirizzo del titolare.':
          'Invio di prova non riuscito. Riprova o controlla l’indirizzo.'}:{})});
      }
      if(itemId==='invia'&&request.method==='POST'){
        const data=await body(30000);
        const subject=newsletterSubject(data.subject);
        const text=newsletterText(data.text);
        if(!subject)return bad('Scrivi l’oggetto della newsletter.');
        if(!text)return bad('Scrivi il testo della newsletter.');
        if(data.segment!==undefined&&data.segment!==''&&!newsletterSegmentIDs.includes(data.segment))
          return bad('Segmento non valido.');
        const segment=typeof data.segment==='string'&&newsletterSegmentIDs.includes(data.segment)?data.segment:'tutti';
        const sendId=newsletterSendID(id,segment,subject,text);
        const existing=await get('studio-newsletters',sendId);
        if(existing&&existing.studio===id)return json(parseNewsletterRow(existing),200);
        const storedRows=await workspaceRows('studio-contacts');
        const targets=newsletterRecipients(storedRows,segment);
        if(!targets.length)return bad('Nessun contatto con consenso attivo nel segmento selezionato.');
        const baseRecord={id:sendId,date:new Date().toISOString(),subject,segment,recipients:targets.length,
          delivered:0,errors:0,status:'sending',domainUnverified:senderUnverified(bindings)};
        try { await add('studio-newsletters',sendId,{studio:id,payload:JSON.stringify(baseRecord)}); }
        catch(error) {
          if(error.status!==409)throw error;
          const saved=await get('studio-newsletters',sendId);
          if(saved&&saved.studio===id)return json(parseNewsletterRow(saved),200);
          throw error;
        }
        let delivered=0,errors=0,domainUnverified=baseRecord.domainUnverified,unexpected;
        const finalize=async ()=>{
          const status=delivered+errors===targets.length&&errors===0?'completed':
            delivered===0?'failed':'partial';
          const record={...baseRecord,delivered,errors,status,domainUnverified,
            completedAt:new Date().toISOString()};
          try { await system(row('studio-newsletters',sendId),{method:'PATCH',data:{data:{payload:JSON.stringify(record)}}}); } catch {}
          return record;
        };
        try {
          for(const {row:contactRow,contact} of targets){
            let token=contact.token;
            try {
              if(!/^[a-f0-9]{64}$/.test(token)){
                token=randomBytes(32).toString('hex');
                const raw=parseContactPayload(contactRow);
                raw.token=token;
                await saveContactRow(id,contactRow.$id,raw);
              }
              const result=await sendEmail(bindings,contact.email,subject,newsletterEmailText(id,text,contactRow.$id,token));
              if(result.sent)delivered++;
              else {
                errors++;
                if(resendUnverified(result))domainUnverified=true;
              }
            } catch { errors++; }
          }
        } catch (error) { unexpected=error; }
        const record=await finalize();
        if(unexpected)throw unexpected;
        return json(record,201);
      }
      return bad('Metodo non consentito.',405);
    }
    if(part==='responsabili' && request.method==='GET'){
      if(!business.operators.includes(access))return bad('Permessi insufficienti.',403);
      const {memberships}=await client('/teams/'+id+'/memberships'+query({},50));
      return json(memberships.filter(item=>item.confirm&&item.roles.some(role=>business.operators.includes(role)))
        .map(item=>({id:item.userId,name:item.userName||item.userId,profileIds:allowedProfiles(item.roles,info)}))
        .filter(item=>!scoped||!item.profileIds||item.profileIds.some(allowed))
        .map(item=>scoped&&item.profileIds?{...item,profileIds:item.profileIds.filter(allowed)}:item));
    }
    if (part==='richieste') {
      if (!business.operators.includes(access)) return bad('Permessi insufficienti.',403);
      if (request.method==='GET' && !itemId) {
        const offset=url.searchParams.get('after');
        if (offset && !safeID(offset)) return bad('Pagina non valida.');
        const profileId=url.searchParams.get('profilo');
        if(!validProfile(profileId))return bad('Profilo non disponibile.',404);
        const {items,next}=await visibleRows('studio-requests',50,offset,true,matchesProfile(profileId));
        return json(url.searchParams.get('pagina')==='1'?{items,next}:items);
      }
      if (!itemId) return bad('Richiesta non trovata.',404);
      const existing=await get('studio-requests',itemId);
      if (!existing || existing.studio!==id || !allowed(unpack(existing).profileId)) return bad('Richiesta non trovata.',404);
      if (request.method==='GET') {
        if (!manager) return bad('Esportazione riservata ai responsabili aziendali.',403);
        const {campaign,name,email,note,source,date,consentEvidence}=unpack(existing);
        return json({version:1,azienda:info.name,richiesta:{id:itemId,campaign,name,email,note,source,date,consentEvidence}});
      }
      if (request.method==='DELETE') {
        if(!manager)return bad('Eliminazione riservata ai responsabili aziendali.',403);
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
        if(Object.hasOwn(data,'reason')){
          if(data.reason!==''&&!Object.hasOwn(business.reasons,data.reason))return bad('Motivo non valido.');
          stored.reason=data.reason;
        }
        if(Object.hasOwn(data,'assignee')){
          if(data.assignee!==''){
            if(!safeID(data.assignee))return bad('Responsabile non valido.');
            const responsible=await teamMembership(client,id,data.assignee);
            const scope=business.managers.includes(responsible.role)?null:allowedProfiles(responsible.roles,info);
            if(!business.operators.includes(responsible.role)||(scope&&!scope.includes(stored.profileId)))return bad('Responsabile non autorizzato per questo profilo.',400);
          }
          stored.assignee=data.assignee;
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

    if (part==='membri') {
      if (access!=='owner') return bad('Invito riservato al titolare.',403);
      const team='/teams/'+id+'/memberships';
      if(request.method==='GET'&&!itemId){
        const {memberships}=await client(team+query({},50));
        return json(memberships.map(item=>({id:item.$id,name:item.userName||item.userEmail||'Membro',
          roles:item.roles.filter(role=>Object.hasOwn(business.roles,role)),confirm:item.confirm,profileIds:allowedProfiles(item.roles,info)})));
      }
      if(itemId&&['PATCH','DELETE'].includes(request.method)){
        const member=await client(team+'/'+itemId,{missing:true});
        if(!member)return bad('Membro non trovato.',404);
        if(member.roles.includes('owner'))return bad('Il titolare non può essere modificato da questa schermata.',403);
        if(request.method==='DELETE'){await client(team+'/'+itemId,{method:'DELETE'});return json({});}
        const data=await body(2000);
        const previous=allowedProfiles(member.roles,info);
        const scope=Object.hasOwn(data,'profileIds')?data.profileIds:previous;
        const roles=memberRoles(data.role,scope,info);
        await client(team+'/'+itemId,{method:'PATCH',data:{roles}});
        return json({});
      }
      if(request.method!=='POST'||itemId)return bad('Metodo non consentito.',405);
      const data=await body(3000);
      const email=clean(data.email,254);
      const memberRole=clean(data.role,16);
      if (!['admin','editor','viewer','approver','operator'].includes(memberRole) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Controlla l’invito.');
      const roles=memberRoles(memberRole,data.profileIds??null,info);
      const invitation=await client('/teams/'+id+'/memberships',{method:'POST',data:{email,roles,url:url.origin+root,company:info.name,roleLabel:business.roles[memberRole]}});
      return json(invitation?.invite?{invite:invitation.invite,mailed:Boolean(invitation.mailed)}:{},201);
    }

    if (part!=='campagne') return bad('Pagina non trovata.',404);
    if (!itemId && request.method==='GET') {
      const offset=url.searchParams.get('after');
      if (offset && !safeID(offset)) return bad('Pagina non valida.');
      const profileId=url.searchParams.get('profilo');
      if(!validProfile(profileId))return bad('Profilo non disponibile.',404);
      const {items:campaigns,next}=await visibleRows('studio-campaigns',10,offset,false,matchesProfile(profileId));
      const totals=bindings?.DB?await campaignTotalsMap(bindings.DB,id,scoped?assigned:null):null;
      const items=campaigns.map(item=>{
        const {title,status,updatedAt,id:campaign,input,legacy}=item;
        const analytics=totals&&['published','archived'].includes(status)?totals[campaign]??{views:0,clicks:0,submissions:0,conversion:0}:undefined;
        return {id:campaign,title,status,updatedAt,profileId:item.profileId,profileName:item.profileName,reviewState:reviewState(item),channel:input?.channel??legacy?.channel??'',editorialDate:input?.editorialDate??legacy?.editorial_date??'',...(analytics?{analytics}:{})};
      });
      return json(url.searchParams.get('pagina')==='1'?{items,next}:items);
    }
    if (!itemId) return bad('Specifica la campagna.',400);
    const existing=await get('studio-campaigns',itemId);
    const current=existing ? unpack(existing) : null;
    if (existing && (existing.studio!==id||!allowed(current.profileId))) return bad('Campagna non trovata.',404);
    if (request.method==='GET') return existing ? json(unpack(existing)) : bad('Campagna non trovata.',404);
    if (request.method!=='PUT') return bad('Metodo non consentito.',405);
    if (!['owner','admin','editor'].includes(access)) return bad('Permessi insufficienti.',403);
    const input=await body();
    if(Object.hasOwn(input,'offlineActor')&&input.offlineActor!==account.$id)
      return bad('Accedi con l’account della copia offline.',403);
    if ((current?.updatedAt??null)!==(input.version??null)) return bad('La campagna è cambiata. Riaprila prima di salvare.',409);
    if (input.status && !draftStatus.includes(input.status)) return bad('Stato non valido.');
    const status=input.status||'draft';
    if ((status!=='draft' || current?.status==='published') && !['owner','admin'].includes(access)) {
      return bad('Pubblicazione riservata a titolari e amministratori.',403);
    }
    if(config.ownerPublishes && access!=='owner' && (status!=='draft'||current?.status==='published'))
      return bad('La pubblicazione e l’archiviazione sono riservate al titolare.',403);
    const profileId=current?current.profileId:input.profileId;
    if(current&&Object.hasOwn(input,'profileId')&&(input.profileId||null)!==(current.profileId||null))
      return bad('Il profilo della campagna non può essere cambiato. Duplica la bozza nel profilo desiderato.',409);
    const profile=profiles.find(info,profileId);
    if(!allowed(profileId)||(profileId&&!profile))return bad('Profilo non disponibile.',404);
    const profileName=current?.profileName??profile?.name;
    const profileAction=current?current.profileAction:profile?.action;
    if(profileName)input.input={...input.input,brand:profileName};
    const industry=current?current.industry:config.sector;
    const item=status==='archived' && existing
      ? {...JSON.parse(existing.payload),status}
      : {...(current ? {legacy:current.legacy,startsAt:current.startsAt,endsAt:current.endsAt,review:current.review} : {}),...campaignInput(input,industry),...(industry?{industry}:{}),...(profile?{profileId,profileName,...(profileAction?{profileAction}:{})}:{}),status};
    if(item.input.catalogRef&&status!=='archived'){
      const verified=profiles.catalog(info,profileId).some(rate=>rate.name===item.input.catalogRef&&Number.isSafeInteger(rate.price)&&
        rate.price===Math.round(Number(item.input.list.replace(',','.'))*100));
      if(!verified)return bad('La fonte del listino è cambiata. Selezionala di nuovo o scollegala.',409);
    }
    if(input.submitReview===true){
      if(status!=='draft'||current?.status==='published')return bad('Puoi inviare in approvazione una bozza.',409);
      validateLaunch(item,config);
      item.review=newReview(item,'pending',account,input.reviewNote);
    }
    if(status==='published')validateLaunch(item,config);
    if(status==='published'&&config.separateApproval&&(!item.review?.approver||item.review.approver===item.review.submitter))
      return bad('Serve l’approvazione di un’altra persona prima di pubblicare.',409);
    if(status==='published'&&(config.requireReview||config.separateApproval)&&validReview(item)!=='approved')
      return bad('La versione esatta della campagna deve essere approvata prima della pubblicazione.',409);
    const payload={payload:JSON.stringify(item)};
    const saved=existing ? await updateVersioned('studio-campaigns',itemId,payload,current.updatedAt,'La campagna è cambiata. Riaprila prima di salvare.') : await add('studio-campaigns',itemId,{studio:id,...payload});
    return json(unpack(saved),existing ? 200 : 201);
  } catch (error) {
    if (error instanceof NativeError && error.status<500) return bad(error.message,error.status);
    const detail=request.headers.get('x-studio55-debug')==='1'&&error instanceof Error?{reason:error.message.slice(0,200)}:{};
    return json({error:'Servizio temporaneamente non disponibile. Riprova tra poco.',...detail},503);
  }
}

async function teamMembership(client,id,user) {
  let membership;
  try {
    ({memberships:membership}=await client('/teams/'+id+'/memberships'+query({userId:[user]},2)));
  } catch (error) {
    if (error.status===404 || error.status===401) throw new NativeError(403,'Azienda non accessibile.');
    throw error;
  }
  const member=membership.find(item=>item.userId===user && item.confirm);
  const found=['owner','admin','editor','approver','operator','viewer'].find(value=>member?.roles.includes(value));
  if (!found) throw new NativeError(403,'Azienda non accessibile.');
  return {role:found,roles:member.roles};
}

const requestConsentLabel='Autorizzo l’uso dei dati per rispondere a questa richiesta.';
const basicRequestNotice='L’azienda indicata usa nome, email e messaggio per gestire la tua richiesta e risponderti.';
function normalizeRequestNotice(value){
  if(!value||typeof value.text!=='string'||typeof value.url!=='string'||value.text.length>1200||value.url.length>1500)
    throw Error('Controlla il testo e il link dell’informativa.');
  const text=value.text.trim();
  const address=value.url.trim();
  let url='';
  if(address){
    let parsed;
    try {parsed=new URL(address);} catch{}
    if(parsed?.protocol!=='https:'||parsed.username||parsed.password)
      throw Error('Inserisci un link HTTPS valido all’informativa.');
    url=parsed.href;
    if(url.length>1500)throw Error('Il link dell’informativa è troppo lungo.');
  }
  return {text,url};
}
const accountEmails=account=>[account?.email].filter(value=>typeof value==='string'&&value)
  .map(value=>value.trim().toLowerCase());
function normalizeRequestAlert(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Controlla l’avviso email.');
  const enabled=value.enabled===true;
  const email=clean(value.email,254).toLowerCase();
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Scegli l’indirizzo email dell’account.');
  if(enabled&&!email)throw Error('Scegli l’indirizzo email dell’account.');
  return {enabled,email};
}
function bookingDisclosure(notice){
  let configured;
  try {configured=normalizeRequestNotice(notice);} catch {configured={text:'',url:''};}
  const text=configured.text||basicRequestNotice;
  const {url}=configured;
  const version=createHash('sha256').update(JSON.stringify([text,url,requestConsentLabel])).digest('hex');
  return {text,url,version,custom:Boolean(configured.text||url)};
}

function socialExcerpt(value,max){
  const text=String(value??'').replace(/\s+/g,' ').trim();
  return text.length<=max?text:text.slice(0,max-1).trimEnd()+'…';
}
function socialMeta({title,description,url='',image='',type='website'}){
  const tags=[
    ['property','og:type',type],
    ['property','og:site_name','Studio55'],
    ['property','og:title',title],
    ['property','og:description',description],
    ...(url?[['property','og:url',url]]:[]),
    ...(image?[['property','og:image',image]]:[]),
    ['name','twitter:card',image?'summary_large_image':'summary'],
    ['name','twitter:title',title],
    ['name','twitter:description',description],
    ...(image?[['name','twitter:image',image]]:[])
  ];
  return tags.map(([attribute,name,value])=>`<meta ${attribute}="${escape(name)}" content="${escape(value)}">`).join('');
}
function publicCampaign(item,source,variant,disclosure) {
  if(variant)item={...item,title:variant.headline,copy:variant.body};
  const engine=offerEngine();
  const profile=business.profile(item.industry);
  const [heading,label,placeholder]=profile.request;
  const presentation=profile.creative?' data-industry="'+escape(item.industry)+'"':'';
  const price=item.input.price ? engine.build(item.input).price : null;
  const media=root+'campagna/'+item.id+'/immagine.jpg';
  const canonical=canonicalOrigin+root+'campagna/'+encodeURIComponent(item.id);
  const socialTitle=socialExcerpt(item.title,120)||'Campagna';
  const socialDescription=socialExcerpt(item.copy,160)||socialExcerpt([item.title,item.input?.brand].filter(Boolean).join(' · '),160);
  const socialImage=item.image?canonicalOrigin+root+'campagna/'+encodeURIComponent(item.id)+'/immagine.jpg':'';
  const meta=socialMeta({title:socialTitle,description:socialDescription,url:canonical,image:socialImage});
  const tags=new URLSearchParams();
  if(source!=='direct')tags.set('canale',source);
  if(variant)tags.set('variante',variant.id);
  const formAction=root+'campagna/'+item.id+'/richiesta'+(tags.size?'?'+escape(tags.toString()):'');
  const privacy=`<p id="request-privacy" class="hint">${escape(disclosure.text)}${disclosure.url?
    ` <a href="${escape(disclosure.url)}" target="_blank" rel="noopener noreferrer">Apri l’informativa sulla privacy</a>`:''}</p>`;
  const tracking=` data-analytics-page="campagna" data-analytics-campaign="${escape(item.id)}" data-analytics-channel="${escape(source)}"${variant?` data-analytics-variant="${escape(variant.id)}"`:''}`;
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(item.title)}</title>${meta}<link rel="canonical" href="${escape(canonical)}"><link rel="stylesheet" href="${root}studio.css"><body class="public studio-app"${presentation}${tracking}><main><p class="eyebrow">${escape(item.input.brand)}</p><h1>${escape(item.title)}</h1>${item.image?`<img src="${media}" alt="">`:''}<p class="campaign-copy">${escape(item.copy)}</p>${price===null?'':`<p><strong>Prezzo totale ${escape(engine.euro(price))}</strong></p>`}<p>${escape(item.input.period)} ${escape(item.input.conditions)}</p>${item.booking?`<form id="request-form" action="${formAction}"><h2>${escape(item.profileAction||heading)}</h2><label>Nome<input name="name" required maxlength="100"></label><label>Email<input name="email" type="email" required maxlength="254"></label><label>${escape(label)}<textarea name="note" maxlength="800" placeholder="${escape(placeholder)}"></textarea></label><div hidden><input name="website" tabindex="-1" autocomplete="off"></div>${privacy}<input type="hidden" name="noticeVersion" value="${disclosure.version}"><label class="inline"><input name="consent" type="checkbox" aria-describedby="request-privacy" required> ${requestConsentLabel}</label><button>Invia richiesta</button><p id="public-status" role="status"></p></form>`:''}</main><script src="${root}studio.js" defer></script></body></html>`,{headers:htmlHeaders});
}

function campaignIndex(name,items,canonical='',source='direct') {
  const title=name||'Campagne attive';
  const canonicalLink=canonical?`<link rel="canonical" href="${escape(canonical)}">`:'';
  const meta=socialMeta({title:title+' · Studio55',
    description:`Campagne e offerte attive di ${title}.`,url:canonical});
  const channel=source==='direct'?'':'canale='+encodeURIComponent(source);
  const cards=items.map(item=>`<article id="campagna-${escape(item.id)}" class="card"><h2><a data-analytics-campaign="${escape(item.id)}" href="${root}campagna/${escape(item.id)}${channel?'?'+escape(channel):''}">${escape(item.title)}</a></h2>${item.image?`<img src="${root}campagna/${escape(item.id)}/immagine.jpg" alt="">`:''}<p class="campaign-copy">${escape(item.copy)}</p></article>`).join('');
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · Studio55</title>${meta}${canonicalLink}<link rel="stylesheet" href="${root}studio.css"><body class="public studio-app" data-analytics-page="alias" data-analytics-channel="${escape(source)}"><main><h1>${escape(title)}</h1>${cards||'<p>Nessuna campagna attiva.</p>'}</main><script src="${root}studio.js" defer></script></body></html>`,{headers:htmlHeaders});
}

function profileIndex(name,items,path,page,more,source,canonical='',profileId='') {
  const channel=source==='direct'?'':'canale='+encodeURIComponent(source);
  const pageLink=number=>escape(path+'?pagina='+number+(channel?'&'+channel:''));
  const canonicalLink=canonical?`<link rel="canonical" href="${escape(canonical)}">`:'';
  const meta=socialMeta({title:name+' · Campagne',
    description:`Campagne e offerte attive di ${name}.`,url:canonical});
  const cards=items.map(item=>{
    const href=root+'campagna/'+escape(item.id);
    const teaser=clean(item.copy,190);
    return `<article class="card"><h2><a data-analytics-campaign="${escape(item.id)}" href="${href}${channel?'?'+channel:''}">${escape(item.title)}</a></h2>${item.image?`<img src="${href}/immagine.jpg" loading="lazy" alt="">`:''}<p>${escape(teaser)}${teaser.length<(item.copy?.length??0)?'…':''}</p></article>`;
  });
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(name)} · Campagne</title>${meta}${canonicalLink}<link rel="stylesheet" href="${root}studio.css"><body class="public studio-app profile-index" data-analytics-page="profilo"${profileId?` data-analytics-profile="${escape(profileId)}"`:''} data-analytics-channel="${escape(source)}"><main><header><p class="eyebrow">Campagne e offerte</p><h1>${escape(name)}</h1></header>${cards.length?`<div class="profile-index-grid">${cards.join('')}</div>`:'<p>Nessuna campagna attiva in questa pagina.</p>'}${page>1||more?`<nav aria-label="Pagine delle campagne">${page>1?`<a href="${pageLink(page-1)}">Pagina precedente</a>`:''}${more?`<a href="${pageLink(page+1)}">Pagina successiva</a>`:''}</nav>`:''}</main><script src="${root}studio.js" defer></script></body></html>`,{headers:htmlHeaders});
}

async function booking(item,studio,data,source,variant,disclosure,add,{alert,send,onCreated}={}) {
  const name=clean(data.name,100);
  const email=clean(data.email,254).toLowerCase();
  const note=clean(data.note,800);
  if (data.website) return json({message:'Richiesta ricevuta.'},201);
  if (data.consent!==true || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Inserisci nome, email e consenso.');
  const verified=data.noticeVersion===disclosure.version;
  if(!verified&&(disclosure.custom||Object.hasOwn(data,'noticeVersion')))
    return bad('L’informativa è cambiata. Ricarica la pagina e rileggila prima di inviare la richiesta.',409);
  const delay=retryAfter('booking-contact',[item.id,email],8,600);
  if(delay)return throttled(delay);
  const date=new Date().toISOString();
  const identity=JSON.stringify([item.id,email,name,note,source,variant??null,date.slice(0,10),...(verified?[disclosure.version]:[])]);
  const id=createHash('sha256').update(identity).digest('hex').slice(0,36);
  const consentEvidence=verified?{version:disclosure.version,text:disclosure.text,url:disclosure.url,label:requestConsentLabel,acceptedAt:date}:undefined;
  let created=false;
  try {
    await add('studio-requests',id,{studio,payload:JSON.stringify({campaign:item.title,campaignId:item.id,...(item.profileId?{profileId:item.profileId,profileName:item.profileName}:{}),source,...(variant?{variant}:{}),name,email,note,date,status:'new',consent:true,consentEvidence})});
    created=true;
  } catch (error) {
    if (error.status!==409) throw error;
  }
  if(created&&typeof onCreated==='function')try{await onCreated();}catch{}
  if(created&&alert?.enabled===true&&typeof send==='function'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(alert.email??''))){
    try {
      const title=String(item.title??'').replace(/[\r\n]+/g,' ').trim().slice(0,120);
      const channel=insight.sources[insight.source(source)]??insight.sources.direct;
      await send(alert.email,'Studio55 · nuova richiesta · '+title,
        'Nuova richiesta da un modulo pubblico.\n\nCampagna: '+title+'\nCanale: '+channel+'\nData: '+date+
        '\n\nApri Richieste: '+canonicalOrigin+root+'?pannello=richieste');
    } catch {}
  }
  return json({message:'Richiesta ricevuta. L’azienda ti risponderà via email.'},201);
}

const contactStatuses=['concesso','in attesa','revocato'];
const contactSources=['richiesta','campagna','import'];
const contactEmail=value=>clean(typeof value==='string'?value:'',254).toLowerCase();
const validContactEmail=email=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const contactName=value=>typeof value==='string'?value.replace(/\s+/g,' ').trim().slice(0,100):'';
const contactID=(studio,email)=>createHash('sha256').update(studio+':'+contactEmail(email)).digest('hex').slice(0,32);
const contactCompany=info=>String(info?.name||'Studio55').replace(/[\r\n]+/g,' ').trim().slice(0,80)||'Studio55';
const newsletterSegments=[
  {id:'tutti',label:'Tutti i contatti con consenso attivo'},
  {id:'campagna',label:'Contatti da campagna con consenso attivo'},
  {id:'import',label:'Contatti importati con consenso attivo'},
  {id:'richiesta',label:'Contatti da richieste con consenso attivo'}
];
const newsletterSegmentIDs=newsletterSegments.map(segment=>segment.id);
const newsletterSubject=value=>typeof value==='string'?value.replace(/[\r\n]+/g,' ').trim().slice(0,160):'';
const newsletterText=value=>typeof value==='string'?value.replace(/\r\n?/g,'\n').trim().slice(0,12000):'';
const senderFrom=bindings=>String(bindings?.STUDIO55_EMAIL_FROM||'Studio55 <onboarding@resend.dev>').replace(/[\r\n]+/g,' ').trim().slice(0,200);
const senderUnverified=bindings=>/@(?:[a-z0-9-]+\.)*resend\.dev\b/i.test(senderFrom(bindings));
function resendUnverified(result){
  if(!result||result.sent||![401,403,422].includes(result.status))return false;
  return /verif|domain|testing|resend\.dev|own email/i.test(String(result.detail??''));
}
const unsubscribeLink=(studioId,contactId,token)=>canonicalOrigin+root+'iscrizione/'+encodeURIComponent(studioId)+
  '/disiscrizione?c='+encodeURIComponent(contactId)+'&t='+encodeURIComponent(token);
const newsletterEmailText=(studioId,text,contactId,token)=>text+
  '\n\n—\nPer disiscriverti da questa newsletter: '+unsubscribeLink(studioId,contactId,token);
function parseContactPayload(row){
  try {
    const value=JSON.parse(row?.payload??'{}');
    return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  } catch { return {}; }
}
function newsletterRecipients(storedRows,segment){
  const seen=new Set(),items=[];
  for(const row of storedRows){
    const contact=parseContactRow(row);
    if(contact.deleted||contact.status!=='concesso'||!validContactEmail(contact.email)||seen.has(contact.email))continue;
    if(segment!=='tutti'&&contact.source!==segment)continue;
    seen.add(contact.email);
    items.push({row,contact});
  }
  return items;
}
const newsletterSendID=(studio,segment,subject,text)=>createHash('sha256')
  .update('newsletter:'+studio+':'+segment+'\n'+subject+'\n'+text).digest('hex').slice(0,32);
function parseNewsletterRow(row){
  const payload=parseContactPayload(row);
  const count=value=>Number.isInteger(value)&&value>=0?value:0;
  return {
    id:typeof row?.$id==='string'?row.$id:'',
    date:typeof payload.date==='string'?payload.date:(row?.$createdAt??row?.$updatedAt??''),
    subject:typeof payload.subject==='string'?payload.subject:'',
    segment:newsletterSegmentIDs.includes(payload.segment)?payload.segment:'tutti',
    recipients:count(payload.recipients),
    delivered:count(payload.delivered),
    errors:count(payload.errors),
    status:['sending','completed','partial','failed'].includes(payload.status)?payload.status:'completed',
    domainUnverified:payload.domainUnverified===true
  };
}
function parseContactRow(row){
  let payload={};
  try{payload=JSON.parse(row?.payload??'{}');}catch{payload={};}
  return {
    email:contactEmail(payload.email),
    name:contactName(payload.name),
    status:contactStatuses.includes(payload.status)?payload.status:'in attesa',
    source:contactSources.includes(payload.source)?payload.source:'richiesta',
    date:typeof payload.date==='string'?payload.date:(row?.$updatedAt??row?.updatedAt??''),
    token:typeof payload.token==='string'?payload.token:'',
    confirmToken:typeof payload.confirmToken==='string'?payload.confirmToken:'',
    ...(typeof payload.confirmedAt==='string'?{confirmedAt:payload.confirmedAt}:{}),
    ...(typeof payload.unsubscribedAt==='string'?{unsubscribedAt:payload.unsubscribedAt}:{}),
    ...(payload.deleted===true?{deleted:true}:{})
  };
}
function parseContactStatus(value){
  const key=String(value??'').trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
  if(!key)return 'in attesa';
  if(/^(concesso|consentito|si|yes|true|1|ok|attivo)$/.test(key))return 'concesso';
  if(/^(revocato|ritirato|no|false|0|opposizione|disiscritto)$/.test(key))return 'revocato';
  if(/^(in attesa|attesa|pending|da confermare)$/.test(key))return 'in attesa';
  return null;
}
function contactsDirectory(studioId,storedRows,requestRows){
  const contacts=new Map(), hidden=new Set(), derived=new Map();
  for(const row of storedRows){
    const item=parseContactRow(row);
    if(!item.email||!validContactEmail(item.email))continue;
    if(item.deleted){hidden.add(item.email);continue;}
    contacts.set(item.email,{id:row.$id??contactID(studioId,item.email),name:item.name,email:item.email,
      status:item.status,source:item.source,date:item.date});
  }
  for(const row of requestRows){
    let payload={};
    try{payload=JSON.parse(row?.payload??'{}');}catch{continue;}
    const email=contactEmail(payload.email);
    if(!email||!validContactEmail(email)||contacts.has(email)||hidden.has(email))continue;
    const name=contactName(payload.name);
    const date=typeof payload.date==='string'&&payload.date?payload.date:(row?.$createdAt??row?.$updatedAt??'');
    const existing=derived.get(email);
    if(!existing)derived.set(email,{id:contactID(studioId,email),name:name||email,email,status:'in attesa',source:'richiesta',date});
    else if(String(date).localeCompare(String(existing.date))>0){
      existing.date=date;
      if(name)existing.name=name;
    } else if(name&&existing.name===email)existing.name=name;
  }
  for(const item of derived.values())contacts.set(item.email,item);
  return [...contacts.values()].sort((a,b)=>String(b.date).localeCompare(String(a.date))||a.email.localeCompare(b.email));
}
function contactCsvRows(table,existing){
  if(!table.length)return [];
  const key=value=>String(value??'').trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
  const head=table[0].map(key);
  const emailIndex=head.findIndex(value=>/^(e-?mail|mail|indirizzo e-?mail|posta elettronica)$/.test(value));
  const nameIndex=head.findIndex(value=>/^(nome|name|contatto|nominativo|nome e cognome|nome completo)$/.test(value));
  const statusIndex=head.findIndex(value=>/^(consenso|stato|stato consenso|stato del consenso|consent|status|iscrizione)$/.test(value));
  const header=emailIndex>=0;
  const dataRows=table.slice(header?1:0);
  if(dataRows.length>500)throw new NativeError(400,'Il CSV contiene più di 500 righe.');
  const seen=new Set(),items=[];
  for(const [index,cells] of dataRows.entries()){
    if(!cells.some(cell=>String(cell).trim()))continue;
    const line=index+(header?2:1);
    let name='',email='',statusRaw='';
    if(header){
      name=contactName(cells[nameIndex]??'');
      email=contactEmail(cells[emailIndex]??'');
      statusRaw=statusIndex>=0?cells[statusIndex]??'':'';
    } else if(cells.length===1){
      email=contactEmail(cells[0]);
    } else {
      const emailAt=cells.findIndex(cell=>validContactEmail(contactEmail(cell)));
      if(emailAt>=0){
        email=contactEmail(cells[emailAt]);
        name=contactName(cells.find((cell,i)=>i!==emailAt&&String(cell).trim())??'');
      } else {
        name=contactName(cells[0]);email=contactEmail(cells[1]??'');
      }
    }
    const parsedStatus=parseContactStatus(statusRaw);
    const status=parsedStatus??'in attesa';
    const problems=[];
    if(!email||!validContactEmail(email))problems.push('Email non valida.');
    if(statusRaw&&parsedStatus===null)problems.push('Consenso non valido: scegli concesso, in attesa o revocato.');
    const duplicate=Boolean(email&&validContactEmail(email)&&seen.has(email));
    if(email&&validContactEmail(email))seen.add(email);
    items.push({line,name,email,status,
      ...(problems.length?{problem:problems.join(' ')}:{}),
      ...(duplicate?{duplicate:true}:{}),
      ...(email&&existing.has(email)?{existing:true}:{})});
  }
  return items;
}
async function newsletterWorkspace(get,publicId){
  const direct=await get('studio-workspaces',publicId);
  if(direct){const info=unpack(direct);return {studioId:publicId,info};}
  if(/^[a-z0-9][a-z0-9-]{2,28}$/.test(publicId)){
    const aliasRow=await get('studio-workspaces','legacy-'+publicId);
    const alias=aliasRow&&unpack(aliasRow);
    if(alias&&safeID(alias.teamId)){
      const workspace=await get('studio-workspaces',alias.teamId);
      if(workspace)return {studioId:alias.teamId,info:unpack(workspace)};
    }
  }
  return null;
}
function newsletterPage(studioId,info){
  const name=contactCompany(info);
  const canonical=canonicalOrigin+root+'iscrizione/'+encodeURIComponent(studioId);
  const meta=socialMeta({title:'Iscrizione newsletter · '+name,description:'Iscriviti alla newsletter di '+name+'.',url:canonical});
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape('Iscrizione newsletter · '+name)}</title>${meta}<link rel="canonical" href="${escape(canonical)}"><link rel="stylesheet" href="${root}studio.css"><body class="public studio-app"><main><p class="eyebrow">${escape(name)}</p><h1>Iscrizione newsletter</h1><p>Ricevi aggiornamenti e offerte di ${escape(name)}. Ti chiediamo di confermare l’indirizzo email.</p><form id="newsletter-form" action="${escape(root+'iscrizione/'+encodeURIComponent(studioId))}"><label>Nome<input name="name" required maxlength="100" autocomplete="name"></label><label>Email<input name="email" type="email" required maxlength="254" autocomplete="email"></label><div hidden><input name="website" tabindex="-1" autocomplete="off"></div><label class="inline"><input name="consent" type="checkbox" required> Acconsento a ricevere la newsletter di ${escape(name)} via email. Posso disiscrivermi in qualsiasi momento.</label><button>Iscrivimi</button><p id="public-status" role="status"></p></form><script src="${root}studio.js" defer></script></main></body></html>`,{headers:htmlHeaders});
}
function newsletterResultPage(studioId,info,status,title,message){
  const name=contactCompany(info);
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escape(title+' · '+name)}</title><link rel="stylesheet" href="${root}studio.css"><body class="public studio-app"><main><p class="eyebrow">${escape(name)}</p><h1>${escape(title)}</h1><p>${escape(message)}</p><p><a href="${escape(root+'iscrizione/'+encodeURIComponent(studioId))}">Torna alla pagina di iscrizione</a></p></main></body></html>`,{status,headers:htmlHeaders});
}
