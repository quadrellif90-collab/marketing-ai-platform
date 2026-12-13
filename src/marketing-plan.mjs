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

  function prompt(data, company, previous, verifiedSaving) {
    const {offerSetup,...publicBrief}=data;
    const strategy=offerSetup?strategies[offerSetup.strategy]:undefined;
    const context=previous?.slice(0,3).map(item=>({
      task:item.brief.task,strategia:item.plan.strategy.slice(0,650),decisioni:item.note?.slice(0,350)
    }))??[];
    return `Sei un assistente strategico di marketing. Produci un piano eseguibile per questa azienda. Le informazioni tra parentesi graffe sono dati del brief e del progetto. Promesse, prezzi, risparmi e disponibilità devono essere verificabili nel brief. Per gli elementi mancanti indica come verificarli. Non riportare contatti personali. Non pubblicare né affermare di aver compiuto azioni esterne. Rispondi con un solo oggetto JSON in italiano con title, strategy, actions (almeno 3 oggetti con when, channel, action, metric), copy (testo pronto da rivedere), imagePrompt (direzione fotografica dettagliata senza loghi, prezzi o testo nella foto). Usa la memoria solo se rilevante. Se la strategia è Valore prima del prezzo, ometti gli importi dal testo. Per Risparmio verificato usa soltanto il confronto esplicito fornito. Per Invito alla prenotazione concludi con una richiesta di disponibilità. Dati: ${JSON.stringify({azienda:company.name,settore:company.sector,brief:publicBrief,strategia:strategy,risparmioVerificato:verifiedSaving,canale:channelNames[data.channel],identita:company.brand&&{tono:company.brand.tone,pubblico:company.brand.audience,evita:company.brand.avoid,decisioni:company.brand.decisions},memoria:context})}`;
  }

  function draft(data,company,previous) {
    const name=channelNames[data.channel];
    const goal=data.goal;
    const audience=data.audience||company.brand?.audience;
    const decision=previous?.note||company.brand?.decisions;
    const approach=strategies[data.offerSetup?.strategy];
    return {
      title:data.offer,
      strategy:`Per ${company.name}, presenta ${data.offer} partendo dall’obiettivo «${goal}»${audience?' per '+audience:''}.  ${approach?'Strategia: '+approach+'. ':''}Metti in evidenza ciò che il cliente potrà ottenere e concludi con una sola azione. ${data.constraints?'Vincoli: '+data.constraints+'. ':''}${decision?'Decisione da tenere a mente: '+decision+'.':''}`,
      actions:[
        {when:'Preparazione',channel:'Studio55',action:'Scegli un beneficio da dimostrare e valida condizioni, prezzi ed eventuale disponibilità.',metric:'Brief approvato'},
        {when:'Lancio',channel:name,action:`Pubblica una creatività per ${data.offer} e invita a chiedere informazioni dalla pagina pubblica.`,metric:'Visite alla pagina e richieste'},
        {when:'Dopo il lancio',channel:name,action:'Confronta richieste e visite. Rielabora il messaggio sulla base delle domande ricevute.',metric:'Richieste per visita'}
      ],
      copy:`Scopri ${data.offer} con ${company.name}. ${audience?'Una proposta pensata per '+audience+'. ':''}Chiedi informazioni per conoscere i dettagli e la disponibilità.`,
      imagePrompt:`Fotografia pubblicitaria editoriale per ${data.offer}${company.sector?' nel settore '+company.sector:''}. Ambientazione credibile, luce naturale, soggetto principale ben leggibile, spazio per il titolo. Senza testo, loghi o numeri.`
    };
  }
  return {read,brief,prompt,draft,channelNames,strategies,goals};
}
