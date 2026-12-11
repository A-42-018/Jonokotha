-- NT-M1 (notices track): statistics for ONE government body and everything under it. Written by developer 2 WITHOUT database access: NOT applied, NOT run
-- against a database. Needs 0005 (issues, referrals), 0017/0030 (projects, milestones), 0302 (gov_bodies, category_gov_bodies, agencies.gov_body_id),
-- 0304 (notices) and 0306 (projects.implementing_body_id, projects.agency_id). Every statement can be re-run safely. No table or view is added.
--
-- Rules the database itself enforces:
--   * One body at a time. Nothing here returns several bodies side by side, and there is no ranking.
--   * A count of reports or referrals from 1 to 4 is not given (null) and is counted in hidden_cells. No total is given that would reveal a hidden cell.
--   * A median is given only when at least 5 cases stand behind it.
--   * Reports are mapped to a body through category_gov_bodies with basis 'primary'. A body below national level has no report figures,
--     because a report cannot yet be placed inside the body's own area.

-- A body and the bodies under it. Internal.
create or replace function gov_body_tree(p_root uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  with recursive tree as (
    select id, 0 as depth from gov_bodies where id = p_root
    union all
    select b.id, t.depth + 1 from gov_bodies b join tree t on b.parent_id = t.id where t.depth < 10 and b.status in ('verified','inactive'))
  select id from tree $$;
revoke all on function gov_body_tree(uuid) from public, anon, authenticated;

create or replace function public_gov_body_stats(p_slug text, p_months integer default 12) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_root gov_bodies%rowtype;
  v_ids uuid[];
  v_cats text[];
  v_months integer := least(greatest(coalesce(p_months, 12), 1), 24);
  v_from date;
  v_from_ts timestamptz;
  v_reports jsonb := null;
  v_hidden integer;
  v_resolved_n integer;
  v_median double precision;
  v_stages jsonb;
  v_ref_hidden integer;
  v_ack_n integer;
  v_ack_median double precision;
  v_notices jsonb;
  v_projects jsonb;
  v_delayed integer;
begin
  select * into v_root from gov_bodies where slug = p_slug and status = 'verified';
  if v_root.id is null then return null; end if;
  v_ids := array(select gov_body_tree(v_root.id));
  v_from := (date_trunc('month', now() at time zone 'Asia/Dhaka') - make_interval(months => v_months - 1))::date;
  v_from_ts := v_from::timestamp at time zone 'Asia/Dhaka';
  v_cats := array(select distinct c.category from category_gov_bodies c where c.gov_body_id = any (v_ids) and c.basis = 'primary');

  if v_root.level = 'national' then
    with months as (
      select (v_from + make_interval(months => g))::date as m from generate_series(0, v_months - 1) as g),
    mine as (
      select date_trunc('month', i.created_at at time zone 'Asia/Dhaka')::date as made,
             case when i.status::text in ('resolved','closed') and i.resolved_at is not null
                  then date_trunc('month', i.resolved_at at time zone 'Asia/Dhaka')::date end as done
        from issues i
       where i.public_visibility and (v_root.is_demo or not i.is_demo) and i.category = any (v_cats)
         and i.status::text not in ('rejected','duplicate','out_of_jurisdiction')),
    cells as (
      select months.m,
             (select count(*) from mine where mine.made = months.m) as reported,
             (select count(*) from mine where mine.done = months.m) as resolved
        from months)
    select jsonb_agg(jsonb_build_object('month', to_char(cells.m, 'YYYY-MM'),
             'reported', case when cells.reported between 1 and 4 then null else cells.reported end,
             'resolved', case when cells.resolved between 1 and 4 then null else cells.resolved end) order by cells.m),
           count(*) filter (where cells.reported between 1 and 4) + count(*) filter (where cells.resolved between 1 and 4)
      into v_reports, v_hidden
      from cells;

    select count(*), percentile_cont(0.5) within group (order by extract(epoch from (i.resolved_at - i.created_at)) / 86400.0)
      into v_resolved_n, v_median
      from issues i
     where i.public_visibility and (v_root.is_demo or not i.is_demo) and i.category = any (v_cats)
       and i.status::text in ('resolved','closed') and i.resolved_at is not null and i.resolved_at >= v_from_ts;

    v_reports := jsonb_build_object('months', v_reports, 'hidden_cells', v_hidden, 'mapped_categories', cardinality(v_cats),
      'median_days_to_resolve', case when v_resolved_n >= 5 then round(v_median::numeric, 1) end);
  end if;

  with sent as (
    select r.registration_status as stage
      from issue_agency_referrals r
      join agencies a on a.id = r.agency_id
      join issues i on i.id = r.issue_id
     where a.gov_body_id = any (v_ids) and i.public_visibility and (v_root.is_demo or not i.is_demo) and r.forwarded_at >= v_from_ts),
  cells as (
    select s.stage, s.ord, (select count(*) from sent where sent.stage = s.stage) as n
      from unnest(array['forwarded','received','officially_registered']) with ordinality as s(stage, ord))
  select jsonb_agg(jsonb_build_object('stage', cells.stage, 'count', case when cells.n between 1 and 4 then null else cells.n end) order by cells.ord),
         count(*) filter (where cells.n between 1 and 4)
    into v_stages, v_ref_hidden
    from cells;

  select count(*), percentile_cont(0.5) within group (order by extract(epoch from (r.acknowledged_at - r.forwarded_at)) / 86400.0)
    into v_ack_n, v_ack_median
    from issue_agency_referrals r
    join agencies a on a.id = r.agency_id
    join issues i on i.id = r.issue_id
   where a.gov_body_id = any (v_ids) and i.public_visibility and (v_root.is_demo or not i.is_demo) and r.forwarded_at >= v_from_ts and r.acknowledged_at is not null;

  -- Notices and projects are public one by one already, so their counts are not suppressed.
  select coalesce(jsonb_agg(jsonb_build_object('kind', k.kind, 'count', k.n) order by k.kind), '[]'::jsonb)
    into v_notices
    from (select n.kind, count(*) as n from notices n
           where n.status = 'published' and n.issuer_body_id = any (v_ids) and n.published_at >= v_from_ts group by n.kind) as k;

  with mine as (
    select p.id, p.status from projects p
     where (v_root.is_demo or not p.is_demo)
       and (p.implementing_body_id = any (v_ids) or p.agency_id in (select a.id from agencies a where a.gov_body_id = any (v_ids))))
  select coalesce((select jsonb_agg(jsonb_build_object('status', s.status, 'count', s.n) order by s.status)
                     from (select mine.status, count(*) as n from mine group by mine.status) as s), '[]'::jsonb),
         (select count(*) from project_milestones m join mine on mine.id = m.project_id
           where m.status = 'delayed' or (m.status = 'pending' and m.due_date < (now() at time zone 'Asia/Dhaka')::date))
    into v_projects, v_delayed;

  return jsonb_build_object(
    'slug', v_root.slug, 'as_of', now(), 'from', v_from, 'months', v_months, 'bodies_counted', cardinality(v_ids), 'is_demo', v_root.is_demo,
    'reports', v_reports,
    'referrals', jsonb_build_object('stages', v_stages, 'hidden_cells', v_ref_hidden,
      'median_days_to_acknowledge', case when v_ack_n >= 5 then round(v_ack_median::numeric, 1) end),
    'notices', v_notices,
    'projects', jsonb_build_object('by_status', v_projects, 'delayed_milestones', v_delayed));
end $$;

-- Reports of one body by division, from the division written on the report's parliamentary seat. A division with 1 to 4 reports is not named.
create or replace function public_gov_body_division_stats(p_slug text, p_months integer default 12) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_root gov_bodies%rowtype;
  v_ids uuid[];
  v_cats text[];
  v_months integer := least(greatest(coalesce(p_months, 12), 1), 24);
  v_from_ts timestamptz;
  v_rows jsonb;
  v_hidden integer;
begin
  select * into v_root from gov_bodies where slug = p_slug and status = 'verified';
  if v_root.id is null or v_root.level <> 'national' then return null; end if;
  v_ids := array(select gov_body_tree(v_root.id));
  v_cats := array(select distinct c.category from category_gov_bodies c where c.gov_body_id = any (v_ids) and c.basis = 'primary');
  v_from_ts := (date_trunc('month', now() at time zone 'Asia/Dhaka') - make_interval(months => v_months - 1)) at time zone 'Asia/Dhaka';

  with cells as (
    select c.division, count(*) as n
      from issues i join constituencies c on c.id = i.constituency_id
     where i.public_visibility and (v_root.is_demo or not i.is_demo) and i.category = any (v_cats)
       and i.status::text not in ('rejected','duplicate','out_of_jurisdiction') and i.created_at >= v_from_ts and c.division is not null
     group by c.division)
  select coalesce(jsonb_agg(jsonb_build_object('division', cells.division, 'reported', cells.n) order by cells.division) filter (where cells.n >= 5), '[]'::jsonb),
         count(*) filter (where cells.n < 5)
    into v_rows, v_hidden
    from cells;
  return jsonb_build_object('divisions', v_rows, 'hidden_cells', v_hidden);
end $$;

revoke all on function public_gov_body_stats(text, integer), public_gov_body_division_stats(text, integer) from public;
grant execute on function public_gov_body_stats(text, integer), public_gov_body_division_stats(text, integer) to anon, authenticated;
