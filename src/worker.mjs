import { creativePath, drawCreative, encodeCreative, publicCreative } from './creative.mjs';
import { publishedOrigin, studioBrand } from './branding.mjs';
import { integrations } from './integrations.mjs';
import { offlineStudio } from './offline.mjs';
import { studioFrame } from './studio-frame.mjs';
import { studio } from './studio.mjs';
import { studioPricing } from './studio-pricing.mjs';
import { replicate } from './replication.mjs';
import { browser } from './browser.mjs';
import { aiGateway } from './ai.mjs';
import { meta } from './meta.mjs';
import { linkedin } from './linkedin.mjs';
import { socialCallback, socialText } from './social.mjs';
import { boundedText } from './request-body.mjs';

import { appShell, appStyles, pwaAsset, publicPage } from './presentation.mjs';

const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY'};
const reply=(body,status=200,type='application/json',extra={})=>new Response(type==='application/json'?JSON.stringify(body):body,{status,headers:{...headers,'content-type':type,...extra}});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const rpc=(id,result)=>reply({jsonrpc:'2.0',id,result});
const err=(id,code,message)=>reply({jsonrpc:'2.0',id,error:{code,message}});
const tools=[{name:'list_workspaces',description:'Read only: workspaces accessible to signed-in user',inputSchema:{type:'object',properties:{},additionalProperties:false}},{name:'list_campaigns',description:'Read only: campaigns in an authorized workspace',inputSchema:{type:'object',properties:{workspace_id:{type:'string',format:'uuid'}},required:['workspace_id'],additionalProperties:false}}];
async function mcp(request,env){
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return reply({error:'Origin forbidden'},403);
 const token=request.headers.get('authorization');if(!token||!/^Bearer [A-Za-z0-9._-]+$/.test(token))return reply({error:'Authentication required'},401);
 const h={apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:token};
 const u=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:h});if(!u.ok)return reply({error:'Invalid session'},401);
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 const raw=await boundedText(request,16000);if(raw===null)return reply({error:'Too large'},413);
 let b;try{b=JSON.parse(raw)}catch{return err(null,-32700,'Parse error')}
 if(!b||b.jsonrpc!=='2.0'||typeof b.method!=='string')return err(null,-32600,'Invalid request');
 if(b.method==='notifications/initialized'&&!('id'in b))return new Response(null,{status:202,headers});
 if(b.method==='initialize')return rpc(b.id,{protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'studio55',version:'0.1.0'}});
 if(b.method==='ping')return rpc(b.id,{});
 if(b.method==='tools/list')return rpc(b.id,{tools});
 if(b.method!=='tools/call')return err(b.id,-32601,'Method not found');
 let path;const a=b.params?.arguments??{};
 if(b.params?.name==='list_workspaces')path='workspaces?select=id,name,slug,sector&limit=100';
 else if(b.params?.name==='list_campaigns'&&uuid.test(a.workspace_id??''))path='campaigns?select=id,title,body,channel,status&workspace_id=eq.'+a.workspace_id+'&limit=100';
 else return err(b.id,-32602,'Unknown tool or invalid workspace');
 const r=await fetch(env.SUPABASE_URL+'/rest/v1/'+path,{headers:h});if(!r.ok)return rpc(b.id,{isError:true,content:[{type:'text',text:'Data access failed'}]});
 return rpc(b.id,{content:[{type:'text',text:JSON.stringify(await r.json())}]});
}
export default {
 async scheduled(_event, env) {
  await replicate(env);
 },
 async fetch(request,env){
  try{
   const path=new URL(request.url).pathname;
   if(path==='/mcp')return await mcp(request,env);
   if(path==='/api/ai')return await aiGateway(request,env);
   if(path==='/api/social/linkedin')return await linkedin(request,env);
   if(path==='/api/social/meta')return await meta(request,env);
   if(request.method!=='GET')return reply({error:'Method not allowed'},405);
   if(/^\/oauth\/(linkedin|meta)(\.js)?$/.test(path))return socialCallback(path);
   if(path==='/health')return reply({status:'ok',version:'0.2.0',revision:env.APP_REVISION??'local'});
   if(path==='/config'){
    if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return reply({error:'Missing database configuration'},503);
    return reply({url:env.SUPABASE_URL,key:env.SUPABASE_PUBLISHABLE_KEY,...(env.STUDIO_PRIMARY_ORIGIN ? {primaryOrigin:publishedOrigin(env,request.url)} : {})});
   }
   if(path==='/app.js')return reply(`(${browser.toString()})(${studio.toString()},(${studioPricing.toString()})(),${studioFrame.toString()},(${offlineStudio.toString()})(),${integrations.toString()},${socialText.toString()},${JSON.stringify(studioBrand)},${drawCreative.toString()},${encodeCreative.toString()},${creativePath.toString()});`,200,'application/javascript; charset=utf-8');
   if(path==='/style.css')return reply(appStyles,200,'text/css; charset=utf-8');
   const asset=pwaAsset(path,env.APP_REVISION);
   if(asset)return asset;
   if(path==='/'||path==='/studio')return appShell(env.SUPABASE_URL,headers,{canonical:publishedOrigin(env,request.url)+path,legacy:env.STUDIO_LEGACY_ADDRESS==='true'});
   const imageId=/^\/media\/campaigns\/([a-f0-9-]{36})\.jpg$/.exec(path)?.[1];
   if(imageId&&uuid.test(imageId))return await publicCreative(imageId,env,headers);
   const slug=/^\/p\/([a-z0-9][a-z0-9-]{2,62})$/.exec(path)?.[1];
   if(slug)return await publicPage(slug,env,headers,publishedOrigin(env,request.url)+path);
   return reply({error:'Not found'},404);
  }catch{return reply({error:'Service unavailable'},503)}
 }
};
