-- WP 9 (same-photo hint). issue_media.content_hash (sha256 of the stored, re-encoded photo bytes; no metadata, no personal data) is already filled at upload.
-- This adds an index and a staff-only function that names OTHER reports holding a photo with the same hash. It is a hint for a person: it never changes, merges or closes anything.
-- Only reports the caller may view are returned (office_can), and only the public reference. Safe to run twice. NOT applied to any database yet.
create index if not exists issue_media_hash_idx on issue_media (content_hash) where content_hash is not null;

create or replace function issue_photo_matches(p_issue uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v issues%rowtype; r jsonb;
begin
  select * into v from issues where id = p_issue;
  if not found or not office_can(v.constituency_id, 'view', v.assigned_to) then raise exception 'issue not found' using errcode = 'JK404'; end if;
  select coalesce(jsonb_agg(distinct o.ref), '[]'::jsonb) into r
    from issue_media m
    join issue_media m2 on m2.content_hash = m.content_hash and m2.issue_id <> m.issue_id
    join issues o on o.id = m2.issue_id
   where m.issue_id = v.id and m.content_hash is not null and m.media_type = 'image'
     and m2.media_type = 'image' and office_can(o.constituency_id, 'view', o.assigned_to);
  return jsonb_build_object('refs', r);
end $$;
revoke all on function issue_photo_matches(uuid) from public, anon;
grant execute on function issue_photo_matches(uuid) to authenticated;
