export function aiBrowser({get,api,bind,notice,account,isOffline,onChange}) {
  const form=get('ai-preferences');
  const status=get('ai-settings-status');
  const namespace='studio55-provider-pkce';
  const legacyNamespace='studio55-openrouter-pkce';
  const initializing=new URL(location.href);
  const provider=initializing.searchParams.get('kilo')==='1'?'kilo':'openrouter';
  const callback=initializing.searchParams.get(provider==='kilo'?'state':'ai_state');
  const responseIssuer=initializing.searchParams.get('iss');
  const code=initializing.searchParams.get('code');
  const denied=initializing.searchParams.get('error');
  if(callback)history.replaceState(null,'',initializing.pathname);
  const defaults={textProvider:'template',onlineModel:'openrouter/free',kiloModel:'kilo-auto/free',ollama:'',lmstudio:'',
    imageProvider:'horde',hordeModel:'',localai:''};
  let saved={available:false,preferences:defaults,connections:{}};
  let seq=0, hydrated=false, loading=null;
  const snapshot=()=>saved;
  const validModels=name=>Array.from(form.elements[name].options);
  const option=(value,label)=>Object.assign(document.createElement('option'),{value,textContent:label});
  const updateInputs=()=>{
    for(const id of ['openrouter','horde','kilo']) {
      const connected=saved.connections[id];
      get(id+'-status').textContent=connected==='expired'?'Da ricollegare':connected==='oauth'?'Account collegato':connected?'Chiave salvata':'Da collegare';
      get(id+'-status').classList.toggle('connected',Boolean(connected));
      get('remove-'+id).hidden=!connected;
      if(id!=='kilo')get(id+'-form').querySelector('button').disabled=!saved.available;
    }
    get('connect-openrouter').disabled=!saved.available;
    get('connect-kilo').disabled=!saved.available||!saved.kiloOAuth;
    form.querySelector('button:not([type])').disabled=!saved.available;
    for(const name of ['onlineModel','kiloModel']) {
      const model=saved.preferences[name]??defaults[name];
      if(!validModels(name).some(item=>item.value===model))form.elements[name].add(option(model,model));
    }
    for(const [name,value] of Object.entries(saved.preferences)) form.elements[name].value=value;
    status.textContent=saved.available?'Le preferenze e i collegamenti sono personali.':
      isOffline()?'Connettiti per modificare i collegamenti.':'Salvataggio AI non disponibile in questo ambiente.';
    onChange(saved);
  };
  function reset() {
    seq++;
    hydrated=false;loading=null;
    saved={available:false,preferences:defaults,connections:{}};
    for(const id of ['openrouter','horde'])get(id+'-form').reset();
    updateInputs();
  }
  async function load() {
    if(isOffline()||!account()||hydrated)return;
    if(loading)return loading;
    const request=++seq;
    loading=api('ai').then(value=>{
      if(request!==seq)return;
      saved=value;hydrated=true;updateInputs();
    }).finally(()=>{if(request===seq)loading=null;});
    return loading;
  }
  async function loadModels() {
    await load();
    if(isOffline()||!account())return;
    const id=account().id;
    const lists=await Promise.all([api('ai/modelli'),saved.kiloOAuth?api('ai/modelli-kilo'):[]]);
    if(account()?.id!==id)return;
    for(const [index,name] of ['onlineModel','kiloModel'].entries()) {
      if(!lists[index].length)continue;
      const current=form.elements[name].value || saved.preferences[name] || defaults[name];
      form.elements[name].replaceChildren(...lists[index].map(item=>option(item.id,item.name)));
      if(!validModels(name).some(item=>item.value===current))form.elements[name].add(option(current,current));
      form.elements[name].value=current;
    }
  }
  function saveLocation() {
    if(!saved.available||isOffline())throw Error('Connettiti per salvare le impostazioni AI.');
    return account()?.id;
  }
  bind(form,'submit',async()=>{
    const id=saveLocation();
    const preferences=await api('ai','PUT',Object.fromEntries(new FormData(form)));
    if(account()?.id!==id)return;
    saved={...saved,preferences};
    updateInputs();notice('Preferenze AI salvate.');
  });
  for(const provider of ['openrouter','horde']) {
    const connection=get(provider+'-form');
    bind(connection,'submit',async()=>{
      const id=saveLocation();
      const key=connection.elements.key.value.trim();
      connection.reset();
      const {source}=await api('ai/'+provider,'PUT',{key});
      if(account()?.id!==id)return;
      saved.connections={...saved.connections,[provider]:source};
      updateInputs();notice('Collegamento salvato.');
    });
  }
  for(const name of ['openrouter','horde','kilo']) {
    bind(get('remove-'+name),'click',async()=>{
      const id=saveLocation();
      await api('ai/'+name,'DELETE');
      if(account()?.id!==id)return;
      saved.connections={...saved.connections,[name]:null};
      updateInputs();notice('Collegamento rimosso da Studio55.');
    });
  }
  const hex=bytes=>Array.from(new Uint8Array(bytes),item=>item.toString(16).padStart(2,'0')).join('');
  for(const name of ['openrouter','kilo'])bind(get('connect-'+name),'click',async()=>{
    const user=saveLocation();
    const verifier=hex(crypto.getRandomValues(new Uint8Array(32)));
    const state=hex(crypto.getRandomValues(new Uint8Array(24)));
    const challenge=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    const returnTo=new URL('/laboratorio/',location.origin);
    let params,target;
    if(name==='kilo'){
      const config=saved.kiloOAuth;
      if(!config)throw Error('Apri Studio55 online per collegare Kilo.');
      returnTo.searchParams.set('kilo','1');
      if(returnTo.href!==config.redirectUri && location.origin!=='http://127.0.0.1:3000')throw Error('Indirizzo di ritorno Kilo non configurato.');
      target=new URL(config.issuer+'/authorize');
      params={client_id:config.clientId,redirect_uri:returnTo.href,response_type:'code',scope:config.scope,resource:config.resource,state};
    }else{
      returnTo.searchParams.set('ai_state',state);
      target=new URL('https://openrouter.ai/auth');
      params={callback_url:returnTo.href,key_label:'Studio55'};
    }
    sessionStorage.setItem(namespace,JSON.stringify({name,state,verifier,user,returnTo:returnTo.href,expires:Date.now()+600000}));
    target.search=new URLSearchParams({...params,code_challenge:challenge,code_challenge_method:'S256'});
    location.assign(target.href);
  });
  async function finishOAuth() {
    if(!callback)return false;
    const raw=sessionStorage.getItem(namespace) || (provider==='openrouter'?sessionStorage.getItem(legacyNamespace):null);
    sessionStorage.removeItem(namespace);
    sessionStorage.removeItem(legacyNamespace);
    const attempt=raw?JSON.parse(raw):null;
    const label=provider==='kilo'?'Kilo':'OpenRouter';
    if(!attempt || (attempt.name??'openrouter')!==provider || attempt.state!==callback ||
      attempt.user!==account()?.id || attempt.expires<Date.now())
      throw Error('Collegamento '+label+' scaduto. Avvialo di nuovo.');
    if(denied||!code)throw Error('Il collegamento a '+label+' è stato interrotto.');
    const {source}=await api('ai/'+provider+'-oauth','POST',{code,verifier:attempt.verifier,
      ...(provider==='kilo'?{redirectUri:attempt.returnTo,responseIssuer}:{})});
    await load();
    saved.connections={...saved.connections,[provider]:source};
    updateInputs();notice('Account '+label+' collegato.');
    return true;
  }
  bind(get('detect-local'),'click',async()=>{
    const output=get('detect-status');
    output.textContent='Ricerca sul dispositivo…';
    const targets=[
      ['ollama','Ollama','http://127.0.0.1:11434/api/tags',data=>data.models.map(model=>model.name)],
      ['lmstudio','LM Studio','http://127.0.0.1:1234/v1/models',data=>data.data.map(model=>model.id)]
    ];
    const results=await Promise.all(targets.map(async ([name,label,url,read])=>{
      try {
        const response=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(3500)});
        if(!response.ok)throw Error();
        const models=read(await response.json()).filter(model=>typeof model==='string');
        get(name+'-models').replaceChildren(...models.map(model=>option(model,model)));
        if(models.length===1 && !form.elements[name].value)form.elements[name].value=models[0];
        return models.length?label+' · '+models.length+' modelli':label+' · nessun modello installato';
      } catch {
        get(name+'-models').replaceChildren();
        return label+' · non raggiungibile';
      }
    }));
    output.textContent=results.join(' / ');
  });
  const localModel=kind=>saved.preferences[kind]||'';
  return {load,loadModels,finishOAuth,reset,snapshot,localModel};
}

export async function generateLocalAI(kind,model,prompt,structured=false) {
  if(!/^[a-zA-Z0-9._:/-]{1,100}$/.test(model))throw Error('Indica un modello installato in Impostazioni AI.');
  const ollama=kind==='ollama';
  const maxTokens=structured?2200:500;
  let response;
  try {
    response=await fetch(ollama?'http://127.0.0.1:11434/api/generate':'http://127.0.0.1:1234/v1/chat/completions',{
      method:'POST',credentials:'omit',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(120000),
      body:JSON.stringify(ollama?{model,prompt,...(structured?{format:'json'}:{}),stream:false,options:{num_predict:maxTokens}}:
        {model,messages:[{role:'user',content:prompt}],max_tokens:maxTokens,stream:false})
    });
  } catch {throw Error('Motore locale non raggiungibile. Avvialo su questo dispositivo o usa OpenRouter dal telefono.');}
  if(!response.ok)throw Error('Il motore locale non ha risposto. Verifica che il modello sia installato.');
  const data=await response.json();
  return ollama?data.response:data.choices?.[0]?.message?.content;
}
