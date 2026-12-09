begin;
insert into auth.users(id,email) values
 ('8d041dea-e976-4dcf-b273-4012fdc09911','studio-social-owner@example.invalid'),
 ('8d041dea-e976-4dcf-b273-4012fdc09912','studio-social-admin@example.invalid'),
 ('8d041dea-e976-4dcf-b273-4012fdc09913','studio-social-outside@example.invalid');
insert into public.workspaces(id,owner_id,name,slug) values
 ('8d041dea-e976-4dcf-b273-4012fdc09914','8d041dea-e976-4dcf-b273-4012fdc09911','Social test','qa-linkedin'),
 ('8d041dea-e976-4dcf-b273-4012fdc09915','8d041dea-e976-4dcf-b273-4012fdc09913','Social test other','qa-linkedin-other');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('8d041dea-e976-4dcf-b273-4012fdc09914','8d041dea-e976-4dcf-b273-4012fdc09912','admin');
insert into public.campaigns(id,workspace_id,title) values
 ('8d041dea-e976-4dcf-b273-4012fdc09916','8d041dea-e976-4dcf-b273-4012fdc09914','Social test campaign'),
 ('8d041dea-e976-4dcf-b273-4012fdc09917','8d041dea-e976-4dcf-b273-4012fdc09915','Other social test campaign');

set local role authenticated;
select set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09911',true);
do $$
declare
  target uuid := '8d041dea-e976-4dcf-b273-4012fdc09914';
  campaign uuid := '8d041dea-e976-4dcf-b273-4012fdc09916';
  other_campaign uuid := '8d041dea-e976-4dcf-b273-4012fdc09917';
  display text;
begin
  insert into public.workspace_social_accounts(workspace_id,account_id,provider,profile_name,expires_at,token_box)
    values (target,auth.uid(),'linkedin','Test name',now()+interval '1 hour',repeat('x',40))
    on conflict (workspace_id,account_id,provider) do update set profile_name=excluded.profile_name;
  select profile_name into strict display from public.workspace_social_accounts where workspace_id=target;
  if display <> 'Test name' then raise exception 'Profile was not stored'; end if;
  begin
    insert into public.workspace_social_posts(workspace_id,account_id,campaign_id,provider)
      values (target,auth.uid(),campaign,'linkedin');
    raise exception 'Draft was eligible';
  exception when insufficient_privilege then null;
  end;
  update public.campaigns set status='approved' where id=campaign;
  update public.campaigns set status='published' where id=campaign;
  begin
    insert into public.workspace_social_posts(workspace_id,account_id,campaign_id,provider)
      values (target,auth.uid(),other_campaign,'linkedin');
    raise exception 'Other campaign was eligible';
  exception when insufficient_privilege then null;
  end;
  insert into public.workspace_social_posts(workspace_id,account_id,campaign_id,provider)
    values (target,auth.uid(),campaign,'linkedin');
  insert into public.workspace_social_posts(workspace_id,account_id,campaign_id,provider)
    values (target,auth.uid(),campaign,'linkedin') on conflict do nothing;
  if found then raise exception 'Reservation was repeated'; end if;
  update public.workspace_social_posts set state='sent' where workspace_id=target and state='pending';
  if not found then raise exception 'Receipt could not be saved'; end if;
  update public.workspace_social_posts set state='unknown' where workspace_id=target;
  if found then raise exception 'Completed receipt could be overwritten'; end if;

  insert into public.workspace_social_accounts(workspace_id,account_id,provider,profile_name,expires_at,token_box)
    values (target,auth.uid(),'meta','Test Page',now()+interval '1 hour',repeat('x',40));
  insert into public.workspace_social_posts(workspace_id,account_id,campaign_id,provider) values
    (target,auth.uid(),campaign,'facebook'), (target,auth.uid(),campaign,'instagram');
  if (select count(*) from public.workspace_social_posts where workspace_id=target and campaign_id=campaign) <> 3 then
    raise exception 'Social receipts were not independent between networks';
  end if;

  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09912',true);
  if exists(select from public.workspace_social_accounts where workspace_id=target) or
     exists(select from public.workspace_social_posts where workspace_id=target) then
    raise exception 'Admin can read another user’s profile or receipt';
  end if;
  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09913',true);
  begin
    insert into public.workspace_social_accounts(workspace_id,account_id,provider,profile_name,expires_at,token_box)
      values (target,auth.uid(),'linkedin','Test name',now()+interval '1 hour',repeat('x',40));
    raise exception 'Cross-company profile was accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09911',true);
  delete from public.workspace_social_accounts where workspace_id=target;
  if not found then raise exception 'Owner could not disconnect'; end if;
end
$$;
rollback;
