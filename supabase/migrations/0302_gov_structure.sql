-- NT-G1 (notices track): the structure of government as data: bodies (ministries, divisions, departments, local bodies), the people who hold the top
-- offices, the map from complaint categories to bodies, and the link from an agency to its body.
-- Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0004 (agencies, issue_categories, representatives), 0010 (audit_write), 0033 (admin_units) and is_admin() / is_moderator().
-- Every statement can be re-run safely.
--
-- Rules that the database itself enforces (not only the screens):
--   * Nothing is public until a DIFFERENT person has verified it: a body is verified by someone other than its creator, an office holder is published by
--     someone other than its creator (JK003 self_verification / self_review). A check constraint backs this up.
--   * Every body and every office holder carries a source link and the date the source was checked.
--   * Changing the content of a verified body, or of a published holder, sends it back to draft: what the public sees was always checked.
--   * There is NO seed of people. Office holders are entered one by one through the admin screen, each with its own source.
--   * Writes happen only through the functions below (audited); no table grants any write to anon or authenticated.

-- Bodies ----------------------------------------------------------------------------------------------------------------------------------------------
create table if not exists gov_bodies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  country_code text not null default 'BD' check (country_code ~ '^[A-Z]{2}$'),
  kind text not null check (kind in ('ministry','division','department','directorate','agency','authority','commission','constitutional_body','city_corporation','pourashava',
                                      'upazila_parishad','union_parishad','zila_parishad','district_administration','upazila_administration','field_office','other')),
  level text not null check (level in ('national','division','district','upazila','city','union')),
  parent_id uuid references gov_bodies on delete restrict,
  admin_unit_id uuid references admin_units on delete set null,
  name_bn text not null check (char_length(btrim(name_bn)) between 2 and 200),
  name_en text not null check (char_length(btrim(name_en)) between 2 and 200),
  short_name text check (short_name is null or char_length(short_name) between 1 and 40),
  website_url text check (website_url is null or (website_url ~ '^https://[^[:space:]]+$' and char_length(website_url) <= 500)),
  notice_board_url text check (notice_board_url is null or (notice_board_url ~ '^https://[^[:space:]]+$' and char_length(notice_board_url) <= 500)),
  official_domains text[] not null default '{}' check (cardinality(official_domains) <= 20),
  source_url text check (source_url is null or (source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 500)),
  source_checked_at date,
  status text not null default 'draft' check (status in ('draft','verified','inactive')),
  created_by uuid references profiles on delete set null,
  verified_by uuid references profiles on delete set null,
  verified_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 500),
  self_publish boolean not null default false,          -- used by NT-G2 (publisher accounts); nothing here reads it
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'verified' or (verified_by is not null and verified_at is not null and source_url is not null and source_checked_at is not null)),
  check (verified_by is null or created_by is null or verified_by <> created_by)
);
create index if not exists gov_bodies_parent_idx on gov_bodies (parent_id);
create index if not exists gov_bodies_scope_idx on gov_bodies (country_code, status, kind);
create index if not exists gov_bodies_unit_idx on gov_bodies (admin_unit_id) where admin_unit_id is not null;

-- Office holders --------------------------------------------------------------------------------------------------------------------------------------
create table if not exists gov_office_holders (
  id uuid primary key default gen_random_uuid(),
  gov_body_id uuid not null references gov_bodies on delete restrict,
  name_bn text not null check (char_length(btrim(name_bn)) between 2 and 200),
  name_en text not null check (char_length(btrim(name_en)) between 2 and 200),
  title text not null check (title in ('minister','state_minister','deputy_minister','adviser','head_of_government')),
  portfolio_note text check (portfolio_note is null or char_length(portfolio_note) <= 300),
  representative_id uuid references representatives on delete set null,   -- a linked MP: the only photo ever shown is that MP's existing, licensed one
  term_start date not null,
  term_end date,
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 500),
  source_checked_at date not null,
  status text not null default 'draft' check (status in ('draft','published','ended','withdrawn')),
  created_by uuid references profiles on delete set null,
  reviewed_by uuid references profiles on delete set null,
  published_at timestamptz,
  ended_at timestamptz,
  withdraw_reason text check (withdraw_reason is null or char_length(withdraw_reason) <= 500),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (term_end is null or term_end >= term_start),
  check (status not in ('published','ended') or (reviewed_by is not null and published_at is not null)),
  check (status <> 'ended' or term_end is not null),
  check (reviewed_by is null or created_by is null or reviewed_by <> created_by)
);
create index if not exists gov_office_holders_body_idx on gov_office_holders (gov_body_id, status);
-- One current minister (and one head of government) per body: when the cabinet changes, the old term is ended first.
create unique index if not exists gov_one_current_minister on gov_office_holders (gov_body_id, title)
  where status = 'published' and term_end is null and title in ('minister','head_of_government');

