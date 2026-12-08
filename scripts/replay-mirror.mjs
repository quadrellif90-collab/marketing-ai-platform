import { createReadStream } from 'node:fs';
import { link, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { decryptReplicationDocument, replicationKey } from '../src/replication.mjs';

const entities = [
  'workspaces','workspace_members','catalog_items','campaigns','prompts','roadmap_tasks',
  'contacts','consent_events','content_assets','ad_plans'
];
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

function eventKey(event) {
  const {entity, entity_key: id, operation, payload, workspace_id: workspace} = event;
  if (!entities.includes(entity) || !id || !uuid(workspace) || !['INSERT','UPDATE','DELETE'].includes(operation)) {
    throw Error('Invalid replication event');
  }
  const members = entity === 'workspace_members';
  const tenantColumn = entity === 'workspaces' ? 'id' : 'workspace_id';
  if (members ? id.workspace_id !== workspace || !uuid(id.user_id) : !uuid(id.id)) {
    throw Error('Invalid replication record key');
  }
  if (entity === 'workspaces' && id.id !== workspace) throw Error('Workspace key mismatch');
  if (operation === 'DELETE') {
    if (payload !== null) throw Error('Unexpected payload in tombstone');
  } else if (payload?.[tenantColumn] !== workspace || (members ? payload?.user_id !== id.user_id : payload?.id !== id.id)) {
    throw Error('Snapshot does not match the record key');
  }
  return members ? workspace + '/' + id.user_id : id.id;
}

export async function replayMirror(documents, secret) {
  const key = await replicationKey(secret);
  const versions = new Map(entities.map(entity => [entity,new Map()]));
  const seen = new Set();
  let lastSequence = 0n;
  for await (const document of documents) {
    const event = await decryptReplicationDocument(document,key);
    if (seen.has(event.sequence)) throw Error('Duplicate sequence in mirror export');
    seen.add(event.sequence);
    const sequence = BigInt(event.sequence);
    if (sequence > lastSequence) lastSequence = sequence;
    const records = versions.get(event.entity);
    const id = eventKey(event);
    const previous = records.get(id);
    if (!previous || sequence > previous.sequence) records.set(id,{sequence,payload:event.payload});
  }

  const tables = Object.fromEntries([...versions].map(([entity,records]) => [
    entity,[...records].sort(([a],[b]) => a.localeCompare(b)).map(([,row])=>row.payload).filter(value=>value!==null)
  ]));
  const workspaceIds = new Set(tables.workspaces.map(row=>row.id));
  const contacts = new Map(tables.contacts.map(row=>[row.id,row.workspace_id]));
  for (const entity of entities.slice(1)) {
    for (const row of tables[entity]) {
      if (!workspaceIds.has(row.workspace_id)) throw Error('Snapshot is missing a workspace');
      if (entity === 'consent_events' && contacts.get(row.contact_id) !== row.workspace_id) {
        throw Error('Snapshot is missing a contact in the correct workspace');
      }
    }
  }
  return {version:1,lastSequence:lastSequence.toString(),events:seen.size,tables};
}

async function* readExport(input) {
  const stream = createReadStream(input);
  const lines = createInterface({input:stream,crlfDelay:Infinity});
  try {
    for await (const line of lines) if (line.trim()) yield JSON.parse(line);
  } finally {
    lines.close();
    stream.destroy();
  }
}

export async function* readAppwrite(env) {
  const {APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, APPWRITE_COLLECTION_ID, APPWRITE_API_KEY} = env;
  if (![APPWRITE_ENDPOINT,APPWRITE_PROJECT_ID,APPWRITE_DATABASE_ID,APPWRITE_COLLECTION_ID,APPWRITE_API_KEY].every(Boolean)) {
    throw Error('Appwrite read configuration is incomplete');
  }
  const endpoint = new URL(APPWRITE_ENDPOINT);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw Error('Invalid Appwrite endpoint');
  }
  const url = new URL(endpoint.href.replace(/\/$/,'') + '/databases/' + encodeURIComponent(APPWRITE_DATABASE_ID) +
    '/collections/' + encodeURIComponent(APPWRITE_COLLECTION_ID) + '/documents');
  const headers = {'X-Appwrite-Project':APPWRITE_PROJECT_ID,'X-Appwrite-Key':APPWRITE_API_KEY};
  const pageSize = 100;
  let cursor;
  let expected;
  let read = 0;
  while (true) {
    const queries = [{method:'orderAsc',attribute:'$id'},{method:'limit',values:[pageSize]}];
    if (cursor) queries.push({method:'cursorAfter',values:[cursor]});
    url.search = '';
    for (const query of queries) url.searchParams.append('queries[]',JSON.stringify(query));
    const response = await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error('Appwrite read failed with HTTP ' + response.status);
    const {documents,total} = await response.json();
    if (!Array.isArray(documents) || !Number.isSafeInteger(total) || total < 0 || documents.length > pageSize) {
      throw Error('Invalid Appwrite listing');
    }
    expected ??= total;
    if (total !== expected) throw Error('Appwrite journal changed during export');
    for (const document of documents) {
      if (typeof document.$id !== 'string' || (cursor && document.$id <= cursor)) throw Error('Invalid Appwrite pagination');
      cursor = document.$id;
      read++;
      yield document;
    }
    if (read === expected) return;
    if (read > expected || documents.length === 0) throw Error('Incomplete Appwrite export');
  }
}

async function main() {
  const [input,output] = process.argv.slice(2);
  if (process.argv.length !== 4 || !input || !output || !process.env.REPLICATION_AES_KEY) {
    throw Error('Usage: REPLICATION_AES_KEY=… node scripts/replay-mirror.mjs <encrypted-events.jsonl|--appwrite> snapshot.json');
  }
  const documents = input === '--appwrite' ? readAppwrite(process.env) : readExport(input);
  const snapshot = await replayMirror(documents,process.env.REPLICATION_AES_KEY);
  const destination = resolve(output);
  const temp = await mkdtemp(join(dirname(destination),'.mirror-'));
  try {
    const file = join(temp,'snapshot.json');
    await writeFile(file,JSON.stringify(snapshot) + '\n',{flag:'wx',mode:0o600});
    await link(file,destination);
  } finally {
    await rm(temp,{recursive:true,force:true});
  }
  console.log(`Read ${snapshot.events} events through sequence ${snapshot.lastSequence}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
