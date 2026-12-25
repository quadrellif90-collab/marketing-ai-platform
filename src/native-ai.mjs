import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

import { freeKilo, kiloDefault, kiloDiscovery, kiloModels, kiloConnection } from './native-kilo.mjs';

const router='https://openrouter.ai/api/v1';
const table='/tablesdb/studio55-mirror/tables/studio-ai-connections/rows/';
const freeRouter='openrouter/free';
const freeModel=value=>value===freeRouter ||
  (typeof value==='string' && /^~?[a-z0-9._-]+\/[a-z0-9._-]+:free$/i.test(value) && value.length<=120);
const localName=value=>typeof value==='string' && /^[\w.:/-]{1,100}$/.test(value) ? value : '';
const validKey=(provider,value)=>typeof value==='string' && (provider==='openrouter'
  ? /^sk-or-[A-Za-z0-9_-]{20,150}$/.test(value)
  : /^[A-Za-z0-9_-]{10,80}$/.test(value) && value!=='0000000000');
const oneOf=(value,values)=>values.includes(value) ? value : values[0];

export function aiProfiles(system,user,encodedKey) {
  const available=/^[A-Za-z0-9_-]{43}$/.test(encodedKey??'');
  const key=available ? Buffer.from(encodedKey,'base64url') : null;
  const id=slot=>createHash('sha256').update('studio55-ai:'+user+':'+slot).digest('hex').slice(0,36);
  const seal=(value,row)=>{
    const nonce=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',key,nonce);
    cipher.setAAD(Buffer.from(row));
    return ['1',nonce,Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]),cipher.getAuthTag()]
      .map(value=>typeof value==='string'?value:value.toString('base64url')).join('.');
  };
  async function get(slot) {
    if(!available)return null;
    const row=id(slot);
    const record=await system(table+row,{missing:true});
    if(!record)return null;
    const [version,nonce,ciphertext,tag]=record.payload.split('.');
    if(version!=='1')throw Error('Formato impostazioni AI non disponibile.');
    const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(nonce,'base64url'));
    decipher.setAAD(Buffer.from(row));
    decipher.setAuthTag(Buffer.from(tag,'base64url'));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(ciphertext,'base64url')),decipher.final()]));
  }
  async function save(slot,value) {
    const row=id(slot);
    await system(table+row,{method:'PUT',data:{data:{payload:seal(value,row)},permissions:[]}});
  }
  async function remove(slot) {
    await system(table+id(slot),{method:'DELETE',missing:true});
  }
  async function exclusive(slot,task) {
    if(!available)throw Object.assign(Error('Salvataggio AI non disponibile.'),{status:503});
    const lock=id('lock-'+slot);
    await system(table.slice(0,-1),{method:'POST',data:{rowId:lock,
      data:{payload:seal({locked:true},lock)},permissions:[]}});
    try {return await task();}
    finally {await system(table+lock,{method:'DELETE',missing:true});}
  }
  return {available,get,save,remove,exclusive};
}

export function aiPreferences(data={}) {
  return {
    textProvider:oneOf(data.textProvider,['template','remote','kilo','ollama','lmstudio']),
    onlineModel:freeModel(data.onlineModel)?data.onlineModel:freeRouter,
    kiloModel:freeKilo(data.kiloModel)?data.kiloModel:kiloDefault,
    ollama:localName(data.ollama),lmstudio:localName(data.lmstudio),
    imageProvider:oneOf(data.imageProvider,['horde','stable','localai']),
    hordeModel:oneOf(data.hordeModel,['','SDXL 1.0','AlbedoBase XL (SDXL)','Juggernaut XL']),
    localai:localName(data.localai)
  };
}

const upstream=async (path,options={})=>fetch(router+path,{...options,redirect:'manual',signal:AbortSignal.timeout(20000)});
const bearer=key=>({authorization:'Bearer '+key,'content-type':'application/json'});

