alter table public.campaigns
  add column editorial_date date,
  add column legacy_data jsonb;

alter table public.roadmap_tasks
  add column description text not null default '',
  add column legacy_data jsonb;

grant update(editorial_date) on public.campaigns to authenticated;
grant update(description) on public.roadmap_tasks to authenticated;
