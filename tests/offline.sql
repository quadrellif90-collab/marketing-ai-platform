begin;
insert into auth.users(id,email) values
 ('8d041dea-e976-4dcf-b273-4012fdc098e0','studio-offline-owner@example.invalid'),
 ('8d041dea-e976-4dcf-b273-4012fdc098e1','studio-offline-other@example.invalid');
insert into public.workspaces(id,owner_id,name,slug) values
 ('8d041dea-e976-4dcf-b273-4012fdc098e2','8d041dea-e976-4dcf-b273-4012fdc098e0','Offline test','qa-offline-edits');
set local role authenticated;
select set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc098e0',true);
do $$
declare
  workspace uuid := '8d041dea-e976-4dcf-b273-4012fdc098e2';
  record uuid := '8d041dea-e976-4dcf-b273-4012fdc098e3';
  op uuid := '8d041dea-e976-4dcf-b273-4012fdc098e4';
begin
  if public.apply_studio_edit(workspace,op,'campaigns',record,null,'{"title":"Local","body":"First"}') <> 'applied' then
    raise exception 'Could not create draft';
  end if;
  if public.apply_studio_edit(workspace,op,'campaigns',record,null,'{"title":"Local","body":"First"}') <> 'applied' then
    raise exception 'Retry is not idempotent';
  end if;
  update public.campaigns set body='Other device' where id=record;
  if public.apply_studio_edit(workspace,gen_random_uuid(),'campaigns',record,'{"body":"First"}','{"body":"Local update"}') <> 'conflict' then
    raise exception 'Conflict not detected';
  end if;
  if public.apply_studio_edit(workspace,gen_random_uuid(),'campaigns',record,'{"title":"Local"}','{"title":"Merged"}') <> 'applied' then
    raise exception 'Independent changes could not merge';
  end if;
  if not exists(select from public.campaigns where id=record and title='Merged' and body='Other device' and status='draft') then
    raise exception 'Merge lost data or published a campaign';
  end if;
  perform set_config('request.jwt.claim.sub','8d041dea-e976-4dcf-b273-4012fdc098e1',true);
  if public.apply_studio_edit(workspace,gen_random_uuid(),'campaigns',record,'{"title":"Merged"}','{"title":"Other account"}') <> 'forbidden' then
    raise exception 'Cross-tenant edit possible';
  end if;
end
$$;
rollback;
