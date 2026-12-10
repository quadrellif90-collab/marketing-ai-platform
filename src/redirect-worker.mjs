import { retiredServiceWorker, studioHandoff } from './studio-handoff.mjs';
import { offlineRecovery } from './recover-offline.mjs';

export default {
  fetch(request,env) {
    const {pathname}=new URL(request.url);
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
    if (pathname==='/health') return Response.json({status:'ok',role:'redirect',revision:env.APP_REVISION??'local'},
      {headers:{'cache-control':'no-store'}});
    const target=pathname==='/laboratorio/' ? new Request(new URL('/studio',request.url),{method:request.method}) : request;
    return studioHandoff(target) ?? offlineRecovery(pathname) ?? retiredServiceWorker(pathname) ?? new Response(null,{status:404});
  }
};