-- Category map (statistics only: the AI routing of reports is NOT changed by this table) ------------------------------------------------------------------
create table if not exists category_gov_bodies (
  category text not null references issue_categories (slug) on delete cascade,
  gov_body_id uuid not null references gov_bodies on delete cascade,
  basis text not null check (basis in ('primary','supporting','oversight')),
  note text check (note is null or char_length(note) <= 300),
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  primary key (category, gov_body_id)
);
create index if not exists category_gov_bodies_body_idx on category_gov_bodies (gov_body_id);

-- An agency may name the body it belongs to (the public agency directory then shows the ministry).
alter table agencies add column if not exists gov_body_id uuid references gov_bodies on delete set null;
create index if not exists agencies_gov_body_idx on agencies (gov_body_id) where gov_body_id is not null;

-- Row level security: administrators and moderators read everything; the public reads only the verified views below. No direct writes. --------------------
alter table gov_bodies enable row level security;
alter table gov_office_holders enable row level security;
alter table category_gov_bodies enable row level security;
drop policy if exists gov_bodies_select on gov_bodies;
create policy gov_bodies_select on gov_bodies for select using (is_admin() or is_moderator());
drop policy if exists gov_office_holders_select on gov_office_holders;
create policy gov_office_holders_select on gov_office_holders for select using (is_admin() or is_moderator());
drop policy if exists category_gov_bodies_select on category_gov_bodies;
create policy category_gov_bodies_select on category_gov_bodies for select using (is_admin() or is_moderator());
revoke all on gov_bodies, gov_office_holders, category_gov_bodies from anon, authenticated;
grant select on gov_bodies, gov_office_holders, category_gov_bodies to authenticated;

-- Hierarchy guard -----------------------------------------------------------------------------------------------------------------------------------------
create or replace function gov_level_rank(p_level text) returns int language sql immutable as $$
  select case p_level when 'national' then 0 when 'division' then 1 when 'district' then 2 when 'upazila' then 3 when 'city' then 3 when 'union' then 4 end $$;

-- Blocks cycles, a parent in another country or at a lower level than its child, and local bodies without an administrative unit at the matching level.
create or replace function gov_bodies_guard() returns trigger language plpgsql set search_path = public as $$
declare par gov_bodies%rowtype; u admin_units%rowtype; cur uuid; steps int := 0;
        need text := case new.kind when 'district_administration' then 'district' when 'zila_parishad' then 'district'
                                   when 'upazila_parishad' then 'upazila' when 'upazila_administration' then 'upazila'
                                   when 'union_parishad' then 'union' when 'city_corporation' then 'city' end;
begin
  if need is not null and new.level <> need then raise exception 'a % belongs at level %', new.kind, need using errcode = 'JK002', detail = 'level'; end if;
  if need is not null and new.admin_unit_id is null then raise exception 'a local body needs an administrative unit' using errcode = 'JK002', detail = 'admin_unit'; end if;
  if new.admin_unit_id is not null then
    if new.level = 'national' then raise exception 'a national body has no administrative unit' using errcode = 'JK002', detail = 'admin_unit'; end if;
    select * into u from admin_units where id = new.admin_unit_id;
    if not found or u.level <> new.level or u.country_code <> new.country_code then raise exception 'the administrative unit does not match the level or country' using errcode = 'JK002', detail = 'admin_unit'; end if;
  end if;
  if new.parent_id is not null then
    if new.parent_id = new.id then raise exception 'a body cannot be its own parent' using errcode = 'JK002', detail = 'parent'; end if;
    select * into par from gov_bodies where id = new.parent_id;
    if not found then raise exception 'parent not found' using errcode = 'JK002', detail = 'parent'; end if;
    if par.country_code <> new.country_code then raise exception 'the parent is in another country' using errcode = 'JK002', detail = 'parent'; end if;
    if gov_level_rank(new.level) < gov_level_rank(par.level) then raise exception 'a body cannot sit under a lower-level body' using errcode = 'JK002', detail = 'parent_level'; end if;
    cur := new.parent_id;
    while cur is not null and steps < 60 loop
      if cur = new.id then raise exception 'this parent would make a cycle' using errcode = 'JK002', detail = 'parent'; end if;
      select parent_id into cur from gov_bodies where id = cur;
      steps := steps + 1;
    end loop;
    if steps >= 60 then raise exception 'the hierarchy is too deep' using errcode = 'JK002', detail = 'parent'; end if;
  end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end $$;
