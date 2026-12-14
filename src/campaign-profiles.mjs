export function campaignProfiles(sourceConfig) {
  const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const validID=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(value);
  function normalize(id,data,previous={}) {
    const name=clean(data.name,80);
    if(!validID(id)||!name)throw Error('Indica un nome valido per il profilo.');
    const brand={};
    for(const [key,max] of Object.entries({tone:160,audience:160,avoid:320,decisions:650})){
      const text=clean(data[key],max);
      if(text)brand[key]=text;
    }
    for(const key of ['background','accent']){
      if(!data[key])continue;
      if(typeof data[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(data[key]))throw Error('Usa un colore esadecimale a sei cifre.');
      brand[key]=data[key];
    }
    for(const [key,max] of [['logo',24000],['approvedPhoto',60000]]){
      const asset=Object.hasOwn(data,key)?data[key]:(previous.brand?.[key]??'');
      if(typeof asset!=='string'||asset.length>max||(asset&&!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(asset)))
        throw Error('Scegli un’immagine di profilo più leggera.');
      if(asset)brand[key]=asset;
    }
    const inspiration=sourceConfig({...data,links:Array.isArray(data.links)?data.links:[]});
    const action=clean(data.action,70);
    return {id,name,brand,inspiration,...(action?{action}:{}),
      ...((data.publicPage??previous.publicPage)===true?{publicPage:true}:{}),
      ...(data.ownCatalog===true?{catalog:previous.catalog??[]}:{})};
  }
  function find(company,id) {
    return id?company?.profiles?.find(profile=>profile.id===id)??null:null;
  }
  function catalog(company,id) {
    return find(company,id)?.catalog??company?.catalog??[];
  }
  function effective(company,id) {
    const profile=find(company,id);
    if(!profile)return company;
    const base=company.inspiration??{};
    const own=profile.inspiration??{};
    return {...company,name:profile.name,brand:{...company.brand,...profile.brand},
      inspiration:{...base,...Object.fromEntries(Object.entries(own).filter(([,value])=>Array.isArray(value)?value.length:Boolean(value)))},
      action:profile.action,profileId:profile.id};
  }
  function catalogForWrite(company,id) {
    const profile=find(company,id);
    if(id&&!profile)throw Error('Profilo non disponibile.');
    return profile?.catalog!==undefined?profile:null;
  }
  function portable(items) {
    if(!Array.isArray(items)||items.length>8)throw Error('Puoi ripristinare fino a otto profili.');
    const seen=new Set();
    return items.map(item=>{
      if(!item||seen.has(item.id))throw Error('Profilo del backup non valido.');
      seen.add(item.id);
      const catalog=Array.isArray(item.catalog)?item.catalog.map(rate=>{
        const name=clean(rate?.name,160);
        if(!name||!Number.isSafeInteger(rate?.price)||rate.price<0||rate.price>999999999)
          throw Error('Una voce del profilo non è valida.');
        const optionalDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:undefined;
        const conditions=clean(rate.conditions,500);
        const validFrom=optionalDate(rate.validFrom),validUntil=optionalDate(rate.validUntil);
        if(validFrom&&validUntil&&validFrom>validUntil)throw Error('Le date di una voce del profilo non sono valide.');
        return {name,price:rate.price,...(conditions?{conditions}:{}),...(validFrom?{validFrom}:{}),...(validUntil?{validUntil}:{})};
      }):undefined;
      if(catalog&&catalog.length>120)throw Error('Il listino del profilo supporta fino a 120 voci.');
      const profile=normalize(item.id,{...item.brand,name:item.name,action:item.action,ownCatalog:Boolean(catalog)},{catalog});
      return {...profile,inspiration:sourceConfig(item.inspiration??{})};
    });
  }
  return {normalize,find,catalog,effective,catalogForWrite,portable,validID};
}
