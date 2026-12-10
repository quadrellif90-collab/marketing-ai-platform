import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import worker from '../src/worker.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const live = Boolean(process.env.E2E_URL);
const prefix = live ? process.env.E2E_WORKSPACE : 'spiaggia-55-bellaria';
const email = process.env.E2E_EMAIL || 'owner@example.invalid';
const password = process.env.E2E_PASSWORD || 'local test only';
if (live && (!process.env.E2E_EMAIL || !process.env.E2E_PASSWORD || !process.env.E2E_WORKSPACE?.startsWith('qa-'))) {
  throw Error('Live browser tests require dedicated QA credentials and a qa- workspace slug.');
}

const records = new Map();
let emailRedemptions = 0;
const workspaceId = '30000000-0000-4000-8000-000000000001';
const testUser = {id:'30000000-0000-4000-8000-000000000002',email};
const receipts = new Set();
let url = process.env.E2E_URL;
const local = live ? null : createServer(async (req,res) => {
  try {
    const body = [];
    for await (const chunk of req) body.push(chunk);
    const raw = Buffer.concat(body).toString();
    const target = new URL(req.url,url);
    const path = target.pathname;
    const method = req.method;
    let response;
    if (path === '/auth/v1/token') {
      if (target.searchParams.get('grant_type') === 'refresh_token') assert.deepEqual(JSON.parse(raw),{refresh_token:'mock-refresh'});
      else assert.deepEqual(JSON.parse(raw),{email,password});
      response = Response.json({access_token:'test-session',refresh_token:'mock-refresh',user:testUser});
    } else if (path === '/auth/v1/verify') {
      assert.deepEqual(JSON.parse(raw),{token_hash:'a'.repeat(56),type:'recovery'});
      emailRedemptions++;
      response = Response.json({access_token:'invite-test-token'});
    } else if (path === '/auth/v1/user') {
      if (req.headers.authorization === 'Bearer invite-test-token') {
        if (method === 'PUT') assert.deepEqual(JSON.parse(raw),{password:'test activation only'});
        response = Response.json({id:'local-user',email,email_confirmed_at:'2026-12-08T00:00:00Z'});
      } else {
        response = Response.json(testUser);
      }
    } else if (path === '/auth/v1/logout') {
      response = new Response(null,{status:204});
    } else if (path === '/rest/v1/rpc/workspace_ai_configuration') {
      const row = (records.get('workspace_integrations') ?? []).find(item=>item.workspace_id===JSON.parse(raw).target);
      response = Response.json({role:'owner',...row});
    } else if (path === '/rest/v1/rpc/reserve_ai_request') {
      assert.equal(req.headers.authorization,'Bearer test-session');
      response = Response.json(true);
    } else if (path === '/rest/v1/rpc/apply_studio_edit') {
      assert.equal(req.headers.authorization,'Bearer test-session');
      const edit = JSON.parse(raw);
      const rows = records.get(edit.entity) ?? [];
      if (!records.has(edit.entity)) records.set(edit.entity,rows);
      if (!receipts.has(edit.operation)) {
        const existing = rows.find(row=>row.id===edit.record_id);
        if (existing) {
          for (const [key,value] of Object.entries(edit.before_values)) assert.equal(existing[key] ?? null,value);
          Object.assign(existing,edit.changes);
        } else {
          rows.push({id:edit.record_id,workspace_id:edit.target,status:'draft',...edit.changes});
        }
      }
      receipts.add(edit.operation);
      response = Response.json('applied');
    } else if (path === '/rest/v1/rpc/save_campaign_creative') {
      assert.equal(req.headers.authorization,'Bearer test-session');
      const data=JSON.parse(raw);
      const campaign=(records.get('campaigns') ?? []).find(row=>row.id===data.target);
      assert.equal(campaign.status,data.publish ? 'approved' : 'draft');
      assert.match(data.image,/^\/9j\//);
      const creatives=(records.get('campaign_creatives') ?? []).filter(row=>row.campaign_id!==campaign.id);
      records.set('campaign_creatives',[...creatives,{campaign_id:campaign.id,jpeg:data.image}]);
      if (data.publish) {
        campaign.status='published';
        campaign.has_creative=true;
      }
      response = new Response(null,{status:204});
    } else if (path === '/rest/v1/rpc/active_campaign_jpeg') {
      const id=JSON.parse(raw).target;
      const active=records.get('campaigns')?.some(row=>row.id===id && row.status==='published');
      response=Response.json(active ? records.get('campaign_creatives')?.find(row=>row.campaign_id===id)?.jpeg??null : null);
    } else if (path === '/rest/v1/rpc/claim_spiaggia55_workspace') {
      assert(['Bearer test-session','Bearer invite-test-token'].includes(req.headers.authorization));
      response = Response.json(null);
    } else if (path === '/rest/v1/rpc/workspace_access') {
      assert.equal(req.headers.authorization,'Bearer test-session');
      response = Response.json('owner');
    } else if (path.startsWith('/rest/v1/')) {
      const table = path.split('/').at(-1);
      const rows = records.get(table) ?? [];
      if (table === 'public_campaigns') {
        const campaigns = (records.get('campaigns') ?? []).filter(row => row.status === 'published');
        response = Response.json(campaigns);
      } else {
        assert.equal(['Bearer test-session','Bearer invite-test-token'].includes(req.headers.authorization),true);
        if (method === 'POST') {
          const values = JSON.parse(raw);
          const row = {id:table === 'workspaces' && values.slug === prefix ? workspaceId : crypto.randomUUID(),status:'draft',...values};
          rows.push(row);
          records.set(table,rows);
          response = Response.json([row]);
        } else if (method === 'PATCH') {
          const row = table==='workspace_integrations' ? rows.find(row=>target.searchParams.get('workspace_id')==='eq.'+row.workspace_id) : rows.find(row=>target.searchParams.get('id') === 'eq.' + row.id);
          Object.assign(row,JSON.parse(raw));
          response = Response.json([row]);
        } else {
          const id = target.searchParams.get('id');
          const workspace = target.searchParams.get('workspace_id');
          response = Response.json(rows.filter(row=>(!id || 'eq.' + row.id===id) && (!workspace || 'eq.' + row.workspace_id===workspace) && (!target.searchParams.has('campaign_id') || 'eq.' + row.campaign_id===target.searchParams.get('campaign_id'))));
        }
      }
    } else {
      response = await worker.fetch(new Request(target,{method,headers:req.headers,body:raw || undefined}),{
        SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:'test-key',
        AI:{run:async (_model,{messages})=>({
          response:messages[1].content.includes('Palestra Aurora') ? 'Proposta AI per Palestra Aurora' : 'Proposta AI di prova'
        })}
      });
    }
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
});
if (local) {
  local.listen(0,'127.0.0.1');
  await once(local,'listening');
  url = 'http://127.0.0.1:' + local.address().port;
}

let browser;
try {
  browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH || undefined,
    proxy:live && process.env.E2E_BROWSER_PROXY ? {server:process.env.E2E_BROWSER_PROXY} : undefined
  });
  const page = await browser.newPage({viewport:{width:375,height:812}});
  page.setDefaultTimeout(12000);
  const browserErrors = [];
  page.on('pageerror',error=>browserErrors.push(error.message));
  await page.goto(url);
  await page.getByLabel('Email',{exact:true}).fill(email);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Accedi',exact:true}).click();
  await page.getByRole('heading',{name:'Le tue aziende'}).waitFor();
  await page.getByLabel('Nome',{exact:true}).fill('QA Studio');
  await page.getByLabel('Indirizzo pubblico').fill(prefix);
  await page.getByLabel('Settore').fill('Turismo');
  await page.getByRole('button',{name:'Crea azienda'}).click();
  if (!live) {
    records.set('catalog_items',[
      {id:crypto.randomUUID(),name:'Bassa stagione · C2 · 1 giorno',description:'Tariffa massima',price_cents:3000,currency:'EUR',
        workspace_id:workspaceId,attributes:{season:'low',code:'C2',days:1,unit:'total'}},
      {id:crypto.randomUUID(),name:'Bassa stagione · C2 · 7 giorni',description:'Tariffa massima',price_cents:14000,currency:'EUR',
        workspace_id:workspaceId,attributes:{season:'low',code:'C2',days:7,unit:'total'}}
    ]);
    records.set('campaigns',[
      {id:crypto.randomUUID(),title:'Bozza del calendario',body:'Testo della bozza.',channel:'instagram',
        editorial_date:'2027-01-15',status:'archived',workspace_id:workspaceId}
    ]);
  }
  await page.getByRole('article').filter({hasText:'QA Studio'}).getByRole('button',{name:'Apri'}).click();

  if (!live) {
    await page.getByRole('heading',{name:'Studio operativo'}).waitFor();
    await page.getByRole('heading',{name:'Facciamo spazio all’estate.'}).waitFor();
    await page.getByRole('button',{name:'Menu',exact:true}).click();
    await page.getByRole('navigation',{name:'Sezioni dello Studio'}).getByRole('button',{name:'Oggi',exact:true}).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('navigation',{name:'Sezioni dello Studio'}).waitFor({state:'hidden'});
    await page.setViewportSize({width:1280,height:812});

    await page.getByRole('button',{name:'Calendario',exact:true}).click();
    await page.getByRole('heading',{name:'Bozza del calendario'}).waitFor();
    await page.getByRole('button',{name:'Apri campagna',exact:true}).click();
    await page.getByRole('heading',{name:'Bozza del calendario'}).waitFor();
    await page.getByRole('button',{name:'Mostra tutte le campagne'}).waitFor();
    await page.getByRole('button',{name:'Oggi',exact:true}).click();
    await page.getByRole('button',{name:'Listino e offerte',exact:true}).click();
    await page.getByLabel('Primo giorno del soggiorno').fill('2027-07-01');
    await page.getByRole('button',{name:'Calcola',exact:true}).click();
    await page.getByRole('heading',{name:/Totale.*140/}).waitFor();
    await page.getByLabel('Primo giorno del soggiorno').fill('2027-07-30');
    await page.getByRole('button',{name:'Calcola',exact:true}).click();
    await page.getByText('Soggiorno tra due stagioni: serve un preventivo manuale.').waitFor();
    await page.getByRole('button',{name:'Laboratorio grafico',exact:true}).click();
    await page.getByLabel('Formato',{exact:true}).selectOption('story');
    const pendingDownload = page.waitForEvent('download');
    await page.getByRole('button',{name:'Scarica PNG',exact:true}).click();
    const png = await readFile(await (await pendingDownload).path());
    assert.equal(png.readUInt32BE(16),1080);
    assert.equal(png.readUInt32BE(20),1920);
    await page.getByRole('button',{name:'Archivio e AI',exact:true}).click();
    const pendingArchive = page.waitForEvent('download');
    await page.getByRole('button',{name:'Esporta archivio JSON'}).click();
    const archive = JSON.parse(await readFile(await (await pendingArchive).path(),'utf8'));
    assert.equal(archive.campaigns[0].title,'Bozza del calendario');

    records.set('catalog_items',[
      {id:crypto.randomUUID(),name:'Bassa stagione · C2 · 7 giorni',description:'Tariffa massima',price_cents:14000,currency:'EUR',workspace_id:workspaceId},
      {id:crypto.randomUUID(),name:'Alta stagione · A1 · 7 giorni',description:'Tariffa massima',price_cents:15500,currency:'EUR',workspace_id:workspaceId}
    ]);
    await page.getByText('Amministrazione',{exact:true}).click();
    await page.getByRole('button',{name:'Catalogo',exact:true}).click();
    await page.getByLabel('Cerca nel listino').fill('bassa C2');
    await page.getByRole('heading',{name:'Bassa stagione · C2 · 7 giorni',exact:true}).waitFor();
    await page.getByRole('heading',{name:'Alta stagione · A1 · 7 giorni',exact:true}).waitFor({state:'hidden'});
  }

  if (live) {
    await page.setViewportSize({width:1280,height:812});
    await page.getByText('Amministrazione',{exact:true}).click();
  }
  await page.getByRole('button',{name:'Contenuti',exact:true}).click();
  await page.getByRole('heading',{name:'Contenuti',exact:true}).waitFor();
  await page.getByLabel('Titolo',{exact:true}).fill('Contenuto sintetico');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByRole('heading',{name:'Contenuto sintetico'}).waitFor();

  await page.getByRole('button',{name:'Contatti',exact:true}).click();
  await page.getByRole('heading',{name:'CRM',exact:true}).waitFor();
  await page.getByLabel('Nome',{exact:true}).fill('Contatto sintetico');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByRole('heading',{name:'Contatto sintetico'}).waitFor();
  await page.getByText('Amministrazione',{exact:true}).click();
  await page.getByRole('button',{name:'Consensi',exact:true}).click();
  await page.getByRole('heading',{name:'Consensi',exact:true}).waitFor();
  await page.getByLabel('Contatto',{exact:true}).selectOption({label:'Contatto sintetico'});
  await page.getByLabel('Consenso',{exact:true}).selectOption('withdrawn');
  await page.getByLabel('Evidenza',{exact:true}).fill('Verifica automatica opt-out');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByText('Verifica automatica opt-out',{exact:false}).waitFor();

  await page.getByRole('button',{name:'Campagne',exact:true}).click();
  await page.getByRole('button',{name:'Assistente per le bozze'}).click();
  await page.getByLabel('Modello AI',{exact:true}).selectOption('manual');
  await page.getByLabel('Pubblico',{exact:true}).fill('Pubblico di test');
  await page.getByLabel('Obiettivo',{exact:true}).fill('Verifica tecnica con testo sintetico');
  await page.getByRole('button',{name:'Genera nello Studio'}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('textarea')].some(node=>node.value.includes('Obiettivo e pubblico:')));
  await page.getByRole('button',{name:'Campagne',exact:true}).click();
  await page.getByRole('heading',{name:'Campagne',exact:true}).waitFor();

  await page.getByLabel('Titolo',{exact:true}).fill('Verifica tecnica QA');
  await page.getByLabel('Data editoriale',{exact:true}).fill('2027-01-15');
  await page.getByLabel('Testo',{exact:true}).fill('Campagna sintetica per la verifica del rilascio.');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByRole('button',{name:'Approva',exact:true}).click();
  await page.getByRole('button',{name:'Pubblica',exact:true}).click();
  await page.getByRole('heading',{name:'Anteprima inserzione',exact:true}).waitFor();
  await page.waitForFunction(()=>Array.from(document.images).some(image=>image.src.startsWith('data:image/jpeg;base64,') && image.naturalWidth===1080));
  await page.getByRole('button',{name:'Conferma pubblicazione',exact:true}).click();
  await page.getByText('Pubblicata',{exact:true}).waitFor();
  const visitor = await browser.newPage();
  const publicUrl = url + '/p/' + prefix;
  await visitor.goto(publicUrl);
  await visitor.getByRole('heading',{name:'Verifica tecnica QA'}).waitFor();
  await visitor.waitForFunction(()=>document.querySelector('img[alt="Verifica tecnica QA"]')?.naturalWidth===1080);
  const media=await visitor.getByRole('img',{name:'Verifica tecnica QA'}).getAttribute('src');

  await page.getByRole('button',{name:'Archivia',exact:true}).click();
  await page.getByRole('article').filter({hasText:'Verifica tecnica QA'}).getByText('Archiviata',{exact:true}).waitFor();
  await visitor.reload();
  await visitor.getByText('Nessuna campagna attiva.',{exact:true}).waitFor();
  assert.equal((await visitor.request.get(url+media)).status(),404);

  const activeServiceWorker = await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).active));
  assert.equal(activeServiceWorker,true);
  for (const width of [375,1280]) {
    await page.setViewportSize({width,height:812});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  assert.deepEqual(browserErrors,[]);
  if (!live) {
    const invitation = await browser.newPage();
    await invitation.goto(url + '/#type=invite&access_token=invite-test-token');
    await invitation.getByRole('heading',{name:'Attiva il tuo account'}).waitFor();
    assert.equal(new URL(invitation.url()).hash,'');
    await invitation.getByLabel('Email',{exact:true}).fill('different@example.invalid');
    await invitation.getByLabel('Password',{exact:true}).fill('test activation only');
    await invitation.getByRole('button',{name:'Imposta password'}).click();
    await invitation.getByText('L’indirizzo deve corrispondere a quello dell’invito.',{exact:true}).waitFor();
    await invitation.getByLabel('Email',{exact:true}).fill(email);
    await invitation.getByRole('button',{name:'Imposta password'}).click();
    await invitation.getByRole('heading',{name:'Le tue aziende'}).waitFor();
    const pasted = await browser.newPage();
    await pasted.goto(url);
    await pasted.getByRole('button',{name:'Attiva da email'}).click();
    const input = pasted.getByLabel('Link ricevuto per email',{exact:true});
    await input.fill('https://different.example/verify?token=' + 'a'.repeat(56) + '&type=recovery');
    await pasted.getByRole('button',{name:'Verifica link'}).click();
    await pasted.getByText('Usa il link originale di Supabase per questa piattaforma.',{exact:true}).waitFor();
    await input.fill(url + '/auth/v1/verify?token=' + 'a'.repeat(56) + '&type=recovery');
    await pasted.getByRole('button',{name:'Verifica link'}).click();
    await pasted.getByRole('heading',{name:'Attiva il tuo account'}).waitFor();
    const direct = await browser.newPage();
    await direct.goto(url + '/#type=recovery&token_hash=' + 'a'.repeat(56));
    await direct.getByRole('heading',{name:'Imposta la password'}).waitFor();
    assert.equal(new URL(direct.url()).hash,'');
    assert.equal(emailRedemptions,1);
    await direct.getByRole('button',{name:'Continua',exact:true}).click();
    await direct.getByRole('heading',{name:'Attiva il tuo account'}).waitFor();
    assert.equal(emailRedemptions,2);


  }
  if (!live) {
    const directStudio = await browser.newPage();
    await directStudio.goto(url+'/studio');
    await directStudio.getByRole('heading',{name:'Studio55',exact:true}).waitFor();
    await directStudio.getByLabel('Email',{exact:true}).fill(email);
    await directStudio.getByLabel('Password',{exact:true}).fill(password);
    await directStudio.getByRole('button',{name:'Accedi',exact:true}).click();
    await directStudio.getByRole('heading',{name:'Facciamo spazio all’estate.',exact:true}).waitFor();
    await directStudio.close();

    await page.setViewportSize({width:1280,height:812});
    await page.getByText('Amministrazione',{exact:true}).click();
    await page.getByRole('button',{name:'Tutte le aziende'}).click();
    await page.getByRole('heading',{name:'Le tue aziende'}).waitFor();
    await page.getByLabel('Nome',{exact:true}).fill('Palestra Aurora');
    await page.getByLabel('Indirizzo pubblico').fill('qa-palestra-aurora');
    await page.getByLabel('Settore').fill('Fitness');
    await page.getByRole('button',{name:'Crea azienda'}).click();
    await page.getByRole('article').filter({hasText:'Palestra Aurora'}).getByRole('button',{name:'Apri'}).click();
    await page.getByRole('heading',{name:'Il tuo studio marketing'}).waitFor();
    await page.getByText('Amministrazione',{exact:true}).click();
    await page.getByRole('button',{name:'Integrazioni',exact:true}).click();
    await page.getByText('Il collegamento diretto richiede la configurazione dell’app LinkedIn.',{exact:true}).waitFor();
    await page.getByText('Il collegamento diretto richiede la configurazione dell’app Meta.',{exact:true}).waitFor();
    let metaConnected=false;
    const mockMeta='**/api/social/meta?*';
    await page.route(mockMeta,async route=>{
      const request=route.request();
      const pageProfile={name:'Pagina Palestra',instagram:'palestra',expiresAt:'2099-01-01T10:00:00Z'};
      if (request.method()==='GET') return route.fulfill({json:{configured:true,connected:metaConnected,profile:metaConnected?pageProfile:null}});
      if (request.method()==='DELETE') {
        metaConnected=false;
        return route.fulfill({json:{connected:false}});
      }
      switch (request.postDataJSON().action) {
        case 'start': return route.fulfill({json:{url:url+'/oauth/meta?state=meta-state&code=meta-code',state:'meta-state'}});
        case 'connect':
          assert.equal(request.postDataJSON().code,'meta-code');
          return route.fulfill({json:{selection:'verified-choice',choices:[{id:'123',name:'Pagina Palestra',instagram:'palestra'}]}});
        case 'select':
          assert.deepEqual(request.postDataJSON(),{action:'select',selection:'verified-choice',page:'123'});
          metaConnected=true;
          return route.fulfill({json:{connected:true}});
        default: assert.fail('Unexpected Meta action');
      }
    });
    await page.getByRole('navigation',{name:'Sezioni dello Studio'}).getByRole('button',{name:'Oggi',exact:true}).click();
    await page.getByText('Amministrazione',{exact:true}).click();
    await page.getByRole('button',{name:'Integrazioni',exact:true}).click();
    await page.getByRole('button',{name:'Collega pagina Facebook',exact:true}).click();
    await page.getByRole('combobox',{name:'Pagina aziendale autorizzata'}).waitFor();
    await page.getByRole('button',{name:'Salva pagina scelta'}).click();
    await page.getByText('Pagina Meta collegata.',{exact:true}).waitFor();
    await page.getByText(/Pagina Palestra · Instagram @palestra/).waitFor();
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:'Scollega pagina Facebook'}).click();
    await page.getByText('Meta scollegato dallo Studio.',{exact:true}).waitFor();
    await page.unroute(mockMeta);

    await page.getByRole('checkbox',{name:'Consenti chiavi API OpenAI personali'}).check();
    await page.getByLabel('Facebook · URL del profilo',{exact:true}).fill('https://www.facebook.com/qa.studio');
    await page.getByRole('button',{name:'Salva integrazioni'}).click();
    await page.getByText('Integrazioni salvate.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Apri profilo Facebook'}).getAttribute('href'),'https://www.facebook.com/qa.studio');
    await page.getByRole('button',{name:'Rimuovi Facebook'}).click();
    await page.getByRole('button',{name:'Salva integrazioni'}).click();
    await page.getByRole('link',{name:'Apri profilo Facebook'}).waitFor({state:'detached'});

    await page.getByRole('navigation',{name:'Sezioni dello Studio'}).getByRole('button',{name:'Proposte AI'}).click();
    await page.getByLabel('Pubblico',{exact:true}).fill('Principianti');
    await page.getByLabel('Obiettivo',{exact:true}).fill('Prenotare una prova');
    await page.getByLabel('Titolo della bozza',{exact:true}).fill('Corso prova');
    await page.getByRole('button',{name:'Prepara brief',exact:true}).click();
    const brief = await page.getByLabel('Brief pronto per ChatGPT').inputValue();
    assert.match(brief,/Palestra Aurora.*Settore: Fitness/s);
    assert.doesNotMatch(brief,/Bellaria/);
    assert.equal(await page.getByRole('link',{name:'Apri ChatGPT'}).getAttribute('href'),'https://chatgpt.com/');
    await page.getByLabel('Modello AI',{exact:true}).selectOption('cloudflare');
    await page.getByRole('button',{name:'Genera nello Studio',exact:true}).click();
    await page.waitForFunction(()=>[...document.querySelectorAll('textarea')].some(node=>node.value==='Proposta AI per Palestra Aurora'));
    await page.getByLabel('Come vuoi rivedere la bozza?',{exact:true}).fill('Semplifica il testo');
    await page.getByRole('button',{name:'Genera nello Studio',exact:true}).click();
    await page.getByText('Conversazione con il modello',{exact:true}).click();
    await page.getByText(/Mantieni il brief seguente e applica questa revisione: Semplifica il testo/).waitFor();
    await page.getByLabel('Testo della bozza',{exact:true}).fill('Scopri la prima lezione.');
    await page.getByRole('button',{name:'Salva come bozza'}).click();
    await page.getByRole('heading',{name:'Corso prova',exact:true}).waitFor();
    const saved = records.get('campaigns').find(row=>row.title==='Corso prova');
    assert.equal(saved.workspace_id,records.get('workspaces').find(row=>row.slug==='qa-palestra-aurora').id);
    assert.equal(saved.status,'draft');
    await page.getByText('Lavoro offline',{exact:true}).click();
    await page.getByLabel('Passphrase offline',{exact:true}).fill('only-for-browser-test');
    await page.getByRole('button',{name:'Abilita offline',exact:true}).click();
    await page.getByText('Copia cifrata su questo dispositivo · 0 modifiche in attesa',{exact:true}).waitFor({state:'attached'});
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await page.context().setOffline(true);
    await page.goto(url+'/studio');
    await page.getByRole('heading',{name:'Sblocca lo Studio offline'}).waitFor();
    await page.getByLabel('Email',{exact:true}).fill(email);
    await page.getByLabel('Passphrase offline',{exact:true}).fill('only-for-browser-test');
    await page.getByRole('button',{name:'Sblocca',exact:true}).click();
    await page.getByRole('heading',{name:'Il tuo studio marketing'}).waitFor();
    await page.getByRole('button',{name:'Campagne',exact:true}).click();
    const card = page.getByRole('article').filter({hasText:'Corso prova'});
    await card.getByRole('button',{name:'Modifica',exact:true}).click();
    await card.getByLabel('Titolo',{exact:true}).fill('Corso aggiornato offline');
    await card.getByRole('button',{name:'Salva',exact:true}).click();
    await page.getByRole('heading',{name:'Corso aggiornato offline',exact:true}).waitFor();
    assert.equal(saved.title,'Corso prova');
    await page.reload();
    await page.getByLabel('Email',{exact:true}).fill(email);
    await page.getByLabel('Passphrase offline',{exact:true}).fill('only-for-browser-test');
    await page.getByRole('button',{name:'Sblocca',exact:true}).click();
    await page.getByRole('heading',{name:'Il tuo studio marketing'}).waitFor();
    await page.context().setOffline(false);
    await page.getByText('Studio online',{exact:true}).waitFor();
    assert.equal(saved.title,'Corso aggiornato offline');

  }
  console.log('Browser E2E: sign-in, workspace, content, CRM opt-out, manual AI, approval, publication, archive, PWA and responsive layout passed.');
  if (!live) console.log('Browser E2E: simulated Meta callback, page selection and disconnect passed.');
} finally {
  await browser?.close();
  local?.close();
}
