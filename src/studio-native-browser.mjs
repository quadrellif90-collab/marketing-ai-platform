export function nativeBrowser(offerEngine,graphics,offlineStudio,marketingBrowser,planner,imageProviders,aiBrowser,generateLocalAI,insight,business,businessBrowser,workspaceBackup,sources,sourceBrowser,campaignProfiles,catalogParser,catalogImportBrowser) {
  const root='/laboratorio/';
  const loadedRevision='__STUDIO55_REVISION__';
  const get=id=>document.getElementById(id);
  async function send(path,method='GET',data) {
    const response=await fetch(path,{method,headers:{'content-type':'application/json'},
      body:data===undefined ? undefined : JSON.stringify(data)});
    const result=await response.json().catch(()=>({}));
    if (!response.ok) {
      const incident=response.headers.get('x-studio55-incident');
      const reference=/^[a-f0-9-]{36}$/.test(incident??'')?' Riferimento '+incident.slice(0,8)+'.':'';
      throw Object.assign(Error((result.error||'Servizio temporaneamente non disponibile.')+reference),{status:response.status});
    }
    return result;
  }

  if(document.body?.dataset?.analyticsPage){
    document.addEventListener('click',event=>{
      const link=event.target instanceof Element?event.target.closest('a[href]'):null;
      if(!link)return;
      const campaignId=link.dataset.analyticsCampaign||document.body.dataset.analyticsCampaign||'';
      if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(campaignId))return;
      const channel=link.dataset.analyticsChannel||document.body.dataset.analyticsChannel||'direct';
      const variant=link.dataset.analyticsVariant||document.body.dataset.analyticsVariant||'';
      fetch(root+'eventi',{method:'POST',headers:{'content-type':'application/json'},keepalive:true,
        body:JSON.stringify({tipo:'clic',campagna:campaignId,canale:channel,...(variant?{variante:variant}:{})})}).catch(()=>{});
    });
  }

  const requestForm=get('request-form');
  if (requestForm) {
    requestForm.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=requestForm.querySelector('button');
      button.disabled=true;
      try {
        const data=Object.fromEntries(new FormData(requestForm));
        data.consent=requestForm.elements.consent.checked;
        const result=await send(requestForm.action,'POST',data);
        get('public-status').textContent=result.message;
        requestForm.reset();
      } catch(error) {
        get('public-status').textContent=error.message;
      } finally { button.disabled=false; }
    });
    return;
  }
  const newsletterForm=get('newsletter-form');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=newsletterForm.querySelector('button');
      button.disabled=true;
      try {
        const data=Object.fromEntries(new FormData(newsletterForm));
        data.consent=newsletterForm.elements.consent.checked;
        const result=await send(newsletterForm.action,'POST',data);
        get('public-status').textContent=result.message;
        newsletterForm.reset();
      } catch(error) {
        get('public-status').textContent=error.message;
      } finally { button.disabled=false; }
    });
    return;
  }
  if (!get('welcome')) return;
  const engine=offerEngine();
  const profiles=campaignProfiles(sources.config);
  const backup=workspaceBackup(sources.config,profiles.portable);
  const storage=offlineStudio('studio55-native-offline');
  const api=(path,method,data)=>send(root+'api/'+path,method,data);
  const el=(tag,text,parent)=>{
    const node=document.createElement(tag);
    if (text!==undefined) node.textContent=text;
    if (parent) parent.append(node);
    return node;
  };
  const brief=get('brief');
  const sizes={feed:[1080,1350],square:[1080,1080],story:[1080,1920],wide:[1200,628]};
  let accessibleCompanies=[],activeProfile='';
  const identity=()=>profiles.effective(studio,activeProfile);
  const bookingLabel=()=>studio.opened?studio.opened.profileAction||campaignProfile().request[0]:identity()?.action||campaignProfile().request[0];
  const settings=()=>business.workspaceConfig(studio??{});
  const sector=()=>{
    const {sector:id,fields}=settings();
    return {id,fields,profile:business.profile(id)};
  };
  const campaignIndustry=()=>studio.opened?studio.opened.industry:settings().sector;
  const campaignProfile=()=>business.profile(campaignIndustry());
  const inspiredLayout=()=>identity()?.inspiration?.layout||'auto';
  const artIdentity=()=>({
    background:identity().brand?.background||identity().inspiration?.background,
    accent:identity().brand?.accent||identity().inspiration?.accent
  });
  for(const [id,profile] of Object.entries(business.sectors)){
    if(id!=='generic')el('option',undefined,get('workspace-sectors')).value=profile.label;
  }
  let account, studio, active, result, picture, savedPicture, currentDraftId, vault, offline=false, registering=false;
  const offlineSnapshot=()=>offline || !navigator.onLine;
  let workspaceVerifiedAt=0,offlineTimer;
  const expiredCopy='La verifica della copia offline è scaduta. Rientra online con lo stesso account e sblocca la copia in Impostazioni.';
  function offlineAccessValid(){
    return storage.nativeExpiry(workspaceVerifiedAt)>Date.now();
  }
  function resetOfflineView(){
    visible(false);
    try {sessionStorage.setItem('studio55-recheck-offline','1');} catch{}
    location.reload();
  }
  function watchOfflineAccess(){
    clearTimeout(offlineTimer);
    if(!studio||!offlineSnapshot())return;
    if(!offlineAccessValid()){
      resetOfflineView();
      return;
    }
    offlineTimer=setTimeout(watchOfflineAccess,storage.nativeExpiry(workspaceVerifiedAt)-Date.now());
  }
  function requireOfflineCopy(){
    if(vault?.current().native?.workspace?.id!==studio?.id||!offlineAccessValid())throw Error(expiredCopy);
  }
  let catalog=[], campaigns=[], requests=[], revisions=new Map(), skip=0;
  let pendingRestore;
  let noticeVersion=0, photoVersion=0, workspaceVersion=0;
  const path=part=>'aziende/'+studio.id+part;
  async function pageOf(company,section,after,size,scoped=false,profileId=''){
    const params=new URLSearchParams();
    if(scoped||profileId)params.set('pagina','1');
    if(profileId)params.set('profilo',profileId);
    if(after)params.set('after',after);
    const data=await api('aziende/'+company+'/'+section+(params.size?'?'+params:''));
    return Array.isArray(data)?{items:data,next:data.length===size?data.at(-1).id:null}:data;
  }
  const asInput=cents=>String(cents/100);
  const channels=Object.fromEntries(Object.entries(insight.sources).filter(([id])=>id!=='direct'));
  for(const [key,label] of Object.entries(channels))el('option',label,get('share-channel')).value=key;
  for(const [id,values] of [['request-filter-source',insight.sources],['request-filter-state',insight.states]])
    for(const [key,label] of Object.entries(values))el('option',label,get(id)).value=key;
  function localDay() {
    const now=new Date();
    return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  }
  const draft=current=>current?.status==='draft';
  const iso=value=>Number.isNaN(Date.parse(value)) ? '' : new Date(value).toLocaleString('it-IT');
  function notice(text,error=false) {
    const node=get('message');const version=++noticeVersion;
    node.textContent=text;node.hidden=false;node.classList.toggle('error',error);
    setTimeout(()=>{if(version===noticeVersion)node.hidden=true;},7500);
  }
  function bind(node, event, task) {
    node.addEventListener(event,async e=>{
      e.preventDefault();
      if(studio&&offlineSnapshot()&&!offlineAccessValid()){watchOfflineAccess();return;}
      if (node.dataset.running==='1') return;
      node.dataset.running='1';
      const button=node.matches('button') ? node : e.submitter || node.querySelector('button[type="submit"],button:not([type])');
      if (button) button.disabled=true;
      try { await task(e); } catch(error) { notice(error?.message||'Operazione non riuscita.',true); }
      finally { if(button)button.disabled=false;delete node.dataset.running; }
    });
  }
  function button(parent,label,task) {
    const node=el('button',label,parent);node.type='button';node.className='quiet';bind(node,'click',task);return node;
  }
  function showPanel(id) {
    const previous=document.querySelector('.tabs [aria-current]')?.dataset.panel;
    get('studio-menu').setAttribute('aria-expanded','false');
    const role=studio?.role;
    const allowed=role==='approver'?['portfolio','approvals']:role==='operator'?['portfolio','inbox']:null;
    if(allowed&&!allowed.includes(id))id=allowed[1];
    get('studio-menu').classList.toggle('current',Boolean(document.querySelector('#studio-more [data-panel="'+id+'"]')));
    for(const node of document.querySelectorAll('.tabs [data-panel]')) {
      const key=node.dataset.panel;
      node.hidden=Boolean(allowed&&!allowed.includes(key))||key==='library'&&studio?.scoped||
        key==='approvals'&&!business.editors.includes(role)&&role!=='approver';
      const current=key===id;
      if(current)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');
      get(node.dataset.panel).hidden=!current;
    }
    if(previous!==id)window.scrollTo(0,0);
  }
  function visible(running) {
    get('welcome').hidden=running;get('studio').hidden=!running;get('leave').hidden=!running;
    get('sector').textContent=studio?.sector || 'Studio operativo';
    get('workspace-name').textContent=studio?.name || 'Laboratorio campagne';
  }
  const brandForm=get('brand-form');
  const requestNoticeForm=get('request-notice-form');
  function displayRequestNotice(){
    const editable=business.managers.includes(studio?.role)&&!offlineSnapshot();
    get('request-notice-settings').hidden=!editable;
    requestNoticeForm.reset();
    if(!editable)return;
    requestNoticeForm.elements.text.value=studio.requestNotice?.text??'';
    requestNoticeForm.elements.url.value=studio.requestNotice?.url??'';
  }
  bind(requestNoticeForm,'submit',async()=>{
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const noticeFields=Object.fromEntries(new FormData(requestNoticeForm));
    const saved=await api('aziende/'+company.id+'/informativa-richieste','PUT',{version:company.updatedAt,notice:noticeFields});
    if(studio!==company)return;
    Object.assign(company,saved);displayRequestNotice();notice('Informativa salvata.');
  });
  const requestAlertForm=get('request-alert-form');
  function displayRequestAlert(){
    const editable=business.managers.includes(studio?.role)&&!offlineSnapshot();
    get('request-alert-settings').hidden=!editable;
    requestAlertForm.reset();
    get('request-alert-status').textContent='';
    if(!editable)return;
    const emails=[account?.email].filter(value=>typeof value==='string'&&value);
    const select=requestAlertForm.elements.email;
    select.replaceChildren();
    for(const email of emails){const option=el('option',email,select);option.value=email;}
    const configured=studio.requestAlert;
    requestAlertForm.elements.enabled.checked=configured?.enabled===true;
    select.value=emails.includes(configured?.email)?configured.email:emails[0]??'';
    get('test-request-alert').disabled=!emails.length;
  }
  bind(requestAlertForm,'submit',async()=>{
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const alert={enabled:requestAlertForm.elements.enabled.checked,email:requestAlertForm.elements.email.value};
    const saved=await api('aziende/'+company.id+'/avvisi-richieste','PUT',{version:company.updatedAt,alert});
    if(studio!==company)return;
    Object.assign(company,saved);displayRequestAlert();notice(alert.enabled?'Avviso email attivato.':'Avviso email disattivato.');
  });
  bind(get('test-request-alert'),'click',async()=>{
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const email=requestAlertForm.elements.email.value;
    const status=get('request-alert-status');
    status.textContent='Invio prova in corso…';
    try {
      const result=await api('aziende/'+company.id+'/avvisi-richieste/prova','POST',{email});
      if(studio!==company)return;
      status.textContent=result.sent?'Email di prova inviata a '+email+'.':(result.message||'Invio di prova non riuscito.');
    } catch(error) {
      if(studio===company)status.textContent='';
      throw error;
    }
  });
  const securitySettings=get('security-settings');
  const sessionList=get('session-list');
  let sessionVersion=0;
  function clearSessions(){
    sessionVersion++;
    sessionList.replaceChildren();
    get('session-status').textContent='';
  }
  async function loadSessions(){
    const version=++sessionVersion;
    sessionList.replaceChildren();
    if(offlineSnapshot()){
      get('session-status').textContent='Serve una connessione per vedere le sessioni attive.';
      return;
    }
    get('session-status').textContent='Caricamento delle sessioni…';
    const data=await api('me/sessioni');
    if(version!==sessionVersion||!securitySettings.open)return;
    const sessions=Array.isArray(data?.sessions)?data.sessions:[];
    sessionList.replaceChildren();
    get('session-status').textContent=sessions.length===1?'1 sessione attiva.':sessions.length+' sessioni attive.';
    for(const item of sessions){
      const entry=el('article',undefined,sessionList);entry.className='record';
      const info=el('div',undefined,entry);
      el('strong',item.current?'Sessione attuale':'Altro accesso',info);
      el('p','Creata: '+(iso(item.createdAt)||'—'),info);
      el('p','Ultimo utilizzo: '+(iso(item.lastUsedAt)||'—'),info);
    }
  }
  function displaySecurity(){
    clearSessions();
    if(securitySettings.open)loadSessions().catch(error=>{
      if(securitySettings.open)get('session-status').textContent=error.message||'Sessioni non disponibili.';
    });
  }
  securitySettings.addEventListener('toggle',()=>{
    if(securitySettings.open)loadSessions().catch(error=>{
      if(securitySettings.open)get('session-status').textContent=error.message||'Sessioni non disponibili.';
    });
  });
  bind(get('revoke-other-sessions'),'click',async()=>{
    if(offlineSnapshot())throw Error('Serve una connessione per revocare le altre sessioni.');
    const result=await api('me/sessioni','DELETE');
    await loadSessions();
    notice(result.revoked?'Uscita dagli altri dispositivi completata.':'Nessun altro dispositivo collegato.');
  });
  const diagnosticsSettings=get('diagnostics-settings');
  const diagnosticLabels={readiness:'Controllo',health:'Salute',mcp:'MCP',journal:'Giornale',auth:'Accesso',
    'studio-api':'API Studio','public-request':'Modulo pubblico','public-campaign':'Pagina pubblica',shell:'Guscio',other:'Altro'};
  let diagnosticsEntries=[], diagnosticsVersion=0;
  const diagnosticOption=(select,label,value)=>{const node=el('option',label,select);node.value=value;return node;};
  function clearDiagnosticsView(){
    diagnosticsVersion++;
    diagnosticsEntries=[];
    get('diagnostics-list').replaceChildren();
    get('diagnostics-summary').textContent='';
    get('diagnostics-service-status').textContent='';
  }
  function fillDiagnosticFilters(){
    const categorySelect=get('diagnostics-category');
    const categoryCurrent=categorySelect.value;
    const categories=[...new Set(diagnosticsEntries.map(item=>item.category))].sort();
    categorySelect.replaceChildren(diagnosticOption(categorySelect,'Tutte',''));
    for(const category of categories)diagnosticOption(categorySelect,diagnosticLabels[category]??category,category);
    categorySelect.value=categories.includes(categoryCurrent)?categoryCurrent:'';
    const statusSelect=get('diagnostics-status-filter');
    const statusCurrent=statusSelect.value;
    const statuses=[...new Set(diagnosticsEntries.map(item=>String(item.status)))].sort((a,b)=>Number(a)-Number(b));
    statusSelect.replaceChildren(diagnosticOption(statusSelect,'Tutti',''));
    for(const status of statuses)diagnosticOption(statusSelect,status,status);
    statusSelect.value=statuses.includes(statusCurrent)?statusCurrent:'';
  }
  function renderDiagnostics(){
    const list=get('diagnostics-list');list.replaceChildren();
    const category=get('diagnostics-category').value;
    const status=get('diagnostics-status-filter').value;
    const days=Number(get('diagnostics-period').value)||30;
    const cutoff=Date.now()-days*86400000;
    const filtered=diagnosticsEntries.filter(item=>
      (!category||item.category===category)&&
      (!status||String(item.status)===status)&&
      (!Number.isFinite(Date.parse(item.when))||Date.parse(item.when)>=cutoff));
    const total=diagnosticsEntries.length,shown=filtered.length;
    get('diagnostics-summary').textContent=total?(shown===1?'1 errore visualizzato':shown+' errori visualizzati')+' su '+total:'';
    if(!filtered.length){el('p','Nessun errore registrato.',list);return;}
    for(const item of filtered){
      const entry=el('details',undefined,list);entry.className='diagnostics-entry';
      const head=el('summary',undefined,entry);
      el('strong',String(item.status)+' · '+(diagnosticLabels[item.category]??item.category),head);
      el('span',(iso(item.when)||item.when||'—')+' · #'+String(item.id??'').slice(0,8)+' · '+String(item.elapsedMs??0)+' ms',head);
      const detail=el('div',undefined,entry);detail.className='diagnostic-detail';
      const fields=[
        ['Riferimento',item.id??'—'],
        ['Data e ora',iso(item.when)||item.when||'—'],
        ['Categoria',diagnosticLabels[item.category]??item.category??'—'],
        ['Stato',item.status??'—'],
        ['Revisione',item.revision??'—'],
        ['Durata',String(item.elapsedMs??0)+' ms'],
        ['Dipendenza',item.dependency??'—'],
        ['Stato a monte',item.upstreamStatus??'—']
      ];
      for(const [label,value] of fields)el('p',label+': '+value,detail);
    }
  }
  async function loadDiagnostics(){
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const version=++diagnosticsVersion;
    get('diagnostics-service-status').textContent='Caricamento…';
    try{
      const data=await api('aziende/'+company.id+'/diagnostica');
      if(studio!==company||version!==diagnosticsVersion||!diagnosticsSettings.open)return;
      diagnosticsEntries=Array.isArray(data.entries)?data.entries:[];
      get('diagnostics-service-status').textContent='Servizio operativo'+(data.revision?' · revisione '+String(data.revision).slice(0,12):'');
      fillDiagnosticFilters();
      renderDiagnostics();
    }catch(error){
      if(studio===company&&version===diagnosticsVersion){
        diagnosticsEntries=[];
        get('diagnostics-service-status').textContent='Stato del servizio non disponibile.';
        get('diagnostics-summary').textContent='';
        get('diagnostics-list').replaceChildren(el('p','Nessun errore registrato.'));
      }
      throw error;
    }
  }
  function displayDiagnostics(){
    const editable=business.managers.includes(studio?.role)&&!offlineSnapshot();
    diagnosticsSettings.hidden=!editable;
    clearDiagnosticsView();
    if(editable&&diagnosticsSettings.open)loadDiagnostics().catch(error=>notice(error.message,true));
  }
  diagnosticsSettings.addEventListener('toggle',()=>{
    if(diagnosticsSettings.open)loadDiagnostics().catch(error=>notice(error.message,true));
  });
  for(const id of ['diagnostics-category','diagnostics-status-filter','diagnostics-period'])
    get(id).addEventListener('change',renderDiagnostics);
  bind(get('diagnostics-refresh'),'click',loadDiagnostics);
  bind(get('diagnostics-clear'),'click',async()=>{
    if(!confirm('Svuotare il registro degli errori di servizio?'))return;
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const result=await api('aziende/'+company.id+'/diagnostica','DELETE');
    if(studio!==company)return;
    await loadDiagnostics();
    notice(result.cleared?(result.cleared===1?'Registro svuotato: 1 voce rimossa.':'Registro svuotato: '+result.cleared+' voci rimosse.'):'Registro già vuoto.');
  });
  const contactsSettings=get('contacts-settings');
  const contactsList=get('contacts-list');
  const contactsSearch=get('contacts-search');
  const contactsImportPanel=get('contacts-import');
  const contactsImportForm=get('contacts-import-form');
  const contactsImportPreview=get('contacts-import-preview');
  const contactsImportActions=get('contacts-import-actions');
  const contactsDetail=get('contacts-detail');
  let contacts=[],contactsPublicUrl='',contactsVersion=0,contactsDetailId='',contactPreviewRows=[];
  const contactStatusLabels={concesso:'Concesso','in attesa':'In attesa',revocato:'Revocato'};
  const contactSourceLabels={richiesta:'Richiesta',campagna:'Campagna',import:'Import'};
  function clearContactsView(){
    contactsVersion++;
    contacts=[];contactsPublicUrl='';contactsDetailId='';contactPreviewRows=[];
    contactsSearch.value='';
    contactsList.replaceChildren();
    contactsDetail.replaceChildren();contactsDetail.hidden=true;
    contactsImportPreview.replaceChildren();contactsImportActions.hidden=true;
    contactsImportPanel.hidden=true;contactsImportForm.reset();
    get('contacts-status').textContent='';get('contacts-import-status').textContent='';
    get('contacts-subscription').hidden=true;
    const link=get('contacts-subscription-link');link.textContent='';link.removeAttribute('href');
  }
  function renderContactDetail(){
    contactsDetail.replaceChildren();
    const item=contacts.find(entry=>entry.id===contactsDetailId);
    if(!item){contactsDetail.hidden=true;contactsDetailId='';return;}
    contactsDetail.hidden=false;
    const info=el('div',undefined,contactsDetail);
    el('h4',item.name||item.email,info);
    el('p',item.email,info).className='hint';
    const facts=el('dl',undefined,contactsDetail);
    for(const [label,value] of [['Consenso',contactStatusLabels[item.status]??item.status],
      ['Origine',contactSourceLabels[item.source]??item.source],['Data',iso(item.date)||item.date||'—']]){
      const rowNode=el('div',undefined,facts);
      el('dt',label,rowNode);el('dd',value,rowNode);
    }
    const actions=el('div',undefined,contactsDetail);actions.className='actions';
    const company=studio;
    button(actions,'Esporta',async()=>{
      const record=await api('aziende/'+company.id+'/contatti/'+item.id);
      if(studio?.id!==company.id)return;
      file('studio55-contatto-'+item.id+'.json',JSON.stringify(record,null,2),'application/json');
    });
    button(actions,'Elimina',async()=>{
      if(!confirm('Eliminare questo contatto dalla rubrica?'))return;
      await api('aziende/'+company.id+'/contatti/'+item.id,'DELETE');
      if(studio?.id!==company.id)return;
      contactsDetailId='';
      await loadContacts();
      notice('Contatto eliminato.');
    });
    button(actions,'Chiudi',async()=>{contactsDetailId='';renderContactDetail();});
  }
  function renderContacts(){
    contactsList.replaceChildren();
    const term=contactsSearch.value.trim().toLowerCase();
    const filtered=contacts.filter(item=>!term||
      String(item.name??'').toLowerCase().includes(term)||String(item.email??'').toLowerCase().includes(term));
    if(!filtered.length){
      el('p','Nessun contatto',contactsList);
      if(term)el('p','Nessun contatto corrisponde alla ricerca.',contactsList).className='hint';
    }
    for(const item of filtered){
      const card=el('article',undefined,contactsList);card.className='record contact-card';
      const info=el('div',undefined,card);
      el('h4',item.name||item.email,info);
      el('p',item.email,info);
      const meta=['Consenso: '+(contactStatusLabels[item.status]??item.status),
        'Origine: '+(contactSourceLabels[item.source]??item.source),iso(item.date)||item.date||'—'].join(' · ');
      el('small',meta,info).className='request-meta';
      const actions=el('div',undefined,card);actions.className='actions';
      button(actions,'Dettaglio',async()=>{contactsDetailId=item.id;renderContactDetail();});
    }
    renderContactDetail();
  }
  function resetImport(){
    contactsImportForm.reset();
    contactsImportPreview.replaceChildren();
    contactsImportActions.hidden=true;
    get('contacts-import-status').textContent='';
    contactPreviewRows=[];
  }
  function renderContactPreview(items){
    contactsImportPreview.replaceChildren();
    contactPreviewRows=[];
    for(const [index,item] of items.entries()){
      const card=el('article',undefined,contactsImportPreview);card.className='card flow';
      const includeLabel=el('label','Includi riga '+(item.line??index+2),card);includeLabel.className='inline';
      const includeInput=el('input',undefined,includeLabel);includeInput.type='checkbox';includeInput.checked=!item.problem;
      const pair=el('div',undefined,card);pair.className='pair';
      const nameInput=el('input',undefined,el('label','Nome',pair));nameInput.value=item.name??'';nameInput.maxLength=100;
      const emailInput=el('input',undefined,el('label','Email',pair));emailInput.type='email';emailInput.value=item.email??'';emailInput.maxLength=254;
      const statusSelect=el('select',undefined,el('label','Consenso',card));
      for(const [value,label] of Object.entries(contactStatusLabels))el('option',label,statusSelect).value=value;
      statusSelect.value=Object.hasOwn(contactStatusLabels,item.status)?item.status:'in attesa';
      const notes=[item.problem,item.duplicate?'Riga duplicata nel CSV.':'',item.existing?'Già in rubrica: verrà saltato.':''].filter(Boolean);
      if(notes.length)el('small',notes.join(' '),card).className='hint';
      contactPreviewRows.push({line:item.line??index+2,include:includeInput,name:nameInput,email:emailInput,status:statusSelect});
    }
  }
  async function loadContacts(){
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const version=++contactsVersion;
    get('contacts-status').textContent='Caricamento della rubrica…';
    try{
      const data=await api('aziende/'+company.id+'/contatti');
      if(studio!==company||version!==contactsVersion)return;
      contacts=Array.isArray(data.items)?data.items:[];
      contactsPublicUrl=typeof data.publicUrl==='string'?data.publicUrl:'';
      const link=get('contacts-subscription-link');
      get('contacts-subscription').hidden=!contactsPublicUrl;
      if(contactsPublicUrl){link.href=contactsPublicUrl;link.textContent=contactsPublicUrl;}
      else {link.removeAttribute('href');link.textContent='';}
      get('contacts-status').textContent=contacts.length?(contacts.length===1?'1 contatto':contacts.length+' contatti'):'';
      renderContacts();
    }catch(error){
      if(studio===company&&version===contactsVersion){
        contacts=[];renderContacts();
        get('contacts-status').textContent='Rubrica non disponibile.';
      }
      throw error;
    }
  }
  function displayContacts(){
    const editable=business.managers.includes(studio?.role)&&!offlineSnapshot();
    contactsSettings.hidden=!editable;
    clearContactsView();
    if(editable&&contactsSettings.open)loadContacts().catch(error=>notice(error.message,true));
  }
  contactsSettings.addEventListener('toggle',()=>{
    if(!contactsSettings.open)return;
    if(!business.managers.includes(studio?.role)||offlineSnapshot())return;
    loadContacts().catch(error=>notice(error.message,true));
  });
  contactsSearch.addEventListener('input',renderContacts);
  bind(get('contacts-import-toggle'),'click',()=>{
    if(!business.managers.includes(studio?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    resetImport();
    contactsImportPanel.hidden=false;
    contactsImportForm.elements.file.focus();
  });
  bind(get('contacts-import-cancel'),'click',()=>{resetImport();contactsImportPanel.hidden=true;});
  bind(contactsImportForm,'submit',async()=>{
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const selected=contactsImportForm.elements.file.files[0];
    if(!selected)throw Error('Scegli un file CSV.');
    if(selected.size>300000)throw Error('Carica un file CSV fino a 300 KB.');
    const status=get('contacts-import-status');
    status.textContent='Lettura del CSV…';
    const csv=await selected.text();
    const data=await api('aziende/'+company.id+'/contatti/anteprima','POST',{csv});
    if(studio!==company)return;
    const items=Array.isArray(data.items)?data.items:[];
    renderContactPreview(items);
    contactsImportActions.hidden=!items.length;
    status.textContent=items.length?items.length+' righe lette. Controlla, correggi e importa le righe selezionate.':'Nessuna riga trovata nel CSV.';
  });
  bind(get('contacts-import-save'),'click',async()=>{
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const rows=[];
    for(const entry of contactPreviewRows){
      if(!entry.include.checked)continue;
      const email=entry.email.value.trim();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Riga '+entry.line+': controlla l’indirizzo email.');
      rows.push({name:entry.name.value.trim(),email,status:entry.status.value});
    }
    if(!rows.length)throw Error('Seleziona almeno una riga da importare.');
    const result=await api('aziende/'+company.id+'/contatti/importa','POST',{rows});
    if(studio!==company)return;
    resetImport();contactsImportPanel.hidden=true;
    await loadContacts();
    notice(result.imported?
      'Importati '+result.imported+(result.imported===1?' contatto':' contatti')+(result.skipped?', '+result.skipped+' saltati.':'.'):
      'Nessun contatto importato: le righe erano già presenti o non valide.');
  });
  bind(get('contacts-copy-link'),'click',async()=>{
    if(!contactsPublicUrl)throw Error('Il link di iscrizione non è disponibile.');
    await navigator.clipboard.writeText(contactsPublicUrl);
    notice('Link di iscrizione copiato.');
  });
  const newsletterSettings=get('newsletter-settings');
  const newsletterComposeForm=get('newsletter-compose-form');
  const newsletterSubjectInput=newsletterComposeForm.elements.subject;
  const newsletterTextInput=newsletterComposeForm.elements.text;
  const newsletterSegmentSelect=newsletterComposeForm.elements.segment;
  const newsletterHistory=get('newsletter-history');
  const newsletterSegmentNames={tutti:'Tutti i contatti con consenso attivo',campagna:'Contatti da campagna con consenso attivo',
    import:'Contatti importati con consenso attivo',richiesta:'Contatti da richieste con consenso attivo'};
  let newsletterData=null,newsletterVersion=0;
  function newsletterSegmentName(id){
    return newsletterData?.segments?.find(segment=>segment.id===id)?.label??newsletterSegmentNames[id]??id;
  }
  function updateNewsletterPreview(){
    const subject=newsletterSubjectInput.value.trim();
    const text=newsletterTextInput.value.trim();
    get('newsletter-preview-subject').textContent=subject||'Oggetto della newsletter';
    const preview=get('newsletter-preview-text');
    preview.textContent=text||'Scrivi il testo per vedere l’anteprima.';
    preview.classList.toggle('hint',!text);
    get('newsletter-preview-footer').textContent='Ogni messaggio termina con il link di disiscrizione del contatto.';
    const segment=newsletterData?.segments?.find(item=>item.id===newsletterSegmentSelect.value);
    get('newsletter-segment-status').textContent=segment?
      segment.count+(segment.count===1?' destinatario con consenso attivo.':' destinatari con consenso attivo.'):'';
  }
  function clearNewsletterView(resetForm=false){
    newsletterVersion++;newsletterData=null;
    newsletterHistory.replaceChildren();
    get('newsletter-history-status').textContent='';
    get('newsletter-status').textContent='';
    get('newsletter-domain-warning').hidden=true;get('newsletter-domain-warning').textContent='';
    if(resetForm){
      newsletterComposeForm.reset();
      newsletterSegmentSelect.replaceChildren();
      const fallback=el('option','Tutti i contatti con consenso attivo',newsletterSegmentSelect);fallback.value='tutti';
      newsletterSegmentSelect.value='tutti';
    }
    updateNewsletterPreview();
  }
  function fillNewsletterSegments(segments){
    const current=newsletterSegmentSelect.value||'tutti';
    newsletterSegmentSelect.replaceChildren();
    for(const segment of segments){
      const option=el('option',segment.label+' ('+segment.count+')',newsletterSegmentSelect);
      option.value=segment.id;
    }
    if(!newsletterSegmentSelect.options.length){
      const fallback=el('option','Tutti i contatti con consenso attivo',newsletterSegmentSelect);fallback.value='tutti';
    }
    newsletterSegmentSelect.value=segments.some(segment=>segment.id===current)?current:'tutti';
  }
  function showNewsletterDomainWarning(data){
    const warning=get('newsletter-domain-warning');
    if(data?.domainUnverified===true){
      warning.hidden=false;
      warning.textContent='Attenzione: dominio del mittente non verificato'+
        (data.from?' ('+data.from+')':'')+'. Resend consegna solo all’indirizzo del titolare finché non verifichi un dominio.';
    }else{warning.hidden=true;warning.textContent='';}
  }
  function renderNewsletterHistory(){
    newsletterHistory.replaceChildren();
    const sends=Array.isArray(newsletterData?.sends)?newsletterData.sends:[];
    get('newsletter-history-status').textContent=sends.length?(sends.length===1?'1 invio registrato':sends.length+' invii registrati'):'';
    if(!sends.length){el('p','Nessun invio registrato.',newsletterHistory);return;}
    for(const send of sends){
      const card=el('article',undefined,newsletterHistory);card.className='record';
      const info=el('div',undefined,card);
      el('h4',send.subject||'Newsletter',info);
      const meta=[iso(send.date)||send.date||'—',newsletterSegmentName(send.segment)].filter(Boolean).join(' · ');
      el('small',meta,info).className='request-meta';
      el('p','Destinatari: '+send.recipients+' · Consegnati: '+send.delivered+' · Errori: '+send.errors,info);
      if(send.domainUnverified)el('p','Dominio del mittente non verificato: Resend consegna solo all’indirizzo del titolare.',info).className='hint';
    }
  }
  async function loadNewsletter(){
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const version=++newsletterVersion;
    get('newsletter-history-status').textContent='Caricamento degli invii…';
    try{
      const data=await api('aziende/'+company.id+'/newsletter');
      if(studio!==company||version!==newsletterVersion)return;
      newsletterData=data;
      fillNewsletterSegments(Array.isArray(data.segments)?data.segments:[]);
      showNewsletterDomainWarning(data);
      renderNewsletterHistory();
      updateNewsletterPreview();
    }catch(error){
      if(studio===company&&version===newsletterVersion){
        newsletterData=null;
        get('newsletter-history-status').textContent='';
        newsletterHistory.replaceChildren(el('p','Invii non disponibili.'));
        get('newsletter-domain-warning').hidden=true;
        updateNewsletterPreview();
      }
      throw error;
    }
  }
  function displayNewsletter(){
    const editable=business.managers.includes(studio?.role)&&!offlineSnapshot();
    newsletterSettings.hidden=!editable;
    clearNewsletterView(!editable);
    if(editable&&newsletterSettings.open)loadNewsletter().catch(error=>notice(error.message,true));
  }
  function newsletterDraft(){
    const subject=newsletterSubjectInput.value.replace(/[\r\n]+/g,' ').trim();
    const text=newsletterTextInput.value.trim();
    if(!subject)throw Error('Scrivi l’oggetto della newsletter.');
    if(!text)throw Error('Scrivi il testo della newsletter.');
    return {subject,text,segment:newsletterSegmentSelect.value||'tutti'};
  }
  newsletterSettings.addEventListener('toggle',()=>{
    if(!newsletterSettings.open)return;
    if(!business.managers.includes(studio?.role)||offlineSnapshot())return;
    loadNewsletter().catch(error=>notice(error.message,true));
  });
  for(const field of [newsletterSubjectInput,newsletterTextInput,newsletterSegmentSelect])
    field.addEventListener(field===newsletterSegmentSelect?'change':'input',updateNewsletterPreview);
  bind(get('newsletter-test'),'click',async()=>{
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const draft=newsletterDraft();
    const status=get('newsletter-status');
    status.textContent='Invio prova in corso…';
    const result=await api('aziende/'+company.id+'/newsletter/prova','POST',{subject:draft.subject,text:draft.text});
    if(studio!==company)return;
    if(result.domainUnverified)showNewsletterDomainWarning({domainUnverified:true,from:newsletterData?.from});
    status.textContent=result.sent?'Prova inviata a '+result.to+'.':(result.message||'Invio di prova non riuscito.');
  });
  bind(newsletterComposeForm,'submit',async()=>{
    const company=studio;
    if(!business.managers.includes(company?.role)||offlineSnapshot())throw Error('Serve un accesso online da amministratore o titolare.');
    const draft=newsletterDraft();
    const status=get('newsletter-status');
    status.textContent='Invio in corso…';
    const record=await api('aziende/'+company.id+'/newsletter/invia','POST',draft);
    if(studio!==company)return;
    if(record.domainUnverified)showNewsletterDomainWarning({domainUnverified:true,from:newsletterData?.from});
    status.textContent=record.status==='sending'?
      'Invio già in corso o registrato: ricarica tra poco per aggiornare i conteggi.':
      'Invio registrato: '+record.recipients+' destinatari, '+record.delivered+' consegnati, '+record.errors+' errori.'+
        (record.domainUnverified?' Dominio del mittente non verificato.':'');
    await loadNewsletter().catch(error=>notice(error.message,true));
  });
  const sourceSettings=sourceBrowser({get,el,bind,button,api,workspace:()=>studio,
    manages:()=>business.managers.includes(studio?.role),online:()=>!offlineSnapshot(),sources,
    async save(){
      if(!active)artLayout.value=inspiredLayout();
      if(vault)await snapshot().catch(()=>notice('Fonti salvate online. Aggiorna la copia offline.',true));
    }
  });
  let logoBitmap, brandPhoto, brandVersion=0;
  let sourceJPEG='',artEdited=false;
  let previewFormat='feed';
  const savedFormat=get('format');
  const artLayout=get('art-layout'),artX=get('art-x'),artY=get('art-y');
  const artFit=get('art-fit'),artHeadline=get('art-headline');
  const motionTemplate=get('motion-template'),motionDuration=get('motion-duration'),motionCanvas=get('motion-canvas');
  const motionPlay=get('motion-play'),motionExport=get('motion-export'),motionShare=get('motion-share'),motionStatus=get('motion-status');
  let motionRevision=0,motionPlaying=0,motionBusy=false,motionCache=null,motionPreviewCancel=null;
  function artSettings() {
    return graphics.normalize({layout:artLayout.value,format:get('format').value,x:Number(artX.value),y:Number(artY.value),fit:artFit.value,headline:artHeadline.value,source:sourceJPEG});
  }
  function showCrop(){
    const hasPhoto=Boolean(picture||brandPhoto);
    get('art-fit-row').hidden=!hasPhoto;
    get('art-crop').hidden=!hasPhoto||artFit.value==='contain';
    get('art-refresh').hidden=!savedPicture||!hasPhoto||artEdited;
    get('art-source-note').hidden=!savedPicture||Boolean(sourceJPEG||picture);
  }
  function updateArt(){
    artEdited=true;showCrop();
    if(active)renderCanvas(get('art'),{...active,...edited()});
  }
  let quick=false,scheduleEdited=false,catalogReference='',recipeChecks=[],confirmedChecks=[];
  function rateSource(name){
    catalogReference=name;
    get('rate-provenance').hidden=!name;
    get('rate-source-label').textContent=name?'Fonte del listino: '+name:'';
  }
  async function decodeImage(data) {
    return createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/jpeg'}));
  }
  async function displayBrand() {
    const version=++brandVersion;
    logoBitmap?.close();brandPhoto?.close();logoBitmap=null;brandPhoto=null;
    const {brand={},role}=studio??{};
    const effectiveBrand=identity()?.brand??{};
    brandForm.reset();
    for(const name of ['tone','audience','avoid','decisions','background','accent'])
      if(brand[name])brandForm.elements[name].value=brand[name];
    brandForm.querySelector('button').disabled=offlineSnapshot()||!['owner','admin'].includes(role);
    get('brand-media-status').textContent=[brand.logo?'Logo salvato':'',brand.approvedPhoto?'Foto autorizzata salvata':''].filter(Boolean).join(' · ');
    const [logo,photo]=await Promise.all([effectiveBrand.logo,effectiveBrand.approvedPhoto].map(data=>data?decodeImage(data).catch(()=>null):null));
    if(version!==brandVersion){logo?.close();photo?.close();return;}
    logoBitmap=logo;brandPhoto=photo;showCrop();
    if(active)renderCanvas(get('art'),{...active,...edited()});
  }
  async function compressedBrandImage(file,max) {
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12_000_000)throw Error('Scegli JPG, PNG o WebP fino a 12 MB.');
    const bitmap=await createImageBitmap(file);
    try {
      const canvas=el('canvas');
      const ratio=Math.min(1,(max===30000?240:max===graphics.maxSource?1200:760)/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [.84,.65,.45,.28]){
        const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];
        if(data.length<=max)return data;
      }
    } finally {bitmap.close();}
    throw Error('Scegli un’immagine aziendale più leggera.');
  }
  function editBrief() {
    brief.hidden=false;get('edit-quick-brief').hidden=true;
  }
  function launchData(){
    return {checks:recipeChecks,confirmed:confirmedChecks};
  }
  function launchList(fields=input()){
    const at=Object.hasOwn(fields,'startsDate')?null:studio?.opened?.startsAt;
    return business.checklist({input:fields,launch:launchData(),startsAt:at},settings());
  }
  function paintLaunch(){
    const area=get('launch-items');area.replaceChildren();
    const checklist=launchList();
    get('launch-checklist').hidden=!checklist.length;
    for(const item of checklist){
      const label=el('label',undefined,area);label.className='inline';
      const box=el('input',undefined,label);box.type='checkbox';
      box.checked=confirmedChecks.includes(item.key)&&item.evidence;
      box.disabled=!item.evidence;
      label.append(item.label+(item.evidence?'':' · completa i dati dell’offerta'));
      box.addEventListener('change',()=>{
        confirmedChecks=business.selectChecks(box.checked?[...confirmedChecks,item.key]:confirmedChecks.filter(key=>key!==item.key));
      });
    }
  }
  function invalidateLaunch(){
    confirmedChecks=[];
    if(active)paintLaunch();
  }
  function reset() {
    quick=false;scheduleEdited=false;recipeChecks=[];confirmedChecks=[];rateSource('');editBrief();get('quick-brief-label').hidden=true;
    active=null;result=null;currentDraftId=crypto.randomUUID();revisions=new Map();
    photoVersion++;
    picture?.close();picture=null;savedPicture?.bitmap.close();savedPicture=null;sourceJPEG='';artEdited=false;
    artLayout.value=inspiredLayout();artX.value='50';artY.value='50';artFit.value='auto';artHeadline.value='';showCrop();
    get('blank').textContent='Compila l’offerta per vedere tre modi di presentarla.';
    brief.reset();if(studio){studio.selectedMode=null;brief.elements.goal.value=sector().profile.goal;}savedFormat.value='feed';setPreviewFormat('feed');get('photo').value='';get('headline').value='';get('copy').value='';
    get('booking').checked=false;get('compare-campaign').checked=false;get('compare-links').hidden=true;get('recipe-checks').textContent='';get('output').hidden=true;get('blank').hidden=false;
    get('offer-rate-search').value='';get('offer-rate').value='';
    get('metrics').textContent='';get('visit-campaign').hidden=true;get('copy-campaign-link').hidden=true;get('campaign-sharing').hidden=true;get('campaign-sharing').open=false;get('campaign-requests').hidden=true;clearCampaignAnalytics();resetMotionView();
  }
  const input=()=>{
    const fields={...Object.fromEntries(new FormData(brief)),brand:studio.opened?.profileName||identity().name,comparable:brief.elements.comparable.checked};
    const custom=settings().fields.map((label,index)=>({label,value:fields['custom'+index]?.trim()||''}));
    for(let index=0;index<3;index++)delete fields['custom'+index];
    if(custom.some(field=>field.value)||studio.opened?.input?.custom)fields.custom=custom;
    if(catalogReference)fields.catalogRef=catalogReference;
    if(studio.opened && !scheduleEdited && !Object.hasOwn(studio.opened.input,'startsDate')){
      delete fields.startsDate;delete fields.endsDate;
    }
    return fields;
  };
  const edited=()=>({headline:get('headline').value.trim(),body:get('copy').value.trim()});
  function frozenArtwork(variant,format) {
    return !artEdited&&savedPicture?.mode===variant.id&&savedPicture.title===variant.headline&&
      (savedPicture.format===format||!savedPicture.format&&!picture);
  }
  function setPreviewFormat(format,redraw=true){
    previewFormat=format;
    const story=format==='story';
    get('preview-post').setAttribute('aria-pressed',String(!story));
    get('preview-story').setAttribute('aria-pressed',String(story));
    const views=Object.fromEntries(Array.from(savedFormat.options,option=>[option.value,option.textContent]));
    get('preview-format-note').textContent=(format===savedFormat.value?'':'Anteprima '+views[format]+' · ')+
      'Formato da salvare · '+views[savedFormat.value];
    if(redraw&&active)renderCanvas(get('art'),{...active,...edited()});
  }
  const postFormat=()=>savedFormat.value==='story'?'feed':savedFormat.value;
  function renderCanvas(canvas=get('art'),variant=active,format=previewFormat) {
    if (!variant) return;
    const [width,height]=sizes[format];
    if(frozenArtwork(variant,format)){
      const bitmap=savedPicture.bitmap;
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle=studio.brand?.background??campaignProfile().creative?.background??'#17352f';
      ctx.fillRect(0,0,width,height);
      const ratio=Math.min(width/bitmap.width,height/bitmap.height);
      const w=bitmap.width*ratio,h=bitmap.height*ratio;
      ctx.drawImage(bitmap,(width-w)/2,(height-h)/2,w,h);
      if(canvas===get('art')&&variant?.id===active?.id&&format===previewFormat)refreshMotion();
      return;
    }
    const fields=input();
    let amounts={};
    try {
      const offer=engine.build(fields,campaignProfile());
      amounts=graphics.amounts(offer,variant.id,engine.euro);
    } catch { /* The brief may still be incomplete while typing. */ }
    const current=result?.variants.find(item=>item.id===variant.id);
    const graphicHeadline=graphics.headline(artHeadline.value.trim(),variant.headline,fields.offer,current?.headline,variant.id);
    artHeadline.placeholder=graphics.headline('',variant.headline,fields.offer,current?.headline,variant.id);
    const callToAction=get('booking').checked?bookingLabel():variant.cta?.replace(/\.$/,'');
    graphics.draw(canvas,{...artSettings(),width,height,title:graphicHeadline,brand:fields.brand,
      mode:variant.id,image:picture||brandPhoto,identity:artIdentity(),logo:logoBitmap,direction:campaignProfile().creative,
      benefit:fields.benefit?.trim()||fields.custom?.find(field=>field.value)?.value,
      period:fields.period?.trim(),callToAction,...amounts});
    if(canvas===get('art')&&variant?.id===active?.id&&format===previewFormat)refreshMotion();
  }
  function motionSettings(){
    return graphics.motion({template:motionTemplate.value,duration:motionDuration.value});
  }
  function motionOptions(){
    if(!active)return null;
    const fields=input();
    let amounts={};
    try{
      const offer=engine.build(fields,campaignProfile());
      amounts=graphics.amounts(offer,'savings',engine.euro);
    }catch{ /* The brief may still be incomplete while typing. */ }
    const current=result?.variants.find(item=>item.id===active.id);
    const headline=edited().headline||active.headline;
    const graphicHeadline=graphics.headline(artHeadline.value.trim(),headline,fields.offer,current?.headline,active.id);
    const callToAction=get('booking').checked?bookingLabel():active.cta?.replace(/\.$/,'');
    return {width:720,height:1280,template:motionSettings().template,title:graphicHeadline,brand:fields.brand,
      image:picture||brandPhoto,identity:artIdentity(),logo:logoBitmap,direction:campaignProfile().creative,callToAction,...amounts};
  }
  function drawMotion(progress=1){
    const options=motionOptions();
    if(!options)return null;
    graphics.motionFrame(motionCanvas,options,progress);
    if(progress>=1)motionCanvas.setAttribute('aria-label','Anteprima '+(options.template==='story'?'Storia animata':'Reel')+' · '+(options.title||options.brand||'campagna'));
    return options;
  }
  function motionLoop(step){
    let stopped=false,raf=0,timer=0;
    const cancel=()=>{stopped=true;cancelAnimationFrame(raf);clearTimeout(timer);};
    const run=now=>{
      if(stopped)return;
      cancelAnimationFrame(raf);clearTimeout(timer);
      if(step(now)===false){stopped=true;return;}
      const next=()=>{if(!stopped)run(performance.now());};
      raf=requestAnimationFrame(next);
      timer=setTimeout(next,33);
    };
    run(performance.now());
    return cancel;
  }
  function stopMotionPreview(){
    if(motionPreviewCancel){motionPreviewCancel();motionPreviewCancel=null;}
    motionPlaying++;
    motionPlay.dataset.playing='';
    motionPlay.textContent='Riproduci anteprima';
  }
  function refreshMotion(){
    if(motionBusy)return;
    stopMotionPreview();
    motionRevision++;
    motionCache=null;
    drawMotion(1);
  }
  function resetMotionView(){
    stopMotionPreview();
    motionRevision++;motionCache=null;motionBusy=false;
    motionTemplate.value='reel';motionDuration.value='8';
    motionStatus.textContent='Anteprima pronta.';
    for(const node of [motionPlay,motionExport,motionShare])node.disabled=false;
    const ctx=motionCanvas.getContext('2d');
    if(ctx)ctx.clearRect(0,0,motionCanvas.width,motionCanvas.height);
  }
  function playMotionPreview(){
    if(motionBusy||!active)return;
    if(motionPlay.dataset.playing==='1'){
      stopMotionPreview();drawMotion(1);motionStatus.textContent='Anteprima pronta.';return;
    }
    const options=motionOptions();
    if(!options)return;
    const duration=motionSettings().duration*1000;
    stopMotionPreview();
    const token=++motionPlaying;
    motionPlay.dataset.playing='1';motionPlay.textContent='Ferma anteprima';
    motionStatus.textContent='Anteprima in riproduzione…';
    const started=performance.now();
    motionPreviewCancel=motionLoop(now=>{
      if(token!==motionPlaying||!active){motionPreviewCancel=null;return false;}
      const progress=Math.min(1,(now-started)/duration);
      drawMotion(progress);
      if(progress<1)return true;
      motionPlay.dataset.playing='';motionPlay.textContent='Riproduci anteprima';
      motionStatus.textContent='Anteprima pronta.';
      drawMotion(1);motionPreviewCancel=null;
      return false;
    });
  }
  function motionRecorderFormat(){
    if(typeof MediaRecorder==='undefined'||typeof motionCanvas.captureStream!=='function')return null;
    const candidates=[['video/mp4','mp4'],['video/webm;codecs=vp9','webm'],['video/webm;codecs=vp8','webm'],['video/webm','webm']];
    for(const [type,extension] of candidates)
      if(typeof MediaRecorder.isTypeSupported!=='function'||MediaRecorder.isTypeSupported(type))return {type,extension};
    return {type:'',extension:'webm'};
  }
  async function shareMotionBlob(){
    if(!motionCache)throw Error('Esporta prima il video.');
    const file=new File([motionCache.blob],motionCache.filename,{type:motionCache.type||motionCache.blob.type||'video/webm'});
    let canShare=false;
    try{canShare=Boolean(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]})));}catch{canShare=Boolean(navigator.share);}
    if(canShare){
      try{
        await navigator.share({files:[file],title:motionCache.title||'Video campagna'});
        motionStatus.textContent='Video condiviso.';
        return true;
      }catch(error){
        if(error?.name==='AbortError'){motionStatus.textContent='Condivisione annullata.';return false;}
        if(error?.name==='NotAllowedError'){
          motionStatus.textContent='Video pronto. Tocca di nuovo Condividi video per aprire il foglio di condivisione.';
          return false;
        }
        throw error;
      }
    }
    const url=URL.createObjectURL(file);
    download(motionCache.filename,url);
    setTimeout(()=>URL.revokeObjectURL(url),4000);
    motionStatus.textContent='Video scaricato. Condividilo dal foglio di condivisione del dispositivo.';
    return false;
  }
  async function recordMotion(share=false){
    if(motionBusy||!active)throw Error('Genera prima una proposta.');
    const options=motionOptions(),motion=motionSettings();
    const format=motionRecorderFormat();
    if(!format)throw Error('Questo browser non supporta l’esportazione video. Prova da Safari o Chrome aggiornati.');
    stopMotionPreview();
    motionCache=null;
    motionBusy=true;
    motionPlay.disabled=true;motionExport.disabled=true;motionShare.disabled=true;
    motionStatus.textContent='Preparazione del video…';
    const revision=motionRevision;
    try{
      let recorder;
      try{recorder=new MediaRecorder(motionCanvas.captureStream(30),format.type?{mimeType:format.type}:undefined);}
      catch{throw Error('Questo browser non supporta l’esportazione video. Prova da Safari o Chrome aggiornati.');}
      const chunks=[];
      recorder.addEventListener('dataavailable',event=>{if(event.data&&event.data.size)chunks.push(event.data);});
      const stopped=new Promise((resolve,reject)=>{
        recorder.addEventListener('stop',resolve,{once:true});
        recorder.addEventListener('error',event=>reject(event.error||Error('Registrazione interrotta.')),{once:true});
      });
      const captureMs=Math.min(motion.duration*1000,14500),started=performance.now();
      const durationLabel=Number.isInteger(captureMs/1000)?String(captureMs/1000):(captureMs/1000).toLocaleString('it-IT',{maximumFractionDigits:1});
      recorder.start();
      graphics.motionFrame(motionCanvas,options,0);
      await new Promise((resolve,reject)=>{
        let ticker=0,cancel;
        cancel=motionLoop(now=>{
          if(!motionBusy){cancel?.();reject(Error('Esportazione annullata.'));return false;}
          const elapsed=Math.min(captureMs,now-started),progress=elapsed/captureMs;
          graphics.motionFrame(motionCanvas,options,progress);
          if(now-ticker>=1000){
            ticker=now;
            motionStatus.textContent='Registrazione '+Math.min(motion.duration,Math.ceil(elapsed/1000))+' di '+motion.duration+' secondi…';
          }
          if(elapsed>=captureMs){resolve();return false;}
          return true;
        });
      });
      recorder.stop();
      await stopped;
      const mime=recorder.mimeType||format.type||chunks[0]?.type||'video/webm';
      const extension=mime.includes('mp4')?'mp4':'webm';
      const type=mime.split(';')[0]||('video/'+extension);
      const blob=new Blob(chunks,{type});
      if(!blob.size)throw Error('Esportazione video non riuscita. Riprova.');
      const filename='studio55-'+(motion.template==='story'?'storia-animata':'reel')+'.'+extension;
      motionCache={revision,blob,filename,type:blob.type||type,title:options.title||options.brand||'Video campagna'};
      if(share){
        await shareMotionBlob();
      }else{
        const url=URL.createObjectURL(blob);
        download(filename,url);
        setTimeout(()=>URL.revokeObjectURL(url),4000);
        motionStatus.textContent='Video '+extension.toUpperCase()+' scaricato · '+durationLabel+' secondi.';
      }
    }catch(error){
      motionStatus.textContent='';
      throw error;
    }finally{
      motionBusy=false;
      motionPlay.disabled=false;motionExport.disabled=false;motionShare.disabled=false;
      drawMotion(1);
    }
  }
  async function shareMotionVideo(){
    if(!active)throw Error('Genera prima una proposta.');
    if(motionCache&&motionCache.revision===motionRevision){await shareMotionBlob();return;}
    await recordMotion(true);
  }
  function select(mode) {
    const changed=active&&active.id!==mode;
    if (active) revisions.set(active.id,edited());
    active=result.variants.find(item=>item.id===mode)??result.variants[0];
    const variant=revisions.get(active.id)??active;
    get('headline').value=variant.headline;get('copy').value=variant.body;
    for(const tab of get('variants').children) tab.setAttribute('aria-pressed',String(tab.dataset.mode===active.id));
    renderCanvas(get('art'),{...active,headline:variant.headline});
    if(changed)invalidateLaunch();
  }
  function generate() {
    const data=input();
    result=engine.build(data,campaignProfile());
    active=null;
    get('output').hidden=false;get('blank').hidden=true;
    const metrics=[result.price!==null ? engine.euro(result.price) : '',
      result.saving!==null ? 'Risparmio '+engine.euro(result.saving)+' · '+engine.percent(result.discount) : '',
      result.margin!==null ? 'Margine '+engine.percent(result.margin) : ''].filter(Boolean);
    get('metrics').textContent=metrics.join(' · ');
    get('variants').replaceChildren();
    for(const mode of result.variants) {
      const node=button(get('variants'),mode.name,()=>select(mode.id));
      node.dataset.mode=mode.id;
    }
    const selected=result.variants.find(variant=>variant.id===studio.selectedMode)??result.variants[0];
    select(selected.id);
    get('edit-quick-brief').hidden=false;
    get('publish').hidden=!canPublishCampaign();
    get('save').hidden=!business.editors.includes(studio.role);
    get('send-for-review').hidden=get('save').hidden;
    if(quick){
      brief.hidden=true;
      get('preview-title').focus();
    }
    paintLaunch();
    get('preview-title').scrollIntoView({block:'nearest'});
  }
  function canvasJPEG(format=get('format').value,variant={...active,...edited()}) {
    const canvas=el('canvas');
    renderCanvas(canvas,variant,format);
    for(const quality of [.84,.69,.52,.36]) {
      const data=canvas.toDataURL('image/jpeg',quality);
      if(data.length<=350000) return data;
    }
    throw Error('La foto è troppo dettagliata. Scegli un’immagine più leggera.');
  }
  function download(name,href) {
    const link=el('a');link.download=name;link.href=href;link.click();
  }
  function file(name,value,type) {
    const url=URL.createObjectURL(new Blob([value],{type}));download(name,url);setTimeout(()=>URL.revokeObjectURL(url),1200);
  }
  async function photoFrom(source) {
    const generation=++photoVersion;
    const jpeg=source?await compressedBrandImage(source,graphics.maxSource):'';
    const next=jpeg?await decodeImage(jpeg):null;
    if(generation!==photoVersion){next?.close();return;}
    picture?.close();picture=next;sourceJPEG=jpeg;showCrop();
    invalidateLaunch();updateArt();
  }
  let campaignAnalyticsVersion=0;
  function analyticsSummaryText(totals) {
    return 'Visualizzazioni: '+totals.views+' · Clic sui link: '+totals.clicks+' · Invii modulo: '+totals.submissions+' · Tasso di conversione: '+engine.percent(totals.conversion);
  }
  function renderAnalyticsBreakdown(target,summary) {
    const channels=Array.isArray(summary?.channels)?summary.channels:[];
    const variants=Array.isArray(summary?.variants)?summary.variants:[];
    if(!channels.length&&!variants.length){el('p','Nessun dato per canali o varianti.',target).className='hint';return;}
    if(channels.length){
      el('h4','Confronto per canale',target);
      const list=el('ul',undefined,target);list.className='analytics-list';
      for(const row of channels)el('li',row.label+' · Visualizzazioni: '+row.views+' · Clic: '+row.clicks+' · Invii: '+row.submissions+' · Tasso di conversione: '+engine.percent(row.conversion),list);
    }
    if(variants.length){
      el('h4','Confronto per variante',target);
      const list=el('ul',undefined,target);list.className='analytics-list';
      for(const row of variants)el('li',row.label+' · Visualizzazioni: '+row.views+' · Clic: '+row.clicks+' · Invii: '+row.submissions+' · Tasso di conversione: '+engine.percent(row.conversion),list);
    }
  }
  function renderAnalyticsSummary(target,summary) {
    target.replaceChildren();
    const totals=summary?.totals??{views:0,clicks:0,submissions:0,conversion:0};
    el('p',analyticsSummaryText(totals),target);
    renderAnalyticsBreakdown(target,summary);
  }
  function clearCampaignAnalytics(){
    campaignAnalyticsVersion++;
    const details=get('campaign-analytics');
    if(!details)return;
    details.hidden=true;
    get('campaign-analytics-body').replaceChildren();
  }
  async function loadCampaignAnalytics(item){
    const details=get('campaign-analytics');
    if(!details)return;
    if(!studio||!item||!['published','archived'].includes(item.status)||offlineSnapshot()){clearCampaignAnalytics();return;}
    const company=studio;
    const version=++campaignAnalyticsVersion;
    const body=get('campaign-analytics-body');
    details.hidden=false;body.replaceChildren(el('p','Caricamento delle statistiche…'));
    try{
      const data=await api('aziende/'+company.id+'/statistiche/'+item.id);
      if(studio?.id!==company.id||version!==campaignAnalyticsVersion)return;
      renderAnalyticsSummary(body,data);
      if(business.managers.includes(company.role)){
        const actions=el('div',undefined,body);actions.className='actions';
        button(actions,'Azzera dati campagna',async()=>{
          if(!confirm('Azzerare visite, clic e invii registrati per questa campagna? Le richieste CRM restano.'))return;
          await api('aziende/'+company.id+'/statistiche/'+item.id,'DELETE');
          if(studio?.id!==company.id)return;
          notice('Dati campagna azzerati. Le richieste restano.');
          await loadCampaignAnalytics(item);
        });
      }
    }catch{
      if(studio?.id===company.id&&version===campaignAnalyticsVersion)clearCampaignAnalytics();
    }
  }
  function setLink(item) {
    const link=get('visit-campaign');
    link.hidden=item?.status!=='published';get('copy-campaign-link').hidden=link.hidden;
    get('campaign-sharing').hidden=link.hidden;get('compare-links').hidden=link.hidden||!item?.compare;
    get('campaign-requests').hidden=link.hidden||offlineSnapshot()||!business.operators.includes(studio.role);
    if(item?.status==='published'){
      link.href=root+'campagna/'+item.id;
      get('share-channel').value=Object.hasOwn(channels,item.input?.channel)?item.input.channel:'whatsapp';
    }
    if(item&&['published','archived'].includes(item.status))loadCampaignAnalytics(item);else clearCampaignAnalytics();
  }
  function prepareSave(status) {
    if(!active||!studio)throw Error('Genera una proposta prima di salvarla.');
    const fields=input();
    const offer=engine.build(fields,campaignProfile());
    if(fields.startsDate&&fields.endsDate&&fields.startsDate>fields.endsDate)
      throw Error('La fine della pubblicazione precede l’inizio.');
    const variant=offer.variants.find(item=>item.id===active.id);
    const copy=edited();
    const title=(copy.headline||variant.headline).slice(0,120);
    const compare=get('compare-campaign').checked;
    if(compare&&(offer.saving===null||!get('booking').checked))
      throw Error('Per confrontare le varianti servono uno sconto verificato e il modulo richieste.');
    const art=artSettings();
    const preserve=frozenArtwork({...active,headline:title},art.format)&&savedPicture.original;
    const creative=preserve&&!studio.opened?.creative?null:art;
    const image=preserve||canvasJPEG(art.format,{...active,headline:title}).split(',')[1];
    const launch=launchData();
    return {workspace:studio.id,id:studio.opened?.id??currentDraftId,offer,industry:campaignIndustry(),
      launchList:launchList(fields),
      payload:{input:fields,...(activeProfile?{profileId:activeProfile}:{}),mode:active.id,title,copy:copy.body||variant.body,image,...(creative?{creative}:{}),motion:motionSettings(),
        booking:get('booking').checked,...(compare?{compare:true}:{}),...(launch.checks.length||launch.confirmed.length?{launch}:{}),status,version:studio.opened?.updatedAt??null}};
  }
  const review=get('publish-review');
  let reviewed,saving=false;
  const canPublishCampaign=()=>settings().ownerPublishes?studio?.role==='owner':business.managers.includes(studio?.role);
  function showReview(intent='publish') {
    const submission=intent==='submit';
    const canPublish=canPublishCampaign();
    const previewOnly=intent==='public'&&(!canPublish||offlineSnapshot());
    if(submission){
      if(!business.editors.includes(studio?.role))throw Error('Permessi insufficienti.');
      if(studio.opened?.status==='published')throw Error('Duplica la campagna pubblicata prima di inviare una nuova versione.');
    }else if(!previewOnly&&!canPublish)
      throw Error('La pubblicazione richiede un ruolo autorizzato.');
    if(!previewOnly&&offlineSnapshot())throw Error('Serve una connessione.');
    const draft=prepareSave(submission||previewOnly?'draft':'published');
    draft.intent=intent;
    const {payload,offer}=draft;
    get('review-brand').textContent=payload.input.brand;
    get('review-title').textContent=payload.title;
    get('review-copy').textContent=payload.copy;
    get('review-image').src='data:image/jpeg;base64,'+payload.image;
    get('review-price').textContent=offer.price===null?'':'Prezzo totale '+engine.euro(offer.price);
    get('review-conditions').textContent=[payload.input.period,payload.input.conditions,payload.input.catalogRef?'Fonte del listino: '+payload.input.catalogRef:''].filter(Boolean).join(' · ');
    const start=Object.hasOwn(payload.input,'startsDate')?payload.input.startsDate:studio.opened?.startsAt?.slice(0,10);
    const end=Object.hasOwn(payload.input,'endsDate')?payload.input.endsDate:
      Number.isFinite(Date.parse(studio.opened?.endsAt))?new Date(Date.parse(studio.opened.endsAt)-1).toISOString().slice(0,10):'';
    const window=[start?'Dal '+editorialLabel(start):'Dalla pubblicazione',end?'fino al '+editorialLabel(end)+' (UTC)':''].filter(Boolean).join(' ');
    get('review-visibility').textContent=window;
    get('review-booking').textContent=payload.booking?'Modulo visibile sulla pagina · '+bookingLabel():'Modulo disattivato';
    const alternatives=get('review-alternatives');alternatives.replaceChildren();
    if(payload.compare){
      el('h3','Testi delle due varianti',alternatives);
      for(const variant of offer.variants.filter(item=>['experience','savings'].includes(item.id))){
        el('h4',variant.headline,alternatives);el('p',variant.body,alternatives);
      }
    }
    const checks=get('review-launch-checks');checks.replaceChildren();
    for(const item of draft.launchList)el('li',item.label+(item.ready?' · completato':' · da completare'),checks);
    const missing=draft.launchList.some(item=>!item.ready);
    get('review-confirm').textContent=submission?'Conferma invio in approvazione':'Conferma pubblicazione';
    get('review-confirm').hidden=previewOnly;
    get('review-confirm').disabled=missing||previewOnly;
    get('review-note-field').hidden=!submission;
    get('review-note').value='';
    get('publish-review-title').textContent=submission?'Anteprima per l’approvatore':'Anteprima pubblica';
    get('review-status').textContent=previewOnly?'Anteprima della bozza. Per pubblicare serve una connessione e un ruolo autorizzato.':
      missing?'Torna alle modifiche e completa i controlli di lancio.':'';
    reviewed=previewOnly?null:draft;review.showModal();get('publish-review-title').focus();
  }
  async function save(status,draft) {
    if(saving)throw Error('Salvataggio già in corso.');
    if(status==='draft' && studio.opened?.status==='published' && !confirm('Ritirare la pagina pubblica e tornare in bozza?')) return;
    const {id,workspace,payload,industry}=draft??prepareSave(status);
    if(studio?.id!==workspace)throw Error('L’azienda selezionata è cambiata. Riapri la campagna.');
    saving=true;
    try {
      let saved,queuedOffline=false;
      async function queueDraft() {
        if (status!=='draft'||payload.submitReview) throw Error('Questa operazione richiede la connessione.');
        if(studio?.scoped)throw Error('Le bozze con accesso per sede richiedono la connessione.');
        if (!vault) throw Error('Attiva prima una copia offline cifrata.');
        requireOfflineCopy();
        if(!business.editors.includes(studio.role))throw Error('Il tuo ruolo non può modificare questa bozza.');
        await vault.change(state=>{
          state.native.queue=state.native.queue.filter(item=>item.id!==id);
          state.native.queue.push({id,studio:workspace,payload,changeId:crypto.randomUUID()});
          state.native.records={...state.native.records,[id]:{...payload,id,industry,updatedAt:payload.version}};
        });
        saved={...payload,id,industry,updatedAt:payload.version};queuedOffline=true;
        renderSync();notice('Bozza salvata nella coda offline.');
      }
      if(offlineSnapshot()){
        await queueDraft();
      }else{
        const cache=vault;
        const queued=cache?.current().native.queue.find(item=>item.id===id);
        try{
          saved=await api('aziende/'+workspace+'/campagne/'+id,'PUT',payload);
        }catch(error){
          if(!(error instanceof TypeError)||!cache||status!=='draft'||payload.submitReview)throw error;
          await queueDraft();
        }
        let cacheFailed=false;
        if(saved&&!queuedOffline&&studio?.id===workspace&&cache===vault){
          try{
            if(queued)await cache.change(state=>{
              state.native.queue=state.native.queue.filter(item=>item.id!==id||item.changeId!==queued.changeId);
            });
            if(cache&&!cache.current().native.queue.some(item=>item.id===id))await snapshot(saved);
          }catch{
            cacheFailed=true;notice(status==='published'?'Pagina pubblicata. La copia offline va aggiornata.':
              'Bozza salvata online. La copia offline va aggiornata.',true);
          }
        }
        if(saved&&!cacheFailed&&!queuedOffline&&studio?.id===workspace&&!payload.submitReview&&!vault?.current().native.queue.some(item=>item.id===id))
          notice(status==='published'?'Pagina pubblicata.':'Bozza salvata.');
      }
      if(studio?.id===workspace){studio.opened=saved;setLink(saved);renderSync();}

    } finally { saving=false; }
  }
  review.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
  review.querySelector('form').addEventListener('submit',event=>{if(saving)event.preventDefault();});
  review.addEventListener('close',()=>{reviewed=null;get('review-image').removeAttribute('src');});
  async function openSaved(item,{duplicate=false}={}) {
    const id=item.id;
    const workspace=studio.id;
    let data;
    if (offlineSnapshot()){
      requireOfflineCopy();
      data=vault.current().native.records?.[id];
    }
    else {
      const queued=!studio.scoped&&business.editors.includes(studio.role)&&
        vault?.current().native.queue.find(entry=>entry.studio===studio.id&&entry.id===id&&!entry.blocked);
      data=queued?vault.current().native.records?.[id]:await api(path('/campagne/'+id));
    }
    if(studio?.id!==workspace)return;
    if (!data) throw Error('Apri questa campagna online per salvarne una copia.');
    if (vault&&!offline) await snapshot(data);
    if(studio?.id!==workspace)return;
    if(!duplicate||!activeProfile)activateProfile(data.profileId??'');
    reset();offerRates();
    if(data.motion){
      const motion=graphics.motion(data.motion);
      motionTemplate.value=motion.template;
      motionDuration.value=String(motion.duration);
    }
    studio.opened=duplicate?null:data;studio.selectedMode=data.mode;
    await displayBrand();
    if(studio?.id!==workspace)return;
    recipeChecks=business.selectChecks(data.launch?.checks);
    confirmedChecks=duplicate?[]:business.selectChecks(data.launch?.confirmed);
    const fields={channel:data.legacy?.channel??'',editorialDate:data.legacy?.editorial_date??'',
      startsDate:data.startsAt?.slice(0,10)??'',endsDate:Number.isFinite(Date.parse(data.endsAt))
        ?new Date(Date.parse(data.endsAt)-1).toISOString().slice(0,10):'',...data.input};
    if(duplicate){fields.startsDate='';fields.endsDate='';fields.editorialDate='';}
    for(const [key,value] of Object.entries(fields)) {
      if (!brief.elements[key]) continue;
      if (key==='comparable') brief.elements[key].checked=value;
      else brief.elements[key].value=value??'';
    }
    rateSource(data.input?.catalogRef??'');
    for(const [index,field] of (data.input?.custom??[]).entries())
      if(brief.elements['custom'+index])brief.elements['custom'+index].value=field.value??'';
    showPanel('builder');
    generate();studio.selectedMode=null;
    get('headline').value=data.title;get('copy').value=data.copy;get('booking').checked=data.booking;get('compare-campaign').checked=Boolean(data.compare);
    if(data.creative){
      const art=graphics.normalize(data.creative);
      savedFormat.value=art.format;setPreviewFormat(art.format,false);artLayout.value=art.layout;artX.value=String(art.x);artY.value=String(art.y);
      sourceJPEG=art.source??'';artFit.value=art.fit??'auto';artHeadline.value=art.headline??'';
    }
    renderCanvas(get('art'),{...active,...edited()});
    if(data.image||sourceJPEG) {
      const generation=photoVersion;
      const [bitmap,source]=await Promise.all([data.image?decodeImage(data.image):null,sourceJPEG?decodeImage(sourceJPEG):null]);
      if(studio?.id===workspace && generation===photoVersion) {
        picture=source;
        if(bitmap)savedPicture={bitmap,title:data.title,mode:data.mode,original:data.image,format:data.creative?.format};
        showCrop();renderCanvas(get('art'),{...active,...edited()});
      } else {bitmap?.close();source?.close();}
    }
    if(studio?.id===workspace)setLink(duplicate?null:data);
    if(duplicate&&studio?.id===workspace)notice('Copia pronta. Salvala per creare una nuova bozza.');
  }
  let campaignTerm='',campaignStatus='',historyVersion=0,campaignCursor;
  const searchableTitle=value=>(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('it-IT');
  function renderHistory() {
    const list=get('campaigns');list.replaceChildren();
    const visible=campaigns.filter(item=>(!activeProfile||item.profileId===activeProfile)&&(!campaignStatus||item.status===campaignStatus)&&
      searchableTitle(item.title).includes(campaignTerm));
    if(!visible.length)el('p',!get('more-campaigns').hidden?'Carica altre campagne per continuare la ricerca.':
      campaignStatus||campaignTerm?'Nessuna corrispondenza.':'Nessuna campagna salvata.',list);
    get('campaign-search-status').textContent=campaignStatus||campaignTerm
      ?visible.length+(visible.length===1?' risultato':' risultati')+(campaigns.length>=500?' nelle prime 500 campagne':''):'';
    get('clear-campaign-search').hidden=!campaignStatus&&!campaignTerm;
    const label={draft:'Bozza',approved:'Approvata',published:'Pubblicata',archived:'Archiviata'};
    for(const item of visible) {
      const entry=el('article',undefined,list);entry.className='record';
      const left=el('div',undefined,entry);el('h3',item.title,left);
      const reviewLabels={pending:'In approvazione',approved:'Approvata',changes:'Modifiche richieste',stale:'Versione modificata'};
      el('small',[item.profileName,label[item.status]??item.status,reviewLabels[item.reviewState],channels[item.channel],item.editorialDate&&editorialLabel(item.editorialDate)].filter(Boolean).join(' · '),left);
      if(item.analytics&&['published','archived'].includes(item.status))
        el('small',analyticsSummaryText(item.analytics),left).className='request-meta';
      const actions=el('div',undefined,entry);actions.className='actions';
      button(actions,'Apri',()=>openSaved(item));
      if(['owner','admin','editor'].includes(studio.role))
        button(actions,'Duplica in bozza',()=>openSaved(item,{duplicate:true}));
      if(['published','archived'].includes(item.status)&&!offlineSnapshot()&&business.operators.includes(studio.role))
        button(actions,'Risultati',()=>campaignRequests(item));
      if (item.status==='published' && !offline) {
        const link=el('a','Pagina pubblica',actions);link.href=root+'campagna/'+item.id;link.target='_blank';link.rel='noopener';
        button(actions,'Link per canale',async()=>{
          await openSaved(item);
          if(studio?.opened?.id!==item.id)return;
          const sharing=get('campaign-sharing');sharing.open=true;
          get('share-channel').focus();
        });
        if (['owner','admin'].includes(studio.role)) button(actions,'Archivia',async()=>{
          if(!confirm('Archiviare la pagina pubblica?'))return;
          const original=await api(path('/campagne/'+item.id));
          const archived=await api(path('/campagne/'+item.id),'PUT',{...original,status:'archived',version:original.updatedAt});
          if(vault)await snapshot(archived);
          await history();
        });
      }
    }
  }
  async function history(more=false) {
    const company=studio.id;
    const request=++historyVersion;
    if(offlineSnapshot()) {
      campaigns=Object.values(vault?.current().native.records??{}).map(({id,title,status,input,legacy,profileId,profileName})=>({
        id,title,status,profileId,profileName,channel:input?.channel??legacy?.channel,editorialDate:input?.editorialDate??legacy?.editorial_date
      }));
      get('more-campaigns').hidden=true;
    }
    else {
      const filtered=Boolean(campaignStatus||campaignTerm);
      const {items:batch,next}=filtered?{items:await allCampaigns(company,500,activeProfile)}:
        await pageOf(company,'campagne',more?campaignCursor:null,10,studio.scoped,activeProfile);
      if(studio?.id!==company || request!==historyVersion)return;
      campaigns=more ? [...campaigns,...batch] : batch;
      campaignCursor=next;
      get('more-campaigns').hidden=!next;
    }
    renderHistory();
  }
  const editorialLabel=value=>new Intl.DateTimeFormat('it-IT',{dateStyle:'long',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  function renderToday() {
    const panel=get('today');panel.replaceChildren();
    const company=studio.id;
    const profileId=activeProfile;
    const hero=el('div',undefined,panel);hero.className='intro-card';
    el('h2','Oggi',hero);
    if(business.editors.includes(studio.role))button(hero,'Nuova campagna',()=>{
      if(active && !confirm('Iniziare una nuova campagna? Salva prima eventuali modifiche che vuoi conservare.'))return;
      studio.opened=null;reset();quick=true;get('quick-brief-label').hidden=false;
      get('offer-catalog').open=Boolean(catalog.length);
      showPanel('builder');brief.querySelector('select').focus();
    }).className='today-create';
    const shortcuts=el('div',undefined,panel);shortcuts.className='today-shortcuts';
    button(shortcuts,'Assistente AI',async()=>{showPanel('assistant');await ai.load().catch(()=>{});return assistant.load();})
      .setAttribute('aria-label','Apri l’assistente AI');
    button(shortcuts,'Listino',()=>{showPanel('catalog');renderCatalog();}).setAttribute('aria-label','Apri il listino');

    const queue=el('section',undefined,panel);queue.className='today-queue';
    el('h3','Da fare',queue);
    const rows=el('div',undefined,queue);
    const empty=el('p',offlineSnapshot()?'Nessuna bozza disponibile sul dispositivo.':'Caricamento delle priorità…',rows);
    const canManageRequests=business.operators.includes(studio.role);
    const canReview=business.editors.includes(studio.role);
    function showDraft(draft) {
      const card=button(rows,'',async()=>{
        if(active&&!confirm('Aprire la bozza? Salva prima le modifiche della campagna aperta.'))return;
        await openSaved(draft);
      });
      card.className='today-row';
      rows.prepend(card);
      const thumbnail=el('span','✎',card);thumbnail.className='today-thumb';thumbnail.setAttribute('aria-hidden','true');
      const caption=el('span',undefined,card);
      el('strong',draft.title,caption);
      el('small',['Riprendi la bozza',draft.profileName].filter(Boolean).join(' · '),caption);
      function showPhoto(image) {
        if(!image||!card.isConnected)return;
        const pic=el('img');pic.alt='';pic.src='data:image/jpeg;base64,'+image;
        thumbnail.replaceChildren(pic);
      }
      const cached=vault?.current().native.workspace?.id===company?vault?.current().native.records?.[draft.id]:null;
      if(offlineSnapshot())showPhoto(cached?.image);
      else if(draft.hasImage)api('aziende/'+company+'/campagne/'+draft.id).then(item=>showPhoto(item.image)).catch(()=>{});
    }
    if(offlineSnapshot()){
      const local=Object.values(vault?.current().native.records??{});
      const draft=local.filter(item=>item.status==='draft'&&(!profileId||item.profileId===profileId))
        .sort((a,b)=>String(b.updatedAt??'').localeCompare(String(a.updatedAt??'')))[0];
      if(draft){showDraft(draft);empty.remove();}
    }else{
      const params=new URLSearchParams({oggi:'1'});
      if(profileId)params.set('profilo',profileId);
      api('aziende/'+company+'/panoramica?'+params).then(data=>{
        if(studio?.id!==company||!queue.isConnected)return;
        if(data.resume)showDraft(data.resume);
        empty.textContent=(data.campaignsPartial??data.partial)?'Nessuna bozza nella parte esaminata. Consulta Campagne per continuare.':'Nessuna bozza recente.';
        empty.hidden=Boolean(data.resume);
        if(canManageRequests){
          const row=button(rows,'',async()=>{
            clearRequestFilters();get('request-filter-unassigned').checked=true;
            showPanel('inbox');await inbox();
          });
          row.className='today-row';
          const icon=el('span','▤',row);icon.className='today-thumb';icon.setAttribute('aria-hidden','true');
          const label=el('span',undefined,row);el('strong','Richieste da assegnare',label);
          if(data.requestsPartial??data.partial)el('small','Tra le richieste più recenti',label);
          el('span',String(data.unassigned??0),row).className='today-count';
        }
      }).catch(()=>{if(queue.isConnected)empty.textContent='Riepilogo temporaneamente indisponibile.';});
    }

    const cards=el('div',undefined,panel);cards.className='overview-cards';
    const tasks=(studio.archive?.tasks??[]).filter(row=>!row.completed);
    if(!studio.scoped){
      const agenda=el('article',undefined,cards);agenda.className='card';
      if(tasks.length){
        el('h3','Prossime attività',agenda);
        const list=el('ul',undefined,agenda);
        for(const row of tasks.slice().sort((a,b)=>(a.due_at||'9999').localeCompare(b.due_at||'9999')).slice(0,4)) el('li',row.title,list);
      }
      button(agenda,'Apri la pianificazione',()=>{showPanel('library');renderArchive();});
    }
    if(business.managers.includes(studio.role)&&!offlineSnapshot()){
      button(cards,'Configura profili e sedi',()=>{
        showPanel('prefs');get('campaign-profile-settings').open=true;profileEdit.focus();
      });
    }
    if(!offlineSnapshot()&&(canManageRequests||canReview)){
      const actions=el('div',undefined,cards);actions.className='today-links';
      if(canReview){
        for(const [state,label] of [['pending','Da approvare'],['approved','Campagne approvate']])
          button(actions,label,async()=>{
            get('approval-filter').value=state;showPanel('approvals');await teamUI.approvals();
          });
      }
      if(canManageRequests){
        button(actions,'Da ricontattare oggi',async()=>{
          clearRequestFilters();get('request-filter-due').checked=true;
          showPanel('inbox');await inbox();
        });
      }
    }
    if(!offlineSnapshot()){
      const analytics=el('section',undefined,panel);analytics.className='card flow';analytics.hidden=true;
      const params=new URLSearchParams();if(profileId)params.set('profilo',profileId);
      api('aziende/'+company+'/statistiche'+(params.size?'?'+params:'')).then(data=>{
        if(studio?.id!==company||!analytics.isConnected)return;
        analytics.hidden=false;
        el('h3','Conversioni campagne',analytics);
        const body=el('div',undefined,analytics);body.className='flow';
        renderAnalyticsSummary(body,data);
        if(data.profileViews)el('p','Visualizzazioni pagine profilo: '+data.profileViews,body).className='hint';
      }).catch(()=>{});
    }
  }
  async function renderCalendar() {
    const panel=get('calendar');panel.replaceChildren();
    el('h2','Calendario editoriale',panel);
    const loading=el('p',offlineSnapshot()?'Campagne disponibili sul dispositivo.':'Caricamento delle date…',panel);
    const workspace=studio.id;
    const records=offlineSnapshot()?Object.values(vault?.current().native.records??{}):await allCampaigns(workspace);
    if(studio?.id!==workspace)return;
    const days=records.map(item=>({...item,editorialDate:item.editorialDate??item.input?.editorialDate??item.legacy?.editorial_date,
      channel:item.channel??item.input?.channel??item.legacy?.channel})).filter(item=>/^\d{4}-\d{2}-\d{2}$/.test(item.editorialDate??''))
      .sort((a,b)=>a.editorialDate.localeCompare(b.editorialDate));
    loading.textContent=days.length?'': 'Nessuna pubblicazione pianificata. Imposta la data editoriale quando apri una campagna.';
    for(const item of days) {
      const entry=el('article',undefined,panel);entry.className='record';
      const label=el('div',undefined,entry);
      el('h3',item.title,label);el('small',[editorialLabel(item.editorialDate),channels[item.channel]].filter(Boolean).join(' · '),label);
      button(entry,'Apri campagna',()=>openSaved(item));
    }
  }
  function offerRates() {
    const select=get('offer-rate');
    const search=get('offer-rate-search').value.trim().toLocaleLowerCase('it-IT');
    select.replaceChildren();
    el('option','Seleziona una voce',select).value='';
    for(const [index,item] of catalog.entries()) {
      if(Number.isSafeInteger(item.price)&&item.name.toLocaleLowerCase('it-IT').includes(search)) {
        el('option',item.name+' · '+engine.euro(item.price),select).value=String(index);
      }
    }
  }
  function renderCatalog() {
    const target=get('catalog-list');target.replaceChildren();
    const term=get('catalog-filter').value.toLocaleLowerCase('it-IT');
    const matches=catalog.map((item,index)=>({item,index})).filter(({item})=>item.name.toLocaleLowerCase('it-IT').includes(term));
    if (!matches.length)el('p','Nessuna voce di listino.',target);
    for (const {item,index} of matches.slice(0,100)) {
      const entry=el('article',undefined,target);entry.className='record';
      const description=el('div',undefined,entry);
      el('strong',item.name,description);el('p',engine.euro(item.price),description);
      const period=ratePeriod(item);
      if(period)el('p',period,description);
      if(item.conditions)el('p',item.conditions,description);
      const actions=el('div',undefined,entry);actions.className='actions';
      button(actions,'Usa nella campagna',()=>{
        if (studio.opened && confirm('Avviare una nuova campagna con questa voce?')) {studio.opened=null;reset();}
        if(studio.opened)return;
        brief.elements.offer.value=item.name;brief.elements.list.value=asInput(item.price);rateSource(item.name);
        if (!brief.elements.price.value) brief.elements.price.value=asInput(item.price);
        if(period)brief.elements.period.value=period;
        if(item.conditions)brief.elements.conditions.value=item.conditions;
        showPanel('builder');
      });
      if(business.editors.includes(studio.role))button(actions,'Crea campagna con AI',async()=>{
        const company=studio.id;
        showPanel('assistant');await ai.load().catch(()=>{});
        if(studio?.id!==company)return;
        await assistant.load();
        if(studio?.id===company)assistant.startOffer(item);
      });
      if (!offline && !get('catalog-form').hidden) button(actions,'Rimuovi',async()=>{
        if (!confirm('Rimuovere questa voce dal listino?'))return;
        await updateCatalog(catalog.filter((_,position)=>position!==index));
      });
    }
    if(matches.length>100)el('p','Mostrate le prime 100 voci. Usa la ricerca per trovarne altre.',target);
  }
  function ratePeriod(item) {
    return [item.validFrom&&'Dal '+item.validFrom,item.validUntil&&'fino al '+item.validUntil].filter(Boolean).join(' ');
  }
  async function updateCatalog(items) {
    const company=studio,profileId=activeProfile;
    const data=await api(path('/listino'),'PUT',{
      ...(profileId?{profileId}:{}),catalog:items.map(({id,name,price,conditions,validFrom,validUntil})=>({id,name,price,conditions,validFrom,validUntil})),version:studio.updatedAt
    });
    if(studio!==company)return;
    Object.assign(studio,{updatedAt:data.updatedAt,catalog:data.catalog,profiles:data.profiles??studio.profiles});
    catalog=profiles.catalog(studio,activeProfile);offerRates();renderCatalog();
    if(vault)await snapshot();
  }
  const catalogImporter=catalogImportBrowser({get,el,bind,parser:catalogParser,api,
    target:()=>studio&&{company:studio.id,profile:activeProfile},
    canEdit:()=>Boolean(studio&&business.editors.includes(studio.role)&&!offlineSnapshot()&&
      (!studio.scoped||Array.isArray(profiles.find(studio,activeProfile)?.catalog))),
    readCatalog:()=>catalog,saveCatalog:updateCatalog,
    async runAI(target,prompt){
      await ai.load();
      if(studio?.id!==target.company||activeProfile!==target.profile)throw Error('L’azienda aperta è cambiata.');
      const {preferences}=ai.snapshot();
      const kind=preferences.textProvider;
      if(kind==='template')throw Error('Seleziona un modello in Impostazioni AI per l’estrazione assistita.');
      if(!settings().services.includes(kind))throw Error('Motore disabilitato per questa azienda.');
      if(['ollama','lmstudio'].includes(kind))return generateLocalAI(kind,preferences[kind],prompt,true);
      const data=await api('aziende/'+target.company+'/riscrivi','POST',{
        profileId:target.profile||undefined,provider:kind,allowKilo:kind==='kilo',format:'catalog-import',
        model:preferences[kind==='kilo'?'kiloModel':'onlineModel'],prompt});
      return data.copy;
    }
  });
  let requestVersion=0, requestGroups=[], pinnedRequestCampaign=null,assignees=[],requestCursor;
  const requestFilters=['request-filter-campaign','request-filter-source','request-filter-state','request-filter-due','request-filter-unassigned'];
  function clearRequestFilters(){
    pinnedRequestCampaign=null;
    for(const id of requestFilters){
      const field=get(id);if(field.type==='checkbox')field.checked=false;else field.value='';
    }
  }
  async function campaignRequests(item) {
    clearRequestFilters();pinnedRequestCampaign=item;
    showPanel('inbox');get('request-results').open=true;
    await inbox();
  }
  async function inbox(more=false) {
    const company=studio.id;
    const request=++requestVersion;
    const allowed=business.operators.includes(studio.role)&&!offlineSnapshot();
    for(const id of ['request-filters','request-filter-box','request-results'])get(id).hidden=!allowed;
    if(!allowed){
      requestGroups=[];requests=[];get('more-requests').hidden=true;
      get('request-summary').textContent='';get('request-campaign-summary').replaceChildren();get('request-channel-summary').replaceChildren();
      get('requests').replaceChildren(el('p','Questa sezione richiede un ruolo autorizzato e una connessione.'));
      return;
    }
    const [{items:batch,next},members]=await Promise.all([
      pageOf(company,'richieste',more?requestCursor:null,50,studio.scoped,activeProfile),
      more?assignees:api('aziende/'+company+'/responsabili').catch(()=>[])
    ]);
    if(studio?.id!==company||request!==requestVersion)return;
    assignees=members;requests=more?[...requests,...batch]:batch;
    requestCursor=next;
    get('more-requests').hidden=!next;
    renderInbox(company);
  }
  function renderInbox(company) {
    if(studio?.id!==company || get('request-filters').hidden)return;
    const campaignFilter=get('request-filter-campaign');
    const chosen=pinnedRequestCampaign?insight.campaign({campaignId:pinnedRequestCampaign.id}):campaignFilter.value;
    campaignFilter.replaceChildren(el('option','Tutte le campagne'));
    campaignFilter.firstElementChild.value='';
    const campaignsFound=new Map(requests.map(item=>[insight.campaign(item),item.campaign||'Campagna']));
    if(pinnedRequestCampaign)campaignsFound.set(chosen,pinnedRequestCampaign.title);
    for(const [key,title] of campaignsFound)el('option',title,campaignFilter).value=key;
    campaignFilter.value=campaignsFound.has(chosen)?chosen:'';
    const today=localDay();
    const visible=insight.select(requests,{
      campaignKey:campaignFilter.value,channel:get('request-filter-source').value,stage:get('request-filter-state').value,
      due:get('request-filter-due').checked,unassigned:get('request-filter-unassigned').checked,today
    });
    requestGroups=insight.summarize(visible);
    const confirmed=visible.filter(item=>item.status==='confirmed').length;
    const totals=group=>group.total+(group.total===1?' richiesta, ':' richieste, ')+group.confirmed+(group.confirmed===1?' confermata':' confermate');
    get('request-filter-box').querySelector('summary').textContent=requestFilters.some(id=>{const field=get(id);return field.type==='checkbox'?field.checked:Boolean(field.value);})
      ?'Filtri attivi':'Filtra le richieste';
    get('request-summary').textContent=visible.length+' di '+requests.length+' richieste caricate · '+confirmed+' confermate';
    const summary=get('request-channel-summary');summary.replaceChildren();
    for(const group of requestGroups)el('p',group.label+' · '+totals(group),summary);
    const campaignSummary=get('request-campaign-summary');campaignSummary.replaceChildren();
    const counts=new Map();
    for(const item of visible){
      const key=insight.campaign(item);
      const group=counts.get(key)??{title:item.campaign,total:0,confirmed:0};
      group.total++;if(item.status==='confirmed')group.confirmed++;
      counts.set(key,group);
    }
    const variants=insight.summarizeVariants(visible);
    for(const group of variants)
      el('p',group.label+' · '+totals(group),campaignSummary);
    const reasons=new Map();
    for(const item of visible)if(item.status==='closed'&&Object.hasOwn(business.reasons,item.reason))
      reasons.set(item.reason,(reasons.get(item.reason)??0)+1);
    for(const [reason,total] of reasons)el('p',business.reasons[reason]+' · '+total+' richieste chiuse',campaignSummary);
    for(const group of counts.values())
      el('p',group.title+' · '+totals(group),campaignSummary);
    get('download-request-summary').hidden=!business.managers.includes(studio.role);
    get('download-request-summary').disabled=!requestGroups.length;
    const target=get('requests');target.replaceChildren();
    if(!visible.length)el('p',requestCursor?'Carica altre richieste per continuare la ricerca.':
      requests.length?'Nessuna richiesta corrisponde ai filtri.':'Nessuna richiesta ricevuta.',target);
    for(const item of visible) {
      const entry=el('article',undefined,target);entry.className='record request-record';
      const info=el('div',undefined,entry);
      el('h3',item.campaign+' · '+item.name,info);
      if(item.consentEvidence){
        const evidence=el('details',undefined,info);
        el('summary','Informativa accettata',evidence);
        const value=item.consentEvidence;
        el('p',value.text,evidence);
        if(value.url)el('p',value.url,evidence);
        el('p',value.label,evidence);
        el('small',iso(value.acceptedAt)+' · versione '+String(value.version).slice(0,12),evidence);
      }
      if(item.profileName)el('p',item.profileName,info);
      const meta=[iso(item.date),insight.sources[insight.source(item.source)],settings().states[item.status||'new'],
        assignees.find(member=>member.id===item.assignee)?.name];
      el('small',meta.filter(Boolean).join(' · '),info).className='request-meta';
      if(item.note)el('p',item.note,info).className='campaign-copy';
      const contact=el('a',item.email,info);contact.href='mailto:'+encodeURIComponent(item.email??'').replaceAll('%40','@');
      if(item.followUp && ['new','replied'].includes(item.status||'new')){
        el('p',(item.followUp<=today?'Da ricontattare · ':'Promemoria · ')+editorialLabel(item.followUp),info).className='hint';
      }
      const actions=el('div',undefined,entry);actions.className='flow';
      const details=el('details',undefined,actions);
      el('summary','Stato e promemoria',details);
      const form=el('form',undefined,details);form.className='flow';
      const choice=el('select',undefined,el('label','Stato della richiesta',form));choice.name='status';
      for(const [value,name] of Object.entries(settings().states))el('option',name,choice).value=value;
      choice.value=item.status??'new';
      const date=el('input',undefined,el('label','Ricontatta il',form));
      date.type='date';date.name='followUp';date.value=item.followUp??'';
      const lead=el('select',undefined,el('label','Responsabile',form));lead.name='assignee';
      el('option','Da assegnare',lead).value='';
      const eligible=assignees.filter(member=>!member.profileIds||member.profileIds.includes(item.profileId));
      for(const member of eligible)el('option',member.name,lead).value=member.id;
      if(item.assignee&&!eligible.some(member=>member.id===item.assignee))
        el('option','Responsabile precedente',lead).value=item.assignee;
      lead.value=item.assignee??'';
      const reason=el('select',undefined,el('label','Motivo di mancata prenotazione',form));reason.name='reason';
      el('option','Nessun motivo indicato',reason).value='';
      for(const [key,label] of Object.entries(business.reasons))el('option',label,reason).value=key;
      reason.value=item.reason??'';
      const note=el('textarea',undefined,el('label','Nota interna',form));
      note.name='internalNote';note.rows=2;note.maxLength=2000;note.value=item.internalNote??'';
      el('button','Salva richiesta',form);
      bind(form,'submit',async()=>{
        const values=Object.fromEntries(new FormData(form));
        const updated=await api('aziende/'+company+'/richieste/'+item.id,'PATCH',{...values,version:item.updatedAt});
        if(studio?.id!==company)return;
        requests=requests.map(row=>row.id===updated.id?updated:row);
        renderInbox(company);notice('Richiesta aggiornata.');
      });
      if(!business.managers.includes(studio.role))continue;
      button(actions,'Esporta richiesta',async()=>{
        const record=await api('aziende/'+company+'/richieste/'+item.id);
        if(studio?.id!==company)return;
        file('studio55-richiesta-'+item.id+'.json',JSON.stringify(record,null,2),'application/json');
      });
      button(actions,'Elimina',async()=>{
        if(!confirm('Eliminare questa richiesta e i dati di contatto?'))return;
        await api('aziende/'+company+'/richieste/'+item.id,'DELETE');
        if(studio?.id!==company)return;
        requests=requests.filter(row=>row.id!==item.id);renderInbox(company);
      });
    }
  }
  for(const id of requestFilters)get(id).addEventListener('change',()=>{
    if(id==='request-filter-campaign')pinnedRequestCampaign=null;
    if(studio)renderInbox(studio.id);
  });
  bind(get('download-request-summary'),'click',()=>{
    if(!business.managers.includes(studio?.role))throw Error('Esportazione aggregata riservata a titolare o amministratore.');
    const rows=[['Canale','Richieste','Confermate'],...requestGroups.map(group=>[group.label,group.total,group.confirmed])];
    file('studio55-risultati.csv','\uFEFF'+rows.map(row=>row.join(';')).join('\r\n'),'text/csv;charset=utf-8');
  });
  function renderArchive() {
    const target=get('library');
    target.replaceChildren();
    el('h2','Archivio editoriale',target);
    const editable=!offline && navigator.onLine && ['owner','admin','editor'].includes(studio.role);
    for(const [kind,label] of [['tasks','Pianificazione'],['content_assets','Contenuti'],['prompts','Prompt']]) {
      const area=el('details',undefined,target);
      area.open=kind==='tasks';
      el('summary',label,area);
      const rows=studio.archive?.[kind]??[];
      if(!rows.length)el('p','Nessuna voce.',area);
      const modify=async change=>{
        const update=await api(path('/archivio'),'PUT',{kind,version:studio.updatedAt,...change});
        studio={...studio,archive:update.archive,updatedAt:update.updatedAt};
        if(vault)await snapshot();
        renderArchive();
      };
      for(const row of rows) {
        const card=el('article',undefined,area);
        card.className='record';
        const content=el('div',undefined,card);
        const title=el('h3',row.title||row.name||'Voce archivio',content);
        if (row.completed) title.textContent+=' · Completata';
        if(row.due_at) el('small',iso(row.due_at),content);
        const copy=row.body??row.description??'';
        if(copy) {
          const note=el('p',copy,content);
          note.className='campaign-copy';
          button(content,'Copia testo',async()=>{await navigator.clipboard.writeText(copy);notice('Testo copiato.');});
        }
        if(!editable)continue;
        if(kind==='tasks') button(card,row.completed?'Riapri attività':'Completa attività',()=>modify({id:row.id,done:!row.completed}));
        button(card,'Modifica',()=>{
          const form=el('form',undefined,content);
          const titleInput=el('input',undefined,el('label','Titolo',form));titleInput.value=row.title??row.name??'';titleInput.required=true;titleInput.maxLength=200;
          const textInput=el('textarea',undefined,el('label','Testo',form));textInput.value=copy;textInput.maxLength=20000;
          el('button','Salva',form);
          bind(form,'submit',()=>modify({id:row.id,title:titleInput.value,text:textInput.value}));
          titleInput.focus();
        });
        if(['owner','admin'].includes(studio.role)) button(card,'Elimina',async()=>{
          if(confirm('Eliminare questa voce dall’archivio?')) await modify({id:row.id,delete:true});
        });
      }
      if(editable) {
        const form=el('form',undefined,area);
        const titleInput=el('input',undefined,el('label','Titolo della nuova voce',form));titleInput.required=true;titleInput.maxLength=200;
        const textInput=el('textarea',undefined,el('label','Testo',form));textInput.rows=2;textInput.maxLength=20000;
        el('button','Aggiungi voce',form);
        bind(form,'submit',()=>modify({title:titleInput.value,text:textInput.value}));
      }
    }
  }
  async function snapshot(item,company=studio) {
    if (!vault || !company || company.scoped || business.limited(company.role) || offlineSnapshot()) return;
    const itemData=item && structuredClone(item);
    const studioData={id:company.id,name:company.name,sector:company.sector,catalog:company.catalog,archive:company.archive,brand:company.brand,business:company.business,inspiration:company.inspiration,profiles:company.profiles,role:company.role,updatedAt:company.updatedAt};
    const verifiedAt=workspaceVerifiedAt;
    await vault.change(state=>{
      state.native??={queue:[],records:{}};
      if(state.native.workspace?.id!==studioData.id||state.native.workspace?.role!==studioData.role)state.native.records={};
      state.native.workspace=studioData;
      state.native.verifiedAt=verifiedAt;
      if(itemData)state.native.records[itemData.id]=itemData;
    });
  }
  async function clearOfflineWorkspace(copy,id){
    if(copy?.current().native?.workspace?.id!==id)return;
    await copy.change(state=>{
      if(state.native.workspace?.id!==id)return;
      state.native.workspace=null;state.native.records={};delete state.native.verifiedAt;
    });
  }
  function renderSync() {
    const queue=vault?.current().native?.queue??[];
    const conflicts=queue.filter(entry=>entry.conflict);
    const blocked=queue.filter(entry=>entry.blocked);
    get('sync-status').textContent=vault ? queue.length+' bozze in coda · '+conflicts.length+' conflitti'+
      (blocked.length?' · '+blocked.length+' da verificare':'')
      : 'Attiva la copia cifrata per lavorare offline.';
    const list=get('sync-conflicts');list.replaceChildren();
    const canInspect=studio&&!studio.scoped&&business.editors.includes(studio.role);
    for(const entry of blocked.filter(item=>canInspect&&item.studio===studio.id)){
      const row=el('section',undefined,list);row.className='record';
      const detail=el('div',undefined,row);
      el('h4',entry.payload.title,detail);
      el('p',entry.blocked===403?'Verifica i permessi di modifica.':
        entry.blocked===404?'La campagna o il profilo non è più disponibile.':'Controlla i dati della bozza locale.',detail);
    }
    for(const entry of conflicts.filter(item=>canInspect&&item.studio===studio.id)) {
      const row=el('section',undefined,list);row.className='record';
      const compare=el('div',undefined,row);
      el('h4',entry.payload.title,compare);
      el('strong','Versione offline',compare);el('p',entry.payload.copy,compare);
      el('strong','Versione online',compare);el('p',entry.conflict.copy,compare);
      button(row,'Salva la mia come nuova bozza',async()=>{
        const saved=await api('aziende/'+entry.studio+'/campagne/'+entry.conflict.copyId,'PUT',
          {...entry.payload,version:null,status:'draft',offlineActor:vault.current().actor});
        await resolveQueue(entry,entry.conflict);
        await snapshot(saved);renderSync();notice('Conservate entrambe le versioni.');
      });
      button(row,'Mantieni la versione online',async()=>{
        if(!confirm('Eliminare la modifica offline e mantenere la versione online?'))return;
        const remote=await api('aziende/'+entry.studio+'/campagne/'+entry.id);
        await resolveQueue(entry,remote);renderSync();notice('Usata la versione online.');
      });
    }
  }
  async function resolveQueue(entry,remote,copy=vault) {
    await copy.change(state=>{
      const current=state.native.queue.find(item=>item.id===entry.id);
      if(!current || current.changeId!==entry.changeId)return;
      state.native.queue=state.native.queue.filter(item=>item.id!==entry.id);
      if(state.native.workspace?.id===entry.studio)state.native.records[entry.id]=remote;
    });
  }
  async function synchronize() {
    if (!vault || !navigator.onLine || skip) return;
    skip=1;
    const copy=vault;
    try {
      const me=await api('me');
      if(vault!==copy)return;
      if (me.id!==copy.current().actor) {resetOfflineView();return;}
      const currentStudio=studio;
      const id=currentStudio?.id;
      let verified;
      if(id){
        try {verified=await api('aziende/'+id);}
        catch(error){
          if(![403,404].includes(error?.status))throw error;
          await clearOfflineWorkspace(copy,id);
        }
      }
      if(vault!==copy||studio!==currentStudio)return;
      account=me;offline=false;clearTimeout(offlineTimer);
      if(!verified&&id){
        workspaceVerifiedAt=0;studio=null;reset();visible(false);
        await setup();
      }else if(verified){
        if(verified.scoped||business.limited(verified.role))await clearOfflineWorkspace(copy,id);
        if(verified.role!==currentStudio.role||verified.scoped||currentStudio.scoped)await loadWorkspace(id,verified);
        else {
          workspaceVerifiedAt=Date.now();
          await snapshot(null,verified);
        }
      }
      for(const entry of copy.current().native?.queue??[]) {
        if(vault!==copy)return;
        if(entry.conflict)continue;
        try {
          const saved=await api('aziende/'+entry.studio+'/campagne/'+entry.id,'PUT',
            {...entry.payload,offlineActor:copy.current().actor});
          await resolveQueue(entry,saved,copy);
          if(vault===copy&&studio?.opened?.id===entry.id&&!copy.current().native.queue.some(item=>item.id===entry.id))studio.opened=saved;
        } catch(error) {
          let remote;
          if(error?.status===409){
            try {remote=await api('aziende/'+entry.studio+'/campagne/'+entry.id);}
            catch(readError){error=readError;}
          }
          if(!remote){
            if(![400,403,404,413,422].includes(error?.status))throw error;
            await copy.change(state=>{
              const current=state.native.queue.find(item=>item.id===entry.id&&item.studio===entry.studio);
              if(current?.changeId===entry.changeId)current.blocked=error?.status;
            });
            continue;
          }
          const {version:_version,...local}=entry.payload;
          if(Object.keys(local).every(key=>JSON.stringify(local[key])===JSON.stringify(remote[key]))) {
            await resolveQueue(entry,remote,copy);
          } else {
            await copy.change(state=>{
              const current=state.native.queue.find(item=>item.id===entry.id);
              if(current && current.changeId===entry.changeId){
                delete current.blocked;
                current.conflict={...remote,copyId:crypto.randomUUID()};
              }
            });
          }
        }
      }
      const queue=copy.current().native?.queue??[];
      if(queue.some(entry=>entry.blocked))notice('Alcune bozze richiedono un controllo. Apri Impostazioni → Uso offline.',true);
      else if(queue.some(entry=>entry.conflict))notice('Due versioni conservate. Apri Impostazioni → Uso offline per confrontarle.',true);
      else notice('Bozze in coda sincronizzate.');
    } catch(error) {
      if(error?.status===401&&vault===copy){resetOfflineView();return;}
      throw error;
    } finally {skip=0;renderSync();}
  }
  function paintRequestStates() {
    const stateFilter=get('request-filter-state');stateFilter.replaceChildren(el('option','Tutti gli stati'));
    stateFilter.firstElementChild.value='';
    for(const [id,label] of Object.entries(settings().states))el('option',label,stateFilter).value=id;
  }
  const profilePicker=get('campaign-profile'),profileEdit=get('edit-campaign-profile'),profileForm=get('campaign-profile-form');
  function loadProfileForm() {
    profileForm.reset();
    const profile=profiles.find(studio,profileEdit.value);
    const publicLink=get('campaign-profile-public-link');
    publicLink.hidden=profile?.publicPage!==true;
    if(publicLink.hidden)publicLink.removeAttribute('href');
    else publicLink.href='/laboratorio/sede/'+encodeURIComponent(studio.id)+'/'+encodeURIComponent(profile.id);
    if(!profile)return;
    for(const [key,value] of Object.entries({...profile.brand,...profile.inspiration,name:profile.name,action:profile.action??''})){
      if(!['logo','approvedPhoto','links'].includes(key)&&profileForm.elements[key])profileForm.elements[key].value=value;
    }
    profileForm.elements.links.value=(profile.inspiration?.links??[]).map(link=>link.url).join('\n');
    profileForm.elements.ownCatalog.checked=Array.isArray(profile.catalog);
    profileForm.elements.publicPage.checked=profile.publicPage===true;
  }
  function paintProfiles(editID='') {
    profilePicker.replaceChildren();
    if(!studio?.scoped)el('option','Profilo aziendale di base',profilePicker).value='';
    profileEdit.replaceChildren(el('option','Nuovo profilo'));profileEdit.firstElementChild.value='';
    for(const item of studio?.profiles??[]){
      el('option',item.name,profilePicker).value=item.id;
      el('option',item.name,profileEdit).value=item.id;
    }
    profilePicker.value=activeProfile;
    profileEdit.value=editID;
    get('campaign-profile-field').hidden=!studio?.profiles?.length||business.limited(studio.role);
    get('campaign-profile-settings').hidden=!business.managers.includes(studio?.role)||offlineSnapshot();
    loadProfileForm();
  }
  function activateProfile(id) {
    activeProfile=profiles.find(studio,id)?.id??'';
    profilePicker.value=activeProfile;
    catalog=profiles.catalog(studio,activeProfile);
    get('catalog-form').hidden=studio.role==='viewer'||Boolean(studio.scoped&&!Array.isArray(profiles.find(studio,activeProfile)?.catalog));
    catalogImporter.reset();
    offerRates();
  }
  bind(profilePicker,'change',async()=>{
    const desired=profilePicker.value;
    if(saving){profilePicker.value=activeProfile;throw Error('Attendi il completamento del salvataggio.');}
    if((active||studio.opened)&&!confirm('Passare al profilo selezionato? Salva prima la bozza aperta.')){
      profilePicker.value=activeProfile;return;
    }
    activateProfile(desired);studio.opened=null;reset();offerRates();
    await displayBrand();
    if(!get('assistant').hidden)await assistant.load();
    if(!get('today').hidden)renderToday();
    if(!get('catalog').hidden)renderCatalog();
    if(!get('history').hidden)await history();
    if(!get('inbox').hidden){clearRequestFilters();await inbox();}
  });
  bind(profileEdit,'change',loadProfileForm);
  let profileDraftID=crypto.randomUUID();
  bind(profileForm,'submit',async()=>{
    const company=studio;
    const id=profileEdit.value||profileDraftID;
    const data=Object.fromEntries(new FormData(profileForm));
    for(const [name,flag,limit] of [['logo','removeLogo',24000],['approvedPhoto','removePhoto',60000]]){
      const asset=data[name];delete data[name];
      if(data[flag])data[name]='';
      else if(asset?.size)data[name]=await compressedBrandImage(asset,limit);
      delete data[flag];
    }
    data.links=String(data.links??'').split(/\r?\n/).map(url=>url.trim()).filter(Boolean).map(url=>({url}));
    data.ownCatalog=data.ownCatalog==='on';
    data.publicPage=data.publicPage==='on';
    const saved=await api('aziende/'+company.id+'/profili/'+id,'PUT',{...data,version:company.updatedAt});
    if(studio!==company)return;
    profileDraftID=crypto.randomUUID();
    Object.assign(company,saved);paintProfiles(id);activateProfile(activeProfile);
    if(activeProfile===id)await displayBrand();
    get('campaign-profile-status').textContent='Profilo salvato.';
    if(vault)await snapshot().catch(()=>notice('Profilo salvato online. Aggiorna la copia offline.',true));
  });
  async function loadWorkspace(id,confirmed) {
    resetBackup();
    const version=++workspaceVersion;historyVersion++;requestVersion++;
    clearContactsView();clearNewsletterView(true);
    get('campaigns').replaceChildren();
    get('campaign-search-status').textContent='';
    if (!id) {workspaceVerifiedAt=0;studio=null;get('workspace-panels').hidden=true;return;}
    const company=confirmed??await api('aziende/'+id);
    if(version!==workspaceVersion)return;
    workspaceVerifiedAt=Date.now();
    studio=company;activeProfile=company.scoped?company.profiles[0]?.id??'':'';paintProfiles();sourceSettings.load();
    get('backup-menu').hidden=!business.managers.includes(studio.role);
    get('sector').textContent=studio.sector || 'Studio operativo';
    get('workspace-name').textContent=studio.name;
    activateProfile(activeProfile);campaigns=[];requests=[];requestGroups=[];pinnedRequestCampaign=null;
    paintRequestStates();
    clearRequestFilters();get('approval-filter').value='';campaignTerm='';campaignStatus='';
    get('campaign-search-form').reset();
    if(studio.scoped||business.limited(studio.role))await clearOfflineWorkspace(vault,id);
    else if(vault)await snapshot();
    if(version!==workspaceVersion)return;
    get('workspace-panels').hidden=false;get('members-menu').hidden=studio.role!=='owner';
    reset();offerRates();teamUI.paint();
    if(studio.role==='approver'){showPanel('approvals');await teamUI.approvals();return;}
    if(studio.role==='operator'){showPanel('inbox');await inbox();return;}
    renderToday();showPanel('today');await displayBrand();
  }
  async function setup() {
    const options=get('workspaces');options.replaceChildren();
    const companies=await api('aziende');accessibleCompanies=companies;
    const choice=el('option','Seleziona azienda',options);choice.value='';
    for(const company of companies) {el('option',company.name,options).value=company.id;}
    const id=studio?.id && companies.some(item=>item.id===studio.id)?studio.id:companies[0]?.id;
    if(id)options.value=id;
    visible(true);get('workspace-form').hidden=Boolean(id);
    await loadWorkspace(id);
    await openRequestLink();
  }
  async function openRequestLink() {
    const params=new URLSearchParams(location.search);
    if(params.get('pannello')!=='richieste')return;
    params.delete('pannello');
    window.history.replaceState(null,'',location.pathname+(params.size?'?'+params:''));
    if(!studio)return;
    if(document.querySelector('.tabs [aria-current]')?.dataset.panel==='inbox')return;
    showPanel('inbox');
    await inbox();
  }
  async function allCampaigns(workspace=studio.id,limit=500,profileId='') {
    const all=[];
    const scoped=studio?.id===workspace&&studio.scoped;
    let next,pages=0;
    do {
      const page=await pageOf(workspace,'campagne',next,10,scoped,profileId);
      all.push(...page.items);next=page.next;pages++;
    } while(next && pages*10<limit);
    return all;
  }
  async function importArchive() {
    const inputFile=get('import-file').files[0];
    if (!inputFile||inputFile.size>8_000_000) throw Error('Scegli un archivio JSON fino a 8 MB.');
    let data;
    try { data=JSON.parse(await inputFile.text()); } catch {throw Error('Il file non è un JSON valido.');}
    if (!data || typeof data!=='object' || Array.isArray(data)) throw Error('Archivio non valido.');
    const recovery=data.format==='studio55-recupero-offline-v1';
    if (recovery && data.workspaceId!==studio.id) throw Error('Apri l’azienda a cui appartiene la copia offline.');
    const source=data.catalog??data.catalog_items;
    const rows=data.campaigns;
    if (!Array.isArray(source)&&!Array.isArray(rows)&&!data.archive) throw Error('L’archivio deve contenere listino, campagne o voci editoriali.');
    if (Array.isArray(source)&&source.length) {
      const map=new Map(catalog.map(item=>[item.name+'|'+item.price,item]));
      for(const item of source) {
        const name=typeof item.name==='string'?item.name.trim().slice(0,160):'';
        const price=item.price??item.price_cents;
        if(name&&Number.isSafeInteger(price)&&price>=0&&!map.has(name+'|'+price))map.set(name+'|'+price,{name,price});
      }
      await updateCatalog([...map.values()]);
    }
    let count=0;
    const existing=new Set(rows?.length ? (await allCampaigns()).map(item=>item.id) : []);
    async function importID(kind,value) {
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(studio.id+':'+kind+String(value)));
      return 'import-'+Array.from(new Uint8Array(digest).slice(0,14),b=>b.toString(16).padStart(2,'0')).join('');
    }
    for (const row of (Array.isArray(rows)?rows:[]).slice(0,100)) {
      const title=String(row.title??row.input?.offer??'').trim().slice(0,120);
      if(!title)continue;
      const id=await importID('',row.id??title);
      if(existing.has(id))continue;
      const legacy=!row.input;
      const sourceInput=row.input??{offer:title,benefit:'',price:''};
      await api(path('/campagne/'+id),'PUT',{input:{...sourceInput,brand:studio.name},title,copy:row.copy??row.body,
        mode:row.mode,image:legacy?'':row.image,...(!legacy&&row.creative?{creative:row.creative}:{}),...(row.motion?{motion:row.motion}:{}),status:'draft',version:null,imported:legacy});
      existing.add(id);count++;
    }
    let entries=0;
    for (const kind of ['tasks','content_assets','prompts']) {
      const incoming=data.archive?.[kind];
      if (!Array.isArray(incoming)) continue;
      for (const row of incoming.slice(0,120)) {
        const title=String(row.title??row.name??'').trim().slice(0,200);
        const id=await importID(kind,row.id??title);
        if (!title || studio.archive?.[kind]?.some(item=>item.id===id||(!recovery&&item.id===row.id))) continue;
        const text=row.body??row.description??row.template??row.content;
        const update=await api(path('/archivio'),'PUT',{kind,id,title,text,version:studio.updatedAt});
        studio={...studio,archive:update.archive,updatedAt:update.updatedAt};
        entries++;
      }
    }
    notice('Archivio importato. '+count+' campagne aggiunte come bozze, '+entries+' voci editoriali aggiunte.');
  }

  function showRegistration(value){
    registering=value;get('registration-name').hidden=!registering;
    get('auth').querySelector('h2').textContent=registering?'Crea account Studio55':'Accedi a Studio55';
    get('auth-submit').textContent=registering?'Crea account':'Accedi';get('toggle-auth').textContent=registering?'Ho già un account':'Crea account';
    get('auth').elements.password.autocomplete=registering?'new-password':'current-password';
  }
  bind(get('toggle-auth'),'click',()=>showRegistration(!registering));
  const authData=new URLSearchParams(location.search);
  const invite=Object.fromEntries(['teamId','membershipId','userId','secret'].map(key=>[key,authData.get(key)]));
  const recovering=Boolean(invite.secret && invite.userId && !invite.teamId);
  if(invite.secret)historyClean();
  if(recovering) {
    get('auth').querySelector('h2').textContent='Imposta una nuova password';
    get('auth').elements.email.required=false;
    get('auth').elements.email.closest('label').hidden=true;
    get('auth').elements.password.autocomplete='new-password';
    get('auth-submit').textContent='Salva password';
    get('recover-password').hidden=true;
    get('toggle-auth').hidden=true;
  }
  function historyClean(){window.history.replaceState(null,'',location.pathname);}
  async function finishLogin() {
    account=await api('me');offline=false;
    if(invite.teamId&&invite.secret&&invite.userId===account.id){await api('accetta-invito','POST',invite);invite.secret=null;}
    await setup();
    try {
      if(await ai.finishOAuth())await openAISettings();
      else ai.load().catch(()=>{});
    } catch(error) {
      if(studio)await openAISettings().catch(()=>{});
      notice(error.message,true);
    }
  }
  bind(get('recover-password'),'click',async()=>{
    const email=get('auth').elements.email.value;
    const result=await api('auth/recupera','POST',{email});
    notice(result.message);
  });
  bind(get('auth'),'submit',async()=>{
    if(recovering) {
      await api('auth/nuova-password','POST',{userId:invite.userId,secret:invite.secret,password:get('auth').elements.password.value});
      location.assign(root);
      return;
    }
    await api('auth/'+(registering?'register':'login'),'POST',Object.fromEntries(new FormData(get('auth'))));
    get('auth').reset();await finishLogin();
  });
  bind(get('leave'),'click',async()=>{
    if(!offline)await api('auth/logout','POST',{});
    showRegistration(false);
    workspaceVersion++;historyVersion++;requestVersion++;accessibleCompanies=[];studio=null;vault=null;account=null;offline=false;
    workspaceVerifiedAt=0;clearTimeout(offlineTimer);ai.reset();reset();visible(false);clearSessions();clearDiagnosticsView();clearContactsView();clearNewsletterView(true);await displayBrand();
  });
  bind(get('new-workspace'),'click',()=>{get('workspace-form').hidden=false;get('workspace-form').elements.name.focus();});
  bind(get('cancel-workspace'),'click',()=>{get('workspace-form').hidden=true;});
  let newWorkspaceId=crypto.randomUUID();
  bind(get('workspace-form'),'submit',async()=>{
    const created=await api('aziende','POST',{id:newWorkspaceId,...Object.fromEntries(new FormData(get('workspace-form')))});
    get('workspace-form').reset();
    newWorkspaceId=crypto.randomUUID();studio={id:created.id};await setup();
  });
  bind(get('workspaces'),'change',()=>loadWorkspace(get('workspaces').value));
  bind(get('studio-menu'),'click',()=>get('studio-menu').setAttribute('aria-expanded',String(get('studio-menu').getAttribute('aria-expanded')!=='true')));
  get('offer-rate-search').addEventListener('input',offerRates);
  bind(get('unlink-rate'),'click',()=>{rateSource('');invalidateLaunch();});
  brief.elements.list.addEventListener('input',()=>{rateSource('');brief.elements.comparable.checked=false;});
  get('members-menu').addEventListener('toggle',()=>{
    if(get('members-menu').open)teamUI.members().catch(error=>notice(error.message,true));
  });
  brief.addEventListener('input',()=>{invalidateLaunch();updateArt();});
  for(const id of ['compare-campaign','booking','headline','copy','photo','format'])get(id).addEventListener('input',invalidateLaunch);
  bind(get('apply-rate'),'click',()=>{
    const value=get('offer-rate').value;
    if (value==='') throw Error('Seleziona una voce del listino.');
    const rate=catalog[Number(value)];
    if (!brief.elements.offer.value.trim()) brief.elements.offer.value=rate.name;
    if (quick && !brief.elements.price.value) brief.elements.price.value=asInput(rate.price);
    brief.elements.list.value=asInput(rate.price);rateSource(rate.name);
    brief.elements.comparable.checked=false;
  });
  const teamUI=businessBrowser({get,el,bind,button,notice,api,workspace:()=>studio,companies:()=>accessibleCompanies,
    openWorkspace:async id=>{get('workspaces').value=id;await loadWorkspace(id);},
    online:()=>!offlineSnapshot(),settings,business,file,
    openCampaign:async(item,publish)=>{await openSaved(item);if(publish&&studio?.opened?.id===item.id)showReview();},
    currentRecipe:()=>business.recipe({sector:settings().sector,goal:brief.elements.goal.value,channel:brief.elements.channel.value,
      mode:active?.id,format:get('format').value,booking:get('booking').checked}),
    applyRecipe(recipe){
      for(const key of ['goal','channel'])brief.elements[key].value=recipe[key];
      savedFormat.value=recipe.format;setPreviewFormat(recipe.format,false);get('booking').checked=recipe.booking;artEdited=true;
      studio.selectedMode=recipe.mode;recipeChecks=recipe.checks;invalidateLaunch();
      if(active&&brief.elements.offer.value.trim())generate();
    }
  });
  function campaignOffer(data,rates=catalog) {
    const setup=data.offerSetup;
    const fields={offer:data.offer,audience:data.audience.slice(0,120),channel:data.channel};
    if(!setup)return data.objective?{...fields,goal:data.objective}:fields;
    const rate=rates.find(item=>item.name===setup.catalogRef&&item.price===setup.list);
    if(!rate)
      throw Error('La voce di listino è cambiata. Selezionala di nuovo prima di usare questa offerta.');
    return {...fields,catalogRef:setup.catalogRef,list:asInput(setup.list),price:setup.price,
      comparable:setup.comparable,goal:setup.goal,period:ratePeriod(rate),conditions:rate.conditions??''};
  }
  async function resolveOffer(data) {
    const company=studio;
    const profileId=activeProfile;
    const rates=data.offerSetup&&!offlineSnapshot()?profiles.catalog(await api('aziende/'+company.id),profileId):catalog;
    if(studio?.id!==company.id||activeProfile!==profileId)throw Error('L’azienda aperta è cambiata.');
    const fields=campaignOffer(data,rates);
    const result=engine.build({...fields,brand:identity().name});
    if(data.offerSetup?.strategy==='savings'&&result.saving===null)
      throw Error('Per mostrare il risparmio, imposta un prezzo inferiore al listino e conferma che l’offerta è comparabile.');
    return result;
  }
  async function applyAssistantCampaign(plan,data,photo) {
    await resolveOffer(data);
    const fields=campaignOffer(data);
    if((active||studio.opened)&&!confirm('Aprire una nuova bozza? Salva prima eventuali modifiche alla campagna aperta.'))return;
    const setup=data.offerSetup;
    studio.opened=null;reset();
    for(const [key,value] of Object.entries(fields)){
      if(key==='comparable')brief.elements.comparable.checked=value;
      else if(key==='catalogRef')rateSource(value);
      else brief.elements[key].value=value;
    }
    for(const fact of data.facts??[]){
      if(fact.label===settings().fields[fact.slot])brief.elements['custom'+fact.slot].value=fact.value;
    }
    if(setup)studio.selectedMode=setup.strategy;
    get('booking').checked=brief.elements.goal.value==='book'||sector().id==='retail';
    showPanel('builder');generate();
    if(setup?.strategy!=='savings')get('headline').value=plan.title;
    const savingsLine=setup?.strategy==='savings'&&result.saving!==null
      ? 'Prezzo '+engine.euro(result.price)+' · Listino comparabile '+engine.euro(result.list)+' · Risparmio '+engine.euro(result.saving)
      : '';
    get('copy').value=[plan.copy,savingsLine].filter(Boolean).join('\n\n');
    if(photo)await photoFrom(photo);
    renderCanvas(get('art'),{...active,...edited()});
    get('preview-title').focus();
    notice('Campagna pronta da rivedere. Salva la bozza quando hai verificato testo e grafica.');
  }
  const assistant=marketingBrowser({get,el,bind,notice,api,workspace:identity,isOffline:offlineSnapshot,file,planner,imageProviders,
    ai:()=>ai.snapshot(),generateLocalAI,allowed:kind=>settings().services.includes(kind),offerEngine:engine,resolveOffer,sector,
    owner:()=>account?.id,applyCampaign:applyAssistantCampaign,
    async attachPhoto(photo,entry){
      if(entry){
        await applyAssistantCampaign({...entry.plan,copy:get('assistant-copy').value},entry.brief,photo);
        return;
      }
      showPanel('builder');
      await photoFrom(photo);
      if(active)renderCanvas(get('art'),{...active,...edited()});
      notice(active?'Foto inserita. Salva la bozza per conservarla.':'Foto pronta. Compila l’offerta per usarla nella grafica.');
    }
  });
  const ai=aiBrowser({get,api,bind,notice,account:()=>account,isOffline:offlineSnapshot,onChange(state){
    assistant.applyPreferences(state.preferences);
    const local=['ollama','lmstudio'].includes(state.preferences.textProvider)?state.preferences.textProvider:'ollama';
    get('local-ai').value=local;
    get('model').value=state.preferences[local];
    const kilo=state.preferences.textProvider==='kilo';
    const name=kilo?'Kilo':'OpenRouter';
    const connected=state.connections[kilo?'kilo':'openrouter'];
    get('enhance-online').textContent=connected&&connected!=='expired'?'Genera con '+name+' Free':'Collega '+name;
    get('builder-kilo-field').hidden=!kilo||!connected||connected==='expired';
    get('builder-kilo-consent').checked=false;
  }});
  ai.reset();
  async function openAISettings() {
    showPanel('prefs');
    get('ai-title').focus();renderSync();
    await ai.loadModels();
  }
  for(const node of document.querySelectorAll('[data-ai-settings]')) bind(node,'click',openAISettings);
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape' && get('studio-menu').getAttribute('aria-expanded')==='true'){
      get('studio-menu').setAttribute('aria-expanded','false');
      get('studio-menu').focus();
    }
  });
  for (const node of document.querySelectorAll('.tabs [data-panel]')) bind(node,'click',async()=>{
    const panel=node.dataset.panel;showPanel(panel);
    if(node.closest('#studio-more') && !node.getClientRects().length){
      const section=get(panel);
      section.tabIndex=-1;
      section.focus();
    }
    if(panel==='prefs'){sourceSettings.load();displayRequestNotice();displayRequestAlert();displaySecurity();displayDiagnostics();displayContacts();displayNewsletter();renderSync();await ai.loadModels();}
    if(panel==='portfolio')await teamUI.portfolio();else if(panel==='approvals')await teamUI.approvals();else if(panel==='today')renderToday();else if(panel==='assistant'){await ai.load().catch(()=>{});await assistant.load();}else if(panel==='history')await history();else if(panel==='calendar')await renderCalendar();else if(panel==='catalog')renderCatalog();else if(panel==='inbox')await inbox();else if(panel==='library')renderArchive();
  });
  for(const name of ['startsDate','endsDate'])brief.elements[name].addEventListener('change',()=>{scheduleEdited=true;});
  bind(get('edit-quick-brief'),'click',()=>{editBrief();brief.elements.offer.focus();});
  bind(brief,'submit',()=>{
    const fields=input();
    if(fields.startsDate&&fields.endsDate&&fields.startsDate>fields.endsDate)throw Error('La fine della pubblicazione precede l’inizio.');
    revisions=new Map();generate();
  });
  savedFormat.addEventListener('change',()=>setPreviewFormat(savedFormat.value));
  bind(get('preview-post'),'click',()=>setPreviewFormat(postFormat()));
  bind(get('preview-story'),'click',()=>setPreviewFormat('story'));
  bind(get('preview-public'),'click',()=>showReview('public'));
  bind(get('art-refresh'),'click',()=>{invalidateLaunch();updateArt();});
  for(const field of [artLayout,artX,artY,artFit,artHeadline,get('booking')])field.addEventListener('input',()=>{invalidateLaunch();updateArt();});
  get('headline').addEventListener('input',()=>active&&renderCanvas(get('art'),{...active,...edited()}));
  bind(get('photo'),'change',async()=>{
    const photo=get('photo').files[0];
    if(photo&&(photo.size>12_000_000||!['image/jpeg','image/png','image/webp'].includes(photo.type)))throw Error('Scegli JPG, PNG o WebP fino a 12 MB.');
    await photoFrom(photo);
  });
  bind(get('download'),'click',()=>download('studio55-'+active.id+'.jpg',canvasJPEG(postFormat())));
  const publicLink=channel=>{
    if(get('visit-campaign').hidden)return '';
    const url=new URL(get('visit-campaign').getAttribute('href'),
      location.hostname==='127.0.0.1'?'https://studio55-cloud.quadrellif90.workers.dev':location.origin);
    if(channel&&Object.hasOwn(channels,channel))url.searchParams.set('canale',channel);
    return url.href;
  };
  const whatsapp=()=>[edited().headline,edited().body,publicLink('whatsapp')].filter(Boolean).join('\n\n');
  const channelLink=()=>publicLink(get('share-channel').value);
  for(const variant of ['experience','savings'])bind(get('copy-variant-'+variant),'click',async()=>{
    const url=new URL(channelLink());url.searchParams.set('variante',variant);
    await navigator.clipboard.writeText(url.href);notice('Link della variante copiato.');
  });
  bind(get('copy-channel-link'),'click',async()=>{
    await navigator.clipboard.writeText(channelLink());notice('Link del canale copiato.');
  });
  bind(get('share-channel-link'),'click',async()=>{
    const url=channelLink();
    if(navigator.share){
      try{await navigator.share({title:studio.opened.title,url});}
      catch(error){if(error.name!=='AbortError')throw error;}
      return;
    }
    await navigator.clipboard.writeText(url);notice('Link del canale copiato.');
  });
  bind(get('download-story'),'click',()=>download('studio55-storia.jpg',canvasJPEG('story')));
  motionTemplate.addEventListener('change',()=>{
    if(motionBusy)return;
    refreshMotion();motionStatus.textContent='Anteprima pronta.';
  });
  motionDuration.addEventListener('input',()=>{
    if(motionBusy)return;
    refreshMotion();motionStatus.textContent='Anteprima pronta.';
  });
  motionDuration.addEventListener('change',()=>{
    if(motionBusy)return;
    motionDuration.value=String(motionSettings().duration);
    refreshMotion();motionStatus.textContent='Anteprima pronta.';
  });
  motionPlay.addEventListener('click',()=>{
    if(motionBusy)return;
    try{playMotionPreview();}catch(error){notice(error.message,true);}
  });
  bind(motionExport,'click',()=>recordMotion(false));
  bind(motionShare,'click',shareMotionVideo);
  bind(get('copy-whatsapp'),'click',async()=>{await navigator.clipboard.writeText(whatsapp());notice('Messaggio WhatsApp copiato.');});
  bind(get('copy-campaign-link'),'click',async()=>{await navigator.clipboard.writeText(publicLink());notice('Link pubblico copiato.');});
  bind(get('copy-text'),'click',async()=>{await navigator.clipboard.writeText(get('copy').value);notice('Testo copiato.');});
  bind(get('download-all'),'click',()=>{
    revisions.set(active.id,edited());
    const all=result.variants.map(item=>({...item,...revisions.get(item.id)}));
    const safe=value=>String(value??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[c]);
    const sections=all.map(item=>{
      const image=canvasJPEG(get('format').value,item);
      return `<section><h2>${safe(item.name)}</h2><h3>${safe(item.headline)}</h3><img src="${image}" alt="" width="420"><p>${safe(item.body).replaceAll('\n','<br>')}</p><a download="studio55-${item.id}.jpg" href="${image}">Scarica JPG</a></section>`;
    }).join('');
    const story=canvasJPEG('story');
    const kit=`<section><h2>Storia e WhatsApp</h2><a download="studio55-storia.jpg" href="${story}">Scarica storia JPG</a><p>${safe(whatsapp()).replaceAll('\n','<br>')}</p></section>`;
    file('kit-campagna-studio55.html',`<!doctype html><html lang="it"><meta charset="utf-8"><title>Kit Studio55</title><h1>${safe(identity().name)} · Kit campagna</h1>${sections}${kit}</html>`,'text/html');
  });
  bind(get('save'),'click',()=>save('draft'));
  bind(get('send-for-review'),'click',()=>showReview('submit'));
  bind(get('publish'),'click',()=>showReview());
  bind(get('review-confirm'),'click',async()=>{
    const draft=reviewed;
    if(!draft)return;
    const submission=draft.intent==='submit';
    if(submission){draft.payload.submitReview=true;draft.payload.reviewNote=get('review-note').value;}
    get('review-status').textContent=submission?'Invio in approvazione…':'Pubblicazione in corso…';
    try{
      await save(draft.payload.status,draft);review.close();
      if(submission&&studio?.id===draft.workspace){
        notice('Bozza inviata in approvazione.');
        showPanel('approvals');await teamUI.approvals().catch(error=>notice(error.message,true));
      }
    }catch(error){get('review-status').textContent=error.message||'Operazione non riuscita.';}
  });
  bind(get('campaign-search-form'),'submit',async()=>{
    campaignTerm=searchableTitle(get('campaign-search').value.trim());
    campaignStatus=get('campaign-filter').value;
    get('campaign-search-status').textContent='Ricerca in corso…';
    await history();
  });
  bind(get('clear-campaign-search'),'click',async()=>{
    get('campaign-search-form').reset();campaignTerm='';campaignStatus='';await history();
  });
  bind(get('reset-brief'),'click',()=>{studio.opened=null;reset();brief.elements.offer.focus();});
  bind(get('more-campaigns'),'click',()=>history(true));
  bind(get('more-requests'),'click',()=>inbox(true));
  bind(get('campaign-requests'),'click',()=>campaignRequests(studio.opened));
  get('catalog-filter').addEventListener('input',renderCatalog);
  bind(get('catalog-form'),'submit',async()=>{
    const values=Object.fromEntries(new FormData(get('catalog-form')));
    const price=engine.build({brand:studio.name,offer:values.name,price:values.price}).price;
    await updateCatalog([...catalog,{name:values.name.trim(),price}]);
    get('catalog-form').reset();
  });
  bind(get('configure-vault'),'click',async()=>{
    if(!account||!studio||offlineSnapshot())throw Error('Accedi online per preparare la copia.');
    const password=get('vault-passphrase').value;
    if(password.length<12)throw Error('Usa almeno 12 caratteri.');
    const currentAccount=account,currentStudio=studio;
    const copy=await storage.get(currentAccount.email,password,currentAccount.id);
    const me=await api('me');
    if(me.id!==currentAccount.id||studio!==currentStudio||account!==currentAccount)
      throw Error('L’account o l’azienda è cambiata. Riapri le impostazioni.');
    let company;
    try {company=await api('aziende/'+currentStudio.id);}
    catch(error){
      if([403,404].includes(error.status)&&studio===currentStudio&&account===currentAccount){
        await clearOfflineWorkspace(copy,currentStudio.id);
        resetOfflineView();
        return;
      }
      throw error;
    }
    if(studio!==currentStudio||account!==currentAccount)
      throw Error('L’account o l’azienda è cambiata. Riapri le impostazioni.');
    if(company.scoped||business.limited(company.role)){
      await clearOfflineWorkspace(copy,company.id);
      await loadWorkspace(company.id,company);
      throw Error('Per il ruolo attuale o per l’accesso per sede serve una connessione.');
    }
    vault=copy;
    get('vault-passphrase').value='';
    if(company.role!==currentStudio.role)await loadWorkspace(company.id,company);
    else{
      workspaceVerifiedAt=Date.now();
      await snapshot(null,company);
    }
    renderSync();notice('Copia offline cifrata pronta.');
  });
  bind(get('open-vault'),'click',async()=>{
    const copy=await storage.get(get('offline-email').value,get('offline-password').value);
    const native=copy.current().native;
    const stored=native?.workspace;
    if(!stored)throw Error('Nessuna azienda nella copia locale.');
    if(storage.nativeExpiry(native.verifiedAt)<=Date.now())throw Error(expiredCopy);
    vault=copy;workspaceVerifiedAt=native.verifiedAt;
    get('offline-password').value='';offline=true;studio=structuredClone(stored);activeProfile='';paintProfiles();catalog=studio.catalog??[];
    get('workspaces').replaceChildren(el('option',studio.name));visible(true);get('workspace-form').hidden=true;
    get('workspace-panels').hidden=false;get('catalog-form').hidden=true;get('members-menu').hidden=true;
    catalogImporter.reset();
    reset();offerRates();renderToday();showPanel('today');watchOfflineAccess();await displayBrand();
    if(navigator.onLine)await synchronize();
  });
  bind(get('sync'),'click',synchronize);
  window.addEventListener('offline',watchOfflineAccess);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)watchOfflineAccess();});
  window.addEventListener('online',()=>{if(vault)synchronize().catch(e=>notice(e?.message||'Sincronizzazione non riuscita. Riprova.',true));});
  function resetBackup() {
    pendingRestore=null;
    get('backup-preview').hidden=true;
    get('backup-create').reset();get('backup-open').reset();
    get('backup-status').textContent='';
  }
  function backupContext() {
    if(offlineSnapshot()||!account||studio?.id!==get('workspaces').value||!business.managers.includes(studio?.role))
      throw Error('Per il backup cifrato accedi online come titolare o amministratore.');
    const company=studio.id,user=account.id,version=workspaceVersion;
    return {
      company,
      check(){
        if(offlineSnapshot()||workspaceVersion!==version||studio?.id!==company||account?.id!==user)
          throw Error('Operazione interrotta. Riapri l’azienda e riprova.');
      },
      request(part,method,data){
        this.check();return api('aziende/'+company+part,method,data);
      }
    };
  }
  async function campaignCopies(items,load,limit=false) {
    const list=[];
    for(let i=0;i<items.length;i+=6) {
      const current=items.slice(i,i+6);
      const batch=await Promise.all(current.map(item=>load(item.id)));
      if(limit&&batch.some((item,index)=>item.updatedAt!==current[index].updatedAt))
        throw Error('Una campagna è cambiata durante l’esportazione. Riprova.');
      list.push(...batch);
    }
    return list;
  }
  bind(get('backup'),'click',async()=>{
    const company=studio.id;
    const list=offline?Object.values(vault?.current().native.records??{}):
      await campaignCopies(await allCampaigns(company),id=>api('aziende/'+company+'/campagne/'+id));
    if(studio?.id!==company)return;
    file('studio55-archivio.json',JSON.stringify({name:studio.name,catalog,campaigns:list,archive:studio.archive??{}},null,2),'application/json');
  });
  const backupStatus=text=>{get('backup-status').textContent=text;};
  bind(get('backup-create'),'submit',async()=>{
    const form=get('backup-create');
    const {passphrase,confirmation}=Object.fromEntries(new FormData(form));
    form.reset();
    if(passphrase!==confirmation)throw Error('Le passphrase non coincidono.');
    const context=backupContext();
    backupStatus('Raccolta e cifratura delle campagne…');
    try {
      const workspace=await context.request('');
      const items=await allCampaigns(context.company,501);
      if(items.length>500)throw Error('Il backup supporta fino a 500 campagne per azienda.');
      const list=await campaignCopies(items,id=>context.request('/campagne/'+id),true);
      if((await context.request('')).updatedAt!==workspace.updatedAt)
        throw Error('Il listino o l’archivio è cambiato durante l’esportazione. Riprova.');
      const archive=backup.build(workspace,list,business.config);
      const encrypted=await backup.encrypt(archive,passphrase);
      context.check();
      file('studio55-'+workspace.id+'-'+archive.createdAt.slice(0,10)+'.studio55',encrypted,'application/octet-stream');
      backupStatus('Backup scaricato. Conserva la passphrase separatamente.');
    } catch(error) {
      context.check();backupStatus(error.message);
    }
  });
  bind(get('backup-open'),'submit',async()=>{
    const form=get('backup-open');
    const {archive,passphrase}=Object.fromEntries(new FormData(form));
    form.reset();pendingRestore=null;get('backup-preview').hidden=true;
    const context=backupContext();
    backupStatus('Verifica del file…');
    try {
      const data=await backup.decrypt(archive,passphrase);
      const target=data.settings?await context.request(''):studio;
      const plan=backup.settingsPlan(target,data.settings??{},business.config);
      context.check();
      get('backup-content').checked=true;
      const labels={brand:'Identità visiva',business:'Regole e modelli',inspiration:'Fonti web e ispirazione',profiles:'Profili di campagna'};
      const notes=[];
      for(const [key,label] of Object.entries(labels)){
        const available=Object.hasOwn(plan.add,key);
        get('backup-'+key+'-option').hidden=!available;
        get('backup-'+key).checked=false;
        if(plan.conflicts.includes(key))notes.push(label+': la destinazione ha già una configurazione diversa.');
        if(plan.same.includes(key))notes.push(label+': la destinazione ha già la stessa configurazione.');
      }
      get('backup-settings-note').hidden=!notes.length;
      get('backup-settings-note').textContent=notes.join(' ');
      const entries=Object.values(data.archive).reduce((count,rows)=>count+rows.length,0);
      get('backup-summary').textContent=data.name+' · '+iso(data.createdAt)+'. Destinazione: '+studio.name+
        '. Voci di listino: '+data.catalog.length+'. Campagne: '+data.campaigns.length+'. Voci editoriali: '+entries+'.';
      pendingRestore={context,data};
      get('backup-preview').hidden=false;
      get('backup-restore').focus();
      backupStatus('Backup verificato. Controlla la destinazione prima di confermare.');
    } catch(error) {
      context.check();backupStatus(error.message);
    }
  });
  bind(get('backup-cancel'),'click',()=>{
    pendingRestore=null;get('backup-preview').hidden=true;
    backupStatus('Ripristino annullato.');
  });
  bind(get('backup-restore'),'click',async()=>{
    const restore=pendingRestore;
    if(!restore)return;
    const {context,data}=restore;
    const includeContent=get('backup-content').checked;
    const selected=Object.fromEntries(['brand','business','inspiration','profiles'].filter(key=>data.settings?.[key]&&get('backup-'+key).checked)
      .map(key=>[key,data.settings[key]]));
    const includeSettings=Object.keys(selected).length>0;
    if(!includeContent&&!includeSettings){
      backupStatus('Seleziona i contenuti o le impostazioni da ripristinare.');return;
    }
    const openButton=get('backup-open').querySelector('button');
    openButton.disabled=true;get('backup-cancel').disabled=true;
    let count=0,skipped=0,entries=0;
    try {
      let target=await context.request('');
      const merged=[...(target.catalog??[])];
      const rateKey=rate=>JSON.stringify([rate.name,rate.price]);
      const sourceRates=new Set(merged.map(rateKey));
      const initialRates=merged.length;
      for(const rate of includeContent?data.catalog:[]){
        const key=rateKey(rate);
        if(!sourceRates.has(key)){
          merged.push(rate);sourceRates.add(key);
        }
      }
      const added=merged.length-initialRates;
      if(merged.length>1000)throw Error('Il listino risultante supera 1.000 voci. Scegli un’altra azienda.');
      const additions=[];
      for(const [kind,rows] of Object.entries(includeContent?data.archive:{})){
        if(!Object.hasOwn({tasks:1,content_assets:1,prompts:1},kind))continue;
        const existing=target.archive?.[kind]??[];
        const ids=new Set(existing.map(row=>row.id));
        for(const row of rows){
          const id=await backup.restoredId(context.company,data.workspaceId,kind,row.id);
          if(!ids.has(id)&&!(context.company===data.workspaceId&&ids.has(row.id)))
            additions.push({id,kind,title:row.title,text:row.body,...(kind==='tasks'?{done:row.completed===true}:{})});
        }
        if(existing.length+additions.filter(row=>row.kind===kind).length>(kind==='prompts'?100:120))
          throw Error('L’archivio di destinazione non ha spazio sufficiente. Scegli un’altra azienda.');
      }
      if(includeContent&&data.campaigns.some(row=>row.profileId&&!profiles.find({profiles:selected.profiles??target.profiles},row.profileId)))
        throw Error('Per ripristinare tutte le bozze seleziona anche i profili di campagna corrispondenti.');
      if(includeSettings)target=await context.request('/impostazioni-backup','PUT',{settings:selected,version:target.updatedAt});
      if(added)target=await context.request('/listino','PUT',{catalog:merged,version:target.updatedAt});
      const existingCampaigns=new Set(includeContent&&data.campaigns.length?
        (await allCampaigns(context.company)).map(row=>row.id):[]);
      for(const row of includeContent?data.campaigns:[]){
        const id=await backup.restoredId(context.company,data.workspaceId,'campaign',row.id);
        if(existingCampaigns.has(id)||(context.company===data.workspaceId&&existingCampaigns.has(row.id))) {skipped++;continue;}
        const input={...row.input,offer:row.input?.offer||row.title,brand:target.name,startsDate:'',endsDate:''};
        const rates=row.profileId?new Set(profiles.catalog(target,row.profileId).map(rateKey)):sourceRates;
        if(!rates.has(JSON.stringify([input.catalogRef,Math.round(Number(String(input.list??'').replace(',','.'))*100)])))
          delete input.catalogRef;
        backupStatus('Ripristino in corso. Campagne elaborate: '+(count+skipped)+' di '+data.campaigns.length+'.');
        try {
          await context.request('/campagne/'+id,'PUT',{input,title:row.title,copy:row.copy,image:row.image,
            mode:row.mode,booking:row.booking===true,compare:row.compare===true,launch:row.launch,...(row.creative?{creative:row.creative}:{}),...(row.motion?{motion:row.motion}:{}),...(row.profileId?{profileId:row.profileId}:{}),status:'draft',version:null});
          count++;
        } catch(error) {
          if(error.status!==409||!(await context.request('/campagne/'+id).catch(problem=>{
            if(problem.status!==404)throw problem;
            return null;
          })))throw error;
          skipped++;
        }
      }
      for(const entry of additions.reverse()){
        target=await context.request('/archivio','PUT',{...entry,version:target.updatedAt});
        entries++;
      }
      context.check();
      Object.assign(studio,{catalog:target.catalog,archive:target.archive,updatedAt:target.updatedAt,
        brand:target.brand,business:target.business,inspiration:target.inspiration,profiles:target.profiles});
      if(includeSettings){
        teamUI.paint();paintRequestStates();
        if(selected.inspiration)sourceSettings.load(true);
        if(selected.profiles)paintProfiles();
        await displayBrand();context.check();
      }
      catalog=profiles.catalog(studio,activeProfile);offerRates();renderCatalog();
      pendingRestore=null;get('backup-preview').hidden=true;
      backupStatus('Ripristino completato. '+count+' nuove bozze, '+skipped+' campagne già presenti, '+added+' voci di listino e '+entries+' voci editoriali aggiunte.'+(includeSettings?' Impostazioni aziendali verificate.':''));
    } catch(error) {
      context.check();
      backupStatus(error.message+' Le voci già salvate sono conservate. Puoi riprovare con lo stesso file.');
    } finally {openButton.disabled=false;get('backup-cancel').disabled=false;}
  });
  bind(get('import'),'click',importArchive);
  bind(brandForm,'submit',async()=>{
    const company=studio.id;
    const values=Object.fromEntries(new FormData(brandForm));
    const {logo,approvedPhoto,removeLogo,removePhoto,...fields}=values;
    for(const [name,file,remove,max] of [['logo',logo,removeLogo,30000],['approvedPhoto',approvedPhoto,removePhoto,130000]]){
      if(remove)fields[name]='';
      else if(file?.size)fields[name]=await compressedBrandImage(file,max);
    }
    const saved=await api('aziende/'+company+'/identita','PUT',{...fields,version:studio.updatedAt});
    if(studio?.id!==company)return;
    Object.assign(studio,saved);await displayBrand();await snapshot();notice('Identità aziendale salvata.');
  });
  function aiPrompt(includeCompany=true) {
    const data=input();
    return 'Riscrivi il testo per il canale e lo stile indicati usando solo il brief. Evita prezzi, percentuali o affermazioni non indicate. Rispondi con il solo testo in italiano. Brief: '+JSON.stringify(
      {offerta:data.offer,azienda:includeCompany?identity()?.name:undefined,settore:campaignProfile().label,priorita:campaignProfile().focus,canale:channels[data.channel],dati:includeCompany?data.custom:undefined,vantaggio:data.benefit,
        pubblico:data.audience,periodo:data.period,condizioni:data.conditions,stile:active.name,tono:includeCompany?identity()?.brand?.tone:undefined,
        spuntiApprovati:includeCompany?identity()?.inspiration?.brief:undefined});
  }
  bind(get('copy-ai-brief'),'click',async()=>{
    await navigator.clipboard.writeText(aiPrompt());
    notice('Brief copiato.');
  });
  function applyAI(copy) {
    if(typeof copy!=='string'||!copy.trim())throw Error('Il modello non ha restituito un testo.');
    get('copy').value=copy.slice(0,3200).trim()+'\n\n'+active.short;invalidateLaunch();
    notice('Testo AI pronto per la revisione.');
  }
  bind(get('enhance-online'),'click',async()=>{
    if(offlineSnapshot())throw Error('Per il modello online serve una connessione.');
    await ai.load();
    const profile=ai.snapshot();
    const kilo=profile.preferences.textProvider==='kilo';
    if(!settings().services.includes(kilo?'kilo':'remote'))throw Error('Motore disabilitato per questa azienda.');
    const connected=profile.connections[kilo?'kilo':'openrouter'];
    if(!connected || connected==='expired')return openAISettings();
    const allowKilo=kilo&&get('builder-kilo-consent').checked;
    if(kilo&&!allowKilo) {
      get('builder-kilo-consent').focus();
      throw Error('Conferma l’invio del brief a Kilo Free.');
    }
    get('builder-kilo-consent').checked=false;
    const current=active;
    const rewritten=await api(path('/riscrivi'),'POST',{
      profileId:activeProfile||undefined,provider:kilo?'kilo':'remote',allowKilo,prompt:aiPrompt(!kilo),model:profile.preferences[kilo?'kiloModel':'onlineModel']});
    if(active===current) applyAI(rewritten.copy);
  });
  get('local-ai').addEventListener('change',()=>{get('model').value=ai.localModel(get('local-ai').value);});
  bind(get('enhance'),'click',async()=>{
    const current=active;
    if(!settings().services.includes(get('local-ai').value))throw Error('Motore disabilitato per questa azienda.');
    const copy=await generateLocalAI(get('local-ai').value,get('model').value.trim(),aiPrompt());
    if(active===current)applyAI(copy);
  });
  bind(get('test-ai'),'click',async()=>{
    const target=get('test-ai-status');
    target.textContent='Prova in corso…';
    const prompt='Rispondi con una sola parola: OK.';
    const preferences=Object.fromEntries(new FormData(get('ai-preferences')));
    const kind=preferences.textProvider;
    try {
      if(!settings().services.includes(kind))throw Error('Motore disabilitato per questa azienda.');
      if(kind==='template'){target.textContent='Bozza guidata disponibile anche offline.';return;}
      if(['ollama','lmstudio'].includes(kind)) {
        const response=await generateLocalAI(kind,preferences[kind],prompt);
        if(!response?.trim())throw Error('Il motore non ha restituito un testo.');
      }else{
        if(offlineSnapshot())throw Error('Serve una connessione.');
        const kilo=kind==='kilo';
        // The test sends an isolated synthetic prompt, never campaign or company data.
        await api(path('/riscrivi'),'POST',{profileId:activeProfile||undefined,provider:kind,allowKilo:kilo,
          model:preferences[kilo?'kiloModel':'onlineModel'],prompt});
      }
      target.textContent='Collegamento e modello verificati.';
    }catch(error){target.textContent=error.message||'Motore non disponibile.';}
  });
  const updateBanner=get('update-banner');
  const updateButton=get('update-button');
  let pendingUpdate=null, updateCheckPending=false, updateCheckRunning=false;
  async function clearOldCaches(currentKey){
    if(!currentKey||typeof caches==='undefined')return;
    try{
      const names=await caches.keys();
      await Promise.all(names.filter(name=>name.startsWith('studio55-native-')&&name!==currentKey).map(name=>caches.delete(name)));
    }catch{}
  }
  function showUpdate(revision,cache){
    if(typeof revision!=='string'||!revision)return;
    const cacheName=cache||('studio55-native-'+revision);
    if(revision===loadedRevision){
      pendingUpdate=null;
      if(updateBanner)updateBanner.hidden=true;
      clearOldCaches(cacheName);
      return;
    }
    pendingUpdate={revision,cacheName};
    if(updateBanner)updateBanner.hidden=false;
  }
  async function checkForUpdate(){
    if(updateCheckRunning||pendingUpdate)return;
    if(!navigator.onLine){updateCheckPending=true;return;}
    updateCheckRunning=true;
    try{
      if('serviceWorker' in navigator){
        const registration=await (navigator.serviceWorker.getRegistration(root)??navigator.serviceWorker.register(root+'sw.js'));
        await registration.update();
        updateCheckPending=false;
      }else{
        const response=await fetch('/health',{cache:'no-store'});
        if(!response.ok)throw Error('unavailable');
        const data=await response.json();
        updateCheckPending=false;
        if(typeof data?.revision==='string'&&data.revision)showUpdate(data.revision,'studio55-native-'+data.revision);
      }
    }catch{updateCheckPending=true;}
    finally{updateCheckRunning=false;}
  }
  if(updateBanner&&updateButton){
    if('serviceWorker' in navigator){
      navigator.serviceWorker.addEventListener('message',event=>{
        if(event.data?.type==='studio55-update-ready')showUpdate(event.data.revision,event.data.cache);
      });
    }
    updateButton.addEventListener('click',async()=>{
      if(pendingUpdate?.cacheName)await clearOldCaches(pendingUpdate.cacheName);
      location.reload();
    });
    window.addEventListener('online',()=>{if(!pendingUpdate)checkForUpdate();});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!pendingUpdate)checkForUpdate();});
    checkForUpdate();
    setInterval(()=>{if(!pendingUpdate)checkForUpdate();},300000);
  }
  try {
    if(sessionStorage.getItem('studio55-recheck-offline')){
      sessionStorage.removeItem('studio55-recheck-offline');
      notice(expiredCopy,true);
    }
  }catch{}
  if(navigator.onLine&&!recovering)finishLogin().catch(error=>{if(error?.status!==401)notice(error?.message||'Accesso non riuscito.',true);});
}
