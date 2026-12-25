export function imageProviders() {
  const horde='https://aihorde.net/api/v2/generate/';
  const identity='Studio55:0.3:studio55';
  const acceptedModels=['SDXL 1.0','AlbedoBase XL (SDXL)','Juggernaut XL'];
  const mime={'/9j/':'image/jpeg','iVBOR':'image/png',UklGR:'image/webp'};
  const validID=value=>typeof value==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  function config({provider,key,model,demo}){
    if (provider==='horde') {
      if(!key&&!demo)throw Error('Inserisci il token gratuito AI Horde oppure autorizza la demo pubblica.');
      if(key&&!/^[a-zA-Z0-9_-]{10,80}$/.test(key))throw Error('Controlla il token AI Horde.');
      if(key==='0000000000'&&!demo)throw Error('Per usare il token anonimo autorizza la demo pubblica.');
      return {provider,key:key||'0000000000',model:acceptedModels.includes(model)?model:''};
    }
    if(provider==='localai') {
      if(!/^[a-zA-Z0-9._:/-]{1,100}$/.test(model))throw Error('Indica il nome del modello installato in LocalAI.');
      return {provider,model};
    }
    if(provider==='stable')return {provider};
    throw Error('Seleziona un motore per la foto.');
  }
  function decode(encoded) {
    if(typeof encoded!=='string'||encoded.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      throw Error('Il motore ha restituito un formato immagine non valido.');
    }
    const prefix=Object.keys(mime).find(value=>encoded.startsWith(value));
    if(!prefix)throw Error('Il motore non ha restituito un JPEG, PNG o WebP.');
    return new Blob([Uint8Array.from(atob(encoded),char=>char.charCodeAt(0))],{type:mime[prefix]});
  }
  async function send(url,{body,headers={},signal}={}) {
    const timeout=AbortSignal.timeout(url.startsWith(horde)?22000:600000);
    const response=await fetch(url,{
      method:body?'POST':'GET',credentials:'omit',redirect:'manual',
      headers:{...headers,...(body?{'content-type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,signal:signal?AbortSignal.any([signal,timeout]):timeout
    });
    if(response.status===401||response.status===403)throw Error('Il servizio ha rifiutato il token o la richiesta.');
    if(response.status===429)throw Error('Il servizio ha raggiunto il limite. Attendi prima di riprovare.');
    if(!response.ok)throw Object.assign(Error('Il servizio immagini non ha accettato la richiesta.'),{terminal:[404,410].includes(response.status)});
    return response.json();
  }
  async function start(prompt,settings,signal) {
    if(settings.provider==='horde') {
      const queued=await send(horde+'async',{headers:{apikey:settings.key,'Client-Agent':identity},signal,
        body:{prompt:prompt.replaceAll('###',' ')+'###watermark, logo, text',params:{n:1,width:512,height:512,steps:12},
          models:settings.model?[settings.model]:acceptedModels,r2:false,nsfw:false,censor_nsfw:true,shared:false,allow_downgrade:true}});
      if(!validID(queued?.id))throw Error('Il servizio non ha restituito un riferimento per la foto.');
      return {job:queued.id};
    }
    const result=settings.provider==='localai'
      ? await send('http://127.0.0.1:8080/v1/images/generations',{signal,body:{
        model:settings.model,prompt,n:1,size:'512x512',response_format:'b64_json'
      }})
      : await send('http://127.0.0.1:7860/sdapi/v1/txt2img',{signal,body:{
        prompt,negative_prompt:'text, watermark, logo, distorted objects',width:512,height:512,steps:12,batch_size:1
      }});
    return {image:decode(settings.provider==='localai'?result?.data?.[0]?.b64_json:result?.images?.[0])};
  }
  async function status(job,signal) {
    if(!validID(job))throw Error('Riferimento foto non valido.');
    const check=await send(horde+'check/'+job,{signal});
    if(check.faulted)throw Object.assign(Error('Il servizio immagini ha interrotto la generazione.'),{terminal:true});
    if(!check.done)return {position:Number(check.queue_position)||0};
    const result=await send(horde+'status/'+job,{signal});
    const generation=result?.generations?.find(item=>!item.censored && item.state==='ok');
    if(!generation)throw Object.assign(Error('Il servizio ha concluso la richiesta senza una foto utilizzabile.'),{terminal:true});
    return {image:decode(generation.img),model:generation.model};
  }
  return {config,start,status,validID};
}