export async function aiSettings(request,section,profiles,body,json,bad) {
  const {method}=request;
  if (!section && method==='GET') {
    const [preferences,openrouter,horde,kilo]=await Promise.all(['preferences','openrouter','horde','kilo'].map(profiles.get));
    return json({available:profiles.available,preferences:aiPreferences(preferences??{}),
      kiloOAuth:kiloDiscovery(new URL(request.url??'https://invalid.example').origin),
      connections:{openrouter:openrouter?.source??null,horde:horde?.source??null,kilo:kilo?.refreshAttempt?'expired':kilo?.source??null}});
  }
  if(section==='modelli' && method==='GET') {
    const response=await upstream('/models').catch(()=>null);
    const output=[{id:freeRouter,name:'Router automatico gratuito'}];
    if(response?.ok) {
      const models=(await response.json()).data;
      if(Array.isArray(models)) for(const item of models) {
        if(item.id===freeRouter || !freeModel(item.id))continue;
        if(!['prompt','completion'].every(field=>/^0(?:\.0+)?$/.test(String(item.pricing?.[field]))))continue;
        output.push({id:item.id,name:typeof item.name==='string'?item.name.slice(0,120):item.id});
      }
    }
    return json(output.slice(0,120));
  }
  if(section==='modelli-kilo' && method==='GET')return json(await kiloModels());
  if(!profiles.available)return bad('Il salvataggio AI non è configurato sul server.',503);
  if(['kilo','kilo-oauth'].includes(section))return await kiloConnection(request,section,profiles,body,json,bad);
  if(!section && method==='PUT') {
    const preferences=aiPreferences(await body(3500));
    await profiles.save('preferences',preferences);
    return json(preferences);
  }
  if(section==='openrouter-oauth' && method==='POST') {
    const {code,verifier}=await body(4000);
    if(typeof code!=='string' || !/^[A-Za-z0-9._~-]{8,2000}$/.test(code) ||
       typeof verifier!=='string' || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))return bad('Autorizzazione OpenRouter non valida.');
    const response=await upstream('/auth/keys',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({code,code_verifier:verifier,code_challenge_method:'S256'})});
    if(!response.ok)return bad('OpenRouter ha rifiutato il collegamento. Avvialo di nuovo.',422);
    const {key}=await response.json();
    if(!validKey('openrouter',key))return bad('OpenRouter non ha fornito una chiave utilizzabile.',502);
    await profiles.save('openrouter',{key,source:'oauth'});
    return json({source:'oauth'});
  }
  if(!['openrouter','horde'].includes(section))return bad('Collegamento non disponibile.',404);
  if(method==='DELETE') {
    await profiles.remove(section);
    return json({});
  }
  if(method==='PUT') {
    const {key}=await body(1200);
    if(!validKey(section,key))return bad('Controlla il formato della chiave.');
    if(section==='openrouter') {
      const response=await upstream('/key',{headers:bearer(key)});
      if([401,403].includes(response.status))return bad('OpenRouter ha rifiutato la chiave.',422);
      if(!response.ok)return bad('Impossibile verificare la chiave su OpenRouter. Riprova.',503);
    }
    await profiles.save(section,{key,source:'manual'});
    return json({source:'manual'});
  }
  return bad('Metodo non consentito.',405);
}

export async function rewriteOnline({key,prompt,format,maxTokens,model=freeRouter},profiles,json,bad) {
  const structured=format==='marketing-plan'||format==='catalog-import';
  if(!freeModel(model))return bad('Scegli un modello OpenRouter gratuito.');
  if(typeof prompt!=='string' || !prompt.trim() || prompt.length>(structured?12000:4500))return bad('Controlla il brief.');
  const credential=key===undefined?(await profiles.get('openrouter'))?.key:key;
  if(!validKey('openrouter',credential))return bad('Collega OpenRouter in Impostazioni AI.',422);
  const response=await upstream('/chat/completions',{method:'POST',headers:bearer(credential),
    body:JSON.stringify({model,messages:[{role:'user',content:prompt}],max_tokens:Math.min(structured?2200:500,maxTokens??2200),stream:false})});
  if([401,403].includes(response.status))return bad('OpenRouter ha rifiutato la chiave. Controlla il collegamento.',422);
  if(response.status===429)return bad('Quota gratuita OpenRouter esaurita. Riprova più tardi.',429);
  if(!response.ok)return bad('Modello gratuito non disponibile. Prova il router automatico.',503);
  const data=await response.json();
  const copy=data?.choices?.[0]?.message?.content;
  return typeof copy==='string' && copy.trim() ? json({copy:copy.trim().slice(0,structured?15000:3200)})
    : bad('Il modello non ha restituito un testo.',502);
}
