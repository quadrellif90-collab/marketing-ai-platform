alter table private.replication_outbox add column payload jsonb;
create index replication_pending_seq on private.replication_outbox(seq) where delivered_at is null;

create or replace function private.record_replication_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare row_data jsonb; workspace uuid; entity_key jsonb;
begin
  row_data := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  workspace := (case when tg_table_name = 'workspaces' then row_data->>'id' else row_data->>'workspace_id' end)::uuid;
  entity_key := case when tg_table_name = 'workspace_members'
    then pg_catalog.jsonb_build_object('workspace_id',workspace,'user_id',row_data->>'user_id')
    else pg_catalog.jsonb_build_object('id',row_data->>'id')
  end;
  insert into private.replication_outbox(entity,entity_key,workspace_id,operation,payload)
  values(tg_table_name,entity_key,workspace,tg_op,case when tg_op = 'DELETE' then null else row_data end);
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

create function public.pending_replication_events() returns table (
  sequence text, entity text, entity_key jsonb, workspace_id uuid, operation text, recorded_at timestamptz, payload jsonb
)
language sql stable security definer set search_path = '' as $$
  select q.seq::text,q.entity,q.entity_key,q.workspace_id,q.operation,q.recorded_at,q.payload
  from private.replication_outbox q where q.delivered_at is null order by q.seq limit 8
$$;
revoke all on function public.pending_replication_events() from public,anon,authenticated;
grant execute on function public.pending_replication_events() to service_role;

create function public.acknowledge_replication_event(target bigint) returns void
language sql security definer set search_path = '' as $$
  update private.replication_outbox set delivered_at=now(),payload=null where seq=target and delivered_at is null
$$;
revoke all on function public.acknowledge_replication_event(bigint) from public,anon,authenticated;
grant execute on function public.acknowledge_replication_event(bigint) to service_role;

create function public.replication_queue_status() returns table (pending bigint, oldest timestamptz)
language sql stable security definer set search_path = '' as $$
  select count(*),min(recorded_at) from private.replication_outbox where delivered_at is null
$$;
revoke all on function public.replication_queue_status() from public,anon,authenticated;
grant execute on function public.replication_queue_status() to service_role;
