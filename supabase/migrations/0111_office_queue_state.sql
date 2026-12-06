-- WP 15 (a): the office queue tiles and reply-time timers, from real data only.
--   * office_queue_state   one read-only call for the queue page: exact counts (open, unassigned, high priority, overdue, with and
--                          without a reply-time target) and, per open case, the state of its timer from issue_sla_state().
-- A case with no issue_sla row has no target: its state is null and the screen says so. Nothing is invented and nothing is written.
-- Targets are goals of the office, never promises, and this function is for the office only (citizens never call it).
-- Safe to run twice. NOT applied to any database yet.

create or replace function office_queue_state(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; res jsonb;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if auth.uid() is null or not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;

  with open_cases as (
    select i.id, i.ref, i.priority, i.assigned_to is not null as assigned, i.created_at
    from issues i
    where i.constituency_id = c.id and i.status not in ('resolved', 'closed', 'rejected', 'duplicate', 'out_of_jurisdiction')
      and office_can(i.constituency_id, 'view', i.assigned_to)
    order by i.created_at desc
    limit 2000),
  timed as (
    select o.*, st.state, st.due_kind, st.next_due_at, st.pause_kind, st.ack_target_hours, st.update_target_hours
    from open_cases o left join lateral issue_sla_state(o.id) st on true)
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'open', (select count(*)::int from timed),
      'unassigned', (select count(*)::int from timed where not assigned),
      'high_priority', (select count(*)::int from timed where priority in ('high', 'urgent')),
      'overdue', (select count(*)::int from timed where state = 'overdue'),
      'with_target', (select count(*)::int from timed where state is not null),
      'without_target', (select count(*)::int from timed where state is null)),
    'items', coalesce((select jsonb_agg(jsonb_build_object('ref', ref, 'priority', priority, 'assigned', assigned, 'state', state, 'due_kind', due_kind,
              'next_due_at', next_due_at, 'pause_kind', pause_kind, 'ack_target_hours', ack_target_hours, 'update_target_hours', update_target_hours)
              order by case state when 'overdue' then 0 when 'due_soon' then 1 else 2 end, next_due_at nulls last)
              from (select * from timed order by created_at desc limit 300) t), '[]'::jsonb),
    'is_sample', c.is_demo)
  into res;
  return res;
end $$;
revoke all on function office_queue_state(text) from public, anon;
grant execute on function office_queue_state(text) to authenticated;
