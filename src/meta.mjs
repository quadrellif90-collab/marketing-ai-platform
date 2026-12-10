import { creativePath } from './creative.mjs';
import { publishedOrigin } from './branding.mjs';
import { boundedText } from './request-body.mjs';
import { campaignDetails, campaignLink, dbJSON, encryptionKey, error, reply, reservePost,
  seal, socialContext, socialText, storeReceipt, unseal } from './social.mjs';

const scopes = ['pages_show_list','pages_read_engagement','pages_manage_posts','instagram_basic','instagram_content_publish'];
const metaID = /^\d{1,32}$/;
const version = 'v26.0';
const graph = 'https://graph.facebook.com/'+version+'/';
const tokenTTL = 60*86400;
const encoder = new TextEncoder();
const graphFetch = (url,options) => fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});

async function accessToken(fields) {
  const response=await graphFetch(graph+'oauth/access_token?'+new URLSearchParams(fields));
  if (!response.ok) return null;
  const {access_token:token,expires_in:seconds} = await response.json();
  if (typeof token!=='string' || !token || token.length>3000) return null;
  return {token,seconds};
}

function graphClient(key,token) {
  const proof=crypto.subtle.sign('HMAC',key,encoder.encode(token))
    .then(bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join(''));
  return async (edge,query={},data) => {
    const params=new URLSearchParams({...query,appsecret_proof:await proof});
    return graphFetch(graph+edge+'?'+params,{
      method:data ? 'POST' : 'GET',headers:{Authorization:'Bearer '+token},
      body:data ? new URLSearchParams(data) : undefined
    });
  };
}

async function pages(client) {
  const available=[];
  const fields='id,name,access_token,tasks,instagram_business_account{id,username}';
  let after;
  for (let count=0;count<5;count++) {
    const query={fields,limit:'50'};
    if (after) query.after=after;
    const response=await client('me/accounts',query);
    if (!response.ok) return null;
    const result=await response.json();
    for (const page of result.data??[]) {
      if (typeof page.id!=='string' || !metaID.test(page.id) || typeof page.access_token!=='string' ||
          !page.access_token || page.access_token.length>3000 || typeof page.name!=='string' || !page.name.trim() ||
          (!Array.isArray(page.tasks) || !page.tasks.some(task=>['CREATE_CONTENT','MANAGE','PROFILE_PLUS_CREATE_CONTENT','PROFILE_PLUS_MANAGE'].includes(task)))) continue;
      const instagram=page.instagram_business_account;
      const ig=typeof instagram?.id==='string' && metaID.test(instagram.id) &&
        typeof instagram.username==='string' && /^[A-Za-z0-9._]{1,60}$/.test(instagram.username)
        ? {id:instagram.id,username:instagram.username} : null;
      available.push({id:page.id,name:page.name.trim().slice(0,200),token:page.access_token,instagram:ig});
    }
    const next=result.paging?.cursors?.after;
    if (!result.paging?.next || typeof next!=='string' || next===after || next.length>1000) break;
    after=next;
  }
  return available;
}

function safeImageURL(value) {
  if (typeof value!=='string' || value.length>1800 || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol!=='https:' || url.username || url.password || url.port || url.hash ||
      !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(url.hostname) ||
      /\.(localhost|local|internal|test|invalid|example)$/i.test(url.hostname)) return null;
  return url.href;
}

function resultState(response) {
  return response.status>=400 && response.status<500 && ![408,409,429].includes(response.status) ? 'rejected' : 'unknown';
}

async function published(client,edge,data) {
  const response=await client(edge,{},data);
  if (!response.ok) return {state:resultState(response),external_id:null};
  const {id} = await response.json();
  return {state:'sent',external_id:typeof id==='string' ? id.slice(0,300) : null};
}

