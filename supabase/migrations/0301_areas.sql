-- NT-A1 (notices track): the area hierarchy the browser already expects (/areas), constituency-to-unit closure, a sourced constituency-unit import and an
-- honest coverage view. Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0033 (admin_units, constituency_units, knowledge_sources link) and the constituencies table. No data is loaded here: the unit and link
-- files are imported later from sourced files (scripts/import-admin-units.mjs and scripts/import-constituency-units.mjs).
-- Every statement can be re-run safely.

-- Helpers: a unit with all its ancestors, and with all its descendants (units are a tree: division > district > upazila or city > union or ward).
create or replace function unit_and_ancestors(p_unit uuid) returns setof uuid language sql stable security definer set search_path = public as $$
  with recursive up as (select id, parent_id from admin_units where id = p_unit
                        union select p.id, p.parent_id from admin_units p join up on up.parent_id = p.id)
  select id from up $$;
create or replace function unit_and_descendants(p_unit uuid) returns setof uuid language sql stable security definer set search_path = public as $$
  with recursive down as (select id from admin_units where id = p_unit
                          union select c.id from admin_units c join down on c.parent_id = down.id)
  select id from down $$;
revoke all on function unit_and_ancestors(uuid), unit_and_descendants(uuid) from public;
grant execute on function unit_and_ancestors(uuid), unit_and_descendants(uuid) to anon, authenticated;

create or replace function area_level_label(p_level text, out label_bn text, out label_en text) language sql immutable as $$
  select case p_level when 'division' then 'বিভাগ' when 'district' then 'জেলা' when 'upazila' then 'উপজেলা' when 'city' then 'সিটি করপোরেশন'
                      when 'union' then 'ইউনিয়ন' when 'ward' then 'ওয়ার্ড' else p_level end,
         case p_level when 'division' then 'Division' when 'district' then 'District' when 'upazila' then 'Upazila' when 'city' then 'City corporation'
                      when 'union' then 'Union' when 'ward' then 'Ward' else p_level end $$;

-- Children of one area, in the shape src/lib/areas-api.ts expects: { level, label_bn, label_en, areas: [{ id, name_bn, name_en }] }.
-- No parent = the top level the pickers use, which is districts. `id` is the unit code. Several child levels at once (upazilas and city
-- corporations under one district) are returned together, with the labels joined. An unknown parent or an empty level gives an empty list.
create or replace function area_children(p_parent_code text default null, p_country text default 'BD') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare par uuid; levels text[]; areas jsonb; lb text; le text; l text;
begin
  if p_parent_code is not null then
    if p_parent_code !~ '^[A-Za-z0-9._-]{1,40}$' then return jsonb_build_object('level', 'none', 'label_bn', '', 'label_en', '', 'areas', '[]'::jsonb); end if;
    select id into par from admin_units where country_code = p_country and code = p_parent_code and is_active
      order by array_position(array['division','district','upazila','city','union','ward'], level) limit 1;
    if par is null then return jsonb_build_object('level', 'none', 'label_bn', '', 'label_en', '', 'areas', '[]'::jsonb); end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', code, 'name_bn', name_bn, 'name_en', name_en) order by name_en, code), '[]'::jsonb) into areas
    from admin_units where country_code = p_country and is_active and (case when p_parent_code is null then level = 'district' else parent_id = par end);
  select coalesce(array_agg(lv order by array_position(array['division','district','upazila','city','union','ward'], lv)), '{}') into levels
    from (select distinct level as lv from admin_units where country_code = p_country and is_active and (case when p_parent_code is null then level = 'district' else parent_id = par end)) x;
  if coalesce(array_length(levels, 1), 0) = 0 then return jsonb_build_object('level', 'none', 'label_bn', '', 'label_en', '', 'areas', '[]'::jsonb); end if;
  select string_agg((area_level_label(x)).label_bn, ' / '), string_agg((area_level_label(x)).label_en, ' / ') into lb, le from unnest(levels) x;
  l := levels[1];
  return jsonb_build_object('level', l, 'label_bn', lb, 'label_en', le, 'areas', areas);
