import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require=createRequire(import.meta.url);
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.NATIVE_TEST_ORIGIN||'http://127.0.0.1:3000';
const artifacts=process.env.NATIVE_TEST_SCREENSHOTS||await mkdtemp(join(tmpdir(),'studio55-ui-'));
await mkdir(artifacts,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage']});
const errors=[];
const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
await context.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.qaClipboard=value;}}});
});
const page=await context.newPage();
page.on('pageerror',error=>errors.push(error.message));
const id='studio-qa';
const kiloOAuth={issuer:'https://uts.kiloapps.io',clientId:origin+'/laboratorio/oauth/kilo-client.json',
  redirectUri:origin+'/laboratorio/?kilo=1',resource:'https://ai-gateway.kilo.ai',scope:'kilo-gateway:inference'};
let settings={available:true,kiloOAuth,preferences:{textProvider:'template',onlineModel:'openrouter/free',
  ollama:'',lmstudio:'',imageProvider:'horde',hordeModel:'',localai:''},connections:{}};
let oauthChecked=false,kiloChecked=false;
const user={id:'qa-user',name:'QA',email:'qa@example.invalid'};
const company={id,name:'Spiaggia 55 Bellaria',sector:'Turismo',role:'owner',updatedAt:'v1',
  catalog:[{name:'Giornata in spiaggia',price:32000}],archive:{}};
const campaigns=new Map();
let queuePhoto=null;
const booking={id:'request-1',campaignId:'test-campaign',campaign:'Giornata in spiaggia',
  name:'Cliente test',email:'qa@example.invalid',status:'new',date:'2026-12-01',source:'whatsapp',updatedAt:'booking-v1'};
