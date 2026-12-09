import { boundedText } from './request-body.mjs';

const workerModel = '@cf/meta/llama-3.1-8b-instruct-fast';
const instruction = 'Scrivi in italiano una bozza marketing con testo, invito all’azione e metrica. Usa solo prezzi e disponibilità forniti come verificati. Evita sconti fittizi, urgenza artificiale e dati personali. Non pubblicare.';
const manualDraft = 'Obiettivo e pubblico: [descrivi]\nTitolo: [vantaggio verificabile]\nTesto: [offerta e condizioni confermate]\nInvito all’azione: [prossimo passo]\nMetrica: [azione da misurare]';
const openAI = (url, key, model) => ({
  url, headers:{Authorization:'Bearer ' + key},
  body:messages => ({model,messages,max_tokens:512,stream:false}),
  read:result => result.choices?.[0]?.message?.content
});

function providers(env) {
  const values = new Map();
  if (env.AI) values.set('cloudflare', {label:'Workers AI · Llama',run:messages =>
    env.AI.run(workerModel,{messages,max_tokens:512}).then(result => result.response)});
  if (env.OPENROUTER_API_KEY) values.set('openrouter', {
    label:'OpenRouter · modelli free',
    ...openAI('https://openrouter.ai/api/v1/chat/completions',env.OPENROUTER_API_KEY,'openrouter/free')
  });
  if (env.GROQ_API_KEY && env.GROQ_FREE_ENABLED === 'true') values.set('groq', {
    label:'Groq · Llama',
    ...openAI('https://api.groq.com/openai/v1/chat/completions',env.GROQ_API_KEY,'llama-3.1-8b-instant')
  });
  if (env.GEMINI_API_KEY && env.GEMINI_FREE_ENABLED === 'true') values.set('gemini', {
    label:'Gemini · Flash-Lite',
    url:'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent',
    headers:{'x-goog-api-key':env.GEMINI_API_KEY},
    body:messages=>({systemInstruction:{parts:[{text:messages[0].content}]},contents:messages.slice(1).map(item=>({role:item.role==='assistant'?'model':'user',parts:[{text:item.content}]})),generationConfig:{maxOutputTokens:512}}),
    read:result=>result.candidates?.[0]?.content?.parts?.map(part=>part.text??'').join('')
  });
  if (env.OPENAI_API_KEY && env.OPENAI_API_ENABLED === 'true') values.set('openai',{
    label:'OpenAI · ' + (env.OPENAI_MODEL || 'gpt-4.1-mini'),
    ...openAI('https://api.openai.com/v1/chat/completions',env.OPENAI_API_KEY,env.OPENAI_MODEL || 'gpt-4.1-mini')
  });
  if (env.CUSTOM_AI_URL && env.CUSTOM_AI_KEY && env.CUSTOM_AI_MODEL && env.CUSTOM_AI_ZERO_COST === 'true') {
    const url = new URL(env.CUSTOM_AI_URL);
    if (url.protocol === 'https:' && !url.username && !url.password) values.set('custom', {
      label:'Modello personalizzato',
      ...openAI(url.href,env.CUSTOM_AI_KEY,env.CUSTOM_AI_MODEL)
    });
  }
  return values;
}

const labels = {
  cloudflare:'Workers AI · Llama',openrouter:'OpenRouter · modelli free',groq:'Groq · Llama',
  gemini:'Gemini · Flash-Lite',openai:'OpenAI · chiave del servizio',custom:'Endpoint personalizzato'
};

async function workspaceConfiguration(env, headers,target) {
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/workspace_ai_configuration',{
    method:'POST',headers,body:JSON.stringify({target}),signal:AbortSignal.timeout(6000)
  });
  return response.ok ? response.json() : null;
}

function allowedProviders(available, configuration) {
  return [...available]
    .filter(([id])=>!Array.isArray(configuration?.ai_providers)||configuration.ai_providers.includes(id))
    .map(([id,{label}])=>({id,label}));
}

