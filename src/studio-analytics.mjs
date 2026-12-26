import { createHash } from 'node:crypto';

export const analyticsKind='studio-analytics';
const channelLabels={instagram:'Instagram',facebook:'Facebook',whatsapp:'WhatsApp',email:'Email',google:'Google',web:'Sito web',direct:'Diretto o senza canale'};
const variantLabels={experience:'Esperienza',savings:'Risparmio','':'Senza variante'};
const channelIDs=new Set(Object.keys(channelLabels));
const variantIDs=new Set(['experience','savings']);
const types=new Set(['views','clicks','submissions']);
const int=value=>Number.isInteger(value)&&value>=0?value:0;
const id=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(value)?value:'';
const channel=value=>channelIDs.has(value)?value:'direct';
const variant=value=>variantIDs.has(value)?value:'';
const conversion=(views,submissions)=>views>0?Math.round((submissions/views)*1000)/10:0;
const rowID=(...parts)=>createHash('sha256').update(['analytics',...parts].join(':')).digest('hex').slice(0,32);
function parse(value){
  try {
    const data=JSON.parse(value);
    return data&&typeof data==='object'&&!Array.isArray(data)?data:{};
  } catch { return {}; }
}
function normalise(payload){
  return {
    campaignId:id(payload.campaignId),
    profileId:id(payload.profileId),
    channel:channel(payload.channel),
    variant:variant(payload.variant),
    views:int(payload.views),
    clicks:int(payload.clicks),
    submissions:int(payload.submissions)
  };
}
function summary(entries){
  const totals={views:0,clicks:0,submissions:0,conversion:0};
  const channels=new Map(),variants=new Map();
  for(const entry of entries){
    if(!entry.views&&!entry.clicks&&!entry.submissions)continue;
    totals.views+=entry.views;totals.clicks+=entry.clicks;totals.submissions+=entry.submissions;
    const currentChannel=channels.get(entry.channel)??{id:entry.channel,label:channelLabels[entry.channel]??entry.channel,
      views:0,clicks:0,submissions:0,conversion:0};
    currentChannel.views+=entry.views;currentChannel.clicks+=entry.clicks;currentChannel.submissions+=entry.submissions;
    channels.set(entry.channel,currentChannel);
    const currentVariant=variants.get(entry.variant)??{id:entry.variant,label:variantLabels[entry.variant]??entry.variant,
      views:0,clicks:0,submissions:0,conversion:0};
    currentVariant.views+=entry.views;currentVariant.clicks+=entry.clicks;currentVariant.submissions+=entry.submissions;
    variants.set(entry.variant,currentVariant);
  }
  totals.conversion=conversion(totals.views,totals.submissions);
  const channelList=[...channels.values()].map(item=>({...item,conversion:conversion(item.views,item.submissions)}))
    .sort((a,b)=>b.views-a.views||b.clicks-a.clicks||a.label.localeCompare(b.label,'it'));
  const order=['experience','savings',''];
  const variantList=[...variants.values()].map(item=>({...item,conversion:conversion(item.views,item.submissions)}))
    .sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)||a.label.localeCompare(b.label,'it'));
  return {totals,channels:channelList,variants:variantList};
}
export function emptyAnalyticsSummary(){
  return {totals:{views:0,clicks:0,submissions:0,conversion:0},channels:[],variants:[],profileViews:0};
}
export async function incrementAnalytics(db,event={}){
  if(!db)return false;
  const studio=id(event.studio);
  if(!studio||!types.has(event.type))return false;
  const campaignId=id(event.campaignId);
  const profileId=id(event.profileId);
  const channelKey=channel(event.channel);
  const variantKey=variant(event.variant);
  const key=rowID(studio,campaignId,profileId,channelKey,variantKey);
  const now=new Date().toISOString();
  const initial=JSON.stringify({campaignId,profileId,channel:channelKey,variant:variantKey,
    views:event.type==='views'?1:0,clicks:event.type==='clicks'?1:0,submissions:event.type==='submissions'?1:0});
  const add=type=>event.type===type?1:0;
  await db.prepare(`INSERT INTO studio_rows (kind,id,studio,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT(kind,id) DO UPDATE SET
      payload=json_set(payload,
        '$.views',COALESCE(json_extract(payload,'$.views'),0)+?,
        '$.clicks',COALESCE(json_extract(payload,'$.clicks'),0)+?,
        '$.submissions',COALESCE(json_extract(payload,'$.submissions'),0)+?),
      updated_at=excluded.updated_at`)
    .bind(analyticsKind,key,studio,initial,now,now,add('views'),add('clicks'),add('submissions')).run();
  return true;
}
export async function readAnalyticsEntries(db,studio,campaignId=null){
  if(!db)return [];
  const workspace=id(studio);
  if(!workspace)return [];
  const result=campaignId===null
    ? await db.prepare('SELECT payload FROM studio_rows WHERE kind = ? AND studio = ?').bind(analyticsKind,workspace).all()
    : await db.prepare("SELECT payload FROM studio_rows WHERE kind = ? AND studio = ? AND json_extract(payload,'$.campaignId') = ?")
      .bind(analyticsKind,workspace,id(campaignId)).all();
  return (result?.results??[]).map(row=>normalise(parse(row.payload)));
}
export async function campaignAnalyticsSummary(db,studio,campaignId){
  const target=id(campaignId);
  if(!db||!target)return summary([]);
  const entries=await readAnalyticsEntries(db,studio,target);
  return summary(entries.filter(entry=>entry.campaignId===target));
}
export async function workspaceAnalyticsSummary(db,studio,{profileId='',allowedProfiles=null}={}){
  if(!db)return emptyAnalyticsSummary();
  const entries=(await readAnalyticsEntries(db,studio)).filter(entry=>{
    if(allowedProfiles&&!allowedProfiles.includes(entry.profileId))return false;
    if(profileId&&entry.profileId!==profileId)return false;
    return true;
  });
  const profileViews=entries.filter(entry=>!entry.campaignId).reduce((total,entry)=>total+entry.views,0);
  const value=summary(entries.filter(entry=>entry.campaignId));
  return {...value,profileViews};
}
export async function campaignTotalsMap(db,studio,allowedProfiles=null){
  if(!db)return null;
  const entries=(await readAnalyticsEntries(db,studio)).filter(entry=>
    entry.campaignId&&(!allowedProfiles||allowedProfiles.includes(entry.profileId)));
  const grouped=new Map();
  for(const entry of entries){
    const list=grouped.get(entry.campaignId)??[];
    list.push(entry);grouped.set(entry.campaignId,list);
  }
  const totals={};
  for(const [campaignId,list] of grouped)totals[campaignId]=summary(list).totals;
  return totals;
}
export async function clearCampaignAnalytics(db,studio,campaignId){
  if(!db)return 0;
  const workspace=id(studio),target=id(campaignId);
  if(!workspace||!target)return 0;
  const result=await db.prepare("DELETE FROM studio_rows WHERE kind = ? AND studio = ? AND json_extract(payload,'$.campaignId') = ?")
    .bind(analyticsKind,workspace,target).run();
  return Number(result?.meta?.changes??0);
}
