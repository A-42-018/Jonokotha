-- NT-G2 (notices track): verified publisher accounts. People who post for a government body (an editor drafts, an approver publishes, a viewer reads) are
-- invited by an administrator, checked outside the app, and need a two-step sign-in (MFA) before they publish. There is no self sign-up.
-- Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0006 (app_settings, has_mfa, mfa_ok, is_admin), 0010 (audit_write) and 0302 (gov_bodies). Every statement can be re-run safely.
--
-- Rules that the database itself enforces (not only the screens):
--   * Invitation only. An administrator invites; the invited person accepts with a single-use token and the confirmed email address that was invited.
--     The address must be on one of the body's official_domains, or the administrator records a reason for an exception.
--   * Accepting makes the person a PENDING member. Nothing is allowed until a DIFFERENT administrator has recorded the out-of-band check (method and note):
--     JK003 self_verification, and a check constraint backs it up. For a ministry or a division of one, a second signature (countersign) is needed too.
--   * Members must be staff accounts (platform role staff). An active membership of a citizen account is refused by a trigger.
--   * Publishing, withdrawing and correcting need an aal2 (two-step) session while the setting gov_publish_requires_mfa is true (the default), whatever
--     enforce_mfa says. gov_can() carries that rule; mfa_required() also counts an active publisher so enforce_mfa covers them.
--   * Who may do what is data (gov_permissions) and is mirrored in src/lib/auth.ts (GOV_PERMISSIONS); tests/db/roles.test.ts fails if they differ.
--   * A suspended member can be reinstated only by a different administrator than the one who suspended them (JK003 self_reinstate).
--   * Writes happen only through the functions below (audited); no table grants any write to anon or authenticated.

-- Permission matrix ---------------------------------------------------------------------------------------------------------------------------------------
create table if not exists gov_permissions (
  gov_role text not null check (gov_role in ('editor','approver','viewer')),
  action text not null check (action in ('view','draft','submit','return','publish','withdraw','correct','view_stats')),
  needs_mfa boolean not null default false,
  primary key (gov_role, action)
);
alter table gov_permissions enable row level security;
drop policy if exists gov_permissions_select on gov_permissions;
create policy gov_permissions_select on gov_permissions for select using (true);
revoke all on gov_permissions from anon, authenticated;
grant select on gov_permissions to anon, authenticated;

insert into gov_permissions (gov_role, action, needs_mfa) values
  ('viewer','view',false), ('viewer','view_stats',false),
  ('editor','view',false), ('editor','draft',false), ('editor','submit',false), ('editor','view_stats',false),
  ('approver','view',false), ('approver','draft',false), ('approver','submit',false), ('approver','return',false), ('approver','view_stats',false),
  ('approver','publish',true), ('approver','withdraw',true), ('approver','correct',true)
on conflict (gov_role, action) do nothing;

-- Members --------------------------------------------------------------------------------------------------------------------------------------------------
create table if not exists gov_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  gov_body_id uuid not null references gov_bodies on delete restrict,
  gov_role text not null check (gov_role in ('editor','approver','viewer')),
  status text not null default 'pending' check (status in ('pending','active','suspended','removed')),
  invitation_id uuid,
  invited_by uuid references profiles on delete set null,
  needs_countersign boolean not null default false,       -- set when the member joins a ministry or a division of one
  verification_method text check (verification_method is null or verification_method in ('official_letter','callback','in_person','other_documented')),
  verification_note text check (verification_note is null or char_length(verification_note) between 10 and 500),
  verified_by uuid references profiles on delete set null,
  verified_at timestamptz,
  countersigned_by uuid references profiles on delete set null,
  countersigned_at timestamptz,
  countersign_note text check (countersign_note is null or char_length(countersign_note) between 10 and 500),
  status_reason text check (status_reason is null or char_length(status_reason) <= 500),
  status_by uuid references profiles on delete set null,
  status_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, gov_body_id),
  -- an active member was checked, by someone else
  check (status <> 'active' or (verified_by is not null and verified_at is not null and verification_method is not null and verification_note is not null)),
  check (status <> 'active' or not needs_countersign or (countersigned_by is not null and countersigned_at is not null and countersign_note is not null)),
  check (verified_by is null or verified_by <> user_id),
  check (countersigned_by is null or countersigned_by <> user_id),
  check (verified_by is null or invited_by is null or verified_by <> invited_by),
  check (countersigned_by is null or verified_by is null or countersigned_by <> verified_by)
);
create index if not exists gov_members_user_idx on gov_members (user_id) where status = 'active';
create index if not exists gov_members_body_idx on gov_members (gov_body_id);

