-- The live /docs module (pitch deck, technical whitepaper and live figures on one public page).
-- Tested on a local Supabase (tests/api/docs.test.ts). Applied to the production database on 2026-12-15: do not edit, fix in a later number. Needs 0004, 0006 (is_admin), 0010 (audit_write),
-- 0031 (feature_flags), 0034 (product_events). Every statement can be re-run safely.
--
-- Rules the database itself enforces:
--   * The page is open by default, with no end date. An administrator can switch it off or give it a start and an end.
--     While it is closed, no read function returns content, figures, team or photo to anyone who is not an administrator.
--   * No table is readable or writable by clients. Everything goes through the functions below.
--   * A member's email leaves the database only for an administrator, or when that member's "show email" switch is on.
--   * The figures are counts only, leave out example records, and are withheld when they are under five.

-- 1. Tables ---------------------------------------------------------------------------------------------------------------------------------------------
create table if not exists docs_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  team_name text check (team_name is null or char_length(team_name) <= 120),
  section_order text[] not null default '{}',
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles on delete set null,
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
alter table docs_settings enable row level security;
revoke all on docs_settings from anon, authenticated;
insert into docs_settings (id) values (true) on conflict (id) do nothing;

-- A row exists only for a section an administrator has touched. `published` null means "show the built-in text".
create table if not exists docs_sections (
  key text primary key check (key ~ '^[a-z][a-z0-9-]{1,39}$'),
  draft_title text check (draft_title is null or char_length(draft_title) <= 120),
  draft_body text check (draft_body is null or char_length(draft_body) <= 20000),
  draft_at timestamptz,
  draft_by uuid references profiles on delete set null,
  published_title text check (published_title is null or char_length(published_title) <= 120),
  published_body text check (published_body is null or char_length(published_body) <= 20000),
  published_version integer not null default 0,
  published_at timestamptz,
  published_by uuid references profiles on delete set null
);
alter table docs_sections enable row level security;
revoke all on docs_sections from anon, authenticated;

create table if not exists docs_section_versions (
  key text not null references docs_sections on delete cascade,
  version integer not null,
  title text not null,
  body text not null,
  published_at timestamptz not null default now(),
  published_by uuid references profiles on delete set null,
  primary key (key, version)
);
alter table docs_section_versions enable row level security;
revoke all on docs_section_versions from anon, authenticated;

-- The photo is a small square JPEG (the server resizes it and drops all metadata), kept here so that it is closed together with the page.
create table if not exists docs_team_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  role_title text not null check (char_length(role_title) between 2 and 160),
  email text check (email is null or char_length(email) <= 200),
  show_email boolean not null default false,
  photo_b64 text check (photo_b64 is null or char_length(photo_b64) <= 200000),
  photo_updated_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
alter table docs_team_members enable row level security;
revoke all on docs_team_members from anon, authenticated;

-- 2. Is the page open? ----------------------------------------------------------------------------------------------------------------------------------
create or replace function docs_is_open() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select s.enabled and (s.starts_at is null or now() >= s.starts_at) and (s.ends_at is null or now() < s.ends_at)
                     from docs_settings s where s.id), true) $$;

create or replace function docs_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select jsonb_build_object(
      'open', docs_is_open(),
      'reason', case when not s.enabled then 'off' when s.starts_at is not null and now() < s.starts_at then 'not_yet'
                     when s.ends_at is not null and now() >= s.ends_at then 'ended' else 'open' end,
      'opens_at', case when s.enabled and s.starts_at is not null and now() < s.starts_at then s.starts_at end)
      from docs_settings s where s.id), jsonb_build_object('open', true, 'reason', 'open', 'opens_at', null)) $$;
revoke all on function docs_is_open(), docs_state() from public;
grant execute on function docs_is_open(), docs_state() to anon, authenticated, service_role;

-- 3. Live figures (counts only) -------------------------------------------------------------------------------------------------------------------------
-- A count under five is returned as null ("fewer than 5"). Example reports (is_demo, or in an example constituency) and test accounts
-- (addresses under the reserved .test domain) are left out.
create or replace function docs_small(n bigint) returns bigint language sql immutable as $$ select case when n >= 5 then n end $$;
revoke all on function docs_small(bigint) from public, anon, authenticated;

