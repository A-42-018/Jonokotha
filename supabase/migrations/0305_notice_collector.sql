-- NT-C1 (notices track): the collector. Official pages are registered as ingestion sources of the kinds gov_*; what a parser reads on them is STAGED as
-- notices with status 'collected', which nobody outside the administrators and moderators can see until one of them approves it (notice_review_collected,
-- 0304). Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0006 (is_admin), 0010 (audit_write), 0031 (feature_flags), 0060 (ingestion_*; is_service), 0302 (gov_bodies) and 0304 (notices, notice_domain_ok,
-- notice_url_hash, notice_canonical_url, notice_issuer_id). Every statement can be re-run safely.
--
-- This file registers NO source: a person first reads the licence and robots.txt on the live site.
-- Rules the database itself enforces:
--   * A gov_* source has a parser and an https address on an allowlisted official domain; the four notice kinds also name a VERIFIED issuing body.
--   * Nothing is collected while the flag notice_collector is off (it starts off): due notice sources are not listed and staging is refused.
--   * Only the service role stages. The same page (canonical link), the same memo number of the same body, or the same attachment file is never a second
--     notice: it is recorded in notice_sources or skipped. A rejected item is not collected again.
--   * A collected item keeps no page text: a title, the link, the number and dates the page states, and links to attachments.
--   * A title with an e-mail address or a mobile number is not stored.

-- 1. Source kinds and columns -----------------------------------------------------------------------------------------------------------------------------
-- The current list is read from the constraint as it stands, so kinds added by other tracks are kept.
do $$
declare d text; v text[]; k text;
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conrelid = 'ingestion_sources'::regclass and conname = 'ingestion_sources_kind_check';
  if d is not null then
    select array_agg(m[1]) into v from regexp_matches(d, '''([a-z_]+)''', 'g') as m;
  end if;
  if v is null then v := array['boundaries','representatives','osm','service_directory','helpline','grs_link','other']; end if;
  foreach k in array array['gov_notices','gov_tenders','gov_jobs','gov_gazette','gov_projects'] loop
    if not (k = any (v)) then v := array_append(v, k); end if;
  end loop;
  alter table ingestion_sources drop constraint if exists ingestion_sources_kind_check;
  execute format('alter table ingestion_sources add constraint ingestion_sources_kind_check check (kind in (%s))',
                 (select string_agg(quote_literal(x), ',') from unnest(v) as x));
end $$;

alter table ingestion_sources add column if not exists parser text check (parser is null or parser in ('npf_notice_table','rss','atom','link_list_pdf','json_list','ckan'));
alter table ingestion_sources add column if not exists issuer_body_id uuid references gov_bodies on delete set null;
alter table ingestion_sources add column if not exists default_kind text check (default_kind is null or default_kind in ('notice','press_release','gazette','circular','order',
  'job_circular','tender','awareness','admission_scholarship','auction','public_hearing','event','result','service_change','emergency'));
alter table ingestion_sources add column if not exists priority smallint not null default 5 check (priority between 1 and 9);       -- 1 runs first
alter table ingestion_sources add column if not exists max_new_per_run integer not null default 20 check (max_new_per_run between 1 and 100);
alter table ingestion_sources add column if not exists fetch_detail boolean not null default false;                                -- also read each new notice's own page
alter table ingestion_sources drop constraint if exists ingestion_sources_gov_parser;
alter table ingestion_sources add constraint ingestion_sources_gov_parser check (left(kind, 4) <> 'gov_' or parser is not null);

-- The address of a gov_* source is on an official domain, however the row is written.
create or replace function ingestion_sources_gov_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if left(new.kind, 4) = 'gov_' and not notice_domain_ok(new.url) then
    raise exception 'the address is not on an official domain' using errcode = 'JK002', detail = 'source_domain';
  end if;
  return new;
end $$;
revoke all on function ingestion_sources_gov_guard() from public, anon, authenticated;
drop trigger if exists ingestion_sources_gov_guard on ingestion_sources;
create trigger ingestion_sources_gov_guard before insert or update of url, kind on ingestion_sources for each row execute function ingestion_sources_gov_guard();

create index if not exists notices_source_hash_idx on notices (source_hash) where source_hash is not null;
create index if not exists notice_files_sha_idx on notice_files (sha256) where sha256 is not null;

-- 2. Flag --------------------------------------------------------------------------------------------------------------------------------------------------
insert into feature_flags (key, enabled, data_status, description) values
  ('notice_collector', false, 'planned', 'Hourly collection of official notice pages into the review queue (switch on after the first source is checked)')
on conflict (key) do nothing;

