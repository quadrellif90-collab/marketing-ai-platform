create table private.studio_sync_receipts (
  account_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  operation_id uuid not null,
  primary key (account_id,workspace_id,operation_id)
);
alter table private.studio_sync_receipts enable row level security;
revoke all on private.studio_sync_receipts from public,anon,authenticated;

create function public.apply_studio_edit(
  target uuid, operation uuid, entity text, record_id uuid, before_values jsonb, changes jsonb
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  access text := private.workspace_role(target);
  allowed text[];
  current_row jsonb;
  normalized_base jsonb;
  field text;
  columns text;
  writes text;
begin
  if account is null or access is null or access not in ('owner','admin','editor') then
    return 'forbidden';
  end if;
  allowed := case entity
    when 'campaigns' then array['title','body','channel','editorial_date','starts_at','ends_at']
    when 'roadmap_tasks' then array['title','description','due_at','completed']
    when 'catalog_items' then array['name','description','price_cents','currency']
    when 'content_assets' then array['title','body','channel']
    when 'prompts' then array['title','body']
    else null end;
  if allowed is null or operation is null or record_id is null or target is null
    or jsonb_typeof(changes) is distinct from 'object' or changes = '{}'::jsonb
    or length(changes::text) > 40000
    or exists(select from jsonb_object_keys(changes) k where not (k = any(allowed)))
    or (before_values is not null and jsonb_typeof(before_values) <> 'object') then
    raise exception 'Unsupported offline edit' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account::text || operation::text,0));
  if exists(select from private.studio_sync_receipts where account_id=account and workspace_id=target and operation_id=operation) then
    return 'applied';
  end if;

  select string_agg(format('%I',key),',' order by key),
         string_agg(format('v.%I',key),',' order by key)
    into columns,writes from jsonb_object_keys(changes) key;
  if before_values is null then
    execute format('insert into public.%1$I(id,workspace_id,%2$s) select $1,$2,%3$s from jsonb_populate_record(null::public.%1$I,$3) v on conflict (id) do nothing returning to_jsonb(%1$I)',
      entity,columns,writes) into current_row using record_id,target,changes;
    if current_row is null then return 'conflict'; end if;
  else
    execute format('select to_jsonb(r) from public.%I r where id=$1 and workspace_id=$2 for update',entity)
      into current_row using record_id,target;
    if current_row is null then return 'conflict'; end if;
    if entity='campaigns' and current_row->>'status' <> 'draft' then return 'conflict'; end if;
    execute format('select to_jsonb(v) from jsonb_populate_record(null::public.%I,$1) v',entity)
      into normalized_base using before_values;
    for field in select jsonb_object_keys(changes) loop
      if not (before_values ? field) or current_row->field is distinct from normalized_base->field then
        return 'conflict';
      end if;
    end loop;
    execute format('update public.%1$I r set (%2$s)=(select %3$s from jsonb_populate_record(null::public.%1$I,$3) v) where r.id=$1 and r.workspace_id=$2',
      entity,columns,writes) using record_id,target,changes;
  end if;
  insert into private.studio_sync_receipts values (account,target,operation);
  return 'applied';
end
$$;

revoke all on function public.apply_studio_edit(uuid,uuid,text,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.apply_studio_edit(uuid,uuid,text,uuid,jsonb,jsonb) to authenticated;
