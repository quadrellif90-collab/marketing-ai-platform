import { NativeError } from './native-error.mjs';

const messages = {
  400: 'Controlla i dati inseriti.',
  401: 'Accesso o credenziali non validi.',
  403: 'Permessi insufficienti.',
  404: 'Elemento non trovato.',
  409: 'Dati già presenti o aggiornati altrove.',
  429: 'Limite temporaneo raggiunto. Riprova più tardi.'
};
const fail = (status, message) => new NativeError(status, message ?? messages[status] ?? 'Servizio Studio55 temporaneamente non disponibile.');
const sessionDays = 30;
const passwordIterations = 100000;

const encoder = new TextEncoder();
const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
const unhex = text => {
  const out = new Uint8Array(text.length / 2);
  for (let index = 0; index < out.length; index++) out[index] = parseInt(text.slice(index * 2, index * 2 + 2), 16);
  return out;
};
const digestHex = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function derive(password, salt, count) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: count, hash: 'SHA-256' }, key, 256);
  return new Uint8Array(bits);
}
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derive(password, salt, passwordIterations);
  return 'pbkdf2$' + passwordIterations + '$' + hex(salt) + '$' + hex(derived);
}
export async function verifyPassword(password, stored) {
  const [scheme, count, saltHex, hashHex] = String(stored ?? '').split('$');
  if (scheme !== 'pbkdf2' || !Number.isInteger(Number(count))) return false;
  const derived = await derive(password, unhex(saltHex ?? ''), Number(count));
  const expected = unhex(hashHex ?? '');
  if (derived.length !== expected.length) return false;
  let diff = 0;
  for (let index = 0; index < derived.length; index++) diff |= derived[index] ^ expected[index];
  return diff === 0;
}

const quoteList = values => values.map(() => '?').join(',');

