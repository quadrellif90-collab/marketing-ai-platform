import { readFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const {
  CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account,
  SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, PRODUCTION_URL
} = process.env;
if (![token,account,SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,PRODUCTION_URL].every(Boolean)) {
  throw Error('Missing deploy configuration');
}
if (!SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) throw Error('A publishable Supabase key is required');
const revision = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const target = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(account) + '/workers/scripts/studio55';
const metadata = {
  main_module:'worker.mjs', compatibility_date:'2025-01-01', keep_bindings:['plain_text','secret_text'],
  bindings:[
    ...Object.entries({SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,APP_REVISION:revision,STUDIO_PRIMARY_ORIGIN:new URL(PRODUCTION_URL).origin})
      .map(([name,text])=>({name,text,type:'plain_text'})),
    {name:'AI',type:'ai'}
  ],
  observability:{enabled:true,head_sampling_rate:0.1,redact_query_string:true}
};
const form = new FormData();
form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));
const names = (await readdir(new URL('../src/',import.meta.url))).filter(name=>name.endsWith('.mjs'));
for (const name of names) {
  const contents = await readFile(new URL('../src/' + name,import.meta.url));
  form.append(name,new Blob([contents],{type:'application/javascript+module'}),name);
}
async function cloudflare(path, method, body, headers = {}) {
  const response = await fetch(target + path,{
    method,body,headers:{Authorization:'Bearer ' + token,...headers},signal:AbortSignal.timeout(25000)
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw Error('Cloudflare request failed: ' + method + ' ' + response.status);
}

await cloudflare('','PUT',form);
await cloudflare('/subdomain','POST',JSON.stringify({enabled:true,previews_enabled:false}),{'content-type':'application/json'});
for (let attempt=0; attempt<12; attempt++) {
  await new Promise(resolve=>setTimeout(resolve,3000));
  try {
    const health = await fetch(new URL('/health',PRODUCTION_URL),{signal:AbortSignal.timeout(5000),cache:'no-store'});
    if (health.ok && (await health.json()).revision === revision) {
      console.log('Production revision verified: ' + revision);
      process.exit(0);
    }
  } catch {
    // Routes and the new deployment may need time to propagate.
  }
}
throw Error('Production did not return the requested revision');
