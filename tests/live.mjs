import assert from 'node:assert/strict';

const {E2E_URL, E2E_EMAIL, E2E_PASSWORD, E2E_WORKSPACE, E2E_VERIFY_CLOUDFLARE_AI} = process.env;
if (!E2E_URL || !E2E_EMAIL || !E2E_PASSWORD || !E2E_WORKSPACE?.startsWith('qa-')) {
  throw Error('Set the live endpoint, dedicated QA credentials, and a qa- workspace slug.');
}
const live = new URL(E2E_URL);
const request = (base,path,init) => fetch(new URL(path,base),{signal:AbortSignal.timeout(25000),cache:'no-store',...init});
async function checked(response, title) {
  if (!response.ok) throw Error(title + ' failed with HTTP ' + response.status);
  return response;
}
const health = await (await checked(await request(live,'/health'),'Health')).json();
assert.equal(health.status,'ok');
assert.match(health.revision,/^[0-9a-f]{40}$/);
const app = await (await checked(await request(live,'/'),'Dashboard')).text();
assert.match(app,/manifest.webmanifest/);
const manifest = await (await checked(await request(live,'/manifest.webmanifest'),'Manifest')).json();
assert.equal(manifest.display,'standalone');
assert.equal((await request(live,'/mcp',{method:'POST',body:'{}'})).status,401);

const config = await (await checked(await request(live,'/config'),'Supabase config')).json();
assert(config.key.startsWith('sb_publishable_'));
const db = new URL(config.url);
const auth = await checked(await request(db,'/auth/v1/token?grant_type=password',{
  method:'POST',headers:{apikey:config.key,'content-type':'application/json'},
  body:JSON.stringify({email:E2E_EMAIL,password:E2E_PASSWORD})
}),'Supabase sign-in');
const session = await auth.json();
const headers = {Authorization:'Bearer ' + session.access_token,apikey:config.key,'content-type':'application/json',Prefer:'return=representation'};
const jsonRequest = (base,path,method,data) => request(base,path,{
  method,headers,body:data === undefined ? undefined : JSON.stringify(data)
});
const rest = async (path, method, data) =>
  (await checked(await jsonRequest(db,'/rest/v1/' + path,method,data),path.split('?')[0])).json();
const [workspace] = await rest('workspaces','POST',{name:'QA release verification',slug:E2E_WORKSPACE,sector:'Turismo'});
assert.equal(await rest('rpc/workspace_access','POST',{target:workspace.id}),'owner');
const [contact] = await rest('contacts','POST',{name:'Contatto sintetico',workspace_id:workspace.id});
await rest('consent_events','POST',{
  workspace_id:workspace.id,contact_id:contact.id,channel:'email',decision:'withdrawn',evidence:'Verifica tecnica opt-out'
});
const [campaign] = await rest('campaigns','POST',{
  workspace_id:workspace.id,title:'Verifica tecnica QA',body:'Campagna sintetica per la verifica di produzione.'
});
const campaignRoute = 'campaigns?id=eq.' + campaign.id;
const publicPath = '/p/' + E2E_WORKSPACE;

const mcpResponse = await checked(await jsonRequest(live,'/mcp','POST',{
  jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'list_campaigns',arguments:{workspace_id:workspace.id}}
}),'Authenticated MCP');
const mcp = await mcpResponse.json();
assert.equal(JSON.parse(mcp.result.content[0].text)[0].id,campaign.id);

const providers = await (await checked(await jsonRequest(live,'/api/ai','GET'),'AI provider list')).json();
assert(providers.providers.some(provider => provider.id === 'manual'));
const template = await (await checked(await jsonRequest(live,'/api/ai','POST',{
  workspace_id:workspace.id,provider:'manual',prompt:'Verifica live con dati sintetici'
}),'Manual AI gateway')).json();
assert.equal(template.provider,'manual');
if (E2E_VERIFY_CLOUDFLARE_AI === '1') {
  const draft = await (await checked(await jsonRequest(live,'/api/ai','POST',{
    workspace_id:workspace.id,provider:'cloudflare',prompt:'Scrivi una bozza breve per una campagna di apertura. Nessun prezzo.'
  }),'Workers AI gateway')).json();
  assert.equal(draft.provider,'cloudflare');
  assert(draft.draft.length > 10);
}

const direct = await jsonRequest(db,'/rest/v1/' + campaignRoute,'PATCH',{status:'published'});
assert.equal(direct.status,400);
await rest(campaignRoute,'PATCH',{status:'approved'});
await rest(campaignRoute,'PATCH',{status:'published'});
try {
  const publicPage = await (await checked(await request(live,publicPath),'Public campaign')).text();
  assert(publicPage.includes('Verifica tecnica QA'));
  assert(publicPage.includes('id="campagna-' + campaign.id + '"'));
} finally {
  await rest(campaignRoute,'PATCH',{status:'archived'});
}
const archived = await (await checked(await request(live,publicPath),'Archived campaign page')).text();
assert(!archived.includes('Verifica tecnica QA'));
console.log('Live production verified', health.revision, 'with Supabase Auth, roles, CRM opt-out, MCP, AI, publication and archival.');
