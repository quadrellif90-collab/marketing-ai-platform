export function sourceBrowser({get,el,bind,button,api,workspace,manages,online,sources,save}) {
  const panel=get('sources-settings');
  const previewForm=get('source-preview-form');
  const form=get('source-settings-form');
  const status=get('source-status');
  const preview=get('source-preview');
  let chosen=[],owner=null,revision=0;
  function paint() {
    const target=get('source-list');
    target.replaceChildren();
    if(!chosen.length)el('p','Nessuna fonte selezionata.',target);
    for(const entry of chosen){
      const row=el('div',undefined,target);row.className='record';
      const link=el('a',entry.label,row);link.href=entry.url;link.target='_blank';link.rel='noopener noreferrer';
      const actions=el('div',undefined,row);actions.className='actions';
      button(actions,'Analizza',()=>inspect(entry.url));
      button(actions,'Rimuovi',()=>{chosen=chosen.filter(item=>item.url!==entry.url);paint();});
    }
  }
  function load() {
    const company=workspace();
    panel.hidden=!manages()||!online();
    if(owner===company)return;
    owner=company;revision++;
    status.textContent='';preview.hidden=true;previewForm.reset();form.reset();
    const settings=sources.config(company?.inspiration??{});
    chosen=settings.links;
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
    input.value=[input.value.trim(),value].filter(Boolean).join('\n').slice(0,input.maxLength);
  }
  function show(data,entered) {
    preview.replaceChildren();preview.hidden=false;
    el('h3',data.title,preview);
    if(data.summary)el('p',data.summary,preview);
    if(data.headings.length)el('p',data.headings.join(' · '),preview);
    const actions=el('div',undefined,preview);actions.className='actions';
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
      el('h3','Idee per la campagna',preview);
      const ideas=el('ul',undefined,preview);
      for(const idea of data.ideas)el('li',idea,ideas);
      button(preview,'Aggiungi idee agli spunti',()=>{
        addNotes('brief',data.ideas.join(' '));
        status.textContent='Idee aggiunte. Controllale prima di salvare.';
      });
    }
    if(data.links.length)el('h3','Collegamenti trovati',preview);
    for(const entry of data.links){
      const row=el('div',undefined,preview);row.className='record';
      const link=el('a',entry.label,row);link.href=entry.url;link.target='_blank';link.rel='noopener noreferrer';
      const controls=el('div',undefined,row);controls.className='actions';
      button(controls,'Aggiungi',()=>choose(entry));
      button(controls,'Analizza',()=>inspect(entry.url));
    }
  }
  async function inspect(value) {
    const url=sources.urlKey(value),company=workspace(),version=++revision;
    preview.hidden=true;status.textContent='Lettura della pagina pubblica…';
    try {
      const result=await api('aziende/'+company.id+'/fonti/analizza','POST',{url});
      if(workspace()!==company||version!==revision)return;
      show(result,url);
      status.textContent='Anteprima pronta. Scegli cosa conservare.';
    }catch(error){if(workspace()===company&&version===revision)status.textContent=error.message;}
  }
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