// Appwrite-compatible client over Cloudflare D1 (SQLite). Passwords use
// PBKDF2-SHA-256 with Web Crypto; sessions are opaque tokens kept in the
// database, only their SHA-256 hash is stored.
export function d1Backend(bindings, { session, jwt, diagnostics } = {}) {
  const db = bindings.DB;
  if (!db) throw new NativeError(503, 'Servizio Studio55 non disponibile.');
  const now = () => new Date().toISOString();
  async function all(sql, params = []) {
    return (await db.prepare(sql).bind(...params).all()).results ?? [];
  }
  async function run(sql, params = []) {
    return await db.prepare(sql).bind(...params).run();
  }
  async function one(sql, params = []) {
    return (await all(sql, params))[0] ?? null;
  }
  const isUnique = error => String(error?.message ?? '').includes('UNIQUE');

  async function sessionUser() {
    const token = session ?? jwt;
    if (!token) throw fail(401);
    const row = await one('SELECT user_id, email, name FROM studio_sessions WHERE token_hash = ? AND expires_at > ?', [await digestHex(token), now()]);
    if (!row) throw fail(401);
    return { $id: row.user_id, name: row.name ?? '', email: row.email };
  }
  async function requireUser() {
    try {
      return await sessionUser();
    } catch {
      throw fail(401);
    }
  }

  async function createAccount(data) {
    const email = String(data.email ?? '').toLowerCase();
    if (await one('SELECT id FROM studio_users WHERE email = ?', [email])) throw fail(409);
    const id = typeof data.userId === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(data.userId) ? data.userId : crypto.randomUUID();
    try {
      await run('INSERT INTO studio_users (id, email, name, password, created_at) VALUES (?, ?, ?, ?, ?)',
        [id, email, data.name ?? '', await hashPassword(data.password), now()]);
    } catch (error) {
      if (isUnique(error)) throw fail(409);
      throw error;
    }
    return { $id: id, name: data.name ?? '', email };
  }

  async function signIn(data) {
    const email = String(data.email ?? '').toLowerCase();
    const user = await one('SELECT * FROM studio_users WHERE email = ?', [email]);
    if (!user || !(await verifyPassword(data.password, user.password))) throw fail(401);
    const secret = randomToken();
    const expire = new Date(Date.now() + sessionDays * 86400000).toISOString();
    await run('INSERT INTO studio_sessions (token_hash, user_id, email, name, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      [await digestHex(secret), user.id, user.email, user.name ?? '', now(), expire]);
    return { secret, expire };
  }

  async function logout() {
    if (session) await run('DELETE FROM studio_sessions WHERE token_hash = ?', [await digestHex(session)]);
    return null;
  }

  async function recovery(data, method) {
    if (method === 'POST') return {};
    throw fail(400, 'Apri il collegamento ricevuto via email per impostare la password.');
  }

  function membershipJSON(row) {
    let roles = [];
    try { roles = JSON.parse(row.roles ?? '[]'); } catch { roles = []; }
    return {
      $id: row.id,
      userId: row.user_id ?? '',
      userName: row.name ?? row.email ?? '',
      userEmail: row.email,
      roles,
      confirm: row.confirm === 1 || row.confirm === true,
      joined: row.created_at
    };
  }

  async function teamList(search) {
    const me = await requireUser();
    let limit = 50;
    for (const value of search.getAll('queries[]')) {
      const query = JSON.parse(value);
      if (query.method === 'limit') limit = Math.max(1, Math.min(100, Number(query.values?.[0]) || 50));
      else if (query.method !== 'equal') throw fail(400);
    }
    const teams = await all(
      'SELECT DISTINCT t.id AS id, t.name AS name FROM studio_memberships m JOIN studio_teams t ON t.id = m.team_id WHERE m.user_id = ? AND m.confirm = 1 LIMIT ?',
      [me.$id, limit]);
    const counted = await one('SELECT COUNT(DISTINCT team_id) AS count FROM studio_memberships WHERE user_id = ? AND confirm = 1', [me.$id]);
    return { total: counted?.count ?? teams.length, teams: teams.map(team => ({ $id: team.id, name: team.name })) };
  }

  async function teamGet(teamId, missing) {
    const me = await requireUser();
    const team = await one('SELECT id, name FROM studio_teams WHERE id = ?', [teamId]);
    if (!team) {
      if (missing) return null;
      throw fail(404);
    }
    const member = await one('SELECT id FROM studio_memberships WHERE team_id = ? AND user_id = ? AND confirm = 1 LIMIT 1', [teamId, me.$id]);
    if (!member) {
      if (missing) return null;
      throw fail(404);
    }
    return { $id: team.id, name: team.name };
  }

  async function teamCreate(data) {
    const me = await requireUser();
    try {
      await run('INSERT INTO studio_teams (id, name, created_at) VALUES (?, ?, ?)', [data.teamId, data.name, now()]);
    } catch (error) {
      if (isUnique(error)) throw fail(409);
      throw error;
    }
    await run('INSERT INTO studio_memberships (id, team_id, user_id, email, name, roles, confirm, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
      [crypto.randomUUID(), data.teamId, me.$id, me.email, me.name, JSON.stringify(['owner']), now()]);
    return { $id: data.teamId, name: data.name };
  }

  async function memberships(teamId, search) {
    const me = await requireUser();
    const member = await one('SELECT id FROM studio_memberships WHERE team_id = ? AND user_id = ? AND confirm = 1 LIMIT 1', [teamId, me.$id]);
    if (!member) throw fail(403);
    let userFilter = null, limit = 50;
    for (const value of search.getAll('queries[]')) {
      const query = JSON.parse(value);
      if (query.method === 'equal' && query.attribute === 'userId') userFilter = String(query.values?.[0] ?? '');
      else if (query.method === 'limit') limit = Math.max(1, Math.min(100, Number(query.values?.[0]) || 50));
      else if (query.method !== 'equal') throw fail(400);
    }
    const rows = userFilter
      ? await all('SELECT * FROM studio_memberships WHERE team_id = ? AND user_id = ? LIMIT ?', [teamId, userFilter, limit])
      : await all('SELECT * FROM studio_memberships WHERE team_id = ? LIMIT ?', [teamId, limit]);
    return { total: rows.length, memberships: rows.map(membershipJSON) };
  }

  async function membershipGet(teamId, membershipId, missing) {
    const row = await one('SELECT * FROM studio_memberships WHERE team_id = ? AND id = ?', [teamId, membershipId]);
    if (!row) {
      if (missing) return null;
      throw fail(404);
    }
    return membershipJSON(row);
  }

  async function membershipCreate(teamId, data) {
    try {
      await run('INSERT INTO studio_memberships (id, team_id, user_id, email, name, roles, confirm, secret, created_at) VALUES (?, ?, NULL, ?, NULL, ?, 0, ?, ?)',
        [crypto.randomUUID(), teamId, String(data.email ?? '').toLowerCase(), JSON.stringify(Array.isArray(data.roles) ? data.roles : ['viewer']), randomToken(), now()]);
    } catch (error) {
      if (isUnique(error)) throw fail(409);
      throw error;
    }
    return {};
  }

  async function membershipPatch(teamId, membershipId, data) {
    const sets = [], params = [];
    if (Array.isArray(data.roles)) {
      sets.push('roles = ?');
      params.push(JSON.stringify(data.roles));
    }
    if (!sets.length) throw fail(400);
    const result = await run('UPDATE studio_memberships SET ' + sets.join(', ') + ' WHERE team_id = ? AND id = ?', [...params, teamId, membershipId]);
    if (!result.meta || result.meta.changes === 0) throw fail(404);
    return membershipJSON(await one('SELECT * FROM studio_memberships WHERE team_id = ? AND id = ?', [teamId, membershipId]));
  }

  async function membershipDelete(teamId, membershipId) {
    await run('DELETE FROM studio_memberships WHERE team_id = ? AND id = ?', [teamId, membershipId]);
    return {};
  }

  async function membershipStatus(teamId, membershipId, data) {
    const row = await one('SELECT * FROM studio_memberships WHERE team_id = ? AND id = ?', [teamId, membershipId]);
    if (!row) throw fail(404);
    if (row.secret && data?.secret && row.secret !== data.secret) throw fail(400, 'Invito non valido.');
    await run('UPDATE studio_memberships SET user_id = ?, confirm = 1, secret = NULL WHERE team_id = ? AND id = ?', [data.userId, teamId, membershipId]);
    return {};
  }

  function rowJSON(record) {
    return {
      $id: record.id,
      $createdAt: record.created_at,
      $updatedAt: record.updated_at,
      $permissions: [],
      $databaseId: 'studio55-mirror',
      $tableId: record.kind,
      ...(record.studio === null || record.studio === undefined ? {} : { studio: record.studio }),
      payload: record.payload
    };
  }

  async function listRows(kind, search) {
    const where = ['kind = ?'], params = [kind];
    let ids = null, studio = null, limit = 100, offset = 0, order = 'id ASC', cursor = null;
    for (const value of search.getAll('queries[]')) {
      let query;
      try { query = JSON.parse(value); } catch { throw fail(400); }
      if (query.method === 'equal' && query.attribute === '$id' && Array.isArray(query.values)) ids = query.values.map(String);
      else if (query.method === 'equal' && query.attribute === 'studio' && Array.isArray(query.values)) studio = String(query.values[0]);
      else if (query.method === 'limit' && Array.isArray(query.values)) limit = Math.max(1, Math.min(500, Number(query.values[0]) || 100));
      else if (query.method === 'offset' && Array.isArray(query.values)) offset = Math.max(0, Number(query.values[0]) || 0);
      else if (query.method === 'orderDesc' && query.attribute === '$createdAt') order = 'created_at DESC, id DESC';
      else if (query.method === 'cursorAfter' && Array.isArray(query.values)) cursor = String(query.values[0]);
      else throw fail(400);
    }
    if (ids) {
      if (!ids.length) return { total: 0, rows: [] };
      where.push('id IN (' + quoteList(ids) + ')');
      params.push(...ids);
    }
    if (studio !== null) {
      where.push('studio = ?');
      params.push(studio);
    }
    const counted = await one('SELECT COUNT(*) AS count FROM studio_rows WHERE ' + where.join(' AND '), params);
    const conditions = [...where], bound = [...params];
    if (cursor) {
      if (order.startsWith('id')) {
        conditions.push('id > ?');
        bound.push(cursor);
      } else {
        const reference = await one('SELECT created_at FROM studio_rows WHERE kind = ? AND id = ?', [kind, cursor]);
        if (reference) {
          conditions.push('(created_at < ? OR (created_at = ? AND id < ?))');
          bound.push(reference.created_at, reference.created_at, cursor);
        }
      }
    }
    const rows = await all('SELECT * FROM studio_rows WHERE ' + conditions.join(' AND ') + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
      [...bound, limit, offset]);
    return { total: counted?.count ?? rows.length, rows: rows.map(rowJSON) };
  }

  async function getRow(kind, id, missing) {
    const row = await one('SELECT * FROM studio_rows WHERE kind = ? AND id = ?', [kind, id]);
    if (!row) {
      if (missing) return null;
      throw fail(404);
    }
    return rowJSON(row);
  }

  async function insertRow(kind, id, data) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id)) throw fail(400);
    if (typeof data?.payload !== 'string') throw fail(400);
    const stamp = now();
    try {
      await run('INSERT INTO studio_rows (kind, id, studio, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [kind, id, Object.hasOwn(data, 'studio') ? data.studio : null, data.payload, stamp, stamp]);
    } catch (error) {
      if (isUnique(error)) throw fail(409);
      throw error;
    }
    return rowJSON(await one('SELECT * FROM studio_rows WHERE kind = ? AND id = ?', [kind, id]));
  }

  async function patchRow(kind, id, data) {
    const sets = [], params = [];
    if (Object.hasOwn(data, 'payload')) {
      sets.push('payload = ?');
      params.push(data.payload);
    }
    if (Object.hasOwn(data, 'studio')) {
      sets.push('studio = ?');
      params.push(data.studio);
    }
    if (!sets.length) throw fail(400);
    sets.push('updated_at = ?');
    params.push(now());
    const result = await run('UPDATE studio_rows SET ' + sets.join(', ') + ' WHERE kind = ? AND id = ?', [...params, kind, id]);
    if (!result.meta || result.meta.changes === 0) throw fail(404);
    return rowJSON(await one('SELECT * FROM studio_rows WHERE kind = ? AND id = ?', [kind, id]));
  }

  async function upsertRow(kind, id, data) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id)) throw fail(400);
    if (typeof data?.payload !== 'string') throw fail(400);
    const stamp = now();
    if (Object.hasOwn(data, 'studio')) {
      await run('INSERT INTO studio_rows (kind, id, studio, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET studio = excluded.studio, payload = excluded.payload, updated_at = excluded.updated_at',
        [kind, id, data.studio, data.payload, stamp, stamp]);
    } else {
      await run('INSERT INTO studio_rows (kind, id, studio, payload, created_at, updated_at) VALUES (?, ?, NULL, ?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at',
        [kind, id, data.payload, stamp, stamp]);
    }
    return rowJSON(await one('SELECT * FROM studio_rows WHERE kind = ? AND id = ?', [kind, id]));
  }

  async function deleteRow(kind, id, missing) {
    const result = await run('DELETE FROM studio_rows WHERE kind = ? AND id = ?', [kind, id]);
    if ((!result.meta || result.meta.changes === 0) && !missing) throw fail(404);
    return null;
  }

  async function txCreate(ttl) {
    const id = crypto.randomUUID();
    const seconds = Math.min(Math.max(Number.isInteger(ttl) ? ttl : 60, 1), 600);
    await run('DELETE FROM studio_tx WHERE expires_at < ?', [now()]);
    await run('INSERT INTO studio_tx (id, created_at, expires_at) VALUES (?, ?, ?)', [id, now(), new Date(Date.now() + seconds * 1000).toISOString()]);
    return { $id: id };
  }

  async function txStage(kind, id, envelope) {
    const txId = envelope.transactionId, fields = envelope.data ?? {};
    const transaction = await one('SELECT id FROM studio_tx WHERE id = ? AND expires_at > ?', [txId, now()]);
    if (!transaction) throw fail(400);
    const row = await one('SELECT updated_at FROM studio_rows WHERE kind = ? AND id = ?', [kind, id]);
    if (!row) throw fail(400);
    await run('INSERT INTO studio_tx_rows (tx_id, kind, id, studio, payload, base_updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(tx_id, kind, id) DO UPDATE SET payload = COALESCE(excluded.payload, studio_tx_rows.payload), studio = COALESCE(excluded.studio, studio_tx_rows.studio)',
      [txId, kind, id, Object.hasOwn(fields, 'studio') ? fields.studio : null, Object.hasOwn(fields, 'payload') ? fields.payload : null, row.updated_at]);
    return {};
  }

  async function txRollback(txId) {
    await run('DELETE FROM studio_tx_rows WHERE tx_id = ?', [txId]);
    await run('DELETE FROM studio_tx WHERE id = ?', [txId]);
  }

  async function txFinish(txId, data) {
    if (data.rollback === true) {
      await txRollback(txId);
      return {};
    }
    const staged = await all('SELECT * FROM studio_tx_rows WHERE tx_id = ?', [txId]);
    for (const entry of staged) {
      const result = await run('UPDATE studio_rows SET payload = COALESCE(?, payload), studio = COALESCE(?, studio), updated_at = ? WHERE kind = ? AND id = ? AND updated_at = ?',
        [entry.payload, entry.studio, now(), entry.kind, entry.id, entry.base_updated_at]);
      if (!result.meta || result.meta.changes !== 1) {
        await txRollback(txId);
        throw fail(409);
      }
    }
    await txRollback(txId);
    return {};
  }

  return async function client(path, { method = 'GET', data, missing = false } = {}) {
    try {
      return await route(path, method, data, missing);
    } catch (error) {
      if (error instanceof NativeError) throw error;
      diagnostics?.dependencyFailure?.('tables');
      throw fail(503, 'Servizio Studio55 temporaneamente non disponibile.' + (error?.message ? ' (' + String(error.message).slice(0, 140) + ')' : ''));
    }
  };

  async function route(path, method, data, missing) {
    const url = new URL(path, 'https://studio55.local');
    const pathname = url.pathname;
    if (pathname === '/account') {
      if (method === 'GET') return sessionUser();
      if (method === 'POST') return createAccount(data ?? {});
      throw fail(404);
    }
    if (pathname === '/account/sessions/email' && method === 'POST') return signIn(data ?? {});
    if (pathname === '/account/sessions/current' && method === 'DELETE') return logout();
    if (pathname === '/account/recovery') return recovery(data, method);
    if (pathname === '/teams') {
      if (method === 'GET') return teamList(url.searchParams);
      if (method === 'POST') return teamCreate(data ?? {});
      throw fail(404);
    }
    const memberMatch = /^\/teams\/([^/]+)\/memberships(?:\/([^/]+))?(\/status)?$/.exec(pathname);
    if (memberMatch) {
      const teamId = decodeURIComponent(memberMatch[1]);
      const membershipId = memberMatch[2] ? decodeURIComponent(memberMatch[2]) : null;
      if (!membershipId) {
        if (method === 'GET') return memberships(teamId, url.searchParams);
        if (method === 'POST') return membershipCreate(teamId, data ?? {});
        throw fail(404);
      }
      if (memberMatch[3] === '/status' && method === 'PATCH') return membershipStatus(teamId, membershipId, data ?? {});
      if (method === 'GET') return membershipGet(teamId, membershipId, missing);
      if (method === 'PATCH') return membershipPatch(teamId, membershipId, data ?? {});
      if (method === 'DELETE') return membershipDelete(teamId, membershipId);
      throw fail(404);
    }
    const teamMatch = /^\/teams\/([^/]+)$/.exec(pathname);
    if (teamMatch && method === 'GET') return teamGet(decodeURIComponent(teamMatch[1]), missing);
    const txMatch = /^\/tablesdb\/transactions(?:\/([^/]+))?$/.exec(pathname);
    if (txMatch) {
      if (!txMatch[1] && method === 'POST') return txCreate(data?.ttl);
      if (txMatch[1] && method === 'PATCH') return txFinish(decodeURIComponent(txMatch[1]), data ?? {});
      throw fail(404);
    }
    const rowsMatch = /^\/tablesdb\/[^/]+\/tables\/([^/]+)\/rows(?:\/([^/]+))?$/.exec(pathname);
    if (rowsMatch) {
      const kind = decodeURIComponent(rowsMatch[1]);
      const id = rowsMatch[2] ? decodeURIComponent(rowsMatch[2]) : null;
      if (!id) {
        if (method === 'GET') return listRows(kind, url.searchParams);
        if (method === 'POST') return insertRow(kind, data?.rowId, data?.data ?? {});
        throw fail(404);
      }
      if (method === 'GET') return getRow(kind, id, missing);
      if (method === 'PATCH') return data?.transactionId ? txStage(kind, id, data) : patchRow(kind, id, data?.data ?? {});
      if (method === 'PUT') return upsertRow(kind, id, data?.data ?? {});
      if (method === 'DELETE') return deleteRow(kind, id, missing);
      throw fail(404);
    }
    throw fail(404);
  }
}
