const issuer='https://uts.kiloapps.io';
const gateway='https://ai-gateway.kilo.ai';
const root='/laboratorio/';
const origins=['https://studio55.fra.appwrite.run','https://studio55-cloud.quadrellif90.workers.dev'];
const localOrigin='http://127.0.0.1:3000';
const webOrigin=origins[0];
const clientIdFor=origin=>origin+root+'oauth/kilo-client.json';
const redirectFor=origin=>origin+root+'?kilo=1';
const scope='kilo-gateway:inference';
const redirectUris=[...origins.map(redirectFor),redirectFor(localOrigin)];

export const kiloDefault='kilo-auto/free';
export const freeKilo=value=>value===kiloDefault || (typeof value==='string' && value.length<=120 &&
  /^[a-z0-9._-]+\/[a-z0-9._-]+:free$/.test(value));

export function kiloClientDocument(origin=webOrigin) {
  const site=origins.includes(origin)?origin:webOrigin;
  return {client_id:clientIdFor(site),client_name:'Studio55',
    redirect_uris:[redirectFor(site),redirectFor(localOrigin)],
    grant_types:['authorization_code','refresh_token'],response_types:['code'],token_endpoint_auth_method:'none'};
}

export function kiloDiscovery(origin) {
  if(!origins.includes(origin)&&origin!==localOrigin)return null;
  const clientId=origins.includes(origin)?clientIdFor(origin):clientIdFor(webOrigin);
  return {issuer,clientId,redirectUri:redirectFor(origin),resource:gateway,scope};
}

function form(path,values,clientId=clientIdFor(webOrigin)) {
  return fetch(issuer+path,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(7000),
    body:new URLSearchParams({client_id:clientId,...values})});
}
function clientIdForRequest(url) {
  try {
    const origin=new URL(url).origin;
    return clientIdFor(origins.includes(origin)?origin:webOrigin);
  } catch {return clientIdFor(webOrigin);}
}

async function token(response,clientId=clientIdFor(webOrigin)) {
  if(!response.ok) return null;
  let data;
  try {data=await response.json();} catch {return null;}
  if(data.scope!==scope || !/^Bearer$/i.test(data.token_type??'') ||
    typeof data.access_token!=='string' || !data.access_token ||
    typeof data.refresh_token!=='string' || !data.refresh_token ||
    !Number.isSafeInteger(data.expires_in) || data.expires_in<=0)return null;
  return {source:'oauth',access:data.access_token,refresh:data.refresh_token,until:Date.now()+1000*data.expires_in,clientId};
}

function upstream(path,options={}) {
  return fetch(gateway+'/api/v1'+path,{...options,redirect:'manual',signal:AbortSignal.timeout(17000)});
}

export async function kiloModels() {
  const result=[{id:kiloDefault,name:'Router automatico Kilo Free'}];
  const response=await upstream('/models').catch(()=>null);
  if(response?.ok) {
    const {data}=await response.json();
    if(Array.isArray(data))for(const item of data) {
      if(item.id===kiloDefault || !freeKilo(item.id) ||
        !['prompt','completion'].every(field=>/^0(?:\.0+)?$/.test(String(item.pricing?.[field]))))continue;
      result.push({id:item.id,name:typeof item.name==='string'?item.name.slice(0,120):item.id});
    }
  }
  return result.slice(0,120);
}

export async function kiloConnection(request,section,profiles,body,json,bad) {
  if(section==='kilo' && request.method==='DELETE') {
    return await profiles.exclusive('kilo',async()=>{
      const existing=await profiles.get('kilo');
      if(!existing)return json({});
      const response=await form('/revoke',{token:existing.refresh,token_type_hint:'refresh_token'},
        existing.clientId??clientIdFor(webOrigin)).catch(()=>null);
      if(!response?.ok)return bad('Kilo non ha confermato la revoca. Riprova o revoca l’accesso dal tuo account Kilo.',502);
      await profiles.remove('kilo');
      return json({});
    });
  }
  if(section!=='kilo-oauth' || request.method!=='POST')return bad('Collegamento non disponibile.',404);
  const {code,verifier,redirectUri,responseIssuer}=await body(4200);
  if(responseIssuer!==issuer || !redirectUris.includes(redirectUri) ||
    typeof code!=='string' || !/^[A-Za-z0-9._~-]{8,2000}$/.test(code) ||
    typeof verifier!=='string' || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))return bad('Autorizzazione Kilo non valida.');
  const clientId=clientIdForRequest(request.url);
  return await profiles.exclusive('kilo',async()=>{
    const response=await form('/token',{grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:redirectUri},clientId).catch(()=>null);
    const credentials=response && await token(response,clientId);
    if(!credentials)return bad('Kilo non ha confermato il collegamento. Avvialo di nuovo.',422);
    await profiles.save('kilo',credentials);
    return json({source:'oauth'});
  });
}

export async function rewriteKilo({model=kiloDefault,prompt,format,maxTokens,allowKilo},profiles,json,bad) {
  const structured=format==='marketing-plan'||format==='catalog-import';
  if(!freeKilo(model))return bad('Scegli un modello Kilo gratuito.');
  if(allowKilo!==true)return bad('Conferma l’invio del brief a Kilo Free.');
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>(structured?12000:4500))return bad('Controlla il brief.');
  let credentials=await profiles.get('kilo');
  if(!credentials)return bad('Collega Kilo in Impostazioni AI.',422);
  if(credentials.until<=Date.now()+30000) {
    const refresh=await profiles.exclusive('kilo',async()=>{
      const latest=await profiles.get('kilo');
      if(!latest || latest.until>Date.now()+30000)return {credentials:latest};
      // Kilo rotates on receipt. Mark the old token unusable before making the one permitted attempt.
      await profiles.save('kilo',{...latest,refreshAttempt:true});
      if(latest.refreshAttempt)return {credentials:null};
      const clientId=latest.clientId??credentials.clientId??clientIdFor(webOrigin);
      const response=await form('/token',{grant_type:'refresh_token',refresh_token:latest.refresh},clientId).catch(()=>null);
      if(response?.status===429) {
        await profiles.save('kilo',latest);
        return {later:true};
      }
      const updated=response && await token(response,clientId);
      if(!updated)return {credentials:null};
      await profiles.save('kilo',updated);
      return {credentials:updated};
    });
    if(refresh.later)return bad('Kilo ha chiesto di attendere prima di riprovare.',429);
    credentials=refresh.credentials;
    if(!credentials)return bad('Ricollega il tuo account Kilo in Impostazioni AI.',422);
  }
  const response=await upstream('/chat/completions',{method:'POST',
    headers:{authorization:'Bearer '+credentials.access,'content-type':'application/json'},
    body:JSON.stringify({model,messages:[{role:'user',content:prompt}],max_tokens:Math.min(structured?2200:500,maxTokens??2200),stream:false})}).catch(()=>null);
  if(response?.status===429)return bad('Quota gratuita Kilo esaurita. Riprova più tardi.',429);
  if([401,403].includes(response?.status))return bad('Kilo ha rifiutato il collegamento. Controlla l’autorizzazione.',422);
  if(!response?.ok)return bad('Modello Kilo gratuito temporaneamente non disponibile.',503);
  const copy=(await response.json())?.choices?.[0]?.message?.content;
  return typeof copy==='string' && copy.trim() ? json({copy:copy.trim().slice(0,structured?15000:3200)})
    : bad('Il modello non ha restituito un testo.',502);
}
