import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readAppwriteBackup, tables } from './backup-appwrite.mjs';

// Copies an encrypted Studio55 Appwrite backup into the Supabase project used
// by the Cloudflare Worker: Supabase Auth accounts, teams, memberships and the
// JSON rows of the five Studio tables. Safe to repeat: every row is upserted
// by its original ID.
export async function importStudioCloud(snapshot, { url, key, ownerEmail, ownerPassword, ownerName } = {}) {
  const base = String(url ?? '').replace(/\/$/, '');
  const service = String(key ?? '');
  if (!/^https:\/\//.test(base) || !service) throw Error('Configura SUPABASE_URL e SUPABASE_SERVICE_KEY.');
  const rest = base + '/rest/v1';
  const auth = base + '/auth/v1';
  async function call(target, { method = 'GET', body, prefer } = {}) {
    const response = await fetch(target, {
      method,
      headers: {
        apikey: service,
        authorization: 'Bearer ' + service,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(prefer ? { prefer } : {})
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) {
      throw Error(method + ' ' + target.replace(base, '') + ' ha risposto ' + response.status + ': ' + (await response.text()).slice(0, 200));
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }
  async function count(table, filter = '') {
    const response = await fetch(rest + '/' + table + '?select=id&limit=1' + filter, {
      headers: { apikey: service, authorization: 'Bearer ' + service, prefer: 'count=exact' },
      redirect: 'error',
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw Error('Lettura di ' + table + ' fallita: ' + response.status);
    const range = response.headers.get('content-range') ?? '';
    return range.includes('/') ? Number(range.split('/')[1]) : NaN;
  }

  async function listAuthUsers() {
    const users = [];
    for (let page = 1; ; page++) {
      const data = await call(auth + '/admin/users?page=' + page + '&per_page=1000');
      const batch = data?.users ?? [];
      users.push(...batch);
      if (batch.length < 1000) break;
    }
    return users;
  }

  const email = String(ownerEmail || snapshot.users?.[0]?.email || '').toLowerCase();
  if (!email) throw Error('Indica l’email del titolare in STUDIO55_OWNER_EMAIL.');
  let accounts = await listAuthUsers();
  let owner = accounts.find(user => String(user.email ?? '').toLowerCase() === email);
  if (!owner) {
    if (typeof ownerPassword !== 'string' || ownerPassword.length < 8) {
      throw Error('Imposta STUDIO55_OWNER_PASSWORD (almeno 8 caratteri) per creare l’account del titolare in Supabase Auth.');
    }
    owner = await call(auth + '/admin/users', {
      method: 'POST',
      body: { email, password: ownerPassword, email_confirm: true, user_metadata: { name: ownerName || snapshot.users?.[0]?.name || '' } }
    });
    accounts = await listAuthUsers();
  }
  const byEmail = new Map(accounts.map(user => [String(user.email ?? '').toLowerCase(), user.id]));
  const identities = new Map();
  for (const user of snapshot.users ?? []) {
    const target = byEmail.get(String(user.email ?? '').toLowerCase());
    if (!target) throw Error('Manca l’account Supabase Auth per ' + user.email + '.');
    identities.set(user.$id, target);
  }

  const teams = (snapshot.teams ?? []).map(team => ({ id: team.$id, name: team.name }));
  if (teams.length) {
    await call(rest + '/studio_teams?on_conflict=id', { method: 'POST', body: teams, prefer: 'resolution=merge-duplicates,return=minimal' });
  }
  const memberships = [];
  for (const team of snapshot.teams ?? []) {
    for (const member of team.memberships ?? []) {
      const confirmed = member.confirm === true;
      const userId = confirmed ? identities.get(member.userId) : null;
      if (confirmed && !userId) throw Error('Membership senza account Supabase per ' + member.userId + '.');
      memberships.push({
        id: member.$id,
        team_id: team.$id,
        user_id: userId ?? null,
        email: String(member.userEmail ?? '').toLowerCase(),
        roles: Array.isArray(member.roles) ? member.roles : [],
        confirm: confirmed
      });
    }
  }
  if (memberships.length) {
    await call(rest + '/studio_memberships?on_conflict=id', { method: 'POST', body: memberships, prefer: 'resolution=merge-duplicates,return=minimal' });
  }
  for (const name of tables) {
    const rows = (snapshot.data?.[name] ?? []).map(row => ({
      kind: name,
      id: row.$id,
      ...(row.studio === undefined ? {} : { studio: row.studio }),
      payload: row.payload,
      created_at: row.$createdAt,
      updated_at: row.$updatedAt
    }));
    for (let index = 0; index < rows.length; index += 100) {
      await call(rest + '/studio_rows?on_conflict=kind,id', {
        method: 'POST',
        body: rows.slice(index, index + 100),
        prefer: 'resolution=merge-duplicates,return=minimal'
      });
    }
  }
  const counts = {};
  for (const name of tables) counts[name] = await count('studio_rows', '&kind=eq.' + encodeURIComponent(name));
  return {
    project: snapshot.project,
    date: snapshot.date,
    counts,
    teams: await count('studio_teams'),
    memberships: await count('studio_memberships'),
    owner: owner.id
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [file] = process.argv.slice(2);
    if (!file) throw Error('Uso: import-studio-cloud.mjs /percorso/studio55.studio55-backup');
    const snapshot = await readAppwriteBackup(file, process.env.STUDIO55_BACKUP_PASSPHRASE);
    const result = await importStudioCloud(snapshot, {
      url: process.env.SUPABASE_URL,
      key: process.env.SUPABASE_SERVICE_KEY,
      ownerEmail: process.env.STUDIO55_OWNER_EMAIL,
      ownerPassword: process.env.STUDIO55_OWNER_PASSWORD,
      ownerName: process.env.STUDIO55_OWNER_NAME
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
