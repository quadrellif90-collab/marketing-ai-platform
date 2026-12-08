create table public.content_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  title text not null check (length(btrim(title)) between 1 and 200),
  body text not null default '' check (length(body) <= 20000),
  channel text not null default '' check (length(channel) <= 100),
  created_at timestamptz not null default now()
);

create table public.ad_plans (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  title text not null check (length(btrim(title)) between 1 and 200),
  channel text not null default '' check (length(channel) <= 100),
  body text not null default '' check (length(body) <= 20000),
  created_at timestamptz not null default now()
);

do $$
declare entity text;
begin
  foreach entity in array array['content_assets','ad_plans'] loop
    execute format('alter table public.%I enable row level security', entity);
    execute format('revoke all on public.%I from anon, authenticated', entity);
    execute format('grant select, delete on public.%I to authenticated', entity);
    execute format('grant insert(workspace_id,title,channel,body), update(title,channel,body) on public.%I to authenticated', entity);
    execute format('create index on public.%I(workspace_id)', entity);
    execute format('create policy tenant_read on public.%I for select to authenticated using (private.workspace_role(workspace_id) is not null)', entity);
    execute format('create policy tenant_insert on public.%I for insert to authenticated with check (private.workspace_role(workspace_id) in (''owner'',''admin'',''editor''))', entity);
    execute format('create policy tenant_update on public.%I for update to authenticated using (private.workspace_role(workspace_id) in (''owner'',''admin'',''editor'')) with check (private.workspace_role(workspace_id) in (''owner'',''admin'',''editor''))', entity);
    execute format('create policy tenant_delete on public.%I for delete to authenticated using (private.workspace_role(workspace_id) in (''owner'',''admin''))', entity);
    execute format('create trigger replication_change after insert or update or delete on public.%I for each row execute function private.record_replication_change()', entity);
  end loop;
end
$$;

create function public.workspace_access(target uuid) returns text
language sql stable security invoker set search_path = '' as $$
  select private.workspace_role(target)
$$;
revoke all on function public.workspace_access(uuid) from public, anon, authenticated;
grant execute on function public.workspace_access(uuid) to authenticated;

create function private.check_campaign_transition() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (tg_op = 'INSERT' and new.status <> 'draft')
    or (tg_op = 'UPDATE' and new.status <> old.status and (old.status, new.status) not in
      (('draft','approved'), ('approved','published'), ('approved','draft'), ('published','archived'), ('archived','draft'))) then
    raise exception 'Campaign status transition is not allowed' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and old.status in ('approved','published') and new.status <> 'draft'
    and (new.title, new.body, new.channel, new.starts_at, new.ends_at)
      is distinct from (old.title, old.body, old.channel, old.starts_at, old.ends_at) then
    raise exception 'Return the campaign to draft before editing' using errcode = '23514';
  end if;
  return new;
end
$$;
revoke all on function private.check_campaign_transition() from public, anon, authenticated;
create trigger enforce_campaign_transition before insert or update on public.campaigns
for each row execute function private.check_campaign_transition();
