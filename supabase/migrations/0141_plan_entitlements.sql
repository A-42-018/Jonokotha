-- BM-2: which paid features an office may use, checked in the database on top of the platform's own switches.
-- Rules: a feature in no plan is free; an office with no plan assigned is not limited (applying this changes nothing until an
-- administrator assigns plans); a trial or active plan inside its dates gives its features and add-ons; paused or ended gives none.
-- Only STARTING a new item in a paid module is refused. What exists stays visible, citizens can still take part, and citizen
-- reports are never touched. Requires 0140. Safe to run twice. NOT applied to the live database.
create or replace function office_has_feature(p_constituency uuid, p_feature text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from plan_features where feature = p_feature) and p_feature not in ('helper','open311_api') then true
    when not exists (select 1 from office_subscriptions where constituency_id = p_constituency) then true
    else exists (
      select 1 from office_subscriptions s
      where s.constituency_id = p_constituency and s.status in ('trial','active')
        and s.starts_on <= (now() at time zone 'Asia/Dhaka')::date
        and (s.ends_on is null or s.ends_on >= (now() at time zone 'Asia/Dhaka')::date)
        and (p_feature = any (s.addons) or exists (select 1 from plan_features f where f.plan_key = s.plan_key and f.feature = p_feature))
    )
  end
$$;
revoke all on function office_has_feature(uuid, text) from public, anon;
grant execute on function office_has_feature(uuid, text) to authenticated, service_role;

create or replace function require_office_plan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Sample data is never billed.
  if coalesce(to_jsonb(new) ->> 'is_demo', 'false') <> 'true' and not office_has_feature(new.constituency_id, tg_argv[0]) then
    raise exception 'not in the office plan' using errcode = 'JK003', detail = 'plan_required';
  end if;
  return new;
end $$;
revoke all on function require_office_plan() from public, anon, authenticated;

drop trigger if exists consultations_plan on consultations;
create trigger consultations_plan before insert on consultations for each row execute function require_office_plan('consultations');
drop trigger if exists priority_rounds_plan on priority_rounds;
create trigger priority_rounds_plan before insert on priority_rounds for each row execute function require_office_plan('priority_ranking');
drop trigger if exists surveys_plan on surveys;
create trigger surveys_plan before insert on surveys for each row execute function require_office_plan('surveys');
drop trigger if exists commitments_plan on commitments;
create trigger commitments_plan before insert on commitments for each row execute function require_office_plan('commitments');
drop trigger if exists pb_cycles_plan on pb_cycles;
create trigger pb_cycles_plan before insert on pb_cycles for each row execute function require_office_plan('participatory_budgeting');
drop trigger if exists budget_sources_plan on budget_sources;
create trigger budget_sources_plan before insert on budget_sources for each row execute function require_office_plan('budget_transparency');
drop trigger if exists kiosks_plan on kiosks;
create trigger kiosks_plan before insert on kiosks for each row execute function require_office_plan('assisted_reporting');
