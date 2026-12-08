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
      assert.deepEqual(JSON.parse(raw),{email,password});
      response = Response.json({access_token:'test-session'});
    } else if (path === '/auth/v1/verify') {
      assert.deepEqual(JSON.parse(raw),{token_hash:'a'.repeat(56),type:'recovery'});
      emailRedemptions++;
      response = Response.json({access_token:'invite-test-token'});
    } else if (path === '/auth/v1/user') {
      if (req.headers.authorization === 'Bearer invite-test-token') {
        if (method === 'PUT') assert.deepEqual(JSON.parse(raw),{password:'test activation only'});
        response = Response.json({id:'local-user',email,email_confirmed_at:'2026-12-08T00:00:00Z'});
      } else {
        response = Response.json({id:'local-user'});
      }
    } else if (path === '/auth/v1/logout') {
      response = new Response(null,{status:204});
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
          const row = {id:table === 'workspaces' ? workspaceId : crypto.randomUUID(),status:'draft',...values};
          rows.push(row);
          records.set(table,rows);
          response = Response.json([row]);
        } else if (method === 'PATCH') {
          const row = rows.find(row=>target.searchParams.get('id') === 'eq.' + row.id);
          Object.assign(row,JSON.parse(raw));
          response = Response.json([row]);
        } else {
          const id = target.searchParams.get('id');
          response = Response.json(id ? rows.filter(row=>'eq.' + row.id === id) : rows);
        }
      }
    } else {
      response = await worker.fetch(new Request(target,{method,headers:req.headers,body:raw || undefined}),{
        SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:'test-key'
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
        attributes:{season:'low',code:'C2',days:1,unit:'total'}},
      {id:crypto.randomUUID(),name:'Bassa stagione · C2 · 7 giorni',description:'Tariffa massima',price_cents:14000,currency:'EUR',
        attributes:{season:'low',code:'C2',days:7,unit:'total'}}
    ]);
    records.set('campaigns',[
      {id:crypto.randomUUID(),title:'Bozza del calendario',body:'Testo della bozza.',channel:'instagram',
        editorial_date:'2027-01-15',status:'archived',workspace_id:workspaceId}
    ]);
  }
  await page.getByRole('article').filter({hasText:'QA Studio'}).getByRole('button',{name:'Apri'}).click();

  if (!live) {
    await page.getByRole('heading',{name:'Studio operativo'}).waitFor();
    await page.getByRole('button',{name:'Calendario',exact:true}).click();
    await page.getByRole('heading',{name:'Bozza del calendario'}).waitFor();
    await page.getByRole('button',{name:'Apri campagna',exact:true}).click();
    await page.getByRole('heading',{name:'Bozza del calendario'}).waitFor();
    await page.getByRole('button',{name:'Mostra tutte le campagne'}).waitFor();
    await page.getByRole('button',{name:'Studio',exact:true}).click();
    await page.getByRole('button',{name:'Preventivo',exact:true}).click();
    await page.getByLabel('Primo giorno del soggiorno').fill('2027-07-01');
    await page.getByRole('button',{name:'Calcola',exact:true}).click();
    await page.getByRole('heading',{name:/Totale.*140/}).waitFor();
    await page.getByLabel('Primo giorno del soggiorno').fill('2027-07-30');
    await page.getByRole('button',{name:'Calcola',exact:true}).click();
    await page.getByText('Soggiorno tra due stagioni: serve un preventivo manuale.').waitFor();
    await page.getByRole('button',{name:'Grafiche',exact:true}).click();
    await page.getByLabel('Formato',{exact:true}).selectOption('story');
    const pendingDownload = page.waitForEvent('download');
    await page.getByRole('button',{name:'Scarica PNG',exact:true}).click();
    const png = await readFile(await (await pendingDownload).path());
    assert.equal(png.readUInt32BE(16),1080);
    assert.equal(png.readUInt32BE(20),1920);
    await page.getByRole('button',{name:'Archivio',exact:true}).click();
    const pendingArchive = page.waitForEvent('download');
    await page.getByRole('button',{name:'Esporta archivio JSON'}).click();
    const archive = JSON.parse(await readFile(await (await pendingArchive).path(),'utf8'));
    assert.equal(archive.campaigns[0].title,'Bozza del calendario');

    records.set('catalog_items',[
      {id:crypto.randomUUID(),name:'Bassa stagione · C2 · 7 giorni',description:'Tariffa massima',price_cents:14000,currency:'EUR'},
      {id:crypto.randomUUID(),name:'Alta stagione · A1 · 7 giorni',description:'Tariffa massima',price_cents:15500,currency:'EUR'}
    ]);
    await page.getByRole('button',{name:'Catalogo e listini',exact:true}).click();
    await page.getByLabel('Cerca nel listino').fill('bassa C2');
    await page.getByRole('heading',{name:'Bassa stagione · C2 · 7 giorni',exact:true}).waitFor();
    await page.getByRole('heading',{name:'Alta stagione · A1 · 7 giorni',exact:true}).waitFor({state:'hidden'});
  }

  await page.getByRole('button',{name:'Contenuti',exact:true}).click();
  await page.getByRole('heading',{name:'Contenuti',exact:true}).waitFor();
  await page.getByLabel('Titolo',{exact:true}).fill('Contenuto sintetico');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByRole('heading',{name:'Contenuto sintetico'}).waitFor();

  await page.getByRole('button',{name:'CRM',exact:true}).click();
  await page.getByRole('heading',{name:'CRM',exact:true}).waitFor();
  await page.getByLabel('Nome',{exact:true}).fill('Contatto sintetico');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByRole('heading',{name:'Contatto sintetico'}).waitFor();
  await page.getByRole('button',{name:'Consensi',exact:true}).click();
  await page.getByRole('heading',{name:'Consensi',exact:true}).waitFor();
  await page.getByLabel('Contatto',{exact:true}).selectOption({label:'Contatto sintetico'});
  await page.getByLabel('Consenso',{exact:true}).selectOption('withdrawn');
  await page.getByLabel('Evidenza',{exact:true}).fill('Verifica automatica opt-out');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByText('Verifica automatica opt-out',{exact:false}).waitFor();

  await page.getByRole('button',{name:'Campagne',exact:true}).click();
  await page.getByRole('button',{name:'Assistente per le bozze'}).click();
  await page.getByLabel('Modello',{exact:true}).selectOption('manual');
  await page.getByLabel('Brief',{exact:true}).fill('Verifica tecnica con testo sintetico');
  await page.getByRole('button',{name:'Genera bozza'}).click();
  await page.getByText('Obiettivo e pubblico:',{exact:false}).waitFor();

  await page.getByLabel('Titolo',{exact:true}).fill('Verifica tecnica QA');
  await page.getByLabel('Data editoriale',{exact:true}).fill('2027-01-15');
  await page.getByLabel('Testo',{exact:true}).fill('Campagna sintetica per la verifica del rilascio.');
  await page.getByRole('button',{name:'Salva',exact:true}).click();
  await page.getByRole('button',{name:'Approva',exact:true}).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Pubblica',exact:true}).click();
  await page.getByText('Pubblicata',{exact:true}).waitFor();
  const visitor = await browser.newPage();
  const publicUrl = url + '/p/' + prefix;
  await visitor.goto(publicUrl);
  await visitor.getByRole('heading',{name:'Verifica tecnica QA'}).waitFor();

  await page.getByRole('button',{name:'Archivia',exact:true}).click();
  await page.getByText('Archiviata',{exact:true}).waitFor();
  await visitor.reload();
  await visitor.getByText('Nessuna campagna attiva.',{exact:true}).waitFor();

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
  console.log('Browser E2E: sign-in, workspace, content, CRM opt-out, manual AI, approval, publication, archive, PWA and responsive layout passed.');
} finally {
  await browser?.close();
  local?.close();
}
