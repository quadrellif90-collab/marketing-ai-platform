import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { nativeStudio } from '../src/studio-native.mjs';
import { hashPassword } from '../src/d1-backend.mjs';
import { campaignGraphics } from '../src/campaign-graphics.mjs';
import { workspaceBackup } from '../src/workspace-backup.mjs';
import { businessWorkspace } from '../src/business-workspace.mjs';

const origin='https://studio55-cloud.example.workers.dev';
const schema=await readFile(new URL('../cloudflare/d1-schema.sql',import.meta.url),'utf8');
const stamp='2026-12-27T10:00:00.000Z';

function database(){
  const db=new DatabaseSync(':memory:');
  db.exec(schema);
  const binding={
    prepare(sql){
      const statement=db.prepare(sql);
      const wrap=params=>({
        all:async()=>({success:true,results:statement.all(...params)}),
        run:async()=>{
          const result=statement.run(...params);
          return {success:true,meta:{changes:Number(result.changes)}};
        },
        first:async()=>statement.get(...params)??null
      });
      return {...wrap([]),bind(...params){return wrap(params);}};
    }
  };
  return {db,binding};
}

async function seed(){
  const {db,binding}=database();
  db.prepare('INSERT INTO studio_users (id,email,name,password,created_at) VALUES (?,?,?,?,?)')
    .run('owner-motion','owner-m@example.invalid','Titolare Video',await hashPassword('password owner motion'),stamp);
  db.prepare('INSERT INTO studio_teams (id,name,created_at) VALUES (?,?,?)').run('team-motion','Azienda Video',stamp);
  db.prepare('INSERT INTO studio_memberships (id,team_id,user_id,email,name,roles,confirm,secret,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('m-owner','team-motion','owner-motion','owner-m@example.invalid','Titolare Video',JSON.stringify(['owner']),1,null,stamp);
  db.prepare('INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('studio-workspaces','team-motion',null,JSON.stringify({name:'Azienda Video',sector:'generic'}),stamp,stamp);
  return {db,binding};
}

async function login(binding){
  const response=await nativeStudio(new Request(origin+'/laboratorio/api/auth/login',{
    method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({email:'owner-m@example.invalid',password:'password owner motion'})
  }),{DB:binding});
  assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie')??'';
  const secret=decodeURIComponent(/__Host-studio55=([^;]+);/.exec(cookie)?.[1]??'');
  assert.match(secret,/^[0-9a-f]{64}$/);
  return secret;
}

const call=(binding,path,{cookie,method='GET',data}={})=>nativeStudio(new Request(origin+'/laboratorio/api/'+path,{
  method,headers:{origin,'content-type':'application/json',...(cookie?{cookie:'__Host-studio55='+cookie}:{})},
  body:data===undefined?undefined:JSON.stringify(data)
}),{DB:binding});

function mockContext(){
  const calls={fill:[],pathFills:[],text:[],images:[],gradients:[],roundRects:[]};
  const ctx={
    font:'',fillStyle:'',strokeStyle:'',lineWidth:0,globalAlpha:1,textBaseline:'top',
    save(){},restore(){},translate(){},scale(){},beginPath(){},rect(){},clip(){},arc(){},stroke(){},
    fillRect(x,y,width,height){calls.fill.push({x,y,width,height,style:this.fillStyle});},
    fill(){calls.pathFills.push(this.fillStyle);},
    roundRect(x,y,width,height,radius){calls.roundRects.push({x,y,width,height,radius});},
    drawImage(...args){calls.images.push(args);},
    fillText(text,x,y,maxWidth){calls.text.push({text:String(text),x,y,maxWidth,style:this.fillStyle,alpha:this.globalAlpha,font:this.font});},
    measureText(text){const size=Number(/(\d+)px/.exec(this.font)?.[1]||16);return {width:String(text).length*size*.5};},
    createLinearGradient(){const gradient={stops:[],addColorStop(offset,color){gradient.stops.push({offset,color});}};calls.gradients.push(gradient);return gradient;}
  };
  return {ctx,calls};
}

test('motion templates keep duration within fifteen seconds and default invalid controls',()=>{
  const graphics=campaignGraphics();
  assert.deepEqual(graphics.motion(),{template:'reel',duration:8});
  assert.deepEqual(graphics.motion({template:'story',duration:'12'}),{template:'story',duration:12});
  assert.deepEqual(graphics.motion({template:'reel',duration:99}),{template:'reel',duration:15});
  assert.deepEqual(graphics.motion({template:'reel',duration:2}),{template:'reel',duration:5});
  assert.deepEqual(graphics.motion({template:'altro',duration:'',ignored:true}),{template:'reel',duration:8});
});

test('reel and animated story frames draw title, photo, price and call to action with brand colours',()=>{
  const graphics=campaignGraphics();
  const options={width:720,height:1280,image:{width:1080,height:1920},title:'Settimana al mare con ombrellone e lettini',
    brand:'Spiaggia 55',identity:{background:'#123456',accent:'#abcdef'},callToAction:'Prenota ora',
    price:'279,00 €',saving:'Risparmi 41,00 €'};
  for(const template of ['reel','story']){
    const start=mockContext();
    const canvas={width:0,height:0,getContext:()=>start.ctx};
    graphics.motionFrame(canvas,{...options,template},0);
    assert.equal(canvas.width,720);
    assert.equal(canvas.height,1280);
    assert.equal(start.calls.text.length,0);

    const middle=mockContext();
    graphics.motionFrame({width:0,height:0,getContext:()=>middle.ctx},{...options,template},.45);
    const middleText=middle.calls.text.map(item=>item.text).join(' ');
    assert.doesNotMatch(middleText,/Prenota ora/);
    assert.ok(middle.calls.images.some(args=>args[0]===options.image));

    const end=mockContext();
    graphics.motionFrame({width:0,height:0,getContext:()=>end.ctx},{...options,template},1);
    assert.ok(end.calls.images.some(args=>args[0]===options.image));
    const text=end.calls.text.map(item=>item.text);
    const joined=text.join(' ');
    assert.match(joined,/Settimana al mare/);
    assert.match(joined,/279,00/);
    assert.match(joined,/Risparmi 41,00/);
    assert.match(joined,/Prenota ora/);
    assert.ok(text.includes('Spiaggia 55'));
    assert.ok(end.calls.fill.some(call=>call.style==='#123456'));
    assert.ok(end.calls.pathFills.includes('#abcdef'));
  }

  const noImage=mockContext();
  graphics.motionFrame({width:0,height:0,getContext:()=>noImage.ctx},{...options,template:'story',image:null,price:undefined,saving:undefined},1);
  assert.equal(noImage.calls.images.length,0);
  assert.match(noImage.calls.text.map(item=>item.text).join(' '),/Prenota ora/);
});

test('campaign drafts keep motion template and parameters while the JPEG stays unchanged',async()=>{
  const {db,binding}=await seed();
  const cookie=await login(binding);
  const input={brand:'Azienda Video',offer:'Offerta QA',price:'20',list:'25',cost:'10',floor:'15',margin:'10',
    comparable:true,period:'Giugno',conditions:'Condizioni QA'};
  const path='aziende/team-motion/campagne/camp-motion';
  const created=await call(binding,path,{cookie,method:'PUT',data:{status:'draft',input,title:'Reel QA',copy:'Testo QA',
    image:'/9j/2Q==',motion:{template:'story',duration:20,ignored:'excluded'}}});
  assert.equal(created.status,201);
  const draft=await created.json();
  assert.deepEqual(draft.motion,{template:'story',duration:15});
  assert.equal(draft.image,'/9j/2Q==');

  const updated=await call(binding,path,{cookie,method:'PUT',data:{status:'draft',input,title:'Reel QA',copy:'Testo QA',
    image:draft.image,motion:{template:'reel',duration:6},version:draft.updatedAt}});
  assert.equal(updated.status,200);
  const changed=await updated.json();
  assert.deepEqual(changed.motion,{template:'reel',duration:6});
  assert.equal(changed.image,draft.image);

  const reopened=await(await call(binding,path,{cookie})).json();
  assert.deepEqual(reopened.motion,{template:'reel',duration:6});
  assert.equal(reopened.image,'/9j/2Q==');
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM studio_rows WHERE kind='studio-campaigns' AND id='camp-motion'").get().count,1);

  const invalid=await call(binding,path,{cookie,method:'PUT',data:{status:'draft',input,title:'Reel QA',copy:'Testo QA',
    image:draft.image,motion:'veloce',version:reopened.updatedAt}});
  assert.equal(invalid.status,400);

  const plain=await call(binding,'aziende/team-motion/campagne/camp-plain',{cookie,method:'PUT',
    data:{status:'draft',input,title:'Senza video',copy:'Testo',image:'/9j/2Q=='}});
  assert.equal(plain.status,201);
  assert.equal((await plain.json()).motion,undefined);
});

test('motion controls and local video export are present in the served Laboratory',async()=>{
  const {binding}=await seed();
  const html=await(await nativeStudio(new Request(origin+'/laboratorio/'),{DB:binding})).text();
  assert.match(html,/id="motion-template"/);
  assert.match(html,/id="motion-duration"[^>]*min="5"[^>]*max="15"/);
  assert.match(html,/id="motion-canvas"/);
  assert.match(html,/id="motion-play"/);
  assert.match(html,/id="motion-export"/);
  assert.match(html,/id="motion-share"/);
  assert.match(html,/Reel e Storia animata/);
  const script=await(await nativeStudio(new Request(origin+'/laboratorio/studio.js'),{DB:binding})).text();
  assert.match(script,/MediaRecorder/);
  assert.match(script,/captureStream/);
  assert.match(script,/motionFrame/);
  assert.match(script,/navigator\.share/);
});

test('portable backups carry the motion settings and reject invalid durations',()=>{
  const backup=workspaceBackup(),config=businessWorkspace().config;
  const data=backup.build({id:'team-motion',name:'Azienda Video'},[
    {id:'camp-motion',title:'Reel QA',input:{offer:'Offerta'},copy:'Testo',image:'/9j/2Q==',mode:'experience',status:'draft',
      motion:{template:'story',duration:12}}
  ],config);
  assert.deepEqual(data.campaigns[0].motion,{template:'story',duration:12});
  assert.throws(()=>backup.build({id:'team-motion',name:'Azienda Video'},[
    {id:'camp-motion',title:'Reel QA',input:{offer:'Offerta'},copy:'Testo',image:'/9j/2Q==',mode:'experience',status:'draft',
      motion:{template:'story',duration:20}}
  ],config),/backup non è compatibile/);
});
