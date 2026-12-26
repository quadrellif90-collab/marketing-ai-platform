import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { canonicalOrigin } from '../src/canonical.mjs';
import { studioHandoff } from '../src/studio-handoff.mjs';
import redirectWorker from '../src/redirect-worker.mjs';
import { nativeStudio } from '../src/studio-native.mjs';
import { kiloClientDocument, kiloDiscovery } from '../src/native-kilo.mjs';

const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-25T10:00:00.000Z';
const past='2020-01-01T00:00:00.000Z',future='2099-01-01T00:00:00.000Z';

function database(){
  const db=new DatabaseSync(':memory:');
  db.exec(schema);
  const binding={
    prepare(sql){
      const statement=db.prepare(sql);
      const wrap=params=>({
        all:async()=>({success:true,results:statement.all(...params)}),
        run:async()=>({success:true,meta:{changes:Number(statement.run(...params).changes)}}),
        first:async()=>statement.get(...params)??null
      });
      return {...wrap([]),bind(...params){return wrap(params);}};
    }
  };
  const row=(kind,id,studio,payload)=>db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run(kind,id,studio,JSON.stringify(payload),stamp,stamp);
  db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)').run('team-qa','Azienda QA',stamp);
  row('studio-workspaces','team-qa',null,{name:'Azienda QA',profiles:[{id:'profilo-qa',name:'Profilo QA',publicPage:true}]});
  row('studio-workspaces','legacy-alias-qa',null,{name:'Alias QA',teamId:'team-qa'});
  const input={brand:'Azienda QA',offer:'Offerta QA',price:'20',period:'Giugno',conditions:'Condizioni QA',
    custom:[{label:'Campo interno',value:'Valore riservato QA'}]};
  row('studio-campaigns','alias-campaign','team-qa',{status:'published',title:'Campagna Alias',copy:'Testo "alias" & <b> prova',
    image:'/9j/2Q==',internalNote:'Nota interna riservata',input,startsAt:past,endsAt:future});
  row('studio-campaigns','profile-campaign','team-qa',{status:'published',profileId:'profilo-qa',title:'Campagna Profilo',
    copy:'Parola '.repeat(50),input,startsAt:past,endsAt:future});
  return binding;
}

test('old public routes redirect to the canonical Studio55 address without sensitive queries',async()=>{
  const old='https://studio55.quadrellif90.workers.dev';
  const cases=new Map([
    ['/',canonicalOrigin+'/laboratorio/'],
    ['/laboratorio',canonicalOrigin+'/laboratorio/'],
    ['/studio',canonicalOrigin+'/laboratorio/'],
    ['/studio?secret=private',canonicalOrigin+'/laboratorio/'],
    ['/p/spiaggia-55-bellaria',canonicalOrigin+'/laboratorio/p/spiaggia-55-bellaria'],
    ['/p/spiaggia-55-bellaria?token=private',canonicalOrigin+'/laboratorio/p/spiaggia-55-bellaria'],
    ['/media/campagne/7f12f979-8237-4f47-540e-7fb6241ff52a.jpg',canonicalOrigin+'/laboratorio/campagna/7f12f979-8237-4f47-540e-7fb6241ff52a/immagine.jpg'],
    ['/media/campaigns/7f12f979-8237-4f47-540e-7fb6241ff52a.jpg',canonicalOrigin+'/laboratorio/campagna/7f12f979-8237-4f47-540e-7fb6241ff52a/immagine.jpg'],
    ['/media/campagne/qa-camp-1.jpg',canonicalOrigin+'/laboratorio/campagna/qa-camp-1/immagine.jpg']
  ]);
  for(const [path,location] of cases){
    const response=studioHandoff(new Request(old+path));
    assert.equal(response?.status,302,path);
    assert.equal(response.headers.get('location'),location,path);
    const worker=redirectWorker.fetch(new Request(old+path),{});
    assert.equal(worker.status,302,path);
    assert.equal(worker.headers.get('location'),location,path);
  }
  assert.equal(studioHandoff(new Request(old+'/studio',{method:'POST'})),null);
  assert.equal(studioHandoff(new Request(old+'/media/campagne/bad!.jpg')),null);
  assert.equal(studioHandoff(new Request(old+'/sconosciuta')),null);
  const appwrite='https://studio55.fra.appwrite.run';
  assert.equal(studioHandoff(new Request(appwrite+'/studio'),appwrite).headers.get('location'),appwrite+'/laboratorio/');
});

