import { boundedText } from './request-body.mjs';

const provider = 'linkedin';
const authURL = 'https://www.linkedin.com/oauth/v2/';
const apiURL = 'https://api.linkedin.com/v2/';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const headers = {'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const reply = (data,status=200) => Response.json(data,{status,headers});
const error = (message,status) => reply({error:message},status);
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),char=>char.charCodeAt(0));

async function encryptionKey(value) {
  try {
    const bytes = decode(value);
    if (bytes.length===32) return await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
  } catch {
    return null;
  }
  return null;
}

async function seal(key,scope,data) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:encoder.encode(scope)},key,encoder.encode(JSON.stringify(data)));
  return encode(nonce)+'.'+encode(new Uint8Array(box));
}

async function unseal(key,scope,value) {
  try {
    const [nonce,box,extra] = value.split('.');
    if (extra!==undefined) return null;
    const data = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(nonce),additionalData:encoder.encode(scope)},key,decode(box));
    return JSON.parse(decoder.decode(data));
  } catch {
    return null;
  }
}

export function linkedinText(record,link) {
  const content = [record.title,record.body].filter(Boolean).join('\n\n');
  let length = 3000-link.length-2;
  const prefix = [];
  for (const char of content) {
    length -= char.length;
    if (length<0) break;
    prefix.push(char);
  }
  return prefix.join('').trimEnd()+'\n\n'+link;
}

const callbackPath = '/oauth/linkedin';

export function linkedinCallback(path) {
  if (path===callbackPath+'.js') return new Response(`
const params = new URL(location.href).searchParams;
history.replaceState(null, '', '/oauth/linkedin');
const channel = new BroadcastChannel('studio-linkedin');
channel.postMessage({code:params.get('code'),state:params.get('state'),denied:params.has('error')});
channel.close();
document.querySelector('button').addEventListener('click',()=>window.close());
`,{headers:{...headers,'content-type':'application/javascript; charset=utf-8'}});
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Collegamento LinkedIn</title><h1>Torna allo Studio</h1><p>Lo Studio mostrerà l'esito del collegamento.</p><button>Chiudi questa finestra</button><script src="/oauth/linkedin.js" defer></script></html>`,{headers:{
    ...headers,'content-type':'text/html; charset=utf-8',
    'content-security-policy':"default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
  }});
}

async function dbJSON(response) {
  if (!response.ok) throw Error('Social storage unavailable');
  return response.json();
}

function linkedinFetch(url,options) {
  return fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});
}

