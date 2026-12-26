import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { nativeStudio } from '../src/studio-native.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const asset=path=>nativeStudio(new Request(origin+'/laboratorio/'+path),{APP_REVISION:'revB'});

function workerHarness(){
  const cacheStore=new Map();
  const listeners=new Map();
  const messages=[];
  const client={postMessage:data=>messages.push(data)};
  const context={
    URL,
    caches:{
      async open(name){
        if(!cacheStore.has(name))cacheStore.set(name,new Map());
        const entries=cacheStore.get(name);
        return {
          async addAll(files){for(const file of files)entries.set(file,true);},
          async match(key){return entries.get(key)??null;}
        };
      },
      async keys(){return [...cacheStore.keys()];},
      async delete(name){return cacheStore.delete(name);}
    },
    self:{
      location:{origin},
      addEventListener(type,handler){listeners.set(type,handler);},
      async skipWaiting(){},
      clients:{async claim(){},async matchAll(){return [client];}}
    }
  };
  context.globalThis=context;
  return {context,cacheStore,listeners,messages};
}

async function dispatch(harness,type,event={}){
  const handler=harness.listeners.get(type);
  assert.equal(typeof handler,'function',type);
  let pending;
  handler({...event,waitUntil(value){pending=Promise.resolve(value);}});
  if(pending)await pending;
}

test('the app shell includes the update banner and injects the served revision',async()=>{
  const shell=await asset('');
  assert.equal(shell.status,200);
  const html=await shell.text();
  assert.match(html,/id="update-banner"/);
  assert.match(html,/Nuova versione disponibile/);
  assert.match(html,/id="update-button">Aggiorna</);
  const scriptResponse=await asset('studio.js');
  assert.equal(scriptResponse.status,200);
  const script=await scriptResponse.text();
  assert.ok(script.includes('const loadedRevision="revB";'));
  assert.doesNotMatch(script,/__STUDIO55_REVISION__/);
  assert.match(script,/studio55-update-ready/);
  assert.match(script,/clearOldCaches/);
  assert.match(script,/location\.reload\(\)/);
});

test('the service worker caches the new revision and notifies clients when an older cache exists',async()=>{
  const sw=await asset('sw.js');
  assert.equal(sw.status,200);
  const code=await sw.text();
  assert.match(code,/const revision = "revB";/);
  assert.match(code,/studio55-native-revB/);

  const update=workerHarness();
  update.cacheStore.set('studio55-native-revA',new Map());
  vm.runInNewContext(code,update.context);
  await dispatch(update,'install');
  assert.deepEqual([...update.cacheStore.keys()].sort(),['studio55-native-revA','studio55-native-revB']);
  assert.deepEqual([...update.cacheStore.get('studio55-native-revB').keys()].sort(),
    ['/laboratorio/','/laboratorio/manifest.webmanifest','/laboratorio/studio.css','/laboratorio/studio.js']);
  assert.equal(update.messages.length,0);
  await dispatch(update,'activate');
  assert.deepEqual(JSON.parse(JSON.stringify(update.messages)),[{type:'studio55-update-ready',revision:'revB',cache:'studio55-native-revB',previous:['studio55-native-revA']}]);
  assert.equal(update.cacheStore.has('studio55-native-revA'),true);

  const first=workerHarness();
  vm.runInNewContext(code,first.context);
  await dispatch(first,'install');
  await dispatch(first,'activate');
  assert.equal(first.messages.length,0);
  assert.deepEqual([...first.cacheStore.keys()],['studio55-native-revB']);
});
