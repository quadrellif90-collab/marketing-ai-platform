create table private.studio_replication_credentials (
  active boolean primary key default true check (active),
  key_hash bytea not null check (octet_length(key_hash) = 32)
);
alter table private.studio_replication_credentials enable row level security;
revoke all on private.studio_replication_credentials from public, anon, authenticated;

create function private.assert_studio_replication_key() returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  credential text := (nullif(current_setting('request.headers', true), '')::jsonb)->>'x-studio-replication-key';
begin
  if credential is null or credential !~ '^[A-Za-z0-9_-]{43}$' or
     not exists (select from private.studio_replication_credentials where active
       and key_hash=extensions.digest(credential,'sha256')) then
    raise exception 'Replication authorization required' using errcode='42501';
  end if;
end
$$;
revoke all on function private.assert_studio_replication_key() from public, anon, authenticated;

create function public.studio_replication_take() returns table (
  sequence text, entity text, entity_key jsonb, workspace_id uuid, operation text, recorded_at timestamptz, payload jsonb
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_studio_replication_key();
  return query select * from public.pending_replication_events();
end
$$;
revoke all on function public.studio_replication_take() from public, anon, authenticated;
grant execute on function public.studio_replication_take() to anon;

create function public.studio_replication_ack(target bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_studio_replication_key();
  perform public.acknowledge_replication_event(target);
end
$$;
revoke all on function public.studio_replication_ack(bigint) from public, anon, authenticated;
grant execute on function public.studio_replication_ack(bigint) to anon;
