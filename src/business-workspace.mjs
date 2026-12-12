export function businessWorkspace() {
  const managers=['owner','admin'];
  const editors=[...managers,'editor'];
  const approvers=[...managers,'approver'];
  const operators=[...managers,'operator'];
  const roles={owner:'Titolare',admin:'Amministratore',editor:'Editor',viewer:'Lettore',approver:'Approvatore',operator:'Operatore richieste'};
  const sectors={
    generic:{label:'Attività generica',fields:['Disponibilità','Beneficio verificato','Condizione commerciale']},
    beach:{label:'Stabilimento balneare',fields:['Zona o fila','Postazioni disponibili','Servizi inclusi']},
    restaurant:{label:'Ristorazione',fields:['Fascia oraria','Coperti disponibili','Menu o formula']},
    retail:{label:'Negozio',fields:['Prodotto o categoria','Quantità disponibile','Modalità di ritiro']}
  };
  const ai={template:'Bozza guidata',remote:'OpenRouter Free',kilo:'Kilo Free',ollama:'Ollama',lmstudio:'LM Studio'};
  const reasons={price:'Prezzo',availability:'Disponibilità',changed:'Cambio di programma',unreachable:'Nessuna risposta',other:'Altro'};
  const states={new:'Nuova',replied:'Risposto',confirmed:'Confermata',closed:'Chiusa'};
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
      checks:[...new Set(Array.isArray(input.checks)?input.checks.filter(value=>['price','availability','conditions'].includes(value)):[])]
    };
  }
  function config(input={}) {
    const sector=Object.hasOwn(sectors,input.sector)?input.sector:'generic';
    return {
      sector,
      fields:sectors[sector].fields.map((value,index)=>clean(input.fields?.[index],60)||value),
      states:Object.fromEntries(Object.entries(states).map(([key,label])=>[key,clean(input.states?.[key],40)||label])),
      requireReview:input.requireReview===true,
      ownerPublishes:input.ownerPublishes===true,
      services:Array.isArray(input.services)?Object.keys(ai).filter(key=>input.services.includes(key)):Object.keys(ai),
      limit:Number.isSafeInteger(input.limit)?Math.max(300,Math.min(input.limit,2200)):2200,
      recipes:(Array.isArray(input.recipes)?input.recipes:[]).slice(0,12)
        .filter(item=>item&&clean(item.name,60)).map(item=>({...recipe(item),name:clean(item.name,60)}))
    };
  }
  const limited=role=>role==='approver'||role==='operator';
  return {managers,editors,approvers,operators,roles,sectors,ai,reasons,states,recipe,config,limited};
}