end $$;
revoke all on function area_children(text, text) from public;
grant execute on function area_children(text, text) to anon, authenticated;

-- Which units matter to one constituency: the units it covers, their ancestors and descendants. With no units loaded for it, the district named on the
-- constituency stands in (relation 'district_fallback'), so a seat is never shown as empty only because the unit data is partial.
create or replace function constituency_relevant_units(p_constituency text) returns table (unit_id uuid, code text, level text, relation text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare cid uuid; dist text; n int;
begin
  select id, district into cid, dist from constituencies where key = p_constituency;
  if cid is null then return; end if;
  select count(*) into n from constituency_units where constituency_id = cid;
  if n > 0 then
    return query
      with covered as (select cu.unit_id from constituency_units cu where cu.constituency_id = cid),
           anc as (select distinct a as uid from covered, lateral unit_and_ancestors(covered.unit_id) a),
           dsc as (select distinct d as uid from covered, lateral unit_and_descendants(covered.unit_id) d)
      select u.id, u.code, u.level, case when u.id in (select unit_id from covered) then 'covered'
                                          when u.id in (select uid from anc) then 'ancestor' else 'descendant' end
        from admin_units u where u.id in (select uid from anc) or u.id in (select uid from dsc);
  elsif coalesce(dist, '') <> '' then
    return query
      with seed as (select u.id from admin_units u where u.level = 'district' and u.is_active and (lower(u.name_en) = lower(dist) or u.name_bn = dist)),
           anc as (select distinct a as uid from seed, lateral unit_and_ancestors(seed.id) a),
           dsc as (select distinct d as uid from seed, lateral unit_and_descendants(seed.id) d)
      select u.id, u.code, u.level, 'district_fallback'::text from admin_units u where u.id in (select uid from anc) or u.id in (select uid from dsc);
  end if;
end $$;
revoke all on function constituency_relevant_units(text) from public;
grant execute on function constituency_relevant_units(text) to anon, authenticated;

-- The constituencies one area can belong to, as rows the route turns into the /representatives/lookup shape. relation: 'covering' (the area lies inside
-- a unit the constituency covers), 'partial' (the constituency covers only a part of the area), 'district_fallback' (matched by district name only).
-- `certain` is true only for a single 'covering' match: anything else asks the citizen to confirm, never a guess.
create or replace function area_constituencies(p_code text, p_country text default 'BD') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid; res jsonb; n int;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9._-]{1,40}$' then return '[]'::jsonb; end if;
  select id into u from admin_units where country_code = p_country and code = p_code and is_active
    order by array_position(array['division','district','upazila','city','union','ward'], level) limit 1;
  if u is null then return '[]'::jsonb; end if;
  with link as (
    select c.id, c.key, c.name_bn, c.name_en, c.district, c.is_demo,
           case when exists (select 1 from constituency_units cu where cu.constituency_id = c.id and cu.unit_id in (select unit_and_ancestors(u))) then 'covering'
                when exists (select 1 from constituency_units cu where cu.constituency_id = c.id and cu.unit_id in (select unit_and_descendants(u))) then 'partial' end as relation
      from constituencies c where c.is_active),
  fallback as (
    select c.id, c.key, c.name_bn, c.name_en, c.district, c.is_demo, 'district_fallback'::text as relation
      from constituencies c
     where c.is_active and not exists (select 1 from constituency_units cu where cu.constituency_id = c.id) and coalesce(c.district, '') <> ''
       and exists (select 1 from admin_units d where d.id in (select unit_and_ancestors(u)) and d.level = 'district' and (lower(d.name_en) = lower(c.district) or d.name_bn = c.district))),
  hit as (select * from link where relation is not null union all select * from fallback)
  select coalesce(jsonb_agg(jsonb_build_object('key', key, 'name_bn', name_bn, 'name_en', name_en, 'district', district, 'is_demo', is_demo, 'relation', relation)
                            order by case relation when 'covering' then 0 when 'partial' then 1 else 2 end, name_en, key), '[]'::jsonb), count(*)::int
    into res, n from hit;
  return (select coalesce(jsonb_agg(e || jsonb_build_object('certain', n = 1 and e ->> 'relation' = 'covering')), '[]'::jsonb) from jsonb_array_elements(res) e);
