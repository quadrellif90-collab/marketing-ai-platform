create table private.spiaggia55_claim (
  singleton boolean primary key default true check (singleton),
  account_id uuid not null references auth.users(id) on delete cascade
);
alter table private.spiaggia55_claim enable row level security;
revoke all on private.spiaggia55_claim from public, anon, authenticated;

create function public.claim_spiaggia55_workspace()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  workspace uuid;
begin
  if account is null or not exists (
    select 1 from auth.users
    where id = account and email is not null and email_confirmed_at is not null
  ) then
    return null;
  end if;

  perform 1 from private.spiaggia55_claim where account_id = account for update;
  if not found then return null; end if;
  workspace := public.provision_spiaggia55_workspace(account);
  delete from private.spiaggia55_claim where account_id = account;
  return workspace;
end
$$;

revoke all on function public.claim_spiaggia55_workspace() from public, anon, authenticated;
grant execute on function public.claim_spiaggia55_workspace() to authenticated;
