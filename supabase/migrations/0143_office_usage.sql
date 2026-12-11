-- BM-3: what one office used in one month. No new tables: it counts records the platform already keeps (issues, ai_runs, channel_messages,
-- issue_media). Sample data is never counted. Safe to run twice. NOT applied to the live database: numbered below 0312, which production
-- already has, so it needs the out-of-order procedure.
-- Limits, stated on the screen too: an AI run is counted for an office only when it belongs to one of that office's reports (a draft written before
-- the report was sent has no office); a message only when it names one of its reports; AI run records are deleted after 180 days.
create or replace function office_usage(p_constituency uuid, p_month date) returns jsonb
language sql stable security definer set search_path = public as $$
  with tz as (
    select coalesce((select timezone from country_adapters where code = active_country()), 'Asia/Dhaka') as name
  ), span as (
    select (date_trunc('month', p_month)::timestamp at time zone tz.name) as lo,
           ((date_trunc('month', p_month) + interval '1 month')::timestamp at time zone tz.name) as hi
    from tz
  ), mine as (
    select id, ref, created_at from issues where constituency_id = p_constituency and not coalesce(is_demo, false)
  ), ai as (
    select count(*)::int as runs,
           coalesce(sum(a.cost_usd), 0) as cost_usd,
           (count(*) filter (where a.cost_usd is null))::int as unpriced,
           coalesce(sum((a.token_usage->>'input')::bigint), 0) as tokens_in,
           coalesce(sum((a.token_usage->>'output')::bigint), 0) as tokens_out
    from ai_runs a join mine m on m.id = a.issue_id, span
    where a.created_at >= span.lo and a.created_at < span.hi
  ), msg as (
    select c.channel,
           coalesce(sum(c.segments), 0)::int as segments,
           coalesce(sum(c.cost_usd), 0) as cost_usd,
           (count(*) filter (where c.cost_usd is null))::int as unpriced
    from channel_messages c join mine m on m.ref = c.issue_ref, span
    where c.direction = 'out' and c.status = 'sent' and c.created_at >= span.lo and c.created_at < span.hi
    group by c.channel
  ), files as (
    select coalesce(sum(f.bytes) filter (where f.created_at >= span.lo), 0) as added_bytes,
           coalesce(sum(f.bytes), 0) as total_bytes,
           (count(*) filter (where f.bytes is null))::int as unsized_files
    from issue_media f join mine m on m.id = f.issue_id, span
    where f.created_at < span.hi
  )
  select jsonb_build_object(
    'reports', (select count(*)::int from mine, span where mine.created_at >= span.lo and mine.created_at < span.hi),
    'ai', (select to_jsonb(ai) from ai),
    'sms', coalesce((select to_jsonb(msg) - 'channel' from msg where channel = 'sms'), '{"segments":0,"cost_usd":0,"unpriced":0}'::jsonb),
    'whatsapp', coalesce((select to_jsonb(msg) - 'channel' from msg where channel = 'whatsapp'), '{"segments":0,"cost_usd":0,"unpriced":0}'::jsonb),
    'storage', (select to_jsonb(files) from files))
$$;
-- Internal: reached only through the two functions in 0144, which check who is asking.
revoke all on function office_usage(uuid, date) from public, anon, authenticated;