drop trigger if exists gov_bodies_guard_trg on gov_bodies;
create trigger gov_bodies_guard_trg before insert or update on gov_bodies for each row execute function gov_bodies_guard();

create or replace function gov_office_holders_touch() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists gov_office_holders_touch_trg on gov_office_holders;
create trigger gov_office_holders_touch_trg before update on gov_office_holders for each row execute function gov_office_holders_touch();

-- Public views: verified bodies, and published or ended office holders of verified bodies. Nothing else is ever visible. ---------------------------------------
create or replace view public_gov_bodies with (security_invoker = false) as
select b.id, b.slug, b.country_code, b.kind, b.level, p.slug as parent_slug, u.code as admin_unit_code, b.name_bn, b.name_en, b.short_name,
       b.website_url, b.notice_board_url, b.official_domains, b.source_url, b.source_checked_at, b.verified_at, b.is_demo
  from gov_bodies b
  left join gov_bodies p on p.id = b.parent_id and p.status = 'verified'
  left join admin_units u on u.id = b.admin_unit_id
 where b.status = 'verified';

create or replace view public_gov_office_holders with (security_invoker = false) as
select h.id, b.slug as body_slug, h.name_bn, h.name_en, h.title, h.portfolio_note,
       case when r.verification_status = 'verified' then h.representative_id end as representative_id,
       case when r.verification_status = 'verified' then r.photo_path end as photo_path,
       h.term_start, h.term_end, h.status, h.source_url, h.source_checked_at, h.published_at, h.is_demo
  from gov_office_holders h
  join gov_bodies b on b.id = h.gov_body_id and b.status = 'verified'
  left join representatives r on r.id = h.representative_id
 where h.status in ('published','ended');
revoke all on public_gov_bodies, public_gov_office_holders from anon, authenticated;
grant select on public_gov_bodies, public_gov_office_holders to anon, authenticated;

