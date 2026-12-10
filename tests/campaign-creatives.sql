begin;
insert into auth.users(id,email) values
 ('8d041dea-e976-4dcf-b273-4012fdc09921','studio-creative-owner@example.invalid'),
 ('8d041dea-e976-4dcf-b273-4012fdc09922','studio-creative-other@example.invalid');
insert into public.workspaces(id,owner_id,name,slug) values
 ('8d041dea-e976-4dcf-b273-4012fdc09923','8d041dea-e976-4dcf-b273-4012fdc09921','QA creative','qa-creative');
insert into public.campaigns(id,workspace_id,title) values
 ('8d041dea-e976-4dcf-b273-4012fdc09924','8d041dea-e976-4dcf-b273-4012fdc09923','QA creative campaign');
set local role authenticated;
select set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09921',true);
select public.save_campaign_creative('8d041dea-e976-4dcf-b273-4012fdc09924','/9j/AAAAAAAAAAAA');
do $$
begin
  if public.active_campaign_jpeg('8d041dea-e976-4dcf-b273-4012fdc09924') is not null then
    raise exception 'Draft image is public';
  end if;
  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09922',true);
  if exists(select from public.campaign_creatives where campaign_id='8d041dea-e976-4dcf-b273-4012fdc09924') then
    raise exception 'Other account can read private image';
  end if;
  begin
    perform public.save_campaign_creative('8d041dea-e976-4dcf-b273-4012fdc09924','/9j/AAAAAAAAAAAA');
    raise exception 'Other account can write private image';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc09921',true);
  update public.campaigns set status='approved' where id='8d041dea-e976-4dcf-b273-4012fdc09924';
  perform public.save_campaign_creative('8d041dea-e976-4dcf-b273-4012fdc09924','/9j/AAAAAAAAAAAA',true);
  if not exists(select from public.public_campaigns where id='8d041dea-e976-4dcf-b273-4012fdc09924' and has_creative) or
     public.active_campaign_jpeg('8d041dea-e976-4dcf-b273-4012fdc09924') is distinct from '/9j/AAAAAAAAAAAA' then
    raise exception 'Campaign and published image were not committed together';
  end if;
  begin
    perform public.save_campaign_creative('8d041dea-e976-4dcf-b273-4012fdc09924','/9j/AAAAAAAAAAAA',true);
    raise exception 'Published image could be replaced';
  exception when check_violation then null;
  end;
  update public.campaigns set status='archived' where id='8d041dea-e976-4dcf-b273-4012fdc09924';
  if public.active_campaign_jpeg('8d041dea-e976-4dcf-b273-4012fdc09924') is not null then
    raise exception 'Archived image is still public';
  end if;
end
$$;
rollback;
