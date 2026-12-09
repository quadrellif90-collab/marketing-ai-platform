create table public.workspace_integrations (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  ai_providers text[],
  preferred_ai text,
  ollama_model text,
  personal_openai boolean not null default false,
  instagram_url text,
  facebook_url text,
  linkedin_url text,
  bluesky_url text,
  whatsapp_url text,
  check (ai_providers <@ array['cloudflare','openrouter','groq','gemini','openai','custom']::text[]),
  check (preferred_ai in ('cloudflare','openrouter','groq','gemini','openai','custom','ollama','openai-personal')),
  check (ollama_model ~ '^[A-Za-z0-9._/:-]{1,100}$'),
  check (instagram_url ~ '^https://(www[.])?instagram[.]com/[A-Za-z0-9._]+/?$'),
  check (facebook_url ~ '^https://(www[.])?facebook[.]com/[A-Za-z0-9._-]+/?$'),
  check (linkedin_url ~ '^https://(www[.])?linkedin[.]com/(in|company)/[A-Za-z0-9._%-]+/?$'),
  check (bluesky_url ~ '^https://bsky[.]app/profile/[A-Za-z0-9._:-]+/?$'),
  check (whatsapp_url ~ '^https://wa[.]me/[0-9]{7,16}/?$'),
  check (length(concat(instagram_url,facebook_url,linkedin_url,bluesky_url,whatsapp_url)) <= 1500)
);
alter table public.workspace_integrations enable row level security;
revoke all on public.workspace_integrations from public,anon,authenticated;
grant select,insert on public.workspace_integrations to authenticated;
grant update(ai_providers,preferred_ai,ollama_model,personal_openai,instagram_url,facebook_url,linkedin_url,bluesky_url,whatsapp_url)
  on public.workspace_integrations to authenticated;
create policy integrations_visible on public.workspace_integrations for select to authenticated
  using (private.workspace_role(workspace_id) is not null);
create policy integrations_create on public.workspace_integrations for insert to authenticated
  with check (private.workspace_role(workspace_id) in ('owner','admin'));
create policy integrations_edit on public.workspace_integrations for update to authenticated
  using (private.workspace_role(workspace_id) in ('owner','admin'))
  with check (private.workspace_role(workspace_id) in ('owner','admin'));

create function public.workspace_ai_configuration(target uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when membership.role is null then null else jsonb_build_object(
    'role',membership.role,'ai_providers',i.ai_providers,'preferred_ai',i.preferred_ai,
    'ollama_model',i.ollama_model,'personal_openai',coalesce(i.personal_openai,false)
  ) end
  from (select private.workspace_role(target) as role) membership
  left join public.workspace_integrations i on i.workspace_id=target
$$;
revoke all on function public.workspace_ai_configuration(uuid) from public,anon,authenticated;
grant execute on function public.workspace_ai_configuration(uuid) to authenticated;
