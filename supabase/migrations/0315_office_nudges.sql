-- The nudge ladder sends in-app reminders to office staff (webbook d-nudge). Until now office_nudge_ladder (0104) only showed who should be nudged.
-- This is the sender: one in-app notification per person and rung, for open reports that are past their own reply-time target.
--   rung 1 (late)               -> the person the case is assigned to, or the office managers when it is not assigned
--   rung 2 (late by a window)   -> the office managers
--   rung 3 (late by two windows)-> the office managers and the MP
-- In-app only: rows go straight into `notifications` and NO delivery row is made, so no email, push or SMS is ever sent from here.
-- One notification per (person, case, kind of due date, rung), so running it again sends nothing twice. Sample (demo) reports are skipped.
-- The text names the reference number and the hours late only: no report content. Called by the job runner (service role); the daily job is not scheduled by this file.

create or replace function send_office_nudges(p_limit integer default 300) returns integer
language plpgsql security definer set search_path = public as $$
declare r record; u record; nid uuid; sent integer := 0;
begin
  for r in
    select i.id, i.ref, i.constituency_id, i.assigned_to, d.due_kind,
           case when o.late >= 2 * d.wnd then 3 when o.late >= d.wnd then 2 else 1 end as rung,
           floor(extract(epoch from o.late) / 3600)::int as hours_late
    from issues i
    join issue_sla s on s.issue_id = i.id
    cross join lateral (select case when s.acknowledged_at is null then s.ack_due_at else s.update_due_at end as due,
                               make_interval(hours => case when s.acknowledged_at is null then s.ack_target_hours else s.update_target_hours end) as wnd,
                               case when s.acknowledged_at is null then 'acknowledgement' else 'update' end as due_kind) d
    cross join lateral (select now() - d.due as late) o
    where i.status not in ('resolved', 'closed', 'rejected', 'duplicate', 'out_of_jurisdiction') and not coalesce(i.is_demo, false)
      and not exists (select 1 from issue_sla_pauses p where p.issue_id = i.id and p.ended_at is null)
      and now() > d.due
    order by o.late desc
    limit least(greatest(p_limit, 1), 1000)
  loop
    for u in
      select distinct m.user_id
      from office_members m join profiles pr on pr.id = m.user_id and pr.account_status = 'active' and pr.role = 'staff'
      where m.constituency_id = r.constituency_id and m.status = 'active'
        and ( (r.rung = 1 and (m.user_id = r.assigned_to or (r.assigned_to is null and m.office_role = 'office_manager')))
           or (r.rung = 2 and (m.office_role = 'office_manager' or m.user_id = r.assigned_to))
           or (r.rung = 3 and (m.office_role in ('office_manager', 'mp') or m.user_id = r.assigned_to)) )
    loop
      insert into notifications (user_id, type, title, body, data, dedupe_key, ref, retention_until)
      values (u.user_id, 'sla_nudge',
              case r.rung when 1 then 'একটি কেসের সময়সীমা পেরিয়ে গেছে' when 2 then 'একটি কেসের সময়সীমা অনেক আগে পেরিয়েছে' else 'একটি কেস বহুদিন ধরে অপেক্ষায়' end,
              'নম্বর ' || r.ref || ' — ' || r.hours_late || ' ঘণ্টা দেরি',
              jsonb_build_object('ref', r.ref, 'rung', r.rung, 'due_kind', r.due_kind, 'hours_late', r.hours_late,
                'en', jsonb_build_object(
                  'title', case r.rung when 1 then 'A case is past its time target' when 2 then 'A case is well past its time target' else 'A case has waited a long time' end,
                  'body', 'Reference ' || r.ref || ' - ' || r.hours_late || ' hours late')),
              'nudge:' || r.id || ':' || r.due_kind || ':' || r.rung, r.ref, now() + interval '180 days')
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing
      returning id into nid;
      if nid is not null then sent := sent + 1; end if;
      nid := null;
    end loop;
  end loop;
  return sent;
end $$;
revoke all on function send_office_nudges(integer) from public, anon, authenticated;
grant execute on function send_office_nudges(integer) to service_role;
