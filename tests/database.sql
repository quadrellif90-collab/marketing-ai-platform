-- All data is synthetic and the transaction is always rolled back.
begin;
insert into auth.users (id, email) values
  ('20000000-0000-4000-8000-000000000001','owner@example.invalid'),
  ('20000000-0000-4000-8000-000000000002','editor@example.invalid'),
  ('20000000-0000-4000-8000-000000000003','outsider@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',true);
insert into public.workspaces (id,name,slug,sector) values
  ('30000000-0000-4000-8000-000000000001','Test uno','qa-workspace-one','Turismo'),
  ('30000000-0000-4000-8000-000000000002','Test due','qa-workspace-two','Retail');
insert into public.workspace_members (workspace_id,user_id,role) values
  ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','editor');
insert into public.contacts (id,workspace_id,name) values
  ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Contatto sintetico');
insert into public.consent_events (workspace_id,contact_id,channel,decision,evidence) values
  ('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','email','granted','Test consenso'),
  ('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','email','withdrawn','Test revoca');
insert into public.campaigns (id,workspace_id,title,ends_at) values
  ('50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Campagna attiva',now()+interval '1 day'),
  ('50000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','Campagna scaduta',now()-interval '1 day');
do $$
begin
  begin
    update public.campaigns set status='published' where id='50000000-0000-4000-8000-000000000001';
    raise exception 'Direct publication from draft succeeded';
  exception when check_violation then null;
  end;
end
$$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',true);
do $$
declare
  target uuid := '30000000-0000-4000-8000-000000000001';
begin
  if public.workspace_access(target) is distinct from 'editor' then raise exception 'Wrong editor capability'; end if;
  if (select count(*) from public.workspaces where id in (target,'30000000-0000-4000-8000-000000000002')) <> 1 then
    raise exception 'Cross-tenant workspace visibility';
  end if;
  if exists(select from public.contacts where workspace_id=target) or exists(select from public.consent_events where workspace_id=target) then
    raise exception 'Editor can read CRM';
  end if;
  update public.workspace_members set role='admin' where workspace_id=target and user_id=auth.uid();
  if found then raise exception 'Editor changed their own role'; end if;
  begin
    update public.campaigns set status='approved' where id='50000000-0000-4000-8000-000000000001';
    raise exception 'Editor approved a campaign';
  exception when insufficient_privilege then null;
  end;
  insert into public.content_assets (workspace_id,title) values (target,'Bozza test');
  for attempt in 1..5 loop
    if not public.reserve_ai_request(target) then raise exception 'Quota rejected request %',attempt; end if;
  end loop;
  if public.reserve_ai_request(target) then raise exception 'Quota allowed sixth request'; end if;
end
$$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000003',true);
do $$
begin
  if public.workspace_access('30000000-0000-4000-8000-000000000001') is not null then
    raise exception 'Outsider received a role';
  end if;
  begin
    perform public.reserve_ai_request('30000000-0000-4000-8000-000000000001');
    raise exception 'Outsider reserved a quota';
  exception when insufficient_privilege then null;
  end;
end
$$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',true);
update public.campaigns set status='approved'
  where id in ('50000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002');
update public.campaigns set status='published'
  where id in ('50000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002');
set local role anon;
do $$
begin
  if (select count(*) from public.public_campaigns where workspace_slug='qa-workspace-one') <> 1 then
    raise exception 'Anonymous publication window is incorrect';
  end if;
end
$$;
reset role;
do $$
begin
  if not exists (
    select from private.replication_outbox
    where workspace_id='30000000-0000-4000-8000-000000000001'
      and entity='contacts' and operation='INSERT' and payload->>'name'='Contatto sintetico'
  ) then raise exception 'Missing transactional replication snapshot'; end if;
  if has_function_privilege('authenticated','public.pending_replication_events()','execute') then
    raise exception 'Authenticated role can read replication feed';
  end if;
end
$$;
rollback;
