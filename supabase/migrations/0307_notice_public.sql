-- NT-N2 (notices track): the public read model. Views and read functions for published notices and the area board, search, follows for a body and a kind,
-- notifications, reports on a notice, and open-data entries. Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0014/0032 (follows), 0018/0073 (notify_user), 0017 (announcements), 0071 (report_content, moderation_queue, moderate_item), 0073 (area_alerts),
-- 0080 (open_datasets), 0116 (search), 0301 (constituency_relevant_units), 0302 (gov_bodies), 0304 (notices) and 0306 (public_area_events).
-- Every statement can be re-run safely.
--
-- Rules the database itself enforces:
--   * The public reads views. Drafts, submitted, collected, rejected and hidden notices are in none of them.
--   * A withdrawn notice stays as a tombstone: title, issuer and reason, without text, link or files. A corrected notice says so.
--   * "Closed" is computed from the closing or expiry time; it is not a status.
--   * A stored file that no scanner has cleared is not public, except an image (the server re-writes every uploaded image). A link to the official site is.
--   * A follower is told once about a notice and its corrections; unhiding tells nobody; at most notice_notify_daily_cap such messages a person a day.

-- 1. Where a notice applies --------------------------------------------------------------------------------------------------------------------------------
-- True when one of the notice's areas is the seat itself or an administrative unit that matters to the seat (covered, above it or inside it).
create or replace function notice_in_constituency(p_notice uuid, p_constituency text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from notice_areas a
     where a.notice_id = p_notice
       and (a.constituency_id = (select c.id from constituencies c where c.key = p_constituency)
            or a.admin_unit_id in (select u.unit_id from constituency_relevant_units(p_constituency) u))) $$;
revoke all on function notice_in_constituency(uuid, text) from public, anon, authenticated;

-- The first notice of a chain of corrections: one message per chain.
create or replace function notice_root_ref(p_notice uuid) returns text
language sql stable security definer set search_path = public as $$
  with recursive chain as (
    select id, ref, correction_of, 0 as depth from notices where id = p_notice
    union all
    select n.id, n.ref, n.correction_of, c.depth + 1 from notices n join chain c on n.id = c.correction_of where c.depth < 20)
  select ref from chain order by depth desc limit 1 $$;
revoke all on function notice_root_ref(uuid) from public, anon, authenticated;

-- 2. Public views -------------------------------------------------------------------------------------------------------------------------------------------
create or replace view public_notice_files with (security_invoker = false) as
  select f.id, n.ref, f.kind, case when f.kind = 'link' then f.url end as url, f.mime_type, f.bytes, f.title, f.created_at
    from notice_files f join notices n on n.id = f.notice_id join gov_bodies b on b.id = n.issuer_body_id
   where n.status = 'published' and b.status in ('verified','inactive')
     and (f.kind = 'link' or f.scan_status = 'clean' or f.mime_type in ('image/jpeg','image/png'));

create or replace view public_notices with (security_invoker = false) as
  select n.ref, n.country_code, n.origin, n.kind, n.topics, n.title_bn, n.title_en,
         case when n.status = 'published' then n.summary_bn end as summary_bn,
         case when n.status = 'published' then n.summary_en end as summary_en,
         case when n.status = 'published' then n.summary_source end as summary_source,
         case when n.status = 'published' then n.body_bn end as body_bn,
         case when n.status = 'published' then n.body_en end as body_en,
         n.memo_no, n.issued_on, n.closes_at, n.closing_note, n.expires_at, n.published_at, n.is_urgent, n.scope_level,
         case when n.status = 'published' then n.source_url end as source_url,
         n.source_checked_at,
         b.slug as issuer_slug, b.name_bn as issuer_name_bn, b.name_en as issuer_name_en,
         case when n.status = 'withdrawn' then 'withdrawn'
              when n.superseded_by is not null then 'corrected'
              when least(n.closes_at, n.expires_at) < now() then 'closed'
              else 'active' end as state_label,
         (n.origin = 'office') as verified_publisher,
         (select s.ref from notices s where s.id = n.superseded_by and s.status in ('published','withdrawn')) as corrected_by,
         (select o.ref from notices o where o.id = n.correction_of and o.status in ('published','withdrawn')) as correction_of,
         n.correction_note,
         case when n.status = 'withdrawn' then n.withdraw_reason end as withdraw_reason,
         case when n.status = 'withdrawn' then n.withdrawn_at end as withdrawn_at,
         exists (select 1 from public_notice_files f where f.ref = n.ref) as has_files,
         n.is_demo, n.updated_at
    from notices n join gov_bodies b on b.id = n.issuer_body_id
   where n.status in ('published','withdrawn') and b.status in ('verified','inactive');

