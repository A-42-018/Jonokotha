-- NT-N1 (notices track): the notices core. A notice is an official announcement (a government notice, circular, tender, job circular, awareness message and so on)
-- with an issuing body, a scope (the whole country or an area), a source link, files and a life cycle. Written by developer 2 WITHOUT database access:
-- NOT applied, NOT run against a database. Needs 0006 (app_settings, is_admin, is_moderator, mfa_ok), 0010 (audit_write), 0020 (moderation_reports), 0033
-- (admin_units, constituencies), 0060 (ingestion_records), 0004 (ai_runs), 0302 (gov_bodies) and 0303 (gov_can, gov_mfa_ok). Every statement can be re-run safely.
--
-- This file creates NO notice, NO body and NO person: there is no seed of content, only the allowlist row for the official domain suffix, settings and flags.
--
-- State machine (docs/state-machine.md; every change goes through a function below, audited, and no table grants any write to anon or authenticated):
--   collector  collected --approve (admin or moderator, two-step session)--> published | collected --reject / duplicate--> rejected
--   office     draft --submit--> submitted --publish (an approver who did not write it)--> published | submitted --return (note)--> draft
--              draft --publish--> published only where the body was allowed to self-publish (gov_body_set_self_publish, 0303)
--   admin link draft (origin admin) --publish by a DIFFERENT administrator or moderator--> published
--   published  --withdraw (public reason)--> withdrawn (the page stays as a tombstone) | --correct--> a new draft; its publication marks the old one superseded
--              --hide (administrator or moderator)--> hidden | hidden --unhide (administrator only)--> what it was before
--   expired    computed (now() > expires_at); the status does not change, the public read model (0307) moves it to the archive
--
-- Rules the database itself enforces (not only the screens):
--   * Two people: whoever publishes an office or admin notice is not the person who created it, last changed it or submitted it, unless the body may
--     self-publish. A check constraint backs the functions up.
--   * Publishing, withdrawing and correcting need an aal2 (two-step) session while gov_publish_requires_mfa is true (gov_can for offices; gov_mfa_ok for staff).
--   * Links point only to https hosts that match an allowlisted suffix (gov_source_domains); an exception needs an administrator's recorded reason.
--   * Text only: no HTML tags, no control characters. Bangla digits in a memo number are stored as ASCII digits.
--   * A body publishes at most notice_daily_cap_per_body notices in 24 hours. An administrator or moderator is not limited (they review, they do not post for a body).

-- 1. Official domains --------------------------------------------------------------------------------------------------------------------------------------
-- A suffix that starts with a dot matches subdomains only (".gov.bd" matches "x.gov.bd", not "gov.bd"); a suffix without a dot matches that host and its subdomains.
create table if not exists gov_source_domains (
  id uuid primary key default gen_random_uuid(),
  suffix text not null unique check (suffix ~ '^\.?[a-z0-9][a-z0-9.-]*[a-z0-9]$' and char_length(suffix) <= 100),
  reason text not null check (char_length(btrim(reason)) between 10 and 300),
  is_default boolean not null default false,
  active boolean not null default true,
  added_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_default or active)
);
alter table gov_source_domains enable row level security;
drop policy if exists gov_source_domains_select on gov_source_domains;
create policy gov_source_domains_select on gov_source_domains for select using (is_admin() or is_moderator());
revoke all on gov_source_domains from anon, authenticated;
grant select on gov_source_domains to authenticated;

insert into gov_source_domains (suffix, reason, is_default) values
  ('.gov.bd', 'Official government domains of the country (the default allowlist)', true)
on conflict (suffix) do nothing;

-- Does the https link sit on an allowlisted host? The host is read the strict way: ASCII letters, digits, dots and hyphens, then a numeric port or nothing (no userinfo, no backslash, no trailing dot).
create or replace function notice_domain_ok(p_url text) returns boolean
language sql stable security definer set search_path = public as $$
  with h as (select (regexp_match(lower(btrim(coalesce(p_url, ''))), '^https://([a-z0-9.-]+)(?::[0-9]*)?(?:[/?#]|$)'))[1] as host)
  select coalesce((select host from h) is not null and exists (
    select 1 from gov_source_domains d, h
     where d.active and (case when left(d.suffix, 1) = '.' then h.host like '%' || d.suffix else (h.host = d.suffix or h.host like '%.' || d.suffix) end)), false) $$;

-- The suffixes, for the screens that check a link before it is sent (the database checks again).
create or replace function notice_source_suffixes() returns setof text
language sql stable security definer set search_path = public as $$
  select suffix from gov_source_domains where active order by suffix $$;

