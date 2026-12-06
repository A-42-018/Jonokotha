-- WP 15 (c), (d), (f): three office read and write paths that were missing.
--   * office_approval_queue / office_approval_state   the approval queue (announcements, public replies, project changes) and the MP approval switch
--   * project_evidence + project_evidence_add          written evidence that a project (or a step of it) is done: a note and an optional link
--   * office_audit_log                                 the audit trail of ONE office, for its manager and MP. Reading it is itself recorded.
-- Nothing here lets anyone approve their own request, and nothing is public: the evidence stays in the office until a person publishes it elsewhere.
-- Safe to run twice. NOT applied to any database yet.

-- Approvals -------------------------------------------------------------------------------------------------------------------
-- What the approver needs to decide: the text of the thing waiting. Anyone with 'view' in the area may read the queue (their own requests
-- show a status); only the MP and administrators may decide (decide_approval, 0030, stays the only writer).
create or replace function office_approval_queue(p_constituency text, p_status text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; mp boolean; res jsonb;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if auth.uid() is null or not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if p_status is not null and p_status not in ('pending', 'approved', 'rejected') then raise exception 'status' using errcode = 'JK002', detail = 'status'; end if;
  mp := office_can(c.id, 'approve', null) or is_admin();
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'target_type', r.target_type, 'target_ref', r.target_ref, 'status', r.status, 'requested_at', r.requested_at, 'decided_at', r.decided_at,
      'decision_note', r.decision_note, 'mine', r.requested_by = auth.uid(),
      'title', case r.target_type when 'announcement' then a.title when 'project_change' then pr.title end,
      'body', case r.target_type when 'announcement' then a.body when 'public_reply' then r.payload ->> 'note' end,
      'change', case r.target_type when 'project_change' then r.payload end) order by r.requested_at desc), '[]'::jsonb)
    into res
    from (select * from approval_requests where constituency_id = c.id and (p_status is null or status = p_status) order by requested_at desc limit 50) r
    left join announcements a on r.target_type = 'announcement' and a.ref = r.target_ref
    left join projects pr on r.target_type = 'project_change' and pr.ref = r.target_ref
   where mp or r.requested_by = auth.uid() or office_can(c.id, 'publish', null);
  return jsonb_build_object('requests', res, 'is_sample', c.is_demo);
end $$;
revoke all on function office_approval_queue(text, text) from public, anon;
grant execute on function office_approval_queue(text, text) to authenticated;

create or replace function office_approval_state(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; has_mp boolean; mp boolean;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if auth.uid() is null or not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  mp := office_can(c.id, 'approve', null) or is_admin();
  select exists (select 1 from office_members m join profiles p on p.id = m.user_id
                  where m.constituency_id = c.id and m.office_role = 'mp' and m.status = 'active' and p.account_status = 'active') into has_mp;
  return jsonb_build_object('required', c.mp_approval_required, 'mp_active', has_mp,
    -- When the switch is on but no MP is active, nothing waits: the office publishes directly (approval_needed(), 0030). The screen says so.
    'in_effect', c.mp_approval_required and has_mp, 'can_decide', mp, 'can_switch', mp,
    'pending', (select count(*)::int from approval_requests r where r.constituency_id = c.id and r.status = 'pending'));
end $$;
revoke all on function office_approval_state(text) from public, anon;
grant execute on function office_approval_state(text) to authenticated;

-- Project evidence --------------------------------------------------------------------------------------------------------------
create table if not exists project_evidence (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  note text not null check (char_length(note) between 5 and 500),
  url text check (url is null or (url ~* '^https?://[^ ]+$' and char_length(url) <= 500)),
  added_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists project_evidence_project_idx on project_evidence (project_id, created_at desc);
alter table project_evidence enable row level security;
drop policy if exists project_evidence_office on project_evidence;
create policy project_evidence_office on project_evidence for select
  using (exists (select 1 from projects p where p.id = project_id and (office_can(p.constituency_id, 'view', null) or is_admin())));
revoke all on project_evidence from anon, authenticated;
grant select on project_evidence to authenticated;

create or replace function project_evidence_add(p_ref text, p_note text, p_url text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v projects%rowtype; n text := nullif(btrim(coalesce(p_note, '')), ''); u text := nullif(btrim(coalesce(p_url, '')), ''); e project_evidence%rowtype;
begin
  v := project_for_edit(p_ref);            -- 404 for outsiders, 42501 without the 'publish' permission
  if n is null or char_length(n) < 5 or char_length(n) > 500 then raise exception 'note' using errcode = 'JK002', detail = 'note'; end if;
  if u is not null and (u !~* '^https?://[^ ]+$' or char_length(u) > 500) then raise exception 'url' using errcode = 'JK002', detail = 'url'; end if;
  insert into project_evidence (project_id, note, url, added_by) values (v.id, n, u, auth.uid()) returning * into e;
  perform audit_write('project.evidence_add', 'project', v.ref, null, jsonb_build_object('evidence', e.id, 'has_link', u is not null));
  return jsonb_build_object('id', e.id, 'ref', v.ref);
end $$;
revoke all on function project_evidence_add(text, text, text) from public, anon;
grant execute on function project_evidence_add(text, text, text) to authenticated;

-- Office audit trail --------------------------------------------------------------------------------------------------------------
-- Rows in the trail of this office: what the office's own members did, and what was done to this area's cases. Before and after values are
-- not returned, and neither is any actor id or e-mail: the person is shown as an office role. Manager, MP and administrator only.
create or replace function office_audit_log(p_constituency text, p_before timestamptz default null, p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c constituencies%rowtype; acc jsonb; n integer; lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if auth.uid() is null or not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if not (is_admin() or office_can(c.id, 'view_analytics', null)) then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc, x.id desc), '[]'::jsonb), count(*)::int into acc, n from (
    select a.id, a.created_at, a.action, a.actor_kind, a.actor_role, om.office_role as actor_office_role, a.resource_type,
           case when a.resource_type = 'issue' then coalesce(i.ref, a.resource_id) else a.resource_id end as resource_id
      from audit_logs a
      left join office_members om on om.user_id = a.actor_id and om.constituency_id = c.id
      left join issues i on a.resource_type = 'issue' and i.constituency_id = c.id and (i.id::text = a.resource_id or i.ref = a.resource_id)
     where (om.id is not null or i.id is not null) and (p_before is null or a.created_at < p_before)
     order by a.created_at desc, a.id desc
     limit lim + 1) x;
  -- Reading the trail is recorded, like an administrator reading private records.
  perform audit_write('office.audit_read', 'audit_logs', null, null, jsonb_build_object('constituency', c.key, 'paged', p_before is not null));
  return jsonb_build_object('items', case when n > lim then (select jsonb_agg(e) from (select e from jsonb_array_elements(acc) with ordinality t(e, o) order by o limit lim) z) else acc end,
    'has_more', n > lim, 'is_sample', c.is_demo);
end $$;
revoke all on function office_audit_log(text, timestamptz, integer) from public, anon;
grant execute on function office_audit_log(text, timestamptz, integer) to authenticated;
