export function marketingBrowser({get,el,bind,notice,api,workspace,isOffline,applyCampaign,file,planner,imageProviders,ai,generateLocalAI}) {
  const form=get('assistant-brief');
  const provider=get('assistant-provider');
  const model=get('assistant-model');
  const imagePrompt=get('assistant-image-prompt');
  const actionList=get('assistant-actions');
  const history=get('assistant-history');
  const photo=get('assistant-photo');
  const imageProvider=get('assistant-image-provider');
  const imageStatus=get('assistant-photo-status');
  let activeWorkspace, current, pending, image, photoBlob, photoRun, records=[], selected;
  const canEdit=()=>['owner','admin','editor'].includes(workspace()?.role);
  function actions() {
    get('assistant-photo-generate').hidden=!canEdit();
    get('assistant-revise').hidden=!current||!canEdit()||isOffline();
    get('assistant-remove').hidden=isOffline()||!['owner','admin'].includes(workspace()?.role)||
      !records.some(item=>item.id===current?.id);
  }

  function clearImage() {
    if(image)URL.revokeObjectURL(image);
    image=null;photoBlob=null;photo.removeAttribute('src');photo.hidden=true;
    get('assistant-download-photo').hidden=true;
  }
  function show(entry) {
    current=entry;
    for (const id of ['assistant-strategy','assistant-actions','assistant-result-copy','assistant-use','assistant-export']) get(id).hidden=!entry;
    actions();
    clearImage();
    imageStatus.textContent='';
    get('assistant-result').hidden=false;
    if(!entry) {
      get('assistant-result-title').textContent='Immagine generata';
      return;
    }
    get('assistant-result-title').textContent=entry.plan.title;
    get('assistant-strategy').textContent=entry.plan.strategy;
    get('assistant-copy').value=entry.plan.copy;
    imagePrompt.value=entry.plan.imagePrompt;
    actionList.replaceChildren();
    for(const action of entry.plan.actions){
      const item=el('li',undefined,actionList);
      el('strong',action.when+' · '+action.channel,item);
      el('p',action.action,item);
      el('small','Misura: '+action.metric,item);
    }
  }

  function renderHistory() {
    history.replaceChildren();
    for(const entry of records){
      const item=el('button',entry.plan.title,history);
      item.type='button';item.className='quiet';
      bind(item,'click',()=>{
        if(pending)throw Error('Salva o esporta prima il piano in lavorazione.');
        selected=entry;
        for(const [name,value] of Object.entries(entry.brief)) form.elements[name].value=value;
        form.elements.note.value=entry.note??'';
        show(entry);
        notice('Piano ripreso. Modifica il brief per creare la prossima iterazione.');
      });
    }
  }

  async function load(more=false) {
    const company=workspace();
    if(!company)return;
    const id=company.id;
    get('assistant-generate-actions').hidden=!canEdit();
    get('assistant-readonly').hidden=canEdit();
    if(activeWorkspace!==id) {
      photoRun?.abort();
      activeWorkspace=id;records=[];selected=null;current=null;pending=null;clearImage();form.reset();
      applyPreferences(ai().preferences);
      get('assistant-result').hidden=true;get('assistant-save').hidden=true;
      renderHistory();
    }
    get('assistant-more').hidden=true;
    get('assistant-status').textContent=isOffline()?'Offline. I piani nuovi si possono esportare. La memoria aziendale richiede una connessione.':'';
    if(isOffline())return;
    const cursor=more&&records.length?'?after='+records.at(-1).id:'';
    const items=await api('aziende/'+id+'/assistente'+cursor);
    if(workspace()?.id!==id)return;
    records=more?[...records,...items]:items;
    renderHistory();
    actions();
    get('assistant-more').hidden=items.length!==20;
    const queued=queuedPhoto(id);
    if(queued&&!photoRun&&canEdit()){
      if(get('assistant-result').hidden){
        const entry=items.find(item=>item.id===queued.task);
        show(entry??null);
      }
      if((current?.id??null)===(queued.task??null)) runPhoto('',null,queued).catch(error=>{imageStatus.textContent=error.message;});
    }
  }

  async function updateMemory() {
    const item=pending;
    if(!item||item.workspace!==workspace()?.id)return;
    if(isOffline())throw Error('Per aggiornare la memoria serve una connessione.');
    const saved=await api('aziende/'+item.workspace+'/assistente/'+item.id,'PUT',item);
    if(workspace()?.id!==item.workspace)return;
    if(pending===item)pending=null;
    current=saved;
    get('assistant-save').hidden=true;
    records=[saved,...records.filter(record=>record.id!==saved.id)];
    renderHistory();
    actions();
    notice('Piano salvato nella memoria dell’azienda.');
  }

  function toggleProvider(){
    get('assistant-model-field').hidden=!['ollama','lmstudio'].includes(provider.value);
    const kind=provider.value;
    const online=['kilo','remote'].includes(kind);
    const profile=ai();
    const label=kind==='kilo'?'Kilo':'OpenRouter';
    const connected=profile.connections[kind==='kilo'?'kilo':'openrouter'];
    get('assistant-kilo-field').hidden=kind!=='kilo';
    get('assistant-text-connection').textContent=!online?'':connected && connected!=='expired'
      ? 'Modello gratuito · '+profile.preferences[kind==='kilo'?'kiloModel':'onlineModel']
      : 'Collega '+label+' in Impostazioni AI.';
  }
  provider.addEventListener('change',()=>{
    model.value=ai().preferences[provider.value]||'';
    toggleProvider();
  });
  function toggleImageProvider() {
    get('assistant-horde-settings').hidden=imageProvider.value!=='horde';
    get('assistant-local-image-field').hidden=imageProvider.value!=='localai';
    get('assistant-image-connection').textContent=imageProvider.value!=='horde'?'':ai().connections.horde
      ? 'Token AI Horde salvato.':'Salva il token in Impostazioni AI o seleziona la demo per questo incarico.';
  }
  imageProvider.addEventListener('change',toggleImageProvider);
  function applyPreferences(preferences) {
    provider.value=preferences.textProvider;
    get('assistant-kilo-consent').checked=false;
    model.value=preferences[provider.value]||'';
    imageProvider.value=preferences.imageProvider;
    get('assistant-horde-model').value=preferences.hordeModel;
    get('assistant-local-image-model').value=preferences.localai;
    toggleProvider();
    toggleImageProvider();
  }
  function photoConfig() {
    const online=imageProvider.value==='horde';
    if(online&&isOffline())throw Error('AI Horde richiede una connessione.');
    const demo=get('assistant-image-demo').checked;
    const imageModel=get(online?'assistant-horde-model':'assistant-local-image-model').value.trim();
    if(online && ai().connections.horde && !demo)return {saved:true,model:imageModel};
    try {return imageProviders.config({provider:imageProvider.value,model:imageModel,demo});}
    catch(error) {get('assistant-photo-settings').open=true;throw error;}
  }

  bind(form,'submit',async event=>{
    if(pending)throw Error('Salva o esporta prima il piano in lavorazione.');
    const company=workspace();
    if(!canEdit())throw Error('Permessi insufficienti.');
    const withPhoto=event.submitter?.value==='both';
    if(withPhoto&&(photoRun||queuedPhoto(company.id)))throw Error('C’è già un’immagine in lavorazione per questa azienda.');
    const settings=withPhoto?photoConfig():null;
    const raw=Object.fromEntries(new FormData(form));
    const data=planner.brief(raw);
    const kind=provider.value;
    const selectedModel=model.value.trim();
    const previous=selected?[selected,...records.filter(item=>item.id!==selected.id)]:records;
    const context=kind==='kilo'?planner.prompt(data,{sector:company.sector},[]):planner.prompt(data,company,previous);
    let response;
    if(['kilo','remote'].includes(kind)){
      const kilo=kind==='kilo';
      const label=kilo?'Kilo':'OpenRouter';
      const profile=ai();
      if(isOffline())throw Error(label+' richiede una connessione.');
      const connected=profile.connections[kilo?'kilo':'openrouter'];
      if(!connected || connected==='expired')throw Error('Collega '+label+' in Impostazioni AI.');
      const allowKilo=kilo&&get('assistant-kilo-consent').checked;
      if(kilo&&!allowKilo) {
        get('assistant-photo-settings').open=true;
        get('assistant-kilo-consent').focus();
        throw Error('Conferma l’invio del brief a Kilo Free.');
      }
      get('assistant-kilo-consent').checked=false;
      response=(await api('aziende/'+company.id+'/riscrivi','POST',{
        provider:kind,allowKilo,model:profile.preferences[kilo?'kiloModel':'onlineModel'],prompt:context,format:'marketing-plan'})).copy;
    }else if(kind==='template')response=planner.draft(data,company,previous[0]);
    else{
      response=await generateLocalAI(kind,selectedModel,context,true);
    }
    if(workspace()?.id!==company.id)return;
    const plan=planner.read(response);
    const entry={id:crypto.randomUUID(),workspace:company.id,brief:data,plan,note:raw.note,
      provider:['remote','kilo'].includes(kind)?'remote':kind==='template'?'template':'local'};
    show(entry);
    const visual=get('assistant-visual').value.trim()||plan.imagePrompt;
    imagePrompt.value=visual;
    if(isOffline()) {
      notice('Piano pronto. Esportalo per conservarlo su questo dispositivo.');
      if(withPhoto)await runPhoto(visual,settings);
      return;
    }
    pending=entry;
    get('assistant-save').hidden=false;
    await updateMemory();
    if(withPhoto&&workspace()?.id===company.id)await runPhoto(visual,settings);
  });

  bind(get('assistant-more'),'click',()=>load(true));
  bind(get('assistant-save'),'click',updateMemory);
  bind(get('assistant-revise'),'click',async()=>{
    if(!current)return;
    if(pending)throw Error('Salva prima il piano in lavorazione.');
    if(isOffline())throw Error('Per aggiornare la memoria serve una connessione.');
    const plan=planner.read({...current.plan,copy:get('assistant-copy').value,imagePrompt:imagePrompt.value});
    pending={...current,id:crypto.randomUUID(),workspace:workspace().id,plan,note:form.elements.note.value};
    get('assistant-save').hidden=false;
    await updateMemory();
  });
  bind(get('assistant-remove'),'click',async()=>{
    if(!current||pending||!records.some(record=>record.id===current.id))return;
    if(!confirm('Eliminare questo piano dalla memoria dell’azienda?'))return;
    const id=workspace().id;
    await api('aziende/'+id+'/assistente/'+current.id,'DELETE');
    if(workspace()?.id!==id)return;
    selected=null;current=null;clearImage();
    get('assistant-result').hidden=true;
    await load();
    notice('Piano eliminato.');
  });
  bind(get('assistant-export'),'click',()=>{
    if(!current)return;
    file('studio55-piano-marketing.json',JSON.stringify({...current,plan:{...current.plan,copy:get('assistant-copy').value,imagePrompt:imagePrompt.value}},null,2),'application/json');
    if(pending){pending=null;get('assistant-save').hidden=true;}
  });
  function queuedPhoto(company) {
    try {
      const job=JSON.parse(sessionStorage.getItem('studio55-image-'+company));
      return imageProviders.validID(job?.id)?job:null;
    } catch {return null;}
  }
  function rememberPhoto(company,job) {
    try {
      if(job)sessionStorage.setItem('studio55-image-'+company,JSON.stringify(job));
      else sessionStorage.removeItem('studio55-image-'+company);
    } catch { /* The current tab can still display the result. */ }
  }
  async function runPhoto(prompt,settings,queued) {
    if(photoRun)throw Error('Un’immagine è già in lavorazione.');
    const company=workspace().id;
    const task=current?.id??null;
    if(queued && (queued.task??null)!==task)throw Error('Apri il piano associato per riprendere la generazione.');
    const controller=new AbortController();
    photoRun=controller;
    get('assistant-photo-generate').disabled=true;
    get('assistant-image-only').disabled=true;
    imageStatus.textContent='Creazione dell’immagine in corso…';
    const sameView=()=>workspace()?.id===company&&(current?.id??null)===task;
    try {
      let result;
      if(queued)result={job:queued.id};
      else if(settings.saved)result=await api('aziende/'+company+'/immagine-ai','POST',{prompt,model:settings.model});
      else result=await imageProviders.start(prompt,settings,controller.signal);
      let blob=result.image;
      if(result.job){
        rememberPhoto(company,{id:result.job,task});
        for(let attempt=0;attempt<120&&sameView();attempt++){
          const progress=await imageProviders.status(result.job,controller.signal);
          if(progress.image){blob=progress.image;break;}
          imageStatus.textContent=progress.position?'In coda su AI Horde · posizione '+progress.position:'AI Horde sta preparando l’immagine…';
          await new Promise(resolve=>setTimeout(resolve,15000));
        }
        if(!sameView())return;
        if(!blob){
          imageStatus.textContent='La foto è ancora in coda. Seleziona «Genera immagine» per ricontrollarla.';
          return;
        }
        rememberPhoto(company,null);
      }
      if(!sameView())return;
      const decoded=await createImageBitmap(blob);
      if(!sameView()){decoded.close();return;}
      const canvas=el('canvas');
      const ratio=Math.min(1,1536/Math.max(decoded.width,decoded.height));
      canvas.width=Math.max(1,Math.round(decoded.width*ratio));
      canvas.height=Math.max(1,Math.round(decoded.height*ratio));
      canvas.getContext('2d').drawImage(decoded,0,0,canvas.width,canvas.height);decoded.close();
      const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
      if(!jpg || !sameView())return;
      clearImage();
      photoBlob=jpg;
      image=URL.createObjectURL(jpg);
      photo.src=image;photo.hidden=false;
      get('assistant-download-photo').href=image;get('assistant-download-photo').hidden=false;
      imageStatus.textContent='Immagine pronta per la revisione.';
    } catch(error) {
      if(error.terminal)rememberPhoto(company,null);
      if(sameView()) imageStatus.textContent=error instanceof TypeError
        ?'Controlla la rete o che il motore locale sia in esecuzione.':error.message;
    } finally {
      if(photoRun===controller)photoRun=null;
      get('assistant-photo-generate').disabled=false;
      get('assistant-image-only').disabled=false;
    }
  }
  bind(get('assistant-photo-generate'),'click',async()=>{
    if(!canEdit())throw Error('Permessi insufficienti.');
    const queued=queuedPhoto(workspace().id);
    const prompt=imagePrompt.value.trim();
    if(!queued&&!prompt)throw Error('Inserisci la descrizione dell’immagine.');
    await runPhoto(prompt,queued?null:photoConfig(),queued);
  });
  bind(get('assistant-image-only'),'click',async()=>{
    if(!canEdit())throw Error('Permessi insufficienti.');
    const pending=queuedPhoto(workspace().id);
    const prompt=get('assistant-visual').value.trim();
    if(!prompt&&!pending)throw Error('Inserisci una descrizione visiva.');
    if(pending?.task)throw Error('Apri il piano associato per riprendere la generazione.');
    const settings=pending?null:photoConfig();
    show(null);
    imagePrompt.value=prompt;
    await runPhoto(prompt,settings,pending);
  });
  bind(get('assistant-use'),'click',async()=>{
    if(!current)return;
    await applyCampaign({...current.plan,copy:get('assistant-copy').value},current.brief,photoBlob);
  });
  return {load,applyPreferences};
}