-- 3. Registering a collector source (an overload: p_parser and p_issuer have no default, so a call with six arguments or fewer still means 0060's) -----------------------------
create or replace function register_ingestion_source(p_key text, p_name text, p_kind text, p_url text, p_license text, p_parser text, p_issuer text,
  p_attribution text default null, p_refresh_hours integer default 24, p_min_interval_ms integer default 5000, p_max_bytes integer default 5242880,
  p_is_demo boolean default false, p_default_kind text default null, p_priority integer default 5, p_max_new integer default 20, p_fetch_detail boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid; v_issuer uuid;
begin
  if not (is_admin() or is_service()) then raise exception 'administrators only' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('gov_notices','gov_tenders','gov_jobs','gov_gazette','gov_projects') then raise exception 'kind' using errcode = 'JK002', detail = 'kind'; end if;
  if p_parser is null then raise exception 'parser' using errcode = 'JK002', detail = 'parser'; end if;
  if p_url is null or not notice_domain_ok(p_url) then raise exception 'the address is not on an official domain' using errcode = 'JK002', detail = 'source_domain'; end if;
  if p_issuer is not null then v_issuer := notice_issuer_id(p_issuer);
  elsif p_kind <> 'gov_projects' then raise exception 'name the issuing body' using errcode = 'JK002', detail = 'issuer'; end if;
  insert into ingestion_sources (key, name, kind, url, license, attribution, refresh_hours, min_interval_ms, max_bytes, is_demo, parser, issuer_body_id, default_kind,
                                 priority, max_new_per_run, fetch_detail)
  values (p_key, p_name, p_kind, p_url, p_license, p_attribution, p_refresh_hours, p_min_interval_ms, p_max_bytes, p_is_demo, p_parser, v_issuer, p_default_kind,
          p_priority, p_max_new, p_fetch_detail)
  on conflict (key) do update set name = excluded.name, kind = excluded.kind, url = excluded.url, license = excluded.license, attribution = excluded.attribution,
    refresh_hours = excluded.refresh_hours, min_interval_ms = excluded.min_interval_ms, max_bytes = excluded.max_bytes, is_demo = excluded.is_demo, parser = excluded.parser,
    issuer_body_id = excluded.issuer_body_id, default_kind = excluded.default_kind, priority = excluded.priority, max_new_per_run = excluded.max_new_per_run,
    fetch_detail = excluded.fetch_detail,
    -- changing the address or the licence text voids the earlier licence check
    license_ok = case when ingestion_sources.url = excluded.url and ingestion_sources.license = excluded.license then ingestion_sources.license_ok else false end,
    enabled = case when ingestion_sources.url = excluded.url and ingestion_sources.license = excluded.license then ingestion_sources.enabled else false end
  returning id into sid;
  perform audit_write('ingestion.source_registered', 'ingestion_source', sid::text, null,
                      jsonb_build_object('key', p_key, 'url', p_url, 'license', p_license, 'parser', p_parser, 'issuer', p_issuer), '{}');
  return sid;
exception when check_violation then raise exception 'invalid source' using errcode = 'JK002', detail = 'source';
end $$;
revoke all on function register_ingestion_source(text, text, text, text, text, text, text, text, integer, integer, integer, boolean, text, integer, integer, boolean) from public, anon;
grant execute on function register_ingestion_source(text, text, text, text, text, text, text, text, integer, integer, integer, boolean, text, integer, integer, boolean) to authenticated, service_role;

-- 4. Due sources: now with the collector's columns, by priority. The return type changes, so the function is dropped first. ----------------------------------
drop function if exists ingest_due_sources();
create function ingest_due_sources() returns table (id uuid, key text, url text, kind text, license text, min_interval_ms integer, max_bytes integer, is_demo boolean,
  parser text, issuer_body_id uuid, default_kind text, priority integer, max_new_per_run integer, fetch_detail boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_service() or is_admin()) then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select s.id, s.key, s.url, s.kind, s.license, s.min_interval_ms, s.max_bytes, s.is_demo, s.parser, s.issuer_body_id, s.default_kind, s.priority::integer,
           s.max_new_per_run, s.fetch_detail
      from ingestion_sources s
     where s.enabled and s.license_ok and (s.last_run_at is null or s.last_run_at + make_interval(hours => s.refresh_hours) <= now())
       and (left(s.kind, 4) <> 'gov_' or notice_domain_ok(s.url))
       and (s.kind not in ('gov_notices','gov_tenders','gov_jobs','gov_gazette') or exists (select 1 from feature_flags f where f.key = 'notice_collector' and f.enabled))
     order by s.priority, s.last_run_at nulls first;
end $$;
revoke all on function ingest_due_sources() from public, anon;
grant execute on function ingest_due_sources() to authenticated, service_role;

-- 5. Staging -----------------------------------------------------------------------------------------------------------------------------------------------
-- Which of these links do we already have (as a notice in any state, or as another site of one)? Lets the collector skip them without a second visit.
create or replace function notice_known_urls(p_urls text[]) returns setof text
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_service() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_urls is null or cardinality(p_urls) > 500 then raise exception 'urls' using errcode = 'JK002', detail = 'urls'; end if;
  return query
    select x.link from unnest(p_urls) as x(link)
     where exists (select 1 from notices n where n.source_hash = notice_url_hash(x.link))
        or exists (select 1 from notice_sources o where o.url_hash = notice_url_hash(x.link));
end $$;

-- Items: [{url, title, memo_no, issued_on (YYYY-MM-DD), closes_at (instant), kind, attachments: [{url, title, mime, bytes, sha256}]}]. Called while the run is open.
create or replace function notice_stage_collected(p_run uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r ingestion_runs%rowtype; s ingestion_sources%rowtype; it jsonb; att jsonb; atts jsonb;
  v_url text; v_hash text; v_title text; v_memo text; v_issued date; v_closes timestamptz; v_kind text;
  v_other uuid; v_other_status text; v_payload jsonb; v_record uuid; v_notice uuid; v_ref text; v_att_url text; v_sha text; v_mime text; v_bytes integer;
  c_created integer := 0; c_merged integer := 0; c_dup integer := 0; c_invalid integer := 0; c_pii integer := 0; c_deferred integer := 0; v_refs text[] := '{}';
begin
  if not is_service() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from ingestion_runs where id = p_run and status = 'running';
  if not found then raise exception 'run not open' using errcode = 'JK003', detail = 'run_not_open'; end if;
  select * into s from ingestion_sources where id = r.source_id for update;
  if not (s.enabled and s.license_ok) or s.kind not in ('gov_notices','gov_tenders','gov_jobs','gov_gazette') then
    raise exception 'not a collector source' using errcode = 'JK003', detail = 'not_collector_source';
  end if;
  if not exists (select 1 from feature_flags f where f.key = 'notice_collector' and f.enabled) then
    raise exception 'the collector is switched off' using errcode = 'JK003', detail = 'collector_off';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then raise exception 'items' using errcode = 'JK002', detail = 'items'; end if;

  for it in select value from jsonb_array_elements(p_items) loop
    begin
      v_url := btrim(coalesce(it ->> 'url', ''));
      if char_length(v_url) > 500 or v_url !~ '^https://[^[:space:]]+$' or not notice_domain_ok(v_url) then c_invalid := c_invalid + 1; continue; end if;
      v_hash := notice_url_hash(v_url);
      if exists (select 1 from notices n where n.source_hash = v_hash) or exists (select 1 from notice_sources o where o.url_hash = v_hash) then
        c_dup := c_dup + 1; continue;
      end if;
      v_title := btrim(left(btrim(regexp_replace(coalesce(it ->> 'title', ''), '[[:cntrl:]]+', ' ', 'g')), 200));
      if char_length(v_title) < 3 or v_title ~ '<[A-Za-z/!?]' then c_invalid := c_invalid + 1; continue; end if;
      if v_title ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' or translate(v_title, '০১২৩৪৫৬৭৮৯', '0123456789') ~ '(\+?88)?01[3-9][0-9]{8}' then
        c_pii := c_pii + 1; continue;
      end if;
      v_memo := nullif(btrim(left(translate(coalesce(it ->> 'memo_no', ''), '০১২৩৪৫৬৭৮৯', '0123456789'), 100)), '');
      if v_memo ~ '<[A-Za-z/!?]' then v_memo := null; end if;
      v_issued := case when coalesce(it ->> 'issued_on', '') ~ '^\d{4}-\d{2}-\d{2}$' then (it ->> 'issued_on')::date end;
      if v_issued > current_date + 1 or v_issued < date '1990-01-01' then v_issued := null; end if;
      v_closes := case when coalesce(it ->> 'closes_at', '') ~ '^\d{4}-\d{2}-\d{2}T' then (it ->> 'closes_at')::timestamptz end;
      if v_closes is not null and v_issued is not null and v_closes::date < v_issued - 1 then v_closes := null; end if;
      atts := case when jsonb_typeof(it -> 'attachments') = 'array' then it -> 'attachments' else '[]'::jsonb end;

      -- the same notice somewhere else: the same memo number of the same body, or the very same attachment file
      v_other := null; v_other_status := null;
      if v_memo is not null and s.issuer_body_id is not null then
        select n.id, n.status into v_other, v_other_status from notices n
         where n.issuer_body_id = s.issuer_body_id and n.memo_no = v_memo and n.correction_of is null
         order by (n.status = 'rejected'), n.created_at limit 1;
      end if;
      if v_other is null then
        select n.id, n.status into v_other, v_other_status
          from jsonb_array_elements(atts) as a(value)
          join notice_files f on f.sha256 = a.value ->> 'sha256'
          join notices n on n.id = f.notice_id
         where n.issuer_body_id is not distinct from s.issuer_body_id
         order by (n.status = 'rejected'), n.created_at limit 1;
      end if;
      if v_other is not null then
        if v_other_status = 'rejected' then
          c_dup := c_dup + 1;
        else
          insert into notice_sources (notice_id, url, canonical_url, url_hash) values (v_other, v_url, notice_canonical_url(v_url), v_hash) on conflict (url_hash) do nothing;
          c_merged := c_merged + 1;
        end if;
        continue;
      end if;

      if c_created >= s.max_new_per_run then c_deferred := c_deferred + 1; continue; end if;

      v_kind := coalesce(nullif(it ->> 'kind', ''), s.default_kind,
                         case s.kind when 'gov_tenders' then 'tender' when 'gov_jobs' then 'job_circular' when 'gov_gazette' then 'gazette' else 'notice' end);
      if v_kind not in ('notice','press_release','gazette','circular','order','job_circular','tender','awareness','admission_scholarship','auction','public_hearing','event','result','service_change','emergency') then
        v_kind := 'notice';
      end if;
      -- lineage: what was read, from which source and run
      v_payload := jsonb_build_object('source_url', v_url, 'title', v_title, 'memo_no', v_memo, 'issued_on', v_issued);
      insert into ingestion_records (source_id, run_id, record_key, payload, payload_hash, status, is_demo)
      values (s.id, r.id, v_hash, v_payload, encode(extensions.digest(v_payload::text, 'sha256'), 'hex'), 'applied', r.is_demo)
      on conflict (source_id, record_key, payload_hash) do update set run_id = excluded.run_id
      returning id into v_record;
      insert into notices (origin, status, issuer_body_id, kind, title_bn, title_en, memo_no, issued_on, closes_at, source_url, source_hash, source_checked_at,
                           ingestion_record_id, is_demo)
      values ('collector', 'collected', s.issuer_body_id, v_kind,
              case when v_title ~ '[ঀ-৿]' then v_title end, case when v_title !~ '[ঀ-৿]' then v_title end,
              v_memo, v_issued, v_closes, v_url, v_hash, current_date, v_record, s.is_demo)
      returning id, ref into v_notice, v_ref;
      for att in select value from jsonb_array_elements(atts) limit 5 loop
        v_att_url := btrim(coalesce(att ->> 'url', ''));
        if char_length(v_att_url) > 500 or v_att_url !~ '^https://[^[:space:]]+$' or not notice_domain_ok(v_att_url) then continue; end if;
        v_sha := case when coalesce(att ->> 'sha256', '') ~ '^[0-9a-f]{64}$' then att ->> 'sha256' end;
        v_mime := case when att ->> 'mime' in ('application/pdf','image/jpeg','image/png') then att ->> 'mime' end;
        v_bytes := case when coalesce(att ->> 'bytes', '') ~ '^[0-9]{1,8}$' then (att ->> 'bytes')::integer end;
        if v_bytes < 1 or v_bytes > 10000000 then v_bytes := null; end if;
        insert into notice_files (notice_id, kind, url, mime_type, bytes, sha256, title)
        values (v_notice, 'link', v_att_url, v_mime, v_bytes, v_sha, nullif(btrim(left(regexp_replace(coalesce(att ->> 'title', ''), '[<>[:cntrl:]]+', ' ', 'g'), 200)), ''))
        on conflict do nothing;
      end loop;
      c_created := c_created + 1;
      v_refs := array_append(v_refs, v_ref);
    exception
      when unique_violation then c_dup := c_dup + 1;
      when check_violation or invalid_datetime_format or datetime_field_overflow or invalid_text_representation then c_invalid := c_invalid + 1;
    end;
  end loop;

  update ingestion_runs set records_staged = records_staged + c_created where id = r.id;
  perform audit_write('notice.collected', 'ingestion_source', s.id::text, null,
                      jsonb_build_object('created', c_created, 'merged', c_merged, 'duplicates', c_dup, 'invalid', c_invalid, 'deferred', c_deferred),
                      jsonb_build_object('key', s.key));
  return jsonb_build_object('created', c_created, 'merged', c_merged, 'duplicates', c_dup, 'invalid', c_invalid, 'rejected_personal_data', c_pii,
                            'deferred', c_deferred, 'refs', to_jsonb(v_refs));
end $$;

revoke all on function notice_known_urls(text[]), notice_stage_collected(uuid, jsonb) from public, anon, authenticated;
grant execute on function notice_known_urls(text[]), notice_stage_collected(uuid, jsonb) to service_role;
