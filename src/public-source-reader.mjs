import { resolve4 } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import { brandSources } from './brand-sources.mjs';

const sources=brandSources();
const maxBytes=1_000_000;
const entityMap={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
const plain=(text,max=320)=>String(text??'').replace(/<[^>]*>/g,' ').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(original,entity)=>{
  if(entity[0]!=='#')return entityMap[entity.toLowerCase()]??original;
  const cp=entity[1].toLowerCase()==='x'?parseInt(entity.slice(2),16):Number(entity.slice(1));
  return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):'';
}).replace(/\s+/g,' ').trim().slice(0,max);
const attributes=value=>Object.fromEntries(Array.from(value.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g),m=>[m[1].toLowerCase(),m[2]??m[3]??m[4]]));

export function publicIPv4(ip) {
  if(isIP(ip)!==4)return false;
  const [a,b,c]=ip.split('.').map(Number);
  return a>0&&a<224&&![10,127].includes(a)&&
    !(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&
    !(a===192&&(b===168||b===0||b===88&&c===99))&&!(a===198&&(b===18||b===19||b===51&&c===100))&&
    !(a===203&&b===0&&c===113);
}
function getPage(url,address,signal) {
  return new Promise((resolve,reject)=>{
    const req=request(url,{agent:false,family:4,signal,lookup(_host,options,callback){
      if(options.all)callback(null,[{address,family:4}]);else callback(null,address,4);
    },headers:{accept:'text/html, application/xhtml+xml', 'accept-encoding':'identity','user-agent':'Studio55 Public Source Preview/1.0'}},res=>{
      if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location){
        res.destroy();resolve({location:res.headers.location});return;
      }
      if(res.statusCode!==200||!/^text\/html\b|^application\/xhtml\+xml\b/i.test(res.headers['content-type']??'')){
        res.destroy();reject(Error('La fonte non fornisce una pagina pubblica leggibile. Aprila e aggiungi una nota.'));return;
      }
      const chunks=[];let total=0;
      res.on('data',chunk=>{
        total+=chunk.length;
        if(total>maxBytes){resolve({html:Buffer.concat(chunks).toString('utf8')});res.destroy();return;}
        chunks.push(chunk);
      });
      res.on('end',()=>resolve({html:Buffer.concat(chunks).toString('utf8')}));
      res.on('error',reject);res.on('aborted',()=>reject(Error('La lettura della fonte è stata interrotta.')));
    });
    req.on('error',reject);req.end();
  });
}

