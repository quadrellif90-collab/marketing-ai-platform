begin;
insert into private.studio_replication_credentials(active,key_hash)
  values (true,extensions.digest(repeat('X',43),'sha256'))
  on conflict (active) do update set key_hash=excluded.key_hash;
set local role anon;
do $$
begin
  perform set_config('request.headers','{}',true);
  begin
    perform count(*) from public.studio_replication_take();
    raise exception 'Missing credential was accepted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.headers',json_build_object('x-studio-replication-key',repeat('A',43))::text,true);
  begin
    perform public.studio_replication_ack(0);
    raise exception 'Wrong credential was accepted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.headers',json_build_object('x-studio-replication-key',repeat('X',43))::text,true);
  perform count(*) from public.studio_replication_take();
  perform public.studio_replication_ack(0);
  begin
    perform count(*) from private.replication_outbox;
    raise exception 'Scoped credential allowed unrestricted reads';
  exception when insufficient_privilege then null;
  end;
end
$$;
rollback;
