import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const [kit] = process.argv.slice(2);
if (process.argv.length !== 3 || !kit) throw Error('Usage: node scripts/import-studio55.mjs <extracted original kit>');
const original = 'https://spiaggia55-marketing-studio-2027.area-di-lavo-3477.chatgpt.site';
const read = file => readFile(join(kit,file),'utf8');
const [state,rendered,strategy,handoff,briefing] = await Promise.all([
  read('dati/Archivio_iniziale_Spiaggia55.json').then(JSON.parse),
  read('dati/Campagne_testi_risolti.json').then(JSON.parse),
  read('STRATEGIA.md'),
  read('AGENT_HANDOFF.md'),
  read('PASSAGGIO_AGENTE.md')
]);
if (state.meta?.app !== 'spiaggia55-studio' || state.schemaVersion !== 1 || state.settings?.year !== 2027 ||
    state.campaigns?.length !== 30 || state.tasks?.length !== 32) throw Error('Expected the original 2027 kit');

const renderedById = new Map(rendered.map(row=>[row.id,row]));
const day = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') || new Date(value).toISOString().slice(0,10) !== value) {
    throw Error('Invalid original planning date');
  }
  return value;
};
const campaigns = state.campaigns.map(campaign => {
  const resolved = renderedById.get(campaign.id);
  if (!resolved?.resolvedBody || campaign.status !== 'draft') throw Error('Missing original campaign draft');
  const body = [
    resolved.resolvedSubject && 'Oggetto: ' + resolved.resolvedSubject,
    resolved.resolvedHeadline, resolved.resolvedBody, resolved.resolvedCta
  ].filter(Boolean).join('\n\n');
  if (/{{/.test(body)) throw Error('Unexpected placeholders in the prepared campaign');
  return {
    key:campaign.id,title:campaign.title,body,channel:campaign.channel,
    editorial_date:day(campaign.scheduledDate),
    legacy_data:{...campaign,reviewNotes:resolved.reviewNotes}
  };
});
const roadmap = state.tasks.map(task => ({
  key:task.id,title:task.title,description:task.description,due_date:day(task.dueDate),
  completed:task.status === 'done',legacy_data:task
}));
const codes = {A1:'1ª fila, 1 lettino',A2:'1ª fila, 2 lettini',B1:'2ª fila, 1 lettino',B2:'2ª fila, 2 lettini',C1:'Dalla 3ª fila, 1 lettino',C2:'Dalla 3ª fila, 2 lettini'};
const catalog = [];
for (const [season, label] of [['low','Bassa stagione'],['high','Alta stagione']]) {
  for (const [code,configuration] of Object.entries(codes)) {
    const totals = state.pricing[season]?.[code];
    if (!Array.isArray(totals) || totals.length !== 31) throw Error('Incomplete tariff matrix');
    const daily = state.pricing.extended?.[season]?.[code];
    for (const [index,amount] of [...totals,daily].entries()) {
      if (!Number.isFinite(amount) || amount <= 0) throw Error('Invalid tariff');
      const days = index + 1;
      const extended = days === 32;
      const price_cents = Math.round(amount * 100);
      const duration = extended ? 'oltre 31 giorni' : days === 1 ? '1 giorno' : days + ' giorni';
      const unit = extended ? 'al giorno per tutto il soggiorno continuativo' : 'totale per il periodo nella stessa fascia';
      catalog.push({
        key:`${season}-${code}-${days}`,name:`2027 · ${label} · ${code} · ${duration}`,
        description:`Ombrellone, ${configuration}. Tariffa massima ${unit}. Confermare il prezzo praticato prima della pubblicazione.`,
        price_cents,attributes:{season,code,days:extended ? null : days,unit:extended ? 'daily' : 'total',source:state.pricing.source,pricingConfirmed:false}
      });
    }
  }
}
const assets = [
  {key:'strategy',title:'Strategia marketing Spiaggia 55 · 2027',body:strategy},
  {key:'briefing',title:'Dossier operativo e passaggio di consegne · 2027',body:briefing},
  {key:'rules',title:'Regole del listino e note del progetto · 2027',body:
    state.notes+'\n\nSupplementi del listino · Lettino extra 7 €, lettino singolo 10 €, cane 3–5 €.\n\n'+original+'/listino-2027.pdf'},
  {key:'downloads',title:'Materiali originali · PDF, grafiche, email e calendario',body:[
    'Il kit contiene 8 grafiche PNG e 8 SVG, 5 email HTML/EML, il calendario ICS e i documenti originali.',
    original,original+'/downloads/Campagne_Spiaggia55_2027.zip',
    original+'/downloads/Piano_operativo_Spiaggia55_2027.pdf',original+'/listino-2027.pdf'
  ].join('\n\n')}
];
const prompt = handoff.match(/^> (Sto continuando il progetto Spiaggia 55 Studio\..+)$/m)?.[1];
if (!prompt || assets.some(asset=>asset.body.length>20000)) throw Error('Missing or oversized original document');
const prompts = [{key:'agent-handoff',title:'Prompt di continuità · Spiaggia 55 Studio',body:prompt}];

for (const rows of [campaigns,roadmap,catalog,assets,prompts]) {
  if (new Set(rows.map(row=>row.key)).size !== rows.length) throw Error('Duplicate original record');
}

const encoded = Buffer.from(JSON.stringify({campaigns,roadmap,catalog,assets,prompts})).toString('base64');
const tables = [
  ['campaigns','campaigns','title,body,channel,editorial_date,legacy_data','title text,body text,channel text,editorial_date date,legacy_data jsonb'],
  ['roadmap','roadmap_tasks','title,description,due_at,completed,legacy_data','title text,description text,due_date date,completed boolean,legacy_data jsonb',
    "title,description,(due_date + time '12:00') at time zone 'Europe/Rome',completed,legacy_data"],
  ['catalog','catalog_items','name,description,price_cents,attributes','name text,description text,price_cents bigint,attributes jsonb'],
  ['assets','content_assets','title,body','title text,body text'],
  ['prompts','prompts','title,body','title text,body text']
];
const inserts = tables.map(([key,table,columns,types,values=columns])=>`
  insert into public.${table}(id,workspace_id,${columns})
  select md5(target::text || ':studio55-2027:${key}:' || key)::uuid,target,${values}
  from jsonb_to_recordset(payload->'${key}') as item(key text,${types})
  on conflict (id) do nothing;
`).join('');
process.stdout.write(`
do $import$
declare
  target uuid;
  payload jsonb := convert_from(decode('${encoded}','base64'),'UTF8')::jsonb;
begin
  select w.id into strict target
  from public.workspaces w join auth.users u on u.id=w.owner_id
  where w.slug='spiaggia-55-bellaria' and u.email_confirmed_at is not null;
  ${inserts}
end
$import$;
`);
