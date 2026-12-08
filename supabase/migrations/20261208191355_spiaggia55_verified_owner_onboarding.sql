create function public.provision_spiaggia55_workspace(verified_owner uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  workspace uuid;
  actual_owner uuid;
begin
  if not exists (
    select 1 from auth.users
    where id = verified_owner and email_confirmed_at is not null and email is not null
  ) then
    raise exception 'A verified Supabase Auth account is required' using errcode = '22023';
  end if;

  insert into public.workspaces (owner_id, name, slug, sector)
  values (verified_owner, 'Spiaggia 55 Bellaria', 'spiaggia-55-bellaria', 'Turismo e stabilimenti balneari')
  on conflict (slug) do nothing
  returning id, owner_id into workspace, actual_owner;

  if not found then
    select id, owner_id into strict workspace, actual_owner from public.workspaces where slug = 'spiaggia-55-bellaria';
  end if;

  if actual_owner is distinct from verified_owner then
    raise exception 'The Spiaggia 55 workspace belongs to a different owner' using errcode = '23505';
  end if;
  return workspace;
end
$$;

revoke all on function public.provision_spiaggia55_workspace(uuid) from public, anon, authenticated;
grant execute on function public.provision_spiaggia55_workspace(uuid) to service_role;