-- Invitations ------------------------------------------------------------------------------------------------------------------------------------------------
create table if not exists gov_invitations (
  id uuid primary key default gen_random_uuid(),
  gov_body_id uuid not null references gov_bodies on delete restrict,
  email text not null check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and char_length(email) <= 200),
  gov_role text not null check (gov_role in ('editor','approver','viewer')),
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  email_exception_reason text check (email_exception_reason is null or char_length(email_exception_reason) between 10 and 300),
  invited_by uuid references profiles on delete set null,
  accepted_by uuid references profiles on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now()
);
create unique index if not exists gov_invitations_pending_uq on gov_invitations (lower(email), gov_body_id) where status = 'pending';
create index if not exists gov_invitations_body_idx on gov_invitations (gov_body_id);

alter table gov_members enable row level security;
alter table gov_invitations enable row level security;
-- A member reads only their own row. Administrators read all. The verification notes never reach colleagues (gov_team gives them the short form).
drop policy if exists gov_members_select on gov_members;
create policy gov_members_select on gov_members for select using (is_admin() or user_id = auth.uid());
drop policy if exists gov_invitations_select on gov_invitations;
create policy gov_invitations_select on gov_invitations for select using (is_admin());
revoke all on gov_members, gov_invitations from anon, authenticated;
grant select on gov_members, gov_invitations to authenticated;

-- Which bodies the caller is an active publisher for (the account must be an active staff account and the body verified). No inheritance down the tree:
-- a ministry account does not speak for its departments.
create or replace function gov_scope() returns setof uuid
language sql stable security definer set search_path = public as $$
  select m.gov_body_id from gov_members m
    join profiles p on p.id = m.user_id
    join gov_bodies b on b.id = m.gov_body_id
   where m.user_id = auth.uid() and m.status = 'active' and p.account_status = 'active' and p.role = 'staff' and b.status = 'verified' $$;

-- The two-step rule for publishing: true when the setting is off or the session is aal2. Independent of enforce_mfa.
create or replace function gov_mfa_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select not app_setting_bool('gov_publish_requires_mfa', true) or has_mfa() $$;