async function instagramPost(client,instagram,image,caption) {
  const failed={state:'rejected',external_id:null};
  let container;
  try {
    const creation=await client(instagram.id+'/media',{},{image_url:image,caption});
    if (!creation.ok) return failed;
    container=(await creation.json()).id;
    if (typeof container!=='string' || !metaID.test(container)) return failed;
    for (let attempt=0;attempt<3;attempt++) {
      const response=await client(container,{fields:'status_code'});
      if (!response.ok) return failed;
      const {status_code:status}=await response.json();
      if (status==='FINISHED') break;
      if (status!=='IN_PROGRESS' || attempt===2) return failed;
      await new Promise(resolve=>setTimeout(resolve,1500));
    }
  } catch {
    return failed;
  }
  return published(client,instagram.id+'/media_publish',{creation_id:container});
}

export async function meta(request,env) {
  const context=await socialContext(request,env);
  if (context instanceof Response) return context;
  const {url,workspace,campaign,account,rest}=context;
  const scope='meta:'+account+':'+workspace;
  const base='workspace_id=eq.'+workspace+'&account_id=eq.'+account;
  const accounts='workspace_social_accounts?'+base+'&provider=eq.meta';
  const identity={workspace_id:workspace,account_id:account};
  const network=url.searchParams.get('network')??'facebook';
  if (!['facebook','instagram'].includes(network)) return error('Social non supportato.',400);
  const posts='workspace_social_posts?'+base+'&provider=eq.'+network+'&campaign_id=eq.'+campaign;

  if (request.method==='DELETE') {
    const removed=await rest(accounts,{method:'DELETE'});
    return removed.ok ? reply({connected:false}) : error('Impossibile scollegare la pagina.',503);
  }

  const key=await encryptionKey(env.META_TOKEN_KEY);
  const redirect=url.origin+'/oauth/meta';
  const configured=Boolean(key && env.META_APP_ID && env.META_APP_SECRET && env.META_REDIRECT_URI===redirect);
  if (!configured) return request.method==='GET'
    ? reply({configured:false}) : error('Il collegamento Meta richiede configurazione.',503);
  if (request.method==='GET') {
    const [[profile],[receipt],[creative]]=await Promise.all([
      rest(accounts+'&select=token_box,profile_name,expires_at').then(dbJSON),
      campaign ? rest(posts+'&select=state,external_id').then(dbJSON) : [],
      campaign ? campaignCreative() : []
    ]);
    const secret=profile && await unseal(key,scope+':token',profile.token_box);
    return reply({configured,creative:Boolean(creative),connected:Boolean(secret?.expires>Date.now()),receipt:receipt??null,
      profile:profile ? {name:profile.profile_name,expiresAt:profile.expires_at,instagram:secret?.instagram?.username??null} : null});
  }

  const raw=await boundedText(request,24000);
  if (raw===null) return error('Richiesta troppo grande.',413);
  let body;
  try { body=JSON.parse(raw); } catch { return error('Richiesta non valida.',400); }
  if (body?.action==='start') {
    const state=await seal(key,scope+':state',{expires:Date.now()+600000});
    const params=new URLSearchParams({response_type:'code',client_id:env.META_APP_ID,redirect_uri:redirect,state});
    if (env.META_CONFIG_ID) {
      params.set('config_id',env.META_CONFIG_ID);
      params.set('override_default_response_type','true');
    } else {
      params.set('scope',scopes.join(','));
    }
    return reply({url:'https://www.facebook.com/'+version+'/dialog/oauth?'+params,state});
  }
  const graphKey=await crypto.subtle.importKey('raw',encoder.encode(env.META_APP_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  if (body?.action==='connect') {
    const state=await unseal(key,scope+':state',body.state);
    if (!(state?.expires>Date.now()) || typeof body.code!=='string' || !body.code || body.code.length>2000) {
      return error('Collegamento scaduto o non valido. Riapri Meta dallo Studio.',400);
    }
    const app={client_id:env.META_APP_ID,client_secret:env.META_APP_SECRET};
    const initial=await accessToken({...app,redirect_uri:redirect,code:body.code});
    if (!initial) return error('Meta non ha convalidato il collegamento. Riprova.',502);
    const long=await accessToken({...app,grant_type:'fb_exchange_token',fb_exchange_token:initial.token});
    if (!long || !Number.isSafeInteger(long.seconds) || long.seconds<1) {
      return error('Meta non ha rilasciato un’autorizzazione utilizzabile. Riprova.',502);
    }
    const choices=await pages(graphClient(graphKey,long.token));
    if (!choices?.length) return error('Nessuna pagina pubblicabile. Verifica gli accessi alla pagina e i permessi concessi a Meta.',422);
    const selection=await seal(key,scope+':choice',{token:long.token,expires:Date.now()+600000,
      tokenUntil:Date.now()+Math.min(tokenTTL,long.seconds)*1000});
    return reply({selection,choices:choices.map(page=>({id:page.id,name:page.name,instagram:page.instagram?.username??null}))});
  }
  if (body?.action==='select') {
    const choice=await unseal(key,scope+':choice',body.selection);
    if (!(choice?.expires>Date.now()) || !(choice.tokenUntil>Date.now()) || typeof body.page!=='string' || !metaID.test(body.page)) {
      return error('Selezione scaduta o non valida. Ricollega il tuo account Meta.',400);
    }
    const available=await pages(graphClient(graphKey,choice.token));
    const page=available?.find(item=>item.id===body.page);
    if (!page) return error('Questa pagina non è autorizzata per la pubblicazione.',403);
    const saved=await rest('workspace_social_accounts',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},
      body:JSON.stringify({...identity,provider:'meta',profile_name:page.name,expires_at:new Date(choice.tokenUntil).toISOString(),
        token_box:await seal(key,scope+':token',{...page,instagramToken:page.instagram ? choice.token : null,expires:choice.tokenUntil})})});
    return saved.ok ? reply({connected:true}) : error('Impossibile salvare la pagina.',503);
  }
  if (body?.action!=='publish' || body.confirm!==true || !campaign ||
      typeof body.expectedText!=='string' || typeof body.expectedProfile!=='string') {
    return error('Conferma la pubblicazione prima di inviare.',400);
  }

  const [details,[profile],[previous],[creative]]=await Promise.all([
    campaignDetails(rest,workspace,campaign),rest(accounts+'&select=token_box').then(dbJSON),
    rest(posts+'&select=state,external_id').then(dbJSON),campaignCreative()
  ]);
  if (previous) return reply(previous);
  if (!details) return error('La campagna deve essere pubblica e attiva.',409);
  if (Boolean(creative)!==(body.expectedCreative===true)) {
    return error('La grafica è cambiata. Controlla la campagna e conferma di nuovo.',409);
  }
  const image=creative ? publishedOrigin(env,url)+creativePath(campaign) : network==='instagram' ? safeImageURL(body.image) : null;
  if (network==='instagram' && !image) return error('Inserisci l’indirizzo HTTPS di un’immagine JPEG pubblica.',400);
  const secret=profile && await unseal(key,scope+':token',profile.token_box);
  if (!(secret?.expires>Date.now()) || (network==='instagram' && !secret.instagram)) {
    return error('Collega la pagina o il profilo professionale in Integrazioni.',409);
  }
  const profileName=network==='instagram' ? '@'+secret.instagram.username : secret.name;
  const text=socialText(details.record,campaignLink(publishedOrigin(env,url),details.slug,campaign),network==='instagram' ? 2200 : 3000);
  if (profileName!==body.expectedProfile || text!==body.expectedText) {
    return error('La pagina o il testo è cambiato. Controlla il contenuto e conferma di nuovo.',409);
  }
  const existing=await reservePost(rest,posts,{...identity,provider:network},campaign);
  if (existing) return existing;
  const client=graphClient(graphKey,network==='instagram' ? secret.instagramToken : secret.token);
  let result;
  try {
    result=network==='facebook'
      ? await (image ? published(client,secret.id+'/photos',{url:image,caption:text})
        : published(client,secret.id+'/feed',{message:text}))
      : await instagramPost(client,secret.instagram,image,text);
  } catch {
    result={state:'unknown',external_id:null};
  }
  return storeReceipt(rest,posts,result);

  function campaignCreative() {
    return rest('campaign_creatives?select=campaign_id&campaign_id=eq.'+campaign).then(dbJSON);
  }
}
