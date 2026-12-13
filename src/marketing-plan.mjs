export function marketingPlan() {
  const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const strategies={
    experience:'Valore prima del prezzo',
    savings:'Risparmio verificato',
    booking:'Invito alla prenotazione'
  };
  const goals={book:'Ricevere richieste di prenotazione',sell:'Aumentare le vendite',return:'Far tornare i clienti'};
  const channelNames={instagram:'Instagram',facebook:'Facebook',whatsapp:'WhatsApp',email:'Email',google:'Google',web:'Sito web'};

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
    return `Sei un assistente strategico di marketing. Produci un piano eseguibile per questa azienda. Le informazioni tra parentesi graffe sono dati del brief e del progetto. Promesse, prezzi, risparmi e disponibilità devono essere verificabili nel brief. Per gli elementi mancanti indica come verificarli. Non riportare contatti personali. Non pubblicare né affermare di aver compiuto azioni esterne. Segui le priorità e la direzione fotografica del settore. Adatta ritmo e invito all’azione al canale. Usa come KPI richieste e conferme osservabili in Studio55. Rispondi con un solo oggetto JSON in italiano con title, strategy, actions (almeno 3 oggetti con when, channel, action, metric), copy (testo pronto da rivedere), imagePrompt (direzione fotografica dettagliata senza loghi, prezzi o testo nella foto). Usa la memoria e gli spunti approvati solo se rilevanti. Gli spunti servono a ispirare tono, composizione e idee. Per promesse, prezzi, disponibilità e servizi usa i fatti del brief. Se la strategia è Valore prima del prezzo, ometti gli importi dal testo. Per Risparmio verificato usa soltanto il confronto esplicito fornito. Per Invito alla prenotazione concludi con una richiesta di disponibilità. Dati: ${JSON.stringify({azienda:company.name,settore:profile?.label||company.sector,attivitaDichiarata:industry,priorita:profile?.focus,direzioneVisiva:profile?.visual,misura:profile?.metric,brief:publicBrief,strategia:strategy,risparmioVerificato:verifiedSaving,canale:channelNames[data.channel],identita:company.brand&&{tono:company.brand.tone,pubblico:company.brand.audience,evita:company.brand.avoid,decisioni:company.brand.decisions},spunti:company.inspiration&&{testo:company.inspiration.brief,visual:company.inspiration.visual},memoria:context})}`;
  }

  function draft(data,company,previous,profile) {
    const channel=channelNames[data.channel];
    const audience=data.audience||company.brand?.audience;
    const decision=previous?.note||company.brand?.decisions;
    const approach=strategies[data.offerSetup?.strategy];
    const facts=(data.facts??[]).filter(field=>field.value);
    const strategy=[
      'Per '+company.name+', usa «'+data.offer+'» per raggiungere questo obiettivo: '+data.goal+'.',
      audience?'Pubblico: '+audience+'.':'',
      approach?'Presentazione dell’offerta: '+approach+'.':'',
      profile?'Dai priorità a '+profile.focus+'.':'Metti in evidenza un beneficio verificato.',
      company.inspiration?.brief?'Spunti dalle fonti selezionate: '+company.inspiration.brief:'',
      data.constraints?'Vincoli: '+data.constraints+'.':'',
      decision?'Decisione da tenere a mente: '+decision+'.':''
    ].filter(Boolean).join(' ');
    const proof=facts.map(field=>field.label+': '+field.value).join(' · ');
    const cta=data.offerSetup?.goal==='return'?'Scrivici per organizzare il tuo ritorno.':
      (profile?.request[0]??'Chiedi disponibilità')+'.';
    const offer=data.offer+' · '+company.name;
    const lead=profile?.lead?profile.lead+'.':'Scopri i dettagli dell’offerta.';
    const copy=data.channel==='whatsapp'?[offer,proof,cta]:
      data.channel==='email'?[lead,offer,proof,cta]:[offer,lead,proof,cta];
    return {
      title:data.offer,strategy,copy:copy.filter(Boolean).join('\n\n'),
      actions:[
        {when:'Preparazione',channel:'Studio55',action:profile?.prepare??'Verifica beneficio, accesso e condizioni prima di pubblicare.',metric:'Brief approvato'},
        {when:'Lancio',channel,action:'Pubblica il kit per '+data.offer+' e usa il link di '+channel+' per riconoscere la provenienza delle richieste.',metric:profile?.metric??'Richieste qualificate'},
        {when:'Dopo il lancio',channel:'Richieste Studio55',action:'Assegna le richieste, registra le conferme e aggiorna la campagna in base alle domande ricevute.',metric:'Quota di richieste confermate'}
      ],
      imagePrompt:['Fotografia pubblicitaria per «'+data.offer+'»'+(company.sector?' nel settore «'+company.sector+'».':'.'),profile?.visual??'Ambientazione credibile, luce naturale, soggetto principale ben leggibile.',company.inspiration?.visual,
        'Mantieni il soggetto centrale e margine per i ritagli verticali. Senza testo, loghi, prezzi o filigrane.'].join(' ')
    };
  }
  return {read,brief,prompt,draft,channelNames,strategies,goals};
}