const json = (body,status=200) => Response.json(body,{status,headers:{
  'cache-control':'no-store','x-content-type-options':'nosniff'
}});
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function aiGateway(request, env) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({error:'Origin forbidden'},403);
  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer [A-Za-z0-9._-]+$/.test(authorization)) return json({error:'Authentication required'},401);
  const headers = {Authorization:authorization,apikey:env.SUPABASE_PUBLISHABLE_KEY,'content-type':'application/json'};
  const available = providers(env);
  if (request.method === 'GET') {
    const user = await fetch(env.SUPABASE_URL + '/auth/v1/user',{headers,signal:AbortSignal.timeout(6000)});
    if (!user.ok) return json({error:'Session unavailable'},user.status === 401 || user.status === 403 ? 401 : 503);
    const requested = new URL(request.url).searchParams.get('workspace_id');
    if (requested && !uuid.test(requested)) return json({error:'Invalid workspace'},400);
    const configuration = requested ? await workspaceConfiguration(env,headers,requested) : null;
    if (requested && !configuration?.role) return json({error:'Workspace access denied'},403);
    const usable = allowedProviders(available,configuration);
    if (configuration?.personal_openai) usable.push({id:'openai-personal',label:'OpenAI · chiave personale'});
    const catalog = Object.entries(labels).map(([id,label])=>({id,label:available.get(id)?.label??label,configured:available.has(id)}));
    return json({providers:usable.concat({id:'manual',label:'Modello manuale'}),catalog,
      preferred:configuration?.preferred_ai??null,ollama_model:configuration?.ollama_model??null});
  }
  if (request.method !== 'POST') return json({error:'Method not allowed'},405);
  const text = await boundedText(request,38000);
  if (text === null) return json({error:'Request too large'},413);
  let input;
  try { input = JSON.parse(text); } catch { return json({error:'Invalid JSON'},400); }
  const {workspace_id, prompt, provider, history=[]} = input ?? {};
  if (typeof workspace_id !== 'string' || !uuid.test(workspace_id) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000) {
    return json({error:'Invalid workspace or prompt'},400);
  }
  if (!Array.isArray(history) || history.length>6 || history.some(message=>
    !['user','assistant'].includes(message?.role) || typeof message?.content!=='string' || message.content.length>1400
  )) return json({error:'Invalid conversation'},400);
  if (!available.has(provider) && !['manual','openai-personal'].includes(provider)) return json({error:'Provider unavailable'},400);
  const configuration = await workspaceConfiguration(env,headers,workspace_id);
  if (!['owner','admin','editor'].includes(configuration?.role)) return json({error:'AI access denied'},403);
  if (provider==='manual') return json({provider:'manual',draft:manualDraft});
  let selected = available.get(provider);
  if (provider==='openai-personal') {
    if (!configuration.personal_openai) return json({error:'Personal API access disabled'},403);
    const key = request.headers.get('x-studio-openai-key');
    if (input.confirm_charges!==true || !/^sk-[A-Za-z0-9_-]{20,250}$/.test(key ?? '')) {
      return json({error:'Personal key and charge confirmation required'},400);
    }
    selected = openAI('https://api.openai.com/v1/chat/completions',key,'gpt-4.1-mini');
  } else if (!allowedProviders(available,configuration).some(item=>item.id===provider)) {
    return json({error:'Provider disabled for workspace'},403);
  } else if (provider==='openai' && input.confirm_charges!==true) {
    return json({error:'Charge confirmation required'},400);
  }
  const check = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/reserve_ai_request',{
    method:'POST',headers,body:JSON.stringify({target:workspace_id}),signal:AbortSignal.timeout(6000)
  });
  if (!check.ok) {
    const status = [401,403].includes(check.status) ? check.status : 503;
    return json({error:'AI access unavailable'},status);
  }
  const allowed = await check.json();
  if (!allowed) return json({error:'Daily quota reached',provider:'manual',draft:manualDraft},429);
  const messages = [{role:'system',content:instruction},...history.map(({role,content})=>({role,content})),{role:'user',content:prompt.trim()}];
  try {
    let draft;
    if (selected.run) {
      draft = await selected.run(messages);
    } else {
      const response = await fetch(selected.url,{
        method:'POST',headers:{...selected.headers,'content-type':'application/json'},
        body:JSON.stringify(selected.body(messages)), redirect:'error', signal:AbortSignal.timeout(12000)
      });
      if (!response.ok) {
        if (provider==='openai-personal') return json({error:response.status===401 ? 'OpenAI key rejected' : 'OpenAI request failed'},502);
        throw Error('Provider request failed');
      }
      draft = selected.read(await response.json());
    }
    if (typeof draft !== 'string' || !draft.trim()) throw Error('Empty model response');
    return json({provider,draft:draft.trim().slice(0,8000)});
  } catch {
    return json({provider:'manual',draft:manualDraft});
  }
}
