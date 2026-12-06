-- WP 15 (e): the staff list of an office, role change, suspend and reactivate. Every change is audited with a reason.
--   * office_staff_list         members of one office (no e-mail address, no phone): name, role, status, and whether the caller may edit that row
--   * office_set_role           change the office role of one member
--   * office_set_member_status  suspend or reactivate one member
-- Rules (docs/permission-matrix.md, "Changing staff roles"):
--   * Nobody changes their own role or status, not even an administrator. Someone else must do it.
--   * An office manager can move a member between case officer and agency liaison, and suspend or reactivate those two roles. A liaison needs an
--     agency, which only an administrator or an invitation can give: moving a member to liaison who has no agency is refused.
--   * Only an administrator changes a manager or an MP, or makes someone a manager or an MP (an MP needs a verified representative of the area).
--   * The last active manager of an office cannot be demoted or suspended, so an office is never left without one.
--   * A reason of at least 5 characters is required and goes into the audit row. The platform role of an account is never touched here.
-- office_members already writes its own audit row on every change (0010); the explicit row below adds the reason and who changed whom.
-- Safe to run twice. NOT applied to any database yet.

create or replace function office_staff_list(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype; adm boolean := is_admin(); mgr boolean; res jsonb;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if auth.uid() is null or not found or not (adm or office_can(c.id, 'view_analytics', null) or office_can(c.id, 'assign', null)) then
    raise exception 'area not found' using errcode = 'JK404';
  end if;
  mgr := adm or office_can(c.id, 'assign', null);
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id, 'name', nullif(btrim(coalesce(p.display_name, '')), ''), 'office_role', m.office_role, 'status', m.status,
      'is_me', m.user_id = auth.uid(), 'since', m.created_at, 'has_agency', m.agency_id is not null,
      'can_edit', mgr and m.user_id <> auth.uid() and (adm or m.office_role in ('case_officer', 'agency_liaison')))
    order by case m.office_role when 'mp' then 0 when 'office_manager' then 1 when 'case_officer' then 2 else 3 end, m.created_at), '[]'::jsonb)
    into res
    from office_members m join profiles p on p.id = m.user_id
   where m.constituency_id = c.id and m.status in ('active', 'suspended');
  return jsonb_build_object('members', res, 'viewer', jsonb_build_object('is_admin', adm, 'can_manage', mgr), 'is_sample', c.is_demo);
end $$;
revoke all on function office_staff_list(text) from public, anon;
grant execute on function office_staff_list(text) to authenticated;

-- Shared checks for the two changes. Returns the member row; raises when the caller may not touch it.
create or replace function office_member_for_change(p_member uuid) returns office_members
language plpgsql security definer set search_path = public as $$
declare m office_members%rowtype; adm boolean := is_admin();
begin
  select * into m from office_members where id = p_member and status in ('active', 'suspended') for update;
  if auth.uid() is null or not found or not (adm or office_can(m.constituency_id, 'assign', null)) then raise exception 'member not found' using errcode = 'JK404'; end if;
  if m.user_id = auth.uid() then raise exception 'you cannot change your own role or status' using errcode = '42501'; end if;
  if not adm and m.office_role not in ('case_officer', 'agency_liaison') then raise exception 'only an administrator changes a manager or an MP' using errcode = '42501'; end if;
  return m;
end $$;
revoke all on function office_member_for_change(uuid) from public, anon, authenticated;

create or replace function office_other_active_managers(p_constituency uuid, p_except uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from office_members m join profiles p on p.id = m.user_id
   where m.constituency_id = p_constituency and m.office_role = 'office_manager' and m.status = 'active' and m.id <> p_except and p.account_status = 'active' $$;
revoke all on function office_other_active_managers(uuid, uuid) from public, anon, authenticated;

create or replace function office_set_role(p_member uuid, p_role text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m office_members%rowtype; adm boolean := is_admin(); why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  m := office_member_for_change(p_member);
  if p_role not in ('case_officer', 'office_manager', 'mp', 'agency_liaison') then raise exception 'role' using errcode = 'JK002', detail = 'role'; end if;
  if why is null or char_length(why) < 5 or char_length(why) > 300 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  if p_role = m.office_role then raise exception 'already has this role' using errcode = 'JK003', detail = 'same_role'; end if;
  if not adm and p_role not in ('case_officer', 'agency_liaison') then raise exception 'only an administrator makes a manager or an MP' using errcode = '42501'; end if;
  if p_role = 'agency_liaison' and m.agency_id is null then raise exception 'an agency liaison needs an agency' using errcode = 'JK003', detail = 'agency_needed'; end if;
  if p_role = 'mp' and not exists (select 1 from representatives r join representative_constituencies rc on rc.representative_id = r.id
      where r.id = m.representative_id and r.verification_status = 'verified' and rc.constituency_id = m.constituency_id) then
    raise exception 'an MP needs a verified representative of this area' using errcode = 'JK003', detail = 'representative_needed';
  end if;
  if m.office_role = 'office_manager' and m.status = 'active' and office_other_active_managers(m.constituency_id, m.id) = 0 then
    raise exception 'the office would have no manager' using errcode = 'JK003', detail = 'last_manager';
  end if;
  update office_members set office_role = p_role where id = m.id;
  perform audit_write('staff.role_change', 'office_member', m.id::text, jsonb_build_object('office_role', m.office_role), jsonb_build_object('office_role', p_role),
    jsonb_build_object('reason', why, 'constituency', m.constituency_id));
  return jsonb_build_object('id', m.id, 'office_role', p_role);
end $$;
revoke all on function office_set_role(uuid, text, text) from public, anon;
grant execute on function office_set_role(uuid, text, text) to authenticated;

create or replace function office_set_member_status(p_member uuid, p_status text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m office_members%rowtype; why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  m := office_member_for_change(p_member);
  if p_status not in ('active', 'suspended') then raise exception 'status' using errcode = 'JK002', detail = 'status'; end if;
  if why is null or char_length(why) < 5 or char_length(why) > 300 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  if p_status = m.status then raise exception 'already in this status' using errcode = 'JK003', detail = 'same_status'; end if;
  if p_status = 'suspended' and m.office_role = 'office_manager' and m.status = 'active' and office_other_active_managers(m.constituency_id, m.id) = 0 then
    raise exception 'the office would have no manager' using errcode = 'JK003', detail = 'last_manager';
  end if;
  update office_members set status = p_status where id = m.id;
  perform audit_write('staff.status_change', 'office_member', m.id::text, jsonb_build_object('status', m.status), jsonb_build_object('status', p_status),
    jsonb_build_object('reason', why, 'constituency', m.constituency_id));
  return jsonb_build_object('id', m.id, 'status', p_status);
end $$;
revoke all on function office_set_member_status(uuid, text, text) from public, anon;
grant execute on function office_set_member_status(uuid, text, text) to authenticated;
