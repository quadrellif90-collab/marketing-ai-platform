create table public.campaign_creatives (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  jpeg text not null check (length(jpeg) between 16 and 350000
    and jpeg ~ '^/9j/[A-Za-z0-9+/]*={0,2}$' and length(jpeg)%4=0)
);
alter table public.campaign_creatives enable row level security;
revoke all on public.campaign_creatives from public, anon, authenticated;
grant select on public.campaign_creatives to authenticated;
create policy creatives_visible on public.campaign_creatives for select to authenticated
  using (exists(select from public.campaigns c where c.id=campaign_id));

create function public.save_campaign_creative(target uuid, image text, publish boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  campaign public.campaigns;
  member_role text;
begin
  select * into campaign from public.campaigns
    where id=target and private.workspace_role(workspace_id) in ('owner','admin','editor')
    for update;
  if not found then
    raise exception 'Campaign access required' using errcode='42501';
  end if;
  member_role := private.workspace_role(campaign.workspace_id);
  if publish and member_role not in ('owner','admin') then
    raise exception 'Campaign publication requires a manager' using errcode='42501';
  end if;
  if publish is null or campaign.status is distinct from (case when publish then 'approved' else 'draft' end) then
    raise exception 'Campaign status changed' using errcode='23514';
  end if;
  insert into public.campaign_creatives(campaign_id,jpeg) values(target,image)
  on conflict (campaign_id) do update set jpeg=excluded.jpeg;
  if publish then
    update public.campaigns set status='published' where id=target;
  end if;
end
$$;
revoke all on function public.save_campaign_creative(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.save_campaign_creative(uuid,text,boolean) to authenticated;

alter table public.public_campaigns add column has_creative boolean not null default false;
create or replace function private.refresh_public_campaign() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.public_campaigns where id=new.id;
  if new.status='published' then
    insert into public.public_campaigns(id,workspace_slug,title,body,starts_at,ends_at,has_creative)
    select new.id,w.slug,new.title,new.body,new.starts_at,new.ends_at,
      exists (select from public.campaign_creatives c where c.campaign_id=new.id)
    from public.workspaces w where w.id=new.workspace_id;
  end if;
  return new;
end
$$;

create function public.active_campaign_jpeg(target uuid) returns text
language sql stable security definer set search_path = '' as $$
  select image.jpeg from public.campaign_creatives image
  join public.public_campaigns p on p.id=image.campaign_id
  where p.id=target and (p.starts_at is null or p.starts_at<=now())
    and (p.ends_at is null or p.ends_at>now())
$$;
revoke all on function public.active_campaign_jpeg(uuid) from public, anon, authenticated;
grant execute on function public.active_campaign_jpeg(uuid) to anon, authenticated;
