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
const page=await context.newPage();
page.on('pageerror',error=>errors.push(error.message));
const id='studio-qa';
const kiloOAuth={issuer:'https://uts.kiloapps.io',clientId:origin+'/laboratorio/oauth/kilo-client.json',
  redirectUri:origin+'/laboratorio/?kilo=1',resource:'https://ai-gateway.kilo.ai',scope:'kilo-gateway:inference'};
let settings={available:true,kiloOAuth,preferences:{textProvider:'template',onlineModel:'openrouter/free',
  ollama:'',lmstudio:'',imageProvider:'horde',hordeModel:'',localai:''},connections:{}};
let oauthChecked=false,kiloChecked=false;
const user={id:'qa-user',name:'QA',email:'qa@example.invalid'};
const company={id,name:'Spiaggia 55 Bellaria',sector:'Turismo',role:'owner',catalog:[],archive:{}};
await context.route('**/laboratorio/api/**',async route=>{
  const request=route.request();
  const path=new URL(request.url()).pathname.split('/api/')[1];
  const method=request.method();
  const body=request.postDataJSON();
  let json;
  if(path==='me')json=user;
  else if(path==='aziende')json=[company];
  else if(path==='aziende/'+id)json=company;
  else if(path==='aziende/'+id+'/assistente' || path==='aziende/'+id+'/campagne')json=[];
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
  assert.deepEqual(errors,[]);
  console.log('Studio55 UI: mobile navigation, settings, OpenRouter and Kilo PKCE callbacks, saved preferences, private field and desktop breakpoints passed. '+artifacts);
} finally {
  await browser.close();
}
