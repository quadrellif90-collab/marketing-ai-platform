alter table public.workspace_social_accounts
  drop constraint workspace_social_accounts_provider_check,
  add constraint workspace_social_accounts_provider_check check (provider in ('linkedin','meta'));

alter table public.workspace_social_posts
  drop constraint workspace_social_posts_provider_check,
  add constraint workspace_social_posts_provider_check check (provider in ('linkedin','facebook','instagram'));
