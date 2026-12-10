import { creativePath } from './creative.mjs';
import { studioBrand } from './branding.mjs';
import { studioFrameStyles } from './studio-frame-styles.mjs';

const documentPolicy = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";

export const appStyles = `
:root{color-scheme:light;--text:#172537;--muted:#4e6272;--accent:#086664;--line:#cbd9df;font:16px/1.5 system-ui,sans-serif}
*{box-sizing:border-box}body{margin:0;background:#f2f6f7;color:var(--text)}
main{max-width:72rem;margin:auto;padding:clamp(1rem,4vw,2.5rem)}
header{background:#122c42;color:white;border-radius:1rem;padding:clamp(1.25rem,5vw,3rem);margin-bottom:1.5rem}
header p{color:#d6e5ec;margin:0}h1{font-size:clamp(1.75rem,5vw,3rem);line-height:1.15;margin:0 0 .75rem}
h2,h3{line-height:1.25}article,form{background:white;border:1px solid var(--line);border-radius:.75rem;padding:1rem;margin:1rem 0}
article form{margin-bottom:0}.field{margin:.75rem 0}label{display:block;font-weight:600}
input,select,textarea,button{font:inherit;padding:.6rem .75rem;border:1px solid #8398a4;border-radius:.5rem;max-width:100%;min-height:44px}
input,select,textarea{width:100%;margin-top:.25rem;color:var(--text);background:white}
textarea{min-height:6rem}button{background:var(--accent);color:white;border-color:transparent;cursor:pointer;margin:.25rem .5rem .25rem 0}
button:disabled{opacity:.55;cursor:default}:focus-visible{outline:3px solid #006a97;outline-offset:3px}
nav{display:flex;flex-wrap:wrap;gap:.5rem;margin:.75rem 0}nav button[aria-current]{background:#122c42}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;color:var(--muted)}
@media print{body{background:white}main{padding:0}header,nav,button,form,#message{display:none!important}article{break-inside:avoid;border:0;padding:0}}
a{color:var(--accent);text-underline-offset:.2em}#message{font-weight:600}p{overflow-wrap:anywhere}.studio-address-notice{margin:0;padding:.65rem 1rem;background:#fff3d5;color:#2d230c}.campaign-copy{white-space:pre-wrap}

.studio{--studio-ink:#172a58;--studio-blue:#1638b8;color:var(--studio-ink);padding-block:1rem}
.studio-intro{padding:1.2rem;background:#e8efff;border:1px solid #cbd9ff;border-radius:.75rem}
.studio-intro h4{margin:0;font-size:clamp(1.3rem,3vw,2rem)}
.studio-intro p{margin:.65rem 0 0}
.studio-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1rem;align-items:start}
.studio-grid article{margin-block:1rem 0}
.studio h4,.studio h5{margin-block:.65rem}
.studio h5{font-size:1.1rem}
.studio-grid ul{padding-inline-start:1.15rem}
.studio-grid li{margin-block:.35rem}
.creative-preview{display:block;width:min(100%,25rem);height:auto;margin-block:1rem;border-radius:.5rem}.studio-canvas{display:block;width:min(100%,25rem);height:auto;margin:1.25rem 0;border-radius:.5rem}
.studio button{background:var(--studio-blue)}
.studio nav button[aria-current]{background:var(--studio-ink)}
input.integration-check{width:1.15rem;min-height:0;height:1.15rem;margin:.5rem .65rem .5rem 0;vertical-align:middle;accent-color:#255be6}
${studioFrameStyles}
`;

function html(title, content, assets, responseHeaders, policy = documentPolicy, status = 200) {
  return new Response(`<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/style.css">${assets}</head><body><main>${content}</main></body></html>`, {
    status,
    headers: {...responseHeaders, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': policy}
  });
}

export function appShell(supabaseUrl, headers, {canonical,legacy=false} = {}) {
  const {name,subtitle} = studioBrand;
  const origin = supabaseUrl ? new URL(supabaseUrl).origin : '';
  const canonicalLink = canonical ? `<link rel="canonical" href="${escape(canonical)}">` : '';
  const notice = legacy && canonical ? `<p class="studio-address-notice">Il nuovo indirizzo di Studio55 è disponibile. <a href="${escape(canonical)}">Apri Studio55</a></p>` : '';
  return html(name+' · '+subtitle, `${notice}<header><h1>${name}</h1><p>${subtitle}</p></header><div id="app">Caricamento…</div><p id="message" role="status"></p><noscript>Attiva JavaScript per accedere all’amministrazione.</noscript>`,
    canonicalLink+`<meta name="application-name" content="${name}"><meta name="theme-color" content="#122c42"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png"><script src="/app.js" defer></script>`,
    headers, `${documentPolicy.replace("img-src 'self'","img-src 'self' data:")}; connect-src 'self' ${origin} http://localhost:11434 http://127.0.0.1:11434`);
}

const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);

