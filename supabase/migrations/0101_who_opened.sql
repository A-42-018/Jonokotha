-- WP 10 (part 3 of 3): "who opened my report", shown to the citizen at ROLE level only.
-- When a signed-in office member or administrator opens a case's detail, one row is kept: which case, which role (case officer, office
-- manager, MP, agency liaison, administrator), when. The person who filed the report can read only a summary per role (how many times,
-- first and last DAY). They never get a name, an id or a time of day. The actor id is stored (it lets the same person's repeat visits
-- within ten minutes count once) but it is readable only by administrators and never leaves the database for a citizen.
-- Counting starts on the day this migration ran (chain_meta key opens_started_at): earlier views were not recorded, and the page says so.
-- With a small office a role can be one person; that is what "role level" means here, and the notice says it plainly.
-- Rollback: supabase/rollback/0099_0101_tamper_evident_down.sql. Needs 0006, 0007 and 0099. Safe to run twice.

create table if not exists issue_opens (
  id bigint generated always as identity primary key,
  issue_id uuid not null references issues on delete cascade,
  actor_id uuid not null references profiles on delete cascade,
  role_label text not null check (role_label in ('case_officer','office_manager','mp','agency_liaison','admin','staff')),
  opened_at timestamptz not null default clock_timestamp()
);
alter table issue_opens enable row level security;
drop policy if exists issue_opens_admin on issue_opens;
create policy issue_opens_admin on issue_opens for select using (is_admin());
revoke all on issue_opens from anon, authenticated;
grant select on issue_opens to authenticated;     -- admins only, through the policy; there is no write grant
create index if not exists issue_opens_issue_idx on issue_opens (issue_id, opened_at desc);
create index if not exists issue_opens_actor_idx on issue_opens (issue_id, actor_id, opened_at desc);

insert into chain_meta (key, value) values ('opens_started_at', to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
  on conflict (key) do nothing;

-- Called by the office detail route. Best effort and cheap (one indexed look-up, one insert). Does nothing for the reporter, for
-- anyone who cannot view the case, or for a repeat visit by the same person within ten minutes. Returns nothing.
create or replace function record_case_open(p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); i issues%rowtype; v_role text;
begin
  if uid is null then return; end if;
  select * into i from issues where ref = p_ref;
  if not found or i.reporter_id = uid or not can_view_issue(i.id) then return; end if;
  if exists (select 1 from issue_opens o where o.issue_id = i.id and o.actor_id = uid and o.opened_at > clock_timestamp() - interval '10 minutes') then return; end if;
  v_role := case when is_admin() then 'admin'
                 else coalesce((select m.office_role from office_members m where m.user_id = uid and m.constituency_id = i.constituency_id and m.status = 'active' limit 1), 'staff') end;
  insert into issue_opens (issue_id, actor_id, role_label) values (i.id, uid, v_role);
end $$;
revoke all on function record_case_open(text) from public, anon;
grant execute on function record_case_open(text) to authenticated;

-- The citizen's own view. Null when the caller did not file this report (the same answer as "no such report").
-- Result: { "since": "YYYY-MM-DD", "roles": [ { "role": ..., "opens": n, "first_on": date, "last_on": date } ] }. No names, no ids, no time of day.
create or replace function issue_openers(p_ref text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_id uuid; v_since text;
begin
  if uid is null then return null; end if;
  select id into v_id from issues where ref = p_ref and reporter_id = uid;
  if v_id is null then return null; end if;
  select left(value, 10) into v_since from chain_meta where key = 'opens_started_at';
  return jsonb_build_object('since', v_since, 'roles', coalesce((
    select jsonb_agg(jsonb_build_object('role', r.role_label, 'opens', r.n, 'first_on', r.first_on, 'last_on', r.last_on) order by r.last_on desc, r.role_label)
      from (select o.role_label, count(*)::int as n, min(o.opened_at at time zone 'UTC')::date as first_on, max(o.opened_at at time zone 'UTC')::date as last_on
              from issue_opens o where o.issue_id = v_id group by o.role_label) r), '[]'::jsonb));
end $$;
revoke all on function issue_openers(text) from public, anon;
grant execute on function issue_openers(text) to authenticated;
