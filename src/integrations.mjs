// Serialized with the dashboard.
export async function integrations(view, workspace, ui) {
  const {element:el,button,rest,requestAI,requestLinkedIn} = ui;
  el('h3','Integrazioni',view);
  const where = 'workspace_id=eq.' + encodeURIComponent(workspace.id);
  const [rows,lookup] = await Promise.all([rest('workspace_integrations?'+where),requestAI('GET')]);
  if (!lookup.ok) throw Error('Impossibile leggere i servizi di questa azienda.');
  const {catalog} = await lookup.json();
  const values = rows[0] ?? {};
  const models = catalog.filter(item=>item.configured);
  const shared = el('article',undefined,view);
  el('h4','Servizi AI disponibili',shared);
  el('p','Scegli quali servizi online possono usare i membri di questa azienda.',shared);
  const toggles = new Map();
  for (const service of catalog) {
    const label = el('label',undefined,shared);
    const checkbox = el('input',undefined,label);
    checkbox.type = 'checkbox';
    checkbox.className = 'integration-check';
    checkbox.checked = service.configured && (!values.ai_providers || values.ai_providers.includes(service.id));
    checkbox.disabled = !service.configured;
    el('span',service.label + (service.configured ? ' · disponibile' : ' · configurazione server richiesta'),label);
    toggles.set(service.id,checkbox);
  }
  const personalLabel = el('label',undefined,shared);
  const personal = el('input',undefined,personalLabel);
  personal.type='checkbox';
  personal.className='integration-check';
  personal.checked=Boolean(values.personal_openai);
  el('span','Consenti chiavi API OpenAI personali',personalLabel);
  el('p','La chiave personale vale per la sessione. Ogni generazione GPT richiede conferma e può essere fatturata al titolare della chiave.',shared);

  function field(parent,label,tag,value='') {
    const row = el('div',undefined,parent);
    row.className='field';
    const caption = el('label',label,row);
    const input = el(tag,undefined,row);
    input.id='integration-'+crypto.randomUUID();
    caption.htmlFor=input.id;
    input.value=value;
    return input;
  }

  const preferred = field(shared,'Modello predefinito','select');
  for (const [id,label] of [['','Automatico'],...models.map(item=>[item.id,item.label]),
    ['openai-personal','OpenAI · chiave personale'],['ollama','Ollama · sul dispositivo']]) {
    el('option',label,preferred).value=id;
  }
  preferred.value = values.preferred_ai ?? '';
  const ollama = field(shared,'Nome modello Ollama predefinito','input',values.ollama_model ?? '');
  ollama.maxLength=100;
  ollama.placeholder='Es. llama3.2';

  const social = el('article',undefined,view);
  el('h4','Profili social',social);
  el('p','Salva i collegamenti ai profili dell’azienda. La condivisione si apre nel social, dove scegli il profilo e confermi.',social);
  const networks = [
    ['instagram','Instagram',['instagram.com','www.instagram.com'],/^\/[A-Za-z0-9._]+\/?$/],
    ['facebook','Facebook',['facebook.com','www.facebook.com'],/^\/[A-Za-z0-9._-]+\/?$/],
    ['linkedin','LinkedIn',['linkedin.com','www.linkedin.com'],/^\/(in|company)\/[A-Za-z0-9._%-]+\/?$/],
    ['bluesky','Bluesky',['bsky.app'],/^\/profile\/[A-Za-z0-9._:-]+\/?$/],
    ['whatsapp','WhatsApp Business',['wa.me'],/^\/[0-9]{7,16}\/?$/]
  ];
  const entries = networks.map(([key,label,domains,pattern]) => {
    const input = field(social,label+' · URL del profilo','input',values[key+'_url']??'');
    input.type='url';
    input.maxLength=280;
    input.placeholder='https://'+domains[0]+'/…';
    if (values[key+'_url']) {
      const current = el('a','Apri profilo '+label,social);
      current.href=values[key+'_url'];
      current.target='_blank';
      current.rel='noopener noreferrer';
      button('Rimuovi '+label,()=>{input.value='';},social);
    }
    return {key,label,domains,pattern,input};
  });
  const direct = el('article',undefined,view);
  el('h4','Pubblicazione da LinkedIn',direct);
  const state = el('p','Verifica disponibilità…',direct);
  state.setAttribute('role','status');
  requestLinkedIn().then(connection=>{
    if (!connection.configured) {
      state.textContent='Il collegamento diretto richiede la configurazione dell’app LinkedIn.';
      return;
    }
    state.textContent=connection.connected
      ? 'Profilo personale collegato · '+connection.profile.name+' · scade il '+new Date(connection.profile.expiresAt).toLocaleDateString('it-IT')
      : 'Collega il tuo profilo personale per pubblicare le campagne di questa azienda.';
    if (connection.profile) button('Scollega profilo LinkedIn',async ()=>{
      if (!confirm('Rimuovere l’accesso di questo Studio al tuo profilo LinkedIn?')) return;
      await requestLinkedIn('DELETE');
      await ui.refresh();
      ui.status('Profilo LinkedIn scollegato dallo Studio.');
    },direct);
    if (!connection.connected) button('Collega profilo LinkedIn',async ()=>{
      const popup = window.open('about:blank','_blank','popup');
      if (!popup) throw Error('Consenti l’apertura della finestra LinkedIn e riprova.');
      popup.opener=null;
      const channel = new BroadcastChannel('studio-linkedin');
      const timer = setTimeout(()=>channel.close(),600000);
      try {
        const flow = await requestLinkedIn('POST',{action:'start'});
        channel.onmessage=async ({data})=>{
          if (data?.state!==flow.state) return;
          clearTimeout(timer);
          channel.close();
          popup.close();
          try {
            if (data.denied || !data.code) throw Error('Autorizzazione LinkedIn non concessa.');
            await requestLinkedIn('POST',{action:'connect',state:data.state,code:data.code});
            await ui.refresh();
            ui.status('Profilo LinkedIn collegato.');
          } catch (error) {
            ui.status(error.message);
          }
        };
        popup.location=flow.url;
      } catch (error) {
        clearTimeout(timer);
        channel.close();
        popup.close();
        throw error;
      }
    },direct);
  }).catch(()=>{state.textContent='Impossibile verificare il collegamento LinkedIn.';});
  button('Salva integrazioni',async () => {
    const active = [...toggles].filter(([,box])=>box.checked).map(([id])=>id);
    if ((preferred.value==='openai-personal'&&!personal.checked) ||
        (preferred.value && !['openai-personal','ollama'].includes(preferred.value) && !active.includes(preferred.value))) {
      throw Error('Abilita il modello predefinito oppure scegli Automatico.');
    }
    const model = ollama.value.trim();
    if (model && !/^[A-Za-z0-9._/:-]{1,100}$/.test(model)) throw Error('Controlla il nome del modello Ollama.');
    const data = {ai_providers:active,preferred_ai:preferred.value||null,ollama_model:model||null,personal_openai:personal.checked};
    for (const {key,label,domains,pattern,input} of entries) {
      const value = input.value.trim();
      data[key+'_url']=null;
      if (!value) continue;
      const parsed = URL.canParse(value) ? new URL(value) : null;
      if (!parsed || parsed.protocol!=='https:' || !domains.includes(parsed.hostname) ||
          parsed.username || parsed.password || parsed.port || !pattern.test(parsed.pathname)) {
        throw Error('Inserisci un indirizzo di profilo valido per '+label+'.');
      }
      data[key+'_url']=parsed.origin+parsed.pathname;
    }
    if (rows.length) await rest('workspace_integrations?'+where,'PATCH',data);
    else await rest('workspace_integrations','POST',{workspace_id:workspace.id,...data});
    await ui.refresh();
    ui.status('Integrazioni salvate.');
  },view);
}