-- Administrators only: add an exception (a reason is always recorded) or switch an exception off. The default suffix cannot be switched off.
create or replace function notice_domain_set(p_suffix text, p_reason text, p_active boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_suffix text := lower(btrim(coalesce(p_suffix, ''))); v_reason text := nullif(btrim(coalesce(p_reason, '')), ''); d gov_source_domains%rowtype;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if v_suffix !~ '^\.?[a-z0-9][a-z0-9.-]*[a-z0-9]$' or char_length(v_suffix) > 100 then raise exception 'suffix' using errcode = 'JK002', detail = 'suffix'; end if;
  if v_reason is null or char_length(v_reason) < 10 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
  if p_active is null then raise exception 'active' using errcode = 'JK002', detail = 'active'; end if;
  select * into d from gov_source_domains where suffix = v_suffix for update;
  if found then
    if d.is_default and not p_active then raise exception 'the default suffix cannot be switched off' using errcode = 'JK003', detail = 'default_domain'; end if;
    update gov_source_domains set active = p_active, reason = v_reason, added_by = auth.uid(), updated_at = now() where id = d.id;
  else
    insert into gov_source_domains (suffix, reason, active, added_by) values (v_suffix, v_reason, p_active, auth.uid());
  end if;
  perform audit_write('notice_domain.set', 'notice_domain', v_suffix, case when d.id is null then null else jsonb_build_object('active', d.active) end,
                      jsonb_build_object('active', p_active), jsonb_build_object('reason', v_reason));
  return jsonb_build_object('suffix', v_suffix, 'active', p_active);
exception when check_violation then raise exception 'invalid domain entry' using errcode = 'JK002', detail = 'suffix';
end $$;

-- 2. Settings and flags --------------------------------------------------------------------------------------------------------------------------------------
-- Starting figures, to be set from real use. Days a notice stays on the board after it is published, when the source gives no closing date.
insert into app_settings (key, value, description) values
  ('notice_default_expiry_days', '{"default":30,"notice":30,"press_release":14,"gazette":365,"circular":60,"order":60,"job_circular":30,"tender":30,"awareness":60,"admission_scholarship":45,"auction":30,"public_hearing":14,"event":7,"result":90,"service_change":14,"emergency":7}'::jsonb,
   'Days a notice stays active after publishing when the source states no closing date; one number per kind, "default" for the rest (a starting figure)'),
  ('notice_daily_cap_per_body', '20'::jsonb, 'How many notices one body can publish in 24 hours (a starting figure; a compromised account cannot flood the board)')
on conflict (key) do nothing;

insert into feature_flags (key, enabled, data_status, description) values
  ('gov_notices', false, 'planned', 'Public notice board of official notices (switch on after the first notices are approved)'),
  ('gov_publishers', false, 'planned', 'Verified offices post notices through the publisher routes (switch on after the first publisher is verified)')
on conflict (key) do nothing;

-- 3. Moderation target type ----------------------------------------------------------------------------------------------------------------------------------
-- Adds 'notice' to the allowed target types of a report. The list is read from the constraint as it stands (other tracks add types too), so nothing is lost
-- whichever order the migrations run in. Accepting a report on a notice (report_content) and showing it in the queue are added in 0307, where the public view exists.
do $$
declare d text; v text[];
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conrelid = 'moderation_reports'::regclass and conname = 'moderation_reports_target_type_check';
  if d is not null then
    select array_agg(m[1]) into v from regexp_matches(d, '''([a-z_]+)''', 'g') as m;
  end if;
  if v is null then v := array['issue','idea','question','media','idea_comment','idea_argument','project_checkin']; end if;
  if not ('notice' = any (v)) then v := array_append(v, 'notice'); end if;
  alter table moderation_reports drop constraint if exists moderation_reports_target_type_check;
  execute format('alter table moderation_reports add constraint moderation_reports_target_type_check check (target_type in (%s))',
                 (select string_agg(quote_literal(x), ',') from unnest(v) as x));
end $$;

-- 4. Notices ---------------------------------------------------------------------------------------------------------------------------------------------------
create sequence if not exists notice_ref_seq;
create table if not exists notices (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('NT-' || to_char(now(), 'YYYY') || '-' || nextval('notice_ref_seq')),
  country_code text not null default 'BD' check (country_code ~ '^[A-Z]{2}$'),
  origin text not null check (origin in ('collector','office','admin')),   -- admin = typed in from an official link by an administrator (robots.txt blocks collection)
  status text not null default 'draft' check (status in ('collected','draft','submitted','published','withdrawn','rejected','hidden')),
  hidden_from text check (hidden_from is null or hidden_from in ('published','withdrawn')),
  issuer_body_id uuid references gov_bodies on delete restrict,
  kind text not null default 'notice' check (kind in ('notice','press_release','gazette','circular','order','job_circular','tender','awareness','admission_scholarship',
                                                       'auction','public_hearing','event','result','service_change','emergency')),
  topics text[] not null default '{}' check (cardinality(topics) <= 5 and topics <@ array['health','education','agriculture','fisheries','livestock','environment','disaster','transport',
                                                       'roads','water','energy','local_government','law_order','finance','jobs','land','housing','social_welfare','digital','culture','sports','other']),
  title_bn text check (title_bn is null or char_length(title_bn) between 3 and 200),
  title_en text check (title_en is null or char_length(title_en) between 3 and 200),
  summary_bn text check (summary_bn is null or char_length(summary_bn) between 10 and 1000),
  summary_en text check (summary_en is null or char_length(summary_en) between 10 and 1000),
  summary_source text check (summary_source is null or summary_source in ('ai_draft_reviewed','human')),
  body_bn text check (body_bn is null or char_length(body_bn) <= 5000),
  body_en text check (body_en is null or char_length(body_en) <= 5000),
  memo_no text check (memo_no is null or char_length(memo_no) <= 100),
  issued_on date,
  closes_at timestamptz,
  closing_note text check (closing_note is null or char_length(closing_note) <= 120),   -- the closing date and time as the source words it
  expires_at timestamptz,
  published_at timestamptz,
  is_urgent boolean not null default false,
  scope_level text not null default 'national' check (scope_level in ('national','division','district','upazila','city','union','ward','constituency')),
  source_url text check (source_url is null or (source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 500)),
  source_hash text,                                                      -- sha256 of the canonical source link: the same page is one notice
  source_checked_at date,
  ingestion_record_id uuid references ingestion_records on delete set null,
  ai_run_id uuid references ai_runs on delete set null,
  ai_flags jsonb not null default '[]'::jsonb,
  duplicate_of uuid references notices on delete set null,
  correction_of uuid references notices on delete set null,
  correction_note text check (correction_note is null or char_length(correction_note) <= 500),
  superseded_by uuid references notices on delete set null,
  created_by uuid references profiles on delete set null,
  last_edited_by uuid references profiles on delete set null,
  submitted_by uuid references profiles on delete set null,
  submitted_at timestamptz,
  approved_by uuid references profiles on delete set null,
  reviewed_by uuid references profiles on delete set null,               -- who rejected, returned or marked a duplicate
  self_published boolean not null default false,
  withdrawn_by uuid references profiles on delete set null,
  withdrawn_at timestamptz,
  withdraw_reason text check (withdraw_reason is null or char_length(withdraw_reason) between 10 and 500),   -- shown publicly on the tombstone
  hidden_by uuid references profiles on delete set null,
  hidden_at timestamptz,
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) between 10 and 500),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  search_key text,                                                       -- filled by the search trigger of 0307
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- a published notice (and a withdrawn or hidden one, which was published first) is complete and approved
  check (status not in ('published','withdrawn','hidden') or (issuer_body_id is not null and title_bn is not null and summary_bn is not null and published_at is not null and approved_by is not null)),
  check (status <> 'collected' or origin = 'collector'),
  check (origin = 'office' or status not in ('submitted')),
  check (origin = 'office' or not self_published),
  check (origin <> 'collector' or source_url is not null),
  check (origin <> 'admin' or source_url is not null),
  check (closes_at is null or issued_on is null or closes_at::date >= issued_on - 1),   -- one day of slack: the session's time zone is not the source's
  check (status <> 'withdrawn' or (withdraw_reason is not null and withdrawn_at is not null)),
  check (status <> 'hidden' or (hidden_reason is not null and hidden_from is not null)),
  check (status <> 'rejected' or review_note is not null or duplicate_of is not null),
  check (correction_of is null or correction_of <> id),
  check (superseded_by is null or superseded_by <> id),
  -- the two-person rule: the approver is none of the people who wrote, changed or submitted it, unless the body may self-publish
  check (origin = 'collector' or self_published or approved_by is null
         or ((created_by is null or approved_by <> created_by) and (last_edited_by is null or approved_by <> last_edited_by) and (submitted_by is null or approved_by <> submitted_by)))
);
create index if not exists notices_board_idx on notices (status, published_at desc) where status in ('published','withdrawn');
create index if not exists notices_issuer_idx on notices (issuer_body_id, status);
create index if not exists notices_kind_idx on notices (kind, status);
create index if not exists notices_closes_idx on notices (closes_at) where closes_at is not null;
create index if not exists notices_queue_idx on notices (created_at) where status = 'collected';
create index if not exists notices_memo_idx on notices (issuer_body_id, memo_no) where memo_no is not null;
create index if not exists notices_correction_idx on notices (correction_of) where correction_of is not null;
-- The same official page is one notice. A correction shares the link of the notice it corrects; a rejected one frees the link again.
create unique index if not exists notices_source_hash_uq on notices (source_hash) where source_hash is not null and correction_of is null and status <> 'rejected';
-- One open correction per notice.
create unique index if not exists notices_one_open_correction_uq on notices (correction_of) where correction_of is not null and status in ('draft','submitted');

-- Where a notice applies: exactly one of an administrative unit or a constituency per row.
create table if not exists notice_areas (
  id uuid primary key default gen_random_uuid(),
  notice_id uuid not null references notices on delete cascade,
  admin_unit_id uuid references admin_units on delete cascade,
  constituency_id uuid references constituencies on delete cascade,
  created_at timestamptz not null default now(),
  check ((admin_unit_id is not null) <> (constituency_id is not null))
);
create unique index if not exists notice_areas_unit_uq on notice_areas (notice_id, admin_unit_id) where admin_unit_id is not null;
create unique index if not exists notice_areas_constituency_uq on notice_areas (notice_id, constituency_id) where constituency_id is not null;
create index if not exists notice_areas_unit_idx on notice_areas (admin_unit_id) where admin_unit_id is not null;
create index if not exists notice_areas_constituency_idx on notice_areas (constituency_id) where constituency_id is not null;

