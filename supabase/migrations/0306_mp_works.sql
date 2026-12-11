-- NT-W1 (notices track): the data behind "the MP's ongoing and upcoming works": a project knows its MP, its implementing body and agency, its kind and an
-- approximate place; area events (inauguration, public hearing, camp and similar) with the same approval rule as announcements; one public read function.
-- Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0017 (projects, representatives), 0030 (approval_requests, decide_approval, approval_needed), 0032 (public_projects columns), 0035 (opt-in notices),
-- 0072 (public_commitments), 0113 (office_approval_queue), 0302 (gov_bodies) and 0073 (notify_user). Every statement can be re-run safely.
--
-- Rules that the database itself enforces (not only the screens):
--   * NO SEED. This file inserts no project and no event. Works and events come from offices (and, later, reviewed imports); nothing is invented.
--   * Links (MP, implementing body, agency) are checked: the MP must serve the project's area, the body must be verified. Where an MP's approval is
--     switched on for the area, a change of links is an approval request like any other project change (target type project_change, payload {links}).
--   * Location is approximate by design: stored to about 100 m and shown publicly to about 1 km, with a text description beside it.
--   * Events follow the announcement rule: where the area asks for MP approval, a new event waits as pending_approval and a change to a published event
--     is an approval request with the changes in the payload (target type event). A cancelled event stays visible with its reason.
--   * public_projects is rebuilt with the existing columns UNCHANGED and the new ones appended at the end.
--   * Event notifications go to people who follow the area (or its MP) AND switched announcements on, once per person (dedupe key evt:<ref>).

-- Projects: links and place -------------------------------------------------------------------------------------------------------------------------------
alter table projects add column if not exists representative_id uuid references representatives on delete set null;
alter table projects add column if not exists implementing_body_id uuid references gov_bodies on delete set null;
alter table projects add column if not exists agency_id uuid references agencies on delete set null;
alter table projects add column if not exists work_kind text;
alter table projects add column if not exists location_text text;
alter table projects add column if not exists lat numeric(8,5);
alter table projects add column if not exists lng numeric(8,5);
alter table projects add column if not exists source_kind text not null default 'office';
alter table projects add column if not exists import_record_id uuid references ingestion_records on delete set null;
alter table projects drop constraint if exists projects_work_kind_check;
alter table projects add constraint projects_work_kind_check check (work_kind is null or work_kind in
  ('road','bridge','drainage','water_supply','sanitation','electricity','school','health','market','embankment','religious_site','community_space','other'));
alter table projects drop constraint if exists projects_location_text_check;
alter table projects add constraint projects_location_text_check check (location_text is null or char_length(location_text) <= 200);
alter table projects drop constraint if exists projects_latlng_check;
alter table projects add constraint projects_latlng_check check ((lat is null) = (lng is null) and (lat is null or (lat between -90 and 90 and lng between -180 and 180)));
alter table projects drop constraint if exists projects_source_kind_check;
alter table projects add constraint projects_source_kind_check check (source_kind in ('office','official_document','import'));
create index if not exists projects_rep_idx on projects (representative_id) where representative_id is not null;
create index if not exists projects_body_idx on projects (implementing_body_id) where implementing_body_id is not null;

-- The public view: every existing column in its place, the new ones appended. Only a VERIFIED body is named. The place is rounded to two decimals (about 1 km).
create or replace view public_projects with (security_invoker = false) as
  select p.ref, c.key as constituency_key, p.title, p.description, p.status, p.budget_text, p.start_date, p.expected_end_date, p.source_url, p.source_checked_at, p.is_demo, p.updated_at,
         p.budget_source, p.budget_verified_at, p.procurement_ref, p.contractor_name, p.delay_explanation,
         p.representative_id,
         case when gb.status = 'verified' then gb.slug end as implementing_body_slug,
         case when gb.status = 'verified' then gb.name_bn end as implementing_body_name_bn,
         case when gb.status = 'verified' then gb.name_en end as implementing_body_name_en,
         ag.key as agency_key,
         p.work_kind, p.location_text,
         round(p.lat, 2) as lat, round(p.lng, 2) as lng,
         p.source_kind
  from projects p join constituencies c on c.id = p.constituency_id
  left join gov_bodies gb on gb.id = p.implementing_body_id
  left join agencies ag on ag.id = p.agency_id;
grant select on public_projects to anon, authenticated;