export async function linkedin(request,env) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && origin!==url.origin) return error('Origine non autorizzata.',403);
  const auth = request.headers.get('authorization');
  if (!auth || !/^Bearer [A-Za-z0-9._-]+$/.test(auth)) return error('Accedi allo Studio.',401);
  if (!['GET','POST','DELETE'].includes(request.method)) return error('Metodo non disponibile.',405);
  const workspace = url.searchParams.get('workspace_id');
  const campaign = url.searchParams.get('campaign_id');
  if (!uuid.test(workspace) || (campaign!==null && !uuid.test(campaign))) return error('Identificativo non valido.',400);

  const db = (path,options={})=>fetch(env.SUPABASE_URL+path,{
    ...options,headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:auth,'Content-Type':'application/json',...options.headers}
  });
  const rest = (path,options)=>db('/rest/v1/'+path,options);
  const session = await db('/auth/v1/user');
  if (!session.ok) return error('Sessione non valida.',session.status>=500 ? 503 : 401);
  const account = (await session.json()).id;
  const role = await dbJSON(await rest('rpc/workspace_access',{method:'POST',body:JSON.stringify({target:workspace})}));
  if (!['owner','admin'].includes(role)) return error('Permessi insufficienti per questa azienda.',403);
  const scope = provider+':'+account+':'+workspace;
  const filters = 'workspace_id=eq.'+workspace+'&account_id=eq.'+account+'&provider=eq.'+provider;
  const accounts = 'workspace_social_accounts?'+filters;
  const posts = 'workspace_social_posts?'+filters+'&campaign_id=eq.'+campaign;
  const identity = {workspace_id:workspace,account_id:account,provider};

  if (request.method==='DELETE') {
    const removed = await rest(accounts,{method:'DELETE'});
    return removed.ok ? reply({connected:false}) : error('Impossibile scollegare il profilo.',503);
  }

  const key = await encryptionKey(env.LINKEDIN_TOKEN_KEY);
  const redirect = url.origin+callbackPath;
  const configured = Boolean(key && env.LINKEDIN_CLIENT_ID && env.LINKEDIN_CLIENT_SECRET && env.LINKEDIN_REDIRECT_URI===redirect);
  if (!configured) {
    return request.method==='GET' ? reply({configured:false}) : error('Il collegamento LinkedIn richiede configurazione.',503);
  }
  if (request.method==='GET') {
    const [[profile],[receipt]] = await Promise.all([
      rest(accounts+'&select=profile_name,expires_at').then(dbJSON),
      campaign ? rest(posts+'&select=state,external_id').then(dbJSON) : []
    ]);
    return reply({configured,connected:Boolean(profile && Date.parse(profile.expires_at)>Date.now()),
      profile:profile ? {name:profile.profile_name,expiresAt:profile.expires_at} : null,receipt:receipt??null});
  }

  const raw = await boundedText(request,24000);
  if (raw===null) return error('Richiesta troppo grande.',413);
  let body;
  try { body = JSON.parse(raw); } catch { return error('Richiesta non valida.',400); }
  if (body?.action==='start') {
    const state = await seal(key,scope+':state',{expires:Date.now()+600000});
    const params = new URLSearchParams({response_type:'code',client_id:env.LINKEDIN_CLIENT_ID,
      redirect_uri:redirect,state,scope:'openid profile w_member_social'});
    return reply({url:authURL+'authorization?'+params,state});
  }
  if (body?.action==='connect') {
    const state = await unseal(key,scope+':state',body.state);
    if (!(state?.expires>Date.now()) || typeof body.code!=='string' || !body.code || body.code.length>2000) {
      return error('Collegamento scaduto o non valido. Riapri LinkedIn dallo Studio.',400);
    }
    const exchange = await linkedinFetch(authURL+'accessToken',{method:'POST',
      body:new URLSearchParams({grant_type:'authorization_code',code:body.code,redirect_uri:redirect,
        client_id:env.LINKEDIN_CLIENT_ID,client_secret:env.LINKEDIN_CLIENT_SECRET})});
    if (!exchange.ok) return error('LinkedIn non ha convalidato il collegamento. Riprova.',502);
    const {access_token:token,expires_in:seconds} = await exchange.json();
    if (typeof token!=='string' || !token || !Number.isSafeInteger(seconds) || seconds<1 ||
        seconds>31536000 || token.length>6000) return error('LinkedIn ha restituito un token non valido.',502);
    const user = await linkedinFetch(apiURL+'userinfo',{headers:{Authorization:'Bearer '+token}});
    if (!user.ok) return error('Impossibile leggere il profilo LinkedIn.',502);
    const {sub,name} = await user.json();
    if (typeof sub!=='string' || !/^[A-Za-z0-9_-]{1,200}$/.test(sub)) return error('Profilo LinkedIn non valido.',502);
    const expires = Date.now()+seconds*1000;
    const profileName = (typeof name==='string' && name.trim().slice(0,200)) || 'Profilo personale';
    const saved = await rest('workspace_social_accounts',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},
      body:JSON.stringify({...identity,profile_name:profileName,expires_at:new Date(expires).toISOString(),
        token_box:await seal(key,scope+':token',{token,sub,expires})})});
    return saved.ok ? reply({connected:true}) : error('Impossibile salvare il collegamento.',503);
  }
  if (body?.action!=='publish' || body.confirm!==true || !campaign ||
      typeof body.expectedText!=='string' || typeof body.expectedProfile!=='string') {
    return error('Conferma la pubblicazione su LinkedIn.',400);
  }
  return publish();

  async function publish() {
    const [[record],[page],[profile],[previous]] = await Promise.all([
      rest('campaigns?id=eq.'+campaign+'&workspace_id=eq.'+workspace+'&select=title,body,status,starts_at,ends_at').then(dbJSON),
      rest('workspaces?id=eq.'+workspace+'&select=slug').then(dbJSON),
      rest(accounts+'&select=token_box,profile_name').then(dbJSON),
      rest(posts+'&select=state,external_id').then(dbJSON)
    ]);
    if (previous) return reply(previous);
    const now = Date.now();
    if (!page || record?.status!=='published' || (record.starts_at && Date.parse(record.starts_at)>now) ||
        (record.ends_at && Date.parse(record.ends_at)<=now)) return error('La campagna deve essere pubblica e attiva.',409);
    const link = url.origin+'/p/'+encodeURIComponent(page.slug)+'#campagna-'+campaign;
    const text = linkedinText(record,link);
    const secret = profile && await unseal(key,scope+':token',profile.token_box);
    if (!(secret?.expires>now)) return error('Collega il tuo profilo LinkedIn nelle Integrazioni.',409);
    if (profile.profile_name!==body.expectedProfile || text!==body.expectedText) {
      return error('Il profilo o il testo è cambiato. Controlla il contenuto e conferma di nuovo.',409);
    }

    const reserved = await dbJSON(await rest('workspace_social_posts',{method:'POST',
      headers:{Prefer:'resolution=ignore-duplicates,return=representation'},
      body:JSON.stringify({...identity,campaign_id:campaign})}));
    if (!reserved.length) {
      const [existing] = await dbJSON(await rest(posts+'&select=state,external_id'));
      return reply(existing??{state:'pending'});
    }
    let state = 'unknown';
    let external_id = null;
    try {
      const result = await linkedinFetch(apiURL+'ugcPosts',{method:'POST',
        headers:{Authorization:'Bearer '+secret.token,'Content-Type':'application/json','X-Restli-Protocol-Version':'2.0.0'},
        body:JSON.stringify({author:'urn:li:person:'+secret.sub,lifecycleState:'PUBLISHED',
          specificContent:{'com.linkedin.ugc.ShareContent':{shareCommentary:{text},shareMediaCategory:'NONE'}},
          visibility:{'com.linkedin.ugc.MemberNetworkVisibility':'PUBLIC'}})});
      if (result.ok) {
        state = 'sent';
        external_id = result.headers.get('x-restli-id')?.slice(0,300)??null;
      } else if (result.status>=400 && result.status<500 && ![408,409,429].includes(result.status)) {
        state = 'rejected';
      }
    } catch {
      // The provider may have accepted the post before the connection failed.
    }
    const receipt = {state,external_id};
    try {
      await rest(posts+'&state=eq.pending',{method:'PATCH',body:JSON.stringify(receipt)});
    } catch {
      // The existing reservation prevents a duplicate after a storage interruption.
    }
    return reply(receipt);
  }
}
