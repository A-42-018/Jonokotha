-- WP 9 (office operations), part 2: a step checklist on one case, for work that needs several agencies one after another.
-- Staff add steps (for example "ask the water office to check the pipe", "then the road office to repair the road"), name the agency for each, and tick a step
-- when it is done. The list is for the office only: citizens do not see it (a public version is planned, not built). The case status is NOT changed by ticking a step;
-- status changes still go only through transition_issue(). Every change writes an audit row. Safe to run twice. NOT applied to any database yet.
create table if not exists issue_steps (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references issues on delete cascade,
  position integer not null check (position between 1 and 30),
  title text not null check (char_length(title) between 3 and 160),
  agency_id uuid references agencies on delete set null,
  agency_name text check (agency_name is null or char_length(agency_name) <= 200),
  note text check (note is null or char_length(note) <= 500),
  done_at timestamptz,
  done_by uuid references profiles on delete set null,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  unique (issue_id, position)
);
create index if not exists issue_steps_issue_idx on issue_steps (issue_id, position);
alter table issue_steps enable row level security;

-- Staff who can see the case can read its steps. Nobody writes the table directly: the functions below do, and they audit.
drop policy if exists issue_steps_select on issue_steps;
create policy issue_steps_select on issue_steps for select to authenticated using (can_view_issue(issue_id));
revoke all on issue_steps from anon, authenticated;
grant select on issue_steps to authenticated;

create or replace function issue_step_add(p_issue uuid, p_title text, p_agency_id uuid default null, p_agency_name text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v issues%rowtype; t text := nullif(btrim(p_title), ''); a text := nullif(btrim(p_agency_name), ''); n integer; v_id uuid;
begin
  select * into v from issues where id = p_issue;
  if not found or not office_can(v.constituency_id, 'view', v.assigned_to) then raise exception 'issue not found' using errcode = 'JK404'; end if;
  if not office_can(v.constituency_id, 'update', v.assigned_to) then raise exception 'not allowed to update this issue' using errcode = '42501'; end if;
  if t is null or char_length(t) not between 3 and 160 then raise exception 'title' using errcode = 'JK002', detail = 'title'; end if;
  if a is not null and char_length(a) > 200 then raise exception 'agency' using errcode = 'JK002', detail = 'agency'; end if;
  if p_agency_id is not null and not exists (select 1 from agencies where id = p_agency_id) then raise exception 'agency' using errcode = 'JK002', detail = 'agency'; end if;
  select coalesce(max(position), 0) + 1 into n from issue_steps where issue_id = v.id;
  if n > 30 then raise exception 'too many steps' using errcode = 'JK003', detail = 'too_many_steps'; end if;
  insert into issue_steps (issue_id, position, title, agency_id, agency_name, created_by) values (v.id, n, t, p_agency_id, a, auth.uid()) returning id into v_id;
  perform audit_write('issue_step.add', 'issue_step', v_id::text, null, jsonb_build_object('ref', v.ref, 'position', n, 'agency_id', p_agency_id), '{}'::jsonb);
  return jsonb_build_object('id', v_id, 'ref', v.ref, 'position', n);
end $$;
revoke all on function issue_step_add(uuid, text, uuid, text) from public, anon;
grant execute on function issue_step_add(uuid, text, uuid, text) to authenticated;

-- Tick or untick a step. Ticking records who and when. A step can be unticked again (a mistake): the audit row keeps both.
create or replace function issue_step_set(p_step uuid, p_done boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s issue_steps%rowtype; v issues%rowtype; nt text := nullif(btrim(p_note), '');
begin
  select * into s from issue_steps where id = p_step;
  if not found then raise exception 'issue not found' using errcode = 'JK404'; end if;
  select * into v from issues where id = s.issue_id;
  if not office_can(v.constituency_id, 'view', v.assigned_to) then raise exception 'issue not found' using errcode = 'JK404'; end if;
  if not office_can(v.constituency_id, 'update', v.assigned_to) then raise exception 'not allowed to update this issue' using errcode = '42501'; end if;
  if nt is not null and char_length(nt) > 500 then raise exception 'note' using errcode = 'JK002', detail = 'note'; end if;
  update issue_steps set done_at = case when p_done then now() end, done_by = case when p_done then auth.uid() end, note = coalesce(nt, note) where id = s.id;
  perform audit_write(case when p_done then 'issue_step.done' else 'issue_step.reopen' end, 'issue_step', s.id::text,
    jsonb_build_object('done', s.done_at is not null), jsonb_build_object('ref', v.ref, 'position', s.position, 'done', p_done), '{}'::jsonb);
  return jsonb_build_object('id', s.id, 'ref', v.ref, 'done', p_done);
end $$;
revoke all on function issue_step_set(uuid, boolean, text) from public, anon;
grant execute on function issue_step_set(uuid, boolean, text) to authenticated;

-- Remove a step that was added by mistake. Only a step that is not ticked; the audit row keeps what it said.
create or replace function issue_step_remove(p_step uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s issue_steps%rowtype; v issues%rowtype;
begin
  select * into s from issue_steps where id = p_step;
  if not found then raise exception 'issue not found' using errcode = 'JK404'; end if;
  select * into v from issues where id = s.issue_id;
  if not office_can(v.constituency_id, 'view', v.assigned_to) then raise exception 'issue not found' using errcode = 'JK404'; end if;
  if not office_can(v.constituency_id, 'update', v.assigned_to) then raise exception 'not allowed to update this issue' using errcode = '42501'; end if;
  if s.done_at is not null then raise exception 'step is done' using errcode = 'JK003', detail = 'step_done'; end if;
  delete from issue_steps where id = s.id;
  perform audit_write('issue_step.remove', 'issue_step', s.id::text, jsonb_build_object('ref', v.ref, 'position', s.position, 'title', s.title), null, '{}'::jsonb);
  return jsonb_build_object('id', s.id, 'ref', v.ref);
end $$;
revoke all on function issue_step_remove(uuid) from public, anon;
grant execute on function issue_step_remove(uuid) to authenticated;
