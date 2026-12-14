// Serialized with the dashboard. The service worker caches only the public shell.
export function offlineStudio(namespace = 'marketing-studio-offline') {
  const tables = ['campaigns','roadmap_tasks','catalog_items','content_assets','prompts'];
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const nativeAccessDays = 7;
  let database;

  function open() {
    database ??= new Promise((resolve,reject) => {
      const request = indexedDB.open(namespace,1);
      request.onupgradeneeded = () => request.result.createObjectStore('vaults');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return database;
  }

  async function storage(callback, mode) {
    const db = await open();
    return new Promise((resolve,reject) => {
      const transaction = db.transaction('vaults',mode);
      const store = transaction.objectStore('vaults');
      let result;
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(Error('La copia locale è cambiata in un’altra scheda. Riapri lo Studio offline.'));
      callback(store,value=>{result=value;},()=>transaction.abort());
    });
  }

  async function identifier(email) {
    const bytes = await crypto.subtle.digest('SHA-256',encoder.encode(email.trim().toLowerCase()));
    return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
  }

  async function derive(password,salt) {
    const input = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},
      input,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }

  async function get(email,password,actor) {
    const id = await identifier(email);
    const stored = await storage((store,set) => {
      const request = store.get(id);
      request.onsuccess = () => set(request.result);
    },'readonly');
    if (!stored && !actor) throw Error('Nessuna copia offline per questo account su questo dispositivo.');
    if (!stored && password.length < 12) throw Error('Scegli una passphrase offline di almeno 12 caratteri.');
    const salt = stored?.salt ?? crypto.getRandomValues(new Uint8Array(16));
    const key = await derive(password,salt);
    let data = {actor,refresh:null,workspaces:[],roles:{},snapshots:{},queue:[]};
    let version = stored?.version ?? 0;
    if (stored) {
      try {
        const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:stored.iv,additionalData:encoder.encode(id)},
          key,stored.ciphertext);
        data = JSON.parse(decoder.decode(clear));
      } catch {
        throw Error('Passphrase offline non valida.');
      }
      if (actor && actor !== data.actor) throw Error('La copia appartiene a un altro account.');
    }

    let pending = Promise.resolve();
    function change(update) {
      const next = pending.then(async () => {
        const copy = structuredClone(data);
        update(copy);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ciphertext = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(id)},
          key,encoder.encode(JSON.stringify(copy)));
        await storage((store,_set,abort) => {
          const request = store.get(id);
          request.onsuccess = () => {
            if ((request.result?.version ?? 0) !== version) return abort();
            store.put({iv,salt,ciphertext,version:version+1},id);
          };
        },'readwrite');
        data = copy;
        version++;
      });
      pending = next.catch(()=>{});
      return next;
    }
    const current = () => data;
    const forget = async () => {
      await pending;
      await storage((store,_set,abort) => {
        const request = store.get(id);
        request.onsuccess = () => {
          if ((request.result?.version ?? 0) !== version) return abort();
          store.delete(id);
        };
      },'readwrite');
    };
    return {current,change,forget};
  }

  function orderRows(rows,order) {
    if (!order) return rows;
    return rows.sort((a,b) => {
      for (const spec of order.split(',')) {
        const [key,direction,nulls] = spec.split('.');
        if (a[key]===b[key]) continue;
        if (a[key]==null) return nulls==='nullsfirst' ? -1 : 1;
        if (b[key]==null) return nulls==='nullsfirst' ? 1 : -1;
        const compare = typeof a[key]==='number' ? a[key]-b[key] : String(a[key]).localeCompare(String(b[key]));
        if (compare) return direction==='desc' ? -compare : compare;
      }
      return 0;
    });
  }

  function localRows(data,path) {
    const [entity,query] = path.split('?');
    if (entity==='workspaces') return structuredClone(data.workspaces.filter(row=>data.snapshots[row.id]));
    if (!tables.includes(entity)) throw Error('Questa sezione richiede una connessione.');
    const params = new URLSearchParams(query);
    const workspace = params.get('workspace_id')?.slice(3);
    const id = params.get('id')?.slice(3);
    const rows = data.snapshots[workspace]?.[entity];
    if (!rows) throw Error('Apri questa azienda online e scaricala per l’uso offline.');
    return orderRows(structuredClone(id ? rows.filter(row=>row.id===id) : rows),params.get('order'));
  }

  function stage(data,path,method,payload) {
    const [entity,query] = path.split('?');
    const params = new URLSearchParams(query);
    const workspace = method==='POST' ? payload.workspace_id : params.get('workspace_id')?.slice(3);
    const rows = data.snapshots[workspace]?.[entity];
    if (!rows || !['owner','admin','editor'].includes(data.roles[workspace])) {
      throw Error('Questa azienda richiede accesso online per modificare i dati.');
    }
    const id = method==='POST' ? crypto.randomUUID() : params.get('id')?.slice(3);
    const record = rows.find(row=>row.id===id);
    if (method==='PATCH' && (!record || (entity==='campaigns' && record.status!=='draft'))) {
      throw Error('La modifica richiede una bozza disponibile sul dispositivo.');
    }
    const changes = {...payload};
    delete changes.workspace_id;
    if (record) {
      for (const [key,value] of Object.entries(changes)) {
        const previous = record[key] ?? null;
        const sameDate = key.endsWith('_at') && previous && value && Date.parse(previous)===Date.parse(value);
        if (previous===value || sameDate) delete changes[key];
      }
      if (!Object.keys(changes).length) return [record];
    }
    const before = record ? Object.fromEntries(Object.keys(changes).map(key=>[key,record[key] ?? null])) : null;
    const row = {...record,id,workspace_id:workspace,...changes};
    if (!record) {
      row.created_at = new Date().toISOString();
      if (entity==='campaigns') row.status = 'draft';
      rows.push(row);
    } else {
      rows[rows.indexOf(record)] = row;
    }
    data.queue.push({target:workspace,operation:crypto.randomUUID(),entity,record_id:id,before_values:before,changes});
    return [row];
  }

  function nativeExpiry(verifiedAt,now=Date.now()) {
    if(!Number.isSafeInteger(verifiedAt)||verifiedAt<=0||verifiedAt>now)return 0;
    return verifiedAt+nativeAccessDays*86400000;
  }

  return {get,tables,localRows,stage,nativeExpiry,nativeAccessDays};
}