export async function publicPage(slug, env, headers, canonical) {
  const query = new URLSearchParams({workspace_slug: `eq.${slug}`, select: 'id,title,body,has_creative', order: 'starts_at.desc.nullslast,id.asc', limit: '100'});
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/public_campaigns?${query}`, {
    headers: {apikey: env.SUPABASE_PUBLISHABLE_KEY}, signal: AbortSignal.timeout(6000)
  });
  if (!response.ok) throw Error('Public campaign read failed');
  const campaigns = await response.json();
  const content = campaigns.map(({id,title,body,has_creative}) => `<article id="campagna-${escape(id ?? '')}"><h2>${escape(title)}</h2>${has_creative ? `<img class="creative-preview" src="${escape(creativePath(id))}" alt="${escape(title)}" loading="lazy">` : ''}<p class="campaign-copy">${escape(body)}</p></article>`).join('');
  return html('Campagne attive · '+studioBrand.name, `<header><p>${studioBrand.name} · ${studioBrand.subtitle}</p><h1>Campagne attive</h1></header>${content || '<p>Nessuna campagna attiva.</p>'}`,
    canonical ? `<link rel="canonical" href="${escape(canonical)}">` : '', headers);
}

const manifest = {
  id:'/', name:studioBrand.name, short_name:studioBrand.name, description:studioBrand.subtitle, start_url:'/', scope:'/',
  lang:'it', display:'standalone', theme_color:'#122c42', background_color:'#f2f6f7',
  icons:[192,512].map(size=>({src:`/icon-${size}.png`, sizes:`${size}x${size}`, type:'image/png', purpose:'any maskable'}))
};

function serviceWorker(revision) {
  return `
const cacheName = ${JSON.stringify('marketing-studio-shell-'+revision)};
const shell = ['/', '/studio', '/app.js', '/style.css', '/config', '/manifest.webmanifest','/icon-192.png','/icon-512.png'];
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('marketing-studio-shell-') && key!==cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method!=='GET' || url.origin!==self.location.origin ||
      !shell.includes(url.pathname) || (event.request.mode==='navigate' && !['/','/studio'].includes(url.pathname))) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(url.pathname);
    if (cached) return cached;
    try { return await fetch(event.request); }
    catch {
      return new Response('Connessione assente. Apri lo Studio online per preparare questo dispositivo.',{status:503});
    }
  })());
});
`;
}

const icons = {
  192: 'iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAADdvvtQAAABwklEQVR42u3aMQ2AMBRF0WpAByowhEWEYKMDTOwskC68lpNcBc1Zmv/KNC9Sc8UTCCABJIAEkASQABJAAkgCSAAJIAEkASSABJAAkgASQAJIAAkgCSABJIAEkASQABJAAkgCSAAJIAEkASSABJAAEkASQAJIAAkgCSABJIAEkASQABJAAkgCSAAJIAEkASSABJAAEkASQALooXoe4wUQQAABBBBAAAEEEEAAAQQQQAABBBBAAAEEEEAAuYUJIAEkgCSABJAAEkACSAJIAAkgASQBJIAEkACSABJAAkgAGdUb1QMEEEAAAQQQQAABBBBAAAEEEEAAAQQQQAABBBBAAkgASQAJIAEkgCSABJAAEkASQAJIAAkgASQB1HHrvt0CSI10emEEULqecEM20R/3Rk+yIYD60BNrCCCAAPqHnkxDAAEEEEAAAQQQQAABBBBAvvEAAQQQQE4ZCrmkOqbKnEMGZQAJIAEkgCSABJAAEkACSAJIAAkgASQBJIAEkACSABJAAkgASQAJIAEkgASQVxBAAkgACSAJIAEkgASQBJAAEkACSAJIAAkgASQBJIAEkAASQBJAAkgACSAJIAEkgDRuFzHAxa0HNPn8AAAAAElFTkSuQmCC',
  512: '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',
};

export function pwaAsset(path, revision = 'local') {
  const cache = {'cache-control':'no-cache','x-content-type-options':'nosniff'};
  if (path === '/manifest.webmanifest') {
    return new Response(JSON.stringify(manifest), {headers:{...cache,'content-type':'application/manifest+json'}});
  }
  if (path === '/sw.js') {
    return new Response(serviceWorker(revision), {headers:{...cache,'content-type':'application/javascript; charset=utf-8'}});
  }
  const size = /^\/icon-(192|512)\.png$/.exec(path)?.[1];
  if (size) return new Response(Uint8Array.from(atob(icons[size]), char=>char.charCodeAt(0)), {headers:{...cache,'content-type':'image/png'}});
}