-- May the caller do `p_action` for body `p_body`? Administrators may only look (view, view_stats): they do not post as a body.
create or replace function gov_can(p_body uuid, p_action text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_body is not null and (
    (p_action in ('view','view_stats') and is_admin())
    or exists (
      select 1 from gov_members m
        join profiles pr on pr.id = m.user_id
        join gov_bodies b on b.id = m.gov_body_id
        join gov_permissions gp on gp.gov_role = m.gov_role and gp.action = p_action
       where m.user_id = auth.uid() and m.gov_body_id = p_body and m.status = 'active'
         and pr.account_status = 'active' and pr.role = 'staff' and b.status = 'verified'
         and (not gp.needs_mfa or gov_mfa_ok()))) $$;

-- Same question, with the reason for a refusal: 'ok', 'no_permission' or 'mfa_required' (the member has the permission but the session is not aal2).
create or replace function gov_can_explain(p_body uuid, p_action text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when gov_can(p_body, p_action) then 'ok'
    when exists (
      select 1 from gov_members m
        join profiles pr on pr.id = m.user_id
        join gov_bodies b on b.id = m.gov_body_id
        join gov_permissions gp on gp.gov_role = m.gov_role and gp.action = p_action and gp.needs_mfa
       where m.user_id = auth.uid() and m.gov_body_id = p_body and m.status = 'active'
         and pr.account_status = 'active' and pr.role = 'staff' and b.status = 'verified') and not gov_mfa_ok() then 'mfa_required'
    else 'no_permission' end $$;
revoke all on function gov_scope(), gov_mfa_ok(), gov_can(uuid, text), gov_can_explain(uuid, text) from public, anon;
grant execute on function gov_scope(), gov_mfa_ok(), gov_can(uuid, text), gov_can_explain(uuid, text) to authenticated;

-- Members of a verified body read their own body (the screens need its name, source and the self-publish switch).
drop policy if exists gov_bodies_select on gov_bodies;
create policy gov_bodies_select on gov_bodies for select using (is_admin() or is_moderator() or id in (select gov_scope()));

-- mfa_required(): an active publisher counts, so enforce_mfa covers them too (SEC-2). Publishing needs MFA regardless, through gov_can().
create or replace function mfa_required() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(app_role() in ('moderator','admin'), false)
      or exists (select 1 from office_members m where m.user_id = auth.uid() and m.status = 'active' and m.office_role = 'mp')
      or exists (select 1 from gov_members g where g.user_id = auth.uid() and g.status = 'active') $$;

insert into app_settings (key, value, description) values
  ('gov_publish_requires_mfa', 'true', 'Publishers must use an aal2 (two-step) session to publish, withdraw or correct a notice')
on conflict (key) do nothing;

-- Guards ---------------------------------------------------------------------------------------------------------------------------------------------------
-- Only staff accounts can hold an active membership (like office_members_guard).
create or replace function gov_members_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'active' and not exists (select 1 from profiles where id = new.user_id and role = 'staff') then
    raise exception 'active publisher members must have platform role staff' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end $$;
drop trigger if exists gov_members_guard_trg on gov_members;
create trigger gov_members_guard_trg before insert or update on gov_members for each row execute function gov_members_guard();

-- Helpers ---------------------------------------------------------------------------------------------------------------------------------------------------
-- Does the address belong to one of the domains? The domain itself or a subdomain of it.
create or replace function gov_email_on_domains(p_email text, p_domains text[]) returns boolean
language sql immutable as $$
  select exists (select 1 from unnest(coalesce(p_domains, '{}')) d
                  where split_part(lower(btrim(p_email)), '@', 2) = lower(d) or split_part(lower(btrim(p_email)), '@', 2) like '%.' || lower(d)) $$;

-- Invite (administrators only). The token is returned once; only its hash is stored. Seven checks live here, not in the screen.
create or replace function gov_invite(p_body text, p_email text, p_role text, p_exception_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b gov_bodies%rowtype; tok text := encode(extensions.gen_random_bytes(24), 'hex'); v gov_invitations%rowtype;
        v_reason text := nullif(btrim(coalesce(p_exception_reason, '')), ''); v_mail text := btrim(coalesce(p_email, ''));
begin
  if not is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into b from gov_bodies where slug = p_body;
  if not found then raise exception 'body not found' using errcode = 'JK404'; end if;
  if b.status <> 'verified' then raise exception 'the body is not verified yet' using errcode = 'JK003', detail = 'body_not_verified'; end if;
  if p_role not in ('editor','approver','viewer') then raise exception 'role' using errcode = 'JK002', detail = 'role'; end if;
  if v_mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(v_mail) > 200 then raise exception 'email' using errcode = 'JK002', detail = 'email'; end if;
  if not gov_email_on_domains(v_mail, b.official_domains) then
    if v_reason is null or char_length(v_reason) < 10 then
      raise exception 'the address is not on an official domain of this body; record the reason for the exception' using errcode = 'JK002', detail = 'email_exception_reason';
    end if;
  else
    v_reason := null;
  end if;
  if exists (select 1 from gov_invitations where lower(email) = lower(v_mail) and gov_body_id = b.id and status = 'pending' and expires_at > now()) then
    raise exception 'an invitation is already pending' using errcode = 'JK003', detail = 'already_invited';
  end if;
  -- an expired pending invitation must not block a new one through the unique index
  update gov_invitations set status = 'revoked' where lower(email) = lower(v_mail) and gov_body_id = b.id and status = 'pending' and expires_at <= now();
  insert into gov_invitations (gov_body_id, email, gov_role, token_hash, email_exception_reason, invited_by)
  values (b.id, v_mail, p_role, encode(extensions.digest(tok, 'sha256'), 'hex'), v_reason, auth.uid()) returning * into v;
  perform audit_write('gov_invitation.create', 'gov_invitation', v.id::text, null, jsonb_build_object('role', p_role, 'body', b.slug),
                      jsonb_build_object('email_domain', split_part(lower(v_mail), '@', 2), 'exception', v_reason is not null));
  return jsonb_build_object('id', v.id, 'token', tok, 'expires_at', v.expires_at);
exception when check_violation then raise exception 'invalid invitation' using errcode = 'JK002', detail = 'invitation';
end $$;

create or replace function gov_invitation_revoke(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare v gov_invitations%rowtype;
begin
  if not is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v from gov_invitations where id = p_id for update;
  if not found then raise exception 'invitation not found' using errcode = 'JK404'; end if;
  if v.status <> 'pending' then raise exception 'only a pending invitation can be revoked' using errcode = 'JK001'; end if;
  update gov_invitations set status = 'revoked' where id = v.id;
  perform audit_write('gov_invitation.revoke', 'gov_invitation', v.id::text, jsonb_build_object('status', 'pending'), jsonb_build_object('status', 'revoked'));
  return jsonb_build_object('id', v.id, 'status', 'revoked');
end $$;

-- Accept (the invited person, signed in with the invited and confirmed address). The result is a PENDING membership: nothing is allowed yet.
create or replace function gov_accept_invitation(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v gov_invitations%rowtype; b gov_bodies%rowtype; uid uuid := auth.uid(); mail text; r text; m gov_members%rowtype; v_counter boolean;
begin
  if uid is null or app_role() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into v from gov_invitations where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') for update;
  if not found or v.status <> 'pending' or v.expires_at <= now() then raise exception 'invitation not valid' using errcode = 'JK404'; end if;
  select email into mail from auth.users where id = uid and email_confirmed_at is not null;
  if mail is null or lower(mail) <> lower(v.email) then raise exception 'this invitation was sent to a different email address' using errcode = '42501'; end if;
  select role into r from profiles where id = uid;
  if r not in ('citizen','staff') then raise exception 'this account cannot join a body' using errcode = '42501'; end if;
  select * into b from gov_bodies where id = v.gov_body_id;
  if b.status <> 'verified' then raise exception 'the body is not verified' using errcode = 'JK003', detail = 'body_not_verified'; end if;
  select * into m from gov_members where user_id = uid and gov_body_id = v.gov_body_id for update;
  if found and m.status <> 'removed' then raise exception 'already a member of this body' using errcode = 'JK003', detail = 'already_member'; end if;
  v_counter := b.kind in ('ministry','division');
  if found then
    update gov_members set gov_role = v.gov_role, status = 'pending', invitation_id = v.id, invited_by = v.invited_by, needs_countersign = v_counter,
           verification_method = null, verification_note = null, verified_by = null, verified_at = null,
           countersigned_by = null, countersigned_at = null, countersign_note = null, status_reason = null, status_by = null, status_at = null
     where id = m.id returning * into m;
  else
    insert into gov_members (user_id, gov_body_id, gov_role, status, invitation_id, invited_by, needs_countersign)
    values (uid, v.gov_body_id, v.gov_role, 'pending', v.id, v.invited_by, v_counter) returning * into m;
  end if;
  update gov_invitations set status = 'accepted', accepted_by = uid, accepted_at = now() where id = v.id;
  perform audit_write('gov_invitation.accept', 'gov_invitation', v.id::text, null, jsonb_build_object('role', v.gov_role, 'body', b.slug), jsonb_build_object('member', m.id));
  return jsonb_build_object('member_id', m.id, 'status', 'pending', 'body', b.slug, 'gov_role', v.gov_role, 'needs_staff_role', r <> 'staff', 'needs_countersign', v_counter);
end $$;

-- Verify (administrators only; a DIFFERENT person than the member and than the inviter). Records HOW the person was checked outside the app.
-- Ministries and their divisions need a second signature: the second call, by an administrator other than the first signer, is the countersign.
create or replace function gov_member_verify(p_member uuid, p_method text default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m gov_members%rowtype; b gov_bodies%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_to text;
begin
  if not is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into m from gov_members where id = p_member for update;
  if not found then raise exception 'member not found' using errcode = 'JK404'; end if;
  if m.status <> 'pending' then raise exception 'only a pending member can be verified' using errcode = 'JK001'; end if;
  if m.user_id = auth.uid() then raise exception 'you cannot verify your own account' using errcode = 'JK003', detail = 'self_verification'; end if;
  select * into b from gov_bodies where id = m.gov_body_id;
  if b.status <> 'verified' then raise exception 'the body is not verified yet' using errcode = 'JK003', detail = 'body_not_verified'; end if;
  if v_note is null or char_length(v_note) < 10 then raise exception 'a note of the check is needed' using errcode = 'JK002', detail = 'note'; end if;
  if not exists (select 1 from profiles where id = m.user_id and role = 'staff' and account_status = 'active') then
    raise exception 'the account must be an active staff account first' using errcode = 'JK003', detail = 'not_staff';
  end if;
  if m.verified_by is null then
    if p_method is null or p_method not in ('official_letter','callback','in_person','other_documented') then raise exception 'method' using errcode = 'JK002', detail = 'method'; end if;
    if m.invited_by is not null and m.invited_by = auth.uid() then raise exception 'a different administrator than the one who invited must verify' using errcode = 'JK003', detail = 'self_verification'; end if;
    if m.needs_countersign then
      update gov_members set verified_by = auth.uid(), verified_at = now(), verification_method = p_method, verification_note = v_note where id = m.id; v_to := 'pending';
    else
      update gov_members set verified_by = auth.uid(), verified_at = now(), verification_method = p_method, verification_note = v_note, status = 'active', status_by = auth.uid(), status_at = now() where id = m.id; v_to := 'active';
    end if;
    perform audit_write('gov_member.verify', 'gov_member', m.id::text, jsonb_build_object('status', m.status), jsonb_build_object('status', v_to),
                        jsonb_build_object('body', b.slug, 'method', p_method, 'role', m.gov_role));
  else
    if not m.needs_countersign then raise exception 'this member is already verified' using errcode = 'JK001'; end if;
    if m.verified_by = auth.uid() then raise exception 'a different administrator must countersign' using errcode = 'JK003', detail = 'self_countersign'; end if;
    update gov_members set countersigned_by = auth.uid(), countersigned_at = now(), countersign_note = v_note, status = 'active', status_by = auth.uid(), status_at = now() where id = m.id; v_to := 'active';
    perform audit_write('gov_member.countersign', 'gov_member', m.id::text, jsonb_build_object('status', m.status), jsonb_build_object('status', v_to), jsonb_build_object('body', b.slug, 'role', m.gov_role));
  end if;
  return jsonb_build_object('id', m.id, 'status', v_to, 'needs_countersign', m.needs_countersign and v_to = 'pending');
exception when check_violation then raise exception 'invalid verification' using errcode = 'JK002', detail = 'verification';
end $$;

-- Suspend, reinstate or remove (administrators only). A reason is always recorded. Reinstating needs a different administrator than the one who suspended.
create or replace function gov_member_set_status(p_member uuid, p_status text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m gov_members%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), ''); b gov_bodies%rowtype;
begin
  if not is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into m from gov_members where id = p_member for update;
  if not found then raise exception 'member not found' using errcode = 'JK404'; end if;
  if p_status not in ('active','suspended','removed') then raise exception 'status' using errcode = 'JK002', detail = 'status'; end if;
  if v_reason is null or char_length(v_reason) < 5 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
  if m.status = 'removed' then raise exception 'a removed member must be invited again' using errcode = 'JK001'; end if;
  if m.status = p_status then return jsonb_build_object('id', m.id, 'status', m.status); end if;
  if p_status = 'active' then
    if m.status <> 'suspended' then raise exception 'only a suspended member can be reinstated; a pending member is verified instead' using errcode = 'JK001'; end if;
    if m.status_by is not null and m.status_by = auth.uid() then raise exception 'a different administrator must reinstate' using errcode = 'JK003', detail = 'self_reinstate'; end if;
  elsif p_status = 'suspended' and m.status <> 'active' then
    raise exception 'only an active member can be suspended' using errcode = 'JK001';
  end if;
  select * into b from gov_bodies where id = m.gov_body_id;
  update gov_members set status = p_status, status_reason = v_reason, status_by = auth.uid(), status_at = now() where id = m.id;
  perform audit_write('gov_member.' || case p_status when 'active' then 'reinstate' when 'suspended' then 'suspend' else 'remove' end, 'gov_member', m.id::text,
                      jsonb_build_object('status', m.status), jsonb_build_object('status', p_status), jsonb_build_object('body', b.slug, 'role', m.gov_role));
  return jsonb_build_object('id', m.id, 'status', p_status);
exception when check_violation then raise exception 'invalid status change' using errcode = 'JK002', detail = 'status';
end $$;

-- Self-publish (administrators only): a body may publish without a second approver. This weakens a check, so the person who created the body entry
-- cannot switch it on (JK003 self_approval), a reason is recorded, and every change is audited. Switching it off needs no reason.
alter table gov_bodies add column if not exists self_publish_reason text check (self_publish_reason is null or char_length(self_publish_reason) <= 500);
alter table gov_bodies add column if not exists self_publish_by uuid references profiles on delete set null;
create or replace function gov_body_set_self_publish(p_slug text, p_value boolean, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b gov_bodies%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into b from gov_bodies where slug = p_slug for update;
  if not found then raise exception 'body not found' using errcode = 'JK404'; end if;
  if p_value is null then raise exception 'value' using errcode = 'JK002', detail = 'value'; end if;
  if b.self_publish = p_value then return jsonb_build_object('slug', b.slug, 'self_publish', b.self_publish); end if;
  if p_value then
    if b.status <> 'verified' then raise exception 'the body is not verified yet' using errcode = 'JK003', detail = 'body_not_verified'; end if;
    if b.created_by is not null and b.created_by = auth.uid() then raise exception 'a different administrator than the creator of the body entry must allow this' using errcode = 'JK003', detail = 'self_approval'; end if;
    if v_reason is null or char_length(v_reason) < 10 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
    update gov_bodies set self_publish = true, self_publish_reason = v_reason, self_publish_by = auth.uid() where id = b.id;
  else
    update gov_bodies set self_publish = false, self_publish_reason = v_reason, self_publish_by = auth.uid() where id = b.id;
  end if;
  perform audit_write('gov_body.self_publish', 'gov_body', b.slug, jsonb_build_object('self_publish', b.self_publish), jsonb_build_object('self_publish', p_value), jsonb_build_object('reason', v_reason));
  return jsonb_build_object('slug', b.slug, 'self_publish', p_value);
end $$;

-- Reads for the screens ---------------------------------------------------------------------------------------------------------------------------------------
-- The caller's own memberships (also pending and suspended ones, which RLS would hide the body of), with what a screen needs to ask for the second step.
create or replace function gov_my_memberships() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'member_id', m.id, 'status', m.status, 'gov_role', m.gov_role, 'needs_countersign', m.needs_countersign,
           'body', jsonb_build_object('id', b.id, 'slug', b.slug, 'kind', b.kind, 'level', b.level, 'name_bn', b.name_bn, 'name_en', b.name_en, 'self_publish', b.self_publish),
           'actions', coalesce((select jsonb_agg(gp.action order by gp.action) from gov_permissions gp where gp.gov_role = m.gov_role), '[]'::jsonb),
           'mfa_actions', coalesce((select jsonb_agg(gp.action order by gp.action) from gov_permissions gp where gp.gov_role = m.gov_role and gp.needs_mfa), '[]'::jsonb)
         ) order by b.slug), '[]'::jsonb)
    from gov_members m join gov_bodies b on b.id = m.gov_body_id
   where m.user_id = auth.uid() and m.status <> 'removed' $$;

-- The colleagues of the caller's body: name, role and status only. No verification notes, no email.
create or replace function gov_team(p_body uuid) returns table (member_id uuid, display_name text, gov_role text, status text)
language sql stable security definer set search_path = public as $$
  select m.id, pr.display_name, m.gov_role, m.status
    from gov_members m join profiles pr on pr.id = m.user_id
   where m.gov_body_id = p_body and m.status in ('active','suspended') and gov_can(p_body, 'view')
   order by m.gov_role, pr.display_name nulls last, m.created_at $$;

-- Administrators: members and pending invitations of one body (or all), with the short form of the verification.
create or replace function gov_admin_members(p_body text default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_out jsonb;
begin
  if not is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'user_id', m.user_id, 'display_name', pr.display_name, 'email', u.email, 'platform_role', pr.role, 'gov_role', m.gov_role, 'status', m.status,
        'needs_countersign', m.needs_countersign, 'verification_method', m.verification_method, 'verified_at', m.verified_at, 'verified_by_me', m.verified_by = auth.uid(),
        'invited_by_me', m.invited_by = auth.uid(), 'is_me', m.user_id = auth.uid(), 'countersigned_at', m.countersigned_at, 'status_reason', m.status_reason,
        'status_by_me', m.status_by = auth.uid(), 'body', jsonb_build_object('slug', b.slug, 'kind', b.kind, 'name_bn', b.name_bn, 'name_en', b.name_en)) order by b.slug, m.created_at)
      from gov_members m join gov_bodies b on b.id = m.gov_body_id join profiles pr on pr.id = m.user_id left join auth.users u on u.id = m.user_id
     where p_body is null or b.slug = p_body), '[]'::jsonb),
    'invitations', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'email', i.email, 'gov_role', i.gov_role, 'status', i.status, 'expires_at', i.expires_at, 'created_at', i.created_at,
        'email_exception', i.email_exception_reason is not null, 'body', jsonb_build_object('slug', b.slug, 'name_bn', b.name_bn, 'name_en', b.name_en)) order by i.created_at desc)
      from gov_invitations i join gov_bodies b on b.id = i.gov_body_id where (p_body is null or b.slug = p_body) and i.status = 'pending'), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;

revoke all on function gov_email_on_domains(text, text[]) from public, anon, authenticated;
revoke all on function gov_invite(text, text, text, text), gov_invitation_revoke(uuid), gov_accept_invitation(text), gov_member_verify(uuid, text, text),
                      gov_member_set_status(uuid, text, text), gov_body_set_self_publish(text, boolean, text), gov_my_memberships(), gov_team(uuid), gov_admin_members(text)
  from public, anon;
grant execute on function gov_invite(text, text, text, text), gov_invitation_revoke(uuid), gov_accept_invitation(text), gov_member_verify(uuid, text, text),
                          gov_member_set_status(uuid, text, text), gov_body_set_self_publish(text, boolean, text), gov_my_memberships(), gov_team(uuid), gov_admin_members(text)
  to authenticated;
