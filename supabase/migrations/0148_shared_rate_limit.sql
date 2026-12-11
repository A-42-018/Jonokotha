-- SEC-1: per-address rate limits shared across server instances. The server calls consume_ip_rate_limit with the service role;
-- visitors cannot call it, so nobody can use up another address's allowance. The address is never stored, only a keyed hash of it.
-- Counters are deleted after two hours. Signed-in users already have their own shared limit (consume_rate_limit, 0009).
-- Safe to run twice. NOT applied to the live database: its number is below 0312, which production already has, so it needs the
-- out-of-order procedure (dry run, then `supabase db push --include-all` only when the list matches). After applying it, set
-- RATE_LIMIT_STORE=database on the server (docs/runbooks/rate-limits.md).
create table if not exists ip_rate_limits (
  scope text not null,
  key_hash text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (scope, key_hash, window_start)
);
create index if not exists ip_rate_limits_window_idx on ip_rate_limits (window_start);
alter table ip_rate_limits enable row level security;
-- No policy on purpose: nobody reads or writes the table directly.
revoke all on ip_rate_limits from anon, authenticated;

create or replace function consume_ip_rate_limit(p_scope text, p_key_hash text, p_limit integer, p_window_seconds integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ws timestamptz; n integer;
begin
  if p_scope is null or p_scope !~ '^[a-z0-9_.:-]{1,64}$' or p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$'
     or p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'invalid rate limit parameters' using errcode = '22023';
  end if;
  ws := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into ip_rate_limits (scope, key_hash, window_start, hits) values (p_scope, p_key_hash, ws, 1)
    on conflict (scope, key_hash, window_start) do update set hits = ip_rate_limits.hits + 1
    returning hits into n;
  if random() < 0.01 then delete from ip_rate_limits where window_start < now() - interval '2 hours'; end if;
  return jsonb_build_object('allowed', n <= p_limit, 'retry_after', greatest(1, ceil(extract(epoch from ws + make_interval(secs => p_window_seconds) - now()))::int));
end $$;
revoke all on function consume_ip_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function consume_ip_rate_limit(text, text, integer, integer) to service_role;
