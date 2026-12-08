// Serialized with the dashboard so it can use the current authenticated workspace.
export async function studio(view, workspace, ui, pricing) {
  const {element:el, button, rest, run, openSection} = ui;
  const filter = 'workspace_id=eq.' + encodeURIComponent(workspace.id);
  const [campaigns,tasks,catalog] = await Promise.all([
    rest('campaigns?' + filter + '&order=editorial_date.asc.nullslast,id.asc'),
    rest('roadmap_tasks?' + filter + '&order=due_at.asc.nullslast,id.asc'),
    rest('catalog_items?' + filter + '&order=id.asc')
  ]);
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
  const navigation = el('nav',undefined,section);
  navigation.setAttribute('aria-label','Strumenti dello Studio');
  const panel = el('div',undefined,section);
  const tabs = [
    ['Oggi',overview],['Calendario',calendar],['Preventivo',quotes],['Grafiche',graphics],['Archivio',archive]
  ];
  for (const [name,render] of tabs) {
    button(name,() => {
      for (const item of navigation.children) item.removeAttribute('aria-current');
      [...navigation.children].find(item => item.textContent === name).setAttribute('aria-current','page');
      panel.replaceChildren();
      render();
    },navigation);
  }
  navigation.firstElementChild.setAttribute('aria-current','page');
  overview();

  function overview() {
    const intro = el('div',undefined,panel);
    intro.className = 'studio-intro';
    el('h4','Oggi nello Studio',intro);
    const remaining = tasks.filter(task=>!task.completed);
    el('p',campaigns.filter(c=>c.status==='draft').length + ' bozze · ' + remaining.length + ' attività aperte',intro);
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
    button('Scarica PNG',async () => {
      const png = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if (!png) throw Error('Impossibile creare il PNG.');
      download('grafica-' + format.value + '.png',png,'image/png');
    },panel);
    selectCampaign();
  }

  function archive() {
    el('h4','Archivio di lavoro',panel);
    el('p','Scarica campagne, roadmap e listino in un file JSON portabile.',panel);
    button('Esporta archivio JSON',() => download('studio55-archivio.json',JSON.stringify({
      version:1,workspace:workspace.name,exportedAt:new Date().toISOString(),campaigns,tasks,catalog
    },null,2),'application/json'),panel);
    button('Apri materiali originali',() => openSection('content_assets'),panel);
  }
}
