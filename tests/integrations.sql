begin;
insert into auth.users(id,email) values
 ('8d041dea-e976-4dcf-b273-4012fdc09901','studio-integrations-owner@example.invalid'),
 ('8d041dea-e976-4dcf-b273-4012fdc09902','studio-integrations-editor@example.invalid'),
 ('8d041dea-e976-4dcf-b273-4012fdc09903','studio-integrations-outside@example.invalid');
insert into public.workspaces(id,owner_id,name,slug) values
 ('8d041dea-e976-4dcf-b273-4012fdc09904','8d041dea-e976-4dcf-b273-4012fdc09901','Integrations test','qa-integrations');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('8d041dea-e976-4dcf-b273-4012fdc09904','8d041dea-e976-4dcf-b273-4012fdc09902','editor');
set local role authenticated;
select set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09901',true);
do $$
declare
  target uuid := '8d041dea-e976-4dcf-b273-4012fdc09904';
  config jsonb;
begin
  insert into public.workspace_integrations(workspace_id,ai_providers,preferred_ai,personal_openai,facebook_url)
    values (target,array['cloudflare'],'cloudflare',true,'https://www.facebook.com/qa.studio');
  config := public.workspace_ai_configuration(target);
  if config->>'role' <> 'owner' or config->>'personal_openai' <> 'true' or config->>'preferred_ai' <> 'cloudflare' then
    raise exception 'Owner settings were not persisted';
  end if;
  begin
    update public.workspace_integrations set facebook_url='https://facebook.com.attacker.invalid/profile' where workspace_id=target;
    raise exception 'Accepted a non-Facebook address';
  exception when check_violation then null;
  end;
  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09902',true);
  if public.workspace_ai_configuration(target)->>'preferred_ai' <> 'cloudflare' then
    raise exception 'Editor cannot see permitted services';
  end if;
  update public.workspace_integrations set personal_openai=false where workspace_id=target;
  if found then raise exception 'Editor could change integration settings'; end if;
  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09903',true);
  if public.workspace_ai_configuration(target) is not null or
     exists(select from public.workspace_integrations where workspace_id=target) then
    raise exception 'Other account could read integrations';
  end if;
end
$$;
rollback;
