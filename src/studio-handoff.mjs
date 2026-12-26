import { canonicalOrigin } from './canonical.mjs';

const root = '/laboratorio/';
const clean = {'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const campaignId = '[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}';

export function studioHandoff(request,destination=canonicalOrigin) {
  const {pathname}=new URL(request.url);
  if (!['GET','HEAD'].includes(request.method)) return null;
  let target;
  if (pathname==='/' || pathname==='/studio' || pathname==='/studio/' || pathname===root.slice(0,-1)) target=root;
  const slug=/^\/p\/([a-z0-9][a-z0-9-]{2,28})\/?$/.exec(pathname)?.[1];
  if (slug) target=root+'p/'+slug;
  const campaign=new RegExp('^/media/(?:campagne|campaigns)/('+campaignId+')\\.jpg$','i').exec(pathname)?.[1];
  if (campaign) target=root+'campagna/'+campaign+'/immagine.jpg';
  if (!target) return null;
  return new Response(null,{status:302,headers:{...clean,location:new URL(target,destination).href}});
}

export function retiredServiceWorker(path) {
  if (path!=='/sw.js') return null;
  return new Response(`
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const key of await caches.keys()) if (key.startsWith('marketing-studio-shell-')) await caches.delete(key);
  await self.clients.claim();
  await self.registration.unregister();
})()));
`,{headers:{...clean,'content-type':'application/javascript; charset=utf-8'}});
}