-- Area events ----------------------------------------------------------------------------------------------------------------------------------------------
create sequence if not exists area_event_ref_seq;
create table if not exists area_events (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('EV-' || to_char(now(), 'YYYY') || '-' || nextval('area_event_ref_seq')),
  constituency_id uuid not null references constituencies on delete cascade,
  representative_id uuid references representatives on delete set null,
  project_id uuid references projects on delete set null,
  kind text not null check (kind in ('inauguration','foundation_stone','public_hearing','camp','meeting','distribution','other')),
  title text not null check (char_length(title) between 5 and 150),
  description text check (description is null or char_length(description) <= 1500),
  starts_at timestamptz not null,
  ends_at timestamptz,
  venue_text text check (venue_text is null or char_length(venue_text) <= 200),
  source_url text check (source_url is null or (source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 500)),
  status text not null default 'draft' check (status in ('draft','pending_approval','published','cancelled')),
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 300),
  created_by uuid references profiles on delete set null,
  published_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at),
  check (status <> 'published' or published_at is not null),
  check (status <> 'cancelled' or cancel_reason is not null)
);
create index if not exists area_events_scope_idx on area_events (constituency_id, status, starts_at);
alter table area_events enable row level security;
drop policy if exists area_events_select on area_events;
create policy area_events_select on area_events for select using (office_can(constituency_id, 'view', null) or is_admin());
revoke all on area_events from anon, authenticated;
grant select on area_events to authenticated;

-- Published events and cancelled ones that were published (the reason stays visible); nothing in draft or waiting. Events older than 180 days drop out.
create or replace view public_area_events with (security_invoker = false) as
  select e.ref, c.key as constituency_key, e.representative_id, p.ref as project_ref, e.kind, e.title, e.description, e.starts_at, e.ends_at, e.venue_text,
         e.status, e.cancel_reason, e.source_url, e.is_demo, e.published_at, e.updated_at
  from area_events e join constituencies c on c.id = e.constituency_id left join projects p on p.id = e.project_id
  where e.status in ('published','cancelled') and e.published_at is not null and e.starts_at >= now() - interval '180 days';
revoke all on public_area_events from anon, authenticated;
grant select on public_area_events to anon, authenticated;

-- Approvals: a third kind of target ----------------------------------------------------------------------------------------------------------------------------
alter table approval_requests drop constraint if exists approval_requests_target_type_check;
alter table approval_requests add constraint approval_requests_target_type_check check (target_type in ('announcement','public_reply','project_change','event'));

