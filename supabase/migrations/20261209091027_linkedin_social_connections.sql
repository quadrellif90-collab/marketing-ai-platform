create table public.workspace_social_accounts (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  account_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider text not null check (provider in ('linkedin')),
  profile_name text not null check (length(profile_name) between 1 and 200),
  expires_at timestamptz not null,
  token_box text not null check (length(token_box) between 30 and 12000),
  primary key (workspace_id,account_id,provider)
);
alter table public.workspace_social_accounts enable row level security;
revoke all on public.workspace_social_accounts from public,anon,authenticated;
grant select,insert,delete on public.workspace_social_accounts to authenticated;
grant update(workspace_id,account_id,provider,profile_name,expires_at,token_box) on public.workspace_social_accounts to authenticated;
create policy social_account_read on public.workspace_social_accounts for select to authenticated
  using (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin'));
create policy social_account_add on public.workspace_social_accounts for insert to authenticated
  with check (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin'));
create policy social_account_change on public.workspace_social_accounts for update to authenticated
  using (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin'))
  with check (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin'));
create policy social_account_remove on public.workspace_social_accounts for delete to authenticated
  using (account_id=(select auth.uid()));

create table public.workspace_social_posts (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  account_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  provider text not null check (provider in ('linkedin')),
  state text not null default 'pending' check (state in ('pending','sent','rejected','unknown')),
  external_id text check (length(external_id)<=300),
  created_at timestamptz not null default now(),
  primary key (workspace_id,account_id,campaign_id,provider)
);
alter table public.workspace_social_posts enable row level security;
revoke all on public.workspace_social_posts from public,anon,authenticated;
grant select on public.workspace_social_posts to authenticated;
grant insert(workspace_id,account_id,campaign_id,provider),update(state,external_id) on public.workspace_social_posts to authenticated;
create policy social_posts_read on public.workspace_social_posts for select to authenticated
  using (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin'));
create policy social_posts_add on public.workspace_social_posts for insert to authenticated
  with check (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin')
  and exists (select from public.campaigns c where c.id=campaign_id and c.workspace_id=workspace_social_posts.workspace_id and c.status='published'));
create policy social_posts_change on public.workspace_social_posts for update to authenticated
  using (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin') and state='pending')
  with check (account_id=(select auth.uid()) and private.workspace_role(workspace_id) in ('owner','admin') and state<>'pending');

create index workspace_social_accounts_account_idx on public.workspace_social_accounts(account_id);
create index workspace_social_posts_account_idx on public.workspace_social_posts(account_id);
create index workspace_social_posts_campaign_idx on public.workspace_social_posts(campaign_id);
