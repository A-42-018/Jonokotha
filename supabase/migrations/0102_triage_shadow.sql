-- WP 4 (shadow mode, part 1 of 2): a record of what the explainable triage would have said on cases the office already closed.
-- Shadow mode is a back-test. It NEVER changes a case: the only table written here is triage_shadow, nothing in `issues`, `issue_events`
-- or the referral tables is touched, and no notification is sent. The office's real decision is read from the audit log by the database
-- itself (the last priority a staff member set by hand), so the application cannot invent it. Admins only. Safe to run twice.
-- Not applied to a live database: apply in order after review (docs/aibc/explainable-triage.md).

create table if not exists triage_shadow (
  issue_id uuid primary key references issues on delete cascade,
  rule_version text not null check (char_length(rule_version) between 1 and 40),
  score integer not null check (score between 0 and 100),                  -- how serious (0 to 100)
  sure integer not null check (sure between 0 and 100),                    -- how sure (0 to 100)
  level text check (level is null or level in ('low','normal','high','urgent')),
  withheld boolean not null,                                               -- true: the triage was not sure enough to name a level
  parts jsonb not null default '[]',                                       -- the visible parts of the score (ids and points only, no free text)
  issue_status issue_status not null,                                      -- the closing status when the back-test ran
  office_priority text check (office_priority is null or office_priority in ('low','normal','high','urgent')),
  office_decided_at timestamptz,                                           -- null: no priority was ever set by a person, so there is nothing to compare
  ran_by uuid references profiles on delete set null,
  ran_at timestamptz not null default now(),
  check ((level is null) = withheld)
);
create index if not exists triage_shadow_ran_idx on triage_shadow (ran_at desc);
alter table triage_shadow enable row level security;
drop policy if exists triage_shadow_select on triage_shadow;
create policy triage_shadow_select on triage_shadow for select using (is_admin());
revoke all on triage_shadow from anon, authenticated;
grant select on triage_shadow to authenticated;   -- no insert, update or delete grant: the function below is the only writer

-- Records (or re-records) one back-test row for ONE closed case. Admin only, audited, and it touches nothing else.
create or replace function record_triage_shadow(p_issue uuid, p_rule_version text, p_score integer, p_sure integer, p_level text, p_withheld boolean, p_parts jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i issues%rowtype; v_prio text; v_at timestamptz;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  select * into i from issues where id = p_issue;
  if not found then raise exception 'not found' using errcode = 'JK404'; end if;
  if i.status not in ('resolved','closed','rejected','duplicate','out_of_jurisdiction') then
    raise exception 'shadow mode only runs on closed cases' using errcode = 'JK003', detail = 'case_not_closed';
  end if;
  if p_score is null or p_score not between 0 and 100 or p_sure is null or p_sure not between 0 and 100
     or p_withheld is null or (p_level is null) <> p_withheld or (p_level is not null and p_level not in ('low','normal','high','urgent'))
     or p_rule_version is null or jsonb_typeof(coalesce(p_parts, '[]'::jsonb)) <> 'array' then
    raise exception 'invalid triage result' using errcode = 'JK002', detail = 'triage';
  end if;
  -- The office's own decision: the last priority a person set by hand, from the append-only audit log (not from the caller).
  select a.after_data ->> 'priority', a.created_at into v_prio, v_at
    from audit_logs a
   where a.resource_type = 'issue' and a.resource_id = p_issue::text and a.actor_kind = 'user'
     and a.action in ('issue.update','issue.status_change','issue.assign') and a.after_data ? 'priority'
   order by a.created_at desc, a.id desc limit 1;
  insert into triage_shadow (issue_id, rule_version, score, sure, level, withheld, parts, issue_status, office_priority, office_decided_at, ran_by, ran_at)
  values (p_issue, p_rule_version, p_score, p_sure, p_level, p_withheld, coalesce(p_parts, '[]'::jsonb), i.status, v_prio, v_at, auth.uid(), now())
  on conflict (issue_id) do update set rule_version = excluded.rule_version, score = excluded.score, sure = excluded.sure, level = excluded.level,
    withheld = excluded.withheld, parts = excluded.parts, issue_status = excluded.issue_status, office_priority = excluded.office_priority,
    office_decided_at = excluded.office_decided_at, ran_by = excluded.ran_by, ran_at = excluded.ran_at;
  perform audit_write('triage_shadow.record', 'issue', p_issue::text, null,
    jsonb_build_object('rule_version', p_rule_version, 'score', p_score, 'sure', p_sure, 'level', p_level, 'withheld', p_withheld, 'office_priority', v_prio));
  return jsonb_build_object('issue_id', p_issue, 'level', p_level, 'withheld', p_withheld, 'office_priority', v_prio);
end $$;
revoke all on function record_triage_shadow(uuid, text, integer, integer, text, boolean, jsonb) from public, anon;
grant execute on function record_triage_shadow(uuid, text, integer, integer, text, boolean, jsonb) to authenticated;

-- Closed cases that have no back-test row yet (admin only; refs and ids, no text), oldest first.
create or replace function triage_shadow_pending(p_limit integer default 25)
returns table (issue_id uuid, ref text) language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  return query select i.id, i.ref from issues i
    where i.status in ('resolved','closed','rejected','duplicate','out_of_jurisdiction')
      and not exists (select 1 from triage_shadow s where s.issue_id = i.id)
    order by i.created_at, i.id limit greatest(1, least(coalesce(p_limit, 25), 50));
end $$;
revoke all on function triage_shadow_pending(integer) from public, anon;
grant execute on function triage_shadow_pending(integer) to authenticated;
