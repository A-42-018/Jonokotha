-- What was decided at a public meeting (webbook c-meetings). One outcome per event, written by the office, published on the event's own page.
-- Only a published event that has already started can have one. Where the MP's approval is on, a person without approval rights saves a draft
-- and cannot publish it; changing a published outcome in such an area waits for someone who can approve.

create table if not exists area_event_outcomes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references area_events on delete cascade,
  decided text not null check (char_length(decided) between 10 and 1500),
  follow_up text check (follow_up is null or char_length(follow_up) <= 500),
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);
alter table area_event_outcomes enable row level security;
drop policy if exists area_event_outcomes_select on area_event_outcomes;
create policy area_event_outcomes_select on area_event_outcomes for select using (
  exists (select 1 from area_events e where e.id = event_id and (office_can(e.constituency_id, 'view', null) or is_admin())));
revoke all on area_event_outcomes from anon, authenticated;
grant select on area_event_outcomes to authenticated;

create or replace view public_event_outcomes with (security_invoker = false) as
  select e.ref as event_ref, o.decided, o.follow_up, o.published_at, o.updated_at, e.is_demo
  from area_event_outcomes o join area_events e on e.id = o.event_id
  where o.status = 'published' and e.status = 'published';
revoke all on public_event_outcomes from anon, authenticated;
grant select on public_event_outcomes to anon, authenticated;

create or replace function save_event_outcome(p_ref text, p_decided text, p_follow_up text default null, p_publish boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e area_events%rowtype; o area_event_outcomes%rowtype; d text := btrim(coalesce(p_decided, '')); f text := nullif(btrim(coalesce(p_follow_up, '')), ''); wait boolean; st text;
begin
  select * into e from area_events where ref = p_ref;
  if not found or not office_can(e.constituency_id, 'view', null) then raise exception 'event not found' using errcode = 'JK404'; end if;
  if not office_can(e.constituency_id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if e.status <> 'published' then raise exception 'only a published event can have an outcome' using errcode = 'JK001', detail = 'event_not_published'; end if;
  if e.starts_at > now() then raise exception 'the meeting has not started yet' using errcode = 'JK001', detail = 'not_started'; end if;
  if char_length(d) not between 10 and 1500 then raise exception 'decided' using errcode = 'JK002', detail = 'decided'; end if;
  if f is not null and char_length(f) > 500 then raise exception 'follow_up' using errcode = 'JK002', detail = 'follow_up'; end if;
  select * into o from area_event_outcomes where event_id = e.id;
  wait := approval_needed(e.constituency_id);
  if wait and found and o.status = 'published' then raise exception 'this outcome is published; the MP or an approver changes it' using errcode = 'JK003', detail = 'approval_pending'; end if;
  st := case when coalesce(p_publish, false) and not wait then 'published' else 'draft' end;
  insert into area_event_outcomes (event_id, decided, follow_up, status, published_at, created_by)
    values (e.id, d, f, st, case when st = 'published' then now() end, auth.uid())
    on conflict (event_id) do update set decided = excluded.decided, follow_up = excluded.follow_up, status = excluded.status,
      published_at = case when excluded.status = 'published' then coalesce(area_event_outcomes.published_at, now()) else area_event_outcomes.published_at end, updated_at = now();
  perform audit_write('event.outcome.' || case when st = 'published' then 'publish' else 'draft' end, 'area_event', e.ref, null, jsonb_build_object('status', st), jsonb_build_object('approval_blocked', wait and coalesce(p_publish, false)));
  return jsonb_build_object('ref', e.ref, 'status', st, 'approval_required', wait and coalesce(p_publish, false));
end $$;

-- Takes a published outcome back to a draft (a mistake, or a correction to write first). The public page stops showing it at once.
create or replace function withdraw_event_outcome(p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e area_events%rowtype; n integer;
begin
  select * into e from area_events where ref = p_ref;
  if not found or not office_can(e.constituency_id, 'view', null) then raise exception 'event not found' using errcode = 'JK404'; end if;
  if not office_can(e.constituency_id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  update area_event_outcomes set status = 'draft', updated_at = now() where event_id = e.id and status = 'published';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'no published outcome' using errcode = 'JK404'; end if;
  perform audit_write('event.outcome.withdraw', 'area_event', e.ref, jsonb_build_object('status', 'published'), jsonb_build_object('status', 'draft'));
  return jsonb_build_object('ref', e.ref, 'status', 'draft');
end $$;

revoke all on function save_event_outcome(text, text, text, boolean), withdraw_event_outcome(text) from public, anon;
grant execute on function save_event_outcome(text, text, text, boolean), withdraw_event_outcome(text) to authenticated;
