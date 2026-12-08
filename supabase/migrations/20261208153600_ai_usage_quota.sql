create table private.ai_usage (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now()
);
create index ai_usage_day_workspace_idx on private.ai_usage (day,workspace_id,user_id);
alter table private.ai_usage enable row level security;
revoke all on private.ai_usage from public, anon, authenticated;

create function public.reserve_ai_request(target uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  user_id uuid := auth.uid();
  utc_day date := (now() at time zone 'UTC')::date;
  current_role text := private.workspace_role(target);
begin
  if user_id is null or current_role is null or current_role not in ('owner','admin','editor') then
    raise exception 'AI access denied' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(64633, utc_day - date '2000-01-01');
  if (select count(*) from private.ai_usage as usage where usage.day = utc_day) >= 40
    or (select count(*) from private.ai_usage as usage where usage.day = utc_day and usage.workspace_id = target) >= 12
    or (select count(*) from private.ai_usage as usage where usage.day = utc_day and usage.workspace_id = target and usage.user_id = auth.uid()) >= 5 then
    return false;
  end if;
  delete from private.ai_usage as usage where usage.day < utc_day - 7;
  insert into private.ai_usage (workspace_id,user_id,day) values (target,user_id,utc_day);
  return true;
end
$$;
revoke all on function public.reserve_ai_request(uuid) from public,anon,authenticated;
grant execute on function public.reserve_ai_request(uuid) to authenticated;
