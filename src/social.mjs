const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const headers = {'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
export const reply = (data,status=200) => Response.json(data,{status,headers});
export const error = (message,status) => reply({error:message},status);
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),char=>char.charCodeAt(0));

export async function encryptionKey(value) {
  try {
    const bytes = decode(value);
    if (bytes.length===32) return await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
  } catch {
    return null;
  }
  return null;
}

export async function seal(key,scope,data) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:encoder.encode(scope)},key,encoder.encode(JSON.stringify(data)));
  return encode(nonce)+'.'+encode(new Uint8Array(box));
}

export async function unseal(key,scope,value) {
  try {
    const [nonce,box,extra] = value.split('.');
    if (extra!==undefined) return null;
    const data = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(nonce),additionalData:encoder.encode(scope)},key,decode(box));
    return JSON.parse(decoder.decode(data));
  } catch {
    return null;
  }
}

export function socialCallback(path) {
  const network = path.includes('linkedin') ? 'linkedin' : 'meta';
  const callbackPath = '/oauth/'+network;
  if (path===callbackPath+'.js') return new Response(`
const params = new URL(location.href).searchParams;
history.replaceState(null, '', '${callbackPath}');
const channel = new BroadcastChannel('studio-${network}');
channel.postMessage({code:params.get('code'),state:params.get('state'),denied:params.has('error')});
channel.close();
document.querySelector('button').addEventListener('click',()=>window.close());
`,{headers:{...headers,'content-type':'application/javascript; charset=utf-8'}});
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Collegamento social</title><h1>Torna allo Studio</h1><p>Lo Studio mostrerà l'esito del collegamento.</p><button>Chiudi questa finestra</button><script src="${callbackPath}.js" defer></script></html>`,{headers:{
    ...headers,'content-type':'text/html; charset=utf-8',
    'content-security-policy':"default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
  }});
}

export async function dbJSON(response) {
  if (!response.ok) throw Error('Social storage unavailable');
  return response.json();
}

export async function socialContext(request,env) {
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
  if (!uuid.test(account)) return error('Sessione non valida.',401);
  const role = await dbJSON(await rest('rpc/workspace_access',{method:'POST',body:JSON.stringify({target:workspace})}));
  if (!['owner','admin'].includes(role)) return error('Permessi insufficienti per questa azienda.',403);
  return {url,workspace,campaign,account,rest};
}

export async function storeReceipt(rest,posts,receipt) {
  try {
    await rest(posts+'&state=eq.pending',{method:'PATCH',body:JSON.stringify(receipt)});
  } catch {
    // The existing reservation prevents a duplicate after a storage interruption.
  }
  return reply(receipt);
}

export async function reservePost(rest,posts,identity,campaign) {
  const reserved = await dbJSON(await rest('workspace_social_posts',{method:'POST',
    headers:{Prefer:'resolution=ignore-duplicates,return=representation'},
    body:JSON.stringify({...identity,campaign_id:campaign})}));
  if (reserved.length) return null;
  const [existing] = await dbJSON(await rest(posts+'&select=state,external_id'));
  return reply(existing??{state:'pending'});
}

export async function campaignDetails(rest,workspace,campaign) {
  const [[record],[page]] = await Promise.all([
    rest('campaigns?id=eq.'+campaign+'&workspace_id=eq.'+workspace+'&select=title,body,status,starts_at,ends_at').then(dbJSON),
    rest('workspaces?id=eq.'+workspace+'&select=slug').then(dbJSON)
  ]);
  const now=Date.now();
  if (!page || record?.status!=='published' || (record.starts_at && Date.parse(record.starts_at)>now) ||
      (record.ends_at && Date.parse(record.ends_at)<=now)) return null;
  return {record,slug:page.slug};
}

export const campaignLink = (origin,slug,campaign) => origin+'/p/'+encodeURIComponent(slug)+'#campagna-'+campaign;

export function socialText(record,link,limit=3000) {
  const content = [record.title,record.body].filter(Boolean).join('\n\n');
  let length = limit-link.length-2;
  const prefix = [];
  for (const char of content) {
    length -= char.length;
    if (length<0) break;
    prefix.push(char);
  }
  return prefix.join('').trimEnd()+'\n\n'+link;
}
