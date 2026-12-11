-- BM-6: an office can send an announcement by SMS and WhatsApp at the same time as in the app. Requires 0030, 0035, 0073 and 0143.
-- Safe to run twice. NOT applied to the live database: numbered below 0312, which production already has, so it needs the
-- out-of-order procedure.
--
-- Who gets one by SMS or WhatsApp: only a person who (1) follows the area or its representative, (2) switched announcements on,
-- (3) switched that channel on and (4) has confirmed the phone number. Quiet hours and the channel's monthly budget apply.

alter table announcements add column if not exists channels text[] not null default '{}';
alter table announcements drop constraint if exists announcements_channels_check;
alter table announcements add constraint announcements_channels_check check (channels <@ array['sms','whatsapp']);

-- The chosen channels have to be on the row before it is published, because publishing is what notifies people. save_announcement
-- keeps all the permission and approval rules, so it is called as it is and the choice is handed to the insert through a
-- setting that lasts only for this transaction.
create or replace function announcement_take_channels() returns trigger language plpgsql set search_path = public as $$
declare chosen text := nullif(current_setting('jk.announcement_channels', true), '');
begin
  if chosen is not null then new.channels := string_to_array(chosen, ','); end if;
  return new;
end $$;
drop trigger if exists announcement_channels_trg on announcements;
create trigger announcement_channels_trg before insert on announcements for each row execute function announcement_take_channels();

create or replace function save_announcement_channels(p_constituency text, p_title text, p_body text, p_publish boolean, p_channels text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare chosen text[]; saved jsonb;
begin
  select coalesce(array_agg(distinct c order by c), '{}') into chosen from unnest(coalesce(p_channels, '{}')) c;
  if not chosen <@ array['sms','whatsapp'] then raise exception 'channel' using errcode = 'JK002', detail = 'channels'; end if;
  perform set_config('jk.announcement_channels', array_to_string(chosen, ','), true);
  saved := save_announcement(p_constituency, p_title, p_body, p_publish);
  perform set_config('jk.announcement_channels', '', true);
  return saved || jsonb_build_object('channels', to_jsonb(chosen));
end $$;
revoke all on function save_announcement_channels(text, text, text, boolean, text[]) from public, anon;
grant execute on function save_announcement_channels(text, text, text, boolean, text[]) to authenticated;

-- Same people as 0035. New: the headline travels with the notification, and the chosen channels are queued.
create or replace function trg_notify_announcement() returns trigger language plpgsql security definer set search_path = public as $$
declare f record; nid uuid; ch text;
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    for f in select distinct fo.user_id from follows fo join user_preferences up on up.user_id = fo.user_id and up.announcement_opt_in
             where (fo.target_type = 'area' and fo.constituency_id = new.constituency_id)
                or (fo.target_type = 'representative' and fo.representative_id in (select representative_id from representative_constituencies where constituency_id = new.constituency_id)) loop
      nid := notify_user(f.user_id, 'announcement', 'আপনার এলাকার জন্য নতুন ঘোষণা', 'নম্বর ' || new.ref,
        jsonb_build_object('ref', new.ref, 'headline', new.title, 'en', jsonb_build_object('title', 'New announcement for your area', 'body', 'Reference ' || new.ref)), 'ann:' || new.ref, new.ref);
      if nid is not null then
        foreach ch in array new.channels loop
          insert into notification_deliveries (notification_id, user_id, channel, next_attempt_at)
          select nid, f.user_id, ch, quiet_until(f.user_id)
          where exists (select 1 from user_preferences p where p.user_id = f.user_id and coalesce((p.channels ->> ch)::boolean, false))
            and exists (select 1 from channel_links l where l.user_id = f.user_id and l.channel = ch and l.status = 'active' and l.updates_enabled)
          on conflict do nothing;
        end loop;
      end if;
    end loop;
  end if;
  return new;
exception when others then return new;
end $$;

-- How many people each channel would reach, for the office before it publishes. Under 5 is not told.
create or replace function announcement_reach(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; reach jsonb := '{}'; ch text; n integer;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if not office_can(c.id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  foreach ch in array array['sms','whatsapp'] loop
    select count(distinct fo.user_id)::int into n
    from follows fo
    join user_preferences up on up.user_id = fo.user_id and up.announcement_opt_in and coalesce((up.channels ->> ch)::boolean, false)
    join channel_links l on l.user_id = fo.user_id and l.channel = ch and l.status = 'active' and l.updates_enabled
    where (fo.target_type = 'area' and fo.constituency_id = c.id)
       or (fo.target_type = 'representative' and fo.representative_id in (select representative_id from representative_constituencies where constituency_id = c.id));
    reach := reach || jsonb_build_object(ch, case when n >= 5 then n end);
  end loop;
  return reach;
end $$;
revoke all on function announcement_reach(text) from public, anon;
grant execute on function announcement_reach(text) to authenticated;

-- BM-3: as in 0143, and now a message also counts when it names one of the office's announcements or an alert for its area.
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
  ), named as (
    select ref from mine
    union all select ref from announcements where constituency_id = p_constituency and not coalesce(is_demo, false)
    union all select 'area:' || key from constituencies where id = p_constituency and not coalesce(is_demo, false)
  ), msg as (
    select c.channel,
           coalesce(sum(c.segments), 0)::int as segments,
           coalesce(sum(c.cost_usd), 0) as cost_usd,
           (count(*) filter (where c.cost_usd is null))::int as unpriced
    from channel_messages c join named n on n.ref = c.issue_ref, span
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
revoke all on function office_usage(uuid, date) from public, anon, authenticated;