-- Internal helpers (not callable by clients) ----------------------------------------------------------------------------------------------------------------------
-- Checks the fields of an event and returns only the keys that were given (all required ones when p_full). Raises JK002 with the field name.
create or replace function area_event_clean(p_constituency uuid, p jsonb, p_full boolean) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o jsonb := '{}'::jsonb; v text; t timestamptz; pid uuid; rid uuid;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'event' using errcode = 'JK002', detail = 'event'; end if;
  if p_full or p ? 'kind' then
    v := p ->> 'kind';
    if v is null or v not in ('inauguration','foundation_stone','public_hearing','camp','meeting','distribution','other') then raise exception 'kind' using errcode = 'JK002', detail = 'kind'; end if;
    o := o || jsonb_build_object('kind', v);
  end if;
  if p_full or p ? 'title' then
    v := btrim(coalesce(p ->> 'title', ''));
    if char_length(v) not between 5 and 150 then raise exception 'title' using errcode = 'JK002', detail = 'title'; end if;
    o := o || jsonb_build_object('title', v);
  end if;
  if p ? 'description' then
    v := nullif(btrim(coalesce(p ->> 'description', '')), '');
    if v is not null and char_length(v) > 1500 then raise exception 'description' using errcode = 'JK002', detail = 'description'; end if;
    o := o || jsonb_build_object('description', v);
  end if;
  if p_full or p ? 'starts_at' then
    t := (p ->> 'starts_at')::timestamptz;
    if t is null or t < now() - interval '30 days' or t > now() + interval '2 years' then raise exception 'starts_at' using errcode = 'JK002', detail = 'starts_at'; end if;
    o := o || jsonb_build_object('starts_at', t);
  end if;
  if p ? 'ends_at' then
    t := nullif(p ->> 'ends_at', '')::timestamptz;
    if t is not null and t > now() + interval '2 years 1 day' then raise exception 'ends_at' using errcode = 'JK002', detail = 'ends_at'; end if;
    o := o || jsonb_build_object('ends_at', t);
  end if;
  if p ? 'venue_text' then
    v := nullif(btrim(coalesce(p ->> 'venue_text', '')), '');
    if v is not null and char_length(v) > 200 then raise exception 'venue_text' using errcode = 'JK002', detail = 'venue_text'; end if;
    o := o || jsonb_build_object('venue_text', v);
  end if;
  if p ? 'source_url' then
    v := nullif(btrim(coalesce(p ->> 'source_url', '')), '');
    if v is not null and (v !~ '^https://[^[:space:]]+$' or char_length(v) > 500) then raise exception 'source_url' using errcode = 'JK002', detail = 'source_url'; end if;
    o := o || jsonb_build_object('source_url', v);
  end if;
  if p ? 'project_ref' then
    v := nullif(btrim(coalesce(p ->> 'project_ref', '')), '');
    if v is null then pid := null;
    else
      select id into pid from projects where ref = v and constituency_id = p_constituency;
      if pid is null then raise exception 'project' using errcode = 'JK002', detail = 'project_ref'; end if;
    end if;
    o := o || jsonb_build_object('project_id', pid);
  end if;
  if p ? 'representative_id' then
    v := nullif(btrim(coalesce(p ->> 'representative_id', '')), '');
    if v is null then rid := null;
    else
      rid := v::uuid;
      if not exists (select 1 from representatives r join representative_constituencies rc on rc.representative_id = r.id
                      where r.id = rid and r.verification_status = 'verified' and rc.constituency_id = p_constituency and (rc.valid_to is null or rc.valid_to >= current_date)) then
        raise exception 'representative' using errcode = 'JK002', detail = 'representative_id';
      end if;
    end if;
    o := o || jsonb_build_object('representative_id', rid);
  end if;
  return o;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format then raise exception 'invalid event fields' using errcode = 'JK002', detail = 'event';
end $$;

