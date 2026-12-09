-- NT-V1 (notices track): video correctness. Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs: 0015 (issue_media, review_issue_media), 0021 / 0061 / 0074 / 0083 (erasure and retention), 0032 (video columns).
-- Redefines (see docs/notices-track.md, shared-object registry): erase_user_data_unchecked, run_retention, review_issue_media, issue_media_limit.
-- Every statement can be re-run safely.

-- 1. Facts the server learns from the stored file and the office's review checklist ---------------------------------------------------------
alter table issue_media add column if not exists has_audio boolean;
alter table issue_media add column if not exists container_brand text check (container_brand is null or char_length(container_brand) <= 12);
alter table issue_media add column if not exists review_checklist jsonb;

-- 2. One video per issue: a stale upload slot (never completed) no longer blocks a retry (E2) ----------------------------------------------
create or replace function issue_media_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare lim integer := coalesce((select (value #>> '{}')::integer from app_settings where key = 'max_media_per_issue'), 5);
begin
  if new.media_type = 'video' and exists (
       select 1 from issue_media where issue_id = new.issue_id and media_type = 'video' and upload_status <> 'rejected'
         and not (upload_status = 'awaiting_upload' and created_at < now() - interval '2 hours')) then
    raise exception 'only one video per issue' using errcode = 'JK003', detail = 'video_limit';
  end if;
  if (select count(*) from issue_media where issue_id = new.issue_id and media_type = 'image') >= lim and new.media_type = 'image' then
    raise exception 'too many photos on this issue' using errcode = 'JK003', detail = 'media_limit';
  end if;
  return new;
end $$;

-- A slot that was never completed is rejected after 24 hours; the paths come back so the caller can remove the objects (E2). Service role only.
create or replace function sweep_stale_video_uploads() returns jsonb language plpgsql security definer set search_path = public as $$
declare paths jsonb;
begin
  with stale as (
    update issue_media set upload_status = 'rejected'
     where media_type = 'video' and upload_status = 'awaiting_upload' and created_at < now() - interval '24 hours'
    returning storage_path)
  select coalesce(jsonb_agg(storage_path), '[]'::jsonb) into paths from stale;
  if jsonb_array_length(paths) > 0 then
    perform audit_write('video.stale_swept', 'system', 'video', null, jsonb_build_object('rejected', jsonb_array_length(paths)), '{}');
  end if;
  return jsonb_build_object('rejected', jsonb_array_length(paths), 'video_paths', paths);
end $$;
revoke all on function sweep_stale_video_uploads() from public, anon, authenticated;
grant execute on function sweep_stale_video_uploads() to service_role;

-- 3. Review: only a finished, clean upload can be approved; a public video needs the four-point checklist (E5) ---------------------------------
-- The four-argument form is the real one; the old three-argument form stays (same name, same result) and calls it without a checklist.
create or replace function review_issue_media(p_media uuid, p_visibility text, p_status text, p_checklist jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m issue_media%rowtype; i issues%rowtype; k text; list jsonb := null;
begin
  select * into m from issue_media where id = p_media;
  if not found then raise exception 'media not found' using errcode = 'JK404'; end if;
  select * into i from issues where id = m.issue_id;
  if not office_can(i.constituency_id, 'update', i.assigned_to) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_visibility not in ('private','office','public') or p_status not in ('approved','rejected') then
    raise exception 'invalid visibility or status' using errcode = 'JK002', detail = 'visibility';
  end if;
  if p_status = 'rejected' and p_visibility = 'public' then raise exception 'a rejected photo cannot be public' using errcode = 'JK002', detail = 'visibility'; end if;
  if p_status = 'approved' then
    if m.upload_status <> 'ready' then raise exception 'the upload is not finished' using errcode = 'JK003', detail = 'media_not_ready'; end if;
    if m.scan_status = 'infected' then raise exception 'the file failed the safety check' using errcode = 'JK003', detail = 'media_infected'; end if;
  end if;
  if m.media_type = 'video' and p_status = 'approved' and p_visibility = 'public' then
    foreach k in array array['no_bystanders', 'no_children', 'no_plates', 'sound_ok'] loop
      if coalesce(p_checklist ->> k, '') <> 'true' then raise exception 'public video needs the checklist' using errcode = 'JK002', detail = 'checklist'; end if;
    end loop;
    list := jsonb_build_object('no_bystanders', true, 'no_children', true, 'no_plates', true, 'sound_ok', true, 'reviewed_by', auth.uid(), 'reviewed_at', now());
  end if;
  update issue_media set visibility = p_visibility, moderation_status = p_status, review_checklist = coalesce(list, review_checklist) where id = p_media;
  perform audit_write('issue_media.review', 'issue_media', p_media::text, jsonb_build_object('visibility', m.visibility, 'status', m.moderation_status),
                      jsonb_build_object('visibility', p_visibility, 'status', p_status, 'checklist', list is not null), jsonb_build_object('issue', i.ref));
  return jsonb_build_object('id', p_media, 'visibility', p_visibility, 'moderation_status', p_status);
end $$;
revoke all on function review_issue_media(uuid, text, text, jsonb) from public, anon;
grant execute on function review_issue_media(uuid, text, text, jsonb) to authenticated;

create or replace function review_issue_media(p_media uuid, p_visibility text, p_status text) returns jsonb
language sql security definer set search_path = public as $$ select review_issue_media(p_media, p_visibility, p_status, null::jsonb) $$;
revoke all on function review_issue_media(uuid, text, text) from public, anon;
grant execute on function review_issue_media(uuid, text, text) to authenticated;

-- 4. Erasure: photos and posters (bucket issue-media) and videos (bucket issue-video) are returned separately (G3) -----------------------------
-- Same body as erase_user_data in 0021 (kept as the "unchecked" function by 0061); only the path lists differ.
create or replace function erase_user_data_unchecked(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare paths text[]; vpaths text[]; n_issues int;
begin
  if not exists (select 1 from profiles where id = p_user) then return jsonb_build_object('erased', false); end if;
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

-- 5. Retention: the 0061 sweep, plus the video paths of erased accounts, plus private videos of closed issues once a period is decided (G3) -----
insert into app_settings (key, value, description) values
  ('video_retention_days_after_close', 'null'::jsonb, 'Days after a report closes before its private videos are deleted. null = not enforced (the period is not decided yet).'),
  ('video_storage_alert_bytes', '5000000000'::jsonb, 'Total size of stored videos above which the health check should warn (bytes). A starting figure, to be set from real plan limits.')
on conflict (key) do nothing;

insert into retention_policies (data_class, description, retain_days, action, basis, legal_hold_applies, status, enforced_by) values
  ('uploaded_videos', 'Video evidence attached to reports (and their poster images)', null, 'delete',
   'Period not decided: waiting for counsel. The mechanism exists and does nothing until the setting video_retention_days_after_close is set.', true, 'proposed', 'run_retention (erasure; closed reports once the setting is set)')
on conflict (data_class) do nothing;

create or replace function run_retention() returns jsonb language plpgsql security definer set search_path = public as $$
declare n_idem int; n_rl int; n_notif int; n_deliv int; n_ai int; n_vid int := 0; u record; v record; erased int := 0; held int := 0;
        paths jsonb := '[]'; vpaths jsonb := '[]'; r jsonb; vdays integer;
begin
  delete from idempotency_keys where expires_at < now(); get diagnostics n_idem = row_count;
  delete from rate_limits where window_start < now() - interval '1 day'; get diagnostics n_rl = row_count;
  delete from notifications where retention_until is not null and retention_until < now(); get diagnostics n_notif = row_count;
  delete from notification_deliveries where status in ('sent', 'skipped', 'dead') and created_at < now() - interval '90 days'; get diagnostics n_deliv = row_count;
  delete from ai_runs where retention_until is not null and retention_until < now(); get diagnostics n_ai = row_count;
  for u in select user_id from deletion_requests where status = 'requested' and requested_at < now() - interval '14 days' loop
    r := erase_user_data(u.user_id);
    if coalesce((r ->> 'held')::boolean, false) then held := held + 1;
    else paths := paths || coalesce(r -> 'storage_paths', '[]'); vpaths := vpaths || coalesce(r -> 'video_paths', '[]'); erased := erased + 1; end if;
  end loop;
  -- Private videos of closed reports, only when a period has been decided and set, and never under a legal hold.
  vdays := (select (value #>> '{}')::integer from app_settings where key = 'video_retention_days_after_close');
  if vdays is not null and vdays > 0 then
    for v in select m.id, m.storage_path, m.poster_path from issue_media m join issues i on i.id = m.issue_id
              where m.media_type = 'video' and m.visibility <> 'public' and i.status = 'closed'
                and coalesce(i.closed_at, i.resolved_at) < now() - make_interval(days => vdays)
                and not exists (select 1 from legal_holds h where h.released_at is null and h.subject_type = 'issue' and h.subject_id = i.id::text) loop
      vpaths := vpaths || to_jsonb(v.storage_path);
      if v.poster_path is not null then
        if v.poster_path like '%/posters/%' then paths := paths || to_jsonb(v.poster_path); else vpaths := vpaths || to_jsonb(v.poster_path); end if;
      end if;
      delete from issue_media where id = v.id;
      n_vid := n_vid + 1;
    end loop;
  end if;
  perform audit_write('privacy.retention_run', 'system', 'retention', null,
    jsonb_build_object('idempotency_keys', n_idem, 'rate_limits', n_rl, 'notifications', n_notif, 'deliveries', n_deliv, 'ai_runs', n_ai, 'accounts_erased', erased, 'accounts_held', held, 'videos_removed', n_vid), '{}');
  return jsonb_build_object('idempotency_keys', n_idem, 'rate_limits', n_rl, 'notifications', n_notif, 'deliveries', n_deliv, 'ai_runs', n_ai, 'accounts_erased', erased,
    'accounts_held', held, 'videos_removed', n_vid, 'storage_paths', paths, 'video_paths', vpaths);
end $$;
revoke all on function run_retention() from public, anon, authenticated;
grant execute on function run_retention() to service_role;