-- Internal: create or update one body. Not callable by users (only by the functions below, which check who is asking). Returns {slug, action, status}.
-- A key missing from p keeps the stored value; a key present with JSON null clears it. A verified body whose content changes goes back to draft.
create or replace function gov_body_save(p jsonb, p_default_source text default null, p_default_checked date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_slug text := lower(btrim(coalesce(p ->> 'slug', '')));
        ex gov_bodies%rowtype; nw gov_bodies%rowtype; v_parent uuid; v_unit uuid; v_country text; v_domains text[]; v_host text; d text;
        v_source text; v_checked date; v_action text; v_id uuid;
begin
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) > 80 then raise exception 'slug' using errcode = 'JK002', detail = 'slug'; end if;
  select * into ex from gov_bodies where slug = v_slug;
  v_country := coalesce(p ->> 'country_code', ex.country_code, 'BD');
  -- parent
  if p ? 'parent_slug' then
    if p ->> 'parent_slug' is null then v_parent := null;
    else select id into v_parent from gov_bodies where slug = p ->> 'parent_slug' and country_code = v_country;
         if v_parent is null then raise exception 'parent not found' using errcode = 'JK002', detail = 'parent_slug'; end if; end if;
  else v_parent := ex.parent_id; end if;
  -- administrative unit
  if p ? 'admin_unit_code' then
    if p ->> 'admin_unit_code' is null then v_unit := null;
    else select id into v_unit from admin_units where country_code = v_country and code = p ->> 'admin_unit_code' and is_active
           order by array_position(array['division','district','upazila','city','union','ward'], level) limit 1;
         if v_unit is null then raise exception 'unit not found' using errcode = 'JK002', detail = 'admin_unit_code'; end if; end if;
  else v_unit := ex.admin_unit_id; end if;
  -- official domains
  if p ? 'official_domains' then
    if jsonb_typeof(p -> 'official_domains') <> 'array' or jsonb_array_length(p -> 'official_domains') > 20 then raise exception 'official_domains' using errcode = 'JK002', detail = 'official_domains'; end if;
    v_domains := array(select distinct lower(btrim(x)) from jsonb_array_elements_text(p -> 'official_domains') x order by 1);
    foreach d in array v_domains loop
      if d !~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$' then raise exception 'official domain %', d using errcode = 'JK002', detail = 'official_domains'; end if;
    end loop;
  else v_domains := coalesce(ex.official_domains, '{}'); end if;
  v_source := case when p ? 'source_url' then p ->> 'source_url' else coalesce(ex.source_url, p_default_source) end;
  v_checked := case when p ? 'source_checked_at' then (p ->> 'source_checked_at')::date else coalesce(ex.source_checked_at, p_default_checked) end;
  if v_checked is not null and v_checked > current_date then raise exception 'the check date is in the future' using errcode = 'JK002', detail = 'source_checked_at'; end if;
  nw.slug := v_slug; nw.country_code := v_country; nw.parent_id := v_parent; nw.admin_unit_id := v_unit; nw.official_domains := v_domains;
  nw.kind := coalesce(p ->> 'kind', ex.kind);
  nw.level := coalesce(p ->> 'level', ex.level);
  nw.name_bn := btrim(coalesce(p ->> 'name_bn', ex.name_bn));
  nw.name_en := btrim(coalesce(p ->> 'name_en', ex.name_en));
  nw.short_name := nullif(btrim(case when p ? 'short_name' then p ->> 'short_name' else ex.short_name end), '');
  nw.website_url := nullif(btrim(case when p ? 'website_url' then p ->> 'website_url' else ex.website_url end), '');
  nw.notice_board_url := nullif(btrim(case when p ? 'notice_board_url' then p ->> 'notice_board_url' else ex.notice_board_url end), '');
  nw.source_url := nullif(btrim(coalesce(v_source, '')), '');
  nw.source_checked_at := v_checked;
  -- the official website must sit under one of the stated official domains
  if nw.website_url is not null and cardinality(v_domains) > 0 then
    v_host := lower(substring(nw.website_url from '^https://([a-z0-9.-]+)(?::[0-9]*)?(?:[/?#]|$)'));
    if not exists (select 1 from unnest(v_domains) x where v_host = x or v_host like '%.' || x) then raise exception 'the website is not on an official domain' using errcode = 'JK002', detail = 'website_url'; end if;
  end if;

  if ex.id is null then
    insert into gov_bodies (slug, country_code, kind, level, parent_id, admin_unit_id, name_bn, name_en, short_name, website_url, notice_board_url, official_domains, source_url, source_checked_at, created_by, is_demo)
    values (nw.slug, nw.country_code, nw.kind, nw.level, nw.parent_id, nw.admin_unit_id, nw.name_bn, nw.name_en, nw.short_name, nw.website_url, nw.notice_board_url, nw.official_domains, nw.source_url, nw.source_checked_at,
            auth.uid(), coalesce((p ->> 'is_demo')::boolean, false))
    returning id into v_id;
    v_action := 'created';
  else
    v_id := ex.id;
    if (ex.kind, ex.level, ex.parent_id, ex.admin_unit_id, ex.name_bn, ex.name_en, ex.short_name, ex.website_url, ex.notice_board_url, ex.official_domains, ex.source_url, ex.source_checked_at)
       is not distinct from
       (nw.kind, nw.level, nw.parent_id, nw.admin_unit_id, nw.name_bn, nw.name_en, nw.short_name, nw.website_url, nw.notice_board_url, nw.official_domains, nw.source_url, nw.source_checked_at) then
      v_action := 'unchanged';
    else
      if ex.status = 'inactive' then raise exception 'an inactive body must be reactivated first' using errcode = 'JK003', detail = 'inactive'; end if;
      update gov_bodies set kind = nw.kind, level = nw.level, parent_id = nw.parent_id, admin_unit_id = nw.admin_unit_id, name_bn = nw.name_bn, name_en = nw.name_en, short_name = nw.short_name,
             website_url = nw.website_url, notice_board_url = nw.notice_board_url, official_domains = nw.official_domains, source_url = nw.source_url, source_checked_at = nw.source_checked_at,
             status = 'draft', verified_by = null, verified_at = null, review_note = null
       where id = ex.id;
      v_action := 'updated';
    end if;
  end if;
  return jsonb_build_object('slug', v_slug, 'action', v_action, 'status', (select status from gov_bodies where id = v_id));