create or replace function docs_stats_unchecked() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare reports bigint; recent bigint; answered bigint; resolved bigint; areas bigint; accounts bigint; offices bigint; ev_total bigint; ev_30 bigint; ev jsonb; f_on bigint; f_all bigint;
begin
  select count(*), count(*) filter (where r.created_at >= now() - interval '30 days'), count(*) filter (where r.answered),
         count(*) filter (where r.status in ('resolved','closed')), count(distinct r.constituency_id)
    into reports, recent, answered, resolved, areas
    from (select i.created_at, i.status::text as status, i.constituency_id,
                 exists (select 1 from issue_events e where e.issue_id = i.id and e.actor_id is not null and e.actor_id is distinct from i.reporter_id) as answered
            from issues i left join constituencies c on c.id = i.constituency_id
           where not i.is_demo and not coalesce(c.is_demo, false)) r;
  select count(*) into accounts from profiles p join auth.users u on u.id = p.id
   where p.account_status = 'active' and coalesce(u.email, '') not ilike '%.test';
  select count(distinct m.constituency_id) into offices from office_members m
    join constituencies c on c.id = m.constituency_id join auth.users u on u.id = m.user_id
   where m.status = 'active' and not c.is_demo and coalesce(u.email, '') not ilike '%.test';
  select coalesce(sum(count), 0), coalesce(sum(count) filter (where day > current_date - 30), 0) into ev_total, ev_30 from product_events;
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n) order by t.n desc, t.name), '[]'::jsonb) into ev from (
    select name, sum(count)::bigint as n from product_events where day > current_date - 30 group by name having sum(count) >= 5 order by 2 desc, 1 limit 12) t;
  select count(*) filter (where enabled), count(*) into f_on, f_all from feature_flags;
  return jsonb_build_object(
    'generated_at', now(), 'min_group_size', 5,
    'reports', docs_small(reports), 'reports_30d', docs_small(recent), 'answered', docs_small(answered), 'resolved', docs_small(resolved),
    'areas_with_reports', docs_small(areas), 'accounts', docs_small(accounts), 'areas_with_offices', docs_small(offices),
    'events_total', docs_small(ev_total), 'events_30d', docs_small(ev_30), 'events_by_name', ev,
    'features_on', f_on, 'features_total', f_all);
end $$;
revoke all on function docs_stats_unchecked() from public, anon, authenticated;

-- 4. The public read ------------------------------------------------------------------------------------------------------------------------------------
create or replace function docs_public() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare st jsonb := docs_state(); adm boolean := coalesce(is_admin(), false);
begin
  if not (st ->> 'open')::boolean and not adm then return jsonb_build_object('state', st, 'admin', false); end if;
  return jsonb_build_object(
    'state', st, 'admin', adm,
    'order', (select to_jsonb(s.section_order) from docs_settings s where s.id),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('key', d.key, 'title', d.published_title, 'body', d.published_body, 'published_at', d.published_at) order by d.key)
                            from docs_sections d where d.published_body is not null), '[]'::jsonb),
    'team', jsonb_build_object(
      'name', (select s.team_name from docs_settings s where s.id),
      'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.full_name, 'role', m.role_title,
                             'email', case when m.show_email then m.email end,
                             'photo', case when m.photo_b64 is not null then extract(epoch from m.photo_updated_at)::bigint end) order by m.position, m.created_at)
                             from docs_team_members m), '[]'::jsonb)),
    'stats', docs_stats_unchecked());
end $$;

create or replace function docs_team_photo(p_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.photo_b64 from docs_team_members m where m.id = p_id and (docs_is_open() or coalesce(is_admin(), false)) $$;
revoke all on function docs_public(), docs_team_photo(uuid) from public;
grant execute on function docs_public(), docs_team_photo(uuid) to anon, authenticated, service_role;

-- 5. Administration -------------------------------------------------------------------------------------------------------------------------------------
create or replace function docs_require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_admin(), false) then raise exception 'administrators only' using errcode = '42501'; end if;
end $$;
revoke all on function docs_require_admin() from public, anon, authenticated;

create or replace function docs_admin_get() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform docs_require_admin();
  return jsonb_build_object(
    'state', docs_state(),
    'settings', (select jsonb_build_object('enabled', s.enabled, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'team_name', s.team_name, 'order', to_jsonb(s.section_order)) from docs_settings s where s.id),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('key', d.key, 'draft_title', d.draft_title, 'draft_body', d.draft_body, 'draft_at', d.draft_at,
                            'published_title', d.published_title, 'published_body', d.published_body, 'published_version', d.published_version, 'published_at', d.published_at) order by d.key)
                            from docs_sections d), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.full_name, 'role', m.role_title, 'email', m.email, 'show_email', m.show_email,
                           'photo', case when m.photo_b64 is not null then extract(epoch from m.photo_updated_at)::bigint end) order by m.position, m.created_at)
                           from docs_team_members m), '[]'::jsonb),
    'stats', docs_stats_unchecked());
end $$;

