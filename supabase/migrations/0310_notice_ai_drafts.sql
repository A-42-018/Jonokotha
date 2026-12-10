-- NT-C2 (notices track): AI drafts for collected notices. A draft is only a suggestion on an item that nobody outside the administrators and moderators can see;
-- notice_set_ai_draft (0304) stores it and a person still reviews and approves. This file adds the switch, the daily cap of the automatic job and the function
-- that hands the job its items. Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0031 (feature_flags), 0091 (app_settings), 0302 and 0304 (notices). Every statement can be re-run safely.

insert into feature_flags (key, enabled, data_status, description) values
  ('notice_ai_drafts', false, 'planned', 'AI drafts of summaries for collected notices; a person always reviews before anything is public')
on conflict (key) do nothing;

insert into app_settings (key, value, description) values
  ('notice_ai_daily_cap', '20'::jsonb, 'Most collected notices drafted automatically in one day (a starting figure; 0 stops the automatic job)')
on conflict (key) do nothing;

-- when the automatic job took the item: an item is tried automatically once, and the day's count comes from this column
alter table notices add column if not exists ai_tried_at timestamptz;
create index if not exists notices_ai_tried_idx on notices (ai_tried_at) where ai_tried_at is not null;

-- Service role only. Marks and returns up to p_limit collected items that have no draft yet, within what is left of today's cap (the day is the Dhaka day).
create or replace function notice_ai_claim(p_limit integer default 2) returns setof text
language plpgsql security definer set search_path = public as $$
declare v_cap integer; v_used integer; v_take integer;
begin
  if not exists (select 1 from feature_flags f where f.key = 'notice_ai_drafts' and f.enabled) then return; end if;
  -- one claim at a time, so two runs cannot both spend the rest of the cap
  perform pg_advisory_xact_lock(hashtext('notice_ai_claim'));
  select case when jsonb_typeof(s.value) = 'number' then (s.value #>> '{}')::integer else 0 end into v_cap from app_settings s where s.key = 'notice_ai_daily_cap';
  select count(*) into v_used from notices n where n.ai_tried_at >= (date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka');
  v_take := least(coalesce(p_limit, 0), coalesce(v_cap, 0) - v_used);
  if v_take <= 0 then return; end if;
  return query
    with picked as (
      select n.id from notices n
       where n.status = 'collected' and n.ai_tried_at is null and n.ai_run_id is null and n.source_url is not null
       order by n.created_at desc
       limit v_take
         for update skip locked
    )
    update notices n set ai_tried_at = now() from picked where n.id = picked.id returning n.ref;
end $$;
revoke all on function notice_ai_claim(integer) from public, anon, authenticated;
grant execute on function notice_ai_claim(integer) to service_role;
