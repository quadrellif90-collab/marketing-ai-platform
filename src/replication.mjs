const encode = value => btoa(Array.from(new Uint8Array(value), byte => String.fromCharCode(byte)).join(''));
const decode = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
const text = new TextEncoder();
const utf8 = new TextDecoder();

async function encrypt(event, key, documentId) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const options = {name:'AES-GCM',iv:nonce,additionalData:text.encode(documentId)};
  const encrypted = await crypto.subtle.encrypt(options,key,text.encode(JSON.stringify(event)));
  return {version:1,sequence:event.sequence,nonce:encode(nonce),ciphertext:encode(encrypted)};
}

export function replicationKey(secret) {
  const raw = decode(secret);
  if (raw.byteLength !== 32) throw Error('Replication requires a 256-bit AES key');
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}

export function validSequence(sequence) {
  return typeof sequence === 'string' && /^[1-9][0-9]{0,18}$/.test(sequence) && BigInt(sequence) <= 9223372036854775807n;
}

export async function decryptReplicationDocument(document, key) {
  if (document.version !== 1 || !validSequence(document.sequence)) throw Error('Invalid replication document');
  const documentId = 'seq-' + document.sequence;
  if (document.$id !== documentId) throw Error('Replication document ID does not match sequence');
  const nonce = decode(document.nonce);
  if (nonce.byteLength !== 12) throw Error('Invalid replication nonce');
  const options = {name:'AES-GCM',iv:nonce,additionalData:text.encode(documentId)};
  const event = JSON.parse(utf8.decode(await crypto.subtle.decrypt(options,key,decode(document.ciphertext))));
  if (event.sequence !== document.sequence) throw Error('Encrypted replication sequence mismatch');
  return event;
}

export async function replicate(env) {
  const scoped = env.STUDIO_REPLICATION_TOKEN;
  const dbKey = scoped ? env.SUPABASE_PUBLISHABLE_KEY : env.SUPABASE_REPLICATION_KEY;
  const proxy = env.APPWRITE_INGEST_URL;
  const direct = env.APPWRITE_ENDPOINT;
  if (![proxy,direct,scoped,env.SUPABASE_REPLICATION_KEY].some(Boolean)) return 0;
  const access = proxy ? env.APPWRITE_INGEST_TOKEN : env.APPWRITE_API_KEY;
  if (!access || !dbKey || !env.REPLICATION_AES_KEY ||
      (!proxy && ![direct,env.APPWRITE_PROJECT_ID,env.APPWRITE_DATABASE_ID,env.APPWRITE_COLLECTION_ID].every(Boolean))) {
    throw Error('Replication configuration is incomplete');
  }
  const endpoint = new URL(proxy || direct);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw Error('Invalid Appwrite endpoint');
  }
  const cryptoKey = await replicationKey(env.REPLICATION_AES_KEY);
  const db = env.SUPABASE_URL + '/rest/v1/rpc/';
  const dbHeaders = {apikey:dbKey,'content-type':'application/json'};
  if (scoped) dbHeaders['x-studio-replication-key'] = scoped;
  else if (dbKey.startsWith('eyJ')) dbHeaders.Authorization = 'Bearer ' + dbKey;
  async function rpc(name, data) {
    const response = await fetch(db + name,{
      method:'POST',headers:dbHeaders,body:JSON.stringify(data),signal:AbortSignal.timeout(6000)
    });
    if (!response.ok) throw Error('Replication database request failed: '+name+' '+response.status);
    return response;
  }
  const events = await (await rpc(scoped ? 'studio_replication_take' : 'pending_replication_events',{})).json();
  const target = endpoint.href.replace(/\/$/,'');
  const appwrite = proxy ? target : target + '/databases/' + encodeURIComponent(env.APPWRITE_DATABASE_ID)
    + '/collections/' + encodeURIComponent(env.APPWRITE_COLLECTION_ID) + '/documents';
  const headers = proxy ? {'x-studio-appwrite-token':access} : {'X-Appwrite-Project':env.APPWRITE_PROJECT_ID,'X-Appwrite-Key':access};
  headers['content-type'] = 'application/json';
  const results = await Promise.allSettled(events.map(async event => {
    if (!validSequence(event.sequence) || (event.operation !== 'DELETE' && !event.payload)) {
      throw Error('Replication event lacks a valid snapshot');
    }
    const documentId = 'seq-' + event.sequence;
    const envelope = await encrypt(event,cryptoKey,documentId);
    const response = await fetch(appwrite,{
      method:'POST',headers,body:JSON.stringify({documentId,data:envelope,permissions:[]}),
      redirect:'error',signal:AbortSignal.timeout(8000)
    });
    if (response.status === 409) {
      const current = await fetch(appwrite + '/' + documentId,{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
      if (!current.ok) throw Error('Replication duplicate could not be verified');
      const existing = await decryptReplicationDocument(await current.json(),cryptoKey);
      if (JSON.stringify(existing) !== JSON.stringify(event)) throw Error('Replication document conflict');
    } else if (!response.ok) {
      throw Error('Appwrite rejected replication event: '+response.status);
    }
    await rpc(scoped ? 'studio_replication_ack' : 'acknowledge_replication_event',{target:event.sequence});
  }));
  const failed = results.find(result=>result.status==='rejected');
  if (failed) throw failed.reason;
  return events.length;
}
