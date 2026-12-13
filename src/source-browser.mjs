export function sourceBrowser({get,el,bind,button,api,workspace,manages,online,sources,save}) {
  const panel=get('sources-settings');
  const previewForm=get('source-preview-form');
  const form=get('source-settings-form');
  const status=get('source-status');
  const preview=get('source-preview');
  const batchButton=get('source-batch');
  const cancelBatch=get('source-batch-cancel');
  let chosen=[],owner=null,revision=0;
  function previewState(active){
    batchButton.disabled=active||!chosen.length;cancelBatch.hidden=!active;
  }
  function paint() {
    const target=get('source-list');
    target.replaceChildren();
    if(!chosen.length)el('p','Nessuna fonte selezionata.',target);
    if(cancelBatch.hidden)batchButton.disabled=!chosen.length;
    for(const entry of chosen){
      const row=el('div',undefined,target);row.className='record';
      const link=el('a',entry.label,row);link.href=entry.url;link.target='_blank';link.rel='noopener noreferrer';
      const actions=el('div',undefined,row);actions.className='actions';
      button(actions,'Analizza',()=>inspect(entry.url));
      button(actions,'Rimuovi',()=>{chosen=chosen.filter(item=>item.url!==entry.url);paint();});
    }
  }
  function load(refresh=false) {
    const company=workspace();
    panel.hidden=!manages()||!online();
    if(owner===company&&!refresh)return;
    owner=company;revision++;
    status.textContent='';preview.hidden=true;previewForm.reset();form.reset();
    const settings=sources.config(company?.inspiration??{});
    chosen=settings.links;previewState(false);
    for(const key of ['brief','visual','layout','background','accent'])form.elements[key].value=settings[key];
    paint();
  }
  function choose(candidate) {
    const url=sources.urlKey(candidate.url);
    if(chosen.some(item=>item.url===url))return;
    if(chosen.length>=12)throw Error('Puoi salvare fino a 12 fonti per azienda.');
    chosen.push({url,label:candidate.label||new URL(url).hostname});paint();
    status.textContent='Fonte aggiunta. Salva per conservarla.';
  }
  function addNotes(field,value) {
    const input=form.elements[field];
    if(!input.value.includes(value))input.value=[input.value.trim(),value].filter(Boolean).join('\n').slice(0,input.maxLength);
  }
  function show(data,entered,container) {
    el('h3',data.title,container);
    if(data.summary)el('p',data.summary,container);
    if(data.headings.length)el('p',data.headings.join(' · '),container);
    const actions=el('div',undefined,container);actions.className='actions';
    button(actions,'Aggiungi fonte',()=>choose({url:entered,label:data.title}));
    if(data.summary||data.headings.length)button(actions,'Aggiungi estratto agli spunti',()=>{
      addNotes('brief',[data.title,data.summary,...data.headings].filter(Boolean).join(' · '));
      status.textContent='Estratto copiato. Rileggilo prima di salvare.';
    });
    if(data.layout||data.background)button(actions,'Usa lo stile suggerito',()=>{
      if(data.layout)form.elements.layout.value=data.layout;
      if(data.background)form.elements.background.value=data.background;
      status.textContent='Stile proposto. Controlla i valori prima di salvare.';
    });
    if(data.ideas?.length){
      el('h3','Idee per la campagna',container);
      const ideas=el('ul',undefined,container);
      for(const idea of data.ideas)el('li',idea,ideas);
      button(preview,'Aggiungi idee agli spunti',()=>{
        addNotes('brief',data.ideas.join(' '));
        status.textContent='Idee aggiunte. Controllale prima di salvare.';
      });
    }
    if(data.links.length)el('h3','Collegamenti trovati',container);
    for(const entry of data.links){
      const row=el('div',undefined,container);row.className='record';
      const link=el('a',entry.label,row);link.href=entry.url;link.target='_blank';link.rel='noopener noreferrer';
      const controls=el('div',undefined,row);controls.className='actions';
      button(controls,'Aggiungi',()=>choose(entry));
      button(controls,'Analizza',()=>inspect(entry.url));
    }
  }
  async function inspect(value) {
    const url=sources.urlKey(value),company=workspace(),version=++revision;
    previewState(false);preview.hidden=true;status.textContent='Lettura della pagina pubblica…';
    try {
      const result=await api('aziende/'+company.id+'/fonti/analizza','POST',{url});
      if(workspace()!==company||version!==revision)return;
      preview.replaceChildren();preview.hidden=false;show(result,url,preview);
      status.textContent='Anteprima pronta. Scegli cosa conservare.';
    }catch(error){if(workspace()===company&&version===revision)status.textContent=error.message;}
  }
  bind(batchButton,'click',async()=>{
    const company=workspace(),version=++revision,entries=[...chosen];
    if(!entries.length)return;
    const valid=()=>workspace()===company&&version===revision;
    preview.replaceChildren();preview.hidden=false;previewState(true);status.focus();
    let read=0,unavailable=0;
    try {
      for(let index=0;index<entries.length&&valid();index+=2){
        status.textContent='Analisi fonti in corso · '+index+' di '+entries.length+'.';
        const group=entries.slice(index,index+2);
        const results=await Promise.allSettled(group.map(entry=>api('aziende/'+company.id+'/fonti/analizza','POST',{url:entry.url})));
        if(!valid())return;
        for(const [offset,result] of results.entries()){
          const entry=group[offset];
          const card=el('details',undefined,preview);
          const link=el('a',entry.label,card);
          link.href=entry.url;link.target='_blank';link.rel='noopener noreferrer';
          const summary=el('summary',entry.label+(result.status==='fulfilled'?'':' · consultazione manuale'));
          card.prepend(summary);
          if(result.status==='fulfilled'){
            show(result.value,entry.url,card);read++;
          }else{
            el('p',result.reason?.message||'Fonte temporaneamente non disponibile.',card);unavailable++;
          }
        }
      }
      if(valid())status.textContent='Fonti lette: '+read+'. Da consultare manualmente: '+unavailable+'. Scegli cosa conservare.';
    }finally{if(valid())previewState(false);}
  });
  bind(cancelBatch,'click',()=>{
    revision++;previewState(false);status.textContent='Analisi interrotta. Puoi usare le anteprime già pronte.';
  });
  bind(previewForm,'submit',()=>inspect(previewForm.elements.url.value));
  bind(get('source-add'),'click',()=>choose({url:previewForm.elements.url.value}));
  bind(form,'submit',async()=>{
    const company=workspace();
    const data=sources.config({...Object.fromEntries(new FormData(form)),links:chosen});
    const result=await api('aziende/'+company.id+'/fonti','PUT',{...data,version:company.updatedAt});
    if(workspace()!==company)return;
    Object.assign(company,result);
    status.textContent='Fonti e ispirazione salvate.';
    await save();
  });
  return {load};
}
