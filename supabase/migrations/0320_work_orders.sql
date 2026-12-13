-- Engineer office work orders (.claude/engineer-office-plan.md). Written WITHOUT database access: NOT applied, NOT run against a database.
-- An engineer office is an agency with executes_work. Forwarding a report to it creates a work order on the referral:
--   sent -> accepted -> inspected -> scheduled -> in_progress -> done -> verified      (returned: sent back by the MP office; declined; cancelled)
-- The issue status stays referred_to_authority while the work runs. Only the MP office's check (work_verify) resolves it.
-- Needs 0004, 0008, 0010, 0015, 0018, 0030, 0099, 0112, 0300.
-- Redefines: public_case_events (same columns), issue_media_limit, issue_media policies, erase_user_data_unchecked, liaison_close_task,
-- create_office_invitation, office_set_role, office_set_member_status. Every statement can be re-run safely.

-- 1. Which agencies carry out work -------------------------------------------------------------------------------------------------
alter table agencies add column if not exists executes_work boolean not null default false;

-- 2. The work order. Its own table: instructions and send-back reasons must never reach the reporter, who can read public referral rows. ----
create table if not exists work_orders (
  referral_id uuid primary key references issue_agency_referrals on delete cascade,
  issue_id uuid not null references issues on delete cascade,
  stage text not null default 'sent' check (stage in ('sent','accepted','inspected','scheduled','in_progress','done','returned','verified','declined','cancelled')),
  instructions text check (instructions is null or char_length(instructions) <= 1000),
  share_photos boolean not null default true,
  due_date date,
  scheduled_date date,
  engineer_id uuid references profiles on delete set null,
  completion_note text check (completion_note is null or char_length(completion_note) <= 1000),
  completed_by uuid references profiles on delete set null,
  completed_at timestamptz,
  verified_by uuid references profiles on delete set null,
  verified_at timestamptz,
  return_reason text check (return_reason is null or char_length(return_reason) <= 500),
  updated_at timestamptz not null default now()
);
create unique index if not exists work_orders_one_open on work_orders (issue_id) where stage in ('sent','accepted','inspected','scheduled','in_progress','done','returned');
create index if not exists work_orders_stage_idx on work_orders (stage, due_date);
alter table work_orders enable row level security;
drop policy if exists work_orders_select on work_orders;
create policy work_orders_select on work_orders for select using (can_view_issue(issue_id));
revoke all on work_orders from anon, authenticated;
grant select on work_orders to authenticated;

-- 3. Photos taken by the engineer ---------------------------------------------------------------------------------------------------
alter table issue_media add column if not exists phase text not null default 'report' check (phase in ('report','progress','completion'));
alter table issue_media add column if not exists referral_id uuid references issue_agency_referrals on delete set null;
create index if not exists issue_media_referral_idx on issue_media (referral_id) where referral_id is not null;

-- A reporter may only add report photos, and sees an engineer's photo only after the MP office published it.
drop policy if exists issue_media_insert on issue_media;
create policy issue_media_insert on issue_media for insert
  with check (uploader_id = auth.uid() and is_issue_owner(issue_id) and visibility = 'private' and moderation_status = 'pending' and phase = 'report' and referral_id is null);
drop policy if exists issue_media_select on issue_media;
create policy issue_media_select on issue_media for select
  using (uploader_id = auth.uid() or can_view_issue(issue_id)
         or (is_issue_owner(issue_id) and (phase = 'report' or (visibility = 'public' and moderation_status = 'approved'))));