-- Writes the cleaned fields into an event (keys that are absent stay as they are; a key set to null clears the column).
create or replace function area_event_apply(p_id uuid, o jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  update area_events set
    kind = case when o ? 'kind' then o ->> 'kind' else kind end,
    title = case when o ? 'title' then o ->> 'title' else title end,
    description = case when o ? 'description' then o ->> 'description' else description end,
    starts_at = case when o ? 'starts_at' then (o ->> 'starts_at')::timestamptz else starts_at end,
    ends_at = case when o ? 'ends_at' then nullif(o ->> 'ends_at', '')::timestamptz else ends_at end,
    venue_text = case when o ? 'venue_text' then o ->> 'venue_text' else venue_text end,
    source_url = case when o ? 'source_url' then o ->> 'source_url' else source_url end,
    project_id = case when o ? 'project_id' then nullif(o ->> 'project_id', '')::uuid else project_id end,
    representative_id = case when o ? 'representative_id' then nullif(o ->> 'representative_id', '')::uuid else representative_id end,
    updated_at = now()
   where id = p_id;
end $$;
revoke all on function area_event_clean(uuid, jsonb, boolean), area_event_apply(uuid, jsonb) from public, anon, authenticated;

-- Checks the links of a project and returns the resolved ids; only the keys that were given.
create or replace function project_links_clean(p_constituency uuid, p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o jsonb := '{}'::jsonb; v text; rid uuid; bid uuid; aid uuid; la numeric; ln numeric;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'links' using errcode = 'JK002', detail = 'links'; end if;
  if p ? 'representative_id' then
    v := nullif(btrim(coalesce(p ->> 'representative_id', '')), '');
    if v is null then rid := null;
    else
      rid := v::uuid;
      if not exists (select 1 from representatives r join representative_constituencies rc on rc.representative_id = r.id
                      where r.id = rid and r.verification_status = 'verified' and rc.constituency_id = p_constituency and (rc.valid_to is null or rc.valid_to >= current_date)) then
        raise exception 'representative' using errcode = 'JK002', detail = 'representative_id';
      end if;
    end if;
    o := o || jsonb_build_object('representative_id', rid);
  end if;
  if p ? 'implementing_body_slug' then
    v := nullif(btrim(coalesce(p ->> 'implementing_body_slug', '')), '');
    if v is null then bid := null;
    else
      select id into bid from gov_bodies where slug = v and status = 'verified';
      if bid is null then raise exception 'body' using errcode = 'JK002', detail = 'implementing_body_slug'; end if;
    end if;
    o := o || jsonb_build_object('implementing_body_id', bid);
  end if;
  if p ? 'agency_key' then
    v := nullif(btrim(coalesce(p ->> 'agency_key', '')), '');
    if v is null then aid := null;
    else
      select id into aid from agencies where key = v;
      if aid is null then raise exception 'agency' using errcode = 'JK002', detail = 'agency_key'; end if;
    end if;
    o := o || jsonb_build_object('agency_id', aid);
  end if;
  if p ? 'work_kind' then
    v := nullif(btrim(coalesce(p ->> 'work_kind', '')), '');
    if v is not null and v not in ('road','bridge','drainage','water_supply','sanitation','electricity','school','health','market','embankment','religious_site','community_space','other') then
      raise exception 'work kind' using errcode = 'JK002', detail = 'work_kind';
    end if;
    o := o || jsonb_build_object('work_kind', v);
  end if;
  if p ? 'location_text' then
    v := nullif(btrim(coalesce(p ->> 'location_text', '')), '');
    if v is not null and char_length(v) > 200 then raise exception 'location' using errcode = 'JK002', detail = 'location_text'; end if;
    o := o || jsonb_build_object('location_text', v);
  end if;
  if p ? 'lat' or p ? 'lng' then
    la := nullif(p ->> 'lat', '')::numeric; ln := nullif(p ->> 'lng', '')::numeric;
    if (la is null) <> (ln is null) then raise exception 'both latitude and longitude, or neither' using errcode = 'JK002', detail = 'lat'; end if;
    if la is not null and (la not between -90 and 90 or ln not between -180 and 180) then raise exception 'coordinates' using errcode = 'JK002', detail = 'lat'; end if;
    -- about 100 m: the exact spot of a work is not what this is for
    o := o || jsonb_build_object('lat', round(la, 3), 'lng', round(ln, 3));
  end if;
  return o;
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'invalid links' using errcode = 'JK002', detail = 'links';
end $$;

create or replace function apply_project_links(p_project uuid, p_links jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare pr projects%rowtype; o jsonb;
begin
  select * into pr from projects where id = p_project;
  if not found then return; end if;
  o := project_links_clean(pr.constituency_id, p_links);          -- checked again at the moment of applying (an approval may be days old)
  update projects set
    representative_id = case when o ? 'representative_id' then nullif(o ->> 'representative_id', '')::uuid else representative_id end,
    implementing_body_id = case when o ? 'implementing_body_id' then nullif(o ->> 'implementing_body_id', '')::uuid else implementing_body_id end,
    agency_id = case when o ? 'agency_id' then nullif(o ->> 'agency_id', '')::uuid else agency_id end,
    work_kind = case when o ? 'work_kind' then o ->> 'work_kind' else work_kind end,
    location_text = case when o ? 'location_text' then o ->> 'location_text' else location_text end,
    lat = case when o ? 'lat' then nullif(o ->> 'lat', '')::numeric else lat end,
    lng = case when o ? 'lng' then nullif(o ->> 'lng', '')::numeric else lng end,
    updated_at = now()
   where id = p_project;
end $$;
revoke all on function project_links_clean(uuid, jsonb), apply_project_links(uuid, jsonb) from public, anon, authenticated;

-- Project links (the office) ---------------------------------------------------------------------------------------------------------------------------------------
-- Keys given: representative_id, implementing_body_slug, agency_key, work_kind, location_text, lat, lng (a key set to null clears it). Where the MP's approval is on
-- for the area, the change waits as a project_change request with {links} in the payload.
create or replace function update_project_links(p_ref text, p_links jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v projects%rowtype; o jsonb;
begin
  v := project_for_edit(p_ref);
  o := project_links_clean(v.constituency_id, p_links);
  if o = '{}'::jsonb then raise exception 'nothing to change' using errcode = 'JK002', detail = 'links'; end if;
  if approval_needed(v.constituency_id) then
    insert into approval_requests (constituency_id, target_type, target_ref, payload, requested_by)
    values (v.constituency_id, 'project_change', v.ref, jsonb_build_object('links', p_links), auth.uid());
    perform audit_write('project.request_approval', 'project', v.ref, null, jsonb_build_object('links', true));
    return jsonb_build_object('ref', v.ref, 'approval_required', true);
  end if;
  perform apply_project_links(v.id, p_links);
  perform audit_write('project.links', 'project', v.ref, null, jsonb_build_object('keys', (select jsonb_agg(k) from jsonb_object_keys(o) k)));
  return jsonb_build_object('ref', v.ref, 'approval_required', false);
exception when check_violation then raise exception 'invalid links' using errcode = 'JK002', detail = 'links';
end $$;

-- Events (the office) ----------------------------------------------------------------------------------------------------------------------------------------------
-- Create (no ref in p) or edit (ref in p). p: kind, title, description, starts_at, ends_at, venue_text, source_url, project_ref, representative_id.
create or replace function save_area_event(p_constituency text, p jsonb, p_publish boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c constituencies%rowtype; e area_events%rowtype; o jsonb; wait boolean; st text; v_ref text := nullif(btrim(coalesce(p ->> 'ref', '')), '');
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if not office_can(c.id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if v_ref is null then
    o := area_event_clean(c.id, p, true);
    wait := coalesce(p_publish, false) and approval_needed(c.id);
    st := case when wait then 'pending_approval' when coalesce(p_publish, false) then 'published' else 'draft' end;
    insert into area_events (constituency_id, representative_id, project_id, kind, title, description, starts_at, ends_at, venue_text, source_url, status, published_at, created_by, is_demo)
    values (c.id, nullif(o ->> 'representative_id', '')::uuid, nullif(o ->> 'project_id', '')::uuid, o ->> 'kind', o ->> 'title', o ->> 'description', (o ->> 'starts_at')::timestamptz,
            nullif(o ->> 'ends_at', '')::timestamptz, o ->> 'venue_text', o ->> 'source_url', st, case when st = 'published' then now() end, auth.uid(), c.is_demo)
    returning * into e;
    if wait then
      insert into approval_requests (constituency_id, target_type, target_ref, requested_by) values (c.id, 'event', e.ref, auth.uid());
    end if;
    perform audit_write('event.' || case when wait then 'request_approval' when st = 'published' then 'publish' else 'draft' end, 'area_event', e.ref, null, jsonb_build_object('status', e.status), jsonb_build_object('constituency', p_constituency));
    return jsonb_build_object('ref', e.ref, 'status', e.status, 'approval_required', wait);
  end if;
  select * into e from area_events where ref = v_ref and constituency_id = c.id for update;
  if not found then raise exception 'event not found' using errcode = 'JK404'; end if;
  if e.status = 'cancelled' then raise exception 'a cancelled event cannot be changed' using errcode = 'JK001'; end if;
  if e.status = 'pending_approval' then raise exception 'this event is waiting for the MP' using errcode = 'JK003', detail = 'approval_pending'; end if;
  o := area_event_clean(c.id, p, false);
  if e.status = 'published' then
    if o = '{}'::jsonb then raise exception 'nothing to change' using errcode = 'JK002', detail = 'event'; end if;
    if approval_needed(c.id) then
      insert into approval_requests (constituency_id, target_type, target_ref, payload, requested_by) values (c.id, 'event', e.ref, jsonb_build_object('changes', o), auth.uid());
      perform audit_write('event.request_approval', 'area_event', e.ref, null, jsonb_build_object('changes', true));
      return jsonb_build_object('ref', e.ref, 'status', e.status, 'approval_required', true);
    end if;
    perform area_event_apply(e.id, o);
    perform audit_write('event.update', 'area_event', e.ref, jsonb_build_object('title', e.title, 'starts_at', e.starts_at), jsonb_build_object('keys', (select jsonb_agg(k) from jsonb_object_keys(o) k)));
    return jsonb_build_object('ref', e.ref, 'status', e.status, 'approval_required', false);
  end if;
  -- a draft: edit it, and publish it when asked
  perform area_event_apply(e.id, o);
  wait := coalesce(p_publish, false) and approval_needed(c.id);
  if coalesce(p_publish, false) then
    if wait then
      update area_events set status = 'pending_approval', updated_at = now() where id = e.id;
      insert into approval_requests (constituency_id, target_type, target_ref, requested_by) values (c.id, 'event', e.ref, auth.uid());
      st := 'pending_approval';
    else
      update area_events set status = 'published', published_at = now(), updated_at = now() where id = e.id;
      st := 'published';
    end if;
  else
    st := 'draft';
  end if;
  perform audit_write('event.' || case when wait then 'request_approval' when st = 'published' then 'publish' else 'update' end, 'area_event', e.ref, jsonb_build_object('status', e.status), jsonb_build_object('status', st));
  return jsonb_build_object('ref', e.ref, 'status', st, 'approval_required', wait);
exception when check_violation then raise exception 'invalid event fields' using errcode = 'JK002', detail = 'event';
end $$;

-- Cancel a published event (a reason is shown to the public), or withdraw a draft or a waiting one. p_status: cancelled | draft.
create or replace function set_area_event_status(p_ref text, p_status text, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e area_events%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into e from area_events where ref = p_ref for update;
  if not found or not office_can(e.constituency_id, 'view', null) then raise exception 'event not found' using errcode = 'JK404'; end if;
  if not office_can(e.constituency_id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('cancelled','draft') then raise exception 'status' using errcode = 'JK002', detail = 'status'; end if;
  if e.status = 'cancelled' then raise exception 'already cancelled' using errcode = 'JK001'; end if;
  if p_status = 'cancelled' then
    if v_reason is null or char_length(v_reason) < 5 then raise exception 'a reason is needed' using errcode = 'JK002', detail = 'reason'; end if;
    if e.status = 'pending_approval' then
      update approval_requests set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_note = 'cancelled by the author'
       where target_type = 'event' and target_ref = e.ref and status = 'pending';
    end if;
    update area_events set status = 'cancelled', cancel_reason = left(v_reason, 300), updated_at = now() where id = e.id;
  else
    if e.status <> 'pending_approval' then raise exception 'only a waiting event goes back to draft' using errcode = 'JK001'; end if;
    update approval_requests set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_note = 'withdrawn by the author'
     where target_type = 'event' and target_ref = e.ref and status = 'pending';
    update area_events set status = 'draft', updated_at = now() where id = e.id;
  end if;
  perform audit_write('event.' || case p_status when 'cancelled' then 'cancel' else 'withdraw_request' end, 'area_event', e.ref, jsonb_build_object('status', e.status), jsonb_build_object('status', p_status));
  return jsonb_build_object('ref', e.ref, 'status', p_status);
end $$;

-- Decide: the existing function with an event branch and the links of a project change (everything else is exactly as in 0030) --------------------------------------
create or replace function decide_approval(p_id uuid, p_decision text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r approval_requests%rowtype; i issues%rowtype; a announcements%rowtype; pr projects%rowtype; ev area_events%rowtype; ok boolean := (p_decision = 'approve');
begin
  select * into r from approval_requests where id = p_id for update;
  if not found or not (office_can(r.constituency_id, 'approve', null) or is_admin() or r.requested_by = auth.uid()) then raise exception 'request not found' using errcode = 'JK404'; end if;
  if not (office_can(r.constituency_id, 'approve', null) or is_admin()) then raise exception 'only the MP or an administrator can decide' using errcode = '42501'; end if;
  if p_decision not in ('approve','reject') then raise exception 'decision' using errcode = 'JK002', detail = 'decision'; end if;
  if r.status <> 'pending' then raise exception 'already decided' using errcode = 'JK003', detail = 'decided'; end if;
  if not ok and char_length(btrim(coalesce(p_note, ''))) < 5 then raise exception 'a reason is required to reject' using errcode = 'JK002', detail = 'note'; end if;
  if ok then
    if r.target_type = 'announcement' then
      update announcements set status = 'published', published_at = coalesce(published_at, now()), updated_at = now() where ref = r.target_ref and status = 'pending_approval';
    elsif r.target_type = 'public_reply' then
      select * into i from issues where ref = r.target_ref;
      insert into issue_events (issue_id, actor_id, event_type, from_status, to_status, public_message, metadata, is_public)
      values (i.id, r.requested_by, 'note', i.status, i.status, r.payload ->> 'note', jsonb_build_object('approved_by', auth.uid()), true);
    elsif r.target_type = 'project_change' then
      select * into pr from projects where ref = r.target_ref;
      update projects set status = coalesce(r.payload ->> 'status', status), expected_end_date = coalesce((r.payload ->> 'expected_end_date')::date, expected_end_date),
        delay_explanation = coalesce(r.payload ->> 'delay_explanation', delay_explanation), updated_at = now() where id = pr.id;
      if r.payload ? 'links' then perform apply_project_links(pr.id, r.payload -> 'links'); end if;
    elsif r.target_type = 'event' then
      select * into ev from area_events where ref = r.target_ref;
      if r.payload ? 'changes' then
        perform area_event_apply(ev.id, r.payload -> 'changes');
      else
        update area_events set status = 'published', published_at = coalesce(published_at, now()), updated_at = now() where id = ev.id and status = 'pending_approval';
      end if;
    end if;
  elsif r.target_type = 'announcement' then
    update announcements set status = 'draft', updated_at = now() where ref = r.target_ref and status = 'pending_approval';
  elsif r.target_type = 'event' and not (r.payload ? 'changes') then
    update area_events set status = 'draft', updated_at = now() where ref = r.target_ref and status = 'pending_approval';
  end if;
  update approval_requests set status = case when ok then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), '') where id = r.id;
  perform audit_write('approval.' || p_decision, r.target_type, r.target_ref, jsonb_build_object('status', 'pending'), jsonb_build_object('status', case when ok then 'approved' else 'rejected' end), jsonb_build_object('request', r.id));
  perform notify_user(r.requested_by, 'approval_decision', case when ok then 'আপনার অনুরোধ অনুমোদিত হয়েছে' else 'আপনার অনুরোধ অনুমোদিত হয়নি' end, 'নম্বর ' || r.target_ref,
    jsonb_build_object('ref', r.target_ref, 'en', jsonb_build_object('title', case when ok then 'Your request was approved' else 'Your request was not approved' end, 'body', 'Reference ' || r.target_ref)), 'appr:' || r.id, r.target_ref);
  return jsonb_build_object('id', r.id, 'status', case when ok then 'approved' else 'rejected' end);
end $$;

-- The queue: the existing function with the text of an event, and the changes asked for ------------------------------------------------------------------------------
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
      'title', case r.target_type when 'announcement' then a.title when 'project_change' then pr.title when 'event' then ev.title end,
      'body', case r.target_type when 'announcement' then a.body when 'public_reply' then r.payload ->> 'note' when 'event' then ev.description end,
      'change', case r.target_type when 'project_change' then r.payload when 'event' then r.payload end,
      'event', case when r.target_type = 'event' then jsonb_build_object('kind', ev.kind, 'starts_at', ev.starts_at, 'ends_at', ev.ends_at, 'venue_text', ev.venue_text) end) order by r.requested_at desc), '[]'::jsonb)
    into res
    from (select * from approval_requests where constituency_id = c.id and (p_status is null or status = p_status) order by requested_at desc limit 50) r
    left join announcements a on r.target_type = 'announcement' and a.ref = r.target_ref
    left join projects pr on r.target_type = 'project_change' and pr.ref = r.target_ref
    left join area_events ev on r.target_type = 'event' and ev.ref = r.target_ref
   where mp or r.requested_by = auth.uid() or office_can(c.id, 'publish', null);
  return jsonb_build_object('requests', res, 'is_sample', c.is_demo);
end $$;

-- Notifications: a published event is told to people who follow the area (or its MP) and switched announcements on. One notification per person per event. -----------------
create or replace function trg_notify_area_event() returns trigger language plpgsql security definer set search_path = public as $$
declare f record;
begin
  if new.status = 'published' and new.starts_at > now() and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    for f in select distinct fo.user_id from follows fo join user_preferences up on up.user_id = fo.user_id and up.announcement_opt_in
             where (fo.target_type = 'area' and fo.constituency_id = new.constituency_id)
                or (fo.target_type = 'representative' and fo.representative_id in (select representative_id from representative_constituencies where constituency_id = new.constituency_id)) loop
      perform notify_user(f.user_id, 'area_event', 'আপনার এলাকায় একটি অনুষ্ঠানের খবর', 'নম্বর ' || new.ref,
        jsonb_build_object('ref', new.ref, 'en', jsonb_build_object('title', 'An event in your area', 'body', 'Reference ' || new.ref)), 'evt:' || new.ref, new.ref);
    end loop;
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists notify_area_event_trg on area_events;
create trigger notify_area_event_trg after insert or update of status on area_events for each row execute function trg_notify_area_event();

-- One public read: the works of an MP ----------------------------------------------------------------------------------------------------------------------------------
-- Works: projects linked to the MP, plus projects of the MP's current areas that name no MP. Never a ranking, never a score.
create or replace function public_mp_works(p_rep uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare keys text[]; res jsonb;
begin
  if not exists (select 1 from representatives where id = p_rep and verification_status = 'verified') then return null; end if;
  select coalesce(array_agg(c.key), '{}') into keys
    from representative_constituencies rc join constituencies c on c.id = rc.constituency_id
   where rc.representative_id = p_rep and (rc.valid_to is null or rc.valid_to >= current_date) and rc.valid_from <= current_date;
  with w as (
    select * from public_projects pp where pp.representative_id = p_rep or (pp.representative_id is null and pp.constituency_key = any (keys))
  )
  select jsonb_build_object(
    'representative_id', p_rep,
    'constituencies', to_jsonb(keys),
    'ongoing', coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (select ref, constituency_key, title, status, expected_end_date, work_kind, location_text, lat, lng, implementing_body_slug, implementing_body_name_bn, implementing_body_name_en, source_url, source_checked_at, updated_at, is_demo from w where status = 'in_progress' order by updated_at desc limit 50) x), '[]'::jsonb),
    'upcoming', coalesce((select jsonb_agg(to_jsonb(x) order by x.start_date nulls last, x.updated_at desc) from (select ref, constituency_key, title, status, start_date, expected_end_date, work_kind, location_text, lat, lng, implementing_body_slug, implementing_body_name_bn, implementing_body_name_en, source_url, source_checked_at, updated_at, is_demo from w where status = 'planned' order by start_date nulls last, updated_at desc limit 50) x), '[]'::jsonb),
    'recently_completed', coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (select ref, constituency_key, title, status, expected_end_date, work_kind, location_text, implementing_body_slug, implementing_body_name_bn, implementing_body_name_en, source_url, source_checked_at, updated_at, is_demo from w where status = 'completed' and updated_at >= now() - interval '12 months' order by updated_at desc limit 20) x), '[]'::jsonb),
    'delayed_milestones', coalesce((select jsonb_agg(to_jsonb(x) order by x.due_date nulls last) from (
        select m.project_ref, w.title as project_title, m.id as milestone_id, m.title, m.due_date, m.status, m.note
          from public_project_milestones m join w on w.ref = m.project_ref
         where w.status in ('planned','in_progress') and (m.status = 'delayed' or (m.status = 'pending' and m.due_date is not null and m.due_date < current_date))
         order by m.due_date nulls last limit 50) x), '[]'::jsonb),
    'upcoming_events', coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at) from (
        select ref, constituency_key, project_ref, kind, title, starts_at, ends_at, venue_text, status, cancel_reason, source_url, is_demo
          from public_area_events e where (e.representative_id = p_rep or (e.representative_id is null and e.constituency_key = any (keys))) and e.starts_at >= now() - interval '1 day'
         order by e.starts_at limit 30) x), '[]'::jsonb),
    'commitments_due', coalesce((select jsonb_agg(to_jsonb(x) order by x.due_date nulls last) from (
        select ref, constituency_key, title, status, due_date, project_ref
          from public_commitments m where m.constituency_key = any (keys) and m.status in ('planned','in_progress','delayed') and m.due_date is not null and m.due_date <= current_date + 90
         order by m.due_date limit 30) x), '[]'::jsonb),
    'as_of', now()
  ) into res;
  return res;
end $$;
revoke all on function public_mp_works(uuid) from public;
grant execute on function public_mp_works(uuid) to anon, authenticated;

revoke all on function update_project_links(text, jsonb), save_area_event(text, jsonb, boolean), set_area_event_status(text, text, text) from public, anon;
grant execute on function update_project_links(text, jsonb), save_area_event(text, jsonb, boolean), set_area_event_status(text, text, text) to authenticated;
revoke all on function decide_approval(uuid, text, text) from public, anon;
grant execute on function decide_approval(uuid, text, text) to authenticated;
revoke all on function office_approval_queue(text, text) from public, anon;
grant execute on function office_approval_queue(text, text) to authenticated;

-- Server flags (off): the public works and event routes answer 404 feature_disabled until an administrator switches them on. -----------------------------------------------------
insert into feature_flags (key, enabled, data_status, description) values
  ('mp_works', false, 'planned', 'Public works page of an MP: ongoing, upcoming and recently completed works (switch on after real works are entered)'),
  ('area_events', false, 'planned', 'Public area events (inauguration, public hearing, camp) and the office screen to enter them')
on conflict (key) do nothing;
