export function marketingPlan() {
  const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const strategies={
    experience:'Valore prima del prezzo',
    savings:'Risparmio verificato',
    booking:'Invito alla prenotazione'
  };
  const goals={book:'Ricevere richieste di prenotazione',sell:'Aumentare le vendite',return:'Far tornare i clienti'};
  const channelNames={instagram:'Instagram',facebook:'Facebook',whatsapp:'WhatsApp',email:'Email',google:'Google',web:'Sito web'};
  const channelGuide={
    instagram:{launch:'Apri il post con la foto e un dettaglio dell’offerta. Metti il link attribuito nella storia e indica dove trovare i dettagli.',visual:'Inquadratura verticale con il soggetto leggibile anche al centro di un ritaglio da storia.'},
    facebook:{launch:'Pubblica foto e condizioni essenziali insieme. Inserisci il link attribuito nel post e usa i commenti per chiarire le domande ricorrenti.',visual:'Soggetto riconoscibile anche in una miniatura; sfondo semplice e leggibile.'},
    whatsapp:{launch:'Invia un messaggio breve ai contatti autorizzati. Metti il link attribuito alla fine e fai una sola domanda a cui sia facile rispondere.',visual:'Una foto con un solo soggetto, leggibile nell’anteprima del messaggio.'},
    email:{launch:'Usa il nome dell’offerta come oggetto. Apri con il dettaglio più utile e inserisci un solo link attribuito per rispondere o prenotare.',visual:'Immagine di apertura leggibile anche con larghezza ridotta; soggetto nel terzo centrale.'},
    google:{launch:'Aggiorna la scheda con foto, dettagli verificati e link attribuito alla pagina. Controlla che l’azione sia chiara anche dalla ricerca mobile.',visual:'Inquadratura essenziale che mantenga il soggetto leggibile nei ritagli automatici.'},
    web:{launch:'Mostra foto, condizioni e invito all’azione nella pagina. Apri il link attribuito da telefono e prova il modulo prima di condividerlo.',visual:'Composizione adatta a una pagina web, leggibile sia larga sia in un ritaglio mobile.'}
  };
  const approaches={
    experience:'Apri con un elemento concreto dell’esperienza. Usa i dettagli confermati per spiegare che cosa include l’offerta.',
    savings:'Spiega che cosa include l’offerta e confronta solo due proposte equivalenti con il listino verificato.',
    booking:'Presenta il dettaglio necessario per decidere e chiedi un’informazione utile a verificare la disponibilità.'
  };

  function read(value,{minimumActions=1}={}) {
    if (typeof value==='string') {
      value=JSON.parse(value.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
    }
    const plan={
      title:clean(value?.title,120),strategy:clean(value?.strategy,1800),
      copy:clean(value?.copy,2200),imagePrompt:clean(value?.imagePrompt,1000),
      actions:Array.isArray(value?.actions)?value.actions.slice(0,8).map(item=>({
        when:clean(item?.when,90),channel:clean(item?.channel,60),action:clean(item?.action,350),metric:clean(item?.metric,180)
      })):[]
    };
    if (!plan.title||!plan.strategy||!plan.copy||!plan.imagePrompt||plan.actions.length<minimumActions||
        plan.actions.some(item=>!item.when||!item.channel||!item.action||!item.metric)) {
      throw Error('Il piano è incompleto. Riprova con un brief più preciso.');
    }
    return plan;
  }

  function brief(value) {
    const data={task:clean(value?.task,600),offer:clean(value?.offer,120),audience:clean(value?.audience,180),
      goal:clean(value?.goal,180),channel:clean(value?.channel,16),constraints:clean(value?.constraints,650)};
    if (!data.task||!data.offer||!data.goal||!Object.hasOwn(channelNames,data.channel)) {
      throw Error('Compila incarico, offerta, obiettivo e canale.');
    }
    if(Object.hasOwn(goals,value.objective))data.objective=value.objective;
    if(Array.isArray(value.facts)){
      const facts=value.facts.slice(0,3).map((field,index)=>({
        slot:index,label:clean(field?.label,60),value:clean(field?.value,180)
      }));
      if(facts.some(field=>field.value))data.facts=facts;
    }
    if(value.offerSetup){
      const setup=value.offerSetup;
      const catalogRef=clean(setup.catalogRef,160);
      const price=clean(setup.price,16);
      if(!catalogRef||!Number.isSafeInteger(setup.list)||setup.list<0||setup.list>999999999||
        !Object.hasOwn(strategies,setup.strategy)||!Object.hasOwn(goals,setup.goal)||
        (price&&!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(price)))throw Error('Controlla i dati dell’offerta di listino.');
      data.offerSetup={catalogRef,list:setup.list,price,comparable:setup.comparable===true,strategy:setup.strategy,goal:setup.goal};
    }
    return data;
  }

  function prompt(data, company, previous, verifiedSaving, profile) {
    const {offerSetup,...publicBrief}=data;
    const strategy=offerSetup?strategies[offerSetup.strategy]:undefined;
    const industry=company.sector&&company.sector!==profile?.label?company.sector:undefined;
    const context=previous?.slice(0,3).map(item=>({
      task:item.brief.task,strategia:item.plan.strategy.slice(0,650),decisioni:item.note?.slice(0,350)
    }))??[];
    const guide=channelGuide[data.channel];
    return `Sei un assistente strategico di marketing. Produci un piano eseguibile per questa azienda. Le informazioni tra parentesi graffe sono dati del brief e del progetto. Promesse, prezzi, risparmi e disponibilità devono essere verificabili nel brief. Per gli elementi mancanti indica come verificarli nella strategia. Non riportare contatti personali. Non pubblicare né affermare di aver compiuto azioni esterne. Segui le priorità e la direzione fotografica del settore. Apri il testo pubblico con un dettaglio confermato, se disponibile. Usa un solo invito all’azione adeguato al canale e all’obiettivo. Usa come KPI richieste e conferme osservabili in Studio55. Rispondi con un solo oggetto JSON in italiano con title, strategy, actions (almeno 3 oggetti con when, channel, action, metric), copy (testo pronto da rivedere), imagePrompt (direzione fotografica dettagliata senza loghi, prezzi o testo nella foto). Usa la memoria e gli spunti approvati solo se rilevanti. Gli spunti servono a ispirare tono, composizione e idee. Per promesse, prezzi, disponibilità e servizi usa i fatti del brief. Se la strategia è Valore prima del prezzo, ometti gli importi dal testo. Per Risparmio verificato usa il confronto fornito nella strategia: il Laboratorio aggiunge gli importi verificati al testo pubblico. Per Invito alla prenotazione invita a chiedere disponibilità. Dati: ${JSON.stringify({azienda:company.name,settore:profile?.label||company.sector,attivitaDichiarata:industry,priorita:profile?.focus,direzioneVisiva:profile?.visual,misura:profile?.metric,invito:profile?.request?.[0],brief:publicBrief,strategia:strategy,presentazione:approaches[offerSetup?.strategy],risparmioVerificato:verifiedSaving,canale:channelNames[data.channel],istruzioniCanale:guide,identita:company.brand&&{tono:company.brand.tone,pubblico:company.brand.audience,evita:company.brand.avoid,decisioni:company.brand.decisions},spunti:company.inspiration&&{testo:company.inspiration.brief,visual:company.inspiration.visual},memoria:context})}`;
  }

  function draft(data,company,previous,profile) {
    const channel=channelNames[data.channel];
    const guide=channelGuide[data.channel];
    const audience=data.audience||company.brand?.audience;
    const decision=previous?.note||company.brand?.decisions;
    const mode=data.offerSetup?.strategy??'experience';
    const goal=data.offerSetup?.goal??data.objective??profile?.goal;
    const facts=(data.facts??[]).filter(field=>field.value);
    const strategy=[
      'Per '+company.name+', usa «'+data.offer+'» per raggiungere questo obiettivo: '+data.goal+'.',
      audience?'Pubblico: '+audience+'.':'',
      approaches[mode],
      profile?'Dai priorità a '+profile.focus+'.':'Metti in evidenza un beneficio verificato.',
      company.inspiration?.brief?'Spunti dalle fonti selezionate: '+company.inspiration.brief:'',
      data.constraints?'Vincoli: '+data.constraints+'.':'',
      decision?'Decisione da tenere a mente: '+decision+'.':''
    ].filter(Boolean).join(' ');
    const proof=facts.map(field=>field.label+': '+field.value).join(' · ');
    const offer=data.offer+' · '+company.name;
    const cta=(goal==='return'?'Scrivici per organizzare la prossima visita':profile?.request[0]??'Chiedi disponibilità').replace(/[.!?]+$/,'')+'.';
    const lead=profile?.lead?profile.lead+'.':'';
    const copy=mode==='booking'&&goal!=='return'?[offer,cta,proof]:
      mode==='experience'&&data.channel!=='whatsapp'?[proof||lead,offer,cta]:[offer,proof,cta];
    const followUp=goal==='sell'?'Verifica quali richieste si sono concluse con un acquisto o un ritiro. Registra gli esiti e annota il primo ostacolo ricorrente.':
      goal==='return'?'Segna separatamente le nuove richieste dei clienti che tornano. Registra le conferme e le condizioni che li hanno convinti.':
      'Prima di confermare, raccogli '+(profile?.request[1]?.toLocaleLowerCase('it-IT')||'i dettagli della richiesta')+'. Registra l’esito e aggiorna la campagna se emergono domande ricorrenti.';
    return {
      title:data.offer,strategy,copy:copy.filter(Boolean).join('\n\n'),
      actions:[
        {when:'Preparazione',channel:'Studio55',action:profile?.prepare??'Verifica beneficio, accesso e condizioni prima di pubblicare.',metric:'Brief approvato'},
        {when:'Lancio',channel,action:guide?.launch??'Usa il link attribuito per riconoscere la provenienza delle richieste.',metric:profile?.metric??'Richieste qualificate'},
        {when:'Dopo il lancio',channel:'Richieste Studio55',action:followUp,metric:goal==='sell'?'Acquisti e ritiri confermati':goal==='return'?'Clienti di ritorno confermati':'Quota di richieste confermate'}
      ],
      imagePrompt:['Fotografia pubblicitaria per «'+data.offer+'»'+(company.sector?' nel settore «'+company.sector+'».':'.'),profile?.visual??'Ambientazione credibile, luce naturale, soggetto principale ben leggibile.',guide?.visual,company.inspiration?.visual,
        'Senza testo, loghi, prezzi o filigrane.'].filter(Boolean).join(' ')
    };
  }
  return {read,brief,prompt,draft,channelNames,strategies,goals};
}