create or replace view public_notice_areas with (security_invoker = false) as
  select n.ref, u.code as unit_code, u.level as unit_level, u.name_bn as unit_name_bn, u.name_en as unit_name_en,
         c.key as constituency_key, c.name_bn as constituency_name_bn, c.name_en as constituency_name_en
    from notice_areas a
    join notices n on n.id = a.notice_id
    join gov_bodies b on b.id = n.issuer_body_id
    left join admin_units u on u.id = a.admin_unit_id
    left join constituencies c on c.id = a.constituency_id
   where n.status in ('published','withdrawn') and b.status in ('verified','inactive');

-- One list for an area: government notices, the MP office's announcements and alerts, and area events. Text written in one language only sits in the
-- column of its script. Nothing here is more than the four public sources already show.
create or replace view public_board_items with (security_invoker = false) as
  select 'notice'::text as item_type, n.ref, n.kind, n.title_bn, n.title_en, n.summary_bn, n.summary_en, 'gov_body'::text as issuer_type, n.issuer_slug as issuer_ref,
         n.issuer_name_bn, n.issuer_name_en, n.origin, n.verified_publisher, n.scope_level, null::text as constituency_key, n.published_at, n.issued_on, n.closes_at,
         null::timestamptz as starts_at, n.source_url, n.has_files, n.state_label, n.is_demo
    from public_notices n
  union all
  select 'announcement', a.ref, 'announcement',
         case when a.title ~ '[ঀ-৿]' then a.title end, case when a.title !~ '[ঀ-৿]' then a.title end,
         case when a.title ~ '[ঀ-৿]' then left(a.body, 300) end, case when a.title !~ '[ঀ-৿]' then left(a.body, 300) end,
         'mp_office', c.key, c.name_bn, c.name_en, 'office', true, 'constituency', a.constituency_key, a.published_at, null::date, null::timestamptz,
         null::timestamptz, null::text, false, 'active', a.is_demo
    from public_announcements a join constituencies c on c.key = a.constituency_key
  union all
  select 'alert', l.id::text, 'alert', l.title_bn, l.title_en,
         case when l.body ~ '[ঀ-৿]' then l.body end, case when l.body !~ '[ঀ-৿]' then l.body end,
         'mp_office', c.key, c.name_bn, c.name_en, 'office', true, 'constituency', l.constituency_key, l.created_at, null::date, null::timestamptz,
         null::timestamptz, null::text, false, case when l.created_at < now() - interval '30 days' then 'closed' else 'active' end, c.is_demo
    from public_area_alerts l join constituencies c on c.key = l.constituency_key
  union all
  select 'event', e.ref, e.kind,
         case when e.title ~ '[ঀ-৿]' then e.title end, case when e.title !~ '[ঀ-৿]' then e.title end,
         case when e.title ~ '[ঀ-৿]' then left(e.description, 300) end, case when e.title !~ '[ঀ-৿]' then left(e.description, 300) end,
         'mp_office', c.key, c.name_bn, c.name_en, 'office', true, 'constituency', e.constituency_key, e.published_at, null::date, coalesce(e.ends_at, e.starts_at),
         e.starts_at, e.source_url, false,
         case when e.status = 'cancelled' then 'withdrawn' when coalesce(e.ends_at, e.starts_at) < now() then 'closed' else 'active' end, e.is_demo
    from public_area_events e join constituencies c on c.key = e.constituency_key;

revoke all on public_notices, public_notice_files, public_notice_areas, public_board_items from public, anon, authenticated;
grant select on public_notices, public_notice_files, public_notice_areas, public_board_items to anon, authenticated;

-- The board of one constituency: its own items, notices whose area matters to it and, unless switched off, national notices.
create or replace function public_area_board(p_constituency text, p_kinds text[] default null, p_include_national boolean default true, p_limit integer default 20,
  p_before timestamptz default null, p_before_ref text default null) returns setof public_board_items