create or replace function docs_set_access(p_enabled boolean, p_starts timestamptz, p_ends timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o docs_settings%rowtype;
begin
  perform docs_require_admin();
  if p_ends is not null and p_starts is not null and p_ends <= p_starts then raise exception 'the end must be after the start' using errcode = 'JK002', detail = 'ends_at'; end if;
  insert into docs_settings (id) values (true) on conflict (id) do nothing;
  select * into o from docs_settings where id;
  update docs_settings set enabled = coalesce(p_enabled, true), starts_at = p_starts, ends_at = p_ends, updated_at = now(), updated_by = auth.uid() where id;
  perform audit_write('docs.access', 'docs', 'settings', jsonb_build_object('enabled', o.enabled, 'starts_at', o.starts_at, 'ends_at', o.ends_at),
    jsonb_build_object('enabled', coalesce(p_enabled, true), 'starts_at', p_starts, 'ends_at', p_ends));
  return docs_state();
end $$;

create or replace function docs_set_order(p_keys text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform docs_require_admin();
  if coalesce(array_length(p_keys, 1), 0) > 60 or exists (select 1 from unnest(p_keys) k where k is null or k !~ '^[a-z][a-z0-9-]{1,39}$') then
    raise exception 'section list' using errcode = 'JK002', detail = 'order';
  end if;
  insert into docs_settings (id) values (true) on conflict (id) do nothing;
  update docs_settings set section_order = coalesce(p_keys, '{}'), updated_at = now(), updated_by = auth.uid() where id;
  perform audit_write('docs.order', 'docs', 'settings', null, to_jsonb(p_keys));
end $$;

create or replace function docs_set_team_name(p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform docs_require_admin();
  insert into docs_settings (id) values (true) on conflict (id) do nothing;
  update docs_settings set team_name = nullif(btrim(coalesce(p_name, '')), ''), updated_at = now(), updated_by = auth.uid() where id;
  perform audit_write('docs.team_name', 'docs', 'settings', null, jsonb_build_object('team_name', p_name));
end $$;

-- Sections: save a draft, publish it, throw it away, or bring an old version back as the draft. Publishing keeps every version.
create or replace function docs_save_draft(p_key text, p_title text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform docs_require_admin();
  if p_key is null or p_key !~ '^[a-z][a-z0-9-]{1,39}$' then raise exception 'section' using errcode = 'JK002', detail = 'key'; end if;
  if btrim(coalesce(p_title, '')) = '' or char_length(p_title) > 120 then raise exception 'title' using errcode = 'JK002', detail = 'title'; end if;
  if btrim(coalesce(p_body, '')) = '' or char_length(p_body) > 20000 then raise exception 'text' using errcode = 'JK002', detail = 'body'; end if;
  insert into docs_sections (key, draft_title, draft_body, draft_at, draft_by) values (p_key, btrim(p_title), p_body, now(), auth.uid())
  on conflict (key) do update set draft_title = excluded.draft_title, draft_body = excluded.draft_body, draft_at = now(), draft_by = auth.uid();
end $$;

create or replace function docs_publish(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d docs_sections%rowtype; v integer;
begin
  perform docs_require_admin();
  select * into d from docs_sections where key = p_key for update;
  if not found or d.draft_body is null then raise exception 'there is no draft to publish' using errcode = 'JK003', detail = 'no_draft'; end if;
  v := d.published_version + 1;
  insert into docs_section_versions (key, version, title, body, published_at, published_by) values (p_key, v, d.draft_title, d.draft_body, now(), auth.uid());
  update docs_sections set published_title = d.draft_title, published_body = d.draft_body, published_version = v, published_at = now(), published_by = auth.uid(),
    draft_title = null, draft_body = null, draft_at = null, draft_by = null where key = p_key;
  perform audit_write('docs.publish', 'docs_section', p_key, jsonb_build_object('version', d.published_version), jsonb_build_object('version', v));
  return jsonb_build_object('key', p_key, 'version', v);
end $$;

create or replace function docs_discard_draft(p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform docs_require_admin();
  update docs_sections set draft_title = null, draft_body = null, draft_at = null, draft_by = null where key = p_key;
end $$;

-- Back to the built-in text. Published versions stay in the history.
create or replace function docs_unpublish(p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform docs_require_admin();
  update docs_sections set published_title = null, published_body = null, published_at = null, published_by = null where key = p_key and published_body is not null;
  if not found then raise exception 'this section already shows the built-in text' using errcode = 'JK003', detail = 'not_published'; end if;
  perform audit_write('docs.unpublish', 'docs_section', p_key, null, null);
end $$;

create or replace function docs_versions(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform docs_require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('version', v.version, 'title', v.title, 'body', v.body, 'published_at', v.published_at,
                     'published_by', (select p.display_name from profiles p where p.id = v.published_by)) order by v.version desc)
                     from (select * from docs_section_versions where key = p_key order by version desc limit 30) v), '[]'::jsonb);
end $$;

-- Team.
create or replace function docs_save_member(p_id uuid, p_name text, p_role text, p_email text, p_show_email boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_email text := nullif(btrim(coalesce(p_email, '')), '');
begin
  perform docs_require_admin();
  if char_length(btrim(coalesce(p_name, ''))) < 2 or char_length(p_name) > 120 then raise exception 'name' using errcode = 'JK002', detail = 'name'; end if;
  if char_length(btrim(coalesce(p_role, ''))) < 2 or char_length(p_role) > 160 then raise exception 'role' using errcode = 'JK002', detail = 'role'; end if;
  if v_email is not null and v_email !~ '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$' then raise exception 'email' using errcode = 'JK002', detail = 'email'; end if;
  if p_id is null then
    if (select count(*) from docs_team_members) >= 20 then raise exception 'too many members' using errcode = 'JK003', detail = 'team_full'; end if;
    insert into docs_team_members (full_name, role_title, email, show_email, position)
    values (btrim(p_name), btrim(p_role), v_email, coalesce(p_show_email, false) and v_email is not null, coalesce((select max(position) from docs_team_members), 0) + 1)
    returning id into v_id;
  else
    update docs_team_members set full_name = btrim(p_name), role_title = btrim(p_role), email = v_email, show_email = coalesce(p_show_email, false) and v_email is not null
     where id = p_id returning id into v_id;
    if v_id is null then raise exception 'member not found' using errcode = 'JK404'; end if;
  end if;
  perform audit_write(case when p_id is null then 'docs.member_add' else 'docs.member_edit' end, 'docs_member', v_id::text, null, jsonb_build_object('show_email', coalesce(p_show_email, false)));
  return v_id;
end $$;

create or replace function docs_delete_member(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform docs_require_admin();
  delete from docs_team_members where id = p_id;
  if not found then raise exception 'member not found' using errcode = 'JK404'; end if;
  perform audit_write('docs.member_delete', 'docs_member', p_id::text, null, null);
end $$;

-- p_step -1 moves up, +1 moves down. Positions are renumbered so equal numbers cannot stick together.
create or replace function docs_move_member(p_id uuid, p_step integer) returns void
language plpgsql security definer set search_path = public as $$
declare ids uuid[]; i integer; j integer; tmp uuid;
begin
  perform docs_require_admin();
  select array_agg(id order by position, created_at) into ids from docs_team_members;
  i := array_position(ids, p_id);
  if i is null then raise exception 'member not found' using errcode = 'JK404'; end if;
  j := i + case when coalesce(p_step, 0) < 0 then -1 else 1 end;
  if j < 1 or j > array_length(ids, 1) then return; end if;
  tmp := ids[i]; ids[i] := ids[j]; ids[j] := tmp;
  update docs_team_members m set position = x.n from unnest(ids) with ordinality as x(id, n) where m.id = x.id;
end $$;

create or replace function docs_set_member_photo(p_id uuid, p_photo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform docs_require_admin();
  if p_photo is not null and (char_length(p_photo) > 200000 or p_photo !~ '^[A-Za-z0-9+/]+={0,2}$') then raise exception 'photo' using errcode = 'JK002', detail = 'file'; end if;
  update docs_team_members set photo_b64 = p_photo, photo_updated_at = now() where id = p_id;
  if not found then raise exception 'member not found' using errcode = 'JK404'; end if;
  perform audit_write('docs.member_photo', 'docs_member', p_id::text, null, jsonb_build_object('removed', p_photo is null));
end $$;

revoke all on function docs_admin_get(), docs_set_access(boolean, timestamptz, timestamptz), docs_set_order(text[]), docs_set_team_name(text),
  docs_save_draft(text, text, text), docs_publish(text), docs_discard_draft(text), docs_unpublish(text), docs_versions(text),
  docs_save_member(uuid, text, text, text, boolean), docs_delete_member(uuid), docs_move_member(uuid, integer), docs_set_member_photo(uuid, text) from public, anon;
grant execute on function docs_admin_get(), docs_set_access(boolean, timestamptz, timestamptz), docs_set_order(text[]), docs_set_team_name(text),
  docs_save_draft(text, text, text), docs_publish(text), docs_discard_draft(text), docs_unpublish(text), docs_versions(text),
  docs_save_member(uuid, text, text, text, boolean), docs_delete_member(uuid), docs_move_member(uuid, integer), docs_set_member_photo(uuid, text) to authenticated;
