# Video operations: storage, clean-up and erasure

Who: the person who runs the service. Background and limits: `docs/video.md`. Migrations 0300 and 0309 hold the database side; both were applied to the production database on 2026-12-11, but none of the checks below has been run on a real project.

## Every week while video is on

1. **Storage used.** In the Supabase dashboard (Storage), or in the SQL editor with a read-only query:

   ```sql
   select bucket_id, count(*), pg_size_pretty(sum((metadata->>'size')::bigint)) from storage.objects where bucket_id in ('issue-video','issue-media') group by 1;
   ```

   The setting `video_storage_alert_bytes` (0300) is the figure to compare with (starting value 5,000,000,000 bytes). **Nothing sends an alert by itself**: this look is the alert until one is built.
2. **Stuck uploads.** The daily maintenance job (`/api/internal/maintenance`) calls the stale-upload sweep. Confirm it ran (`docs/runbooks/scheduling.md`), and that no row older than a day is still waiting:

   ```sql
   select count(*) from issue_media where media_type = 'video' and upload_status = 'awaiting_upload' and created_at < now() - interval '24 hours';
   ```

## If storage grows too fast

In this order, each reversible:

1. Lower `video_daily_limit` (starting figure 5).
2. Switch the server flag `video_reports` off. Reports and photos keep working; people are told video is off.
3. Ask for the retention period to be decided (below). Do not delete evidence by hand.

## Retention (not decided)

`video_retention_days_after_close` is empty, so **no video is removed because of age**, and the screens say the period is not decided. When counsel decides it (decision D-03), set the number of days; the retention job then removes private videos of closed reports older than that. Update the privacy notice the same day.

## Checking that erasure really removes files

Do this on staging with a test account before launch, and after any change to the erasure function:

1. Report a problem with a photo and a video, wait for both to finish.
2. Note the paths in `issue_media` for that account.
3. Run the account erasure as the privacy flow does.
4. List both buckets (`issue-video`, and `issue-media` including `posters/`): none of the noted paths may remain.

## A video that should not be visible

Office staff set it to rejected on the case page (`MediaReview`); a public report can be hidden through moderation (`docs/aibc/runbooks/content-takedown.md`). A signed link already handed out stays valid for up to an hour.