test('public pages and the Kilo client use the canonical new address',async()=>{
  const binding=database();
  const origin='https://studio55-cloud.example.workers.dev';
  const page=async path=>{
    const response=await nativeStudio(new Request(origin+path),{DB:binding});
    assert.equal(response.status,200,path);
    return response.text();
  };
  const app=await page('/laboratorio/');
  assert.match(app,/rel="canonical" href="https:\/\/studio55-cloud\.quadrellif90\.workers\.dev\/laboratorio\/"/);

  const campaign=await page('/laboratorio/campagna/alias-campaign');
  assert.match(campaign,new RegExp('rel="canonical" href="'+canonicalOrigin.replaceAll('.','\\.')+'/laboratorio/campagna/alias-campaign"'));
  const meta=(html,key)=>html.match(new RegExp('<meta (?:property|name)="'+key+'" content="([^"]*)"'))?.[1];
  const campaignUrl=canonicalOrigin+'/laboratorio/campagna/alias-campaign';
  assert.equal(meta(campaign,'og:title'),'Campagna Alias');
  assert.equal(meta(campaign,'og:description'),'Testo &quot;alias&quot; &amp; &lt;b&gt; prova');
  assert.equal(meta(campaign,'og:url'),campaignUrl);
  assert.equal(meta(campaign,'og:image'),campaignUrl+'/immagine.jpg');
  assert.equal(meta(campaign,'twitter:card'),'summary_large_image');
  assert.equal(meta(campaign,'twitter:title'),'Campagna Alias');
  assert.equal(meta(campaign,'twitter:description'),'Testo &quot;alias&quot; &amp; &lt;b&gt; prova');
  assert.equal(meta(campaign,'twitter:image'),campaignUrl+'/immagine.jpg');
  assert.equal(meta(campaign,'og:type'),'website');
  assert.doesNotMatch(campaign,/Valore riservato QA|Nota interna riservata/);

  const longCampaign=await page('/laboratorio/campagna/profile-campaign');
  const longDescription=meta(longCampaign,'og:description');
  assert.ok(longDescription.length<=160);
  assert.ok(longDescription.endsWith('…'));
  assert.equal(meta(longCampaign,'og:image'),undefined);
  assert.equal(meta(longCampaign,'twitter:image'),undefined);
  assert.equal(meta(longCampaign,'twitter:card'),'summary');

  const alias=await page('/laboratorio/p/alias-qa');
  assert.match(alias,new RegExp('rel="canonical" href="'+canonicalOrigin.replaceAll('.','\\.')+'/laboratorio/p/alias-qa"'));
  assert.match(alias,/href="\/laboratorio\/campagna\/alias-campaign"/);
  assert.equal(meta(alias,'og:title'),'Alias QA · Studio55');
  assert.equal(meta(alias,'og:description'),'Campagne e offerte attive di Alias QA.');
  assert.equal(meta(alias,'og:url'),canonicalOrigin+'/laboratorio/p/alias-qa');
  assert.equal(meta(alias,'twitter:card'),'summary');
  assert.equal(meta(alias,'og:image'),undefined);
  assert.equal(meta(alias,'twitter:image'),undefined);

  const profile=await page('/laboratorio/sede/team-qa/profilo-qa');
  assert.match(profile,new RegExp('rel="canonical" href="'+canonicalOrigin.replaceAll('.','\\.')+'/laboratorio/sede/team-qa/profilo-qa"'));
  assert.match(profile,/href="\/laboratorio\/campagna\/profile-campaign"/);
  assert.equal(meta(profile,'og:title'),'Profilo QA · Campagne');
  assert.equal(meta(profile,'og:description'),'Campagne e offerte attive di Profilo QA.');
  assert.equal(meta(profile,'og:url'),canonicalOrigin+'/laboratorio/sede/team-qa/profilo-qa');
  assert.equal(meta(profile,'twitter:card'),'summary');
  assert.equal(meta(profile,'og:image'),undefined);
  assert.equal(meta(profile,'twitter:image'),undefined);

  const manifest=kiloClientDocument();
  assert.equal(manifest.client_id,canonicalOrigin+'/laboratorio/oauth/kilo-client.json');
  assert.deepEqual(manifest.redirect_uris,[canonicalOrigin+'/laboratorio/?kilo=1','http://127.0.0.1:3000/laboratorio/?kilo=1']);
  assert.equal(kiloDiscovery(canonicalOrigin).clientId,manifest.client_id);
  assert.equal(kiloDiscovery(canonicalOrigin).redirectUri,canonicalOrigin+'/laboratorio/?kilo=1');
  assert.equal(kiloDiscovery('https://studio55.fra.appwrite.run'),null);
});
