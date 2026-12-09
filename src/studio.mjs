// Serialized with the dashboard so it can use the current authenticated workspace.
export async function studio(view, workspace, ui, pricing, tool = 'Oggi') {
  const {element:el, button, rest, run, openSection} = ui;
  const filter = 'workspace_id=eq.' + encodeURIComponent(workspace.id);
  const [campaigns,tasks,catalog] = await Promise.all([
    rest('campaigns?' + filter + '&order=editorial_date.asc.nullslast,id.asc'),
    rest('roadmap_tasks?' + filter + '&order=due_at.asc.nullslast,id.asc'),
    rest('catalog_items?' + filter + '&order=id.asc')
  ]);
  const beach = workspace.slug === 'spiaggia-55-bellaria';
  const rates = pricing.fromCatalog(catalog);
  const channels = {instagram:'Instagram',facebook:'Facebook',whatsapp:'WhatsApp',email:'Email',google:'Google'};
  const date = value => value ? new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeZone:'Europe/Rome'})
    .format(new Date(value.length === 10 ? value + 'T12:00:00Z' : value)) : 'Data da definire';

  let fieldCount = 0;
  function field(parent,label,tag,value,options) {
    const group = el('div',undefined,parent);
    const caption = el('label',label,group);
    const input = el(tag,undefined,group);
    input.id = 'studio-field-' + ++fieldCount;
    caption.htmlFor = input.id;
    if (options) for (const [id,text] of options) el('option',text,input).value = id;
    if (value !== undefined) input.value = value;
    return input;
  }

  function download(name,contents,type) {
    const url = URL.createObjectURL(new Blob([contents],{type}));
    const anchor = el('a');
    anchor.download = name;
    anchor.href = url;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }

  const section = el('section',undefined,view);
  section.className = 'studio';
  el('h3','Studio operativo',section);
  const panel = el('div',undefined,section);
  const screens = {Oggi:overview,Calendario:calendar,Preventivo:quotes,Grafiche:graphics,Coach:coach,Archivio:archive,'Proposte AI':proposals};
  (Object.hasOwn(screens,tool) ? screens[tool] : overview)();

  function overview() {
    const intro = el('div',undefined,panel);
    intro.className = 'studio-intro';
    el('h4',beach ? 'La prossima prenotazione comincia da una buona idea.' : 'Le prossime azioni per ' + workspace.name,intro);
    if (beach) {
      const number = el('span','55',intro);
      number.className = 'studio-hero-number';
      number.setAttribute('aria-hidden','true');
    }
    const remaining = tasks.filter(task=>!task.completed);
    el('p',campaigns.filter(c=>c.status==='draft').length + ' bozze · ' + remaining.length + ' attività aperte',intro);
    const metrics = el('div',undefined,panel);
    metrics.className = 'studio-metrics';
    for (const [label,value] of [
      ['Attività completate',`${tasks.length - remaining.length} / ${tasks.length}`],
      ['Campagne approvate',campaigns.filter(row=>row.status==='approved').length],
      ['Campagne pianificate',campaigns.filter(row=>row.editorial_date).length],
      ['Voci di listino',catalog.length]
    ]) {
      const card = el('div',undefined,metrics);
      el('span',label,card);
      el('strong',String(value),card);
    }
    const columns = el('div',undefined,panel);
    columns.className = 'studio-grid';
    const roadmap = el('article',undefined,columns);
    el('h4','Prossimi passi',roadmap);
    const entries = el('ul',undefined,roadmap);
    if (!remaining.length) el('li','Roadmap completata.',entries);
    for (const task of remaining.slice(0,4)) {
      el('li',date(task.due_at) + ' · ' + task.title,entries);
    }
    button('Apri la roadmap',() => openSection('roadmap_tasks'),roadmap);
    const coach = el('article',undefined,columns);
    el('h4','Coach operativo',coach);
    const next = campaigns.find(campaign=>campaign.status==='draft');
    if (next) el('p','Rivedi «' + next.title + '» e verifica prezzo, disponibilità e recapiti prima della pubblicazione.',coach);
    if (remaining[0]) el('p','Prima attività da chiudere: ' + remaining[0].title + '.',coach);
    if (!next && !remaining.length) el('p','Quando aggiungi una bozza o un’attività, la trovi tra le prossime azioni.',coach);
    button('Apri le campagne',() => openSection('campaigns'),coach);
    if (ui.write) button('Prepara una proposta',() => openSection('studio',undefined,'Proposte AI'),coach);
  }

  function coach() {
    el('h4','Prossima azione',panel);
    const task = tasks.find(row=>!row.completed);
    const campaign = campaigns.find(row=>row.status==='draft');
    const card = el('article',undefined,panel);
    if (task) {
      el('h5',task.title,card);
      el('p',task.description || date(task.due_at),card);
      button('Apri la roadmap',() => openSection('roadmap_tasks'),card);
    }
    if (campaign) {
      el('p','Rivedi «' + campaign.title + '» e controlla i dettagli dell’offerta.',card);
      button('Apri campagna',() => openSection('campaigns',campaign.id),card);
    }
    if (!task && !campaign) el('p','Parti da una nuova attività o prepara una proposta per la tua azienda.',card);
    if (ui.write) button('Prepara una proposta',() => openSection('studio',undefined,'Proposte AI'),card);
  }

  function proposals() {
    if (!ui.write) return;
    el('h4','Prepara una campagna',panel);
    const brief = el('section',undefined,panel);
    brief.className = 'studio-grid';
    const channel = field(brief,'Canale','select','instagram',Object.entries(channels));
    const audience = field(brief,'Pubblico','input');
    const objective = field(brief,'Obiettivo','input');
    const name = field(brief,'Titolo della bozza','input');
    const facts = field(panel,'Offerta e dettagli verificati','textarea');
    el('p','Inserisci solo informazioni che vuoi usare nella campagna.',panel);
    for (const input of [audience,objective,name]) input.maxLength = 100;
    facts.maxLength = 600;
    const actions = el('div',undefined,panel);
    const prompt = field(panel,'Brief pronto per ChatGPT','textarea');
    prompt.readOnly = true;
    const copyStatus = el('p',undefined,panel);
    copyStatus.setAttribute('role','status');

    function buildPrompt() {
      if (!objective.value.trim() || !audience.value.trim()) throw Error('Indica pubblico e obiettivo della campagna.');
      const business = workspace.name.slice(0,200);
      const sector = (workspace.sector || 'Da definire').slice(0,100);
      return [
        'Agisci come responsabile marketing. Progetta una campagna concreta e pronta da rivedere, con condizioni esplicite e un piano breve.',
        'Azienda: ' + business, 'Settore: ' + sector, 'Canale: ' + channels[channel.value],
        'Pubblico: ' + audience.value.trim(), 'Obiettivo: ' + objective.value.trim(),
        'Dati verificati: ' + (facts.value.trim() || 'Nessun prezzo, data, sconto o disponibilità forniti.'),
        'Fornisci: titolo, testo per il canale, invito all’azione, idea grafica, momento suggerito e una metrica. Separa le verifiche ancora da fare. Non inventare prezzi, disponibilità o risultati.'
      ].join('\n');
    }

    button('Prepara brief',() => {
      prompt.value = buildPrompt();
      prompt.focus();
    },actions);
    button('Copia brief',async () => {
      prompt.value = buildPrompt();
      if (navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(prompt.value);
          copyStatus.textContent = 'Brief copiato.';
          return;
        } catch { /* The selectable field also works without clipboard permission. */ }
      }
      prompt.select();
      copyStatus.textContent = 'Copia il testo selezionato.';
    },actions);
    const chat = el('a','Apri ChatGPT',actions);
    chat.href = 'https://chatgpt.com/';
    chat.target = '_blank';
    chat.rel = 'noopener noreferrer';
    el('p','Usa il tuo account ChatGPT, incolla il brief e riporta il risultato qui.',panel);
    const draft = field(panel,'Testo della bozza','textarea');
    draft.maxLength = 8000;
    draft.rows = 10;
    const endpoint = 'http://localhost:11434';
    const preference = ui.accountId ? 'studio-model:' + ui.accountId : null;
    let remembered,deviceModel;
    if (preference) {
      try {
        remembered = localStorage.getItem(preference);
        deviceModel = localStorage.getItem(preference+':ollama');
      } catch { /* Model choice still works for this session. */ }
    }
    const model = field(panel,'Modello AI','select','',[
      ['','Automatica · online'],['ollama','Ollama · sul tuo computer']
    ]);
    const localModel = field(panel,'Modello installato in Ollama','input',deviceModel ?? '');
    localModel.placeholder = 'Es. llama3.2';
    localModel.maxLength = 100;
    const personalKey = field(panel,'Chiave API OpenAI personale','input',ui.personalKey?.() ?? '');
    personalKey.type='password';
    personalKey.autocomplete='off';
    personalKey.spellcheck=false;
    const forgetKey = button('Dimentica chiave',()=>{
      personalKey.value='';
      ui.setPersonalKey('');
      copyStatus.textContent='Chiave personale rimossa dalla sessione.';
    },panel);

    const refine = field(panel,'Come vuoi rivedere la bozza?','input','');
    refine.maxLength = 800;
    const turns = [];
    const conversation = el('details',undefined,panel);
    conversation.hidden = true;
    el('summary','Conversazione con il modello',conversation);
    const historyPanel = el('div',undefined,conversation);
    button('Nuova conversazione',() => {
      turns.length=0;
      historyPanel.replaceChildren();
      conversation.hidden=true;
    },conversation);
    const studioContext = () => {
      if (!refine.value.trim()) return buildPrompt();
      return 'Mantieni il brief seguente e applica questa revisione: ' + refine.value.trim() + '\n\n' + buildPrompt().slice(0,1000);
    };

    if (ui.offlineNow || remembered==='ollama') model.value='ollama';
    if (!ui.offlineNow) {
      void ui.requestAI('GET').then(async response => {
        if (!response.ok) return;
        const {providers,preferred,ollama_model} = await response.json();
        for (const item of providers) el('option',item.label,model).value = item.id;
        const chosen = remembered ?? preferred;
        if ([...model.options].some(option=>option.value===chosen) && !model.value) model.value=chosen;
        if (!localModel.value && ollama_model) localModel.value=ollama_model;
        modelFields();
      }).catch(()=>{});
    }
    function modelFields() {
      localModel.parentElement.hidden = model.value !== 'ollama';
      personalKey.parentElement.hidden = model.value !== 'openai-personal';
      forgetKey.hidden = model.value !== 'openai-personal';
    }
    model.addEventListener('change',() => {
      if (preference) { try { localStorage.setItem(preference,model.value); } catch { /* Session-only. */ } }
      modelFields();
    });
    modelFields();
    localModel.addEventListener('change',()=>{
      if (preference) { try { localStorage.setItem(preference+':ollama',localModel.value); } catch { /* Session-only. */ } }
    });
    button('Genera nello Studio',async () => {
      const input = studioContext();
      let generated;
      if (model.value==='ollama') {
        const name = localModel.value.trim();
        if (!name || !/^[\w./:-]+$/.test(name)) throw Error('Indica il nome del modello già installato in Ollama.');
        let response;
        try {
          response = await fetch(endpoint+'/api/chat',{
            method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
            body:JSON.stringify({model:name,stream:false,messages:[...turns,{role:'user',content:input}]}),
            signal:AbortSignal.timeout(60000)
          });
        } catch {
          throw Error('Avvia Ollama su questo computer e autorizza l’indirizzo dello Studio nelle sue origini CORS.');
        }
        if (!response.ok) throw Error('Ollama ha rifiutato la richiesta. Controlla il modello installato.');
        generated = (await response.json()).message?.content;
      } else {
        const available = await ui.requestAI('GET');
        if (!available.ok) throw Error('Il generatore online non è disponibile.');
        const {providers} = await available.json();
        const paid = ['openai','openai-personal'];
        const provider = model.value || providers.find(item=>item.id!=='manual'&&!paid.includes(item.id))?.id;
        if (!provider || !providers.some(item=>item.id===provider)) {
          throw Error('Scegli un modello abilitato oppure usa il brief in ChatGPT.');
        }
        const key = provider==='openai-personal' ? personalKey.value.trim() : undefined;
        if (provider==='openai-personal' && !/^sk-[A-Za-z0-9_-]{20,250}$/.test(key ?? '')) {
          throw Error('Inserisci una chiave API OpenAI valida.');
        }
        const charges = paid.includes(provider);
        if (charges && !confirm('Questa generazione può essere fatturata da OpenAI. Continuare?')) return;
        if (key) ui.setPersonalKey(key);
        const response = await ui.requestAI('POST',{workspace_id:workspace.id,provider,prompt:input,history:turns,confirm_charges:charges},key);
        const result = await response.json();
        if (result.error==='OpenAI key rejected') throw Error('OpenAI ha rifiutato la chiave personale.');
        if (!response.ok || (result.provider==='manual' && provider!=='manual')) {
          throw Error('Quota raggiunta o generatore indisponibile. Puoi usare il brief in ChatGPT.');
        }
        generated = result.draft;
      }
      if (typeof generated!=='string'||!generated.trim()) throw Error('Il modello non ha restituito una bozza.');
      draft.value = generated.slice(0,8000);
      turns.push({role:'user',content:input.slice(0,1400)},{role:'assistant',content:generated.slice(0,1400)});
      if (turns.length>6) turns.splice(0,turns.length-6);
      historyPanel.replaceChildren();
      for (const turn of turns) {
        el('h5',turn.role==='user'?'Tu':'Assistente',historyPanel);
        el('pre',turn.content,historyPanel);
      }
      conversation.hidden=false;

      refine.value='';
      draft.focus();
    },panel);
    button('Salva come bozza',async () => {
      if (!name.value.trim() || !draft.value.trim()) throw Error('Indica un titolo e completa il testo della bozza.');
      const [created] = await rest('campaigns','POST',{
        workspace_id:workspace.id,title:name.value.trim(),channel:channel.value,body:draft.value.trim()
      });
      await openSection('campaigns',created.id);
    },panel);
  }

  function calendar() {
    el('h4','Calendario editoriale',panel);
    const channel = field(panel,'Canale','select','',[['','Tutti i canali'],...Object.entries(channels)]);
    const month = field(panel,'Mese','input');
    month.type = 'month';
    const listing = el('div',undefined,panel);
    function show() {
      listing.replaceChildren();
      const matches = campaigns.filter(row=>(!channel.value || row.channel===channel.value) &&
        (!month.value || row.editorial_date?.startsWith(month.value)));
      if (!matches.length) el('p','Nessuna campagna per questa selezione.',listing);
      for (const row of matches) {
        const card = el('article',undefined,listing);
        el('h5',row.title,card);
        el('p',date(row.editorial_date) + ' · ' + (channels[row.channel] || row.channel),card);
        const details = el('details',undefined,card);
        el('summary','Anteprima del testo',details);
        el('pre',row.body,details);
        if (navigator.clipboard) button('Copia testo',async () => {
          await navigator.clipboard.writeText(row.body);
          buttonStatus.textContent = 'Testo copiato.';
        },details);
        const buttonStatus = el('p',undefined,details);
        buttonStatus.setAttribute('role','status');
        button('Scarica testo',() => download('campagna.txt',row.body,'text/plain;charset=utf-8'),details);
        button('Apri campagna',() => openSection('campaigns',row.id),card);
      }
    }
    channel.addEventListener('change',show);
    month.addEventListener('input',show);
    show();
  }

  function quotes() {
    el('h4','Calcola un preventivo',panel);
    el('p','Listino 2027 · tariffe massime. Verifica prezzi praticati, disponibilità e servizi prima dell’invio.',panel);
    const options = el('div',undefined,panel);
    options.className = 'studio-grid';
    const start = field(options,'Primo giorno del soggiorno','input');
    start.type = 'date';
    start.min = '2027-01-01';
    start.max = '2027-12-31';
    const nights = field(options,'Giorni consecutivi','input','7');
    nights.type = 'number';
    nights.min = '1';
    nights.max = '120';
    const code = field(options,'Postazione','select','C2',[
      ['A1','1ª fila · 1 lettino'],['A2','1ª fila · 2 lettini'],['B1','2ª fila · 1 lettino'],
      ['B2','2ª fila · 2 lettini'],['C1','Dalla 3ª fila · 1 lettino'],['C2','Dalla 3ª fila · 2 lettini']
    ]);
    const result = el('article',undefined,panel);
    result.hidden = true;
    result.setAttribute('aria-live','polite');
    let preview = '';
    button('Calcola',() => {
      result.hidden = false;
      result.replaceChildren();
      preview = '';
      if (!start.value) {
        el('p','Inserisci il primo giorno del soggiorno.',result);
        start.focus();
        return;
      }
      try {
        const quote = pricing.quote(rates,{startDate:start.value,days:nights.value,code:code.value});
        el('h5','Totale · ' + pricing.euro(quote.total),result);
        el('p',pricing.euro(quote.daily) + ' al giorno in media · ' + quote.seasonLabel,result);
        preview = [workspace.name,date(start.value),quote.conditions].join('\n\n');
        el('p',quote.conditions,result);
        button('Scarica preventivo',() => download('preventivo.txt',preview,'text/plain;charset=utf-8'),result);
      } catch (error) {
        el('p',error.message,result);
      }
    },options);
  }

  function graphics() {
    el('h4','Prepara una grafica',panel);
    if (!campaigns.length) {
      el('p','Aggiungi una campagna per creare una grafica.',panel);
      return;
    }
    const controls = el('div',undefined,panel);
    controls.className = 'studio-grid';
    const selected = field(controls,'Campagna','select',campaigns[0].id,campaigns.map(c=>[c.id,c.title]));
    const title = field(controls,'Titolo della grafica','input');
    title.maxLength = 110;
    const sizes = {feed:[1080,1350],story:[1080,1920],square:[1080,1080],wide:[1200,628]};
    const format = field(controls,'Formato','select','feed',[
      ['feed','Post verticale'],['story','Story'],['square','Post quadrato'],['wide','Orizzontale']
    ]);
    const theme = field(controls,'Colori','select','blue',[['blue','Cobalto'],['sun','Sole'],['sea','Mare']]);
    const photo = field(controls,'Foto facoltativa','input');
    photo.type = 'file';
    photo.accept = 'image/jpeg,image/png,image/webp';
    const canvas = el('canvas',undefined,panel);
    canvas.className = 'studio-canvas';
    canvas.setAttribute('aria-label','Anteprima della grafica');
    let image;
    function draw() {
      const [width,height] = sizes[format.value];
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      const [background,foreground,accent] = {
        blue:['#1538bc','#fff','#f6d54d'],sun:['#f6d54d','#162755','#fff'],sea:['#083c48','#fff','#8be3d3']
      }[theme.value];
      context.fillStyle = background;
      context.fillRect(0,0,width,height);
      if (image) {
        const scale = Math.max(width/image.width,height/image.height);
        context.drawImage(image,(width-image.width*scale)/2,(height-image.height*scale)/2,image.width*scale,image.height*scale);
        context.fillStyle = 'rgba(0,0,0,0.64)';
        context.fillRect(0,0,width,height);
      }
      const inset = Math.round(width * 0.075);
      context.fillStyle = accent;
      context.fillRect(inset,inset,105,14);
      context.fillStyle = image ? '#fff' : foreground;
      context.textBaseline = 'top';
      context.font = '600 35px system-ui, sans-serif';
      context.fillText(workspace.name,inset,inset + 42,width - 2*inset);
      const fontSize = Math.round(Math.min(width*0.095,height*0.15));
      context.font = '750 ' + fontSize + 'px system-ui, sans-serif';
      let line = '';
      let y = Math.round(height * 0.32);
      for (const word of title.value.trim().split(/\s+/)) {
        const candidate = line ? line + ' ' + word : word;
        if (line && context.measureText(candidate).width > width - 2*inset) {
          context.fillText(line,inset,y,width - 2*inset);
          y += fontSize * 1.17;
          line = word;
        } else line = candidate;
      }
      if (line) context.fillText(line,inset,y,width - 2*inset);
    }
    function selectCampaign() {
      const campaign = campaigns.find(row=>row.id===selected.value);
      title.value = (campaign.legacy_data?.headline && !campaign.legacy_data.headline.includes('{{')
        ? campaign.legacy_data.headline : campaign.title).slice(0,110);
      draw();
    }
    selected.addEventListener('change',selectCampaign);
    for (const control of [title,format,theme]) control.addEventListener('input',draw);
    let version = 0;
    photo.addEventListener('change',() => run(async () => {
      const current = ++version;
      const file = photo.files[0];
      if (file && (file.size > 12_000_000 || !['image/jpeg','image/png','image/webp'].includes(file.type))) {
        throw Error('Scegli una foto JPG, PNG o WebP fino a 12 MB.');
      }
      const next = file ? await createImageBitmap(file) : undefined;
      if (current !== version) { next?.close(); return; }
      image?.close();
      image = next;
      draw();
    }));
    async function pngFile() {
      const png = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if (!png) throw Error('Impossibile creare il PNG.');
      return new File([png],'grafica-' + format.value + '.png',{type:'image/png'});
    }
    button('Scarica PNG',async () => {
      const file = await pngFile();
      download(file.name,file,file.type);
    },panel);
    if (navigator.share && navigator.canShare) button('Condividi grafica',async () => {
      const files = [await pngFile()];
      if (!navigator.canShare({files})) throw Error('Questo dispositivo richiede di scaricare prima il PNG.');
      try { await navigator.share({files}); }
      catch (error) { if (error.name!=='AbortError') throw error; }
    },panel);
    selectCampaign();
  }

  function archive() {
    el('h4','Archivio di lavoro',panel);
    el('p','Scarica campagne, roadmap e listino in un file JSON portabile.',panel);
    button('Esporta archivio JSON',() => download('studio-archivio.json',JSON.stringify({
      version:1,workspace:workspace.name,exportedAt:new Date().toISOString(),campaigns,tasks,catalog
    },null,2),'application/json'),panel);
    button(beach ? 'Apri materiali originali' : 'Apri i contenuti',() => openSection('content_assets'),panel);
  }
}
