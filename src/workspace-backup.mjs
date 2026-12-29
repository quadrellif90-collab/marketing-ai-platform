export function workspaceBackup(sourceConfig,profileConfig) {
  const format='studio55-workspace-backup-v1';
  const maxBytes=24_000_000;
  const maxFile=Math.ceil((maxBytes+16)/3)*4+512;
  const editorial={tasks:120,content_assets:120,prompts:100};
  const encoder=new TextEncoder();
  const safeId=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(value);
  const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const text=(value,max)=>typeof value==='string'&&value.length<=max;
  const block=(items,max,valid)=>Array.isArray(items)&&items.length<=max&&items.every(valid);

  function validate(data) {
    const valid=data&&safeId(data.workspaceId)&&text(data.name,80)&&data.name.trim()&&
      text(data.createdAt,24)&&Number.isFinite(Date.parse(data.createdAt))&&
      block(data.catalog,1000,row=>row&&text(row.name,160)&&row.name.trim()&&Number.isSafeInteger(row.price)&&row.price>=0&&row.price<=999999999&&
        (row.conditions===undefined||text(row.conditions,500))&&
        [row.validFrom,row.validUntil].every(value=>value===undefined||typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)))&&
      block(data.campaigns,500,row=>row&&safeId(row.id)&&text(row.title,120)&&row.title.trim()&&
        (!row.input||object(row.input))&&(!row.profileId||safeId(row.profileId))&&text(row.copy,20000)&&text(row.image,350000)&&
        (!row.image||/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(row.image))&&
        (row.motion===undefined||object(row.motion)&&['reel','story'].includes(row.motion.template)&&
          Number.isInteger(row.motion.duration)&&row.motion.duration>=5&&row.motion.duration<=15))&&
      object(data.archive)&&Object.entries(editorial).every(([kind,max])=>
        block(data.archive[kind],max,row=>row&&safeId(row.id)&&text(row.title,200)&&row.title.trim()&&text(row.body,20000)));
    if(!valid)throw Error('Il contenuto del backup non è compatibile con Studio55.');
    for(const rows of [data.campaigns,...Object.keys(editorial).map(kind=>data.archive[kind])])
      if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('Il backup contiene identificativi duplicati.');
    if(data.settings!==undefined){
      if(!object(data.settings)||Object.keys(data.settings).some(key=>!['brand','business','inspiration','profiles'].includes(key)||(key==='profiles'?!Array.isArray(data.settings[key]):!object(data.settings[key]))))
        throw Error('Le impostazioni del backup non sono valide.');
      if(data.settings.brand)brand(data.settings.brand);
      if(data.settings.inspiration)sourceConfig(data.settings.inspiration);
      if(data.settings.profiles)profileConfig(data.settings.profiles);
    }
    return data;
  }

  function brand(input,previous={}) {
    const result={...previous};
    for(const [name,max] of Object.entries({tone:160,audience:160,avoid:320,decisions:650})) {
      result[name]=typeof input[name]==='string'?input[name].trim().slice(0,max):'';
    }
    for(const name of ['background','accent']){
      if(typeof input[name]!=='string'||!/^#[0-9a-f]{6}$/i.test(input[name]))throw Error('Controlla i colori.');
      result[name]=input[name];
    }
    for(const [name,max] of [['logo',30000],['approvedPhoto',130000]]){
      if(!Object.hasOwn(input,name))continue;
      const value=input[name];
      if(!text(value,max)||(value&&!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value)))
        throw Error('Immagine aziendale non valida.');
      result[name]=value;
    }
    return result;
  }

  function settingsPlan(current,saved,config) {
    const plan={add:{},same:[],conflicts:[]};
    for(const [key,normalize] of [['brand',brand],['business',config],['inspiration',sourceConfig],['profiles',profileConfig]]){
      if(!Object.hasOwn(saved,key))continue;
      const value=normalize(saved[key]);
      if(!current[key]||key==='profiles'&&!current[key].length)plan.add[key]=value;
      else {
        const previous=normalize(current[key]);
        if(key==='inspiration'&&!previous.links.length&&
          ![previous.brief,previous.visual,previous.layout,previous.background,previous.accent].some(Boolean)){
          plan.add[key]=value;continue;
        }
        const equal=key==='brand'
          ? Object.keys({...previous,...value}).every(field=>(previous[field]??'')===(value[field]??''))
          : JSON.stringify(previous)===JSON.stringify(value);
        (equal?plan.same:plan.conflicts).push(key);
      }
    }
    return plan;
  }

  function build(company,campaigns,config) {
    return validate({
      workspaceId:company.id,name:company.name,createdAt:new Date().toISOString(),
      ...((company.brand||company.business||company.inspiration||company.profiles?.length)?{settings:{
        ...(company.brand?{brand:brand(company.brand)}:{}),
        ...(company.business?{business:config(company.business)}:{}),
        ...(company.inspiration?{inspiration:sourceConfig(company.inspiration)}:{}),
        ...(company.profiles?.length?{profiles:profileConfig(company.profiles)}:{})
      }}:{}),
      catalog:(company.catalog??[]).map(({name,price,conditions,validFrom,validUntil})=>({name,price,conditions,validFrom,validUntil})),
      campaigns:campaigns.map(({id,title,input,copy,image,mode,legacy,booking,compare,launch,creative,motion,profileId})=>({
        id,title,input,copy:copy??legacy?.body??'',image:image??'',mode,booking,compare,
        ...(creative?{creative}:{}),...(motion?{motion}:{}),...(profileId?{profileId}:{}),
        ...(launch?.checks?.length?{launch:{checks:launch.checks}}:{})
      })),
      archive:Object.fromEntries(Object.keys(editorial).map(kind=>[kind,(company.archive?.[kind]??[]).map(row=>({
        id:row.id,title:row.title??row.name,body:row.body??row.description??row.template??row.content??'',
        ...(kind==='tasks'?{completed:row.completed===true}:{})
      }))]))
    });
  }

  function asBase64(bytes) {
    let binary='';
    for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(binary);
  }

  function decode(value) {
    return Uint8Array.from(atob(value),character=>character.charCodeAt(0));
  }

  async function key(passphrase,salt,usage) {
    if(typeof passphrase!=='string'||passphrase.length<12||passphrase.length>256)
      throw Error('Usa una passphrase da 12 a 256 caratteri.');
    const base=await crypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,[usage]);
  }

  async function encrypt(data,passphrase) {
    const payload=encoder.encode(JSON.stringify(validate(data)));
    if(payload.length>maxBytes)throw Error('Il contenuto supera 24 MB. Nessun backup parziale è stato scaricato.');
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const secret=await key(passphrase,salt,'encrypt');
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(format)},secret,payload);
    return JSON.stringify({format,salt:asBase64(salt),iv:asBase64(iv),cipher:asBase64(new Uint8Array(cipher))});
  }

  async function decrypt(file,passphrase) {
    if(!file?.size||file.size>maxFile)throw Error('Scegli un file .studio55 di massimo 32 MB.');
    let envelope,salt,iv,cipher;
    try {
      envelope=JSON.parse(await file.text());
      if(envelope.format!==format||envelope.salt?.length!==24||envelope.iv?.length!==16||
        typeof envelope.cipher!=='string'||envelope.cipher.length>maxFile-512)throw Error();
      salt=decode(envelope.salt);iv=decode(envelope.iv);cipher=decode(envelope.cipher);
      if(salt.length!==16||iv.length!==12||cipher.length<17||cipher.length>maxBytes+16)throw Error();
    } catch {throw Error('Il file non è un backup cifrato di Studio55.');}
    const secret=await key(passphrase,salt,'decrypt');
    let payload;
    try {payload=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(format)},secret,cipher);}
    catch {throw Error('Passphrase errata o file alterato.');}
    return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(payload)));
  }

  async function restoredId(target,source,kind,id) {
    const digest=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify([target,source,kind,id])));
    return 'copy-'+Array.from(new Uint8Array(digest).slice(0,15),byte=>byte.toString(16).padStart(2,'0')).join('');
  }

  return {build,encrypt,decrypt,restoredId,brand,settingsPlan};
}