language sql stable security definer set search_path = public as $$
  select i.* from public_board_items i
   where ((i.item_type <> 'notice' and i.constituency_key = p_constituency)
          or (i.item_type = 'notice' and ((i.scope_level = 'national' and p_include_national)
              or exists (select 1 from notices n where n.ref = i.ref and n.scope_level <> 'national' and notice_in_constituency(n.id, p_constituency)))))
     and (p_kinds is null or i.kind = any (p_kinds) or i.item_type = any (p_kinds))
     and (p_before is null or (i.published_at, i.ref) < (p_before, coalesce(p_before_ref, '')))
     and exists (select 1 from constituencies c where c.key = p_constituency)
   order by i.published_at desc, i.ref desc
   limit least(greatest(coalesce(p_limit, 20), 1), 51) $$;

-- Notices only, for one constituency (the list route filters and pages on top of this).
create or replace function public_area_notices(p_constituency text, p_include_national boolean default true) returns setof public_notices
language sql stable security definer set search_path = public as $$
  select v.* from public_notices v join notices n on n.ref = v.ref
   where exists (select 1 from constituencies c where c.key = p_constituency)
     and ((n.scope_level = 'national' and p_include_national) or (n.scope_level <> 'national' and notice_in_constituency(n.id, p_constituency))) $$;
revoke all on function public_area_notices(text, boolean) from public;
grant execute on function public_area_notices(text, boolean) to anon, authenticated;

-- The notices of one body, and of the bodies under it when asked.
create or replace function public_body_feed(p_slug text, p_include_descendants boolean default false, p_limit integer default 20,
  p_before timestamptz default null, p_before_ref text default null) returns setof public_notices
language sql stable security definer set search_path = public as $$
  with recursive tree as (
    select id, slug, 0 as depth from gov_bodies where slug = p_slug and status in ('verified','inactive')
    union all
    select b.id, b.slug, t.depth + 1 from gov_bodies b join tree t on b.parent_id = t.id
     where p_include_descendants and t.depth < 10 and b.status in ('verified','inactive'))
  select v.* from public_notices v
   where v.issuer_slug in (select slug from tree)
     and (p_before is null or (v.published_at, v.ref) < (p_before, coalesce(p_before_ref, '')))
   order by v.published_at desc, v.ref desc
   limit least(greatest(coalesce(p_limit, 20), 1), 51) $$;

revoke all on function public_area_board(text, text[], boolean, integer, timestamptz, text), public_body_feed(text, boolean, integer, timestamptz, text) from public;
grant execute on function public_area_board(text, text[], boolean, integer, timestamptz, text), public_body_feed(text, boolean, integer, timestamptz, text) to anon, authenticated;

-- 3. Search --------------------------------------------------------------------------------------------------------------------------------------------------
-- Same function as 0116 with a branch for notices.
create or replace function set_search_key() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'issues' then new.search_key := search_skeleton(new.title || ' ' || new.description || ' ' || coalesce(new.area, ''));
  elsif tg_table_name = 'ideas' then new.search_key := search_skeleton(new.title || ' ' || new.body);
  elsif tg_table_name = 'questions' then new.search_key := search_skeleton(new.title || ' ' || new.body);
  elsif tg_table_name = 'announcements' then new.search_key := search_skeleton(new.title || ' ' || new.body);
  elsif tg_table_name = 'projects' then new.search_key := search_skeleton(new.title || ' ' || coalesce(new.description, ''));
  elsif tg_table_name = 'notices' then
    new.search_key := search_skeleton(coalesce(new.title_bn, '') || ' ' || coalesce(new.title_en, '') || ' ' || coalesce(new.summary_bn, '') || ' '
                                      || coalesce(new.summary_en, '') || ' ' || coalesce(new.memo_no, ''));
  end if;
  return new;
end $$;
drop trigger if exists notices_search_key_trg on notices;
create trigger notices_search_key_trg before insert or update of title_bn, title_en, summary_bn, summary_en, memo_no on notices for each row execute function set_search_key();
update notices set search_key = search_skeleton(coalesce(title_bn, '') || ' ' || coalesce(title_en, '') || ' ' || coalesce(summary_bn, '') || ' ' || coalesce(summary_en, '') || ' ' || coalesce(memo_no, ''))
 where search_key is null;
create index if not exists notices_search_key_idx on notices using gin (search_key gin_trgm_ops) where status = 'published';