exception
  when check_violation or not_null_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format then
    raise exception 'invalid body data' using errcode = 'JK002', detail = 'body';
end $$;
revoke all on function gov_body_save(jsonb, text, date) from public, anon, authenticated;

-- Create or edit one body (administrators). A new body or an edited one is a draft until a different person verifies it.
create or replace function gov_body_upsert(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if jsonb_typeof(p) <> 'object' then raise exception 'body' using errcode = 'JK002', detail = 'body'; end if;
  r := gov_body_save(p);
  perform audit_write('gov_body.' || (r ->> 'action'), 'gov_body', r ->> 'slug', null, jsonb_build_object('status', r ->> 'status'), jsonb_build_object('kind', p ->> 'kind'));
  return r;
end $$;
revoke all on function gov_body_upsert(jsonb) from public, anon;
grant execute on function gov_body_upsert(jsonb) to authenticated;

-- A second person decides. verify: never the creator (JK003 self_verification), and the source link and check date must be there.
-- reject: back to draft with a reason. deactivate: hides the body (a reason is needed). reactivate: an inactive body becomes a draft again.
create or replace function gov_body_verify(p_slug text, p_decision text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b gov_bodies%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_to text;
begin
  if not (is_admin() or is_moderator()) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into b from gov_bodies where slug = p_slug;
  if not found then raise exception 'body not found' using errcode = 'JK404'; end if;
  if p_decision not in ('verify','reject','deactivate','reactivate') then raise exception 'decision' using errcode = 'JK002', detail = 'decision'; end if;
  if p_decision = 'verify' then
    if b.status <> 'draft' then raise exception 'only a draft can be verified' using errcode = 'JK001'; end if;
    if b.created_by is not null and b.created_by = auth.uid() then raise exception 'a different person must verify this body' using errcode = 'JK003', detail = 'self_verification'; end if;
    if b.source_url is null or b.source_checked_at is null then raise exception 'the source link and the check date are needed' using errcode = 'JK002', detail = 'source'; end if;
    update gov_bodies set status = 'verified', verified_by = auth.uid(), verified_at = now(), review_note = v_note where id = b.id; v_to := 'verified';
  elsif p_decision = 'reject' then
    if b.status <> 'draft' then raise exception 'only a draft can be rejected' using errcode = 'JK001'; end if;
    if v_note is null or char_length(v_note) < 5 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'note'; end if;
    update gov_bodies set review_note = v_note where id = b.id; v_to := 'draft';
  elsif p_decision = 'deactivate' then
    if b.status = 'inactive' then return jsonb_build_object('slug', b.slug, 'status', 'inactive'); end if;
    if v_note is null or char_length(v_note) < 5 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'note'; end if;
    update gov_bodies set status = 'inactive', review_note = v_note, verified_by = null, verified_at = null where id = b.id; v_to := 'inactive';
  else
    if b.status <> 'inactive' then raise exception 'only an inactive body can be reactivated' using errcode = 'JK001'; end if;
    update gov_bodies set status = 'draft', review_note = null where id = b.id; v_to := 'draft';
  end if;
  perform audit_write('gov_body.' || p_decision, 'gov_body', b.slug, jsonb_build_object('status', b.status), jsonb_build_object('status', v_to));
  return jsonb_build_object('slug', b.slug, 'status', v_to);
end $$;
revoke all on function gov_body_verify(text, text, text) from public, anon;
grant execute on function gov_body_verify(text, text, text) to authenticated;

-- Import a SOURCED list of bodies (administrators, at most 500 per call, parents before children). p_source: name, url (https), license, fetched_at.
-- Imported bodies are drafts: a different person still verifies each one. A repeat of an unchanged import changes nothing.
create or replace function gov_bodies_import(p_source jsonb, p_items jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb; r jsonb; n_created int := 0; n_updated int := 0; n_same int := 0; v_checked date; v_url text;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 500 then raise exception 'items' using errcode = 'JK002', detail = 'items'; end if;
  if coalesce(p_source ->> 'name', '') = '' or coalesce(p_source ->> 'url', '') !~ '^https://[^[:space:]]+$' or coalesce(p_source ->> 'license', '') = '' or coalesce(p_source ->> 'fetched_at', '') = '' then
    raise exception 'the import needs the source name, an https link, the licence and the fetch date' using errcode = 'JK002', detail = 'source';
  end if;
  v_checked := (p_source ->> 'fetched_at')::date; v_url := p_source ->> 'url';
  if v_checked > current_date then raise exception 'the fetch date is in the future' using errcode = 'JK002', detail = 'source'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(it) <> 'object' then raise exception 'item' using errcode = 'JK002', detail = 'items'; end if;
    r := gov_body_save(it, v_url, v_checked);
    case r ->> 'action' when 'created' then n_created := n_created + 1; when 'updated' then n_updated := n_updated + 1; else n_same := n_same + 1; end case;
  end loop;
  perform audit_write('gov_bodies.import', 'gov_body', null, null, jsonb_build_object('created', n_created, 'updated', n_updated, 'unchanged', n_same),
                      jsonb_build_object('source', p_source ->> 'name', 'url', v_url, 'license', p_source ->> 'license'));
  return jsonb_build_object('created', n_created, 'updated', n_updated, 'unchanged', n_same);
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format then raise exception 'invalid import data' using errcode = 'JK002', detail = 'items';
end $$;
revoke all on function gov_bodies_import(jsonb, jsonb) from public, anon;
grant execute on function gov_bodies_import(jsonb, jsonb) to authenticated;

-- Office holders ------------------------------------------------------------------------------------------------------------------------------------------
-- Create (no id) or edit (id) a holder: administrators only. Needs a source link and the date it was checked. Editing a published holder sends it back to
-- draft; an ended or withdrawn one cannot be edited. Never a photo: a linked MP's existing licensed photo is the only picture shown.
create or replace function office_holder_save(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare h gov_office_holders%rowtype; v_body uuid; v_id uuid; v_rep uuid; v_checked date; v_start date;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if jsonb_typeof(p) <> 'object' then raise exception 'holder' using errcode = 'JK002', detail = 'holder'; end if;
  v_id := nullif(p ->> 'id', '')::uuid;
  if v_id is not null then
    select * into h from gov_office_holders where id = v_id;
    if not found then raise exception 'office holder not found' using errcode = 'JK404'; end if;
    if h.status in ('ended','withdrawn') then raise exception 'this record is closed' using errcode = 'JK003', detail = 'closed'; end if;
  end if;
  if p ? 'body_slug' or v_id is null then
    select id into v_body from gov_bodies where slug = p ->> 'body_slug' and status <> 'inactive';
    if v_body is null then raise exception 'body not found' using errcode = 'JK002', detail = 'body_slug'; end if;
  else v_body := h.gov_body_id; end if;
  v_rep := case when p ? 'representative_id' then nullif(p ->> 'representative_id', '')::uuid else h.representative_id end;
  if v_rep is not null and not exists (select 1 from representatives where id = v_rep) then raise exception 'representative not found' using errcode = 'JK002', detail = 'representative_id'; end if;
  v_checked := (coalesce(p ->> 'source_checked_at', h.source_checked_at::text))::date;
  v_start := (coalesce(p ->> 'term_start', h.term_start::text))::date;
  if v_checked is null or v_checked > current_date then raise exception 'the check date is missing or in the future' using errcode = 'JK002', detail = 'source_checked_at'; end if;
  if v_start is null or v_start > current_date then raise exception 'the start date is missing or in the future' using errcode = 'JK002', detail = 'term_start'; end if;
  if v_id is null then
    insert into gov_office_holders (gov_body_id, name_bn, name_en, title, portfolio_note, representative_id, term_start, source_url, source_checked_at, created_by, is_demo)
    values (v_body, btrim(p ->> 'name_bn'), btrim(p ->> 'name_en'), p ->> 'title', nullif(btrim(coalesce(p ->> 'portfolio_note', '')), ''), v_rep, v_start, btrim(p ->> 'source_url'), v_checked,
            auth.uid(), coalesce((p ->> 'is_demo')::boolean, false))
    returning id into v_id;
    perform audit_write('office_holder.create', 'gov_office_holder', v_id::text, null, jsonb_build_object('title', p ->> 'title'), jsonb_build_object('body', p ->> 'body_slug'));
    return jsonb_build_object('id', v_id, 'status', 'draft');
  end if;
  update gov_office_holders set gov_body_id = v_body, name_bn = btrim(coalesce(p ->> 'name_bn', h.name_bn)), name_en = btrim(coalesce(p ->> 'name_en', h.name_en)),
         title = coalesce(p ->> 'title', h.title),
         portfolio_note = case when p ? 'portfolio_note' then nullif(btrim(coalesce(p ->> 'portfolio_note', '')), '') else h.portfolio_note end,
         representative_id = v_rep, term_start = v_start, source_url = btrim(coalesce(p ->> 'source_url', h.source_url)), source_checked_at = v_checked,
         status = 'draft', reviewed_by = null, published_at = null
   where id = v_id;
  perform audit_write('office_holder.edit', 'gov_office_holder', v_id::text, jsonb_build_object('status', h.status), jsonb_build_object('status', 'draft'));
  return jsonb_build_object('id', v_id, 'status', 'draft');
exception
  when check_violation or not_null_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format then
    raise exception 'invalid office holder data' using errcode = 'JK002', detail = 'holder';
  when unique_violation then raise exception 'this body already has a current holder with this title' using errcode = 'JK003', detail = 'current_holder_exists';
end $$;
revoke all on function office_holder_save(jsonb) from public, anon;
grant execute on function office_holder_save(jsonb) to authenticated;

-- Publish: a DIFFERENT person (administrator or moderator) checks the source and publishes. Never the creator (JK003 self_review). The body must be verified.
create or replace function office_holder_publish(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare h gov_office_holders%rowtype; b gov_bodies%rowtype;
begin
  if not (is_admin() or is_moderator()) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into h from gov_office_holders where id = p_id;
  if not found then raise exception 'office holder not found' using errcode = 'JK404'; end if;
  if h.status <> 'draft' then raise exception 'only a draft can be published' using errcode = 'JK001'; end if;
  if h.created_by is not null and h.created_by = auth.uid() then raise exception 'a different person must review and publish this record' using errcode = 'JK003', detail = 'self_review'; end if;
  select * into b from gov_bodies where id = h.gov_body_id;
  if b.status <> 'verified' then raise exception 'the body is not verified yet' using errcode = 'JK003', detail = 'body_not_verified'; end if;
  update gov_office_holders set status = 'published', reviewed_by = auth.uid(), published_at = now() where id = h.id;
  perform audit_write('office_holder.publish', 'gov_office_holder', h.id::text, jsonb_build_object('status', h.status), jsonb_build_object('status', 'published'), jsonb_build_object('body', b.slug));
  return jsonb_build_object('id', h.id, 'status', 'published');
exception when unique_violation then raise exception 'this body already has a current holder with this title; end that term first' using errcode = 'JK003', detail = 'current_holder_exists';
end $$;
revoke all on function office_holder_publish(uuid) from public, anon;
grant execute on function office_holder_publish(uuid) to authenticated;

-- End a term (a cabinet change): the person stays visible as a past holder with the end date. Administrators and moderators.
create or replace function office_holder_end_term(p_id uuid, p_term_end date, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h gov_office_holders%rowtype;
begin
  if not (is_admin() or is_moderator()) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into h from gov_office_holders where id = p_id;
  if not found then raise exception 'office holder not found' using errcode = 'JK404'; end if;
  if h.status <> 'published' then raise exception 'only a published holder can end a term' using errcode = 'JK001'; end if;
  if p_term_end is null or p_term_end < h.term_start or p_term_end > current_date then raise exception 'the end date must be between the start date and today' using errcode = 'JK002', detail = 'term_end'; end if;
  update gov_office_holders set status = 'ended', term_end = p_term_end, ended_at = now() where id = h.id;
  perform audit_write('office_holder.end_term', 'gov_office_holder', h.id::text, jsonb_build_object('status', h.status), jsonb_build_object('status', 'ended', 'term_end', p_term_end),
                      jsonb_build_object('note', nullif(btrim(coalesce(p_note, '')), '')));
  return jsonb_build_object('id', h.id, 'status', 'ended', 'term_end', p_term_end);
end $$;
revoke all on function office_holder_end_term(uuid, date, text) from public, anon;
grant execute on function office_holder_end_term(uuid, date, text) to authenticated;

-- Withdraw: the entry was wrong. It disappears from the public views at once and cannot be reopened (enter a corrected one instead). A reason is needed.
create or replace function office_holder_withdraw(p_id uuid, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare h gov_office_holders%rowtype; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not (is_admin() or is_moderator()) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into h from gov_office_holders where id = p_id;
  if not found then raise exception 'office holder not found' using errcode = 'JK404'; end if;
  if h.status = 'withdrawn' then return jsonb_build_object('id', h.id, 'status', 'withdrawn'); end if;
  if char_length(v_reason) < 5 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
  update gov_office_holders set status = 'withdrawn', withdraw_reason = left(v_reason, 500) where id = h.id;
  perform audit_write('office_holder.withdraw', 'gov_office_holder', h.id::text, jsonb_build_object('status', h.status), jsonb_build_object('status', 'withdrawn'));
  return jsonb_build_object('id', h.id, 'status', 'withdrawn');
end $$;
revoke all on function office_holder_withdraw(uuid, text) from public, anon;
grant execute on function office_holder_withdraw(uuid, text) to authenticated;

-- Agency and category links (administrators, audited) --------------------------------------------------------------------------------------------------
create or replace function link_agency_body(p_agency text, p_body text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a agencies%rowtype; b gov_bodies%rowtype;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  select * into a from agencies where key = p_agency;
  if not found then raise exception 'agency not found' using errcode = 'JK404'; end if;
  if p_body is not null then
    select * into b from gov_bodies where slug = p_body and status <> 'inactive';
    if not found then raise exception 'body not found' using errcode = 'JK002', detail = 'body'; end if;
  end if;
  update agencies set gov_body_id = b.id where id = a.id;
  perform audit_write('agency.link_body', 'agency', a.key, jsonb_build_object('gov_body_id', a.gov_body_id), jsonb_build_object('gov_body_id', b.id), jsonb_build_object('body', p_body));
  return jsonb_build_object('agency', a.key, 'body', p_body);
end $$;
revoke all on function link_agency_body(text, text) from public, anon;
grant execute on function link_agency_body(text, text) to authenticated;

-- Which body mainly answers for a complaint category. For statistics and the directory only: it does NOT change how a report is routed.
create or replace function set_category_body(p_category text, p_body text, p_basis text default 'primary', p_note text default null, p_remove boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b gov_bodies%rowtype;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if not exists (select 1 from issue_categories where slug = p_category) then raise exception 'category not found' using errcode = 'JK002', detail = 'category'; end if;
  select * into b from gov_bodies where slug = p_body and status <> 'inactive';
  if not found then raise exception 'body not found' using errcode = 'JK002', detail = 'body'; end if;
  if p_remove then
    delete from category_gov_bodies where category = p_category and gov_body_id = b.id;
    perform audit_write('category_body.remove', 'category', p_category, null, null, jsonb_build_object('body', b.slug));
    return jsonb_build_object('category', p_category, 'body', b.slug, 'removed', true);
  end if;
  if p_basis not in ('primary','supporting','oversight') then raise exception 'basis' using errcode = 'JK002', detail = 'basis'; end if;
  insert into category_gov_bodies (category, gov_body_id, basis, note, created_by) values (p_category, b.id, p_basis, nullif(btrim(coalesce(p_note, '')), ''), auth.uid())
  on conflict (category, gov_body_id) do update set basis = excluded.basis, note = excluded.note;
  perform audit_write('category_body.set', 'category', p_category, null, jsonb_build_object('basis', p_basis), jsonb_build_object('body', b.slug));
  return jsonb_build_object('category', p_category, 'body', b.slug, 'basis', p_basis);
exception when check_violation then raise exception 'invalid category map entry' using errcode = 'JK002', detail = 'note';
end $$;
revoke all on function set_category_body(text, text, text, text, boolean) from public, anon;
grant execute on function set_category_body(text, text, text, text, boolean) to authenticated;

-- Server flag (off): the public directory routes answer 404 feature_disabled until an administrator switches it on after the first bodies are verified.
insert into feature_flags (key, enabled, data_status, description) values
  ('gov_directory', false, 'planned', 'Public directory of government bodies and their office holders (switch on after the first bodies are verified)')
on conflict (key) do nothing;