export function extractSource(html,url) {
  const meta=new Map();
  for(const [tag] of html.matchAll(/<meta\b[^>]*>/gi)){
    const row=attributes(tag),key=row.property??row.name;
    if(key&&row.content&&!meta.has(key.toLowerCase()))meta.set(key.toLowerCase(),row.content);
  }
  const linktree=url.hostname==='linktr.ee'||url.hostname==='www.linktr.ee';
  const title=plain(meta.get('og:title')??html.match(/<title\b[^>]*>([^]*?)<\/title>/i)?.[1],160)||url.hostname;
  const summary=plain(meta.get('og:description')??meta.get('description'),420);
  const links=[];
  const seen=new Set();
  function add(raw,label) {
    try {
      const target=sources.publicURL(plain(raw,1500));
      if(target.origin===url.origin&&target.pathname===url.pathname||seen.has(target.href)||links.length>=10)return;
      seen.add(target.href);links.push({url:target.href,label:plain(label,80)||target.hostname});
    } catch { /* Skip non-web destinations. */ }
  }
  const headings=[];
  const names=new Set();
  const body=html.replace(/<(script|style|template|noscript)\b[^>]*>[^]*?<\/\1>/gi,'');
  for(const [,value] of body.matchAll(/<h[12]\b[^>]*>([^]*?)<\/h[12]>/gi)){
    const name=plain(value,120);
    if(name&&!names.has(name)&&headings.length<6){headings.push(name);names.add(name);}
  }
  if(linktree){
    try {
      const next=html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([^]*?)<\/script>/i)?.[1];
      const data=JSON.parse(next).props?.pageProps;
      const groups=[data?.links,data?.account?.links,data?.data?.links];
      for(const row of groups.find(Array.isArray)??[])if(row?.url)add(row.url,row.title);
    }catch{ /* Linked pages can still be found in the accessible HTML. */ }
    if(!links.length)for(const [,tag,value] of body.matchAll(/<a\b([^>]*)>([^]*?)<\/a>/gi)){
      const row=attributes(tag);
      if(row.href?.startsWith('https://')&&!row.href.includes('linktr.ee/'))add(row.href,row['aria-label']||value);
    }
  }
  if(!linktree)for(const [,tag,value] of body.matchAll(/<a\b([^>]*)>([^]*?)<\/a>/gi)){
    const row=attributes(tag),label=plain(row['aria-label']||value,80);
    if(!row.href||!label)continue;
    try {
      const target=new URL(plain(row.href,1500),url);
      const social=/(?:^|\.)(facebook\.com|instagram\.com|youtube\.com|tiktok\.com|linkedin\.com|linktr\.ee|wa\.me)$/i.test(target.hostname);
      const editorial=target.origin===url.origin&&/servizi|menu|catalogo|chi siamo|about|prenota|portfolio|prodotti/i.test(label);
      if(social||editorial)add(target.href,label);
    }catch{ /* Ignore invalid targets. */ }
  }
  const tint=plain(meta.get('theme-color'),12);
  const product=meta.get('og:type')==='product'||/"@type"\s*:\s*"Product"/i.test(html);
  const layout=product?'product':linktree?'editorial':meta.has('og:image')?'cover':headings.length?'editorial':'';
  const labels=[title,...headings,...links.map(link=>link.label)].join(' ');
  const destinations=links.map(link=>new URL(link.url).hostname);
  const prompts=[
    [/(prenot|booking|appuntament)/i.test(labels),'Storia con un solo invito a verificare disponibilità e prenotare.'],
    [destinations.includes('wa.me')||/whatsapp/i.test(labels),'Post con un invito alla conversazione su WhatsApp e una domanda iniziale utile.'],
    [/(dove siamo|come arrivare|indicazioni|maps)/i.test(labels),'Storia «Come arrivare» con indicazioni confermate dall’azienda.'],
    [/(men[uù]|piatt[io]|ristorante)/i.test(labels),'Carosello che presenta la proposta del menu e invita a chiedere un tavolo.'],
    [product||/(catalogo|negozio|prodotto|shop)/i.test(labels),'Vetrina con foto autorizzata, caratteristiche verificate e modalità di acquisto.'],
    [/(recension|review)/i.test(labels),'Sezione che invita a consultare le recensioni originali presso la fonte.']
  ];
  const ideas=prompts.filter(([found])=>found).slice(0,4).map(([,idea])=>idea);
  if(!ideas.length&&headings.length)ideas.push('Carosello che presenta i servizi descritti dalla pagina e invita a chiedere informazioni.');
  return {url:url.href,title,summary,headings,links,layout,ideas,
    ...(/^#[a-f\d]{6}$/i.test(tint)?{background:tint}:{})};
}

export function extractCatalogText(html) {
  return html.replace(/<(head|script|style|template|noscript|nav|footer)\b[^>]*>[^]*?<\/\1>/gi,'')
    .replace(/<\/(?:td|th)>/gi,' | ')
    .split(/<\/?(?:tr|br|div|p|li|h[1-6]|section|article)\b[^>]*>/gi)
    .map(line=>plain(line,650)).filter(Boolean).join('\n').slice(0,36000);
}

export async function inspectPublicSource(value,extract=extractSource) {
  let url=sources.publicURL(value);
  const signal=AbortSignal.timeout(8500);
  for(let redirects=0;redirects<4;redirects++){
    const results=await Promise.race([resolve4(url.hostname),new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))]);
    if(!results.length||results.some(address=>!publicIPv4(address)))throw Error('La fonte deve avere un indirizzo Internet pubblico.');
    const response=await getPage(url,results[0],signal);
    if(!response.location)return extract(response.html,url);
    url=sources.publicURL(new URL(response.location,url).href);
  }
  throw Error('La fonte ha troppi reindirizzamenti. Usa il collegamento finale.');
}
