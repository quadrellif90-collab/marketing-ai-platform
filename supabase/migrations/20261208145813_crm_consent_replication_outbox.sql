create table public.contacts (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 name text not null check(length(name) between 1 and 200),
 email text check(length(email)<=320),
 phone text check(length(phone)<=40),
 created_at timestamptz not null default now(),
 unique(workspace_id,id)
);
create index contacts_workspace_idx on public.contacts(workspace_id);
alter table public.contacts enable row level security;
revoke all on public.contacts from anon,authenticated;
grant select,insert,delete on public.contacts to authenticated;
grant update(name,email,phone) on public.contacts to authenticated;
create policy contacts_read on public.contacts for select to authenticated using(private.workspace_role(workspace_id) in ('owner','admin'));
create policy contacts_insert on public.contacts for insert to authenticated with check(private.workspace_role(workspace_id) in ('owner','admin'));
create policy contacts_update on public.contacts for update to authenticated using(private.workspace_role(workspace_id) in ('owner','admin')) with check(private.workspace_role(workspace_id) in ('owner','admin'));
create policy contacts_delete on public.contacts for delete to authenticated using(private.workspace_role(workspace_id) in ('owner','admin'));
create table public.consent_events(
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 contact_id uuid not null,
 channel text not null check(channel in ('email','whatsapp','sms')),
 decision text not null check(decision in ('granted','withdrawn')),
 evidence text not null check(length(btrim(evidence)) between 1 and 1000),
 recorded_by uuid not null default auth.uid() references auth.users(id),
 recorded_at timestamptz not null default now(),
 foreign key(workspace_id,contact_id) references public.contacts(workspace_id,id) on delete cascade
);
create index consent_contact_idx on public.consent_events(workspace_id,contact_id,channel,recorded_at desc);
alter table public.consent_events enable row level security;
revoke all on public.consent_events from anon,authenticated;
grant select on public.consent_events to authenticated;
grant insert(workspace_id,contact_id,channel,decision,evidence) on public.consent_events to authenticated;
create policy consent_read on public.consent_events for select to authenticated using(private.workspace_role(workspace_id) in ('owner','admin'));
create policy consent_insert on public.consent_events for insert to authenticated with check(private.workspace_role(workspace_id) in ('owner','admin') and recorded_by=(select auth.uid()));
create table private.replication_outbox(
 seq bigint generated always as identity primary key,
 entity text not null,
 entity_key jsonb not null,
 workspace_id uuid not null,
 operation text not null check(operation in ('INSERT','UPDATE','DELETE')),
 recorded_at timestamptz not null default now(),
 delivered_at timestamptz
);
alter table private.replication_outbox enable row level security;
revoke all on private.replication_outbox from public,anon,authenticated;
create function private.record_replication_change() returns trigger language plpgsql security definer set search_path='' as $$
declare row_data jsonb; wid uuid; key_data jsonb;
begin
 if tg_op='DELETE' then row_data=to_jsonb(old);else row_data=to_jsonb(new);end if;
 if tg_table_name='workspaces' then wid=(row_data->>'id')::uuid;else wid=(row_data->>'workspace_id')::uuid;end if;
 if tg_table_name='workspace_members' then key_data=jsonb_build_object('workspace_id',wid,'user_id',row_data->>'user_id');else key_data=jsonb_build_object('id',row_data->>'id');end if;
 insert into private.replication_outbox(entity,entity_key,workspace_id,operation) values(tg_table_name,key_data,wid,tg_op);
 if tg_op='DELETE' then return old;end if;return new;
end $$;
revoke all on function private.record_replication_change() from public,anon,authenticated;
do $$ declare t text;begin foreach t in array array['workspaces','workspace_members','catalog_items','campaigns','prompts','roadmap_tasks','contacts','consent_events'] loop execute format('create trigger replication_change after insert or update or delete on public.%I for each row execute function private.record_replication_change()',t);end loop;end $$;
