export function brandSources() {
  const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  function publicURL(value) {
    const input=clean(value,1501);
    if(!input||input.length>1500)throw Error('Inserisci un indirizzo HTTPS pubblico valido.');
    const url=new URL(input);
    if(url.protocol!=='https:'||url.port||url.username||url.password||
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])$/i.test(url.hostname)||
      /\.(?:local|internal|localhost|test|invalid|example|home|lan|onion)$/i.test(url.hostname))
      throw Error('Inserisci un indirizzo HTTPS pubblico valido.');
    if([...url.searchParams.keys()].some(key=>/token|secret|password|signature|api.?key|session/i.test(key)))
      throw Error('Usa un collegamento pubblico privo di credenziali.');
    url.hash='';
    return url;
  }
  function urlKey(value) {
    const url=publicURL(value);
    return url.origin+url.pathname+(url.search||'');
  }
  function config(input={}) {
    const seen=new Set(), links=[];
    for(const entry of (Array.isArray(input.links)?input.links:[]).slice(0,12)){
      const url=urlKey(entry?.url);
      if(seen.has(url))continue;
      links.push({url,label:clean(entry.label,80)||new URL(url).hostname});
      seen.add(url);
    }
    const layout=['cover','editorial','product','poster'].includes(input.layout)?input.layout:'';
    const color=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?value.toLowerCase():'';
    return {links,brief:clean(input.brief,1200),visual:clean(input.visual,650),layout,
      background:color(input.background),accent:color(input.accent)};
  }
  return {publicURL,urlKey,config};
}