-- Attachments: an official link, or a file we stored (PDF, JPEG or PNG, 10 MB at most) in the private bucket notice-files.
create table if not exists notice_files (
  id uuid primary key default gen_random_uuid(),
  notice_id uuid not null references notices on delete cascade,
  kind text not null check (kind in ('link','upload')),
  url text check (url is null or (url ~ '^https://[^[:space:]]+$' and char_length(url) <= 500)),
  storage_path text check (storage_path is null or char_length(storage_path) <= 200),
  mime_type text check (mime_type is null or mime_type in ('application/pdf','image/jpeg','image/png')),
  bytes integer check (bytes is null or bytes between 1 and 10000000),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  scan_status text not null default 'not_scanned' check (scan_status in ('clean','not_scanned')),   -- 'clean' only when a scanner said so; the public read model (0307) may hold back the rest
  title text check (title is null or char_length(title) <= 200),
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'link' and url is not null and storage_path is null) or (kind = 'upload' and storage_path is not null and mime_type is not null and bytes is not null and sha256 is not null))
);
create index if not exists notice_files_notice_idx on notice_files (notice_id);
create unique index if not exists notice_files_hash_uq on notice_files (notice_id, sha256) where sha256 is not null;

-- The same notice on other official sites (a merged duplicate adds its link here). One canonical link, one row, across all notices.
create table if not exists notice_sources (
  id uuid primary key default gen_random_uuid(),
  notice_id uuid not null references notices on delete cascade,
  url text not null check (url ~ '^https://[^[:space:]]+$' and char_length(url) <= 500),
  canonical_url text not null,
  url_hash text not null unique,
  seen_at timestamptz not null default now(),
  added_by uuid references profiles on delete set null
);
create index if not exists notice_sources_notice_idx on notice_sources (notice_id);

alter table notices enable row level security;
alter table notice_areas enable row level security;
alter table notice_files enable row level security;
alter table notice_sources enable row level security;
-- Base tables are read through the body's permission, or by administrators and moderators. Nothing reaches an anonymous visitor: the public reads views (0307).
drop policy if exists notices_select on notices;
create policy notices_select on notices for select using (is_admin() or is_moderator() or gov_can(issuer_body_id, 'view'));
drop policy if exists notice_areas_select on notice_areas;
create policy notice_areas_select on notice_areas for select using (exists (select 1 from notices n where n.id = notice_id));
drop policy if exists notice_files_select on notice_files;
create policy notice_files_select on notice_files for select using (exists (select 1 from notices n where n.id = notice_id));
drop policy if exists notice_sources_select on notice_sources;
create policy notice_sources_select on notice_sources for select using (exists (select 1 from notices n where n.id = notice_id));
revoke all on notices, notice_areas, notice_files, notice_sources from anon, authenticated;
grant select on notices, notice_areas, notice_files, notice_sources to authenticated;

-- The private bucket for uploaded files. No storage policy is added: only the server (service role) writes, and a download is a short-lived signed link.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('notice-files', 'notice-files', false, 10000000, array['application/pdf','image/jpeg','image/png'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;

-- 5. Helpers (internal: no client can call them) -------------------------------------------------------------------------------------------------------------
-- The same page, written the same way: lower-case host, no ":443", no fragment, no tracking parameters, no trailing slash, parameters in order.
-- src/lib/notice-rules.ts (canonicalUrl) does the same thing; a test feeds both the same list.
create or replace function notice_canonical_url(p_url text) returns text
language plpgsql immutable set search_path = public as $$
declare u text := btrim(coalesce(p_url, '')); v_host text; v_rest text; v_path text; v_query text; v_kept text[];
begin
  if u !~* '^https://[^/?#[:space:]]+' then return null; end if;
  v_host := lower(substring(u from '^[hH][tT][tT][pP][sS]://([^/?#]+)'));
  v_rest := split_part(substring(u from '^[hH][tT][tT][pP][sS]://[^/?#]+(.*)$'), '#', 1);
  v_path := split_part(v_rest, '?', 1);
  v_query := case when position('?' in v_rest) > 0 then substring(v_rest from position('?' in v_rest) + 1) else '' end;
  v_host := regexp_replace(v_host, ':443$', '');
  v_path := regexp_replace(v_path, '/+$', '');
  select coalesce(array_agg(x order by x), '{}') into v_kept from unnest(string_to_array(v_query, '&')) as x
   where x <> '' and x !~* '^(utm_[a-z0-9_]*|fbclid|gclid|mc_cid|mc_eid)(=|$)';
  return 'https://' || v_host || v_path || case when cardinality(v_kept) > 0 then '?' || array_to_string(v_kept, '&') else '' end;
end $$;

create or replace function notice_url_hash(p_url text) returns text
language sql immutable set search_path = public as $$
  select case when notice_canonical_url(p_url) is null then null else encode(extensions.digest(notice_canonical_url(p_url), 'sha256'), 'hex') end $$;

-- A text field: trimmed, empty becomes null, too long or with HTML tags or control characters is refused (JK002, the field name in detail).
create or replace function notice_txt(p_val text, p_max integer, p_field text) returns text
language plpgsql immutable set search_path = public as $$
declare v text := nullif(btrim(coalesce(p_val, '')), '');
begin
  if v is null then return null; end if;
  if char_length(v) > p_max then raise exception '% is too long', p_field using errcode = 'JK002', detail = p_field; end if;
  if v ~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]' or v ~ '<[A-Za-z/!?]' then raise exception '% must be plain text', p_field using errcode = 'JK002', detail = p_field; end if;
  return v;
end $$;

-- Days a notice stays active when the source states no closing date; one figure per kind in the setting, "default" for the rest.
create or replace function notice_expiry_days(p_kind text) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> p_kind)::integer from app_settings where key = 'notice_default_expiry_days' and jsonb_typeof(value) = 'object'),
                  (select (value ->> 'default')::integer from app_settings where key = 'notice_default_expiry_days' and jsonb_typeof(value) = 'object'), 30) $$;

-- Does the person already have the right to act on this notice's content as a staff reviewer (administrator or moderator)?
create or replace function notice_is_reviewer() returns boolean
language sql stable security definer set search_path = public as $$ select is_admin() or is_moderator() $$;

