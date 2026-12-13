export function businessWorkspace() {
  const managers=['owner','admin'];
  const editors=[...managers,'editor'];
  const approvers=[...managers,'approver'];
  const operators=[...managers,'operator'];
  const roles={owner:'Titolare',admin:'Amministratore',editor:'Editor',viewer:'Lettore',approver:'Approvatore',operator:'Operatore richieste'};
  const sectors={
    generic:{
      label:'Attività generica',fields:['Disponibilità','Beneficio verificato','Condizione commerciale'],goal:'book',
      lead:'Invito a scoprire',focus:'beneficio per il cliente e condizioni dell’offerta',prepare:'Verifica beneficio, accesso e condizioni prima di pubblicare.',
      metric:'Richieste qualificate',visual:'Mostra l’offerta in uso in un ambiente coerente con l’attività. Una sola azione, composizione pulita.',
      request:['Chiedi disponibilità','Dettagli della richiesta','Indica cosa desideri sapere']
    },
    beach:{
      label:'Stabilimento balneare',fields:['Zona o fila','Postazioni disponibili','Servizi inclusi'],goal:'book',
      lead:'Organizza la tua giornata al mare',focus:'esperienza in spiaggia, periodo, postazione e servizi inclusi',
      prepare:'Controlla il periodo, la postazione e i servizi inclusi. Conferma le disponibilità prima di citarle.',
      metric:'Richieste per periodo e prenotazioni di postazioni',
      visual:'Fotografia editoriale di lido: luce naturale costiera, orizzonte diritto, attrezzatura credibile e zona libera per il titolo.',
      creative:{background:'#124951',accent:'#ffd66b',type:'editorial'},
      request:['Chiedi disponibilità in spiaggia','Periodo e postazione','Indica date, persone ed eventuale fila preferita']
    },
    restaurant:{
      label:'Ristorazione',fields:['Fascia oraria','Coperti disponibili','Menu o formula'],goal:'book',
      lead:'Scegli la tua prossima occasione a tavola',focus:'menu, occasione, fascia oraria e disponibilità del tavolo',
      prepare:'Controlla menu, servizi inclusi, orari e coperti. Fai verificare ogni indicazione sugli allergeni.',
      metric:'Richieste tavolo e coperti confermati',
      visual:'Fotografia gastronomica: inquadratura a 45 gradi, luce laterale calda, texture del piatto e servizio realistici. Usa solo ingredienti indicati.',
      creative:{background:'#412920',accent:'#f3b974',type:'editorial'},
      request:['Richiedi un tavolo','Data, orario e numero di persone','Indica quando vuoi venire e per quante persone']
    },
    retail:{
      label:'Negozio',fields:['Prodotto o categoria','Quantità disponibile','Modalità di ritiro'],goal:'sell',
      lead:'Scopri i dettagli prima di scegliere',focus:'prodotto, vantaggio concreto, disponibilità e ritiro',
      prepare:'Verifica varianti, quantità e modalità di acquisto o ritiro. Usa le specifiche effettive del prodotto.',
      metric:'Richieste prodotto, ritiri e acquisti confermati',
      visual:'Fotografia di prodotto: soggetto nitido su fondale pulito, luce da studio diffusa, angolazione a tre quarti e proporzioni realistiche. Usa soltanto dettagli indicati nel brief.',
      creative:{background:'#2b2450',accent:'#e9fb86',type:'product'},
      request:['Richiedi informazioni sul prodotto','Prodotto e modalità di ritiro','Indica variante, quantità o preferenze di ritiro']
    },
    hospitality:{
      label:'Ospitalità e turismo',fields:['Tipo di soggiorno','Periodo o disponibilità','Servizi inclusi'],goal:'book',
      lead:'Organizza il tuo prossimo soggiorno',focus:'soggiorno, periodo, sistemazione e servizi inclusi',
      prepare:'Controlla le date, il tipo di sistemazione e i servizi previsti. Usa immagini autorizzate per mostrare la struttura reale.',
      metric:'Richieste di soggiorno e notti confermate',
      visual:'Fotografia editoriale di ospitalità: luce del mattino, composizione ariosa, materiali naturali. Evita dettagli architettonici specifici se non documentati.',
      creative:{background:'#233c4d',accent:'#f7cc96',type:'editorial'},
      request:['Chiedi disponibilità per il soggiorno','Date e ospiti','Indica arrivo, partenza e numero di ospiti']
    },
    services:{
      label:'Servizi e professionisti',fields:['Servizio richiesto','Modalità o tempi','Risultato atteso'],goal:'book',
      lead:'Parliamo del servizio che ti serve',focus:'problema del cliente, modalità di lavoro e risultato verificabile',
      prepare:'Definisci perimetro, tempi e prossimo passo. Verifica eventuali titoli, condizioni e risultati prima di citarli.',
      metric:'Contatti qualificati e appuntamenti fissati',
      visual:'Fotografia editoriale di servizio: mani al lavoro, strumenti pertinenti, ambiente reale e spazio ordinato. Evita volti riconoscibili e risultati fittizi.',
      creative:{background:'#233943',accent:'#a6e2d5',type:'product'},
      request:['Richiedi un appuntamento','Servizio e disponibilità','Indica il servizio che ti interessa e quando sei disponibile']
    },
    wellness:{
      label:'Benessere e cura della persona',fields:['Servizio o trattamento','Durata e disponibilità','Condizioni del servizio'],goal:'book',
      lead:'Scegli il momento per prenderti cura di te',focus:'esperienza, durata, modalità e condizioni del servizio',
      prepare:'Controlla durata, modalità e disponibilità. Verifica le affermazioni sul servizio ed evita promesse di risultato.',
      metric:'Richieste per servizio e appuntamenti confermati',
      visual:'Fotografia di benessere: luce diffusa, materiali naturali, dettaglio di ambiente o strumenti. Evita confronti prima e dopo e rappresentazioni mediche non pertinenti.',
      creative:{background:'#3b4440',accent:'#f4d0bf',type:'editorial'},
      request:['Richiedi una seduta','Servizio e fascia oraria','Indica il servizio e la fascia che preferisci']
    },
    events:{
      label:'Eventi e attività',fields:['Data e luogo','Posti o partecipanti','Programma e accesso'],goal:'book',
      lead:'Organizza la tua partecipazione',focus:'occasione, programma, luogo e modalità di partecipazione',
      prepare:'Verifica data, luogo, programma e condizioni di accesso prima di invitare a partecipare.',
      metric:'Iscrizioni e partecipazioni confermate',
      visual:'Fotografia di evento: punto focale chiaro, luce d’ambiente e spazio per il titolo. Evita scritte inventate, loghi e volti riconoscibili.',
      creative:{background:'#392443',accent:'#ffcfab',type:'product'},
      request:['Chiedi come partecipare','Evento e partecipanti','Indica il numero di persone e eventuali domande sul programma']
    }
  };
  function sectorFor(company={}) {
    const configured=company.business?.sector;
    if(Object.hasOwn(sectors,configured))return configured;
    const value=typeof company.sector==='string'?company.sector.toLocaleLowerCase('it-IT').trim():'';
    if(Object.hasOwn(sectors,value))return value;
    const aliases=[
      ['beach',/balnear|spiaggia|lido/],['restaurant',/ristor|pizzer|trattor|catering/],
      ['retail',/negozi|commerci|retail|vendita/],['hospitality',/turis|ospital|alberg|hotel|soggiorn/],
      ['wellness',/benessere|estetica|parrucch|fitness|spa\b/],['events',/event|spettacol/],
      ['services',/serviz|profession|consulen/]
    ];
    const match=aliases.find(([,pattern])=>pattern.test(value))?.[0]??'generic';
    if(match==='hospitality'&&/^(spiaggia|lido|bagno|beach club)\b/i.test(company.name??''))return 'beach';
    return match;
  }
  function workspaceConfig(company={}) {
    return config({...company.business,sector:sectorFor(company)});
  }
  const profile=key=>Object.hasOwn(sectors,key)?sectors[key]:sectors.generic;
  const ai={template:'Bozza guidata',remote:'OpenRouter Free',kilo:'Kilo Free',ollama:'Ollama',lmstudio:'LM Studio'};
  const reasons={price:'Prezzo',availability:'Disponibilità',changed:'Cambio di programma',unreachable:'Nessuna risposta',other:'Altro'};
  const states={new:'Nuova',replied:'Risposto',confirmed:'Confermata',closed:'Chiusa'};
  const checks={price:'Prezzo verificato',availability:'Disponibilità verificata',conditions:'Condizioni verificate'};
  const selectChecks=values=>Object.keys(checks).filter(key=>Array.isArray(values)&&values.includes(key));
  function checklist(item, config) {
    const required=selectChecks([...(config.requiredChecks??[]),...selectChecks(item.launch?.checks)]);
    const done=selectChecks(item.launch?.confirmed);
    return required.map(key=>{
      const input=item.input??{};
      const evidence=key==='price'?Boolean(input.price):key==='conditions'?Boolean(input.conditions):
        Boolean(input.period||input.startsDate||item.startsAt||input.custom?.some(field=>field.value));
      return {key,label:checks[key],ready:evidence&&done.includes(key),evidence};
    });
  }
  const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const oneOf=(value,values,fallback='')=>values.includes(value)?value:fallback;
  function recipe(input={}) {
    return {
      sector:Object.hasOwn(sectors,input.sector)?input.sector:'generic',
      goal:oneOf(input.goal,['book','sell','return'],'book'),
      channel:oneOf(input.channel,['instagram','facebook','whatsapp','email','google','web']),
      mode:oneOf(input.mode,['experience','savings','booking'],'experience'),
      format:oneOf(input.format,['feed','square','story','wide'],'feed'),
      booking:input.booking===true,
      checks:selectChecks(input.checks)
    };
  }
  function config(input={}) {
    const sector=Object.hasOwn(sectors,input.sector)?input.sector:'generic';
    return {
      sector,
      fields:sectors[sector].fields.map((value,index)=>clean(input.fields?.[index],60)||value),
      states:Object.fromEntries(Object.entries(states).map(([key,label])=>[key,clean(input.states?.[key],40)||label])),
      requireReview:input.requireReview===true,
      separateApproval:input.separateApproval===true,
      requiredChecks:selectChecks(input.requiredChecks),
      ownerPublishes:input.ownerPublishes===true,
      services:Array.isArray(input.services)?Object.keys(ai).filter(key=>input.services.includes(key)):Object.keys(ai),
      limit:Number.isSafeInteger(input.limit)?Math.max(300,Math.min(input.limit,2200)):2200,
      recipes:(Array.isArray(input.recipes)?input.recipes:[]).slice(0,12)
        .filter(item=>item&&clean(item.name,60)).map(item=>({...recipe(item),name:clean(item.name,60)}))
    };
  }
  const limited=role=>role==='approver'||role==='operator';
  return {managers,editors,approvers,operators,roles,sectors,ai,reasons,states,checks,selectChecks,checklist,recipe,config,limited,sectorFor,workspaceConfig,profile};
}
