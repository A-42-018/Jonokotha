-- WP 16 (a): two-step sign-in, finished.
--   * mfa_recovery_codes: one-time codes for a person who lost the authenticator phone. Only a SHA-256 hash is stored (the server
--     hashes; the plain code is shown once). Using a code removes the old authenticator (done by the server with the service
--     role) so the person links a new one; it never opens a session by itself.
--   * mfa_enforcement_status() / set_mfa_enforcement(): the switch behind app_settings.enforce_mfa (migration 0006). Turning it ON is
--     refused unless the caller is already in a two-step session, has unused recovery codes, and at least one active admin
--     has a verified authenticator (otherwise nobody could pass is_admin() any more). Every change is audited with a reason.
--   * profiles_keep_usable_admin: while enforcement is on, the last active admin who has a verified authenticator cannot be
--     demoted or suspended (by any path). Break-glass is the SQL editor: set enforce_mfa to false first (docs/runbooks/mfa-launch.md).
-- Requires 0006 and 0010. Safe to run twice.

create table if not exists mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  used_at timestamptz,
  unique (user_id, code_hash)
);
alter table mfa_recovery_codes enable row level security;
-- No policies and no grants: only the SECURITY DEFINER functions below touch this table.
revoke all on mfa_recovery_codes from anon, authenticated;

-- Replace the caller's codes with a new set. Needs a two-step (aal2) session, so a stolen password cannot mint codes. ----------
create or replace function store_mfa_recovery_codes(p_hashes text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not has_mfa() then raise exception 'two-step session required' using errcode = '42501', detail = 'mfa_required'; end if;
  if p_hashes is null or coalesce(array_length(p_hashes, 1), 0) not between 6 and 12 then raise exception 'code count' using errcode = 'JK002', detail = 'codes'; end if;
  foreach h in array p_hashes loop
    if h !~ '^[0-9a-f]{64}$' then raise exception 'code shape' using errcode = 'JK002', detail = 'codes'; end if;
  end loop;
  delete from mfa_recovery_codes where user_id = uid;
  insert into mfa_recovery_codes (user_id, code_hash) select uid, x from (select distinct unnest(p_hashes) as x) s;
  perform audit_write('mfa.recovery_codes.created', 'profile', uid::text, null, jsonb_build_object('count', (select count(*) from mfa_recovery_codes where user_id = uid)));
  return jsonb_build_object('count', (select count(*) from mfa_recovery_codes where user_id = uid and used_at is null));
end $$;

create or replace function mfa_recovery_remaining() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from mfa_recovery_codes where user_id = auth.uid() and used_at is null $$;

-- Burn one code. On success the rest of the set is dropped too, so a fresh set must be made after the new authenticator is linked.
create or replace function use_mfa_recovery_code(p_hash text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n integer;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  update mfa_recovery_codes set used_at = now() where user_id = uid and code_hash = p_hash and used_at is null;
  get diagnostics n = row_count;
  if n = 0 then
    perform audit_write('mfa.recovery_code.rejected', 'profile', uid::text, null, '{}'::jsonb);
    return false;
  end if;
  delete from mfa_recovery_codes where user_id = uid;
  perform audit_write('mfa.recovery_code.used', 'profile', uid::text, null, jsonb_build_object('factor_reset', true));
  return true;
end $$;

-- Administrators who can still pass a two-step check: active admin with a verified authenticator. ----------------------------
create or replace function usable_admin_count(p_except uuid default null) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from profiles p
   where p.role = 'admin' and p.account_status = 'active' and (p_except is null or p.id <> p_except)
     and exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified') $$;

create or replace function mfa_enforcement_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'enforced', app_setting_bool('enforce_mfa'),
    'active_admins', (select count(*) from profiles where role = 'admin' and account_status = 'active'),
    'admins_with_authenticator', usable_admin_count(),
    'my_recovery_codes', mfa_recovery_remaining(),
    'my_session_two_step', has_mfa());
end $$;

create or replace function set_mfa_enforcement(p_enabled boolean, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare was boolean := app_setting_bool('enforce_mfa');
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if p_enabled is null then raise exception 'enabled' using errcode = 'JK002', detail = 'enabled'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  if p_enabled and not was then
    -- Recovery codes first, then the switch; the switch never strands the last administrator.
    if not has_mfa() then raise exception 'two-step session required' using errcode = '42501', detail = 'mfa_required'; end if;
    if mfa_recovery_remaining() < 1 then raise exception 'make recovery codes first' using errcode = 'JK003', detail = 'no_recovery_codes'; end if;
    if usable_admin_count() < 1 then raise exception 'no administrator has an authenticator' using errcode = 'JK003', detail = 'no_usable_admin'; end if;
  end if;
  insert into app_settings (key, value, description) values ('enforce_mfa', to_jsonb(p_enabled), 'Require aal2 (TOTP) sessions for MP, moderator and admin accounts')
    on conflict (key) do update set value = excluded.value, updated_at = now();
  perform audit_write('mfa.enforcement.set', 'app_setting', 'enforce_mfa', jsonb_build_object('enforced', was), jsonb_build_object('enforced', p_enabled), jsonb_build_object('reason', left(p_reason, 300)));
  return jsonb_build_object('enforced', p_enabled);
end $$;

-- While enforcement is on, never demote or suspend the last usable administrator. -----------------------------------------------
create or replace function profiles_keep_usable_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and old.account_status = 'active' and (new.role <> 'admin' or new.account_status <> 'active')
     and app_setting_bool('enforce_mfa') and usable_admin_count(old.id) < 1 then
    raise exception 'this is the last administrator who can sign in with two steps' using errcode = 'JK003', detail = 'last_admin';
  end if;
  return new;
end $$;
drop trigger if exists profiles_keep_usable_admin_trg on profiles;
create trigger profiles_keep_usable_admin_trg before update of role, account_status on profiles for each row execute function profiles_keep_usable_admin();

revoke all on function store_mfa_recovery_codes(text[]), mfa_recovery_remaining(), use_mfa_recovery_code(text), usable_admin_count(uuid),
  mfa_enforcement_status(), set_mfa_enforcement(boolean, text) from public, anon;
grant execute on function store_mfa_recovery_codes(text[]), mfa_recovery_remaining(), use_mfa_recovery_code(text),
  mfa_enforcement_status(), set_mfa_enforcement(boolean, text) to authenticated;
revoke all on function usable_admin_count(uuid) from authenticated;
