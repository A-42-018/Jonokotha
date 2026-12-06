-- WP 4 (shadow mode, part 2 of 2): the agreement numbers and the list of disagreements, computed by the database.
-- Read-only, admin only. Every number is a back-test on closed cases against the priority a person set; it says nothing about future cases.
-- With fewer than 10 compared cases no percentage is given (small-count rule). Safe to run twice.

create or replace function triage_shadow_summary()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_closed integer; v_checked integer; v_withheld integer; v_cmp integer; v_exact integer; v_near integer; v_matrix jsonb; v_last timestamptz; v_ver text;
  lv constant text[] := array['low','normal','high','urgent'];
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  select count(*) into v_closed from issues where status in ('resolved','closed','rejected','duplicate','out_of_jurisdiction');
  select count(*), count(*) filter (where withheld), max(ran_at) into v_checked, v_withheld, v_last from triage_shadow;
  select rule_version into v_ver from triage_shadow order by ran_at desc limit 1;
  select count(*),
         count(*) filter (where level = office_priority),
         count(*) filter (where abs(array_position(lv, level) - array_position(lv, office_priority)) <= 1)
    into v_cmp, v_exact, v_near
    from triage_shadow where not withheld and office_priority is not null;
  select coalesce(jsonb_agg(jsonb_build_object('predicted', level, 'office', office_priority, 'n', n) order by array_position(lv, level), array_position(lv, office_priority)), '[]'::jsonb)
    into v_matrix
    from (select level, office_priority, count(*) n from triage_shadow where not withheld and office_priority is not null group by 1, 2) m;
  return jsonb_build_object(
    'back_test', true, 'min_compared', 10, 'rule_version', v_ver, 'last_run_at', v_last,
    'closed_total', v_closed, 'checked', v_checked, 'not_yet_checked', greatest(v_closed - v_checked, 0),
    'withheld', v_withheld,
    'no_office_decision', (select count(*) from triage_shadow where not withheld and office_priority is null),
    'compared', v_cmp, 'exact', v_exact, 'within_one', v_near,
    'exact_pct', case when v_cmp >= 10 then round(100.0 * v_exact / v_cmp, 1) end,
    'within_one_pct', case when v_cmp >= 10 then round(100.0 * v_near / v_cmp, 1) end,
    'matrix', v_matrix);
end $$;
revoke all on function triage_shadow_summary() from public, anon;
grant execute on function triage_shadow_summary() to authenticated;

-- Compared cases where the triage and the office differ, biggest gap first (refs and levels only).
create or replace function triage_shadow_differences(p_limit integer default 20)
returns table (ref text, predicted text, office text, score integer, sure integer, ran_at timestamptz) language plpgsql stable security definer set search_path = public as $$
declare lv constant text[] := array['low','normal','high','urgent'];
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  return query select i.ref, s.level, s.office_priority, s.score, s.sure, s.ran_at
    from triage_shadow s join issues i on i.id = s.issue_id
   where not s.withheld and s.office_priority is not null and s.level <> s.office_priority
   order by abs(array_position(lv, s.level) - array_position(lv, s.office_priority)) desc, s.ran_at desc
   limit greatest(1, least(coalesce(p_limit, 20), 50));
end $$;
revoke all on function triage_shadow_differences(integer) from public, anon;
grant execute on function triage_shadow_differences(integer) to authenticated;
