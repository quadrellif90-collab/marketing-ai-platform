begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('20000000-0000-4000-8000-000000000011','onboarding-first@example.invalid',now()),
  ('20000000-0000-4000-8000-000000000012','onboarding-second@example.invalid',now()),
  ('20000000-0000-4000-8000-000000000013','onboarding-unverified@example.invalid',null);

do $$
declare
  first_owner constant uuid := '20000000-0000-4000-8000-000000000011';
  second_owner constant uuid := '20000000-0000-4000-8000-000000000012';
  unverified_owner constant uuid := '20000000-0000-4000-8000-000000000013';
  workspace uuid;
begin
  if has_function_privilege('authenticated','public.provision_spiaggia55_workspace(uuid)','execute')
     or has_function_privilege('anon','public.provision_spiaggia55_workspace(uuid)','execute') then
    raise exception 'Onboarding is accessible to regular clients';
  end if;
  begin
    perform public.provision_spiaggia55_workspace(unverified_owner);
    raise exception 'Accepted an unverified owner';
  exception when invalid_parameter_value then null;
  end;
  workspace := public.provision_spiaggia55_workspace(first_owner);
  if workspace is null or public.provision_spiaggia55_workspace(first_owner) is distinct from workspace then
    raise exception 'Onboarding is not idempotent';
  end if;
  begin
    perform public.provision_spiaggia55_workspace(second_owner);
    raise exception 'Reassigned an existing owner';
  exception when unique_violation then null;
  end;
  if not exists (
    select 1 from public.workspaces where id=workspace and owner_id=first_owner and slug='spiaggia-55-bellaria'
  ) then
    raise exception 'Workspace does not match the verified owner';
  end if;
end
$$;
insert into private.spiaggia55_claim (account_id)
values ('20000000-0000-4000-8000-000000000011');
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000012',true);
do $$
begin
  if public.claim_spiaggia55_workspace() is not null then
    raise exception 'Another verified account could redeem the invitation';
  end if;
end
$$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000011',true);
do $$
begin
  if public.claim_spiaggia55_workspace() is null then
    raise exception 'Designated verified owner could not redeem the invitation';
  end if;
  if public.claim_spiaggia55_workspace() is not null then
    raise exception 'Invitation was not consumed';
  end if;
end
$$;
reset role;
rollback;