-- Name, arguments and result columns are unchanged. Only current published notices are found: not withdrawn, not replaced by a correction.
create or replace function search_public(p_q text, p_constituency text default null, p_limit integer default 20)
returns table (kind text, ref text, title text, constituency_key text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare toks text[]; q text := btrim(coalesce(p_q, ''));
begin
  if char_length(q) not between 2 and 100 then raise exception 'query' using errcode = 'JK002', detail = 'q'; end if;
  toks := array(select t from unnest(string_to_array(search_skeleton(q), ' ')) t where t <> '');
  if coalesce(array_length(toks, 1), 0) = 0 or char_length(array_to_string(toks, '')) < 2 then return; end if;
  return query
  select * from (
    select 'issue'::text k, i.ref, i.title, i.constituency_key, i.created_at from issues i
     where i.public_visibility and (p_constituency is null or i.constituency_key = p_constituency)
       and not exists (select 1 from unnest(toks) t where i.search_key not like '%' || t || '%')
    union all
    select 'idea', d.ref, d.title, c.key, d.created_at from ideas d join constituencies c on c.id = d.constituency_id
     where d.status in ('published','under_consideration','planned','declined') and (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where d.search_key not like '%' || t || '%')
    union all
    select 'question', qu.ref, qu.title, c.key, qu.created_at from questions qu join constituencies c on c.id = qu.constituency_id
     where qu.visibility = 'public' and qu.status in ('open','answered','closed') and (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where qu.search_key not like '%' || t || '%')
    union all
    select 'announcement', a.ref, a.title, c.key, coalesce(a.published_at, a.created_at) from announcements a join constituencies c on c.id = a.constituency_id
     where a.status = 'published' and (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where a.search_key not like '%' || t || '%')
    union all
    select 'project', p.ref, p.title, c.key, p.created_at from projects p join constituencies c on c.id = p.constituency_id
     where (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where p.search_key not like '%' || t || '%')
    union all
    select 'notice', n.ref, coalesce(n.title_bn, n.title_en), p_constituency, n.published_at from notices n join gov_bodies b on b.id = n.issuer_body_id
     where n.status = 'published' and n.superseded_by is null and b.status in ('verified','inactive')
       and (p_constituency is null or n.scope_level = 'national' or notice_in_constituency(n.id, p_constituency))
       and not exists (select 1 from unnest(toks) t where n.search_key not like '%' || t || '%')
  ) r order by r.created_at desc limit least(greatest(p_limit, 1), 50);
end $$;
revoke all on function search_public(text, text, integer) from public;
grant execute on function search_public(text, text, integer) to anon, authenticated;

-- 4. Follows for a government body and for a kind of notice ------------------------------------------------------------------------------------------------
alter table follows add column if not exists gov_body_id uuid references gov_bodies on delete cascade;
alter table follows add column if not exists notice_kind text;
alter table follows drop constraint if exists follows_target_type_check;
alter table follows add constraint follows_target_type_check check (target_type in ('issue','area','category','project','representative','gov_body','notice_kind'));
alter table follows drop constraint if exists follows_target_shape;
alter table follows add constraint follows_target_shape check (
  num_nonnulls(issue_id, constituency_id, category, project_id, representative_id, gov_body_id, notice_kind) = 1
  and case target_type
        when 'issue' then issue_id is not null
        when 'area' then constituency_id is not null
        when 'category' then category is not null
        when 'project' then project_id is not null
        when 'representative' then representative_id is not null
        when 'gov_body' then gov_body_id is not null
        when 'notice_kind' then notice_kind is not null
        else false end);
drop index if exists follows_unique;
create unique index if not exists follows_unique on follows (user_id, target_type, coalesce(issue_id, '00000000-0000-0000-0000-000000000000'),
  coalesce(constituency_id, '00000000-0000-0000-0000-000000000000'), coalesce(category, ''), coalesce(project_id, '00000000-0000-0000-0000-000000000000'),
  coalesce(representative_id, '00000000-0000-0000-0000-000000000000'), coalesce(gov_body_id, '00000000-0000-0000-0000-000000000000'), coalesce(notice_kind, ''));
create index if not exists follows_gov_body_idx on follows (gov_body_id) where gov_body_id is not null;
create index if not exists follows_notice_kind_idx on follows (notice_kind) where notice_kind is not null;

-- The function of 0032 with two more kinds.
create or replace function add_follow(p_type text, p_target text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_issue uuid; v_area uuid; v_cat text; v_proj uuid; v_rep uuid; v_body uuid; v_kind text; v_id uuid;
begin
  if uid is null or app_role() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if (select count(*) from follows where user_id = uid) >= 200 then
    raise exception 'follow limit reached' using errcode = 'JK003', detail = 'follow_limit';
  end if;
  if p_type = 'issue' then
    select id into v_issue from issues where ref = p_target and public_visibility;
    if v_issue is null then raise exception 'issue not found' using errcode = 'JK404'; end if;
  elsif p_type = 'area' then
    select id into v_area from constituencies where key = p_target and is_active;
    if v_area is null then raise exception 'unknown area' using errcode = 'JK002', detail = 'target'; end if;
  elsif p_type = 'category' then
    select slug into v_cat from issue_categories where slug = p_target and is_active;
    if v_cat is null then raise exception 'unknown category' using errcode = 'JK002', detail = 'target'; end if;
  elsif p_type = 'project' then
    select id into v_proj from projects where ref = p_target;
    if v_proj is null then raise exception 'project not found' using errcode = 'JK404'; end if;
  elsif p_type = 'representative' then
    select id into v_rep from representatives where id::text = p_target and verification_status = 'verified';
    if v_rep is null then raise exception 'representative not found' using errcode = 'JK404'; end if;
  elsif p_type = 'gov_body' then
    select id into v_body from gov_bodies where slug = p_target and status = 'verified';
    if v_body is null then raise exception 'body not found' using errcode = 'JK404'; end if;
  elsif p_type = 'notice_kind' then
    if p_target is null or p_target not in ('notice','press_release','gazette','circular','order','job_circular','tender','awareness','admission_scholarship','auction','public_hearing','event','result','service_change','emergency') then
      raise exception 'unknown kind' using errcode = 'JK002', detail = 'target';
    end if;
    v_kind := p_target;
  else
    raise exception 'unknown follow type' using errcode = 'JK002', detail = 'type';
  end if;
  insert into follows (user_id, target_type, issue_id, constituency_id, category, project_id, representative_id, gov_body_id, notice_kind)
  values (uid, p_type, v_issue, v_area, v_cat, v_proj, v_rep, v_body, v_kind)
    on conflict do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from follows where user_id = uid and target_type = p_type and issue_id is not distinct from v_issue
      and constituency_id is not distinct from v_area and category is not distinct from v_cat and project_id is not distinct from v_proj
      and representative_id is not distinct from v_rep and gov_body_id is not distinct from v_body and notice_kind is not distinct from v_kind;
  end if;
  return jsonb_build_object('id', v_id, 'type', p_type, 'target', p_target);
end $$;

-- 5. Notifications -------------------------------------------------------------------------------------------------------------------------------------------
insert into app_settings (key, value, description) values
  ('notice_notify_daily_cap', '5'::jsonb, 'The most messages about government notices one person receives in 24 hours (a starting figure)')
on conflict (key) do nothing;

-- Who hears about a published notice: followers of the issuing body or of a body above it; followers of its kind (all of them when it is national,
-- otherwise those who also follow an area it covers); and area followers who switched announcements on, for an area it covers. A national notice does
-- not go to every area follower unless it is urgent. Only while the board is switched on. A failure here never stops publishing.
create or replace function trg_notify_notice() returns trigger language plpgsql security definer set search_path = public as $$
declare f record; v_root text; v_cap integer;
begin
  if new.status <> 'published' then return new; end if;
  if tg_op = 'UPDATE' then   -- nested: an insert has no old row
    if old.status in ('published','hidden') then return new; end if;
  end if;
  if not exists (select 1 from feature_flags g where g.key = 'gov_notices' and g.enabled) then return new; end if;
  v_root := coalesce(notice_root_ref(new.id), new.ref);
  v_cap := coalesce((select (value #>> '{}')::integer from app_settings where key = 'notice_notify_daily_cap'), 5);
  for f in
    with recursive chain as (
      select id, parent_id, 0 as depth from gov_bodies where id = new.issuer_body_id
      union all
      select b.id, b.parent_id, u.depth + 1 from gov_bodies b join chain u on b.id = u.parent_id where u.depth < 10)
    select fo.user_id from follows fo where fo.target_type = 'gov_body' and fo.gov_body_id in (select id from chain)
    union
    select fo.user_id from follows fo
     where fo.target_type = 'notice_kind' and fo.notice_kind = new.kind
       and (new.scope_level = 'national' or exists (select 1 from follows a join constituencies c on c.id = a.constituency_id
              where a.user_id = fo.user_id and a.target_type = 'area' and notice_in_constituency(new.id, c.key)))
    union
    select fo.user_id from follows fo
      join user_preferences p on p.user_id = fo.user_id and p.announcement_opt_in
      join constituencies c on c.id = fo.constituency_id
     where fo.target_type = 'area'
       and ((new.scope_level = 'national' and new.is_urgent) or (new.scope_level <> 'national' and notice_in_constituency(new.id, c.key)))
  loop
    if (select count(*) from notifications x where x.user_id = f.user_id and x.type = 'gov_notice' and x.created_at > now() - interval '24 hours') >= v_cap then continue; end if;
    perform notify_user(f.user_id, 'gov_notice', 'একটি নতুন সরকারি নোটিশ', coalesce(new.title_bn, new.title_en),
      jsonb_build_object('ref', new.ref, 'en', jsonb_build_object('title', 'A new government notice', 'body', coalesce(new.title_en, new.title_bn))),
      'notice:' || v_root, new.ref);
  end loop;
  return new;
exception when others then
  raise warning 'notice notification failed for %: %', new.ref, sqlerrm;
  return new;
end $$;
revoke all on function trg_notify_notice() from public, anon, authenticated;
drop trigger if exists notify_notice_trg on notices;
create trigger notify_notice_trg after insert or update of status on notices for each row execute function trg_notify_notice();

-- The signed-in person's notices: from followed bodies (and the bodies under them), followed kinds, and areas they follow.
create or replace function me_notice_feed(p_limit integer default 20, p_before timestamptz default null, p_before_ref text default null) returns setof public_notices
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  return query
  with recursive tree as (
    select gov_body_id as id, 0 as depth from follows where user_id = uid and target_type = 'gov_body'
    union all
    select b.id, t.depth + 1 from gov_bodies b join tree t on b.parent_id = t.id where t.depth < 10)
  select v.* from public_notices v join notices n on n.ref = v.ref
   where v.state_label <> 'withdrawn'
     and (n.issuer_body_id in (select id from tree)
          or n.kind in (select f.notice_kind from follows f where f.user_id = uid and f.target_type = 'notice_kind')
          or (n.scope_level <> 'national' and exists (select 1 from follows f join constituencies c on c.id = f.constituency_id
                where f.user_id = uid and f.target_type = 'area' and notice_in_constituency(n.id, c.key))))
     and (p_before is null or (v.published_at, v.ref) < (p_before, coalesce(p_before_ref, '')))
   order by v.published_at desc, v.ref desc
   limit least(greatest(coalesce(p_limit, 20), 1), 51);
end $$;
revoke all on function me_notice_feed(integer, timestamptz, text) from public, anon;
grant execute on function me_notice_feed(integer, timestamptz, text) to authenticated;

-- 6. Reports on a notice ------------------------------------------------------------------------------------------------------------------------------------
-- The three functions of 0071 with a branch for notices. Hiding and restoring go through notice_hide and notice_unhide (0304), so their rules hold:
-- a reason of ten characters, the second sign-in step, and only an administrator restores.
create or replace function report_content(p_type text, p_ref text, p_reason text, p_details text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ok boolean; v moderation_reports%rowtype;
begin
  if uid is null or not verified_account() then raise exception 'a verified account is needed' using errcode = '42501'; end if;
  if (select count(*) from moderation_reports where reporter_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'daily report limit reached' using errcode = 'JK003', detail = 'report_limit';
  end if;
  ok := case p_type
    when 'issue' then exists (select 1 from issues where ref = p_ref and public_visibility)
    when 'idea' then exists (select 1 from ideas where ref = p_ref and status in ('published','under_consideration','planned','declined'))
    when 'question' then exists (select 1 from questions where ref = p_ref and visibility = 'public' and status in ('open','answered','closed'))
    when 'media' then exists (select 1 from issue_media m join issues i on i.id = m.issue_id where m.id::text = p_ref and m.visibility = 'public' and m.moderation_status = 'approved' and i.public_visibility)
    when 'idea_comment' then exists (select 1 from public_idea_comments c where c.id::text = p_ref)
    when 'idea_argument' then exists (select 1 from public_idea_arguments a where a.id::text = p_ref)
    when 'project_checkin' then exists (select 1 from public_project_checkins k where k.id::text = p_ref)
    when 'notice' then exists (select 1 from public_notices n where n.ref = p_ref)
    else false end;
  if not ok then raise exception 'content not found' using errcode = 'JK404'; end if;
  insert into moderation_reports (reporter_id, target_type, target_ref, reason_code, details) values (uid, p_type, p_ref, p_reason, nullif(btrim(coalesce(p_details, '')), ''))
  on conflict (reporter_id, target_type, target_ref) do nothing returning * into v;
  if v.id is null then raise exception 'you already reported this' using errcode = 'JK003', detail = 'already_reported'; end if;
  return jsonb_build_object('id', v.id, 'status', 'open');
exception when check_violation then raise exception 'invalid reason' using errcode = 'JK002', detail = 'reason';
end $$;

create or replace function moderation_queue(p_limit integer default 50) returns table (kind text, target_type text, target_ref text, excerpt text, reasons text[], report_count integer, oldest timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_moderator() or is_admin()) then raise exception 'moderators only' using errcode = '42501'; end if;
  return query
  select * from (
    select 'report'::text, r.target_type, r.target_ref,
           left(case r.target_type
             when 'issue' then (select i.title || ': ' || i.description from issues i where i.ref = r.target_ref)
             when 'idea' then (select x.title || ': ' || x.body from ideas x where x.ref = r.target_ref)
             when 'question' then (select q.title || ': ' || q.body from questions q where q.ref = r.target_ref and q.visibility = 'public')
             when 'media' then (select coalesce(m.caption, '(photo)') from issue_media m where m.id::text = r.target_ref and m.visibility = 'public')
             when 'idea_comment' then (select c.body from idea_comments c where c.id::text = r.target_ref)
             when 'idea_argument' then (select a.body from idea_arguments a where a.id::text = r.target_ref)
             when 'project_checkin' then (select k.note from project_checkins k where k.id::text = r.target_ref)
             when 'notice' then (select coalesce(o.title_bn, o.title_en) || ': ' || coalesce(o.summary_bn, o.summary_en, '') from notices o where o.ref = r.target_ref and o.status in ('published','withdrawn')) end, 240),
           array_agg(distinct r.reason_code), count(*)::int, min(r.created_at)
    from moderation_reports r where r.status = 'open' group by r.target_type, r.target_ref
    union all
    select 'review', 'idea', x.ref, left(x.title || ': ' || x.body, 240), array[]::text[], 0, x.created_at from ideas x where x.status = 'pending_review'
    union all
    select 'review', 'question', q.ref, left(q.title || ': ' || q.body, 240), array[]::text[], 0, q.created_at from questions q where q.status = 'pending_review' and q.visibility = 'public'
    union all
    select 'review', 'project_checkin', k.id::text, left(k.note, 240), array[]::text[], 0, k.created_at from project_checkins k where k.moderation_status = 'pending_review'
  ) u order by 7 limit least(greatest(p_limit, 1), 100);
end $$;

create or replace function moderate_item(p_type text, p_ref text, p_action text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not (is_moderator() or is_admin()) then raise exception 'moderators only' using errcode = '42501'; end if;
  if p_action not in ('hide', 'restore', 'dismiss') then raise exception 'action' using errcode = 'JK002', detail = 'action'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  n := 0;
  if p_action = 'hide' then
    if p_type = 'issue' then update issues set public_visibility = false where ref = p_ref and public_visibility;
    elsif p_type = 'idea' then update ideas set status = 'hidden', moderation_reason = btrim(p_reason), updated_at = now() where ref = p_ref and status <> 'hidden';
    elsif p_type = 'question' then update questions set status = 'hidden', moderation_reason = btrim(p_reason), updated_at = now() where ref = p_ref and visibility = 'public' and status <> 'hidden';
    elsif p_type = 'media' then update issue_media set visibility = 'private', moderation_status = 'rejected' where id::text = p_ref and visibility = 'public';
    elsif p_type = 'idea_comment' then update idea_comments set status = 'hidden', moderation_reason = btrim(p_reason) where id::text = p_ref and status = 'published';
    elsif p_type = 'idea_argument' then update idea_arguments set status = 'hidden', moderation_reason = btrim(p_reason) where id::text = p_ref and status = 'published';
    elsif p_type = 'project_checkin' then update project_checkins set moderation_status = 'hidden', moderation_reason = btrim(p_reason), moderated_by = auth.uid(), moderated_at = now() where id::text = p_ref and moderation_status <> 'hidden';
    end if;
    get diagnostics n = row_count;
    if p_type = 'notice' then perform notice_hide(p_ref, p_reason); n := 1; end if;
  elsif p_action = 'restore' then
    if p_type = 'issue' then update issues set public_visibility = true where ref = p_ref and not public_visibility;
    elsif p_type = 'idea' then update ideas set status = 'published', moderation_reason = null, updated_at = now() where ref = p_ref and status = 'hidden';
    elsif p_type = 'question' then update questions set status = 'open', moderation_reason = null, updated_at = now() where ref = p_ref and visibility = 'public' and status = 'hidden';
    elsif p_type = 'idea_comment' then update idea_comments set status = 'published', moderation_reason = null where id::text = p_ref and status = 'hidden';
    elsif p_type = 'idea_argument' then update idea_arguments set status = 'published', moderation_reason = null where id::text = p_ref and status = 'hidden';
    elsif p_type = 'project_checkin' then update project_checkins set moderation_status = 'approved', moderation_reason = null, moderated_by = auth.uid(), moderated_at = now() where id::text = p_ref and moderation_status <> 'approved';
    end if;
    get diagnostics n = row_count;
    if p_type = 'notice' then perform notice_unhide(p_ref, p_reason); n := 1; end if;
  else n := 1; end if;
  if n = 0 then raise exception 'nothing to change' using errcode = 'JK404'; end if;
  update moderation_reports set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end, handled_by = auth.uid(), handled_at = now(), decision = p_action, decision_reason = btrim(p_reason)
   where target_type = p_type and target_ref = p_ref and status = 'open';
  perform audit_write('moderation.' || p_action, p_type, p_ref, null, null, jsonb_build_object('reason', left(btrim(p_reason), 300)));
  return jsonb_build_object('target_type', p_type, 'target_ref', p_ref, 'action', p_action);
end $$;
revoke all on function report_content(text, text, text, text), moderation_queue(integer), moderate_item(text, text, text, text) from public, anon;
grant execute on function report_content(text, text, text, text), moderation_queue(integer), moderate_item(text, text, text, text) to authenticated;

-- 7. Open data ------------------------------------------------------------------------------------------------------------------------------------------------
-- Served by the existing open-data routes, which stay behind the open_data flag.
insert into open_datasets (slug, title_en, title_bn, description_en, columns, update_frequency, privacy_note) values
  ('gov-notices', 'Government notices', 'সরকারি নোটিশ', 'Published notices of verified government bodies with their source links. Withdrawn ones are listed as withdrawn.',
    '[{"name":"ref","type":"text"},{"name":"kind","type":"text"},{"name":"issuer_slug","type":"text"},{"name":"title_bn","type":"text"},{"name":"title_en","type":"text"},{"name":"memo_no","type":"text"},{"name":"issued_on","type":"date"},{"name":"closes_at","type":"timestamp"},{"name":"published_at","type":"timestamp"},{"name":"scope_level","type":"text"},{"name":"state_label","type":"text"},{"name":"source_url","type":"text"},{"name":"is_sample","type":"boolean"}]', 'live',
    'Already public on the platform. Titles and official links only; no summaries, files or people.'),
  ('gov-bodies', 'Government bodies', 'সরকারি দপ্তর', 'Verified ministries, divisions and offices, each with the source it was checked against.',
    '[{"name":"slug","type":"text"},{"name":"kind","type":"text"},{"name":"level","type":"text"},{"name":"parent_slug","type":"text"},{"name":"name_bn","type":"text"},{"name":"name_en","type":"text"},{"name":"website_url","type":"text"},{"name":"source_url","type":"text"},{"name":"source_checked_at","type":"date"},{"name":"is_sample","type":"boolean"}]', 'live',
    'Organisations only; no personal data.'),
  ('gov-office-holders', 'Office holders', 'পদে থাকা ব্যক্তি', 'Published holders of public offices, as stated by an official source and checked by a second person.',
    '[{"name":"body_slug","type":"text"},{"name":"title","type":"text"},{"name":"name_bn","type":"text"},{"name":"name_en","type":"text"},{"name":"term_start","type":"date"},{"name":"term_end","type":"date"},{"name":"source_url","type":"text"},{"name":"source_checked_at","type":"date"},{"name":"is_sample","type":"boolean"}]', 'live',
    'Names and posts of public office holders only, from official sources. No contact details and no photos.'),
  ('area-events', 'Area events', 'এলাকার অনুষ্ঠান', 'Events announced by MP offices, including cancelled ones.',
    '[{"name":"ref","type":"text"},{"name":"constituency_key","type":"text"},{"name":"kind","type":"text"},{"name":"title","type":"text"},{"name":"starts_at","type":"timestamp"},{"name":"ends_at","type":"timestamp"},{"name":"status","type":"text"},{"name":"source_url","type":"text"},{"name":"is_sample","type":"boolean"}]', 'live',
    'Already public on the platform. No attendee or contact data.')
on conflict (slug) do nothing;