const instagramBooking={...booking,id:'request-2',source:'instagram',name:'Secondo cliente',status:'confirmed'};
await context.route('**/laboratorio/api/**',async route=>{
  const request=route.request();
  const path=new URL(request.url()).pathname.split('/api/')[1];
  const method=request.method();
  const body=request.postDataJSON();
  let json;
  if(path==='me')json=user;
  else if(path==='aziende')json=[company];
  else if(path==='aziende/'+id)json=company;
  else if(path==='aziende/'+id+'/assistente')json=[];
  else if(path==='aziende/'+id+'/immagine-ai')json=queuePhoto;
  else if(path==='aziende/'+id+'/identita') {
    assert.equal(body.version,company.updatedAt);
    const {version,...brand}=body;
    json={brand,updatedAt:'v2'};
    Object.assign(company,json);
  } else if(path==='aziende/'+id+'/campagne')json=[...campaigns.values()];
  else if(path.startsWith('aziende/'+id+'/campagne/')){
    const campaign=path.split('/').at(-1);
    const stored=campaigns.get(campaign);
    if(method==='GET')json=stored;
    else {
      if((stored?.updatedAt??null)!==body.version)return route.fulfill({status:409,json:{error:'La campagna è cambiata.'}});
      json={...body,id:campaign,updatedAt:crypto.randomUUID()};
      campaigns.set(campaign,json);
    }
  } else if(path==='aziende/'+id+'/richieste')json=[booking,instagramBooking];
  else if(path==='aziende/'+id+'/richieste/'+booking.id && method==='PATCH'){
    assert.equal(body.version,booking.updatedAt);
    const {version,...fields}=body;
    Object.assign(booking,fields,{updatedAt:crypto.randomUUID()});json=booking;
  }
  else if(path==='ai' && method==='GET')json=settings;
  else if(path==='ai' && method==='PUT')json=settings.preferences=body;
  else if(path==='ai/modelli')json=[{id:'openrouter/free',name:'Router automatico gratuito'},{id:'test/model:free',name:'Modello gratuito di prova'}];
  else if(path==='ai/modelli-kilo')json=[{id:'kilo-auto/free',name:'Router automatico Kilo Free'}];
  else if(path==='ai/kilo-oauth'){
    assert.equal(body.code,'test-kilo-code');
    assert.equal(body.responseIssuer,kiloOAuth.issuer);
    assert.equal(body.redirectUri,kiloOAuth.redirectUri);
    assert.match(body.verifier,/^[a-f0-9]{64}$/);
    settings.connections.kilo='oauth';
    kiloChecked=true;
    json={source:'oauth'};
  } else if(path==='ai/openrouter-oauth'){
    assert.equal(body.code,'test-code');
    assert.match(body.verifier,/^[a-f0-9]{64}$/);
    settings.connections.openrouter='oauth';
    oauthChecked=true;
    json={source:'oauth'};
  } else if(path==='ai/horde' && method==='PUT'){
    assert.equal(body.key,'personal-horde-test');
    settings.connections.horde='manual';
    json={source:'manual'};
  } else if(path==='ai/horde' && method==='DELETE'){
    settings.connections.horde=null;
    json={};
  } else return route.fulfill({status:404,json:{error:'Risposta mancante per '+path}});
  await route.fulfill({json});
});
await context.route('https://openrouter.ai/auth?**',async route=>{
  const from=new URL(route.request().url());
  assert.equal(from.searchParams.get('code_challenge_method'),'S256');
  assert.match(from.searchParams.get('code_challenge'),/^[a-zA-Z0-9_-]{43}$/);
  const target=new URL(from.searchParams.get('callback_url'));
  assert.equal(target.origin,origin);
  target.searchParams.set('code','test-code');
  await route.fulfill({status:302,headers:{location:target.href}});
});
await context.route('https://uts.kiloapps.io/authorize?**',async route=>{
  const from=new URL(route.request().url());
  assert.equal(from.searchParams.get('scope'),kiloOAuth.scope);
  assert.equal(from.searchParams.get('client_id'),kiloOAuth.clientId);
  assert.equal(from.searchParams.get('code_challenge_method'),'S256');
  const target=new URL(from.searchParams.get('redirect_uri'));
  target.searchParams.set('state',from.searchParams.get('state'));
  target.searchParams.set('iss',kiloOAuth.issuer);
  target.searchParams.set('code','test-kilo-code');
  await route.fulfill({status:302,headers:{location:target.href}});
});
const gotoPanel=async name=>{
  const target=page.getByRole('button',{name,exact:true});
  if(!await target.isVisible())await page.getByRole('button',{name:'Altro',exact:true}).click();
  await target.click();
};
const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
try {
  if(process.env.NATIVE_BEFORE_ORIGIN) {
    await page.goto(process.env.NATIVE_BEFORE_ORIGIN+'/laboratorio/');
    await page.locator('#today .intro-card').waitFor();
    await page.screenshot({path:join(artifacts,'01-mobile-prima.png'),scale:'css'});
  }
  await page.goto(origin+'/laboratorio/');
  await page.locator('#today .intro-card').waitFor();
  await noOverflow();
  const skip=page.getByRole('link',{name:'Vai al contenuto'});
  assert.equal(await skip.evaluate(el=>Math.round(el.getBoundingClientRect().width)),1);
  await skip.focus();
  assert.ok(await skip.evaluate(el=>el.getBoundingClientRect().width)>40);
  await skip.blur();
  await page.screenshot({path:join(artifacts,'02-mobile-oggi.png'),scale:'css'});
  await gotoPanel('Impostazioni');
  await page.getByRole('button',{name:'Collega account'}).click();
  await page.locator('#openrouter-status').getByText('Account collegato',{exact:true}).waitFor();
  assert.equal(oauthChecked,true);
  await page.getByRole('button',{name:'Collega Kilo',exact:true}).click();
  await page.locator('#kilo-status').getByText('Account collegato').waitFor();
  assert.equal(kiloChecked,true);
  await page.getByLabel('Token AI Horde',{exact:true}).fill('personal-horde-test');
  await page.getByRole('button',{name:'Salva token',exact:true}).click();
  await page.getByText('Chiave salvata',{exact:true}).waitFor();
  await page.locator('#ai-preferences [name=textProvider]').selectOption('remote');
  await page.locator('#ai-preferences [name=onlineModel]').selectOption('test/model:free');
  await page.getByRole('button',{name:'Salva preferenze AI'}).click();
  await page.getByText('Preferenze AI salvate.',{exact:true}).waitFor();
  await page.reload();
  await page.locator('#today .intro-card').waitFor();
  await gotoPanel('Impostazioni');
  await page.locator('#openrouter-status').getByText('Account collegato',{exact:true}).waitFor();
  assert.equal(await page.locator('#ai-preferences [name=onlineModel]').inputValue(),'test/model:free');
  assert.equal(await page.getByLabel('Token AI Horde',{exact:true}).inputValue(),'');
  await noOverflow();
  await page.screenshot({path:join(artifacts,'03-mobile-impostazioni.png'),fullPage:true,scale:'css'});
  await page.locator('#remove-horde').click();
  await page.locator('#horde-status').getByText('Da collegare').waitFor();
  await gotoPanel('Assistente');
  await page.getByText('Motori e modelli di questo incarico',{exact:true}).click();
  await page.getByText('Modello gratuito · test/model:free',{exact:true}).waitFor();
  await noOverflow();
  await page.screenshot({path:join(artifacts,'04-mobile-assistente.png'),fullPage:true,scale:'css'});
  for(const width of [320,768,1024,1440]){
    await page.setViewportSize({width,height:850});
    await gotoPanel('Impostazioni');
    await noOverflow();
  }
  await page.screenshot({path:join(artifacts,'05-desktop-impostazioni.png'),scale:'css'});
  await page.setViewportSize({width:390,height:844});
  await page.getByText('Identità aziendale',{exact:true}).click();
  await page.getByLabel('Tono',{exact:true}).fill('Familiare e concreto');
  await page.getByRole('button',{name:'Salva identità'}).click();
  await page.getByText('Identità aziendale salvata.').waitFor();
  assert.equal(company.brand.tone,'Familiare e concreto');
  await page.getByText('Uso offline',{exact:true}).click();
  await page.locator('#vault-passphrase').fill('passphrase sintetica per test');
  await page.getByRole('button',{name:'Attiva o sblocca la copia'}).click();
  await page.getByText('Copia offline cifrata pronta.').waitFor();
  await gotoPanel('Oggi');
  await page.getByRole('button',{name:'Nuova campagna',exact:true}).click();
  await page.locator('#offer-rate').selectOption('0');
  await page.getByRole('button',{name:'Usa nel brief'}).click();
  assert.equal(await page.locator('#brief [name=offer]').inputValue(),'Giornata in spiaggia');
  await page.locator('#brief [name=price]').fill('279');
  await page.locator('#brief [name=comparable]').check();
  await page.getByRole('button',{name:'Genera tre proposte'}).click();
  await page.getByRole('button',{name:'Prezzo del pacchetto'}).waitFor();
  await page.getByRole('button',{name:'Risparmio visibile'}).click();
  assert.match(await page.locator('#headline').inputValue(),/Risparmia 41/);
  const kit=page.waitForEvent('download');
  await page.getByRole('button',{name:'Scarica tutte le varianti'}).click();
  assert.equal((await kit).suggestedFilename(),'kit-campagna-studio55.html');
  await page.getByRole('button',{name:'Salva bozza'}).click();
  await page.getByText('Bozza salvata.',{exact:true}).waitFor();
  const first=[...campaigns.values()][0];
  await context.setOffline(true);
  await page.locator('#copy').fill('Modifica locale');
  await page.getByRole('button',{name:'Salva bozza'}).click();
  await page.getByText('Bozza salvata nella coda offline.').waitFor();
  campaigns.set(first.id,{...first,copy:'Modifica online',updatedAt:'newer-version'});
  await context.setOffline(false);
  await page.getByText(/Due versioni conservate/).waitFor();
  await gotoPanel('Impostazioni');
  if(!await page.locator('#sync-status').isVisible())await page.getByText('Uso offline',{exact:true}).click();
  await page.getByRole('button',{name:'Salva la mia come nuova bozza'}).click();
  await page.getByText('Conservate entrambe le versioni.').waitFor();
  assert.deepEqual([...campaigns.values()].map(item=>item.copy),['Modifica online','Modifica locale']);
  await gotoPanel('Campagne');
  await page.locator('#campaign-search').fill('risparmià');
  await page.locator('#campaign-filter').selectOption('draft');
  await page.getByRole('button',{name:'Cerca',exact:true}).click();
  await page.getByText('2 risultati',{exact:true}).waitFor();
  await page.locator('#campaigns').getByRole('button',{name:'Apri',exact:true}).first().click();
  await page.locator('#booking').check();
  await page.getByRole('button',{name:'Anteprima e pubblica'}).click();
  const review=page.getByRole('dialog',{name:'Anteprima pubblica'});
  await review.waitFor();
  assert.match(await review.locator('#review-price').textContent(),/279,00/);
  assert.match(await review.locator('#review-copy').textContent(),/Modifica online/);
  assert.equal(await review.locator('#review-booking').textContent(),'Modulo visibile sulla pagina');
  assert.match(await review.locator('#review-image').getAttribute('src'),/^data:image\/jpeg;base64,/);
  assert.equal(campaigns.get(first.id).status,'draft');
  await page.keyboard.press('Escape');
  await review.waitFor({state:'hidden'});
  assert.equal(campaigns.get(first.id).status,'draft');
  await page.getByRole('button',{name:'Anteprima e pubblica'}).click();
  await review.waitFor();
  await page.screenshot({path:join(artifacts,'06-mobile-anteprima-pubblica.png'),scale:'css'});
  const expectedImage=(await review.locator('#review-image').getAttribute('src')).split(',')[1];
  await review.getByRole('button',{name:'Conferma pubblicazione'}).click();
  await page.getByText('Pagina pubblicata.',{exact:true}).waitFor();
  assert.equal(campaigns.get(first.id).status,'published');
  assert.equal(campaigns.get(first.id).image,expectedImage);
  await page.getByText('Condividi per canale',{exact:true}).click();
  await page.locator('#share-channel').selectOption('instagram');
  await page.getByRole('button',{name:'Copia link del canale'}).click();
  await page.getByText('Link del canale copiato.').waitFor();
  assert.match(await page.evaluate(()=>window.qaClipboard),/canale=instagram$/);
  await gotoPanel('Campagne');
  await page.locator('#campaign-filter').selectOption('published');
  await page.getByRole('button',{name:'Cerca',exact:true}).click();
  await page.getByText('1 risultato',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Duplica in bozza'}).click();
  await page.getByText('Copia pronta. Salvala per creare una nuova bozza.').waitFor();
  assert.equal(await page.locator('#brief [name=startsDate]').inputValue(),'');
  await page.getByRole('button',{name:'Salva bozza'}).click();
  await page.getByText('Bozza salvata.',{exact:true}).waitFor();
  assert.equal(campaigns.get(first.id).status,'published');
  assert.equal(campaigns.size,3);
  await gotoPanel('Richieste');
  await page.getByText('Filtra le richieste',{exact:true}).click();
  await page.locator('#request-filter-source').selectOption('whatsapp');
  await page.getByText('1 di 2 richieste caricate · 0 confermate').waitFor();
  await page.getByText('Stato e promemoria',{exact:true}).click();
  await page.locator('.request-record [name=status]').selectOption('replied');
  await page.getByLabel('Ricontatta il').fill('2026-01-01');
  await page.getByLabel('Nota interna').fill('Chiedere le date preferite');
  await page.getByRole('button',{name:'Salva richiesta'}).click();
  await page.getByText('Richiesta aggiornata.').waitFor();
  assert.equal(booking.status,'replied');
  assert.equal(booking.internalNote,'Chiedere le date preferite');
  await page.locator('#request-filter-due').check();
  await page.getByText(/Da ricontattare ·/).waitFor();
  await page.getByText('Risultati per canale e campagna',{exact:true}).click();
  await page.locator('#request-channel-summary').getByText(/WhatsApp · 1 richiesta/).waitFor();
  const csv=page.waitForEvent('download');
  await page.getByRole('button',{name:'Scarica riepilogo CSV'}).click();
  assert.equal((await csv).suggestedFilename(),'studio55-risultati.csv');
  await noOverflow();
  await page.screenshot({path:join(artifacts,'07-mobile-richieste.png'),fullPage:true,scale:'css'});
  queuePhoto={id:'00000000-0000-4000-8000-000000000001',task:null,image:await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=10;canvas.height=10;
    return canvas.toDataURL('image/jpeg').split(',')[1];
  })};
  await page.reload();
  await page.locator('#today .intro-card').waitFor();
  await gotoPanel('Assistente');
  await page.getByText('Immagine pronta per la revisione.').waitFor();
  await page.getByRole('button',{name:'Porta la foto nella campagna'}).click();
  await page.getByText(/Foto pronta. Compila/).waitFor();
  await noOverflow();
  assert.deepEqual(errors,[]);
  console.log('Studio55 UI: mobile navigation, settings, OpenRouter and Kilo PKCE callbacks, saved preferences, private field, campaign kit, brand, photo resume, booking, offline conflicts and desktop breakpoints passed. '+artifacts);
} finally {
  await browser.close();
}
