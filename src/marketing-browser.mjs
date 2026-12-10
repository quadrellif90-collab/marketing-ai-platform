export function marketingBrowser({get,el,bind,notice,api,workspace,isOffline,applyCampaign,file,planner}) {
  const panel=get('assistant');
  const form=get('assistant-brief');
  const provider=get('assistant-provider');
  const key=get('assistant-key');
  const model=get('assistant-model');
  const imagePrompt=get('assistant-image-prompt');
  const actionList=get('assistant-actions');
  const history=get('assistant-history');
  const photo=get('assistant-photo');
  let activeWorkspace, current, pending, image, photoBlob, records=[], selected;
  const canEdit=()=>['owner','admin','editor'].includes(workspace()?.role);
  function actions() {
    get('assistant-revise').hidden=!canEdit()||isOffline();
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
    actions();
    clearImage();
    get('assistant-result').hidden=false;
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
    form.querySelector('button').hidden=!canEdit();
    if(activeWorkspace!==id) {
      activeWorkspace=id;records=[];selected=null;current=null;pending=null;clearImage();form.reset();
      toggleProvider();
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

  function toggleProvider() {
    get('assistant-key-field').hidden=provider.value!=='remote';
    get('assistant-model-field').hidden=!['ollama','lmstudio'].includes(provider.value);
  }
  provider.addEventListener('change',toggleProvider);
  const localModel=(kind,name,prompt)=>{
    const ollama=kind==='ollama';
    return fetch(ollama?'http://127.0.0.1:11434/api/generate':'http://127.0.0.1:1234/v1/chat/completions',{
      method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(120000),
      body:JSON.stringify(ollama?{model:name,prompt,format:'json',stream:false,options:{num_predict:2200}}:{
        model:name,messages:[{role:'user',content:prompt}],max_tokens:2200,stream:false
      })
    }).then(async response=>{
      if(!response.ok)throw Error('Il motore locale non ha generato il piano.');
      const body=await response.json();
      return ollama?body.response:body.choices?.[0]?.message?.content;
    },()=>{throw Error('Avvia il motore locale e consenti all’indirizzo Studio55 di accedervi.');});
  };

  bind(form,'submit',async()=>{
    if(pending)throw Error('Salva o esporta prima il piano in lavorazione.');
    const company=workspace();
    if(!canEdit())throw Error('Permessi insufficienti.');
    const raw=Object.fromEntries(new FormData(form));
    const data=planner.brief(raw);
    const kind=provider.value;
    const selectedModel=model.value.trim();
    const previous=selected?[selected,...records.filter(item=>item.id!==selected.id)]:records;
    const context=planner.prompt(data,company,previous);
    let response;
    const secret=key.value.trim();key.value='';
    if(kind==='remote'){
      if(isOffline())throw Error('OpenRouter richiede una connessione.');
      if(!/^sk-or-[A-Za-z0-9_-]{20,150}$/.test(secret))throw Error('Inserisci la tua chiave OpenRouter.');
      response=(await api('aziende/'+company.id+'/riscrivi','POST',{key:secret,prompt:context,format:'marketing-plan'})).copy;
    }else if(kind==='template')response=planner.draft(data,company,previous[0]);
    else{
      if(!/^[a-zA-Z0-9._:/-]{1,100}$/.test(selectedModel))throw Error('Indica un modello locale installato.');
      response=await localModel(kind,selectedModel,context);
    }
    if(workspace()?.id!==company.id)return;
    const plan=planner.read(response);
    const entry={id:crypto.randomUUID(),workspace:company.id,brief:data,plan,note:raw.note,
      provider:kind==='remote'?'remote':kind==='template'?'template':'local'};
    show(entry);
    if(isOffline()) {
      notice('Piano pronto. Esportalo per conservarlo su questo dispositivo.');
      return;
    }
    pending=entry;
    get('assistant-save').hidden=false;
    await updateMemory();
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
  bind(get('assistant-photo-generate'),'click',async()=>{
    const entry=current;
    const company=workspace().id;
    const prompt=imagePrompt.value.trim();
    if(!prompt)throw Error('Inserisci la descrizione dell’immagine.');
    let response;
    try {
      response=await fetch('http://127.0.0.1:7860/sdapi/v1/txt2img',{
        method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(240000),
        body:JSON.stringify({prompt,negative_prompt:'text, watermark, logo, distorted objects',width:768,height:768,steps:20,batch_size:1})
      });
    } catch {throw Error('Avvia Stable Diffusion sul dispositivo con API e CORS attivi.');}
    if(!response.ok)throw Error('Stable Diffusion non ha restituito un’immagine.');
    const result=await response.json();
    const encoded=result?.images?.[0];
    if(typeof encoded!=='string'||encoded.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      throw Error('Il motore ha restituito un formato immagine non valido.');
    }
    const source=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
    const decoded=await createImageBitmap(new Blob([source],{type:'image/png'}));
    if(current!==entry||workspace()?.id!==company){decoded.close();return;}
    const canvas=el('canvas');canvas.width=decoded.width;canvas.height=decoded.height;
    canvas.getContext('2d').drawImage(decoded,0,0);decoded.close();
    const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
    if(!jpg || current!==entry || workspace()?.id!==company)return;
    clearImage();
    photoBlob=jpg;
    image=URL.createObjectURL(jpg);
    photo.src=image;photo.hidden=false;
    get('assistant-download-photo').href=image;get('assistant-download-photo').hidden=false;
    notice('Immagine pronta per la revisione.');
  });
  bind(get('assistant-use'),'click',async()=>{
    if(!current)return;
    await applyCampaign({...current.plan,copy:get('assistant-copy').value},current.brief,photoBlob);
  });
  return {load};
}
