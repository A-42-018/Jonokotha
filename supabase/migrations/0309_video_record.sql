-- NT-V2 (notices track): data-friendly recording and resumable upload. Written by developer 2 WITHOUT database access: NOT applied, NOT run against a database.
-- Needs 0032 (bucket issue-video, issue_media), 0300 (issue_media columns), feature_flags and app_settings. Every statement can be re-run safely.
--
-- What the spikes decided (docs/video.md): the resumable (TUS) upload with a signed token and the 50 MB project limit were NOT tested on a real phone or on hosted
-- Storage, so the safe path is chosen: the bucket takes 50 MB and 3GP, the plain signed upload stays the default, and the insert-only fallback policy below is
-- already here so that resumable upload can be switched on with the server flag `video_resumable` without another migration. The flag starts OFF.

-- 1. The bucket: 50 MB and 3GP (phones that record 3GP, mostly old Android) -------------------------------------------------------------------------------------
-- A hosted project can cap files below this (the plan's global limit): the bucket limit is then not the effective one. See docs/video.md, spike 4.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('issue-video', 'issue-video', false, 50000000, array['video/mp4','video/webm','video/quicktime','video/3gpp'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;

-- The table's own size check (0015) stopped at 20 MB, so a video between 20 and 50 MB failed on insert. A photo stays at 20 MB.
alter table issue_media drop constraint if exists issue_media_bytes_check;
alter table issue_media add constraint issue_media_bytes_check
  check (bytes is null or bytes between 1 and case when media_type = 'video' then 50000000 else 20000000 end);

-- 2. A daily limit of video slots per person --------------------------------------------------------------------------------------------------------------------
-- The photo limit counts per issue; a video is large, so a person gets a few slots a day however many issues they open. A slot that is cancelled is deleted and
-- does not count; a rejected one does (so repeated bad uploads cannot be used to fill storage).
insert into app_settings (key, value, description) values
  ('video_daily_limit', '5'::jsonb, 'How many video upload slots one person can start in 24 hours. A starting figure, to be set from real storage costs.')
on conflict (key) do nothing;

create or replace function video_start_allowed() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare lim integer := coalesce((select (value #>> '{}')::integer from app_settings where key = 'video_daily_limit'), 5);
begin
  if auth.uid() is null then return false; end if;
  return (select count(*) from issue_media where uploader_id = auth.uid() and media_type = 'video' and created_at > now() - interval '24 hours') < lim;
end $$;
revoke all on function video_start_allowed() from public, anon;
grant execute on function video_start_allowed() to authenticated;

-- 3. Fallback storage policy for resumable upload ------------------------------------------------------------------------------------------------------------------
-- Whether the resumable endpoint of Storage accepts the signed upload token was NOT confirmed (docs/video.md, spike 1), so this path uses the person's own session and an insert policy. The policy only lets a
-- signed-in person CREATE an object in issue-video whose path is the storage_path of THEIR OWN video row that is still waiting for its upload. No select, no
-- update, no delete: reading and removing stay with the server (signed links and the service role), and the server still inspects the stored file ("complete").
-- The check lives in a function so it does not depend on who may read issue_media under row level security: it looks only at the caller's own row.
create or replace function video_own_open_slot(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from issue_media m
     where m.storage_path = p_name and m.uploader_id = auth.uid() and m.media_type = 'video' and m.upload_status = 'awaiting_upload');
$$;
revoke all on function video_own_open_slot(text) from public, anon;
grant execute on function video_own_open_slot(text) to authenticated;

do $$ begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists issue_video_own_slot_insert on storage.objects;
    create policy issue_video_own_slot_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'issue-video' and public.video_own_open_slot(name));
  end if;
end $$;

-- 4. Server flag: resumable upload (off until a real-phone test on hosted Storage passes) ------------------------------------------------------------------------------
insert into feature_flags (key, enabled, data_status, description) values
  ('video_resumable', false, 'planned', 'Resumable (TUS) video upload with chunks and resume. Switch on only after the hosted-Storage and real-phone test in docs/video.md')
on conflict (key) do nothing;
