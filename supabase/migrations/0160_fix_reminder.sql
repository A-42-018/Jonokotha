-- P5-11: three weeks after a report is marked solved, ask its reporter once whether it is still fixed. The reminder goes where the
-- person's other updates go (app, and SMS or WhatsApp if they switched those on). Requires 0009, 0035 and 0073. Safe to run twice.
-- NOT applied to the live database: numbered below 0312, so it needs the out-of-order procedure.
create or replace function send_fix_reminders(p_after_days integer default 21, p_limit integer default 200) returns integer
language plpgsql security definer set search_path = public as $$
declare i record; sent integer := 0; wait integer := greatest(p_after_days, 7);
begin
  for i in
    select s.id, s.ref, s.reporter_id from issues s
    join profiles p on p.id = s.reporter_id and p.account_status = 'active'
    where s.status in ('resolved','closed') and not coalesce(s.is_demo, false)
      -- a window of 30 days, so switching this on does not write to everyone whose report was ever solved
      and s.resolved_at <= now() - make_interval(days => wait)
      and s.resolved_at > now() - make_interval(days => wait + 30)
      -- someone who has already said it went badly is not asked again
      and not exists (select 1 from issue_feedback f where f.issue_id = s.id and f.rating <= 2)
      and not exists (select 1 from notifications n where n.user_id = s.reporter_id and n.dedupe_key = 'still:' || s.id)
    order by s.resolved_at
    limit least(greatest(p_limit, 1), 500)
  loop
    if notify_user(i.reporter_id, 'feedback_request', 'সমাধানটি কি এখনও টিকে আছে?', 'নম্বর ' || i.ref || ' — সমস্যা ফিরে এলে জানান',
         jsonb_build_object('ref', i.ref, 'en', jsonb_build_object('title', 'Is it still fixed?', 'body', 'Reference ' || i.ref || ' - tell us if the problem is back')),
         'still:' || i.id, i.ref) is not null then
      sent := sent + 1;
    end if;
  end loop;
  return sent;
end $$;
revoke all on function send_fix_reminders(integer, integer) from public, anon, authenticated;
grant execute on function send_fix_reminders(integer, integer) to service_role;
