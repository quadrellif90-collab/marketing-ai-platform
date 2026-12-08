create table public.workspace_members (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('admin','editor','viewer')),
 created_at timestamptz not null default now(),
 primary key(workspace_id,user_id)
);
create index workspace_members_user_idx on public.workspace_members(user_id);
alter table public.workspace_members enable row level security;
revoke all on public.workspace_members from anon,authenticated;
grant select,insert,delete on public.workspace_members to authenticated;
grant update(role) on public.workspace_members to authenticated;
create function private.workspace_role(target uuid) returns text
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then null
 when exists(select 1 from public.workspaces w where w.id=target and w.owner_id=auth.uid()) then 'owner'
 else (select m.role from public.workspace_members m where m.workspace_id=target and m.user_id=auth.uid()) end
$$;
revoke all on function private.workspace_role(uuid) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.workspace_role(uuid) to authenticated;
create policy members_read on public.workspace_members for select to authenticated using(user_id=(select auth.uid()) or private.workspace_role(workspace_id)='owner');
create policy members_insert on public.workspace_members for insert to authenticated with check(private.workspace_role(workspace_id)='owner');
create policy members_update on public.workspace_members for update to authenticated using(private.workspace_role(workspace_id)='owner') with check(private.workspace_role(workspace_id)='owner');
create policy members_delete on public.workspace_members for delete to authenticated using(private.workspace_role(workspace_id)='owner');
drop policy workspace_read on public.workspaces;
create policy workspace_read on public.workspaces for select to authenticated using(owner_id=(select auth.uid()) or private.workspace_role(id) is not null);
revoke update on public.workspaces from authenticated;
grant update(name,slug,sector) on public.workspaces to authenticated;
do $$ declare t text; cols text; begin
 foreach t in array array['catalog_items','prompts','roadmap_tasks','campaigns'] loop
 execute format('drop policy owner_access on public.%I',t);
 execute format('create policy tenant_read on public.%I for select to authenticated using(private.workspace_role(workspace_id) is not null)',t);
 execute format('revoke update on public.%I from authenticated',t);
 select string_agg(quote_ident(column_name),',') into cols from information_schema.columns where table_schema='public' and table_name=t and column_name not in ('id','workspace_id','created_at');
 execute format('grant update(%s) on public.%I to authenticated',cols,t);
 if t='campaigns' then
 execute 'create policy tenant_insert on public.campaigns for insert to authenticated with check(private.workspace_role(workspace_id) in (''owner'',''admin'') or (private.workspace_role(workspace_id)=''editor'' and status=''draft''))';
 execute 'create policy tenant_update on public.campaigns for update to authenticated using(private.workspace_role(workspace_id) in (''owner'',''admin'') or (private.workspace_role(workspace_id)=''editor'' and status=''draft'')) with check(private.workspace_role(workspace_id) in (''owner'',''admin'') or (private.workspace_role(workspace_id)=''editor'' and status=''draft''))';
 else
 execute format('create policy tenant_insert on public.%I for insert to authenticated with check(private.workspace_role(workspace_id) in (''owner'',''admin'',''editor''))',t);
 execute format('create policy tenant_update on public.%I for update to authenticated using(private.workspace_role(workspace_id) in (''owner'',''admin'',''editor'')) with check(private.workspace_role(workspace_id) in (''owner'',''admin'',''editor''))',t);
 end if;
 execute format('create policy tenant_delete on public.%I for delete to authenticated using(private.workspace_role(workspace_id) in (''owner'',''admin''))',t);
 end loop;
end $$;