-- A body by slug, for use as an issuer: it must be verified.
create or replace function notice_issuer_id(p_slug text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from gov_bodies where slug = p_slug and status = 'verified';
  if v is null then raise exception 'issuer must be a verified body' using errcode = 'JK002', detail = 'issuer'; end if;
  return v;
end $$;

-- Applies the fields of `p` (only the keys that are present) to the row, checking each one. The caller stores the row.
create or replace function notice_apply(n notices, p jsonb) returns notices
language plpgsql security definer set search_path = public as $$
declare v text; i integer; t text; arr text[];
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'fields' using errcode = 'JK002', detail = 'fields'; end if;
  if p ? 'kind' then
    v := p ->> 'kind';
    if v is null or v not in ('notice','press_release','gazette','circular','order','job_circular','tender','awareness','admission_scholarship','auction','public_hearing','event','result','service_change','emergency') then
      raise exception 'kind' using errcode = 'JK002', detail = 'kind';
    end if;
    n.kind := v;
  end if;
  if p ? 'topics' then
    if p -> 'topics' is null or jsonb_typeof(p -> 'topics') not in ('array','null') then raise exception 'topics' using errcode = 'JK002', detail = 'topics'; end if;
    select coalesce(array_agg(distinct x), '{}') into arr from jsonb_array_elements_text(case when jsonb_typeof(p -> 'topics') = 'array' then p -> 'topics' else '[]'::jsonb end) as x;
    if cardinality(arr) > 5 or not (arr <@ array['health','education','agriculture','fisheries','livestock','environment','disaster','transport','roads','water','energy','local_government','law_order','finance','jobs','land','housing','social_welfare','digital','culture','sports','other']) then
      raise exception 'topics' using errcode = 'JK002', detail = 'topics';
    end if;
    n.topics := arr;
  end if;
  if p ? 'title_bn' then n.title_bn := notice_txt(p ->> 'title_bn', 200, 'title_bn'); end if;
  if p ? 'title_en' then n.title_en := notice_txt(p ->> 'title_en', 200, 'title_en'); end if;
  if p ? 'summary_bn' then n.summary_bn := notice_txt(p ->> 'summary_bn', 1000, 'summary_bn'); end if;
  if p ? 'summary_en' then n.summary_en := notice_txt(p ->> 'summary_en', 1000, 'summary_en'); end if;
  if (p ? 'body_bn' or p ? 'body_en') and n.origin <> 'office' then
    -- collected and admin-typed items keep only the summary and the link; the full text stays on the official page
    raise exception 'only an office post carries body text' using errcode = 'JK002', detail = 'body';
  end if;
  if p ? 'body_bn' then n.body_bn := notice_txt(p ->> 'body_bn', 5000, 'body_bn'); end if;
  if p ? 'body_en' then n.body_en := notice_txt(p ->> 'body_en', 5000, 'body_en'); end if;
  if p ? 'memo_no' then
    v := notice_txt(p ->> 'memo_no', 100, 'memo_no');
    n.memo_no := case when v is null then null else translate(v, '০১২৩৪৫৬৭৮৯', '0123456789') end;
  end if;
  if p ? 'issued_on' then
    n.issued_on := case when nullif(btrim(coalesce(p ->> 'issued_on', '')), '') is null then null else (p ->> 'issued_on')::date end;
    if n.issued_on is not null and (n.issued_on > current_date + 1 or n.issued_on < date '1900-01-01') then raise exception 'issued_on' using errcode = 'JK002', detail = 'issued_on'; end if;
  end if;
  if p ? 'closes_at' then
    n.closes_at := case when nullif(btrim(coalesce(p ->> 'closes_at', '')), '') is null then null else (p ->> 'closes_at')::timestamptz end;
  end if;
  if p ? 'closing_note' then n.closing_note := notice_txt(p ->> 'closing_note', 120, 'closing_note'); end if;
  if p ? 'expires_at' then
    n.expires_at := case when nullif(btrim(coalesce(p ->> 'expires_at', '')), '') is null then null else (p ->> 'expires_at')::timestamptz end;
  end if;
  if p ? 'scope_level' then
    v := p ->> 'scope_level';
    if v is null or v not in ('national','division','district','upazila','city','union','ward','constituency') then raise exception 'scope_level' using errcode = 'JK002', detail = 'scope_level'; end if;
    n.scope_level := v;
  end if;
  if p ? 'source_url' then
    v := nullif(btrim(coalesce(p ->> 'source_url', '')), '');
    if v is null then
      if n.origin <> 'office' then raise exception 'a source link is required' using errcode = 'JK002', detail = 'source_url'; end if;
      n.source_url := null; n.source_hash := null;
    else
      if char_length(v) > 500 or v !~ '^https://[^[:space:]]+$' then raise exception 'source_url' using errcode = 'JK002', detail = 'source_url'; end if;
      if not notice_domain_ok(v) then raise exception 'the link is not on an official domain' using errcode = 'JK002', detail = 'source_domain'; end if;
      n.source_url := v; n.source_hash := notice_url_hash(v);
    end if;
  end if;
  if p ? 'source_checked_at' then
    n.source_checked_at := case when nullif(btrim(coalesce(p ->> 'source_checked_at', '')), '') is null then null else (p ->> 'source_checked_at')::date end;
    if n.source_checked_at is not null and n.source_checked_at > current_date + 1 then raise exception 'source_checked_at' using errcode = 'JK002', detail = 'source_checked_at'; end if;
  end if;
  if p ? 'is_urgent' then
    if jsonb_typeof(p -> 'is_urgent') <> 'boolean' then raise exception 'is_urgent' using errcode = 'JK002', detail = 'is_urgent'; end if;
    if (p ->> 'is_urgent')::boolean <> n.is_urgent and not is_admin() then raise exception 'only an administrator marks a notice urgent' using errcode = '42501'; end if;
    n.is_urgent := (p ->> 'is_urgent')::boolean;
  end if;
  n.updated_at := now();
  return n;
exception
  when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then raise exception 'invalid date or number' using errcode = 'JK002', detail = 'date';
end $$;

-- Stores the editable columns of a row (the state columns are changed only by the transition functions).
create or replace function notice_write(n notices) returns void
language plpgsql security definer set search_path = public as $$
begin
  update notices set kind = n.kind, topics = n.topics, title_bn = n.title_bn, title_en = n.title_en, summary_bn = n.summary_bn, summary_en = n.summary_en,
         body_bn = n.body_bn, body_en = n.body_en, memo_no = n.memo_no, issued_on = n.issued_on, closes_at = n.closes_at, closing_note = n.closing_note,
         expires_at = n.expires_at, scope_level = n.scope_level, source_url = n.source_url, source_hash = n.source_hash, source_checked_at = n.source_checked_at,
         is_urgent = n.is_urgent, issuer_body_id = n.issuer_body_id, last_edited_by = auth.uid(), updated_at = now()
   where id = n.id;
exception
  when unique_violation then raise exception 'this official page is already a notice' using errcode = 'JK003', detail = 'duplicate_source';
  when check_violation then raise exception 'invalid notice' using errcode = 'JK002', detail = 'notice';
end $$;

-- Replaces the places of a notice. A national notice has none; a constituency notice names constituencies; any other level names units of exactly that level.
create or replace function notice_set_areas(p_notice uuid, p_scope text, p_areas jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare a jsonb; v_unit uuid; v_con uuid; v_count integer := 0;
begin
  if p_areas is null or jsonb_typeof(p_areas) <> 'array' then raise exception 'areas' using errcode = 'JK002', detail = 'areas'; end if;
  if jsonb_array_length(p_areas) > 50 then raise exception 'at most 50 areas' using errcode = 'JK002', detail = 'areas'; end if;
  if p_scope = 'national' and jsonb_array_length(p_areas) > 0 then raise exception 'a national notice has no areas' using errcode = 'JK002', detail = 'areas'; end if;
  delete from notice_areas where notice_id = p_notice;
  for a in select * from jsonb_array_elements(p_areas) loop
    if jsonb_typeof(a) <> 'object' or ((a ? 'admin_unit_id') = (a ? 'constituency_id')) then raise exception 'each area names a unit or a constituency' using errcode = 'JK002', detail = 'areas'; end if;
    if a ? 'admin_unit_id' then
      v_unit := (a ->> 'admin_unit_id')::uuid;
      if p_scope in ('national','constituency') or not exists (select 1 from admin_units where id = v_unit and is_active and level = p_scope) then
        raise exception 'the unit does not match the scope' using errcode = 'JK002', detail = 'areas';
      end if;
      insert into notice_areas (notice_id, admin_unit_id) values (p_notice, v_unit) on conflict do nothing;
    else
      v_con := (a ->> 'constituency_id')::uuid;
      if p_scope <> 'constituency' or not exists (select 1 from constituencies where id = v_con) then raise exception 'the constituency does not match the scope' using errcode = 'JK002', detail = 'areas'; end if;
      insert into notice_areas (notice_id, constituency_id) values (p_notice, v_con) on conflict do nothing;
    end if;
    v_count := v_count + 1;
  end loop;
exception when invalid_text_representation then raise exception 'areas' using errcode = 'JK002', detail = 'areas';
end $$;

-- What is still missing before a notice can be submitted or published: the name of the first missing thing, or null.
create or replace function notice_missing(n notices) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_areas integer; v_bad integer;
begin
  if n.issuer_body_id is null then return 'issuer'; end if;
  if n.title_bn is null then return 'title_bn'; end if;
  if n.summary_bn is null then return 'summary_bn'; end if;
  if n.origin in ('collector','admin') and n.source_url is null then return 'source_url'; end if;
  select count(*) into v_areas from notice_areas where notice_id = n.id;
  if n.scope_level = 'national' then
    if v_areas > 0 then return 'areas'; end if;
  else
    if v_areas = 0 then return 'areas'; end if;
    select count(*) into v_bad from notice_areas a
      left join admin_units u on u.id = a.admin_unit_id
     where a.notice_id = n.id and ((n.scope_level = 'constituency' and a.constituency_id is null) or (n.scope_level <> 'constituency' and (a.admin_unit_id is null or u.level <> n.scope_level)));
    if v_bad > 0 then return 'areas'; end if;
  end if;
  return null;
end $$;

create or replace function notice_brief(n notices) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', n.id, 'ref', n.ref, 'status', n.status, 'origin', n.origin, 'kind', n.kind, 'published_at', n.published_at, 'expires_at', n.expires_at,
                            'self_published', n.self_published, 'correction_of', n.correction_of, 'superseded_by', n.superseded_by) $$;

-- Locks one notice by its reference; JK404 when it does not exist.
create or replace function notice_lock(p_ref text) returns notices
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype;
begin
  select * into n from notices where ref = p_ref for update;
  if not found then raise exception 'notice not found' using errcode = 'JK404'; end if;
  return n;
end $$;

-- The publishing step shared by an office publisher, a second administrator and a collected-item review. Checks everything the database owes the public.
create or replace function notice_publish_core(n notices, p_note text default null) returns notices
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b gov_bodies%rowtype; v_missing text; v_same boolean; v_self boolean := false; v_cap integer; v_now timestamptz := now(); v_old notices%rowtype; v_prior text := n.status;
begin
  v_missing := notice_missing(n);
  if v_missing is not null then raise exception 'the notice is not complete: %', v_missing using errcode = 'JK002', detail = v_missing; end if;
  select * into b from gov_bodies where id = n.issuer_body_id;
  if b.status <> 'verified' then raise exception 'the issuing body is not verified' using errcode = 'JK003', detail = 'body_not_verified'; end if;
  if n.source_url is not null and not notice_domain_ok(n.source_url) then raise exception 'the link is not on an official domain' using errcode = 'JK002', detail = 'source_domain'; end if;
  if n.origin <> 'collector' then
    v_same := uid is not null and uid in (coalesce(n.created_by, '00000000-0000-0000-0000-000000000000'), coalesce(n.last_edited_by, '00000000-0000-0000-0000-000000000000'),
                                           coalesce(n.submitted_by, '00000000-0000-0000-0000-000000000000'));
    if v_same then
      if n.origin <> 'office' or not b.self_publish then raise exception 'a different person must publish this notice' using errcode = 'JK003', detail = 'self_approval'; end if;
      v_self := true;
    end if;
  end if;
  if n.origin = 'office' then
    v_cap := coalesce((select (value #>> '{}')::integer from app_settings where key = 'notice_daily_cap_per_body'), 20);
    if (select count(*) from notices where issuer_body_id = n.issuer_body_id and origin = 'office' and published_at > v_now - interval '24 hours' and id <> n.id) >= v_cap then
      raise exception 'this body reached its daily limit of notices' using errcode = 'JK003', detail = 'daily_cap';
    end if;
  end if;
  if n.memo_no is not null and exists (select 1 from notices o where o.issuer_body_id = n.issuer_body_id and o.memo_no = n.memo_no and o.id <> n.id
                                          and o.status in ('published','withdrawn') and o.id is distinct from n.correction_of and o.superseded_by is null) then
    raise exception 'a notice with this memo number is already published for this body' using errcode = 'JK003', detail = 'duplicate_memo';
  end if;
  if n.correction_of is not null then
    select * into v_old from notices where id = n.correction_of for update;
    if not found or v_old.status <> 'published' or v_old.superseded_by is not null then raise exception 'the notice that this corrects has changed' using errcode = 'JK003', detail = 'correction_target_changed'; end if;
  end if;
  n.expires_at := coalesce(n.expires_at, n.closes_at, v_now + make_interval(days => notice_expiry_days(n.kind)));
  update notices set status = 'published', published_at = v_now, approved_by = uid, self_published = v_self, expires_at = n.expires_at, hidden_from = null,
         summary_source = coalesce(n.summary_source, case when n.ai_run_id is not null then 'ai_draft_reviewed' else 'human' end),
         review_note = nullif(btrim(coalesce(p_note, '')), ''), updated_at = v_now
   where id = n.id returning * into n;
  if n.correction_of is not null then update notices set superseded_by = n.id, updated_at = v_now where id = n.correction_of; end if;
  perform audit_write('notice.publish', 'notice', n.ref, jsonb_build_object('status', v_prior), jsonb_build_object('status', 'published'),
                      jsonb_build_object('origin', n.origin, 'kind', n.kind, 'self_published', v_self, 'body', b.slug, 'correction_of', n.correction_of));
  return n;
exception when unique_violation then raise exception 'this official page is already a notice' using errcode = 'JK003', detail = 'duplicate_source';
end $$;

-- 6. The office: draft, submit, return, publish, withdraw, correct ---------------------------------------------------------------------------------------------
-- Create (p_ref null, p_body = the slug of the issuing body) or change a draft. Offices draft for their own body; an administrator changes a draft they typed from a link.
create or replace function notice_save_draft(p_ref text, p_body text, p_fields jsonb default '{}'::jsonb, p_areas jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; b gov_bodies%rowtype; uid uuid := auth.uid(); v_created boolean := false;
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  p_fields := coalesce(p_fields, '{}'::jsonb);
  if jsonb_typeof(p_fields) <> 'object' then raise exception 'fields' using errcode = 'JK002', detail = 'fields'; end if;
  if p_ref is null then
    select * into b from gov_bodies where slug = p_body;
    if not found then raise exception 'body not found' using errcode = 'JK404'; end if;
    if not gov_can(b.id, 'draft') then raise exception 'not allowed' using errcode = '42501'; end if;
    if (select count(*) from notices where issuer_body_id = b.id and status in ('draft','submitted')) >= 100 then
      raise exception 'too many open drafts for this body' using errcode = 'JK003', detail = 'draft_limit';
    end if;
    insert into notices (origin, status, issuer_body_id, created_by, last_edited_by) values ('office', 'draft', b.id, uid, uid) returning * into n;
    v_created := true;
  else
    n := notice_lock(p_ref);
    if n.origin = 'office' then
      if not gov_can(n.issuer_body_id, 'draft') then raise exception 'not allowed' using errcode = '42501'; end if;
    elsif n.origin = 'admin' then
      if not is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
    else
      raise exception 'a collected notice is changed through its review' using errcode = 'JK001';
    end if;
    if n.status <> 'draft' then raise exception 'only a draft can be changed' using errcode = 'JK001'; end if;
  end if;
  n := notice_apply(n, p_fields);
  perform notice_write(n);
  if p_areas is not null then perform notice_set_areas(n.id, n.scope_level, p_areas); end if;
  perform audit_write(case when v_created then 'notice.create' else 'notice.update' end, 'notice', n.ref, null, null, jsonb_build_object('origin', n.origin, 'kind', n.kind));
  select * into n from notices where id = n.id;
  return notice_brief(n);
end $$;

create or replace function notice_submit(p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; uid uuid := auth.uid(); v_missing text;
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  if n.origin <> 'office' then raise exception 'only an office post is submitted' using errcode = 'JK001'; end if;
  if not gov_can(n.issuer_body_id, 'submit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if n.status <> 'draft' then raise exception 'only a draft can be submitted' using errcode = 'JK001'; end if;
  v_missing := notice_missing(n);
  if v_missing is not null then raise exception 'the notice is not complete: %', v_missing using errcode = 'JK002', detail = v_missing; end if;
  update notices set status = 'submitted', submitted_by = uid, submitted_at = now(), review_note = null, updated_at = now() where id = n.id returning * into n;
  perform audit_write('notice.submit', 'notice', n.ref, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'submitted'));
  return notice_brief(n);
end $$;

create or replace function notice_return(p_ref text, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; uid uuid := auth.uid(); v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  if n.origin <> 'office' then raise exception 'only an office post is returned' using errcode = 'JK001'; end if;
  if not gov_can(n.issuer_body_id, 'return') then raise exception 'not allowed' using errcode = '42501'; end if;
  if n.status <> 'submitted' then raise exception 'only a submitted notice can be returned' using errcode = 'JK001'; end if;
  if v_note is null or char_length(v_note) < 5 then raise exception 'a note is needed' using errcode = 'JK002', detail = 'note'; end if;
  v_note := notice_txt(v_note, 500, 'note');
  update notices set status = 'draft', review_note = v_note, reviewed_by = uid, updated_at = now() where id = n.id returning * into n;
  perform audit_write('notice.return', 'notice', n.ref, jsonb_build_object('status', 'submitted'), jsonb_build_object('status', 'draft'), jsonb_build_object('note_length', char_length(v_note)));
  return notice_brief(n);
end $$;

-- Publish. An office post: an approver of the body, from `submitted` (a different person than the writers) or from `draft` where the body may self-publish.
-- An admin-typed notice: a different administrator or moderator, from `draft`. A collected item is reviewed through notice_review_collected instead.
create or replace function notice_publish(p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; uid uuid := auth.uid(); b gov_bodies%rowtype;
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  if n.origin = 'collector' then raise exception 'a collected notice is published through its review' using errcode = 'JK001'; end if;
  if n.origin = 'office' then
    if not gov_can(n.issuer_body_id, 'publish') then
      if gov_can_explain(n.issuer_body_id, 'publish') = 'mfa_required' then raise exception 'mfa_required' using errcode = '42501', detail = 'mfa_required'; end if;
      raise exception 'not allowed' using errcode = '42501';
    end if;
    select * into b from gov_bodies where id = n.issuer_body_id;
    if n.status = 'draft' and not b.self_publish then raise exception 'submit the notice first: this body does not publish its own drafts' using errcode = 'JK003', detail = 'self_publish_not_allowed'; end if;
    if n.status not in ('draft','submitted') then raise exception 'this notice cannot be published from its status' using errcode = 'JK001'; end if;
  else
    if not notice_is_reviewer() then raise exception 'not allowed' using errcode = '42501'; end if;
    if not gov_mfa_ok() then raise exception 'mfa_required' using errcode = '42501', detail = 'mfa_required'; end if;
    if n.status <> 'draft' then raise exception 'this notice cannot be published from its status' using errcode = 'JK001'; end if;
  end if;
  n := notice_publish_core(n);
  return notice_brief(n);
end $$;

create or replace function notice_withdraw(p_ref text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; uid uuid := auth.uid(); v_reason text;
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  -- a body withdraws its own notice; administrators and moderators withdraw a notice that no body's account wrote (collected or typed from a link)
  if not (gov_can(n.issuer_body_id, 'withdraw') or (n.origin in ('collector','admin') and notice_is_reviewer() and gov_mfa_ok())) then
    if n.issuer_body_id is not null and gov_can_explain(n.issuer_body_id, 'withdraw') = 'mfa_required' then raise exception 'mfa_required' using errcode = '42501', detail = 'mfa_required'; end if;
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if n.status <> 'published' then raise exception 'only a published notice can be withdrawn' using errcode = 'JK001'; end if;
  if n.superseded_by is not null then raise exception 'a corrected notice cannot be withdrawn; withdraw the newer one' using errcode = 'JK001'; end if;
  v_reason := notice_txt(p_reason, 500, 'reason');
  if v_reason is null or char_length(v_reason) < 10 then raise exception 'a public reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
  update notices set status = 'withdrawn', withdraw_reason = v_reason, withdrawn_by = uid, withdrawn_at = now(), updated_at = now() where id = n.id returning * into n;
  perform audit_write('notice.withdraw', 'notice', n.ref, jsonb_build_object('status', 'published'), jsonb_build_object('status', 'withdrawn'), jsonb_build_object('reason', v_reason));
  return notice_brief(n);
end $$;

-- Correct: a new draft that starts as a copy and says what changed. Publishing the draft marks this notice as superseded. One open correction at a time.
create or replace function notice_correct(p_ref text, p_note text, p_fields jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; c notices%rowtype; uid uuid := auth.uid(); v_note text;
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  if not gov_can(n.issuer_body_id, 'correct') then
    if n.issuer_body_id is not null and gov_can_explain(n.issuer_body_id, 'correct') = 'mfa_required' then raise exception 'mfa_required' using errcode = '42501', detail = 'mfa_required'; end if;
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if n.status <> 'published' or n.superseded_by is not null then raise exception 'only a published, current notice can be corrected' using errcode = 'JK001'; end if;
  v_note := notice_txt(p_note, 500, 'note');
  if v_note is null or char_length(v_note) < 5 then raise exception 'say what changed' using errcode = 'JK002', detail = 'note'; end if;
  p_fields := coalesce(p_fields, '{}'::jsonb);
  insert into notices (origin, status, issuer_body_id, kind, topics, title_bn, title_en, summary_bn, summary_en, body_bn, body_en, memo_no, issued_on, closes_at, closing_note,
                       scope_level, source_url, source_hash, source_checked_at, is_urgent, correction_of, correction_note, created_by, last_edited_by, is_demo, country_code)
  values ('office', 'draft', n.issuer_body_id, n.kind, n.topics, n.title_bn, n.title_en, n.summary_bn, n.summary_en, n.body_bn, n.body_en, n.memo_no, n.issued_on, n.closes_at, n.closing_note,
          n.scope_level, n.source_url, n.source_hash, n.source_checked_at, n.is_urgent, n.id, v_note, uid, uid, n.is_demo, n.country_code)
  returning * into c;
  insert into notice_areas (notice_id, admin_unit_id, constituency_id) select c.id, admin_unit_id, constituency_id from notice_areas where notice_id = n.id;
  insert into notice_files (notice_id, kind, url, storage_path, mime_type, bytes, sha256, scan_status, title, created_by)
    select c.id, kind, url, storage_path, mime_type, bytes, sha256, scan_status, title, uid from notice_files where notice_id = n.id;
  c := notice_apply(c, p_fields);
  perform notice_write(c);
  perform audit_write('notice.correct', 'notice', n.ref, null, jsonb_build_object('correction', c.ref), jsonb_build_object('note_length', char_length(v_note)));
  select * into c from notices where id = c.id;
  return notice_brief(c);
exception when unique_violation then raise exception 'a correction of this notice is already open' using errcode = 'JK003', detail = 'correction_open';
end $$;

-- 7. Moderation and review: hide, unhide, collected items, notices typed from a link -------------------------------------------------------------------------
create or replace function notice_hide(p_ref text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; uid uuid := auth.uid(); v_reason text;
begin
  if not notice_is_reviewer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not gov_mfa_ok() then raise exception 'mfa_required' using errcode = '42501', detail = 'mfa_required'; end if;
  n := notice_lock(p_ref);
  if n.status not in ('published','withdrawn') then raise exception 'only a published or withdrawn notice can be hidden' using errcode = 'JK001'; end if;
  v_reason := notice_txt(p_reason, 500, 'reason');
  if v_reason is null or char_length(v_reason) < 10 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
  update notices set status = 'hidden', hidden_from = n.status, hidden_by = uid, hidden_at = now(), hidden_reason = v_reason, updated_at = now() where id = n.id returning * into n;
  perform audit_write('notice.hide', 'notice', n.ref, jsonb_build_object('status', n.hidden_from), jsonb_build_object('status', 'hidden'), jsonb_build_object('reason', v_reason));
  return notice_brief(n);
end $$;

-- Unhiding is for administrators only. The notice goes back to what it was before it was hidden.
create or replace function notice_unhide(p_ref text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; v_reason text; v_back text;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if not gov_mfa_ok() then raise exception 'mfa_required' using errcode = '42501', detail = 'mfa_required'; end if;
  n := notice_lock(p_ref);
  if n.status <> 'hidden' then raise exception 'the notice is not hidden' using errcode = 'JK001'; end if;
  v_reason := notice_txt(p_reason, 500, 'reason');
  if v_reason is null or char_length(v_reason) < 10 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
  v_back := coalesce(n.hidden_from, 'published');
  update notices set status = v_back, hidden_from = null, hidden_by = null, hidden_at = null, hidden_reason = null, updated_at = now() where id = n.id returning * into n;
  perform audit_write('notice.unhide', 'notice', n.ref, jsonb_build_object('status', 'hidden'), jsonb_build_object('status', v_back), jsonb_build_object('reason', v_reason));
  return notice_brief(n);
end $$;

-- Review of a collected item (administrators and moderators): approve (with the corrections the reviewer makes), reject (a reason), or duplicate (of another notice).
-- The issuer is given as the slug of a verified body. Nothing the collector found is public until this approval.
create or replace function notice_review_collected(p_ref text, p_decision text, p_note text default null, p_duplicate_of text default null,
                                                   p_changes jsonb default '{}'::jsonb, p_areas jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; t notices%rowtype; uid uuid := auth.uid(); v_note text := notice_txt(p_note, 500, 'note'); v_canon text;
begin
  if not notice_is_reviewer() then raise exception 'not allowed' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  if n.status <> 'collected' then raise exception 'only a collected notice is reviewed' using errcode = 'JK001'; end if;
  p_changes := coalesce(p_changes, '{}'::jsonb);
  if p_decision = 'approve' then
    if not gov_mfa_ok() then raise exception 'mfa_required' using errcode = '42501', detail = 'mfa_required'; end if;
    if p_changes ? 'issuer' then n.issuer_body_id := notice_issuer_id(p_changes ->> 'issuer'); end if;
    n := notice_apply(n, p_changes - 'issuer');
    perform notice_write(n);
    if p_areas is not null then perform notice_set_areas(n.id, n.scope_level, p_areas); end if;
    n := notice_publish_core(n, v_note);
    perform audit_write('notice.review_approve', 'notice', n.ref, jsonb_build_object('status', 'collected'), jsonb_build_object('status', 'published'));
  elsif p_decision = 'reject' then
    if v_note is null or char_length(v_note) < 5 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'note'; end if;
    update notices set status = 'rejected', review_note = v_note, reviewed_by = uid, updated_at = now() where id = n.id returning * into n;
    perform audit_write('notice.review_reject', 'notice', n.ref, jsonb_build_object('status', 'collected'), jsonb_build_object('status', 'rejected'), jsonb_build_object('reason', v_note));
  elsif p_decision = 'duplicate' then
    select * into t from notices where ref = p_duplicate_of;
    if not found or t.id = n.id then raise exception 'the notice this duplicates was not found' using errcode = 'JK002', detail = 'duplicate_of'; end if;
    update notices set status = 'rejected', duplicate_of = t.id, review_note = v_note, reviewed_by = uid, updated_at = now() where id = n.id returning * into n;
    -- the same notice on another official site is remembered on the one we keep
    v_canon := notice_canonical_url(n.source_url);
    if v_canon is not null and notice_url_hash(n.source_url) is distinct from t.source_hash then
      insert into notice_sources (notice_id, url, canonical_url, url_hash, added_by) values (t.id, n.source_url, v_canon, notice_url_hash(n.source_url), uid) on conflict (url_hash) do nothing;
    end if;
    perform audit_write('notice.review_duplicate', 'notice', n.ref, jsonb_build_object('status', 'collected'), jsonb_build_object('status', 'rejected'), jsonb_build_object('duplicate_of', t.ref));
  else
    raise exception 'decision' using errcode = 'JK002', detail = 'decision';
  end if;
  return notice_brief(n);
end $$;

-- An administrator types a notice from an official page that cannot be collected (robots.txt, a licence). A person read the page; the link and the date are kept.
-- A DIFFERENT administrator or moderator publishes it (notice_publish).
create or replace function notice_from_link(p_issuer text, p_source_url text, p_fields jsonb default '{}'::jsonb, p_areas jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; uid uuid := auth.uid(); v_hash text; v_issuer uuid; v_url text;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  v_issuer := notice_issuer_id(p_issuer);
  p_fields := coalesce(p_fields, '{}'::jsonb);
  if jsonb_typeof(p_fields) <> 'object' then raise exception 'fields' using errcode = 'JK002', detail = 'fields'; end if;
  if nullif(btrim(coalesce(p_source_url, '')), '') is null then raise exception 'a source link is required' using errcode = 'JK002', detail = 'source_url'; end if;
  v_url := btrim(p_source_url);
  if char_length(v_url) > 500 or v_url !~ '^https://[^[:space:]]+$' then raise exception 'source_url' using errcode = 'JK002', detail = 'source_url'; end if;
  if not notice_domain_ok(v_url) then raise exception 'the link is not on an official domain' using errcode = 'JK002', detail = 'source_domain'; end if;
  v_hash := notice_url_hash(v_url);
  if exists (select 1 from notices where source_hash = v_hash and status <> 'rejected' and correction_of is null) or exists (select 1 from notice_sources where url_hash = v_hash) then
    raise exception 'this official page is already a notice' using errcode = 'JK003', detail = 'duplicate_source';
  end if;
  insert into notices (origin, status, issuer_body_id, created_by, last_edited_by, source_url, source_hash, source_checked_at)
  values ('admin', 'draft', v_issuer, uid, uid, v_url, v_hash, current_date) returning * into n;
  n := notice_apply(n, p_fields - 'source_url');
  perform notice_write(n);
  if p_areas is not null then perform notice_set_areas(n.id, n.scope_level, p_areas); end if;
  perform audit_write('notice.from_link', 'notice', n.ref, null, null, jsonb_build_object('kind', n.kind));
  select * into n from notices where id = n.id;
  return notice_brief(n);
exception when check_violation then raise exception 'invalid notice' using errcode = 'JK002', detail = 'notice';
end $$;

-- Service only (the AI draft of NT-C2): the draft summary and the checks for a collected item. It never publishes and never changes the state.
create or replace function notice_set_ai_draft(p_ref text, p_run uuid, p_fields jsonb, p_flags jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype;
begin
  n := notice_lock(p_ref);
  if n.status <> 'collected' then raise exception 'only a collected notice gets an AI draft' using errcode = 'JK001'; end if;
  if p_flags is null or jsonb_typeof(p_flags) <> 'array' then raise exception 'flags' using errcode = 'JK002', detail = 'flags'; end if;
  n := notice_apply(n, coalesce(p_fields, '{}'::jsonb) - 'is_urgent' - 'issuer');
  update notices set kind = n.kind, topics = n.topics, title_bn = n.title_bn, title_en = n.title_en, summary_bn = n.summary_bn, summary_en = n.summary_en,
         issued_on = n.issued_on, closes_at = n.closes_at, closing_note = n.closing_note, memo_no = n.memo_no, scope_level = n.scope_level,
         ai_run_id = p_run, ai_flags = p_flags, summary_source = null, updated_at = now()
   where id = n.id;
  perform audit_write('notice.ai_draft', 'notice', n.ref, null, null, jsonb_build_object('flags', jsonb_array_length(p_flags)));
  return jsonb_build_object('ref', n.ref, 'status', n.status);
end $$;

-- Likely duplicates of a notice, for the reviewer: the same page (our notices or their other sources), the same memo number for the same body, or the same title.
create or replace function notice_possible_duplicates(p_ref text) returns table (ref text, status text, reason text)
language plpgsql stable security definer set search_path = public as $$
declare n notices%rowtype;
begin
  select * into n from notices where notices.ref = p_ref;
  if not found then raise exception 'notice not found' using errcode = 'JK404'; end if;
  if not (notice_is_reviewer() or gov_can(n.issuer_body_id, 'view')) then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select o.ref, o.status, 'same_page'::text from notices o where o.id <> n.id and n.source_hash is not null and o.source_hash = n.source_hash and o.status <> 'rejected'
    union
    select o.ref, o.status, 'same_page_other_source'::text from notice_sources s join notices o on o.id = s.notice_id where o.id <> n.id and n.source_hash is not null and s.url_hash = n.source_hash
    union
    select o.ref, o.status, 'same_memo'::text from notices o where o.id <> n.id and n.memo_no is not null and o.memo_no = n.memo_no and o.issuer_body_id is not distinct from n.issuer_body_id and o.status <> 'rejected'
    union
    select o.ref, o.status, 'same_title'::text from notices o where o.id <> n.id and n.title_bn is not null and lower(o.title_bn) = lower(n.title_bn)
       and o.issuer_body_id is not distinct from n.issuer_body_id and o.status <> 'rejected' and o.created_at > now() - interval '60 days';
end $$;

-- 8. Files -----------------------------------------------------------------------------------------------------------------------------------------------------
-- May the caller change the attachments of this notice now? An office post while it is a draft; a typed notice (administrator) while it is a draft; a collected item (reviewers).
create or replace function notice_files_allowed(n notices) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when n.origin = 'office' then n.status = 'draft' and gov_can(n.issuer_body_id, 'draft')
    when n.origin = 'admin' then n.status = 'draft' and is_admin()
    else n.status = 'collected' and notice_is_reviewer() end $$;

-- Add an attachment: an official link, or a file the server already stored in notice-files (it checked the bytes, scanned them and computed the hash).
create or replace function notice_file_add(p_ref text, p_kind text, p_url text default null, p_storage_path text default null, p_mime text default null,
                                           p_bytes integer default null, p_sha256 text default null, p_title text default null, p_scan text default 'not_scanned') returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; uid uuid := auth.uid(); f notice_files%rowtype; v_title text := notice_txt(p_title, 200, 'title');
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  if not notice_files_allowed(n) then raise exception 'files cannot be changed now' using errcode = '42501'; end if;
  if (select count(*) from notice_files where notice_id = n.id) >= 10 then raise exception 'at most 10 files' using errcode = 'JK003', detail = 'file_limit'; end if;
  if p_kind = 'link' then
    if p_url is null or p_url !~ '^https://[^[:space:]]+$' or char_length(p_url) > 500 then raise exception 'url' using errcode = 'JK002', detail = 'url'; end if;
    if not notice_domain_ok(p_url) then raise exception 'the link is not on an official domain' using errcode = 'JK002', detail = 'source_domain'; end if;
    insert into notice_files (notice_id, kind, url, title, created_by) values (n.id, 'link', btrim(p_url), v_title, uid) returning * into f;
  elsif p_kind = 'upload' then
    if p_storage_path is null or p_storage_path !~ ('^' || n.id::text || '/[0-9a-f-]{36}\.(pdf|jpg|png)$') then raise exception 'storage_path' using errcode = 'JK002', detail = 'storage_path'; end if;
    if p_scan not in ('clean','not_scanned') then raise exception 'scan' using errcode = 'JK002', detail = 'scan'; end if;
    insert into notice_files (notice_id, kind, storage_path, mime_type, bytes, sha256, scan_status, title, created_by) values (n.id, 'upload', p_storage_path, p_mime, p_bytes, p_sha256, p_scan, v_title, uid) returning * into f;
  else
    raise exception 'kind' using errcode = 'JK002', detail = 'kind';
  end if;
  perform audit_write('notice.file_add', 'notice', n.ref, null, null, jsonb_build_object('kind', p_kind));
  return jsonb_build_object('id', f.id, 'kind', f.kind);
exception
  when unique_violation then raise exception 'this file is already attached' using errcode = 'JK003', detail = 'duplicate_file';
  when check_violation then raise exception 'invalid file' using errcode = 'JK002', detail = 'file';
end $$;

-- Remove an attachment. `delete_path` is set when no other notice (a correction draft copies the rows) still uses the stored file, so the server may delete the object.
create or replace function notice_file_remove(p_ref text, p_file uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n notices%rowtype; f notice_files%rowtype; v_delete text;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  n := notice_lock(p_ref);
  if not notice_files_allowed(n) then raise exception 'files cannot be changed now' using errcode = '42501'; end if;
  select * into f from notice_files where id = p_file and notice_id = n.id for update;
  if not found then raise exception 'file not found' using errcode = 'JK404'; end if;
  delete from notice_files where id = f.id;
  if f.kind = 'upload' and not exists (select 1 from notice_files where storage_path = f.storage_path) then v_delete := f.storage_path; end if;
  perform audit_write('notice.file_remove', 'notice', n.ref, null, null, jsonb_build_object('kind', f.kind));
  return jsonb_build_object('id', f.id, 'delete_path', v_delete);
end $$;

-- 9. Who can call what --------------------------------------------------------------------------------------------------------------------------------------
revoke all on function notice_canonical_url(text), notice_url_hash(text), notice_txt(text, integer, text), notice_expiry_days(text), notice_is_reviewer(), notice_issuer_id(text),
               notice_apply(notices, jsonb), notice_write(notices), notice_set_areas(uuid, text, jsonb), notice_missing(notices), notice_brief(notices), notice_lock(text),
               notice_publish_core(notices, text), notice_files_allowed(notices)
  from public, anon, authenticated;
revoke all on function notice_domain_ok(text), notice_source_suffixes(), notice_domain_set(text, text, boolean),
               notice_save_draft(text, text, jsonb, jsonb), notice_submit(text), notice_return(text, text), notice_publish(text), notice_withdraw(text, text), notice_correct(text, text, jsonb),
               notice_hide(text, text), notice_unhide(text, text), notice_review_collected(text, text, text, text, jsonb, jsonb), notice_from_link(text, text, jsonb, jsonb),
               notice_possible_duplicates(text), notice_file_add(text, text, text, text, text, integer, text, text, text), notice_file_remove(text, uuid)
  from public, anon;
grant execute on function notice_domain_ok(text), notice_source_suffixes(), notice_domain_set(text, text, boolean),
               notice_save_draft(text, text, jsonb, jsonb), notice_submit(text), notice_return(text, text), notice_publish(text), notice_withdraw(text, text), notice_correct(text, text, jsonb),
               notice_hide(text, text), notice_unhide(text, text), notice_review_collected(text, text, text, text, jsonb, jsonb), notice_from_link(text, text, jsonb, jsonb),
               notice_possible_duplicates(text), notice_file_add(text, text, text, text, text, integer, text, text, text), notice_file_remove(text, uuid)
  to authenticated;
-- Service only.
revoke all on function notice_set_ai_draft(text, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function notice_set_ai_draft(text, uuid, jsonb, jsonb) to service_role;
