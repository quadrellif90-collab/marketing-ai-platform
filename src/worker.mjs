import { appShell, appStyles, pwaAsset, publicPage } from './presentation.mjs';

const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY'};
const reply=(body,status=200,type='application/json',extra={})=>new Response(type==='application/json'?JSON.stringify(body):body,{status,headers:{...headers,'content-type':type,...extra}});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const rpc=(id,result)=>reply({jsonrpc:'2.0',id,result});
const err=(id,code,message)=>reply({jsonrpc:'2.0',id,error:{code,message}});
const tools=[{name:'list_workspaces',description:'Read only: workspaces accessible to signed-in user',inputSchema:{type:'object',properties:{},additionalProperties:false}},{name:'list_campaigns',description:'Read only: campaigns in an authorized workspace',inputSchema:{type:'object',properties:{workspace_id:{type:'string',format:'uuid'}},required:['workspace_id'],additionalProperties:false}}];
async function mcp(request,env){
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return reply({error:'Origin forbidden'},403);
 const token=request.headers.get('authorization');if(!token||!/^Bearer [A-Za-z0-9._-]+$/.test(token))return reply({error:'Authentication required'},401);
 const h={apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:token};
 const u=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:h});if(!u.ok)return reply({error:'Invalid session'},401);
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 const raw=await request.text();if(raw.length>16000)return reply({error:'Too large'},413);
 let b;try{b=JSON.parse(raw)}catch{return err(null,-32700,'Parse error')}
 if(!b||b.jsonrpc!=='2.0'||typeof b.method!=='string')return err(null,-32600,'Invalid request');
 if(b.method==='notifications/initialized'&&!('id'in b))return new Response(null,{status:202,headers});
 if(b.method==='initialize')return rpc(b.id,{protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'marketing-ai-platform',version:'0.1.0'}});
 if(b.method==='ping')return rpc(b.id,{});
 if(b.method==='tools/list')return rpc(b.id,{tools});
 if(b.method!=='tools/call')return err(b.id,-32601,'Method not found');
 let path;const a=b.params?.arguments??{};
 if(b.params?.name==='list_workspaces')path='workspaces?select=id,name,slug,sector&limit=100';
 else if(b.params?.name==='list_campaigns'&&uuid.test(a.workspace_id??''))path='campaigns?select=id,title,body,channel,status&workspace_id=eq.'+a.workspace_id+'&limit=100';
 else return err(b.id,-32602,'Unknown tool or invalid workspace');
 const r=await fetch(env.SUPABASE_URL+'/rest/v1/'+path,{headers:h});if(!r.ok)return rpc(b.id,{isError:true,content:[{type:'text',text:'Data access failed'}]});
 return rpc(b.id,{content:[{type:'text',text:JSON.stringify(await r.json())}]});
}
// Browser stores the access token in memory only. Reload requires a new sign-in.
function browser(){
 const root=document.querySelector('#app'),msg=document.querySelector('#message');let cfg,token='',wid='',table='campaigns';const defs={catalog_items:['name','description','price_cents','currency'],campaigns:['title','body','channel','status'],prompts:['title','body'],roadmap_tasks:['title','completed'],contacts:['name','email','phone'],consent_events:['contact_id','channel','decision','evidence']};const names={catalog_items:'Catalogo',campaigns:'Campagne',prompts:'Prompt',roadmap_tasks:'Roadmap',contacts:'CRM',consent_events:'Consensi'};
 const el=(tag,text,parent=root)=>{const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n};const clear=()=>root.replaceChildren();const info=x=>msg.textContent=x;const button=(text,fn,parent=root)=>{const b=el('button',text,parent);b.type='button';b.onclick=()=>run(fn);return b};const run=async fn=>{try{info('');await fn()}catch(e){info(e.message||'Errore')}};
 async function api(path,method='GET',data){const h={apikey:cfg.key,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;if(path.startsWith('/rest/v1/')&&method!=='GET')h.Prefer='return=representation';const r=await fetch(cfg.url+path,{method,headers:h,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store'});if(!r.ok)throw Error('Richiesta non riuscita ('+r.status+'). Verifica permessi e connessione.');const text=await r.text();const result=text?JSON.parse(text):null;if(path.startsWith('/rest/v1/')&&method!=='GET'&&(!Array.isArray(result)||!result.length))throw Error('Nessuna modifica effettuata: permesso mancante o dato non disponibile.');return result}
 const rest=(path,method,data)=>api('/rest/v1/'+path,method,data);
 function field(form,key,value=''){const l=el('label',key,form);let x;if(['body','description','evidence'].includes(key))x=el('textarea','',l);else if(['status','channel','decision','completed'].includes(key)){x=el('select','',l);const vals=key==='status'?['draft','approved','published','archived']:key==='channel'?['email','whatsapp','sms','instagram','facebook','google','other']:key==='decision'?['granted','withdrawn']:['false','true'];for(const v of vals){const o=el('option',v,x);o.value=v}}else{x=el('input','',l);if(key==='password')x.type='password';if(key==='email')x.type='email';if(key==='price_cents'){x.type='number';x.min='0';x.step='1'}}x.name=key;x.value=String(value??'');return x}
 function form(fields,values,submit,label){const f=el('form');for(const k of fields)field(f,k,values[k]);const b=el('button',label,f);b.type='submit';f.onsubmit=e=>{e.preventDefault();run(async()=>{b.disabled=true;try{const d=Object.fromEntries(new FormData(f));if('price_cents'in d)d.price_cents=d.price_cents===''?null:Number(d.price_cents);if('completed'in d)d.completed=d.completed==='true';await submit(d)}finally{b.disabled=false}})};return f}
 function login(){clear();el('h2','Accesso amministrazione');form(['email','password'],{},async d=>{const s=await api('/auth/v1/token?grant_type=password','POST',d);token=s.access_token;await workspaces()},'Accedi');el('p','Account creati dal gestore. La sessione resta solo in memoria.');}
 async function workspaces(){clear();el('h2','Le tue aziende');button('Esci',async()=>{try{await api('/auth/v1/logout','POST')}finally{token='';wid='';login()}});const rows=await rest('workspaces?select=id,name,slug,sector&limit=100');for(const w of rows){const a=el('article');el('h3',w.name,a);el('p',w.sector,a);button('Apri',()=>{wid=w.id;return dashboard()},a);const link=el('a','Pagina pubblica',a);link.href='/p/'+encodeURIComponent(w.slug)}el('h3','Nuova azienda');form(['name','slug','sector'],{},async d=>{await rest('workspaces','POST',d);await workspaces()},'Crea azienda')}
 async function dashboard(){clear();button('Tutte le aziende',workspaces);const nav=el('nav');for(const k of Object.keys(defs))button(names[k],()=>{table=k;return dashboard()},nav);el('h2',names[table]);const rows=await rest(table+'?workspace_id=eq.'+wid+'&limit=100');for(const row of rows){const a=el('article');el('h3',row.title||row.name||row.decision||row.id,a);el('pre',defs[table].map(k=>k+': '+String(row[k]??'')).join('\n'),a);if(table!=='consent_events'){button('Modifica',()=>{form(defs[table],row,async d=>{if(table==='campaigns'&&d.status==='published'&&!confirm('Pubblicare o aggiornare questa campagna pubblica?'))return;await rest(table+'?id=eq.'+row.id+'&workspace_id=eq.'+wid,'PATCH',d);await dashboard()},'Salva')},a);button('Elimina',async()=>{if(confirm('Eliminare questo elemento?')){await rest(table+'?id=eq.'+row.id+'&workspace_id=eq.'+wid,'DELETE');await dashboard()}},a)}}el('h3','Nuovo elemento');form(defs[table],{status:'draft',currency:'EUR',completed:false},async d=>{if(table==='campaigns'&&d.status==='published'&&!confirm('Pubblicare questa campagna sulla pagina pubblica?'))return;await rest(table,'POST',{...d,workspace_id:wid});await dashboard()},'Salva');if(table==='campaigns')button('Crea prompt marketing',()=>{const f=el('textarea');f.value='Crea una campagna per questa azienda. Usa solo prezzi e disponibilita verificati, senza sconti fittizi. Proponi testo, CTA e metrica. Non pubblicare automaticamente.';f.focus()});}
 run(async()=>{
  cfg=await fetch('/config',{cache:'no-store'}).then(response=>{
   if(!response.ok)throw Error('Configurazione non disponibile');
   return response.json();
  });
  login();
 });
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
}

export default {
 async fetch(request,env){
  try{
   const path=new URL(request.url).pathname;
   if(path==='/mcp')return await mcp(request,env);
   if(request.method!=='GET')return reply({error:'Method not allowed'},405);
   if(path==='/health')return reply({status:'ok',version:'0.2.0',revision:env.APP_REVISION??'local'});
   if(path==='/config'){
    if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return reply({error:'Missing database configuration'},503);
    return reply({url:env.SUPABASE_URL,key:env.SUPABASE_PUBLISHABLE_KEY});
   }
   if(path==='/app.js')return reply('('+browser.toString()+')();',200,'application/javascript; charset=utf-8');
   if(path==='/style.css')return reply(appStyles,200,'text/css; charset=utf-8');
   const asset=pwaAsset(path);
   if(asset)return asset;
   if(path==='/')return appShell(env.SUPABASE_URL,headers);
   const slug=/^\/p\/([a-z0-9][a-z0-9-]{2,62})$/.exec(path)?.[1];
   if(slug)return await publicPage(slug,env,headers);
   return reply({error:'Not found'},404);
  }catch{return reply({error:'Service unavailable'},503)}
 }
};
