// Serialized as an independent browser script by the Worker.
export function browser(studio,studioPricing,studioFrame,offline,integrations,socialText,brand,drawCreative,encodeCreative,creativePath) {
  const root = document.querySelector('#app');
  const message = document.querySelector('#message');
  const authOnly = ['contacts', 'consent_events'];
  const sections = {
    campaigns: ['Campagne', ['title','body','channel','editorial_date','starts_at','ends_at']],
    catalog_items: ['Catalogo e listini', ['name','description','price_cents','currency']],
    content_assets: ['Contenuti', ['title','body','channel']],
    ad_plans: ['Advertising', ['title','body','channel']],
    prompts: ['Prompt', ['title','body']],
    contacts: ['CRM', ['name','email','phone']],
    consent_events: ['Consensi', ['contact_id','channel','decision','evidence']],
    roadmap_tasks: ['Roadmap', ['title','description','due_at','completed']]
  };
  const labels = {
    provider:'Modello', brief:'Brief', name:'Nome', title:'Titolo', slug:'Indirizzo pubblico', sector:'Settore', description:'Descrizione',
    price_cents:'Prezzo in centesimi', currency:'Valuta', body:'Testo', channel:'Canale', email:'Email',
    password:'Password', offline_key:'Passphrase offline', activation_link:'Link ricevuto per email', phone:'Telefono', contact_id:'Contatto', decision:'Consenso', evidence:'Evidenza',
    completed:'Completato', editorial_date:'Data editoriale', due_at:'Scadenza', starts_at:'Inizio', ends_at:'Fine', user_id:'ID utente',
    role:'Ruolo', draft:'Bozza', approved:'Approvata', published:'Pubblicata', archived:'Archiviata',
    granted:'Concesso', withdrawn:'Revocato', owner:'Titolare', admin:'Amministratore', editor:'Editor',
    viewer:'Lettore', true:'Sì', false:'No'
  };
  const dates = ['due_at', 'starts_at', 'ends_at'];
  let config, token, activeWorkspace, activeSection = 'campaigns';
  let selectedCampaign;
  let profile, refreshToken, vault, syncing, renewing;
  let personalAIKey = '';
  let disconnected = !navigator.onLine;
  const networkUnavailable = () => disconnected || !navigator.onLine;
  const blockingError = text => Object.assign(Error(text),{network:false});

  const directStudio = location.pathname === '/studio';
  let studioTool = 'Oggi';
  let renderId = 0;
  let fieldId = 0;

  function element(tag, text, parent) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  }

  async function run(action) {
    message.textContent = '';
    try {
      await action();
    } catch (error) {
      message.textContent = error.message || 'Operazione non riuscita.';
    }
  }

  function button(text, action, parent) {
    const node = element('button', text, parent);
    node.type = 'button';
    node.addEventListener('click', () => run(async () => {
      node.disabled = true;
      try { await action(); } finally { node.disabled = false; }
    }));
    return node;
  }

  async function api(path, method = 'GET', data, retry = true) {
    const isTable = path.startsWith('/rest/v1/') && !path.includes('/rpc/');
    const headers = {apikey:config.key, 'Content-Type':'application/json'};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (isTable && method !== 'GET') headers.Prefer = 'return=representation';
    let response;
    try {
      response = await fetch(config.url + path, {method, headers, cache:'no-store', body:data === undefined ? undefined : JSON.stringify(data)});
      disconnected = false;
    } catch (error) {
      disconnected = true;
      throw Object.assign(Error('Connessione assente.'),{network:true,cause:error});
    }
    if (!response.ok) {
      if (response.status === 401 && token && refreshToken && retry) {
        await renewSession();
        return api(path,method,data,false);
      }
      if (response.status === 401 && token && !vault) showLogin();
      const errors = {
        400:'Controlla i valori inseriti.',401:'Credenziali o sessione non valide.',
        403:'Permessi insufficienti per questa operazione.',409:'Il dato esiste già o è collegato a un altro elemento.'
      };
      throw Error(errors[response.status] || 'Servizio temporaneamente non disponibile.');
    }
    const result = response.status === 204 ? null : await response.json();
    if (isTable && method !== 'GET' && (!Array.isArray(result) || !result.length)) {
      throw Error('Nessuna modifica effettuata. Verifica permessi e disponibilità del dato.');
    }
    return result;
  }

  function acceptSession(session) {
    token = session.access_token;
    refreshToken = session.refresh_token ?? null;
    profile = session.user ?? profile;
  }

  async function renewSession() {
    if (!refreshToken) throw blockingError('Accedi online per riprendere la sincronizzazione.');
    if (renewing) return renewing;
    renewing = (async () => {
      const session = await api('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:refreshToken},false);
      if (!session?.access_token || (vault && session.user?.id !== vault.current().actor)) {
        throw blockingError('Accedi online con l’account della copia locale.');
      }
      acceptSession(session);
      if (vault) await vault.change(state=>{state.refresh=refreshToken;});
    })().finally(()=>{renewing=undefined;});
    return renewing;
  }

  async function refreshCopy(workspace) {
    const currentVault = vault;
    const target = filter('workspace_id',workspace.id);
    const [role,...collections] = await Promise.all([
      api('/rest/v1/rpc/workspace_access','POST',{target:workspace.id}),
      ...offline.tables.map(async entity => {
        const rows = [];
        for (let offset=0;offset<10000;offset+=500) {
          const page = await api('/rest/v1/'+entity+'?'+target+'&order=id.asc&limit=500&offset='+offset);
          rows.push(...page);
          if (page.length<500) return rows;
        }
        throw Error('La copia locale supera il limite di 10.000 righe in una sezione.');
      })
    ]);
    if (!role) throw blockingError('L’azienda non è più disponibile al tuo account.');
    await currentVault.change(state => {
      if (state.queue.some(edit=>edit.target===workspace.id)) return;
      state.roles[workspace.id]=role;
      state.workspaces = state.workspaces.filter(row=>row.id!==workspace.id).concat(workspace);
      state.snapshots[workspace.id] = Object.fromEntries(offline.tables.map((entity,index)=>[entity,collections[index]]));
    });
  }

  async function synchronize() {
    if (!vault || networkUnavailable()) return;
    if (syncing) return syncing;
    const currentVault = vault;
    syncing = (async () => {
      if (!token) await renewSession();
      if (profile?.id !== currentVault.current().actor) throw blockingError('Accedi con l’account della copia locale.');
      const touched = new Set();
      while (vault===currentVault && currentVault.current().queue.length) {
        const edit = currentVault.current().queue[0];
        const outcome = await api('/rest/v1/rpc/apply_studio_edit','POST',edit);
        if (outcome !== 'applied') {
          throw blockingError(outcome==='conflict'
            ? 'Conflitto con una modifica online. Le modifiche locali sono conservate in Lavoro offline.'
            : 'Il tuo ruolo non consente più di sincronizzare queste modifiche.');
        }
        touched.add(edit.target);
        await currentVault.change(state=>{state.queue=state.queue.filter(row=>row.operation!==edit.operation);});
      }
      if (vault!==currentVault) return;
      for (const target of touched) {
        const workspace = currentVault.current().workspaces.find(row=>row.id===target);
        if (workspace) await refreshCopy(workspace);
      }
    })().finally(()=>{syncing=undefined;});
    return syncing;
  }

  async function rest(path, method = 'GET', data) {
    const [entity,query] = path.split('?');
    const workspace = method==='POST' ? data?.workspace_id : new URLSearchParams(query).get('workspace_id')?.slice(3);
    const available = vault?.current();
    if (available?.snapshots[workspace] && offline.tables.includes(entity) &&
        (method==='POST' || method==='PATCH') && data && !('status' in data)) {
      let staged;
      await vault.change(state=>{staged=offline.stage(state,path,method,data);});
      if (!networkUnavailable()) {
        try { await synchronize(); } catch (error) { message.textContent=error.message; }
      }
      return staged;
    }

    function readLocal() {
      if (!vault) throw Error('Accedi online o sblocca una copia offline.');
      const local = vault.current();
      if (entity==='rpc/workspace_access') return local.roles[data.target] ?? null;
      if (method==='GET') return offline.localRows(local,path);
      throw Error('Questa operazione richiede una connessione.');
    }
    if (networkUnavailable()) return readLocal();
    if (available?.queue.some(edit=>edit.target===workspace) && offline.tables.includes(entity)) {
      return readLocal();
    }
    try {
      return await api('/rest/v1/' + path, method, data);
    } catch (error) {
      if (error.network && (method==='GET' || entity==='rpc/workspace_access')) return readLocal();
      throw error;
    }
  }

  function offlineControls(parent, workspace) {
    const details = element('details',undefined,parent);
    element('summary','Lavoro offline',details);
    const state = vault?.current();
    const available = state?.snapshots[workspace.id];
    const pending = state?.queue.length ?? 0;
    const status = element('p',available
      ? 'Copia cifrata su questo dispositivo · ' + pending + ' modifiche in attesa'
      : 'Scarica campagne, roadmap, listino, contenuti e prompt per questo dispositivo.',details);
    if (available) status.dataset.offlinePending = 'true';
    if (!vault) {
      if (networkUnavailable()) return;
      const enable = form(details,['offline_key'],{},async values => {
        profile ??= await api('/auth/v1/user');
        if (!profile?.email || !profile?.id) throw Error('Accedi con un account verificato.');
        vault = await offline.get(profile.email,values.offline_key,profile.id);
        await vault.change(copy=>{copy.refresh=refreshToken;});
        await synchronize();
        await refreshCopy(workspace);
        await dashboard();
      },'Abilita offline');
      enable.elements.offline_key.minLength = 12;
    } else {
      button(available ? 'Sincronizza e aggiorna copia' : 'Scarica questa azienda',async () => {
        if (!navigator.onLine) throw Error('Attendi il ritorno della connessione.');
        disconnected=false;
        await synchronize();
        await refreshCopy(workspace);
        await dashboard();
      },details);
      if (pending) {
        button('Esporta modifiche in attesa',() => {
          const blob = new Blob([JSON.stringify(vault.current().queue,null,2)],{type:'application/json'});
          const href = URL.createObjectURL(blob);
          const link = element('a');
          link.href=href;
          link.download='studio-modifiche-in-attesa.json';
          link.click();
          setTimeout(()=>URL.revokeObjectURL(href),1000);
        },details);
        if (!networkUnavailable()) button('Ricarica la copia online',async () => {
          if (!confirm('Rimuovere le modifiche locali in attesa per questa azienda e ricaricare la versione online?')) return;
          const previous = vault.current().queue;
          await vault.change(copy=>{copy.queue=previous.filter(edit=>edit.target!==workspace.id);});
          await refreshCopy(workspace);
          await dashboard();
        },details);
      }
      button('Rimuovi copia dal dispositivo',async () => {
        if (!confirm('Rimuovere la copia offline di tutte le aziende di questo account da questo dispositivo? '+pending+' modifiche locali in attesa andranno perse.')) return;
        await vault.forget();
        vault=undefined;
        if (networkUnavailable()) showLogin();
        else await dashboard();
      },details);
    }
  }

  function showOfflineLogin() {
    root.replaceChildren();
    element('h2','Sblocca lo Studio offline',root);
    const unlock = form(root,['email','offline_key'],{},async values => {
      if (!indexedDB) throw Error('Questo browser non dispone di spazio offline.');
      vault = await offline.get(values.email,values.offline_key);
      refreshToken = vault.current().refresh;
      token = undefined;
      profile = undefined;
      disconnected = true;
      await workspaces(directStudio);
      if (navigator.onLine) reconnect();
    },'Sblocca');
    unlock.elements.email.required = true;
    button('Torna all’accesso',showLogin,root);
  }

  function reconnect() {
    if (!vault) return;
    disconnected=false;
    void run(async () => {
      await synchronize();
      const badge = document.querySelector('.studio-online');
      if (badge) badge.textContent = 'Studio online';
      const status = document.querySelector('[data-offline-pending]');
      if (status && vault) status.textContent = 'Copia cifrata su questo dispositivo · ' + vault.current().queue.length + ' modifiche in attesa';
    });
  }

  window.addEventListener('online',reconnect);
  window.addEventListener('offline',()=>{
    disconnected=true;
    const badge = document.querySelector('.studio-online');
    if (badge) badge.textContent='Studio offline';
  });

  function field(form, key, value, options) {
    const group = element('div', undefined, form);
    group.className = 'field';
    const label = element('label', labels[key] ?? key, group);
    let input;
    if (options) {
      input = element('select', undefined, group);
      for (const [option, text] of options) element('option', text, input).value = option;
    } else if (['body','description','evidence','brief'].includes(key)) {
      input = element('textarea', undefined, group);
    } else {
      input = element('input', undefined, group);
      if (key === 'offline_key') { input.type='password';input.autocomplete='off'; }
      if (['password','email'].includes(key)) {
        input.type = key;
        input.autocomplete = key === 'password' ? 'current-password' : 'email';
      }
      if (key === 'price_cents') {
        input.type = 'number';
        input.min = '0';
        input.max = String(Number.MAX_SAFE_INTEGER);
        input.step = '1';
      }
      if (dates.includes(key)) input.type = 'datetime-local';
      if (key === 'editorial_date') input.type = 'date';
    }
    input.name = key;
    input.id = 'field-' + ++fieldId;
    label.htmlFor = input.id;
    input.value = String(value ?? '');
    input.required = ['name','title','password','slug','user_id','evidence','contact_id','currency','brief','activation_link','offline_key'].includes(key);
    if (key === 'activation_link') {
      input.type = 'url';
      input.autocomplete = 'off';
      input.spellcheck = false;
    }
    if (key === 'brief') input.maxLength = 2000;
    if (key === 'slug') input.pattern = '[a-z0-9][a-z0-9\\-]{2,62}';
    return input;
  }

  function displayDate(value) {
    if (!value) return '';
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  function form(parent, fields, values, submit, text, options = {}) {
    const node = element('form', undefined, parent);
    for (const key of fields) field(node, key, dates.includes(key) ? displayDate(values[key]) : values[key], options[key]);
    const save = element('button', text, node);
    save.type = 'submit';
    node.addEventListener('submit', event => {
      event.preventDefault();
      run(async () => {
        save.disabled = true;
        try {
          const values = Object.fromEntries(new FormData(node));
          if (fields.includes('phone')) {
            values.phone = values.phone.trim() || null;
            values.email = values.email.trim() || null;
          }
          if ('price_cents' in values) values.price_cents = values.price_cents === '' ? null : Number(values.price_cents);
          if ('completed' in values) values.completed = values.completed === 'true';
          if ('editorial_date' in values) values.editorial_date ||= null;
          for (const key of dates) if (key in values) values[key] = values[key] ? new Date(values[key]).toISOString() : null;
          await submit(values);
        } finally { save.disabled = false; }
      });
    });
    return node;
  }

  function showLogin() {
    renderId++;
    document.body.classList.toggle('studio-page',directStudio);
    root.classList.toggle('studio-login',directStudio);
    token = undefined;
    refreshToken = undefined;
    profile = undefined;
    personalAIKey = '';
    activeWorkspace = undefined;
    vault = undefined;
    root.replaceChildren();
    element(directStudio ? 'h1' : 'h2',directStudio ? brand.name : 'Accesso amministrazione',root);
    if (directStudio) element('p',brand.subtitle,root);
    const login = form(root, ['email','password'], {}, async credentials => {
      acceptSession(await api('/auth/v1/token?grant_type=password','POST',credentials));
      await rest('rpc/claim_spiaggia55_workspace','POST',{});
      await workspaces(directStudio);
    }, 'Accedi');
    login.elements.email.required = true;
    button('Attiva da email',showEmailActivation,root);
    if ('indexedDB' in window) button('Apri offline',showOfflineLogin,root);
  }

  async function workspaces(autoOpen = false) {
    const id = ++renderId;
    const rows = await rest('workspaces?select=id,name,slug,sector&order=name.asc,id.asc');
    if (id !== renderId) return;
    if (autoOpen && rows.length === 1) return enterWorkspace(rows[0]);
    document.body.classList.remove('studio-page');
    root.classList.remove('studio-login');
    root.replaceChildren();
    element('h2','Le tue aziende',root);
    button('Esci', async () => {
      try { if (!networkUnavailable() && token) await api('/auth/v1/logout','POST'); } finally { showLogin(); }
    }, root);
    for (const workspace of rows) {
      const row = element('article',undefined,root);
      element('h3',workspace.name,row);
      if (workspace.sector) element('p',workspace.sector,row);
      button('Apri', () => enterWorkspace(workspace), row);
      element('a','Pagina pubblica',row).href = '/p/' + encodeURIComponent(workspace.slug);
    }
    if (networkUnavailable()) return;
    element('h3','Nuova azienda',root);
    form(root, ['name','slug','sector'], {}, async values => {
      await rest('workspaces','POST',values);
      await workspaces();
    }, 'Crea azienda');
  }

  const choices = values => values.map(value => [value, labels[value] ?? value]);
  const filter = (column, value) => column + '=eq.' + encodeURIComponent(value);

  function enterWorkspace(workspace) {
    activeWorkspace = workspace;
    selectedCampaign = undefined;
    activeSection = 'studio';
    studioTool = 'Oggi';
    return dashboard();
  }

  function requestAI(workspace,method,data,key) {
    const headers = {Authorization:'Bearer ' + token,'Content-Type':'application/json'};
    if (key) headers['x-studio-openai-key']=key;
    return fetch('/api/ai?workspace_id='+encodeURIComponent(workspace.id),{
      method,headers,cache:'no-store',body:data===undefined ? undefined : JSON.stringify(data)
    });
  }

  async function requestSocial(workspace,network,method='GET',data,campaign) {
    const query = new URLSearchParams({workspace_id:workspace.id});
    if (campaign) query.set('campaign_id',campaign);
    const provider = network==='linkedin' ? 'linkedin' : 'meta';
    if (provider==='meta') query.set('network',network);
    const response = await fetch('/api/social/'+provider+'?'+query,{method,headers:{
      Authorization:'Bearer '+token,'Content-Type':'application/json'
    },cache:'no-store',body:data===undefined ? undefined : JSON.stringify(data)});
    const result = await response.json();
    if (!response.ok) throw Error(result.error||'Il collegamento social non è disponibile.');
    return result;
  }

  async function dashboard() {
    const id = ++renderId;
    const workspace = activeWorkspace;
    const section = networkUnavailable() && !offline.tables.includes(activeSection) ? 'studio' : activeSection;
    const role = await rest('rpc/workspace_access','POST',{target:workspace.id});
    if (id !== renderId) return;
    if (!role) return workspaces();
    const manage = role === 'owner' || role === 'admin';
    const write = manage || role === 'editor';
    const offlineNow = networkUnavailable();
    const tabs = ['studio',...Object.keys(sections).filter(key => offlineNow ? offline.tables.includes(key) : manage || !authOnly.includes(key))];
    if (!offlineNow && manage) tabs.push('integrations');
    if (!offlineNow && role === 'owner') tabs.push('settings');
    const {frame,panel} = studioFrame(workspace,section,studioTool,tabs,openSection,{element,button,write,offlineNow,brand,workspaces:()=>workspaces()});
    async function openSection(key,recordId,tool) {
      const previous = activeSection;
      const previousCampaign = selectedCampaign;
      const previousTool = studioTool;
      activeSection = key;
      selectedCampaign = recordId;
      studioTool = tool || 'Oggi';
      frame.inert = true;
      try {
        await dashboard();
      } catch (error) {
        activeSection = previous;
        selectedCampaign = previousCampaign;
        studioTool = previousTool;
        throw error;
      } finally {
        frame.inert = false;
      }
    }
    offlineControls(panel,workspace);
    if (tabs.includes(section)) {
      if (section === 'studio') await studio(panel,workspace,{element,button,rest,run,openSection,write,offlineNow,accountId:profile?.id ?? vault?.current().actor,
        campaignId:selectedCampaign,drawCreative,encodeCreative,status:text=>{message.textContent=text;},
        requestAI:(method,data,key)=>requestAI(workspace,method,data,key),
        personalKey:()=>personalAIKey,setPersonalKey:key=>{personalAIKey=key;}
      },studioPricing,studioTool);
      else if (section === 'integrations') await integrations(panel,workspace,{element,button,rest,
        requestAI:method=>requestAI(workspace,method),requestSocial:(network,method,data)=>requestSocial(workspace,network,method,data),refresh:dashboard,status:text=>{message.textContent=text;}});
      else if (section === 'settings') await settings(panel,workspace);
      else await records(panel,workspace,section,manage,write,openSection);
    }
    if (id === renderId) {
      document.body.classList.add('studio-page');
      root.classList.remove('studio-login');
      root.replaceChildren(frame);
    }
  }

  async function settings(view, workspace) {
    element('h3','Impostazioni azienda',view);
    form(view, ['name','slug','sector'], workspace, async values => {
      [activeWorkspace] = await rest('workspaces?' + filter('id',workspace.id),'PATCH',values);
      await dashboard();
    }, 'Salva azienda');
    element('h3','Membri',view);
    const members = await rest('workspace_members?' + filter('workspace_id',workspace.id) + '&order=created_at.asc');
    const options = {role:choices(['admin','editor','viewer'])};
    for (const member of members) {
      const row = element('article',undefined,view);
      element('p', member.user_id, row);
      const path = 'workspace_members?' + filter('workspace_id',workspace.id) + '&' + filter('user_id',member.user_id);
      form(row,['role'],member,async values => {
        await rest(path,'PATCH',values);
        await dashboard();
      },'Aggiorna ruolo',options);
      button('Rimuovi membro',async () => {
        if (!confirm('Revocare l’accesso a questa azienda?')) return;
        await rest(path,'DELETE');
        await dashboard();
      }, row);
    }
    element('p','Usa l’ID di un account esistente in Supabase Auth.',view);
    form(view,['user_id','role'],{role:'viewer'},async values => {
      await rest('workspace_members','POST',{...values,workspace_id:workspace.id});
      await dashboard();
    },'Aggiungi membro',options);
  }

  async function records(view, workspace, section, manage, write, openSection) {
    const [title, fields] = sections[section];
    element('h3',title,view);
    const tenant = filter('workspace_id',workspace.id);
    const consent = section === 'consent_events';
    const campaigns = section === 'campaigns';
    const catalog = section === 'catalog_items';
    const order = campaigns ? 'editorial_date.asc.nullslast,created_at.desc' : consent ? 'recorded_at.desc' : 'created_at.desc';
    const focused = campaigns && selectedCampaign;
    if (focused) button('Mostra tutte le campagne',() => openSection('campaigns'),view);
    const rows = await rest(section + '?' + tenant + '&order=' + order + ',id.asc' + (focused ? '&' + filter('id',focused) : ''));
    const contacts = consent ? await rest('contacts?select=id,name&' + tenant + '&order=name.asc,id.asc') : [];
    const contactNames = new Map(contacts.map(contact => [contact.id,contact.name]));
    const profiles = campaigns && manage && !networkUnavailable() && rows.some(row=>row.status==='published')
      ? (await rest('workspace_integrations?'+tenant))[0] : undefined;
    const options = {
      completed:choices(['false','true']), decision:choices(['granted','withdrawn']),
      contact_id:[['','Seleziona contatto'],...contactNames]
    };
    if (consent) options.channel = choices(['email','whatsapp','sms']);
    let catalogSearch;
    const catalogCards = [];
    if (catalog) {
      addExports(view, rows);
      const label = element('label','Cerca nel listino',view);
      catalogSearch = element('input',undefined,label);
      catalogSearch.type = 'search';
      catalogSearch.placeholder = 'Es. C2 bassa 7 giorni';
    }
    if (!rows.length) element('p','Nessun elemento in questa sezione.',view);
    for (const row of rows) {
      const card = element('article',undefined,view);
      element('h4',row.title || row.name || contactNames.get(row.contact_id) || row.id,card);
      if (campaigns) element('p',labels[row.status],card);
      if (focused && !networkUnavailable() && row.status==='published') {
        const [creative]=await rest('campaign_creatives?select=campaign_id&'+filter('campaign_id',row.id));
        if (creative) {
          const image=element('img',undefined,card);
          image.alt=row.title;
          image.className='creative-preview';
          image.src=creativePath(row.id);
          const download=element('a','Scarica immagine',card);
          download.href=image.src;
          download.download='grafica-campagna.jpg';
        }
      }
      const resource = section === 'content_assets';
      let textContainer = card;
      if (resource && row.body.length > 1000) {
        textContainer = element('details',undefined,card);
        element('summary','Leggi il documento',textContainer);
      }
      element('pre',fields.map(key => {
        const value = key === 'contact_id' ? contactNames.get(row[key]) : row[key];
        return labels[key] + ' · ' + (labels[value] ?? value ?? '—');
      }).join('\n'),textContainer);
      if (catalog) catalogCards.push([card,(row.name + ' ' + row.description).toLowerCase()]);
      if (campaigns && row.legacy_data?.notes) {
        const notes = element('details',undefined,card);
        element('summary','Note originali e verifiche',notes);
        const warnings = Array.isArray(row.legacy_data.reviewNotes) ? row.legacy_data.reviewNotes : [];
        element('pre',[row.legacy_data.notes,...warnings].join('\n'),notes);
      }
      if (resource) {
        for (const line of row.body.split('\n')) {
          const url = URL.canParse(line.trim()) ? new URL(line.trim()) : null;
          if (!url || url.protocol !== 'https:' || url.username || url.password) continue;
          const link = element('a',url.pathname.split('/').at(-1) || 'Apri lo Studio originale',element('p',undefined,card));
          link.href = url.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
      }
      const path = section + '?' + tenant + '&' + filter('id',row.id);
      if (write && !consent && (!campaigns || row.status === 'draft')) button('Modifica', () => {
        form(card,fields,row,async values => {
          await rest(path,'PATCH',values);
          await dashboard();
        },'Salva',options).querySelector('input,textarea,select').focus();
      },card);
      if (!networkUnavailable() && manage && !consent) button('Elimina',async () => {
        if (!confirm('Eliminare questo elemento?')) return;
        await rest(path,'DELETE');
        await dashboard();
      },card);
      if (campaigns && write && row.status==='draft') button('Prepara grafica',()=>openSection('studio',row.id,'Grafiche'),card);
      if (!networkUnavailable() && manage && campaigns) {
        campaignActions(card,row,path,workspace);
        if (row.status === 'published') socialLinks(card,row,workspace,profiles);
      }
    }
    if (catalogSearch) catalogSearch.addEventListener('input',() => {
      const terms = catalogSearch.value.toLowerCase().trim().split(/\s+/);
      for (const [card,text] of catalogCards) card.hidden = !terms.every(term=>text.includes(term));
    });
    if (!focused && write && (!consent || contacts.length)) {
      element('h3','Nuovo elemento',view);
      form(view,fields,{currency:'EUR',completed:false,channel:consent ? 'email' : '',decision:'granted'},async values => {
        await rest(section,'POST',{...values,workspace_id:workspace.id});
        await dashboard();
      },'Salva',options);
    } else if (consent && !contacts.length) {
      element('p','Aggiungi un contatto nel CRM per registrare il suo consenso.',view);
    }
    if (!networkUnavailable() && campaigns && write) button('Assistente per le bozze',()=>openSection('studio',undefined,'Proposte AI'),view);
  }

  function campaignActions(card, row, path, workspace) {
    const actions = {
      draft:[['approved','Approva']], approved:[['published','Pubblica'],['draft','Torna in bozza']],
      published:[['archived','Archivia']], archived:[['draft','Riapri bozza']]
    };
    let preview;
    for (const [status,text] of actions[row.status] ?? []) button(text,async () => {
      if (status!=='published') {
        await rest(path + '&' + filter('status',row.status),'PATCH',{status});
        await dashboard();
        return;
      }
      const [creative]=await rest('campaign_creatives?select=jpeg&'+filter('campaign_id',row.id));
      let jpeg=creative?.jpeg;
      if (!jpeg) {
        const canvas=element('canvas');
        const headline=row.legacy_data?.headline;
        const title=typeof headline==='string' && !headline.includes('{{') ? headline : row.title;
        drawCreative(canvas,{brand:workspace.name,title:title.slice(0,110),width:1080,height:1350});
        jpeg=encodeCreative(canvas);
      }
      preview?.remove();
      preview=element('section',undefined,card);
      const heading=element('h5','Anteprima inserzione',preview);
      heading.tabIndex=-1;
      const image=element('img',undefined,preview);
      image.className='creative-preview';
      image.alt=row.title;
      image.src='data:image/jpeg;base64,'+jpeg;
      element('p',row.body,preview);
      const download=element('a','Scarica immagine JPG',preview);
      download.href=image.src;
      download.download='grafica-campagna.jpg';
      if (navigator.clipboard) button('Copia testo',()=>navigator.clipboard.writeText(row.body),preview);

      button('Conferma pubblicazione',async () => {
        await rest('rpc/save_campaign_creative','POST',{target:row.id,image:jpeg,publish:true});
        await dashboard();
      },preview);
      button('Annulla',()=>preview.remove(),preview);
      heading.focus();
    },card);
  }

  function socialLinks(card, row, workspace, profiles) {
    const now = Date.now();
    if ((row.starts_at && Date.parse(row.starts_at) > now) || (row.ends_at && Date.parse(row.ends_at) <= now)) return;
    const url = new URL('/p/' + encodeURIComponent(workspace.slug) + '#campagna-' + row.id, config.primaryOrigin || location.origin);
    const links = [
      ['Apri pagina pubblica',url.href],
      ['Condividi su WhatsApp','https://api.whatsapp.com/send?' + new URLSearchParams({text:row.title + ' ' + url.href})],
      ['Condividi su Facebook','https://www.facebook.com/sharer/sharer.php?' + new URLSearchParams({u:url.href})],
      ['Prepara post su Bluesky','https://bsky.app/intent/compose?' + new URLSearchParams({text:row.title.slice(0,180) + ' ' + url.href})],
      ['Condividi su LinkedIn','https://www.linkedin.com/sharing/share-offsite/?' + new URLSearchParams({url:url.href})]
    ];
    const nav = element('nav',undefined,card);
    nav.setAttribute('aria-label','Condivisione campagna');
    const publish = [
      ['linkedin','Pubblica dal profilo LinkedIn','LinkedIn'],
      ['facebook','Pubblica sulla pagina Facebook','Facebook'],
      ['instagram','Pubblica sul profilo Instagram','Instagram']
    ];
    for (const [network,label,name] of publish) button(label,async () => {
      const current = await requestSocial(workspace,network,'GET',undefined,row.id);
      if (!current.configured) throw Error('La pubblicazione diretta richiede la configurazione '+name+' nelle Integrazioni.');
      const labels = {
        sent:'Campagna pubblicata su '+name+'.',
        rejected:name+' ha rifiutato il post.',
        pending:'Invio in corso o da verificare su '+name+'.',
        unknown:'Esito da verificare su '+name+'.'
      };
      if (current.receipt) {
        message.textContent = labels[current.receipt.state];
        return;
      }
      if (!current.connected) throw Error('Collega '+name+' nelle Integrazioni.');
      const instagram=network==='instagram';
      if (instagram && !current.profile.instagram) throw Error('Collega un account Instagram professionale alla pagina Facebook autorizzata.');
      let image;
      if (instagram && !current.creative) {
        image=prompt('Inserisci l’indirizzo HTTPS di un’immagine JPEG pubblica.');
        if (image===null) return;
        image=image.trim();
        if (!image) throw Error('Scegli un’immagine pubblica per Instagram.');
      }
      const expectedText = socialText(row,url.href,instagram ? 2200 : 3000);
      const expectedProfile = instagram ? '@'+current.profile.instagram : current.profile.name;
      const preview = current.creative ? '\n\nInclude la grafica salvata nella campagna.' : image ? '\n\nImmagine '+image : '';
      if (!confirm('Pubblicare un post pubblico da '+expectedProfile+'?\n\n'+expectedText+preview)) return;
      const result = await requestSocial(workspace,network,'POST',{
        action:'publish',confirm:true,expectedText,expectedProfile,image,expectedCreative:current.creative
      },row.id);
      message.textContent = labels[result.state];
    },nav);
    for (const [platform,label] of [['instagram','Instagram'],['facebook','Facebook'],['linkedin','LinkedIn'],['bluesky','Bluesky'],['whatsapp','WhatsApp Business']]) {
      const href = profiles?.[platform+'_url'];
      if (!href) continue;
      const link = element('a','Profilo '+label,nav);
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }

    if (navigator.share) button('Condividi dal dispositivo',async () => {
      try { await navigator.share({title:row.title,url:url.href}); }
      catch (error) { if (error.name!=='AbortError') throw error; }
    },nav);
    for (const [label, href] of links) {
      const link = element('a',label,nav);
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (href !== url.href) link.addEventListener('click', event => {
        if (!confirm('Aprire il canale social per rivedere la condivisione?')) event.preventDefault();
      });
    }
  }

  function addExports(view, rows) {
    const columns = ['name','description','price_cents','currency'];
    const priceList = rows.map(row => Object.fromEntries(columns.map(key => [key,row[key]])));
    const csvCell = value => {
      let text = String(value ?? '');
      if (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"','""') + '"';
    };
    function download(data,type,ext) {
      const url = URL.createObjectURL(new Blob([data],{type}));
      const link = element('a');
      link.href = url;
      link.download = 'listino.' + ext;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    button('Esporta CSV',() => {
      const lines = priceList.map(row => columns.map(key => csvCell(row[key])).join(','));
      download('\uFEFF' + [columns.join(','),...lines].join('\r\n'),'text/csv;charset=utf-8','csv');
    },view);
    button('Esporta JSON',() => download(JSON.stringify(priceList,null,2),'application/json','json'),view);
    button('Stampa listino / PDF',() => window.print(),view);
  }

  const emailLinkTypes = ['invite','magiclink','signup','recovery'];
  const isEmailHash = hash => typeof hash === 'string' && /^[a-f0-9]{56}$/i.test(hash);

  async function redeemEmailToken(hash,type) {
    let session;
    try {
      session = await api('/auth/v1/verify','POST',{token_hash:hash,type});
      if (!session?.access_token) throw Error('Missing access token');
    } catch {
      throw Error('Il link è scaduto o è già stato usato.');
    }
    root.replaceChildren();
    try {
      await activateAccount(session.access_token);
    } catch {
      showLogin();
      throw Error('Il link di attivazione non è più valido.');
    }
  }

  function showEmailActivation() {
    showLogin();
    root.replaceChildren();
    element('h2','Usa il link ricevuto per email',root);
    element('p','Copia il collegamento dal messaggio Supabase e incollalo qui.',root);
    form(root,['activation_link'],{},async values => {
      let link;
      try { link = new URL(values.activation_link); } catch { throw Error('Incolla il link completo ricevuto per email.'); }
      const type = link.searchParams.get('type');
      const hash = link.searchParams.get('token') || link.searchParams.get('token_hash');
      if (link.origin !== new URL(config.url).origin || link.pathname !== '/auth/v1/verify' ||
          link.username || link.password || !emailLinkTypes.includes(type) || !isEmailHash(hash)) {
        throw Error('Usa il link originale di Supabase per questa piattaforma.');
      }
      await redeemEmailToken(hash,type);
    },'Verifica link');
    button('Torna all’accesso',showLogin,root);
  }

  async function activateAccount(accessToken) {
    token = accessToken;
    const user = await api('/auth/v1/user');
    profile = user;
    if (!user?.email || !user.email_confirmed_at) {
      showLogin();
      throw Error('Verifica l’indirizzo email prima di attivare l’account.');
    }
    element('h2','Attiva il tuo account',root);
    element('p','Conferma l’indirizzo associato all’invito: ' + user.email,root);
    const activation = form(root,['email','password'],{},async credentials => {
      if (credentials.email.trim().toLowerCase() !== user.email.toLowerCase()) {
        throw Error('L’indirizzo deve corrispondere a quello dell’invito.');
      }
      await api('/auth/v1/user','PUT',{password:credentials.password});
      await rest('rpc/claim_spiaggia55_workspace','POST',{});
      await workspaces();
    },'Imposta password');
    activation.elements.email.required = true;
    activation.elements.password.autocomplete = 'new-password';
    activation.elements.password.minLength = 12;
    button('Torna all’accesso',showLogin,root);
  }

  const callback = new URLSearchParams(location.hash.slice(1));
  const linkType = callback.get('type');
  const accessToken = callback.get('access_token');
  const emailHash = callback.get('token_hash');
  const authCallback = emailLinkTypes.includes(linkType) || callback.has('error_code');
  if (authCallback || accessToken || emailHash) history.replaceState(null,'',location.pathname + location.search);
  run(async () => {
    const response = await fetch('/config',{cache:'no-store'});
    if (!response.ok) throw Error('Configurazione non disponibile.');
    config = await response.json();
    if (!navigator.onLine) { showOfflineLogin(); return; }
    if (emailLinkTypes.includes(linkType) && isEmailHash(emailHash) && !callback.has('error_code')) {
      root.replaceChildren();
      element('h2','Imposta la password',root);
      button('Continua',() => redeemEmailToken(emailHash,linkType),root);
      button('Torna all’accesso',showLogin,root);
      return;
    }
    if (authCallback && accessToken && !callback.has('error_code')) {
      root.replaceChildren();
      try {
        await activateAccount(accessToken);
      } catch {
        showLogin();
        throw Error('Il link di attivazione non è più valido.');
      }
      return;
    }
    showLogin();
    if (authCallback) throw Error('Il link di attivazione non è più valido.');
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
