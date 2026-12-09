import { publishedOrigin } from './branding.mjs';
import { boundedText } from './request-body.mjs';

const provider = 'linkedin';
const authURL = 'https://www.linkedin.com/oauth/v2/';
const apiURL = 'https://api.linkedin.com/v2/';
import { dbJSON, encryptionKey, seal, unseal, reply, error, socialContext, socialText, campaignDetails, campaignLink, reservePost, storeReceipt } from './social.mjs';

function linkedinFetch(url,options) {
  return fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});
}

export async function linkedin(request,env) {
  const context = await socialContext(request,env);
  if (context instanceof Response) return context;
  const {url,workspace,campaign,account,rest} = context;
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
  const redirect = url.origin+'/oauth/linkedin';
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
    const [details,[profile],[previous]] = await Promise.all([
      campaignDetails(rest,workspace,campaign),
      rest(accounts+'&select=token_box,profile_name').then(dbJSON),
      rest(posts+'&select=state,external_id').then(dbJSON)
    ]);
    if (previous) return reply(previous);
    if (!details) return error('La campagna deve essere pubblica e attiva.',409);
    const link = campaignLink(publishedOrigin(env,url),details.slug,campaign);
    const text = socialText(details.record,link);
    const secret = profile && await unseal(key,scope+':token',profile.token_box);
    if (!(secret?.expires>Date.now())) return error('Collega il tuo profilo LinkedIn nelle Integrazioni.',409);
    if (profile.profile_name!==body.expectedProfile || text!==body.expectedText) {
      return error('Il profilo o il testo è cambiato. Controlla il contenuto e conferma di nuovo.',409);
    }
    const existing = await reservePost(rest,posts,identity,campaign);
    if (existing) return existing;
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
    return storeReceipt(rest,posts,{state,external_id});
  }
}