-- The 0300 limits now count the reporter's photos only; work photos have their own cap per order.
create or replace function issue_media_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare lim integer := coalesce((select (value #>> '{}')::integer from app_settings where key = 'max_media_per_issue'), 5);
begin
  if new.phase <> 'report' then
    if new.media_type <> 'image' or new.referral_id is null then raise exception 'work evidence is a photo of a work order' using errcode = 'JK002', detail = 'file'; end if;
    if (select count(*) from issue_media where referral_id = new.referral_id and phase <> 'report') >= 8 then
      raise exception 'too many work photos' using errcode = 'JK003', detail = 'media_limit';
    end if;
    return new;
  end if;
  if new.media_type = 'video' and exists (
       select 1 from issue_media where issue_id = new.issue_id and media_type = 'video' and upload_status <> 'rejected'
         and not (upload_status = 'awaiting_upload' and created_at < now() - interval '2 hours')) then
    raise exception 'only one video per issue' using errcode = 'JK003', detail = 'video_limit';
  end if;
  if new.media_type = 'image' and (select count(*) from issue_media where issue_id = new.issue_id and media_type = 'image' and phase = 'report') >= lim then
    raise exception 'too many photos on this issue' using errcode = 'JK003', detail = 'media_limit';
  end if;
  return new;
end $$;

-- 4. History and public view -------------------------------------------------------------------------------------------------------
-- Work steps are issue_events rows (event_type 'work'), so they are part of the tamper-evident chain (0099).
create or replace view public_case_events with (security_invoker = false) as
  select i.ref as case_ref, issue_to_legacy_status(e.to_status) as status, e.public_message as note, e.created_at, e.to_status as status_detail
  from issue_events e join issues i on i.id = e.issue_id
  where e.is_public and i.public_visibility and e.to_status is not null and e.event_type <> 'work';

-- What anyone may see of the work on a public report (and the reporter on their own report): the office's name, the stage,
-- a public note and dates. Never a person.
create or replace view public_work_progress with (security_invoker = false) as
  select i.ref as case_ref, r.agency_name, e.metadata ->> 'stage' as stage, e.public_message as note, e.created_at,
         (e.metadata ->> 'scheduled_date')::date as scheduled_date, w.due_date, w.stage as current_stage
  from issue_events e
  join issues i on i.id = e.issue_id
  join issue_agency_referrals r on r.id::text = e.metadata ->> 'referral' and r.issue_id = e.issue_id
  join work_orders w on w.referral_id = r.id
  where e.event_type = 'work' and r.visibility = 'public' and (i.public_visibility or i.reporter_id = auth.uid());
revoke all on public_work_progress from anon, authenticated;
grant select on public_work_progress to anon, authenticated;

-- Internal helpers (no client grant).
create or replace function work_log(p_referral uuid, p_stage text, p_public_note text default null, p_internal text default null, p_extra jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into issue_events (issue_id, actor_id, event_type, from_status, to_status, public_message, internal_note, metadata, is_public)
  select i.id, auth.uid(), 'work', i.status, i.status, p_public_note, p_internal,
         jsonb_strip_nulls(jsonb_build_object('stage', p_stage, 'referral', r.id, 'agency', r.agency_name) || coalesce(p_extra, '{}')), r.visibility = 'public'
    from issue_agency_referrals r join issues i on i.id = r.issue_id where r.id = p_referral $$;

-- Types: 'issue_status' (the reporter, links to the report), 'work_update' (engineer office), 'work_check' (MP office).
create or replace function work_notify(p_user uuid, p_type text, p_ref text, p_key text, p_title_bn text, p_title_en text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user is not distinct from auth.uid() then return; end if;
  perform notify_user(p_user, p_type, p_title_bn, 'নম্বর ' || p_ref,
    jsonb_build_object('ref', p_ref, 'en', jsonb_build_object('title', p_title_en, 'body', 'Reference ' || p_ref)), p_key, p_ref);
exception when others then null;   -- a notification never blocks the work
end $$;

-- Every active engineer account of the order's office in the report's area.
create or replace function work_notify_engineers(p_referral uuid, p_key text, p_title_bn text, p_title_en text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform work_notify(m.user_id, 'work_update', i.ref, p_key, p_title_bn, p_title_en)
    from issue_agency_referrals r join issues i on i.id = r.issue_id
    join office_members m on m.agency_id = r.agency_id and m.constituency_id = i.constituency_id and m.office_role = 'agency_liaison' and m.status = 'active'
   where r.id = p_referral;
end $$;

create or replace function work_notify_office(p_referral uuid, p_key text, p_title_bn text, p_title_en text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform work_notify(m.user_id, 'work_check', i.ref, p_key, p_title_bn, p_title_en)
    from issue_agency_referrals r join issues i on i.id = r.issue_id
    join office_members m on m.constituency_id = i.constituency_id and m.office_role = 'office_manager' and m.status = 'active'
   where r.id = p_referral;
end $$;

revoke all on function work_log(uuid, text, text, text, jsonb), work_notify(uuid, text, text, text, text, text),
  work_notify_engineers(uuid, text, text, text), work_notify_office(uuid, text, text, text) from public, anon, authenticated;

-- 5. MP office: choose an engineer office and send the work order ------------------------------------------------------------------
create or replace function work_offices(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c constituencies%rowtype;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if auth.uid() is null or not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name_bn', a.name_bn, 'name_en', a.name_en, 'categories', a.categories) order by a.name_en)
    from agencies a where a.executes_work and exists (
      select 1 from office_members m where m.agency_id = a.id and m.constituency_id = c.id and m.office_role = 'agency_liaison' and m.status = 'active')), '[]'::jsonb);
end $$;

create or replace function work_send(p_issue uuid, p_agency uuid, p_instructions text default null, p_due date default null,
  p_public boolean default true, p_share_photos boolean default true, p_request_id text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i issues%rowtype; a agencies%rowtype; rid uuid; ins text := nullif(btrim(coalesce(p_instructions, '')), '');
begin
  select * into i from issues where id = p_issue for update;
  if not found or not office_can(i.constituency_id, 'view', i.assigned_to) then raise exception 'issue not found' using errcode = 'JK404'; end if;
  if not office_can(i.constituency_id, 'forward', i.assigned_to) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from agencies where id = p_agency and executes_work;
  if not found then raise exception 'not an engineer office' using errcode = 'JK002', detail = 'agency_id'; end if;
  if not exists (select 1 from office_members m where m.agency_id = a.id and m.constituency_id = i.constituency_id and m.office_role = 'agency_liaison' and m.status = 'active') then
    raise exception 'this engineer office has no account in this area' using errcode = 'JK003', detail = 'no_engineer';
  end if;
  if ins is not null and char_length(ins) > 1000 then raise exception 'instructions' using errcode = 'JK002', detail = 'instructions'; end if;
  if p_due is not null and p_due < current_date then raise exception 'due date in the past' using errcode = 'JK002', detail = 'due_date'; end if;
  if exists (select 1 from work_orders where issue_id = i.id and stage in ('sent','accepted','inspected','scheduled','in_progress','done','returned')) then
    raise exception 'this report already has an open work order' using errcode = 'JK003', detail = 'work_open';
  end if;

  if i.status = 'referred_to_authority' then
    insert into issue_agency_referrals (issue_id, agency_id, agency_name, agency_contact_or_channel, forwarded_by)
    values (i.id, a.id, a.name_bn, coalesce(a.contact_channel, a.url, a.source), auth.uid()) returning id into rid;
  else
    perform transition_issue(i.id, 'referred_to_authority',
      jsonb_build_object('agency_id', a.id, 'agency_name', a.name_bn, 'contact_channel', coalesce(a.contact_channel, a.url, a.source)), p_request_id);
    select r.id into rid from issue_agency_referrals r
     where r.issue_id = i.id and r.agency_id = a.id and not exists (select 1 from work_orders w where w.referral_id = r.id)
     order by r.forwarded_at desc limit 1;
  end if;
  update issue_agency_referrals set visibility = case when coalesce(p_public, true) then 'public' else 'office' end where id = rid;
  insert into work_orders (referral_id, issue_id, instructions, due_date, share_photos) values (rid, i.id, ins, p_due, coalesce(p_share_photos, true));
  perform work_log(rid, 'sent');
  perform audit_write('work.send', 'issue', i.id::text, null, jsonb_build_object('agency', a.id, 'due_date', p_due, 'public', coalesce(p_public, true)), jsonb_build_object('referral', rid));
  perform work_notify_engineers(rid, 'work:' || rid || ':sent', 'আপনার অফিসে একটি নতুন কাজ এসেছে', 'A new work order for your office');
  return jsonb_build_object('referral', rid, 'ref', i.ref, 'stage', 'sent');
end $$;

-- 6. Engineer ----------------------------------------------------------------------------------------------------------------------
-- The order, locked, for an engineer of its office (liaison_for_referral, 0030: same agency, same area, active staff).
create or replace function work_for_engineer(p_referral uuid) returns work_orders
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype;
begin
  if liaison_for_referral(p_referral) is null then raise exception 'work order not found' using errcode = 'JK404'; end if;
  select * into w from work_orders where referral_id = p_referral for update;
  if not found then raise exception 'work order not found' using errcode = 'JK404'; end if;
  return w;
end $$;
revoke all on function work_for_engineer(uuid) from public, anon, authenticated;

-- The engineer's list. The exact spot only while the order is open; the reporter's identity never.
create or replace function work_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.sent_at desc), '[]'::jsonb) from (
    select w.referral_id, i.ref, i.title, i.category, i.description, i.area, r.agency_name, w.stage, w.instructions, w.due_date, w.scheduled_date,
           r.forwarded_at as sent_at, w.completed_at, w.return_reason, w.completion_note,
           case when w.stage not in ('verified','declined','cancelled') then coalesce(i.lat, i.public_lat) end as lat,
           case when w.stage not in ('verified','declined','cancelled') then coalesce(i.lng, i.public_lng) end as lng,
           (w.stage not in ('verified','declined','cancelled') and i.lat is not null) as exact
      from work_orders w join issue_agency_referrals r on r.id = w.referral_id join issues i on i.id = w.issue_id
     where liaison_for_referral(w.referral_id) is not null
     order by r.forwarded_at desc limit 200) x $$;

-- Photo rows for one order (the server signs the paths). Report photos only when the office shared them and the order is open, or when already public.
create or replace function work_photos(p_referral uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare w work_orders%rowtype;
begin
  if liaison_for_referral(p_referral) is null then raise exception 'work order not found' using errcode = 'JK404'; end if;
  select * into w from work_orders where referral_id = p_referral;
  if not found then raise exception 'work order not found' using errcode = 'JK404'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'path', m.storage_path, 'phase', m.phase, 'caption', m.caption, 'width', m.width, 'height', m.height) order by m.created_at)
    from issue_media m where m.issue_id = w.issue_id and m.media_type = 'image' and m.upload_status = 'ready' and (
         m.referral_id = w.referral_id
      or (m.phase = 'report' and m.visibility = 'public' and m.moderation_status = 'approved')
      or (m.phase = 'report' and w.share_photos and w.stage not in ('verified','declined','cancelled') and m.moderation_status <> 'rejected'))), '[]'::jsonb);
end $$;

-- accepted / inspected / scheduled / in_progress, forwards only. The same stage again with a note is a progress update.
create or replace function work_set_stage(p_referral uuid, p_stage text, p_note text default null, p_scheduled date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype; i issues%rowtype; n text := nullif(btrim(coalesce(p_note, '')), ''); cur int; nxt int;
  steps constant text[] := array['sent','accepted','inspected','scheduled','in_progress'];
begin
  w := work_for_engineer(p_referral);
  select * into i from issues where id = w.issue_id;
  if w.stage not in ('sent','accepted','inspected','scheduled','in_progress','returned') then raise exception 'this order is not open for work' using errcode = 'JK003', detail = 'work_closed'; end if;
  nxt := array_position(steps, p_stage);
  if nxt is null or p_stage = 'sent' then raise exception 'stage' using errcode = 'JK002', detail = 'stage'; end if;
  if w.stage = 'sent' and p_stage <> 'accepted' then raise exception 'accept the order first' using errcode = 'JK003', detail = 'accept_first'; end if;
  cur := coalesce(array_position(steps, w.stage), 4);   -- returned: only back to work
  if nxt < cur or (w.stage = 'returned' and p_stage <> 'in_progress') then raise exception 'a stage cannot go back' using errcode = 'JK001', detail = w.stage || '>' || p_stage; end if;
  if n is not null and char_length(n) > 1000 then raise exception 'note' using errcode = 'JK002', detail = 'note'; end if;
  if p_stage = w.stage and n is null then raise exception 'a progress update needs a note' using errcode = 'JK002', detail = 'note'; end if;
  if p_stage = 'scheduled' and (p_scheduled is null or p_scheduled < current_date) then raise exception 'a coming date is required' using errcode = 'JK002', detail = 'scheduled_date'; end if;

  update work_orders set stage = p_stage, engineer_id = coalesce(engineer_id, auth.uid()), scheduled_date = coalesce(case when p_stage = 'scheduled' then p_scheduled end, scheduled_date),
    return_reason = null, updated_at = now() where referral_id = w.referral_id;
  update issue_agency_referrals set task_status = 'acknowledged', acknowledged_at = coalesce(acknowledged_at, now()),
    registration_status = case when registration_status = 'forwarded' then 'received' else registration_status end where id = w.referral_id;
  perform work_log(w.referral_id, p_stage, n, null, jsonb_build_object('scheduled_date', case when p_stage = 'scheduled' then p_scheduled end));
  perform audit_write('work.' || p_stage, 'issue', w.issue_id::text, jsonb_build_object('stage', w.stage), jsonb_build_object('stage', p_stage), jsonb_build_object('referral', w.referral_id));
  if p_stage <> w.stage and p_stage = 'accepted' then perform work_notify(i.reporter_id, 'issue_status', i.ref, 'work:' || w.referral_id || ':accepted', 'প্রকৌশল অফিস কাজটি গ্রহণ করেছে', 'The engineer office accepted the work'); end if;
  if p_stage <> w.stage and p_stage = 'in_progress' then perform work_notify(i.reporter_id, 'issue_status', i.ref, 'work:' || w.referral_id || ':started', 'কাজ শুরু হয়েছে', 'Work has started'); end if;
  return jsonb_build_object('referral', w.referral_id, 'stage', p_stage);
end $$;

create or replace function work_decline(p_referral uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype; why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  w := work_for_engineer(p_referral);
  if w.stage not in ('sent','accepted','inspected') then raise exception 'too late to decline' using errcode = 'JK003', detail = 'work_closed'; end if;
  if why is null or char_length(why) not between 5 and 500 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  update work_orders set stage = 'declined', return_reason = why, updated_at = now() where referral_id = w.referral_id;
  update issue_agency_referrals set task_status = 'closed', closed_at = now() where id = w.referral_id;
  perform work_log(w.referral_id, 'declined', null, why);
  perform audit_write('work.declined', 'issue', w.issue_id::text, jsonb_build_object('stage', w.stage), jsonb_build_object('stage', 'declined'), jsonb_build_object('referral', w.referral_id));
  perform work_notify_office(w.referral_id, 'work:' || w.referral_id || ':declined', 'প্রকৌশল অফিস কাজটি ফিরিয়ে দিয়েছে', 'The engineer office declined a work order');
  return jsonb_build_object('referral', w.referral_id, 'stage', 'declined');
end $$;

-- The server stores the re-encoded file first (src/lib/work-orders.ts) and then records it here.
create or replace function work_photo_add(p_referral uuid, p_path text, p_phase text, p_caption text, p_bytes integer, p_width integer, p_height integer, p_hash text, p_scan text) returns uuid
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype; nid uuid;
begin
  w := work_for_engineer(p_referral);
  if w.stage not in ('accepted','inspected','scheduled','in_progress','returned') then raise exception 'this order is not open for photos' using errcode = 'JK003', detail = 'work_closed'; end if;
  if p_phase not in ('progress','completion') then raise exception 'phase' using errcode = 'JK002', detail = 'phase'; end if;
  if p_path !~ ('^' || w.issue_id::text || '/[0-9a-f-]{36}\.jpg$') or exists (select 1 from issue_media where storage_path = p_path) then
    raise exception 'path' using errcode = 'JK002', detail = 'file';
  end if;
  insert into issue_media (issue_id, uploader_id, storage_path, media_type, caption, mime_type, bytes, width, height, content_hash, scan_status, phase, referral_id)
  values (w.issue_id, auth.uid(), p_path, 'image', left(nullif(btrim(coalesce(p_caption, '')), ''), 200), 'image/jpeg', p_bytes, p_width, p_height, p_hash,
          case when p_scan = 'clean' then 'clean' else 'not_scanned' end, p_phase, w.referral_id) returning id into nid;
  perform audit_write('work.photo_add', 'issue', w.issue_id::text, null, jsonb_build_object('phase', p_phase), jsonb_build_object('referral', w.referral_id, 'media', nid));
  return nid;
end $$;

-- Remove a work photo added by mistake, before the work is submitted. Returns the storage path for the server to delete.
create or replace function work_photo_remove(p_media uuid) returns text
language plpgsql security definer set search_path = public as $$
declare m issue_media%rowtype; w work_orders%rowtype;
begin
  select * into m from issue_media where id = p_media and phase <> 'report';
  if not found or m.referral_id is null then raise exception 'photo not found' using errcode = 'JK404'; end if;
  w := work_for_engineer(m.referral_id);
  if w.stage not in ('accepted','inspected','scheduled','in_progress','returned') or m.visibility = 'public' then raise exception 'too late to remove' using errcode = 'JK003', detail = 'work_closed'; end if;
  delete from issue_media where id = m.id;
  perform audit_write('work.photo_remove', 'issue', w.issue_id::text, jsonb_build_object('media', m.id), null, jsonb_build_object('referral', w.referral_id));
  return m.storage_path;
end $$;

create or replace function work_submit(p_referral uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype; i issues%rowtype; n text := nullif(btrim(coalesce(p_note, '')), '');
begin
  w := work_for_engineer(p_referral);
  select * into i from issues where id = w.issue_id;
  if w.stage not in ('accepted','inspected','scheduled','in_progress','returned') then raise exception 'this order is not open for work' using errcode = 'JK003', detail = 'work_closed'; end if;
  if n is null or char_length(n) not between 5 and 1000 then raise exception 'say what was done' using errcode = 'JK002', detail = 'note'; end if;
  if not exists (select 1 from issue_media where referral_id = w.referral_id and phase = 'completion' and upload_status = 'ready') then
    raise exception 'add a photo of the finished work' using errcode = 'JK003', detail = 'photo_needed';
  end if;
  update work_orders set stage = 'done', completion_note = n, completed_by = auth.uid(), completed_at = now(), return_reason = null, updated_at = now() where referral_id = w.referral_id;
  -- The note and photos become public only when the MP office has checked them.
  perform work_log(w.referral_id, 'done', null, n);
  perform audit_write('work.done', 'issue', w.issue_id::text, jsonb_build_object('stage', w.stage), jsonb_build_object('stage', 'done'), jsonb_build_object('referral', w.referral_id));
  perform work_notify_office(w.referral_id, 'work:' || w.referral_id || ':done:' || extract(epoch from now())::bigint, 'কাজ শেষ হয়েছে বলে জানানো হয়েছে, যাচাই করুন', 'Work reported done: please check it');
  perform work_notify(i.reporter_id, 'issue_status', i.ref, 'work:' || w.referral_id || ':done', 'কাজ শেষ হয়েছে বলে জানানো হয়েছে, এমপি অফিস যাচাই করছে', 'Work reported done; the MP office is checking it');
  return jsonb_build_object('referral', w.referral_id, 'stage', 'done');
end $$;

-- 7. MP office: check the finished work ---------------------------------------------------------------------------------------------
create or replace function work_for_checker(p_referral uuid) returns work_orders
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype; i issues%rowtype;
begin
  select * into w from work_orders where referral_id = p_referral for update;
  if not found then raise exception 'work order not found' using errcode = 'JK404'; end if;
  select * into i from issues where id = w.issue_id;
  if not office_can(i.constituency_id, 'view', i.assigned_to) then raise exception 'work order not found' using errcode = 'JK404'; end if;
  if not office_can(i.constituency_id, 'resolve', i.assigned_to) then raise exception 'not allowed' using errcode = '42501'; end if;
  if w.stage <> 'done' then raise exception 'nothing is waiting for a check' using errcode = 'JK003', detail = 'not_done'; end if;
  if w.completed_by is not distinct from auth.uid() then raise exception 'the person who did the work cannot check it' using errcode = 'JK003', detail = 'self_review'; end if;
  return w;
end $$;
revoke all on function work_for_checker(uuid) from public, anon, authenticated;

create or replace function work_verify(p_referral uuid, p_note text, p_photos uuid[], p_request_id text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype; n text := nullif(btrim(coalesce(p_note, '')), ''); m uuid; res jsonb;
begin
  w := work_for_checker(p_referral);
  if n is null or char_length(n) not between 5 and 1000 then raise exception 'a resolution note is required' using errcode = 'JK002', detail = 'resolution_note'; end if;
  if coalesce(array_length(p_photos, 1), 0) = 0
     or exists (select 1 from unnest(p_photos) x(id) where not exists (select 1 from issue_media im where im.id = x.id and im.referral_id = w.referral_id and im.phase <> 'report'))
     or not exists (select 1 from issue_media im where im.id = any(p_photos) and im.phase = 'completion') then
    raise exception 'choose at least one photo of the finished work to publish' using errcode = 'JK002', detail = 'photos';
  end if;
  foreach m in array p_photos loop
    perform review_issue_media(m, 'public', 'approved');   -- refuses an unfinished or infected file, and audits
  end loop;
  update work_orders set stage = 'verified', verified_by = auth.uid(), verified_at = now(), updated_at = now() where referral_id = w.referral_id;
  update issue_agency_referrals set task_status = 'closed', closed_at = now() where id = w.referral_id;
  perform work_log(w.referral_id, 'verified', w.completion_note);
  res := transition_issue(w.issue_id, 'resolved', jsonb_build_object('resolution_note', n), p_request_id);
  perform audit_write('work.verified', 'issue', w.issue_id::text, jsonb_build_object('stage', 'done'), jsonb_build_object('stage', 'verified'), jsonb_build_object('referral', w.referral_id, 'photos', array_length(p_photos, 1)));
  perform work_notify_engineers(w.referral_id, 'work:' || w.referral_id || ':verified', 'আপনার কাজ যাচাই হয়েছে', 'Your work was checked and accepted');
  return res || jsonb_build_object('referral', w.referral_id, 'stage', 'verified');
end $$;

create or replace function work_return(p_referral uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w work_orders%rowtype; why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  w := work_for_checker(p_referral);
  if why is null or char_length(why) not between 5 and 500 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  update work_orders set stage = 'returned', return_reason = why, completed_by = null, completed_at = null, updated_at = now() where referral_id = w.referral_id;
  perform work_log(w.referral_id, 'returned', null, why);
  perform audit_write('work.returned', 'issue', w.issue_id::text, jsonb_build_object('stage', 'done'), jsonb_build_object('stage', 'returned'), jsonb_build_object('referral', w.referral_id));
  perform work_notify_engineers(w.referral_id, 'work:' || w.referral_id || ':returned:' || extract(epoch from now())::bigint, 'কাজটি আবার দেখতে ফেরত পাঠানো হয়েছে', 'A work order was sent back to you');
  return jsonb_build_object('referral', w.referral_id, 'stage', 'returned');
end $$;

-- If the office settles the report some other way, an open order ends with it.
create or replace function work_cancel_on_settle() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status in ('resolved','closed','rejected','duplicate','out_of_jurisdiction') then
    update work_orders set stage = 'cancelled', updated_at = now() where issue_id = new.id and stage in ('sent','accepted','inspected','scheduled','in_progress','done','returned');
  end if;
  return new;
end $$;
drop trigger if exists work_cancel_on_settle_trg on issues;
create trigger work_cancel_on_settle_trg after update on issues for each row execute function work_cancel_on_settle();

-- 8. Administrator: mark an agency as one that carries out work ----------------------------------------------------------------------
create or replace function admin_set_agency_executes(p_key text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  update agencies set executes_work = coalesce(p_on, false) where key = p_key;
  if not found then raise exception 'agency not found' using errcode = 'JK404'; end if;
  perform audit_write('agency.executes_work', 'agency', p_key, null, jsonb_build_object('executes_work', coalesce(p_on, false)));
  return jsonb_build_object('key', p_key, 'executes_work', coalesce(p_on, false));
end $$;

revoke all on function work_offices(text), work_send(uuid, uuid, text, date, boolean, boolean, text), work_mine(), work_photos(uuid), work_set_stage(uuid, text, text, date),
  work_decline(uuid, text), work_photo_add(uuid, text, text, text, integer, integer, integer, text, text), work_photo_remove(uuid), work_submit(uuid, text),
  work_verify(uuid, text, uuid[], text), work_return(uuid, text), admin_set_agency_executes(text, boolean), work_cancel_on_settle() from public, anon;
grant execute on function work_offices(text), work_send(uuid, uuid, text, date, boolean, boolean, text), work_mine(), work_photos(uuid), work_set_stage(uuid, text, text, date),
  work_decline(uuid, text), work_photo_add(uuid, text, text, text, integer, integer, integer, text, text), work_photo_remove(uuid), work_submit(uuid, text),
  work_verify(uuid, text, uuid[], text), work_return(uuid, text), admin_set_agency_executes(text, boolean) to authenticated;

-- 9. No shortcuts -------------------------------------------------------------------------------------------------------------------
-- The text-only close of 0030 cannot be used to skip the photos and the check.
create or replace function liaison_close_task(p_referral uuid, p_evidence text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r issue_agency_referrals%rowtype;
begin
  if liaison_for_referral(p_referral) is null then raise exception 'referral not found' using errcode = 'JK404'; end if;
  if exists (select 1 from work_orders where referral_id = p_referral) then raise exception 'a work order is finished from the engineer screen' using errcode = 'JK003', detail = 'use_work_submit'; end if;
  if char_length(btrim(coalesce(p_evidence, ''))) < 5 then raise exception 'evidence is required to close' using errcode = 'JK002', detail = 'evidence'; end if;
  select * into r from issue_agency_referrals where id = p_referral for update;
  if r.task_status = 'closed' then raise exception 'already closed' using errcode = 'JK003', detail = 'closed'; end if;
  update issue_agency_referrals set task_status = 'closed', closed_at = now(), closure_evidence = left(btrim(p_evidence), 500),
    acknowledged_at = coalesce(acknowledged_at, now()), notes = coalesce(nullif(left(btrim(coalesce(p_note, '')), 500), ''), notes) where id = r.id;
  perform audit_write('referral.close', 'issue', r.issue_id::text, jsonb_build_object('task_status', r.task_status), jsonb_build_object('task_status', 'closed'), jsonb_build_object('referral', r.id));
  return jsonb_build_object('referral', r.id, 'task_status', 'closed');
end $$;

-- Only an administrator gives anyone an engineer account, so an MP office cannot make its own "engineer" and check its own work.
create or replace function create_office_invitation(p_email text, p_constituency text, p_role text, p_representative uuid default null, p_agency uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c constituencies%rowtype; tok text := encode(extensions.gen_random_bytes(24), 'hex'); v office_invitations%rowtype;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found then raise exception 'area not found' using errcode = 'JK404'; end if;
  if is_admin() then null;
  elsif office_can(c.id, 'assign', null) and p_role in ('case_officer', 'agency_liaison') then
    if p_role = 'agency_liaison' and exists (select 1 from agencies where id = p_agency and executes_work) then
      raise exception 'only an administrator invites an engineer office' using errcode = '42501';
    end if;
  else
    if office_can(c.id, 'view', null) then raise exception 'not allowed' using errcode = '42501'; end if;
    raise exception 'area not found' using errcode = 'JK404';
  end if;
  if p_role = 'mp' and not exists (select 1 from representatives r join representative_constituencies rc on rc.representative_id = r.id
      where r.id = p_representative and r.verification_status = 'verified' and rc.constituency_id = c.id) then
    raise exception 'an MP invitation needs a verified representative of this area' using errcode = 'JK002', detail = 'representative';
  end if;
  if p_role = 'agency_liaison' and not exists (select 1 from agencies where id = p_agency) then
    raise exception 'a liaison invitation needs an agency' using errcode = 'JK002', detail = 'agency_id';
  end if;
  if exists (select 1 from office_invitations where lower(email) = lower(p_email) and constituency_id = c.id and status = 'pending' and expires_at > now()) then
    raise exception 'an invitation is already pending' using errcode = 'JK003', detail = 'already_invited';
  end if;
  insert into office_invitations (email, constituency_id, office_role, representative_id, agency_id, invited_by, token_hash)
  values (btrim(p_email), c.id, p_role, case when p_role = 'mp' then p_representative end, case when p_role = 'agency_liaison' then p_agency end, auth.uid(), encode(extensions.digest(tok, 'sha256'), 'hex')) returning * into v;
  perform audit_write('invitation.create', 'office_invitation', v.id::text, null, jsonb_build_object('role', p_role, 'constituency', p_constituency), jsonb_build_object('email_domain', split_part(lower(p_email), '@', 2)));
  return jsonb_build_object('id', v.id, 'token', tok, 'expires_at', v.expires_at);
exception when check_violation then raise exception 'invalid invitation' using errcode = 'JK002', detail = 'email';
end $$;

create or replace function office_set_role(p_member uuid, p_role text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m office_members%rowtype; adm boolean := is_admin(); why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  m := office_member_for_change(p_member);
  if p_role not in ('case_officer', 'office_manager', 'mp', 'agency_liaison') then raise exception 'role' using errcode = 'JK002', detail = 'role'; end if;
  if why is null or char_length(why) < 5 or char_length(why) > 300 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  if p_role = m.office_role then raise exception 'already has this role' using errcode = 'JK003', detail = 'same_role'; end if;
  if not adm and p_role not in ('case_officer', 'agency_liaison') then raise exception 'only an administrator makes a manager or an MP' using errcode = '42501'; end if;
  if not adm and p_role = 'agency_liaison' and exists (select 1 from agencies where id = m.agency_id and executes_work) then
    raise exception 'only an administrator makes an engineer account' using errcode = '42501';
  end if;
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

-- An office manager may suspend an engineer account (less access) but only an administrator switches one back on (body of 0112 otherwise unchanged).
create or replace function office_set_member_status(p_member uuid, p_status text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m office_members%rowtype; why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  m := office_member_for_change(p_member);
  if p_status not in ('active', 'suspended') then raise exception 'status' using errcode = 'JK002', detail = 'status'; end if;
  if why is null or char_length(why) < 5 or char_length(why) > 300 then raise exception 'a reason is required' using errcode = 'JK002', detail = 'reason'; end if;
  if p_status = m.status then raise exception 'already in this status' using errcode = 'JK003', detail = 'same_status'; end if;
  if p_status = 'active' and not is_admin() and m.office_role = 'agency_liaison' and exists (select 1 from agencies where id = m.agency_id and executes_work) then
    raise exception 'only an administrator switches an engineer account back on' using errcode = '42501';
  end if;
  if p_status = 'suspended' and m.office_role = 'office_manager' and m.status = 'active' and office_other_active_managers(m.constituency_id, m.id) = 0 then
    raise exception 'the office would have no manager' using errcode = 'JK003', detail = 'last_manager';
  end if;
  update office_members set status = p_status where id = m.id;
  perform audit_write('staff.status_change', 'office_member', m.id::text, jsonb_build_object('status', m.status), jsonb_build_object('status', p_status),
    jsonb_build_object('reason', why, 'constituency', m.constituency_id));
  return jsonb_build_object('id', m.id, 'status', p_status);
end $$;

-- The setup screen lists which office a waiting invitation is for. Rows stay limited by office_invitations_select.
grant select (agency_id) on office_invitations to authenticated;

-- 10. Erasure keeps the record of public work: an engineer's photos stay, without their name (body of 0300 otherwise unchanged). ------------
create or replace function erase_user_data_unchecked(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare paths text[]; vpaths text[]; n_issues int;
begin
  if not exists (select 1 from profiles where id = p_user) then return jsonb_build_object('erased', false); end if;
  update issue_media set uploader_id = null where uploader_id = p_user and phase <> 'report';
  select coalesce(array_agg(p), '{}') into paths from (
    select storage_path as p from issue_media where uploader_id = p_user and media_type <> 'video'
    union all select poster_path from issue_media where uploader_id = p_user and media_type = 'video' and poster_path like '%/posters/%') s;
  select coalesce(array_agg(p), '{}') into vpaths from (
    select storage_path as p from issue_media where uploader_id = p_user and media_type = 'video'
    union all select poster_path from issue_media where uploader_id = p_user and media_type = 'video' and poster_path is not null and poster_path not like '%/posters/%') s;
  delete from issue_media where uploader_id = p_user;
  delete from push_subscriptions where user_id = p_user;
  delete from notification_deliveries where user_id = p_user;
  delete from notifications where user_id = p_user;
  delete from follows where user_id = p_user;
  delete from issue_affected where user_id = p_user;
  delete from user_preferences where user_id = p_user;
  delete from idempotency_keys where user_id = p_user;
  update consents set withdrawn_at = coalesce(withdrawn_at, now()) where user_id = p_user;
  update issue_feedback set comment = null where user_id = p_user;
  update issues set lat = null, lng = null where reporter_id = p_user;
  get diagnostics n_issues = row_count;
  update ideas set body = '[removed by the author]', title = '[removed]' where author_id = p_user;
  update questions set body = '[removed by the author]', title = '[removed]' where asker_id = p_user;
  update question_messages set body = '[removed by the author]' where author_id = p_user;
  update profiles set display_name = 'Deleted user', avatar_path = null, account_status = 'deleted', updated_at = now() where id = p_user;
  update deletion_requests set status = 'completed', completed_at = now() where user_id = p_user and status = 'requested';
  perform audit_write('privacy.erased', 'profile', p_user::text, null,
    jsonb_build_object('issues_kept', n_issues, 'photos_removed', coalesce(array_length(paths, 1), 0), 'videos_removed', coalesce(array_length(vpaths, 1), 0)), '{}');
  return jsonb_build_object('erased', true, 'storage_paths', to_jsonb(paths), 'video_paths', to_jsonb(vpaths));
end $$;
revoke all on function erase_user_data_unchecked(uuid) from public, anon, authenticated, service_role;

-- 11. Switch ------------------------------------------------------------------------------------------------------------------------
insert into feature_flags (key, enabled, data_status, description) values
  ('work_orders', false, 'planned', 'Engineer office work orders: send, work stages, completion photos, MP office check (switch on after an engineer office account exists)')
on conflict (key) do nothing;
