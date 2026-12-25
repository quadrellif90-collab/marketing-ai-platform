-- Studio55 su Supabase: righe JSON, team, membership, sessioni del Worker e
-- transazioni con confronto di versione. Da applicare una sola volta al
-- progetto Supabase dedicato a Studio55 (SQL editor o psql).
-- La chiave di servizio resta nel Worker; anon e authenticated non leggono nulla.

create table if not exists public.studio_rows (
  kind text not null,
  id text not null,
  studio text,
  payload text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);
create index if not exists studio_rows_kind_studio_idx on public.studio_rows (kind, studio, created_at desc);

create table if not exists public.studio_teams (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.studio_memberships (
  id text primary key,
  team_id text not null references public.studio_teams(id) on delete cascade,
  user_id text,
  email text not null,
  name text,
  roles text[] not null default '{}',
  confirm boolean not null default false,
  secret text,
  created_at timestamptz not null default now(),
  unique (team_id, email)
);
create index if not exists studio_memberships_user_idx on public.studio_memberships (user_id);

create table if not exists public.studio_sessions (
  token_hash text primary key,
  user_id text not null,
  email text not null,
  name text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.studio_tx (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.studio_tx_rows (
  tx_id uuid not null references public.studio_tx(id) on delete cascade,
  kind text not null,
  id text not null,
  studio text,
  payload text,
  base_updated_at timestamptz not null,
  primary key (tx_id, kind, id)
);

create or replace function public.studio_rows_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists studio_rows_touch on public.studio_rows;
create trigger studio_rows_touch before update on public.studio_rows
  for each row execute function public.studio_rows_touch();

create or replace function public.studio_tx_create(p_ttl integer default 60) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  delete from public.studio_tx where expires_at < now();
  insert into public.studio_tx (expires_at)
    values (now() + make_interval(secs => least(greatest(coalesce(p_ttl, 60), 1), 600)))
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.studio_tx_stage(p_tx uuid, p_kind text, p_id text, p_payload text, p_studio text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_base timestamptz;
begin
  if not exists (select 1 from public.studio_tx where id = p_tx and expires_at > now()) then
    raise exception 'studio55_transaction_not_found';
  end if;
  select updated_at into v_base from public.studio_rows where kind = p_kind and id = p_id;
  if v_base is null then
    raise exception 'studio55_row_not_found';
  end if;
  insert into public.studio_tx_rows (tx_id, kind, id, studio, payload, base_updated_at)
    values (p_tx, p_kind, p_id, p_studio, p_payload, v_base)
    on conflict (tx_id, kind, id) do update
      set payload = coalesce(excluded.payload, public.studio_tx_rows.payload),
          studio = coalesce(excluded.studio, public.studio_tx_rows.studio);
end $$;

create or replace function public.studio_tx_commit(p_tx uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  begin
    for r in select * from public.studio_tx_rows where tx_id = p_tx loop
      update public.studio_rows
        set payload = coalesce(r.payload, payload), studio = coalesce(r.studio, studio)
        where kind = r.kind and id = r.id and updated_at = r.base_updated_at;
      if not found then raise exception 'studio55_conflict'; end if;
    end loop;
  exception when others then
    delete from public.studio_tx_rows where tx_id = p_tx;
    delete from public.studio_tx where id = p_tx;
    return false;
  end;
  delete from public.studio_tx_rows where tx_id = p_tx;
  delete from public.studio_tx where id = p_tx;
  return true;
end $$;

create or replace function public.studio_tx_rollback(p_tx uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.studio_tx_rows where tx_id = p_tx;
  delete from public.studio_tx where id = p_tx;
$$;

alter table public.studio_rows enable row level security;
alter table public.studio_teams enable row level security;
alter table public.studio_memberships enable row level security;
alter table public.studio_sessions enable row level security;
alter table public.studio_tx enable row level security;
alter table public.studio_tx_rows enable row level security;

revoke execute on function public.studio_tx_create(integer) from public, anon, authenticated;
revoke execute on function public.studio_tx_stage(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.studio_tx_commit(uuid) from public, anon, authenticated;
revoke execute on function public.studio_tx_rollback(uuid) from public, anon, authenticated;
grant execute on function public.studio_tx_create(integer) to service_role;
grant execute on function public.studio_tx_stage(uuid, text, text, text, text) to service_role;
grant execute on function public.studio_tx_commit(uuid) to service_role;
grant execute on function public.studio_tx_rollback(uuid) to service_role;

notify pgrst, 'reload schema';
