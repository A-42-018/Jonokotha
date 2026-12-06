-- WP 9 (office operations), part 1: read-only views for the office queue and one audit entry for batch actions.
--   * office_batch_audit      one audit row for a batch run (the single changes are already audited by transition_issue / assign_issue)
--   * office_coverage_gap     grid of the area: where few or no reports came in. Cells with fewer than 5 reports never show a count.
--   * office_reported_again   open reports that look like a problem already marked resolved nearby (same type, close, within 180 days)
--   * office_nudge_ladder     open reports past their reply-time target, in three rungs. Nothing is sent: it only says who should be nudged.
-- Nothing here writes to issues. Safe to run twice. NOT applied to any database yet.

-- Batch audit -----------------------------------------------------------------------------------------------------------------
-- The batch itself changes nothing: each case goes through transition_issue / assign_issue as before. This row records that one person
-- confirmed one batch, which action, and how many cases worked or failed, so the audit page can show "one batch of 12" next to 12 single rows.
create or replace function office_batch_audit(p_action text, p_refs text[], p_ok integer, p_failed integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not (has_office_scope() or is_admin()) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_action not in ('acknowledge', 'assign_me') then raise exception 'action' using errcode = 'JK002', detail = 'action'; end if;
  if p_refs is null or cardinality(p_refs) not between 1 and 50 then raise exception 'refs' using errcode = 'JK002', detail = 'refs'; end if;
  if p_ok < 0 or p_failed < 0 or p_ok + p_failed <> cardinality(p_refs) then raise exception 'counts' using errcode = 'JK002', detail = 'counts'; end if;
  perform audit_write('office.batch', 'issue_batch', gen_random_uuid()::text, null,
    jsonb_build_object('action', p_action, 'refs', to_jsonb(p_refs), 'ok', p_ok, 'failed', p_failed), '{}'::jsonb);
end $$;
revoke all on function office_batch_audit(text, text[], integer, integer) from public, anon;
grant execute on function office_batch_audit(text, text[], integer, integer) to authenticated;

-- Coverage gap ----------------------------------------------------------------------------------------------------------------
-- Square cells over the box that holds this area's reports with a position. Each cell is one of:
--   none  = no report in the period (this does NOT mean no problem: people may not know how to report, or have no phone)
--   few   = 1 to 4 reports; the number is never returned (small-count rule: fewer than 5 is not shown)
--   ok    = 5 or more reports; the count is returned
-- Not a ranking of places and not a score. Office staff with the analytics permission only.
create or replace function office_coverage_gap(p_constituency text, p_days integer default 90, p_cell_m integer default 1000) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; k constant integer := 5; step double precision := p_cell_m / 111320.0;
        minlat double precision; maxlat double precision; minlng double precision; maxlng double precision;
        gy0 integer; gy1 integer; gx0 integer; gx1 integer; cells jsonb; located integer; unlocated integer;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if not office_can(c.id, 'view_analytics', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_days not between 7 and 365 then raise exception 'days' using errcode = 'JK002', detail = 'days'; end if;
  if p_cell_m not between 500 and 5000 then raise exception 'cell size' using errcode = 'JK002', detail = 'cell_m'; end if;

  select min(coalesce(lat, public_lat)), max(coalesce(lat, public_lat)), min(coalesce(lng, public_lng)), max(coalesce(lng, public_lng)), count(*)::int
    into minlat, maxlat, minlng, maxlng, located
    from issues where constituency_id = c.id and coalesce(lat, public_lat) is not null and coalesce(lng, public_lng) is not null;
  select count(*)::int into unlocated from issues where constituency_id = c.id and created_at >= now() - make_interval(days => p_days)
    and (coalesce(lat, public_lat) is null or coalesce(lng, public_lng) is null);
  if located = 0 then
    return jsonb_build_object('cells', '[]'::jsonb, 'cols', 0, 'rows', 0, 'min_group_size', k, 'cell_size_m', p_cell_m, 'period_days', p_days, 'reports_without_position', unlocated, 'constituency', c.key, 'is_sample', c.is_demo);
  end if;
  gy0 := floor(minlat / step)::int; gy1 := floor(maxlat / step)::int; gx0 := floor(minlng / step)::int; gx1 := floor(maxlng / step)::int;
  if (gy1 - gy0 + 1) * (gx1 - gx0 + 1) > 400 then raise exception 'cell size' using errcode = 'JK002', detail = 'cell_m'; end if;

  with grid as (select gy, gx from generate_series(gy0, gy1) gy cross join generate_series(gx0, gx1) gx),
  pts as (
    select floor(coalesce(lat, public_lat) / step)::int gy, floor(coalesce(lng, public_lng) / step)::int gx, count(*)::int n
    from issues where constituency_id = c.id and coalesce(lat, public_lat) is not null and coalesce(lng, public_lng) is not null and created_at >= now() - make_interval(days => p_days)
    group by 1, 2)
  select coalesce(jsonb_agg(jsonb_build_object('row', g.gy - gy0, 'col', g.gx - gx0,
           'lat', round(((g.gy + 0.5) * step)::numeric, 5), 'lng', round(((g.gx + 0.5) * step)::numeric, 5),
           'level', case when coalesce(p.n, 0) = 0 then 'none' when p.n < k then 'few' else 'ok' end,
           'count', case when p.n >= k then p.n end) order by g.gy, g.gx), '[]')
    into cells from grid g left join pts p using (gy, gx);
  return jsonb_build_object('cells', cells, 'cols', gx1 - gx0 + 1, 'rows', gy1 - gy0 + 1, 'min_group_size', k, 'cell_size_m', p_cell_m, 'period_days', p_days,
    'reports_without_position', unlocated, 'constituency', c.key, 'is_sample', c.is_demo);
end $$;
revoke all on function office_coverage_gap(text, integer, integer) from public, anon;
grant execute on function office_coverage_gap(text, integer, integer) to authenticated;

-- Reported again after repair ------------------------------------------------------------------------------------------------
-- An open report is flagged when an earlier report of the same type, in the same area, was marked resolved or closed at most 180 days before this
-- one came in, and the two are within 150 m of each other (exact positions) or share the same written place name (when a position is missing).
-- It is a hint for a person to check. It never changes a status and never decides the earlier repair was bad.
create or replace function office_reported_again(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; res jsonb;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('ref', ref, 'earlier_ref', earlier_ref, 'earlier_resolved_at', resolved_at, 'basis', basis, 'distance_m', dist) order by resolved_at desc), '[]') into res
  from (
    select distinct on (n.ref) n.ref, e.ref as earlier_ref, e.resolved_at,
           case when n.lat is not null and e.lat is not null then 'position' else 'place_name' end as basis,
           case when n.lat is not null and e.lat is not null then round(sqrt(power((n.lat - e.lat) * 111320, 2) + power((n.lng - e.lng) * 111320 * cos(radians(n.lat)), 2)))::int end as dist
    from issues n join issues e on e.constituency_id = n.constituency_id and e.category = n.category and e.id <> n.id
      and e.resolved_at is not null and e.status in ('resolved', 'closed') and e.resolved_at < n.created_at and n.created_at <= e.resolved_at + interval '180 days'
    where n.constituency_id = c.id and n.status not in ('resolved', 'closed', 'rejected', 'duplicate', 'out_of_jurisdiction')
      and office_can(n.constituency_id, 'view', n.assigned_to)
      and ((n.lat is not null and e.lat is not null and sqrt(power((n.lat - e.lat) * 111320, 2) + power((n.lng - e.lng) * 111320 * cos(radians(n.lat)), 2)) <= 150)
        or ((n.lat is null or e.lat is null) and nullif(lower(btrim(n.area)), '') is not null and lower(btrim(n.area)) = lower(btrim(e.area))))
    order by n.ref, e.resolved_at desc
    limit 200) x;
  return jsonb_build_object('items', res, 'radius_m', 150, 'window_days', 180);
end $$;
revoke all on function office_reported_again(text) from public, anon;
grant execute on function office_reported_again(text) to authenticated;

-- Nudge ladder ----------------------------------------------------------------------------------------------------------------
-- Uses the reply-time targets already stored per case (issue_sla, migration 0011). A case with a running pause is left out. Rungs:
--   1 = past its target: remind the person it is assigned to (or the queue when unassigned)
--   2 = past it by one more full target window: tell the office manager
--   3 = past it by two more windows: show on the MP's overview
-- Nothing is sent from here. Cases with no target are counted, never given an invented one.
create or replace function office_nudge_ladder(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; res jsonb; without_target integer;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('ref', ref, 'rung', rung, 'due_kind', due_kind, 'hours_late', hours_late, 'assigned', assigned) order by rung desc, hours_late desc), '[]') into res
  from (
    select i.ref, case when late >= 2 * wnd then 3 when late >= wnd then 2 else 1 end as rung, due_kind, floor(extract(epoch from late) / 3600)::int as hours_late, i.assigned_to is not null as assigned
    from issues i join issue_sla s on s.issue_id = i.id
    cross join lateral (select case when s.acknowledged_at is null then s.ack_due_at else s.update_due_at end as due,
                               make_interval(hours => case when s.acknowledged_at is null then s.ack_target_hours else s.update_target_hours end) as wnd,
                               case when s.acknowledged_at is null then 'acknowledgement' else 'update' end as due_kind) d
    cross join lateral (select now() - d.due as late) o
    where i.constituency_id = c.id and i.status not in ('resolved', 'closed', 'rejected', 'duplicate', 'out_of_jurisdiction')
      and not exists (select 1 from issue_sla_pauses p where p.issue_id = i.id and p.ended_at is null)
      and now() > d.due and office_can(i.constituency_id, 'view', i.assigned_to)
    order by 2 desc, 4 desc
    limit 200) x;
  select count(*)::int into without_target from issues i
    where i.constituency_id = c.id and i.status not in ('resolved', 'closed', 'rejected', 'duplicate', 'out_of_jurisdiction')
      and not exists (select 1 from issue_sla s where s.issue_id = i.id) and office_can(i.constituency_id, 'view', i.assigned_to);
  return jsonb_build_object('items', res, 'without_target', without_target);
end $$;
revoke all on function office_nudge_ladder(text) from public, anon;
grant execute on function office_nudge_ladder(text) to authenticated;
