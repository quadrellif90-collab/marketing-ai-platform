import { offlineStudio } from './offline.mjs';

const path='/recupero-offline';
const headers={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff',
  'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};

function recover(offlineStudio) {
  const store=offlineStudio();
  const form=document.querySelector('form');
  const companies=document.querySelector('select');
  const notice=document.querySelector('output');
  let vault;
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    document.querySelector('#downloads').hidden=true;
    try {
      vault=await store.get(form.email.value,form.passphrase.value);
      form.passphrase.value='';
      const data=vault.current();
      companies.replaceChildren(...data.workspaces.filter(item=>data.snapshots[item.id]).map(item=>new Option(item.name,item.id)));
      document.querySelector('#downloads').hidden=!companies.options.length;
      notice.textContent=companies.options.length?'Copia locale sbloccata.':'Nessuna azienda nella copia offline.';
    } catch (error) {
      vault=null;
      notice.textContent=error.message;
    }
  });
  document.querySelector('#export').addEventListener('click',()=>{
    const data=vault.current();
    const id=companies.value;
    const queued=data.queue.filter(item=>item.target===id);
    const changed=entity=>data.snapshots[id][entity]?.filter(row=>queued.some(item=>item.entity===entity&&item.record_id===row.id))??[];
    const payload={format:'studio55-recupero-offline-v1',workspaceId:id,
      campaigns:changed('campaigns'),catalog:changed('catalog_items'),
      archive:{tasks:changed('roadmap_tasks'),content_assets:changed('content_assets'),prompts:changed('prompts')},queued};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='studio55-recupero-offline.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
    notice.textContent=queued.length+' modifiche locali esportate. Apri Studio55 per rivederle.';
  });
}

export function offlineRecovery(pathname) {
  if (pathname===path+'.js') return new Response(`(${recover.toString()})(${offlineStudio.toString()});`,
    {headers:{...headers,'content-type':'application/javascript; charset=utf-8'}});
  if (pathname===path+'.css') return new Response('body{font:1rem/1.5 system-ui;color:#122b48;background:#f6f3eb;margin:2rem auto;padding:0 1rem;max-width:40rem}input,button,select{font:inherit;padding:.45rem;margin:.5rem 0}label{display:block}input{display:block;max-width:90%}output{display:block;margin:1rem 0}',
    {headers:{...headers,'content-type':'text/css; charset=utf-8'}});
  if (pathname!==path) return null;
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Recupero offline · Studio55</title><link rel="stylesheet" href="${path}.css"><main><h1>Recupera le modifiche offline</h1><p>Apri questa pagina sul dispositivo e sul profilo browser con cui hai preparato la copia.</p><form><label>Email<input name="email" type="email" required></label><label>Passphrase della copia offline<input name="passphrase" type="password" required></label><button>Sblocca copia</button></form><section id="downloads" hidden><label>Azienda <select></select></label><button id="export">Scarica modifiche locali</button></section><output role="status"></output><a href="https://studio55.fra.appwrite.run/laboratorio/">Apri Studio55 su Appwrite</a></main><script src="${path}.js" defer></script></html>`,
    {headers:{...headers,'content-type':'text/html; charset=utf-8'}});
}