end $$;
revoke all on function area_constituencies(text, text) from public;
grant execute on function area_constituencies(text, text) to anon, authenticated;

-- Import which units each constituency covers, from a SOURCED file (the Election Commission delimitation gazette). Admin only, audited, at most 500
-- constituencies per call. p_source needs: name, url, license, fetched_at and reviewed_by (the second person who checked a sample).
-- p_items: [{ constituency_key, unit_codes: [code, ...] }]. Unknown keys or codes stop the whole import.
create or replace function import_constituency_units(p_source jsonb, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid uuid; it jsonb; cid uuid; n_links int := 0; n_items int := 0; ucode text; uid uuid; cc text := coalesce(p_source ->> 'country', 'BD'); k int;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 500 then raise exception 'items' using errcode = 'JK002', detail = 'items'; end if;
  if coalesce(p_source ->> 'name', '') = '' or coalesce(p_source ->> 'url', '') !~ '^https?://' or coalesce(p_source ->> 'license', '') = ''
     or coalesce(p_source ->> 'fetched_at', '') = '' or coalesce(p_source ->> 'reviewed_by', '') = '' then
    raise exception 'the import needs the source name, link, licence, fetch date and the second reviewer' using errcode = 'JK002', detail = 'source';
  end if;
  insert into knowledge_sources (name, url, license_or_terms, collection_method, fetched_at, is_demo)
    values (p_source ->> 'name', p_source ->> 'url', p_source ->> 'license', 'file', (p_source ->> 'fetched_at')::timestamptz, false) returning id into sid;
  for it in select * from jsonb_array_elements(p_items) loop
    select id into cid from constituencies where key = it ->> 'constituency_key';
    if cid is null then raise exception 'unknown constituency %', it ->> 'constituency_key' using errcode = 'JK404'; end if;
    if jsonb_typeof(it -> 'unit_codes') <> 'array' or jsonb_array_length(it -> 'unit_codes') = 0 then raise exception 'unit_codes' using errcode = 'JK002', detail = 'unit_codes'; end if;
    for ucode in select jsonb_array_elements_text(it -> 'unit_codes') loop
      select id into uid from admin_units where country_code = cc and admin_units.code = ucode order by array_position(array['division','district','upazila','city','union','ward'], level) limit 1;
      if uid is null then raise exception 'unknown unit %', ucode using errcode = 'JK002', detail = 'unit_code'; end if;
      insert into constituency_units (constituency_id, unit_id) values (cid, uid) on conflict do nothing;
      get diagnostics k = row_count; n_links := n_links + k;
    end loop;
    n_items := n_items + 1;
  end loop;
  perform audit_write('constituency_units.import', 'knowledge_source', sid::text, null, jsonb_build_object('constituencies', n_items, 'links', n_links),
                      jsonb_build_object('source', p_source ->> 'name', 'reviewed_by', p_source ->> 'reviewed_by'));
  return jsonb_build_object('source_id', sid, 'constituencies', n_items, 'links_added', n_links);
exception when invalid_text_representation or datetime_field_overflow then raise exception 'invalid import data' using errcode = 'JK002', detail = 'items';
end $$;
revoke all on function import_constituency_units(jsonb, jsonb) from public, anon;
grant execute on function import_constituency_units(jsonb, jsonb) to authenticated;

-- Honest coverage: how many seats have unit data. Read by the area board to print "area data partial" (NT-P2).
create or replace view public_area_coverage with (security_invoker = false) as
select c.key, c.name_bn, c.name_en, c.district, c.is_demo,
       (select count(*) from constituency_units cu where cu.constituency_id = c.id)::int as units_linked,
       exists (select 1 from constituency_units cu where cu.constituency_id = c.id) as units_loaded,
       (c.boundary is not null) as has_boundary
  from constituencies c where c.is_active;
revoke all on public_area_coverage from anon, authenticated;
grant select on public_area_coverage to anon, authenticated;
