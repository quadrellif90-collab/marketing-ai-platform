export function marketingBrowser({get,el,bind,notice,api,workspace,isOffline,applyCampaign,attachPhoto,owner,file,planner,imageProviders,ai,generateLocalAI,allowed,offerEngine,resolveOffer,sector}) {
  const form=get('assistant-brief');
  const provider=get('assistant-provider');
  const model=get('assistant-model');
  const imagePrompt=get('assistant-image-prompt');
  const actionList=get('assistant-actions');
  const history=get('assistant-history');
  const photo=get('assistant-photo');
  const imageProvider=get('assistant-image-provider');
  const imageStatus=get('assistant-photo-status');
  let activeWorkspace, current, pending, image, photoBlob, photoRun, records=[], selected, photoJob, offerSetup;
  const strategyField=get('assistant-offer-strategy');
  const priceField=get('assistant-offer-price');
  const goalField=get('assistant-offer-goal');
  const comparableField=get('assistant-offer-comparable');
  for(const [key,label] of Object.entries(planner.strategies))el('option',label,strategyField).value=key;
  for(const [key,label] of Object.entries({book:'Prenotazioni',sell:'Vendite',return:'Clienti di ritorno'}))el('option',label,goalField).value=key;
  const customGoal=el('option','Obiettivo personalizzato',goalField);customGoal.value='custom';
  function showCustomGoal() {
    const custom=goalField.value==='custom';
    get('assistant-custom-goal').hidden=!custom;
    form.elements.goal.required=custom;
    form.elements.goal.disabled=!custom;
  }
  goalField.addEventListener('change',showCustomGoal);
  function showOffer(setup,goal=goalField.value||sector().profile.goal) {
    offerSetup=setup;
    get('assistant-offer-setup').hidden=!setup;
    customGoal.disabled=Boolean(setup);customGoal.hidden=Boolean(setup);
    goalField.value=setup?.goal??goal;
    showCustomGoal();
    if(!setup)return;
    get('assistant-offer-source').textContent=setup.catalogRef+' · Listino '+offerEngine.euro(setup.list);
    strategyField.value=setup.strategy;
    priceField.value=setup.price;
    comparableField.checked=setup.comparable;
  }
  bind(get('assistant-offer-unlink'),'click',()=>showOffer(null));
  function startOffer(rate) {
    if(pending)throw Error('Salva o esporta prima il piano in lavorazione.');
    if(photoRun)throw Error('C’è già un’immagine in lavorazione. Puoi riprendere la generazione nell’Assistente.');
    form.reset();closeOptions();applyPreferences(ai().preferences);
    selected=null;
    current=null;
    get('assistant-result').hidden=true;
    clearImage();
    form.elements.offer.value=rate.name.slice(0,120);
    form.elements.constraints.value=[rate.validFrom&&'Valida dal '+rate.validFrom,rate.validUntil&&'Valida fino al '+rate.validUntil,
      rate.conditions].filter(Boolean).join('\n').slice(0,650);
    const goal=sector().profile.goal;
    form.elements.audience.value=(workspace().brand?.audience??'').slice(0,180);
    paintFacts([]);
    showOffer({catalogRef:rate.name,list:rate.price,price:String(rate.price/100),comparable:false,strategy:'experience',goal});
    goalField.focus();
  }
  const factFields=Array.from({length:3},()=>{
    const label=el('label',undefined,get('assistant-facts'));
    const title=el('span','',label);
    const field=el('input',undefined,label);
    field.maxLength=180;
    return {title,field};
  });
  function paintFacts(facts) {
    const {profile,fields}=sector();
    const hint=get('assistant-sector');
    hint.hidden=false;hint.textContent=profile.label+' · '+profile.focus;
    const previous=facts??factFields.map(({title,field})=>({label:title.textContent,value:field.value}));
    factFields.forEach(({title,field},index)=>{
      title.textContent=fields[index];
      field.value=previous[index]?.label===fields[index]?previous[index].value:'';
    });
    if(facts?.some(fact=>fact.value))get('assistant-sector-facts').open=true;
  }
  let nextCursor='';
  const scope=company=>company?company.id+(company.profileId?':'+company.profileId:''):null;
  const visibleIn=company=>scope(workspace())===scope(company);
  const photoPath=company=>'aziende/'+company.id+'/immagine-ai'+(company.profileId?'?profilo='+company.profileId:'');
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
    get('assistant-download-photo').hidden=true;get('assistant-attach-photo').hidden=true;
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
        for(const [name,value] of Object.entries(entry.brief)) if(form.elements[name])form.elements[name].value=value;
        const objective=entry.brief.objective??Object.keys(planner.goals).find(key=>planner.goals[key]===entry.brief.goal)??'custom';
        showOffer(entry.brief.offerSetup,objective);
        paintFacts(entry.brief.facts??[]);
        form.elements.note.value=entry.note??'';
        show(entry);
        notice('Piano ripreso. Modifica il brief per creare la prossima iterazione.');
      });
    }
  }

  async function load(more=false) {
    const company=workspace();
    if(!company)return;
    const brand=company.brand;
    const source=get('assistant-brand-context');
    source.hidden=!brand&&!company.inspiration?.brief&&!company.inspiration?.visual;
    source.textContent=[brand?[brand.tone,brand.audience,brand.decisions?'decisioni approvate':''].filter(Boolean).join(' · '):'',
      company.inspiration?.brief||company.inspiration?.visual?'Ispirazione da fonti aziendali selezionate':''].filter(Boolean).join(' · ');

    const id=company.id;
    get('assistant-generate-actions').hidden=!canEdit();
    get('assistant-readonly').hidden=canEdit();
    if(activeWorkspace!==scope(company)) {
      photoRun?.abort();photoRun=null;
      get('assistant-photo-generate').disabled=false;get('assistant-image-only').disabled=false;
      nextCursor='';activeWorkspace=scope(company);photoJob=null;get('assistant-photo-forget').hidden=true;records=[];selected=null;current=null;pending=null;clearImage();form.reset();
      closeOptions();applyPreferences(ai().preferences);
      get('assistant-result').hidden=true;get('assistant-save').hidden=true;
      renderHistory();showOffer(null,sector().profile.goal);
    }
    paintFacts();
    get('assistant-more').hidden=true;
    get('assistant-status').textContent=isOffline()?'Offline. I piani nuovi si possono esportare. La memoria aziendale richiede una connessione.':'';
    if(isOffline())return;
    const params=new URLSearchParams();
    params.set('pagina','1');
    params.set('profilo',company.profileId??'');
    if(more&&nextCursor)params.set('after',nextCursor);
    const data=await api('aziende/'+id+'/assistente'+(params.size?'?'+params:''));
    const {items,next}=Array.isArray(data)?{items:data,next:data.length===20?data.at(-1).id:null}:data;
    if(!visibleIn(company))return;
    const matches=items.filter(item=>(item.profileId??null)===(company.profileId??null));
    nextCursor=next;
    records=more?[...records,...matches]:matches;
    renderHistory();
    actions();
    get('assistant-more').hidden=!next;
    if(canEdit()&&!photoRun&&!more){
      const remote=await api(photoPath(company)).catch(()=>null);
      if(!visibleIn(company))return;
      photoJob=remote||queuedPhoto(company);
      get('assistant-photo-forget').hidden=!photoJob;
      if(photoJob){
        if((current?.id??null)!==photoJob.task || get('assistant-result').hidden)
          show(records.find(item=>item.id===photoJob.task)??null);
        const queued=photoJob;
        if(queued.image)paintPhoto(new Blob([Uint8Array.from(atob(queued.image),c=>c.charCodeAt(0))],{type:'image/jpeg'}));
        else runPhoto('',null,queued).catch(error=>{imageStatus.textContent=error.message;});
      }
    }
  }

  async function updateMemory() {
    const item=pending;
    const company=workspace();
    if(!item||item.workspace!==company?.id||(item.profileId??null)!==(company.profileId??null))return;
    if(isOffline())throw Error('Per aggiornare la memoria serve una connessione.');
    const saved=await api('aziende/'+item.workspace+'/assistente/'+item.id,'PUT',item);
    if(!visibleIn(company))return;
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
    get('assistant-engine-label').textContent=provider.selectedOptions[0]?.textContent??'';
    const connected=profile.connections[kind==='kilo'?'kilo':'openrouter'];
    get('assistant-kilo-field').hidden=kind!=='kilo';
    get('assistant-brand-context').hidden=kind==='kilo'||!get('assistant-brand-context').textContent;
    const mode=online?'online':kind==='template'?'template':'local';
    for(const button of form.querySelectorAll('[data-ai-mode]'))button.setAttribute('aria-pressed',String(button.dataset.aiMode===mode));
    get('assistant-text-connection').textContent=!online?'':connected && connected!=='expired'
      ? 'Modello gratuito · '+profile.preferences[kind==='kilo'?'kiloModel':'onlineModel']
      : 'Collega '+label+' in Impostazioni AI.';
  }
  provider.addEventListener('change',()=>{
    model.value=ai().preferences[provider.value]||'';
    toggleProvider();
  });
  for(const button of form.querySelectorAll('[data-ai-mode]'))bind(button,'click',()=>{
    const {preferences,connections}=ai();
    const mode=button.dataset.aiMode;
    if(mode==='online')provider.value=['kilo','remote'].includes(preferences.textProvider)?preferences.textProvider:
      connections.kilo==='oauth'&&!connections.openrouter?'kilo':'remote';
    else if(mode==='local')provider.value=preferences.textProvider==='lmstudio'?'lmstudio':'ollama';
    else provider.value='template';
    model.value=preferences[provider.value]||'';
    if(mode!=='template')get('assistant-photo-settings').open=true;
    toggleProvider();
    get('assistant-fallback').hidden=true;
  });
  function toggleImageProvider() {
    get('assistant-horde-settings').hidden=imageProvider.value!=='horde';
    get('assistant-local-image-field').hidden=imageProvider.value!=='localai';
    get('assistant-image-connection').textContent=imageProvider.value!=='horde'?'':ai().connections.horde
      ? 'Token AI Horde salvato.':'Salva il token in Impostazioni AI o seleziona la demo per questo incarico.';
  }
  imageProvider.addEventListener('change',toggleImageProvider);
  function closeOptions(){
    for(const id of ['assistant-extra','assistant-photo-settings','assistant-sector-facts'])get(id).open=false;
  }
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
    if(withPhoto&&(photoRun||queuedPhoto(company)&&!queuedPhoto(company).image))throw Error('C’è già un’immagine in lavorazione per questa azienda.');
    const settings=withPhoto?photoConfig():null;
    const raw=Object.fromEntries(new FormData(form));
    if(goalField.value!=='custom'){
      raw.goal=planner.goals[goalField.value];
      if(!offerSetup)raw.objective=goalField.value;
    }
    if(!raw.task?.trim())raw.task='Prepara il testo, il piano di lancio e la direzione fotografica per questa campagna.';
    if(offerSetup){
      raw.offerSetup={...offerSetup,goal:goalField.value,price:priceField.value,comparable:comparableField.checked,strategy:strategyField.value};
    }
    const {profile:sectorProfile}=sector();
    const profile=company.action?{...sectorProfile,request:[company.action,...sectorProfile.request.slice(1)]}:sectorProfile;
    raw.facts=factFields.map(({title,field})=>({label:title.textContent,value:field.value}));
    const data=planner.brief(raw);
    const offer=data.offerSetup?await resolveOffer(data):null;
    if(!visibleIn(company))return;
    const verifiedSaving=data.offerSetup?.strategy==='savings'?{
      prezzo:offerEngine.euro(offer.price),listino:offerEngine.euro(offer.list),risparmio:offerEngine.euro(offer.saving)
    }:undefined;
    const kind=provider.value;
    if(!allowed(kind))throw Error('Motore AI disabilitato per questa azienda.');
    const selectedModel=model.value.trim();
    const previous=selected?[selected,...records.filter(item=>item.id!==selected.id)]:records;
    const context=kind==='kilo'?planner.prompt(data,{},[],verifiedSaving,sectorProfile):planner.prompt(data,company,previous,verifiedSaving,profile);
    let response,plan;
    const fallback=get('assistant-fallback');fallback.hidden=true;
    try {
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
        profileId:company.profileId,provider:kind,allowKilo,model:profile.preferences[kilo?'kiloModel':'onlineModel'],prompt:context,format:'marketing-plan'})).copy;
    }else if(kind==='template')response=planner.draft(data,company,previous[0],profile);
    else{
      response=await generateLocalAI(kind,selectedModel,context,true);
    }
    plan=planner.read(response,{minimumActions:3});
    } catch(error) {
      if(!visibleIn(company))return;
      if(kind!=='template'){
        get('assistant-photo-settings').open=true;
        fallback.textContent='Il brief è conservato. Puoi correggere il collegamento o scegliere Bozza guidata.';
        fallback.hidden=false;
      }
      throw error;
    }
    if(!visibleIn(company))return;
    const entry={id:crypto.randomUUID(),workspace:company.id,...(company.profileId?{profileId:company.profileId}:{}),brief:data,plan,note:raw.note,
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
    if(withPhoto&&visibleIn(company))await runPhoto(visual,settings);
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
    const company=workspace();
    await api('aziende/'+company.id+'/assistente/'+current.id,'DELETE');
    if(!visibleIn(company))return;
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
    if(scope(company)===activeWorkspace&&photoJob)return photoJob;
    try {
      const job=JSON.parse((owner()?localStorage.getItem('studio55-image-'+owner()+'-'+scope(company)):null)||sessionStorage.getItem('studio55-image-'+scope(company)));
      return imageProviders.validID(job?.id)?job:null;
    } catch {return null;}
  }
  async function rememberPhoto(company,job) {
    if(visibleIn(company)){
      photoJob=job;
      get('assistant-photo-forget').hidden=!job;
    }
    try {
      if(job&&owner())localStorage.setItem('studio55-image-'+owner()+'-'+scope(company),JSON.stringify({id:job.id,task:job.task}));
      else {
        if(owner())localStorage.removeItem('studio55-image-'+owner()+'-'+scope(company));
        sessionStorage.removeItem('studio55-image-'+scope(company));
      }
    } catch { /* The current tab can still display the result. */ }
    if(!isOffline()&&ai().available){
      try {await api(photoPath(company),job?'PUT':'DELETE',job??undefined);}
      catch {if(visibleIn(company))notice('Coda salvata solo su questo dispositivo.',true);}
    }
  }
  function paintPhoto(jpg) {
    clearImage();photoBlob=jpg;
    image=URL.createObjectURL(jpg);
    photo.src=image;photo.hidden=false;
    get('assistant-attach-photo').hidden=!canEdit();
    get('assistant-download-photo').href=image;get('assistant-download-photo').hidden=false;
    imageStatus.textContent='Immagine pronta per la revisione.';
  }
  async function runPhoto(prompt,settings,queued) {
    if(photoRun)throw Error('Un’immagine è già in lavorazione.');
    const company=workspace();
    const task=current?.id??null;
    if(queued && current && (queued.task??null)!==task)throw Error('Apri il piano associato per riprendere la generazione.');
    const controller=new AbortController();
    photoRun=controller;
    get('assistant-photo-generate').disabled=true;
    get('assistant-image-only').disabled=true;
    imageStatus.textContent='Creazione dell’immagine in corso…';
    const sameView=()=>visibleIn(company)&&(current?.id??null)===task;
    try {
      let result;
      if(queued)result={job:queued.id};
      else if(settings.saved)result=await api(photoPath(company),'POST',{prompt,model:settings.model});
      else result=await imageProviders.start(prompt,settings,controller.signal);
      let blob=result.image;
      if(result.job){
        if(!queued)await rememberPhoto(company,{id:result.job,task});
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
      paintPhoto(jpg);
      if(result.job){
        const thumbnail=el('canvas');
        const fit=Math.min(1,420/Math.max(canvas.width,canvas.height));
        thumbnail.width=Math.max(1,Math.round(canvas.width*fit));thumbnail.height=Math.max(1,Math.round(canvas.height*fit));
        thumbnail.getContext('2d').drawImage(canvas,0,0,thumbnail.width,thumbnail.height);
        const compact=[.74,.54,.32,.18].map(quality=>thumbnail.toDataURL('image/jpeg',quality).split(',')[1])
          .find(value=>value.length<=41000);
        await rememberPhoto(company,{id:result.job,task:queued?.task??task,...(compact?{image:compact}:{})});
      }
    } catch(error) {
      if(error.terminal)await rememberPhoto(company,null);
      if(sameView()) imageStatus.textContent=error instanceof TypeError
        ?'Controlla la rete o che il motore locale sia in esecuzione.':error.message;
    } finally {
      if(photoRun===controller){
        photoRun=null;
        get('assistant-photo-generate').disabled=false;
        get('assistant-image-only').disabled=false;
      }
    }
  }
  bind(get('assistant-photo-generate'),'click',async()=>{
    if(!canEdit())throw Error('Permessi insufficienti.');
    const queued=queuedPhoto(workspace());
    if(queued?.image)throw Error('Rimuovi la foto precedente dalla coda per generarne un’altra.');
    const prompt=imagePrompt.value.trim();
    if(!queued&&!prompt)throw Error('Inserisci la descrizione dell’immagine.');
    await runPhoto(prompt,queued?null:photoConfig(),queued);
  });
  bind(get('assistant-image-only'),'click',async()=>{
    if(!canEdit())throw Error('Permessi insufficienti.');
    const pending=queuedPhoto(workspace());
    const visual=get('assistant-visual');
    const prompt=visual.value.trim();
    if(!prompt&&!pending){
      get('assistant-photo-settings').open=true;visual.focus();
      throw Error('Inserisci una descrizione visiva.');
    }
    if(pending?.image)throw Error('Rimuovi la foto precedente dalla coda per generarne un’altra.');
    if(pending?.task)throw Error('Apri il piano associato per riprendere la generazione.');
    const settings=pending?null:photoConfig();
    show(null);
    imagePrompt.value=prompt;
    await runPhoto(prompt,settings,pending);
  });
  bind(get('assistant-attach-photo'),'click',async()=>{
    if(photoBlob&&canEdit())await attachPhoto(photoBlob,current);
  });
  bind(get('assistant-photo-forget'),'click',async()=>{
    if(photoRun)throw Error('Attendi il controllo in corso prima di rimuovere la coda.');
    await rememberPhoto(workspace(),null);clearImage();imageStatus.textContent='Riferimento rimosso.';
  });
  bind(get('assistant-use'),'click',async()=>{
    if(!current)return;
    if(!canEdit())throw Error('Permessi insufficienti.');
    await applyCampaign({...current.plan,copy:get('assistant-copy').value},current.brief,photoBlob);
  });
  return {load,applyPreferences,startOffer};
}
