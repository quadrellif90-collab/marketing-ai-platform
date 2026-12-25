export function businessBrowser({get,el,bind,button,notice,api,workspace,companies,openWorkspace,
  online,settings,business,file,currentRecipe,applyRecipe,openCampaign}) {
  const org=get('organization-form');
  const recipeForm=get('recipe-save-form');
  const option=(parent,label,value)=>{el('option',label,parent).value=value;};
  for(const [id,sector] of Object.entries(business.sectors))option(org.elements.sector,sector.label,id);
  const input=(parent,name,label,type='text')=>{
    const field=el('input',undefined,el('label',label,parent));
    field.name=name;field.type=type;
    return field;
  };
  const labels=[0,1,2].map(index=>input(get('organization-fields'),'field'+index,'Nome campo '+(index+1)));
  const states=Object.entries(business.states).map(([id,label])=>[id,input(get('organization-states'),'state-'+id,label)]);
  for(const [id,label] of Object.entries(business.ai)){
    const row=el('label',undefined,get('organization-ai'));row.className='inline';
    const field=el('input',undefined,row);field.type='checkbox';field.name='services';field.value=id;
    row.append(label);
  }
  for(const [id,label] of Object.entries(business.checks)){
    const row=el('label',undefined,get('organization-checks'));row.className='inline';
    const field=el('input',undefined,row);field.type='checkbox';field.name='requiredChecks';field.value=id;
    row.append(label);
  }
  const fields=[0,1,2].map(index=>{
    const row=el('label',undefined,get('sector-fields'));
    const title=el('span','',row);const field=el('input',undefined,row);
    field.name='custom'+index;field.maxLength=180;
    return {title,field};
  });
  const checks={price:'Prezzo e margine verificati',availability:'Disponibilità verificata',conditions:'Condizioni verificate'};
  let portfolioVersion=0, reviewVersion=0;
  function profilePermissions(form,parent,role,company,profileIds){
    const permissions=el('fieldset',undefined,parent);
    el('legend','Accesso alle sedi',permissions);
    const restricted=input(permissions,'restricted','Solo le sedi selezionate','checkbox');
    restricted.checked=Array.isArray(profileIds);
    const choices=el('div',undefined,permissions);
    for(const profile of company.profiles??[]){
      const choice=input(choices,'profileId',profile.name,'checkbox');choice.value=profile.id;
      choice.checked=profileIds?.includes(profile.id)??false;
    }
    function visibility(){permissions.hidden=role.value==='admin';choices.hidden=!restricted.checked;}
    restricted.addEventListener('change',visibility);visibility();
    return {visibility,selected:()=>{
      const ids=role.value==='admin'||!restricted.checked?null:new FormData(form).getAll('profileId');
      if(ids?.length===0)throw Error('Seleziona almeno una sede.');
      return ids;
    }};
  }
  const invite=get('invite');
  let inviteScope;
  invite.elements.role.addEventListener('change',()=>inviteScope?.visibility());
  bind(invite,'submit',async()=>{
    const company=workspace();
    if(!inviteScope)throw Error('Attendi il caricamento dei membri.');
    const result=await api('aziende/'+company.id+'/membri','POST',{email:invite.elements.email.value,
      role:invite.elements.role.value,profileIds:inviteScope.selected()});
    invite.reset();await members();
    showInvite(result);
    notice(result?.mailed?'Invito inviato via email.':'Invito creato. Condividi il collegamento con la persona.');
  });
  function showInvite(result) {
    const holder=get('invite-link');
    if(!holder)return;
    holder.replaceChildren();
    holder.hidden=!result?.invite;
    if(!result?.invite)return;
    el('span',result.mailed?'Invito inviato via email. Link: ':'Invito pronto. Invia questo link: ',holder);
    el('code',result.invite,holder);
    button(holder,'Copia link',async()=>{await navigator.clipboard.writeText(result.invite);notice('Link d’invito copiato.');});
  }
  function paint() {
    const company=workspace();
    const config=settings();
    const manager=business.managers.includes(company?.role)&&online();
    get('organization-settings').hidden=!manager;
    if(company)get('sector').textContent=config.sector==='generic'?(company.sector||business.sectors.generic.label):business.profile(config.sector).label;
    get('sector-details').hidden=config.sector==='generic'&&
      JSON.stringify(config.fields)===JSON.stringify(business.sectors.generic.fields);
    labels.forEach((field,index)=>{field.value=config.fields[index];field.maxLength=60;});
    for(const [id,field] of states){field.value=config.states[id];field.maxLength=40;}
    for(const field of org.querySelectorAll('[name=services]'))field.checked=config.services.includes(field.value);
    for(const field of org.querySelectorAll('[name=requiredChecks]'))field.checked=config.requiredChecks.includes(field.value);
    org.elements.separateApproval.checked=config.separateApproval;
    org.elements.requireReview.checked=config.requireReview;org.elements.ownerPublishes.checked=config.ownerPublishes;
    org.elements.limit.value=config.limit;org.elements.sector.value=config.sector;
    fields.forEach(({title},index)=>{title.textContent=config.fields[index];});
    const select=get('choose-recipe');select.replaceChildren();
    option(select,config.recipes.length?'Scegli un modello':'Nessun modello salvato','');
    const list=get('saved-recipe-list');list.replaceChildren();
    for(const [index,item] of config.recipes.entries()){
      option(select,item.name,String(index));
      const row=el('li',item.name+' ',list);
      if(manager)button(row,'Rimuovi',async()=>{
        if(!confirm('Rimuovere questo modello aziendale?'))return;
        await save({...settings(),recipes:settings().recipes.filter((_,key)=>key!==index)});
      });
    }
  }
  async function save(config) {
    const company=workspace();
    const data=await api('aziende/'+company.id+'/organizzazione','PUT',{version:company.updatedAt,business:config});
    if(workspace()?.id!==company.id)return;
    Object.assign(company,data);paint();notice('Configurazione aziendale salvata.');
  }
  org.elements.sector.addEventListener('change',()=>{
    labels.forEach((field,index)=>{field.value=business.sectors[org.elements.sector.value].fields[index];});
  });
  bind(org,'submit',async()=>{
    const values=new FormData(org);
    await save({...settings(),sector:values.get('sector'),fields:labels.map(field=>field.value),
      states:Object.fromEntries(states.map(([id,field])=>[id,field.value])),
      services:values.getAll('services'),requireReview:values.has('requireReview'),separateApproval:values.has('separateApproval'),requiredChecks:values.getAll('requiredChecks'),ownerPublishes:values.has('ownerPublishes'),limit:Number(values.get('limit'))});
  });
  const selectedRecipe=()=>{
    const value=get('choose-recipe').value;
    if(value==='')throw Error('Scegli un modello aziendale.');
    return settings().recipes[Number(value)];
  };
  bind(recipeForm,'submit',async()=>{
    const config=settings();
    if(config.recipes.length>=12)throw Error('Il limite è di 12 modelli per azienda.');
    const values=new FormData(recipeForm);
    await save({...config,recipes:[...config.recipes,
      {name:values.get('name'),...currentRecipe(),checks:values.getAll('checks')}]});
    recipeForm.reset();
  });
  function use(recipe){
    applyRecipe(recipe);
    get('recipe-checks').textContent=recipe.checks.map(key=>checks[key]).join(' · ');
    notice('Modello applicato. Ora completa l’offerta.');
  }
  bind(get('apply-recipe'),'click',()=>use(selectedRecipe()));
  bind(get('export-recipe'),'click',()=>{
    file('studio55-modello-campagna.json',JSON.stringify({format:'studio55-recipe-v1',recipe:business.recipe(selectedRecipe())},null,2),'application/json');
  });
  bind(get('import-recipe'),'click',async()=>{
    const file=get('import-recipe-file').files[0];
    if(!file||file.size>10000)throw Error('Scegli un file modello Studio55.');
    let data;
    try{data=JSON.parse(await file.text());}catch{throw Error('File modello non valido.');}
    if(data?.format!=='studio55-recipe-v1'||!data.recipe)throw Error('File modello non valido.');
    use(business.recipe(data.recipe));
  });
  async function members(){
    const company=workspace();
    if(company?.role!=='owner'||!online())return;
    const target=get('team-members');target.textContent='Caricamento…';
    inviteScope=null;get('invite-profile-scope').replaceChildren();
    const rows=await api('aziende/'+company.id+'/membri');
    if(workspace()?.id!==company.id)return;
    inviteScope=profilePermissions(invite,get('invite-profile-scope'),invite.elements.role,company,null);
    target.replaceChildren();
    for(const member of rows){
      const row=el('div',undefined,target);row.className='record';
      const card=el('div',undefined,row);
      el('strong',member.name,card);el('p',member.confirm?'Accesso attivo':'Invito in attesa',card);
      if(member.roles.includes('owner')){el('p','Titolare',card);continue;}
      const form=el('form',undefined,row);form.className='actions';
      const dropdown=el('select',undefined,el('label','Ruolo per '+member.name,form));
      for(const [role,label] of Object.entries(business.roles))if(role!=='owner')option(dropdown,label,role);
      dropdown.value=member.roles.find(role=>Object.hasOwn(business.roles,role))??'viewer';
      const permissions=profilePermissions(form,form,dropdown,company,member.profileIds);
      dropdown.addEventListener('change',permissions.visibility);
      el('button','Aggiorna ruolo e accesso',form);
      bind(form,'submit',async()=>{
        const role=dropdown.value;
        await api('aziende/'+company.id+'/membri/'+member.id,'PATCH',{role,profileIds:permissions.selected()});
        await members();notice('Ruolo e accesso aggiornati.');
      });
      button(row,'Revoca accesso',async()=>{
        if(!confirm('Revocare l’accesso a '+member.name+'?'))return;
        await api('aziende/'+company.id+'/membri/'+member.id,'DELETE');
        await members();notice('Accesso revocato.');
      });
    }
  }
  async function portfolio(){
    const version=++portfolioVersion;
    const target=get('portfolio-list');target.replaceChildren();
    const status=get('portfolio-status');
    const accessible=companies();
    status.textContent=online()?'Caricamento delle aziende…':'Dati del dispositivo. Torna online per aggiornare i riepiloghi.';
    for(let i=0;i<accessible.length;i+=4){
      const results=await Promise.all(accessible.slice(i,i+4).map(async company=>({
        company,details:online()?await api('aziende/'+company.id+'/panoramica').catch(()=>null):null
      })));
      if(version!==portfolioVersion||get('portfolio').hidden)return;
      for(const {company,details} of results){
        const row=el('article',undefined,target);row.className='record';
        const text=el('div',undefined,row);
        el('h3',company.name,text);el('p',[company.sector,business.roles[details?.role]].filter(Boolean).join(' · '),text);
        if(details){
          const counts=[details.drafts!==null?details.drafts+' bozze':'',details.review+' in approvazione',
            details.expiring+' in scadenza',details.unassigned!==null?details.unassigned+' richieste da assegnare':''].filter(Boolean);
          el('p',counts.join(' · '),text);
          if(details.partial)el('small','Riepilogo delle 50 voci più recenti.',text);
        }else if(online())el('small','Riepilogo temporaneamente indisponibile.',text);
        if(online())button(row,'Apri azienda',()=>openWorkspace(company.id));
      }
    }
    if(version===portfolioVersion&&online())status.textContent=accessible.length+' aziende disponibili';
  }
  let nextReview=null,reviewCount=0;
  async function approvals(more=false){
    const company=workspace(),version=++reviewVersion;
    if(more&&!nextReview)return;
    const status=get('approval-status');
    const target=get('approval-list');
    const moreButton=get('more-approvals');moreButton.hidden=true;
    if(!more){target.replaceChildren();nextReview=null;reviewCount=0;}
    if(!online()){status.textContent='Connettiti per consultare le approvazioni.';return;}
    status.textContent='Caricamento delle revisioni…';
    const state=get('approval-filter').value;
    const result=await api('aziende/'+company.id+'/revisioni?pagina=1'+(state?'&stato='+state:'')+(nextReview?'&after='+nextReview:''));
    if(workspace()?.id!==company.id||version!==reviewVersion)return;
    const list=Array.isArray(result)?result:result.items;
    nextReview=result.next??null;reviewCount+=list.length;moreButton.hidden=!nextReview;
    const labels={pending:'In approvazione',approved:'Approvata',changes:'Modifiche richieste',stale:'Versione modificata'};
    status.textContent=reviewCount?reviewCount+' revisioni caricate':nextReview?'Nessuna revisione nelle campagne caricate.':'Nessuna revisione disponibile.';
    for(const summary of list){
      const entry=el('details',undefined,target);entry.className='approval-entry';
      el('summary',summary.title+' · '+labels[summary.state],entry);
      const content=el('div',undefined,entry);content.className='flow';
      let loaded=false;
      bind(entry,'toggle',async()=>{
        if(!entry.open||loaded)return;
        content.textContent='Caricamento…';
        let item;
        try{item=await api('aziende/'+company.id+'/revisioni/'+summary.id);}
        catch(error){content.textContent=error.message;return;}
        if(workspace()?.id!==company.id)return;
        loaded=true;content.replaceChildren();
        el('p',item.copy,content).className='campaign-copy';
        el('p',[item.price?'Prezzo totale € '+item.price:'',item.conditions,
          item.startsAt?'Dal '+item.startsAt.slice(0,10):'',item.endsAt?'Fine (UTC) '+item.endsAt.slice(0,16).replace('T',' '):'',
          item.booking?'Modulo richieste attivo':'Modulo richieste disattivato'].filter(Boolean).join(' · '),content);
        if(item.image){const img=el('img',undefined,content);img.alt='Grafica da approvare';img.src='data:image/jpeg;base64,'+item.image;}
        for(const variant of item.alternatives??[]){
          el('h4',variant.headline,content);el('p',variant.body,content);
        }
        const history=el('ol',undefined,content);
        for(const action of item.review)el('li',[labels[action.state],action.by,new Date(action.at).toLocaleString('it-IT'),action.note].filter(Boolean).join(' · '),history);
        for(const check of item.checks??[])el('p',check.label+' · '+(check.ready?'Completato':'Da completare'),content);
        if(business.editors.includes(company.role)){
          const publish=item.state==='approved'&&
            (settings().ownerPublishes?company.role==='owner':business.managers.includes(company.role));
          button(content,publish?'Vai alla pubblicazione':'Apri bozza',()=>openCampaign(item,publish));
        }
        if(item.state==='pending'&&business.approvers.includes(company.role)){
          const note=el('textarea',undefined,el('label','Commento della revisione',content));note.rows=2;note.maxLength=800;
          if(item.separateReviewerNeeded)el('p','Serve un approvatore diverso da chi ha inviato la bozza.',content);
          for(const [action,label] of [['approve','Approva versione'],['changes','Richiedi modifiche']]){
            if(action==='approve'&&item.separateReviewerNeeded)continue;
            button(content,label,async()=>{
            if(action==='changes'&&!note.value.trim())throw Error('Indica le modifiche richieste.');
            await api('aziende/'+company.id+'/revisioni/'+item.id,'POST',{action,note:note.value,version:item.updatedAt});
            if(workspace()?.id===company.id)await approvals();
              notice(action==='approve'?'Versione approvata.':'Modifiche richieste.');
            });
          }
        }
      });
    }
  }
  bind(get('more-approvals'),'click',()=>approvals(true));
  bind(get('approval-filter'),'change',()=>approvals());
  return {paint,portfolio,approvals,members};
}
