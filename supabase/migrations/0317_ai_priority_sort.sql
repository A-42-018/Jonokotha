-- On-demand AI priority sort for the office queue. A staff member presses a button; the server sends the redacted text of the open cases that
-- have no up-to-date suggestion to the model, and stores one SUGGESTION per case here. Nothing in `issues`, `issue_events`, the referral tables
-- or any public view is touched, and no notification is sent. People decide: accept, change or ignore, each one audited.
-- Levels are the existing ones (low, normal, high, urgent). The model's "critical" is stored as "urgent". Safe to run twice.
-- Not applied to a live database: the team applies it after review. The feature switch below is added switched OFF.

-- The sort is logged in ai_runs like every other model call, under its own agent name.
alter table ai_runs drop constraint if exists ai_runs_agent_check;
alter table ai_runs add constraint ai_runs_agent_check
  check (agent in ('intake','duplicate','routing','copilot','translation','insight','idea','transcription','helper','ingest','themes','triage'));

-- One row per press of the button: the record of who asked and when, and the spending cap counts from it.
create table if not exists ai_priority_runs (
  id uuid primary key default gen_random_uuid(),
  constituency_id uuid not null references constituencies on delete cascade,
  requested integer not null check (requested between 1 and 40),
  saved integer not null default 0 check (saved between 0 and 40),
  model text check (model is null or char_length(model) between 1 and 80),
  prompt_version text check (prompt_version is null or char_length(prompt_version) between 1 and 40),
  run_by uuid references profiles on delete set null,
  ran_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists ai_priority_runs_area_idx on ai_priority_runs (constituency_id, ran_at desc);
alter table ai_priority_runs enable row level security;
drop policy if exists ai_priority_runs_select on ai_priority_runs;
create policy ai_priority_runs_select on ai_priority_runs for select using (office_can(constituency_id, 'view', auth.uid()));
revoke all on ai_priority_runs from anon, authenticated;
grant select on ai_priority_runs to authenticated;   -- no write grant: the functions below are the only writers

-- The current suggestion for one case. `content_hash` is a fingerprint of what was sent, so an unchanged case is never paid for twice.
create table if not exists ai_priorities (
  issue_id uuid primary key references issues on delete cascade,
  run_id uuid references ai_priority_runs on delete set null,
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  level text not null check (level in ('low','normal','high','urgent')),
  reason text not null check (char_length(reason) between 1 and 400),
  facts jsonb not null default '{}' check (jsonb_typeof(facts) = 'object' and pg_column_size(facts) <= 4000),
  emergency boolean not null default false,
  model text not null check (char_length(model) between 1 and 80),
  prompt_version text not null check (char_length(prompt_version) between 1 and 40),
  sorted_by uuid references profiles on delete set null,
  sorted_at timestamptz not null default now(),
  decision text not null default 'pending' check (decision in ('pending','accepted','changed','ignored')),
  final_level text check (final_level is null or final_level in ('low','normal','high','urgent')),
  decided_by uuid references profiles on delete set null,
  decided_at timestamptz,
  check (not emergency or level = 'urgent'),                        -- the model can raise an emergency, never lower it
  check ((decision = 'changed') = (final_level is not null))
);
alter table ai_priorities enable row level security;
drop policy if exists ai_priorities_select on ai_priorities;
create policy ai_priorities_select on ai_priorities for select using (can_view_issue(issue_id));
revoke all on ai_priorities from anon, authenticated;
grant select on ai_priorities to authenticated;

-- Before any model call: who may sort (the office's assigners and admins), at most one sort at a time and 200 cases a day for one area.
create or replace function begin_ai_priority_run(p_constituency text, p_count integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid; v_used bigint; v_id uuid;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select id into c from constituencies where key = p_constituency;
  if c is null or not office_can(c, 'assign') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_count is null or p_count not between 1 and 40 then raise exception 'invalid count' using errcode = 'JK002', detail = 'count'; end if;
  perform pg_advisory_xact_lock(hashtext('ai_priority:' || c::text));
  if exists (select 1 from ai_priority_runs where constituency_id = c and finished_at is null and ran_at > now() - interval '2 minutes') then
    raise exception 'a sort is already running' using errcode = 'JK003', detail = 'already_running';
  end if;
  select coalesce(sum(requested), 0) into v_used from ai_priority_runs where constituency_id = c and ran_at > now() - interval '24 hours';
  if v_used + p_count > 200 then raise exception 'daily limit reached' using errcode = 'JK003', detail = 'daily_cap'; end if;
  insert into ai_priority_runs (constituency_id, requested, run_by) values (c, p_count, auth.uid()) returning id into v_id;
  perform audit_write('ai_priority.begin', 'constituency', c::text, null, jsonb_build_object('run_id', v_id, 'requested', p_count));
  return v_id;
end $$;
revoke all on function begin_ai_priority_run(text, integer) from public, anon;
grant execute on function begin_ai_priority_run(text, integer) to authenticated;

-- Stores all the results of one run, or none of them. An empty list closes a run that failed. A new result replaces the old suggestion and
-- its decision (the case changed, or staff asked again); the earlier decision stays in the audit log.
create or replace function finish_ai_priority_run(p_run uuid, p_model text, p_prompt_version text, p_rows jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare r ai_priority_runs%rowtype; n integer;
begin
  select * into r from ai_priority_runs where id = p_run for update;
  if not found or auth.uid() is null or r.run_by is distinct from auth.uid() or not office_can(r.constituency_id, 'assign') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if r.finished_at is not null or r.ran_at < now() - interval '10 minutes' then
    raise exception 'this run is closed' using errcode = 'JK003', detail = 'run_closed';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > r.requested then
    raise exception 'invalid results' using errcode = 'JK002', detail = 'rows';
  end if;
  n := jsonb_array_length(p_rows);
  if n > 0 then
    if (select count(*) from jsonb_to_recordset(p_rows) as x(issue_id uuid) join issues i on i.id = x.issue_id and i.constituency_id = r.constituency_id) <> n then
      raise exception 'every result must belong to a case of this area' using errcode = 'JK002', detail = 'rows';
    end if;
    insert into ai_priorities (issue_id, run_id, content_hash, level, reason, facts, emergency, model, prompt_version, sorted_by, sorted_at, decision, final_level, decided_by, decided_at)
    select x.issue_id, r.id, x.content_hash, x.level, x.reason, coalesce(x.facts, '{}'), coalesce(x.emergency, false), p_model, p_prompt_version, auth.uid(), now(), 'pending', null, null, null
      from jsonb_to_recordset(p_rows) as x(issue_id uuid, content_hash text, level text, reason text, facts jsonb, emergency boolean)
    on conflict (issue_id) do update set run_id = excluded.run_id, content_hash = excluded.content_hash, level = excluded.level, reason = excluded.reason,
      facts = excluded.facts, emergency = excluded.emergency, model = excluded.model, prompt_version = excluded.prompt_version, sorted_by = excluded.sorted_by,
      sorted_at = excluded.sorted_at, decision = 'pending', final_level = null, decided_by = null, decided_at = null;
  end if;
  update ai_priority_runs set saved = n, model = p_model, prompt_version = p_prompt_version, finished_at = now() where id = r.id;
  -- Ids, levels and counts only: no report text and no reason goes into the audit log.
  perform audit_write('ai_priority.sort', 'constituency', r.constituency_id::text, null, jsonb_build_object('run_id', r.id, 'saved', n, 'model', p_model,
    'cases', coalesce((select jsonb_agg(jsonb_build_object('issue_id', x.issue_id, 'level', x.level)) from jsonb_to_recordset(p_rows) as x(issue_id uuid, level text)), '[]'::jsonb)));
  return n;
end $$;
revoke all on function finish_ai_priority_run(uuid, text, text, jsonb) from public, anon;
grant execute on function finish_ai_priority_run(uuid, text, text, jsonb) to authenticated;

-- A person accepts, changes or ignores one suggestion, and may change their mind later. It never touches the case itself.
create or replace function decide_ai_priority(p_ref text, p_decision text, p_level text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i issues%rowtype; s ai_priorities%rowtype; before jsonb;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into i from issues where ref = p_ref;
  if not found then raise exception 'not found' using errcode = 'JK404'; end if;
  if not office_can(i.constituency_id, 'update', i.assigned_to) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('accepted','changed','ignored') then raise exception 'invalid decision' using errcode = 'JK002', detail = 'decision'; end if;
  if p_decision = 'changed' and (p_level is null or p_level not in ('low','normal','high','urgent')) then
    raise exception 'a changed suggestion needs a level' using errcode = 'JK002', detail = 'level';
  end if;
  select * into s from ai_priorities where issue_id = i.id for update;
  if not found then raise exception 'not found' using errcode = 'JK404'; end if;
  before := jsonb_build_object('decision', s.decision, 'final_level', s.final_level);
  update ai_priorities set decision = p_decision, final_level = case when p_decision = 'changed' then p_level end, decided_by = auth.uid(), decided_at = now()
   where issue_id = i.id returning * into s;
  perform audit_write('ai_priority.' || p_decision, 'issue', i.id::text, before,
    jsonb_build_object('decision', s.decision, 'final_level', s.final_level, 'suggested_level', s.level));
  return jsonb_build_object('ref', i.ref, 'decision', s.decision, 'final_level', s.final_level, 'decided_at', s.decided_at);
end $$;
revoke all on function decide_ai_priority(text, text, text) from public, anon;
grant execute on function decide_ai_priority(text, text, text) to authenticated;

-- The server switch, off. The page also needs NEXT_PUBLIC_FLAG_AI_SORT=1 on the host.
insert into feature_flags (key, enabled, data_status, description) values
  ('ai_priority_sort', false, 'planned', 'Office queue: the button that asks the AI to suggest how urgent each open case is')
on conflict (key) do nothing;
