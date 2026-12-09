# Notices track: plan for developer 2

A separate plan from `.claude/master-plan-final-round.md`, written 2026-12-09 at the user's request ("completely different plan" for another developer, on a different branch). It is built from a read-only review of the code as it is on `final-round`. Coordination rules with the master plan are in its section 9 and in section 4 below.

**User's instruction: no dates; quality first; full plan; nothing skipped.** Every package is required. The order comes only from dependencies. Appendix A lists every item, and `node .claude/notices-coverage-check.mjs` fails if any item has no package, names an unknown package, or has a bad status.

## The six features (the user's words, cleaned up)

1. **F1** A public notice board of recent government announcements (example: the recent government announcement banning sucker fish, সাকার মাছ).
2. **F2** Video upload when reporting a problem ("there is no video upload option").
3. **F3** An area-wise MP and government notice board.
4. **F4** Minister and State Minister dashboards, plus a ministry-wise feed.
5. **F5** The MP's ongoing and upcoming works.
6. **F6** Government public advertisements.

## User decisions (2026-12-09)

- Government advertisements are **free public-service listings** (tenders, job circulars, awareness campaigns and similar): labelled as official, no tracking, no paid ranking, no commercial ads. The project rule "citizens free, no ads, no data sale, no party money" stays.
- Notices come from **both** an automatic collector of official government websites, where a person approves every item before it shows, **and** direct posts by verified offices (MP offices, local government, ministries and departments).
- **Admins and moderators** may approve collected notices.
- The collector runs **every hour**, using the project's existing GitHub Actions schedule; the daily Vercel job stays as a backup.
- The **"নোটিশ / Notices" link goes in the main menu bar.**

## What the code already has (so nothing is rebuilt)

- **Video:** already built as WP 17a / B5.6 but unfinished: `src/components/report/VideoPicker.tsx`, `src/lib/video-client.ts` (20,000,000 bytes, 180 s, mp4/webm/quicktime), `src/lib/video.ts` (signed upload to bucket `issue-video`), routes `src/app/api/v1/issues/[ref]/video/**` behind the server flag `video_reports`. Nine gaps (G1 to G9) and seven further problems (E1 to E7) are listed in Appendix A. A normal phone video is far larger than 20 MB for 180 s, and the quick "AI draft" path skips the evidence step where the video button lives, so in practice citizens do not see or cannot use video.
- **Notices:** constituency `announcements` (0017, MP approval 0030/0113, notify trigger 0035, search 0116), `area_alerts` (0073), platform `service_notices` (0061). No national or ministry notices, no source link, category, issuer, closing date or attachments on announcements, and no public notice-board page.
- **Government structure:** `agencies` (no parent or ministry), referrals, agency liaison portal, AI routing. No ministries, departments, ministers or state ministers anywhere.
- **Areas:** `admin_units` and `constituency_units` (0033) exist with no real data loaded; the browser calls `/areas`, which does not exist on the server.
- **Works:** `projects` and `project_milestones` (0017, extended 0032, 0071, 0113): planned is roughly upcoming, in_progress is ongoing. No link to the MP or to an implementing body, no import, no events.
- **Ingestion:** framework in 0060 and `src/lib/ingest/` (polite fetch, robots.txt, licence before enabling); no RSS or HTML-table parser; text only, no PDFs.

## 1. Rules

1. CLAUDE.md standing rules apply: **no Claude co-author or attribution line in any commit message**, no competitor names anywhere (`npm run check:names`), the local project is the only truth about Jonokotha.
2. Every fact comes from a real source with a link and a checked date. Samples use a "Sample Ministry" with `is_demo` and never imitate a real office. The AI only summarises fetched official text, and a person approves.
3. Checks before a package is reported done:
   - always: `npm run typecheck`, `npm run lint`, `npm test`, `npm run check:names`;
   - if `src/` changed: `npm run build`, then `npm run check:bundle`;
   - for a migration: `npm run lint:migrations`, `npm run test:db` (Docker and local Supabase) and `npm run check:migration-order`;
   - if `src/lib/ai` changed: `npm run eval`, then `npm run eval:gate`;
   - for UI: the matching Playwright spec (axe, Bangla and English, 375 and 1280 px);
   - a `docs/api-v1.md` row for every new route, and RLS coverage lines (`tests/rls/coverage.test.ts`) for every new table or view.
4. Report what was and was not verified.
5. First-load budget: JavaScript on `/` stays at or under 150 KB gzip (`tests/e2e/perf.spec.ts`; about 0.4 KB headroom today). Only the `notices` flag and the `navNotices` string go into first-load code. Every other build-time flag goes in a new `src/lib/flags-nt.ts`, and every new string group is page-scoped through `GroupDict` and `src/lib/client-dict.ts`.
6. Follow the project's module pattern (see the consultations module): migrations with RLS in the same file and select-only policies; writes only through `security definer` audited functions (`audit_write`, JK001/JK002/JK003/JK404); `public_*` views for anonymous reads with small counts suppressed; services in `src/lib/*.ts`; routes as one-line `run()` calls; strings with `pair(bn, en)`.
7. **Every phase starts in a fresh session from a ready-to-paste prompt, and every phase ends by writing the next phase's prompt** into section 11 and into the phase's final commit message (user's rule, 2026-12-09; details in section 11).

## 2. Branches and pushing

- Integration branch **`notices-track`** (created from `final-round` on 2026-12-09). Package branches **`nt/<package>`** (for example `nt/v1-video-fixes`), each in its own worktree or clone. Never create a branch named exactly `nt`: git cannot hold both `x` and `x/y`.
- At the start of each package, merge `final-round` into `notices-track` (forward only).
- Developer 2 commits on `nt/*`, pushes `nt/*` and `notices-track`, and merges an `nt/*` branch into `notices-track` with `--no-ff` only after its checks pass. Never commit to `main` or `final-round`, never `--no-verify`, never force-push.
- Merging `notices-track` into `final-round` or `main`, deploying, and switching flags on in production are the user's decisions.

## 3. Migrations 0300 to 0349

| No. | Package | Content |
|---|---|---|
| 0300 | NT-V1 | Video review hardening, stale uploads, purge of both buckets, retention mechanism |
| 0301 | NT-A1 | `/areas` functions, unit closure, constituency-unit import |
| 0302 | NT-G1 | Government bodies, office holders, category map, agency link |
| 0303 | NT-G2 | Publisher members, invitations, permissions, `gov_can`, MFA |
| 0304 | NT-N1 | Notices core, files bucket, state machine, domain allowlist |
| 0305 | NT-C1 | Ingestion kinds and parsers, staging of collected notices |
| 0306 | NT-W1 | Project links, `area_events`, event approvals |
| 0307 | NT-N2 | Public views, board functions, search, follows, notifications, open data |
| 0308 | NT-M1 | Statistics for one body, with suppression |
| 0309 | NT-V2 | 50 MB cap, 3GP, daily limit, storage policy fallback for resumable upload |
| 0310 to 0339 | spare | Forward fixes |
| 0340 to 0349 | reconcile | Migrations needed when merging with master-plan packages |

- A migration may depend only on lower numbers, so packages merge in the order of section 6. Every file can be re-run safely (`if not exists`, `create or replace`, guarded blocks).
- Migrations reach staging or production only from `notices-track`, in number order, never from a package branch.
- **Out-of-order application.** The master plan uses 0140 to 0153 and tier 5 uses 0160 to 0299, so whichever track reaches production second meets lower numbers than the last one applied. `supabase db push` then needs `--include-all`. Rule: run the dry run first (`scripts/migrate-env.sh` or the Migrate workflow) and use `--include-all` only when the dry-run list equals exactly the expected files; record the list in the approval. Write this up as "Two tracks, numbers out of order" in `docs/aibc/runbooks/deploy-and-rollback.md` and add the option to `scripts/migrate-env.sh`.
- **New `scripts/migration-order-check.mjs`** (`npm run check:migration-order`, needs Docker): builds database A in number order and database B with 0001 to 0132, then 03xx, then the rest; compares normalised schema dumps and function bodies; any difference is fixed with a migration in 0340 to 0349.

## 4. Coordination with the master plan

- **Shared database objects this track redefines** (registry kept in `docs/notices-track.md`): `erase_user_data_unchecked`, `run_retention`, `review_issue_media`, `issue_media_limit` (0300); `mfa_required` (0303); the `moderation_reports` target-type check adding `notice` (0304); the `ingestion_sources` kind check, `register_ingestion_source`, `ingest_due_sources` (0305); the `approval_requests` target-type check, `decide_approval`, `office_approval_queue`, `public_projects` with columns appended only (0306); `set_search_key`, `search_public` (same signature), the follows constraints and `add_follow` (0307); the `issue-video` bucket limits (0300, 0309).
- **Never touched by this track:** `notify_user`, `trg_notify_announcement`, `save_announcement`, `set_announcement_status` and the channel tables (all BM-6); `src/lib/rate-limit.ts` (SEC-1); `me_feed` (a new `me_notice_feed` is added instead).
- **BM-6:** notices notify through the existing `notify_user` (in-app, push, email) with a new type `gov_notice`. SMS or WhatsApp for urgent notices (`notices.is_urgent`) is done inside BM-6, metered by BM-3, and only with the user's yes (decision D-04).
- **PERF:** only the `notices` flag and `navNotices` go into first-load code; strings are page-scoped. `src/lib/client-dict.ts` has one owner per merge window. The home-page notices block lands only after PERF has merged.
- **P5-6 (malware scanner):** this track adds `scanForMalwareUrl(url)` in `src/lib/media.ts` (fail-closed: "not scanned" without a scanner); P5-6 plugs in the provider.
- **P5-12 (budget lines linked to projects):** both change `public_projects`; columns are appended only, and whoever merges second rebuilds the view with both sets (0340 to 0349 if needed).
- **BM-5 (QR poster, area report card):** this track adds `src/app/print/notice/[ref]` and `src/app/print/board/[key]` (static segments win over `print/[kind]/[ref]`, which is not edited) and reuses `src/components/receipt/QrCode.tsx`.
- **SEC-2:** global MFA enforcement also covers government publishers through `mfa_required`; publishing needs MFA regardless.
- **WP A and WP B1:** NT-C2 adds an optional, additive `documents` parameter to `src/lib/ai/run.ts`; tell those owners first.
- **Files several packages touch** (one line per package, one owner per merge window): `src/lib/strings/index.ts`, `src/lib/client-dict.ts`, `src/lib/flags.ts`, `src/lib/nav-items.ts`, `src/lib/strings/nav.ts`, `src/app/office/layout.tsx`, `src/lib/admin-sections.ts`, `tests/rls/coverage.test.ts`, `docs/api-v1.md`, `package.json`, `src/lib/demo-sim.ts`, `src/lib/auth.ts`, `src/lib/supabase/server.ts`, `src/lib/ai/run.ts`, `src/lib/ingest/run.ts`, `src/components/ReportForm.tsx`.

## 5. Data model (decided)

### Notices: a new `notices` table (0304), not a generalised `announcements`

Generalising `announcements` would make `constituency_id` nullable and break its select policy, `save_announcement`, `set_announcement_status`, `decide_approval`, the notify trigger, the commitments link and the demo reset, and it would collide with BM-6. Notices also have their own lifecycle (collected, approved, corrected, superseded, withdrawn as a visible tombstone), closing dates, scope at any administrative level, an issuing body, attachments and several source links. `announcements` and `area_alerts` are only read through views.

- **Columns:** `id`, `ref` (`NT-YYYY-n`, own sequence), `country_code`; `origin` collector | office | admin (`admin` = a manual entry from an official link when robots.txt blocks collection); `issuer_body_id` (required to publish); `kind`; `topics text[]` from a controlled list; `title_bn`, `title_en`, `summary_bn`, `summary_en`, `summary_source` ai_draft_reviewed | human; `body_bn`, `body_en` (office posts only, 5,000 characters at most; collected items keep only the summary and the link); `memo_no` (official reference, digits normalised); `issued_on` and `closes_at` (as the source states them); `expires_at` (default per kind from the setting `notice_default_expiry_days`); `published_at`; `is_urgent` (admin only); `scope_level` national | division | district | upazila | city | union | ward | constituency; `source_url` (https, domain allowlisted, required for collector and admin origins); `source_checked_at`; `ingestion_record_id`; `ai_run_id`, `ai_flags jsonb`; `duplicate_of`, `correction_of`, `superseded_by`; `created_by`, `submitted_by`, `approved_by`, `self_published`, `withdrawn_by`, `withdraw_reason`, `hidden_reason`, `review_note`; `search_key`, `is_demo`, timestamps.
- **Kinds:** notice, press_release, gazette, circular, order, job_circular, tender, awareness, admission_scholarship, auction, public_hearing, event, result, service_change, emergency.
- **Checks:** a published notice has an issuer, `title_bn`, `summary_bn`, `published_at` and `approved_by`; office posts need `approved_by` different from `created_by` unless `self_published`; `closes_at` is not before `issued_on`.
- **Satellite tables:** `notice_areas` (exactly one of `admin_unit_id` or `constituency_id`), `notice_files` (official link or uploaded file; mime, bytes, sha256, title), `notice_sources` (the same notice on other official sites; unique canonical URL hash), `gov_source_domains` (seeded with suffix `.gov.bd`; any exception needs an admin-recorded reason). Private bucket `notice-files` (PDF, JPEG, PNG, 10 MB).
- **State machine** (all writes through `security definer` functions with `audit_write`):

```
collector:  collected --admin or moderator approves--> published
            collected --reject (reason) / duplicate (duplicate_of, or merged into notice_sources)--> rejected
office:     draft --submit--> submitted --approver publishes--> published
            submitted --return (note)--> draft
            draft --publish (approver, only if the body allows self-publish)--> published
admin link: draft (origin admin) --a second admin or moderator publishes--> published
published:  --withdraw (public reason)--> withdrawn (tombstone page stays)
            --correct--> new draft with correction_of; on publish the old one gets superseded_by
            --hide (admin or moderator, legal or moderation)--> hidden; unhide is admin only
expired:    computed (now() > expires_at); moves to the archive, status unchanged
```

- **Functions:** `notice_save_draft`, `notice_submit`, `notice_publish`, `notice_return`, `notice_withdraw`, `notice_correct`, `notice_hide`, `notice_unhide`, `notice_file_add`, `notice_file_remove`; `notice_review_collected` (admins and moderators), `notice_from_link` (admin), `notice_set_ai_draft` (service only), `notice_stage_collected` (service only, 0305), `notice_possible_duplicates`. A daily cap per body (`notice_daily_cap_per_body`).
- **RLS:** base tables readable only through `gov_can(issuer_body_id,'view')`, or by admins and moderators. Anonymous visitors read views only.

### Public read model (0307)

- `public_notices` (published plus withdrawn tombstones; never hidden, collected or draft), `public_notice_files` (metadata only), `public_notice_areas`.
- `public_board_items`: a union of notices, MP announcements, area alerts and area events with common columns (`item_type`, `ref`, `kind`, titles and summaries, issuer type and names, `origin`, `verified_publisher`, `scope_level`, `constituency_key`, dates, `source_url`, `has_files`, `state_label` active | closed | withdrawn | corrected, `is_demo`). Announcements map their single-language title with a language marker.
- `public_area_board(p_constituency, p_kinds, p_include_national, p_limit, cursor)` using `constituency_relevant_units()` from 0301; `public_body_feed(p_slug, p_include_descendants, cursor)`.

### Government structure (0302)

- `gov_bodies`: `slug`, `country_code`, `kind` (ministry, division, department, directorate, agency, authority, commission, constitutional_body, city_corporation, pourashava, upazila_parishad, union_parishad, zila_parishad, district_administration, upazila_administration, field_office, other), `level`, `parent_id`, `admin_unit_id`, names in Bangla and English, `short_name`, `website_url`, `notice_board_url`, `official_domains text[]`, `source_url`, `source_checked_at`, `status` draft | verified | inactive, `created_by`, `verified_by` (must differ), `self_publish`, `is_demo`. A guard trigger blocks cycles and requires local bodies to have a unit at the matching level.
- `gov_office_holders`: `gov_body_id`, names in Bangla and English, `title` (minister, state_minister, deputy_minister, adviser, head_of_government), `portfolio_note`, optional `representative_id`, `term_start`, `term_end`, `source_url`, `source_checked_at`, `status` draft | published | ended | withdrawn, `created_by`, `reviewed_by` (must differ), `published_at`, `is_demo`. No photos except a linked MP's existing licensed photo.
- `category_gov_bodies(category, gov_body_id, basis, note)` for statistics only (AI routing unchanged); `agencies.gov_body_id`.

### Publishers (0303)

- `gov_members(user_id, gov_body_id, gov_role editor | approver | viewer, status, verification_method, verification_note, verified_by, verified_at)`; `gov_invitations` (email on one of the body's `official_domains`, or an admin-recorded override); `gov_permissions(role, action)` (readable like `office_permissions`); `gov_can(body, action)`.
- Publishing, withdrawing and correcting need MFA (`has_mfa()`) while the setting `gov_publish_requires_mfa` is true (default); `mfa_required()` extended. The matrix is mirrored as `GOV_PERMISSIONS` in `src/lib/auth.ts`; `tests/db/roles.test.ts` fails if they differ. Publisher routes live under `/api/v1/office/gov/**`, so the existing MFA gate in `src/lib/api.ts` applies.

### Video columns (0300, 0309)

- `issue_media` gains `has_audio`, `container_brand`, `review_checklist`. The `issue-video` bucket rises to 50 MB and accepts `video/3gpp` (0309). Settings: `video_retention_days_after_close` (null = not enforced), `video_daily_limit`, `video_storage_alert_bytes`. Retention policy row `uploaded_videos` with status "proposed".

## 6. Work packages (order by dependency; no dates)

### NT-0 Track setup
- Create `scripts/migration-order-check.mjs`; `src/lib/flags-nt.ts` (all off; `NEXT_PUBLIC_FLAG_NOTICES_TRACK=1` turns everything on); `docs/notices-track.md` (architecture, shared-object registry, file owners).
- Modify `src/lib/flags.ts` (one line: `notices`, also on with `NOTICES_TRACK`); `src/lib/client-dict.ts` (groups `notices`, `publisher`, `reportMedia` with `GROUP_PARTS`); `tests/unit/client-dict.test.ts`; `package.json` (`test:e2e:nt` with its own port and dist folder like `test:e2e:r2`, and `check:migration-order`).
- Done: checks pass; the order check passes trivially.

### NT-V0 Why the user sees no video option (investigation, no code)
1. Find out which deployment the user opened, read its commit (Vercel, read-only) and check `git merge-base --is-ancestor 77d35d4 <sha>` (77d35d4 is the baseline that contains `VideoPicker`).
2. Call `GET /api/v1/features` on that host and look at `video_reports`.
3. On a 375 px phone follow the quick path: "Check the draft" jumps to review and skips Evidence (E7).
4. Check demo mode (G9) and the file picker in in-app browsers.
- Output: a short note listing the causes that apply. Fixes are in NT-V1 and NT-V2.

### NT-V1 Video correctness (G1 to G6, G8, G9; E1 to E6)
- **Migration 0300:** `review_issue_media` refuses approve or public unless the upload is ready and not infected, with an overload taking a checklist (a public video needs four ticks: no identifiable bystanders, no children, no number plates, sound acceptable or none) (E5); `issue_media_limit()` ignores `awaiting_upload` rows older than 2 hours and new `sweep_stale_video_uploads()` (service only) rejects rows older than 24 hours and returns their paths (E2); `erase_user_data_unchecked` returns `storage_paths` (photos and posters) and `video_paths`, and `run_retention` removes private videos of closed issues only when `video_retention_days_after_close` is set (G3); retention row and settings.
- **Create:** `src/lib/video-sniff.ts` shared by browser and server (brand allowlist isom, iso2, iso4 to iso6, mp41, mp42, avc1, M4V, qt; 3GP only once a video track is confirmed; HEIC, HEIX, MIF1, MSF1, AVIF, M4A, M4B, M4P rejected) (G6); `src/lib/video-container.ts` (MP4/MOV walk to `moov` within 4 MB, `mvhd` duration, a `trak` with `hdlr` `vide`, `soun` gives `has_audio`; WebM DocType, tracks and duration); `src/components/issue/MediaGallery.tsx` (poster, duration, "tap to play, about N MB of data", `<video controls playsInline preload="metadata">`, download fallback, caption as description) (G1); `src/components/office/MediaReview.tsx` with `src/lib/strings/officeMedia.ts` (status chips; approve for office, approve public with the checklist, reject) (G5, E6).
- **Modify:** `src/lib/video.ts` (`completeVideo` uses storage info plus ranged reads of about 4 MB instead of downloading the whole file, checks container and video track, sets `has_audio`, rejects a duration above the cap plus 2 s or more than 20% off the browser's figure (E3); scan through `scanForMalwareUrl`; `videoPoster` stores to `issue-media` at `<issue>/posters/<media>.jpg` (G2); new `cancelVideo`) and a DELETE route `src/app/api/v1/issues/[ref]/video/[id]/route.ts`; `src/lib/media.ts` (`scanForMalwareUrl`; `listIssueMedia` with `listIssuePhotos` kept as an alias; posters signed from `issue-media`; video URLs 3600 s, photos 300 s (E4); infected items excluded; video entries add `bytes`, `mime_type`, `has_audio`); `src/lib/report-api.ts` (`PublicMedia` union type, `fetchIssueMedia`); `src/components/issue/ProgressEvidence.tsx` (uses the gallery); `src/lib/video-client.ts` (shared sniff; FormData carries `new Blob([file], {type: mime})` (E1); `makePoster()` and the poster upload; demo branch); `src/lib/demo-sim.ts` (video start, complete, poster and delete, with a labelled sample poster) (G9); `src/lib/csp.ts` (`media-src` adds the Supabase origin) (G4); `src/app/office/[ref]/page.tsx` (mount `MediaReview`); `src/app/api/v1/office/issues/[ref]/media/[id]/route.ts` (optional checklist); `src/lib/ai/copilot.ts`, `src/lib/ai/triage-service.ts`, `src/lib/ai/triage.ts` (count only ready, clean media; photos and videos counted separately) (G8); `src/lib/jobs.ts` and `src/app/api/internal/maintenance/route.ts` (purge both buckets, call the stale sweep) (G3).
- **Tests:** unit `tests/unit/video-sniff.test.ts`, `tests/unit/video-container.test.ts`, `wp17-video.test.tsx` updated, `media-gallery.test.tsx`, `office-media-review.test.tsx`, CSP, AI counts, maintenance route; db `tests/db/video.test.ts` and the privacy test extended; api `tests/api/video.test.ts` with a tiny generated MP4; e2e `tests/e2e/evidence.spec.ts` and `security.spec.ts`; eval and eval gate.
- Done: G1 to G6, G8, G9 and E1 to E6 closed with tests.

### NT-V2 Data-friendly recording and resumable upload (G7, E7)
- **Spikes first:** resumable (TUS) upload with a signed token on hosted Storage; MediaRecorder type support on low-end Android Chrome, Samsung Internet, iPhone Safari and the Facebook in-app browser; speed of the canvas re-encode on a low-end phone; whether the project's plan allows 50 MB files.
- **Migration 0309:** bucket limit 50,000,000 bytes and `video/3gpp`; `video_start_allowed()` daily per-user limit; only if the TUS spike fails, an insert-only storage policy for `issue-video` limited to the caller's own `awaiting_upload` row.
- **Create:** `src/lib/video-record.ts` (type choice in order MP4/avc1, WebM VP9/opus, WebM VP8, WebM; about 600 kbit/s at 480p, 24 fps; `fixWebmDuration()`); `src/components/report/VideoRecorder.tsx` (loaded on demand; rear camera; sound off by default with a clear toggle; countdown; stops at 180 s; retake or keep; wake lock; falls back to `<input accept="video/*" capture="environment">`); `src/lib/video-shrink.ts` (canvas `captureStream` plus MediaRecorder re-encode at 480p, progress, cancel); `src/lib/tus-lite.ts` (minimal TUS 1.0 client: create, 6 MB chunks, resume, backoff, abort, progress; no dependency); `src/lib/media-queue.ts` (IndexedDB queue for pending photos and video, quota check, resumes after reload or when back online) (G7); `src/components/issue/AddEvidence.tsx` (reporter-only card to add or resend a video later).
- **Modify:** `src/components/report/VideoPicker.tsx` (two equal buttons "record in the app" and "choose from gallery"; data estimate; offers "make smaller" above 15 MB or the cap; consent text says a smaller copy is sent and the original stays on the phone; progress with pause, cancel, retry); `src/components/report/EvidenceStep.tsx`; `src/components/ReportForm.tsx` ("Add photo or video" on the quick path, an explicit "Add a video" on review, upload continues on the success screen) (E7); `src/lib/offline-queue.ts` (queued reports keep media through `media-queue`) (G7); `src/lib/video.ts` (resumable slot when the server flag `video_resumable` is on; daily limit); `MAX_VIDEO_BYTES` 50,000,000 in `video.ts` and `video-client.ts`; strings `src/lib/strings/videoPlus.ts` (group `reportMedia`, page-scoped on `/report` and `/issue/[ref]`).
- **Tests:** unit for tus-lite, video-record, video-shrink, media-queue, offline-queue, VideoPicker, ReportForm; e2e `tests/e2e/video.spec.ts` on Chromium with a fake camera (record 3 s, check the TUS chunk sequence, force a failure and resume, go offline and flush the queue, axe at 375 and 1280 px).
- **Docs:** `docs/video.md` with the phone matrix and measured MB per minute.
- Done: a 60 s recording uploads over a throttled 3G profile and resumes after a cut.

### NT-V3 Fast compression with WebCodecs
- Proposed library: Mediabunny. Check its licence (MPL-2.0) and size first; the user approves the dependency (decision D-02).
- Used when `VideoEncoder.isConfigSupported` accepts avc1 at 854x480, about 600 kbit/s; otherwise the NT-V2 path runs. Loaded only after tapping "make smaller".
- Create `src/lib/video-shrink-webcodecs.ts`; modify `package.json` and `src/lib/flags-nt.ts` (`videoWebcodecs`).
- Done: speed against the real-time path measured on the phone matrix; `check:bundle` and `perf.spec` show the chunk is not in the first-load code of `/` or `/report`.

### NT-A1 Administrative units, constituency units and `/areas` (0301)
- **Migration:** `area_children(p_parent_code, p_country)` (top level is districts); `area_constituencies(p_code)` (the shape `src/lib/areas-api.ts` expects, including `certain`); `constituency_relevant_units(p_constituency)` (covered units, ancestors and descendants, with the district-name fallback); `import_constituency_units(p_source, p_items)` (admin only, sourced, audited, 500 items at most); view `public_area_coverage`.
- **Create:** routes `src/app/api/v1/areas/route.ts` and `src/app/api/v1/areas/[id]/constituencies/route.ts` (`Cache-Control: public, s-maxage=86400`); `scripts/build-admin-units.mjs` (geoBoundaries ADM1 to ADM4, already used by `scripts/build-district-boundaries.mjs`, plus a licence-checked list of Bangla names, written to `supabase/seed/data/admin-units-bd.json` with a source header); `scripts/import-admin-units.mjs`; `supabase/seed/data/constituency-units-bd.json` (transcribed from the Election Commission delimitation gazette with its URL, checked date and a second-person reviewer); `scripts/check-constituency-units.mjs`; `scripts/import-constituency-units.mjs`; `docs/runbooks/area-data.md` (licence check, a 10% second-person sample check, staging before production).
- **Modify:** `src/lib/hierarchy.ts` (`listAreas`, `areaConstituencies`).
- **Tests:** db closure and fallback, import provenance; api contract equals `areas-api.ts`; RLS (import admin only); unit for the check script; e2e AreaPicker cascade on `/mp`.

### NT-G1 Government structure (0302)
- **Migration:** tables from section 5; views `public_gov_bodies` (verified only) and `public_gov_office_holders` (published or ended); functions `gov_body_upsert`, `gov_body_verify` (a different person), `gov_bodies_import` (sourced, parent first), `office_holder_save`, `office_holder_publish` (a different person; JK003 `self_review`), `office_holder_end_term`, `office_holder_withdraw`, `link_agency_body`, `set_category_body`; hierarchy guard; server flag `gov_directory` (off, planned).
- **Create:** `src/lib/gov.ts`; public routes `src/app/api/v1/gov/bodies/route.ts`, `bodies/[slug]/route.ts`, `office-holders/route.ts`, `office-holders/[id]/route.ts`; admin routes under `src/app/api/v1/admin/gov/` (bodies, import, office holders with publish and end, category map, agency link); `src/app/admin/gov/page.tsx`; `src/components/gov-admin/{BodiesTable,BodyForm,OfficeHolderQueue,CategoryMap}.tsx`; `src/lib/strings/govAdmin.ts` (admin group); `supabase/seed/data/gov-bodies-bd.json` (ministries and divisions with official URLs, each row sourced from the Cabinet Division's official list with a checked date); `scripts/check-gov-bodies.mjs`, `scripts/import-gov-bodies.mjs`; `docs/runbooks/office-holder-update.md` (what to do when the cabinet changes).
- **Office holders are entered only through the admin UI,** one source URL per person, published by a second person. There is no seed file of people.
- **Modify:** `src/lib/admin-sections.ts`; `src/lib/mcp-public.ts` (`agency_directory` adds the ministry).
- **Tests:** db guard, provenance, two-person publish, end of term, views; RLS; api; unit for the check script and UI.

### NT-G2 Verified publisher accounts (0303)
- **Migration:** `gov_members`, `gov_invitations`, `gov_permissions` (seeded); `gov_can()`, `gov_scope()`; `gov_invite`, `gov_accept_invitation`, `gov_member_set_status`, `gov_member_verify` (method and note recorded), `gov_body_set_self_publish`; members must be staff; `mfa_required()` extended; setting `gov_publish_requires_mfa` = true.
- **Create:** `src/lib/gov-page.tsx` (`guardGovMember` and a frame like `src/lib/office-page.tsx`); `src/app/api/v1/office/gov/me/route.ts`; `src/app/api/v1/gov-invitations/accept/route.ts`; admin member and invitation routes under `src/app/api/v1/admin/gov/members/`; `docs/runbooks/gov-publisher-onboarding.md` (admin invitation only, no self sign-up; official email domain; out-of-band check through an official letter or a call back to the number on the official site; TOTP enrolment; suspension; for ministry-level bodies a second admin countersigns).
- **Modify:** `src/lib/auth.ts` (`GovRole`, `GovAction`, `GOV_PERMISSIONS`, memberships on the actor, MFA rule); `src/lib/supabase/server.ts` (loads memberships); `src/lib/guard.ts` (step-up for publishers).
- **Tests:** db roles matrix; RLS (members see only their own body); api (MFA gate; publish refused without aal2).

### NT-N1 Notices core (0304)
- **Migration:** tables, indexes, bucket and functions from section 5; `gov_source_domains` seeded with `.gov.bd`; moderation target type adds `notice`; server flags `gov_notices` and `gov_publishers` (off); settings for expiry per kind and the daily cap.
- **Create:** `src/lib/notice-rules.ts` (kinds, labels, expiry and closing-date maths, canonical URL, domain check, scope validation; shared by browser and server); `src/lib/notices.ts` (zod schemas and services; file upload checks `%PDF-`, scans fail-closed, images through `prepareImage`); office routes under `src/app/api/v1/office/gov/notices/` (list and draft, `[ref]`, submit, publish, return, withdraw, correct, files); admin routes `src/app/api/v1/admin/notices/` (list, review, hide, from-link) and `src/app/api/v1/admin/notice-domains/route.ts`.
- **Docs:** `docs/state-machine.md`, `docs/permission-matrix.md`.
- **Tests:** db (every transition and every illegal one, two-person rule, self-publish, daily cap, domain check, correction and supersede, tombstone, hide); RLS (drafts and collected items invisible to the public and to other bodies); api (routes, MFA gate, PDF sniff); unit (`notice-rules`).

### NT-C1 Collector (0305)
- **Migration:** new ingestion kinds `gov_notices`, `gov_tenders`, `gov_jobs`, `gov_gazette`, `gov_projects`; `ingestion_sources` gains `parser` (npf_notice_table | rss | atom | link_list_pdf | json_list | ckan), `issuer_body_id`, `default_kind`, `priority`, `max_new_per_run`; `register_ingestion_source` overload with the domain check; `ingest_due_sources` returns the parser and orders by priority; `notice_stage_collected(p_run, p_items)` (service only; exact duplicates by canonical URL, by memo number plus issuer, or by attachment hash are merged into `notice_sources` or skipped; everything else becomes a `collected` notice).
- **Create:** parsers `src/lib/ingest/parsers/{npf,rss,links,ckan}.ts` (the shared government-portal notice table, RSS and Atom, PDF link lists, CKAN); `src/lib/ingest/notice-candidates.ts` (Bangla digits and month names to dates, memo-number pattern, canonical URLs, keyword baseline for kinds, attachment URLs); preview route `src/app/api/v1/admin/ingestion/sources/[key]/preview/route.ts` (parses, never stages); `src/app/admin/notice-sources/page.tsx` and `src/app/admin/notices/page.tsx` (review queue for admins and moderators); `src/components/notices-admin/{SourceForm,CollectedQueue,ReviewForm,DuplicateHints}.tsx`; `scripts/check-notice-source.mjs` (polite live dry run); `docs/runbooks/notice-collector.md`.
- **Modify:** `src/lib/ingest/fetcher.ts` (`politeFetchBinary` with a PDF check and size cap, robots applied); `src/lib/ingest/run.ts` (send `gov_*` kinds to their parsers and to `notice_stage_collected`; time budget of about 40 s per run; cap on new items; optional detail-page fetch inside the politeness gap); `src/app/api/internal/ingest/route.ts`.
- **Schedule:** hourly. Switch on the existing GitHub Actions schedule (see `docs/runbooks/scheduling.md`) to call `/api/internal/ingest` with its secret every hour. The daily Vercel job in `/api/internal/maintenance` stays as a backup. Admins keep "fetch now" (`api/v1/admin/ingestion/sources/[key]/run`).
- **First sources,** registered only after a person has checked licence and robots.txt on the live site (no URL is stated as fact here): the official notice pages of the Cabinet Division; the Ministry of Fisheries and Livestock and the Department of Fisheries (the sucker-fish example); the health ministry and directorate; the education ministry and secondary-education directorate; the Local Government Division and LGED; Disaster Management; the Public Service Commission (job circulars); the Government Press (gazettes); the Press Information Department (press releases); district portals of pilot areas. e-GP tender notices only if its terms and robots.txt allow; otherwise tenders come from ministry notice boards or office posts carrying the e-GP tender ID.
- **Tests:** unit parsers with hand-made fixtures that copy page structure but contain invented text (no copied government content); `notice-candidates`; `run.ts` with a fake fetch and fake database (budget, caps, robots); db staging dedupe, collected items not public; api preview and run-now admin only.

### NT-C2 AI drafts for collected notices
- **Create:** prompt `notice_summary` v1 in `src/lib/ai/prompts/index.ts`; `src/lib/ai/notice-draft.ts` (`runAgent`; zod output: kind, titles, summaries, issued and closing dates, scope hints, action needed, `personal_data_present`, quotes; input is the `redactPii`-cleaned title plus page text, 8,000 characters at most; optional PDF of 5 MB at most through a new additive `documents` option in `src/lib/ai/run.ts`; the local model gets text only; `checkPlain` plus a date and number cross-check produce `ai_flags`).
- Lists naming private individuals (results, beneficiary lists) get a fixed template: "see the list on the official site". Drafts run on demand, plus a daily automatic cap (`notice_ai_daily_cap`) only when an API key exists. Never auto-published.
- **Eval:** `tests/ai/dataset.notices.v1.json` (about 40 invented notices across all kinds, Bangla numerals, injected instructions, personal-data lists); a new section in `tests/ai/eval.run.ts` (kind accuracy, closing date exact, invented numbers or dates caught 100%, injection echoed 0%, personal data never in a summary 100%); floors in `scripts/eval-gate.mjs` a few points below the first measured baseline; live results in `docs/aibc/eval-results.md`.
- **Review UI:** the original and the AI draft side by side, flags highlighted, an "AI draft" chip.

### NT-W1 MP works data (0306)
- **Migration:** `projects` gains `representative_id`, `implementing_body_id`, `agency_id`, `work_kind`, `location_text`, approximate `lat` and `lng`, `source_kind`, `import_record_id`; `public_projects` rebuilt with these columns appended only; new `area_events` (inauguration, public hearing, camp and similar) and view `public_area_events`; `save_area_event`, `set_area_event_status`; `approval_requests` target type adds `event`, with event branches in `decide_approval` and `office_approval_queue`; `update_project_links` (MP approval as `project_change` where required); `public_mp_works(p_rep)` (ongoing, upcoming, recently completed, delayed milestones, upcoming events, commitments due); event notifications to area followers with `announcement_opt_in`, deduplicated.
- **Create:** `src/lib/mp-works.ts`; routes `src/app/api/v1/representatives/[id]/works/route.ts`, `src/app/api/v1/area-events/route.ts` (plus `.ics`), `src/app/api/v1/office/area-events/route.ts` and `[id]/route.ts`; `src/app/office/events/page.tsx` and `src/components/office/ws/EventsOffice.tsx`.
- **Modify:** `src/lib/reps-projects.ts` (new optional fields, filters by MP, body, kind and phase); `src/components/office/ws/ProjectsManager.tsx` (MP link, body and agency pickers, kind, location pin through the lazily loaded map); `src/components/office/ws/ApprovalsPanel.tsx`; `src/app/office/layout.tsx`.
- **Tests:** db (existing view columns unchanged, event approvals, works groups); RLS; api; unit.

### NT-N2 Public read model, search, follows, notifications, feeds, MCP, open data (0307)
- **Migration:** views and functions from section 5; `set_search_key` and `search_public` gain `notice` (same signature and columns; search trigger with backfill); follows gain `gov_body_id` and `notice_kind` with constraints and index rebuilt, `add_follow` gets `gov_body` and `notice_kind`; `trg_notify_notice` on publish notifies followers of the issuing body and its parents, kind followers whose areas overlap (or all for national items), and area followers with `announcement_opt_in` whose area the scope covers, deduplicated as `notice:<ref>` with a per-user daily cap (`notice_notify_daily_cap`); `me_notice_feed()`; `open_datasets` rows `gov-notices`, `gov-bodies`, `gov-office-holders`, `area-events` (they follow the existing `open_data` flag); anonymous select on the new views only.
- **Create:** `src/lib/notices-public.ts` (services; `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600`); `src/lib/feed-xml.ts` (Atom and RSS with escaping); routes `src/app/api/v1/notices/route.ts` (filters kind, body, constituency, q, open, scope; cursor paging), `notices/[ref]/route.ts`, `notices/[ref]/files/[id]/route.ts` (redirect to a 10-minute signed URL), `notices/feed/route.ts` (`?format=atom|rss`, 900 s cache), `src/app/api/v1/board/[constituency]/route.ts`, `src/app/api/v1/gov/bodies/[slug]/feed/route.ts`, `src/app/api/v1/me/notice-feed/route.ts`; `src/lib/demo/notices.ts` (labelled samples from a "Sample Ministry").
- **Modify:** the follow service's zod enum; the notification type mapping (`gov_notice` links to `/notices/{ref}`); `src/lib/search-api.ts` and `SearchAllResults` (notice hits); `src/lib/mcp-public.ts` (tools `government_notices`, `area_notice_board`, `government_directory`); the open-data exporter; `src/lib/demo-sim.ts`.
- **Tests:** db (views, tombstones, union, board closure, search never returns drafts or collected items, follows, notification fan-out with dedupe, cap and opt-in); `tests/rls/coverage.test.ts` (`NT_TABLES`, `NT_VIEWS`, `gov_permissions` anonymous-readable); api (filters, paging, cache headers, well-formed feeds); unit (`feed-xml`, services); MCP tool tests.

### NT-P1 Public notice board (F1)
- **Create:** `src/app/notices/layout.tsx` (page-scoped strings; flag gate; "not switched on" when the server flag is off); `src/app/notices/page.tsx` (server-rendered; tabs through `?tab=`: all, my area, national and ministry, public-service listings, archive; filters as plain links or forms; "show more" paging; very little browser JavaScript); `src/app/notices/[ref]/page.tsx` (title, kind, issuer with origin label, issued and closing dates as stated, scope, plain summary in Bangla and English with the label "AI-drafted, checked by a person" where it applies, official link buttons, attachments, withdrawn and correction banners, share, print, follow the issuer, report a problem (moderation type `notice`), related notices, Atom link); `src/components/notices/{NoticeCard,NoticeList,KindChip,IssuerLine,OriginLabel,ClosingDate,NoticeFilters,BoardTabs,WithdrawnBanner,CorrectionBanner,OfficialLinkButton,FollowButton,EmptyState}.tsx`; `src/lib/notices-api.ts` (`readOrPlanned`); `src/app/print/notice/[ref]/page.tsx` (A4 sheet with a QR code to the official source and one to our page); `src/lib/strings/notices.ts` (group `notices`).
- **Modify:** `src/lib/nav-items.ts` (**main menu bar** entry in `primaryNav` behind `FLAGS.notices`); `src/lib/strings/nav.ts` (`navNotices`); `tests/unit/home-nav.test.tsx`; read-aloud on the summary when `FLAGS.readAloud` is on.
- **Only after PERF has merged:** `src/components/citizen/HomeNotices.tsx`, a server component with no browser JavaScript, showing the three latest relevant notices on home.
- **Tests:** unit components in Bangla and English, closing-date maths with a fixed clock, states and empty states; e2e `tests/e2e/notices.spec.ts` (tabs, filters, detail, print, follow asks to sign in, axe, 375 and 1280 px, bn and en); `perf.spec.ts` with the flags on and off.

### NT-P3 Public-service listings (F6)
- Kinds `job_circular`, `tender`, `awareness`, `admission_scholarship`, `auction`, `public_hearing`, shown in the listings tab with kind, district and "open now" filters.
- Closing date exactly as the source states it; after expiry the item moves to the archive. Sorted by published date or closing date only, never by popularity. The schema has no sponsor, priority or payment column.
- Every card: "Official notice, published free, not an advertisement". Job listings carry a fraud warning ("apply only on the official website; anyone asking for money is a scam"). A tender ID links to the official portal. Outbound links use `rel="noopener noreferrer"` and show the official domain. No trackers and no third-party embeds.
- Follow by kind and area; Atom feed per kind.
- **Modify:** `src/lib/notice-rules.ts` (kinds, labels, sorting rule, e-GP tender-ID format), the listings tab in `src/app/notices/page.tsx`, `NoticeCard`.
- **Create:** `docs/notices-public-service-listings.md` (what is allowed and why this is not advertising), one line in `docs/aibc/ethics.md`.
- **Tests:** unit invariants (no ranking input, label always present, fraud warning on every job card); e2e listings tab.

### NT-P2 Area notice board (F3)
- **Create:** `src/app/notices/area/[key]/page.tsx` with sections: MP office announcements; area alerts (3 days); local government; district, division and national (toggle); upcoming events and a works teaser; a coverage label ("area data partial" where a seat's units are not loaded yet); `src/app/print/board/[key]/page.tsx` (A4 with the 8 latest items and a QR code, for union parishad boards and shop walls).
- **Modify:** `src/app/area/page.tsx` (an "Area notice board" section behind the flag); the area tab of the notices hub.
- **Tests:** e2e area board; unit composition (closure logic is tested in NT-N2).

### NT-M1 Ministry and minister pages and dashboards (F4, 0308)
- **Migration:** `public_gov_body_stats(p_slug, p_months)` (`security definer`, granted to anonymous visitors) for one body and everything under it: mapped public reports per month, reported and resolved (cells under 5 suppressed and counted as hidden); median days to resolve only with at least 5 resolved; referrals to linked agencies by stage with median days to acknowledge (at least 5); notices by kind; projects by status with delayed milestones; `as_of` and approximation notes. `public_gov_body_division_stats` (suppressed). No function returns several bodies side by side, and there is no ranking.
- **Create:** `src/app/gov/layout.tsx`; `src/app/gov/page.tsx` (directory with search); `src/app/gov/[slug]/page.tsx` (tabs: feed, dashboard, structure, people; follow; Atom; print); `src/app/gov/people/[id]/page.tsx` (title, portfolio, term, source, MP link, the ministry summary and feed, and the note "these figures describe the ministry, not an assessment of the person"); `src/components/gov/{BodyCard,BodyTree,OfficeHolderCard,StatsPanel,SuppressedNote,SourceLine}.tsx` reusing `src/components/charts/ColumnChart.tsx`.
- **Tests:** db suppression and approximation; api; unit; e2e (axe, bn and en, 375 and 1280 px).

### NT-M2 Publisher workspace (direct posts by verified offices)
- **Create:** `src/app/publish/layout.tsx` (side panel, page-scoped `publisher` strings); `src/app/publish/page.tsx` (drafts, waiting for approval, recently published); `src/app/publish/new/page.tsx` (composer: kind, titles, summary, body, scope picker using `/areas`, issued date, closing date as stated, memo number, official link, attachments, preview identical to the public card, `ReadingCheck` from `src/components/plain/ReadingCheck.tsx`); `src/app/publish/[ref]/page.tsx` (edit, submit, approve, return, withdraw and correct with reasons, audit trail); `src/app/publish/stats/page.tsx` (dashboard plus referrals by agency and district, suppressed); `src/app/publish/team/page.tsx` (read-only); `src/components/publisher/*`; `src/lib/strings/publisher.ts`.
- **Tests:** unit (composer mirrors the zod rules); e2e `tests/e2e/publisher.spec.ts` (editor drafts, approver publishes, MFA step-up, axe).

### NT-W2 MP works pages and imports (F5)
- **Create:** `src/app/mp/[id]/works/page.tsx` (server-rendered tabs ongoing, upcoming, completed; a timeline with milestones, delays and sources; upcoming events and milestones grouped by month without a calendar library; a map tab that loads MapLibre only on that tab with an "approximate location" label; an `.ics` link); `src/app/admin/project-imports/page.tsx` (review staged `gov_projects` records; create or link a project with source and checked date; a second person confirms any budget text through `budget_verified_at`).
- **Modify:** `src/components/mp/RepProfile.tsx` ("all works" link); `src/app/projects/page.tsx` (filters); the area board teaser.
- **Tests:** unit; e2e works page; api import review.

### NT-X1 Cross-cutting completion
- **Global readiness:** `src/lib/country/index.ts` `CountryAdapter.gov` (body kinds, office-holder titles, official domain suffixes, notice parsers), filled in `bd.ts` and `sample.ts`; a unit test that no shared module hardcodes `.gov.bd` outside `bd.ts` and the seed row.
- **Security:** `docs/aibc/security-review-notices.md` (impersonation, link injection, collector SSRF, prompt injection, file uploads, poisoned collected content, scraping politeness), with a test for each mitigation.
- **Accessibility:** axe on every new page, keyboard paths, additions to `docs/aibc/screen-reader-checklist.md`; 44 px targets; kind chips carry text, never colour alone; Bangla numerals; remaining days stated in text; `lang` attributes on mixed text.
- **Performance:** first-load JS on `/` with the flags on and off; HTML size of `/` before and after (only `navNotices` added); Lighthouse mobile for `/notices` and `/report` with the method in `docs/aibc/hardening-report.md`.
- **Docs:** `docs/notices.md`, `docs/video.md` (limits, codecs, phone matrix, storage and data-cost estimates labelled "assumption"), `docs/api-v1.md`, `docs/permission-matrix.md`, `docs/state-machine.md`, the privacy notice (video sound and posters, retention not yet decided, following notices), `docs/aibc/ethics.md`, `docs/runbooks/video-operations.md` (storage alert, purge checks), webbook entries with honest Built or Partial status.

### NT-R Integration and release (ongoing)
- Merge `nt/*` branches in dependency order. After each merge run the full checks and the migration-order check on `notices-track`.
- Apply to staging in number order (`scripts/migrate-env.sh staging`), switch the flags on in staging, run a smoke test.
- Production apply, flags and merging the track are the user's decisions.

### Parallel waves (no two owners write the same files at the same time)

1. NT-0 (NT-V0 can run at any time; it changes no code)
2. NT-V1, NT-A1, NT-G1
3. NT-V2, NT-G2, NT-W1
4. NT-N1
5. NT-C1, NT-N2
6. NT-P1, NT-M1, NT-C2
7. NT-P3, NT-P2, NT-M2, NT-W2, NT-V3 (after decision D-02)
8. NT-X1, then NT-R for the final integration

## 7. Cross-cutting details

- **Server flags** (`feature_flags`, seeded off and "planned"): `gov_notices`, `gov_directory`, `gov_publishers`, `notice_collector`, `notice_ai_drafts`, `mp_works`, `area_events`, `video_resumable`.
- **Build-time flags:** `src/lib/flags.ts` gets only `notices`; `src/lib/flags-nt.ts` holds `govDirectory`, `publisher`, `mpWorks`, `areaBoard`, `videoRecorder`, `videoShrink`, `videoWebcodecs`, `govAdmin`, `homeNotices`. `flags-more.ts` is not edited.
- **Notifications and follows:** in-app, push and email only (SMS and WhatsApp through BM-6 if the user decides, D-04); opt-in reuses `announcement_opt_in`; daily cap and deduplication; quiet hours already apply through `notify_user`.
- **Caching:** HTTP only. Public GET routes `public, max-age=60, s-maxage=300, stale-while-revalidate=600`; feeds 900 s; areas a day; file redirects and anything personal `private, no-store`.
- **Security:** MFA for publishers; `run()` limits (publish routes 10 per user per minute) plus the daily cap per body in the database; stored text only, never HTML; links only to allowlisted domains; the collector fetches only allowlisted https hosts with manual redirects; uploads sniffed and scanned fail-closed; every state change audited; prompt injection covered by the eval; no view tracking (the workspace shows follower counts, never views).
- **Strings:** new groups `notices`, `publisher`, `reportMedia` are page-scoped; office and admin additions go into their existing groups; Bangla and English complete (`tests/unit/i18n.test.ts`); Bangla wording reviewed by a native speaker.
- **Print and QR:** notice sheet, area board sheet and body feed print, reusing `src/components/receipt/QrCode.tsx`.

## 8. Verification (developer 2)

1. Each package's checks (section 1), reported as verified or not verified.
2. On `notices-track`: `npm run typecheck`, `lint`, `test`, `build`, `check:bundle`, `lint:migrations`, `check:names`, `eval` and `eval:gate`, `test:db`, `check:migration-order`, `test:e2e`, `test:e2e:nt`.
3. `perf.spec` at or under 150 KB on `/` with the flags on and off; the HTML of `/` grows only by the nav string.
4. As the anonymous role, selecting from `notices`, `gov_members` or `area_events` returns nothing; `public_notices` shows only published items and tombstones; the RLS coverage test passes.
5. Video: the phone matrix with measured MB per minute; a 60 s clip survives a forced cut on throttled 3G and resumes; the poster is visible; the office approves it public with the checklist; an erased account leaves no objects in either bucket (storage listing checked).
6. Collector: `scripts/check-notice-source.mjs` dry run on one licence-checked source; a staging run; approval by a moderator; the public page shows the official link and checked date; duplicates merged. The sucker-fish notice is accepted only from the real official page.
7. Data: the gov-bodies check passes; every office holder's publish shows two different people in the audit log; the area coverage report states honestly how many seats have units.
8. Security: publishing without MFA is refused; a link to a domain outside the allowlist is refused; an HTML file renamed `.pdf` is refused; the injection eval meets its floor.
9. Accessibility: axe reports zero violations; keyboard paths checked; Bangla screen-reader spot checks.
10. Staging apply in number order, smoke test with flags on. Production is the user's decision; `--include-all` only with a matching dry-run list.

## 9. Open decisions for the user (none blocks the start)

- **D-01** Video defaults: 50 MB and 180 s cap; sound off by default with a clear toggle.
- **D-02** The Mediabunny dependency for NT-V3, after its licence and size check.
- **D-03** The video retention period (counsel). The mechanism is built and waits; screens keep saying it is not decided.
- **D-04** SMS or WhatsApp for urgent government notices (costs money; done through BM-6, metered by BM-3).
- **D-05** Domain exceptions beyond `.gov.bd` (for example the government recruitment platform).
- **D-06** Switching the flags on in production, and merging `notices-track` into `final-round` or `main`.

## 10. Never invented, and risks

- Ministers and state ministers are never seeded from memory: each comes from the Cabinet Division list or the gazette, with a source URL and checked date, entered by one person and published by another.
- Notices are never written by the AI from nothing; the AI only summarises fetched official text. No notice without an official link, unless a verified office posts it directly.
- Projects and budgets are quoted from sources, never computed. Area data comes from licensed files with source rows; partial coverage is shown as partial. Samples use "Sample Ministry" and carry `is_demo`.

| Risk | Mitigation |
|---|---|
| Portal HTML changes break the parsers | Fixtures, preview before enabling, run errors on the health page |
| Licence or robots refusals | Admin "add from link" (a person reads the page; no crawling) |
| Scanned PDFs, AI cost | On-demand drafts, daily cap, title-only fallback |
| Personal data inside result lists | Never copied; template summary only |
| Impersonation of an office | Invitation only, official domain, out-of-band check, MFA, audit |
| Misleading statistics | Approximation labels, suppression, one body at a time, no ranking |
| Phone codec gaps (HEVC, 3GP) | Download fallback |
| Storage and data cost | Nothing loads before a tap; storage alert; retention once decided |
| Merge clashes with the master plan | Shared-object registry, migration-order check, reconcile range |
| 0.4 KB first-load headroom | One flag, one nav string, everything else page-scoped |

## 11. Phase prompts: one fresh session per phase

**User's rule (2026-12-09): for the developer 2 plan, always give the next phase's details as a prompt that starts the phase in a fresh session, and that prompt goes with the commits.**

- A phase is one wave of section 6:

| Phase | Packages |
|---|---|
| 1 | NT-0, NT-V0 |
| 2 | NT-V1, NT-A1, NT-G1 |
| 3 | NT-V2, NT-G2, NT-W1 |
| 4 | NT-N1 |
| 5 | NT-C1, NT-N2 |
| 6 | NT-P1, NT-M1, NT-C2 |
| 7 | NT-P3, NT-P2, NT-M2, NT-W2, NT-V3 (NT-V3 after decision D-02) |
| 8 | NT-X1, then NT-R final integration |

- Each phase is started in a **fresh session** by pasting the current prompt below. The session works only on that phase's packages.
- When the phase is finished and merged into `notices-track`, the session writes the **next phase's prompt**:
  1. here, replacing the "Current prompt" block below (keep the phase number in its title);
  2. at the end of the phase's **final commit message on `notices-track`**, after a line `Next phase prompt:`, with the same text;
  3. in its final report to the user, so the user can paste it into the next fresh session.
- The project manager also gives the user the next phase's prompt in chat after checking each phase.
- **A prompt must be self-contained** (a fresh session knows nothing else). It always states:
  - the phase number and its packages, and that the work follows `.claude/notices-track-plan.md` (which sections to read) plus `CLAUDE.md` and `AGENTS.md`;
  - the repository and branch steps: fetch, switch to `notices-track`, pull, merge `origin/final-round` forward, one `nt/<package>` branch per package (worktree recommended), `npm ci`;
  - the files, migrations and tests of each package (or the exact plan sections that list them), and what is already done from earlier phases;
  - the checks to run (section 1, item 3) and what to do if a check cannot run (say so; never claim it passed);
  - the rules: no Claude co-author or attribution line in commits, no competitor names, never commit to `main` or `final-round`, never `--no-verify`, never force-push, no dates, no invented data;
  - the closing steps: merge each package into `notices-track` with `--no-ff` after its checks, update Appendix A and Appendix B statuses, run `node .claude/notices-coverage-check.mjs`, write the next phase's prompt (this section and the commit message), push `nt/*` and `notices-track`, report what was and was not verified.
- If a phase cannot finish, its final commit message still carries a prompt, titled as the same phase continued, listing what is left.

### Current prompt: Phase 6 (NT-P1 Public notice board, NT-M1 Ministry pages, NT-C2 AI drafts)

```text
You are developer 2's implementer for Phase 6 of the Jonokotha notices track: packages NT-P1 Public notice board, NT-M1 Ministry and minister pages and dashboards (migration 0308) and NT-C2 AI drafts for collected notices.

Repository: your clone of git@github.com:A-42-018/Jonokotha.git (a git worktree for notices-track is recommended). Pull all remote updates first.
Read first: CLAUDE.md, AGENTS.md, .claude/notices-track-plan.md (sections "What the code already has", 1 to 5, 6 packages NT-P1, NT-M1 and NT-C2, 7, 8, 11, and Appendix A and B) and docs/notices-track.md (architecture, shared-object registry, never-touch list, file owners, handoff notes, above all NT-N1, NT-C1 and NT-N2).
This Next.js version has breaking changes: read the matching guide in node_modules/next/dist/docs/ before any framework-level change (layouts, server components, metadata, caching). After adding a route run npx next typegen, otherwise RouteContext types are stale.

Already done (merged into notices-track, none of the 03xx migrations applied anywhere, so no SQL of this track has ever run):
- Phases 1 to 3: NT-0, NT-V0, NT-V1 (0300), NT-A1 (0301; the area data files do NOT exist), NT-G1 (0302 government bodies and office holders, GET /api/v1/gov/bodies, screen /admin/gov), NT-G2 (0303 publishers), NT-W1 (0306 MP works and area events), NT-V2 (0309).
- Phase 4: NT-N1 (0304: notices tables, the state machine as audited functions, notice_set_ai_draft for service_role, office and admin routes).
- Phase 5: NT-C1 (0305: collector, parsers, /admin/notice-sources and /admin/notices behind the government-admin build flag, preview route; no source is registered; flag notice_collector off) and NT-N2 (0307: public views, public_area_board, public_body_feed, search, follows for gov_body and notice_kind, notifications of type gov_notice, reports on a notice, open datasets; src/lib/notices-public.ts, feed-xml.ts, demo/notices.ts; routes GET /api/v1/notices, /notices/{ref}, /notices/{ref}/files/{id}, /notices/feed, /board/{constituency}, /gov/bodies/{slug}/feed, /me/notice-feed; three public MCP tools). There is NO public page yet.

What Phase 5 left for you:
- NT-P1: notifications and search hits already link to /notices/{ref}, which does not exist until you build it. Add the settings switch for muting gov_notice (muted_types) and the labels of followed government bodies and notice kinds in "my profile" (types gov_body and notice_kind). Read through the services in src/lib/notices-public.ts or the public routes; state_label is active, closed, corrected or withdrawn; a withdrawn notice has only title, issuer and reason. Reports use type notice on POST /api/v1/reports. Notice strings stay in the page-scoped group notices, never in the root dictionary.
- NT-C2: draft only for status collected, through notice_set_ai_draft; the review screen is src/components/notices-admin/ReviewForm.tsx. The collector keeps no body text, so the draft job must fetch the official page itself with the polite fetcher (robots, host rules, size caps).
- NT-M1: public_gov_bodies and public_gov_office_holders exist (0302), public_body_feed and the Atom feed exist (0307).
- Seen but not fixed: first-load JavaScript on / is already 152.0 KB gzip against the 150 KB budget (perf.spec on a production build, flags off and on; the same before Phase 5). Find the cause first (for example compare with origin/final-round), tell the user, and do not raise the budget on your own. Locally the dev server gives a meaningless size, so run the spec with CI=1 set; a PW_NT=1 run edits tsconfig.json, so restore that file afterwards.
- Seen but not fixed: the notification type area_event (0306) is missing from NOTIFICATION_TYPES in src/lib/notifications.ts.

IMPORTANT, database access: developer 2 has NO Supabase access and no Docker. Write migration 0308 and every database test, but DO NOT apply or run any migration, and do not claim npm run test:db, npm run test:api (database part), npm run test:rls, npm run check:migration-order or any database test passed if you could not run it. Run npm run lint:migrations (it needs no database). Read your SQL line by line before you finish: nothing parses it here. Keep the handoff notes in docs/notices-track.md current: per package the migration file, that it is written but NOT applied and NOT tested against a database, the commands the teammate with Supabase access must run (npm run lint:migrations, npm run test:db, npm run test:api, npm run test:rls, npm run check:migration-order -- --yes, then scripts/migrate-env.sh staging with a dry run first), and anything unverified. Update the status table and the shared-object registry there.

Setup: git fetch origin; git switch notices-track; git pull --ff-only; git merge origin/final-round (forward only; stop and report if it conflicts). Make the branches nt/p1-notice-board, nt/m1-ministries and nt/c2-ai-drafts from notices-track and run npm ci. Do NT-P1 first, then NT-M1, then NT-C2; merge each with --no-ff after its checks and branch the next from the updated notices-track. Shared files (src/lib/strings/index.ts, src/lib/client-dict.ts, src/lib/nav-items.ts, docs/api-v1.md, tests/rls/coverage.test.ts, src/lib/demo-sim.ts) change in small additive commits.

Packages (full file lists and tests in plan section 6):
- NT-P1: /notices (server-rendered, tabs, filters, "show more", very little browser JavaScript), /notices/{ref}, /print/notice/{ref} with QR codes, the components, src/lib/notices-api.ts, src/lib/strings/notices.ts, the "Notices" entry in the main menu behind FLAGS.notices plus navNotices, unit tests in Bangla and English, tests/e2e/notices.spec.ts, perf.spec with the flags on and off. HomeNotices only if the home-page speed work has merged into final-round; otherwise leave it and say so.
- NT-M1 (0308): public_gov_body_stats and public_gov_body_division_stats (cells under 5 suppressed, medians only with at least 5, one body at a time, no ranking), /gov, /gov/{slug}, /gov/people/{id} with the note that the figures describe the ministry and are not an assessment of the person, db, api, unit and e2e tests.
- NT-C2: prompt notice_summary v1, src/lib/ai/notice-draft.ts, the personal-data list template, daily cap, never auto-published, tests/ai/dataset.notices.v1.json with invented notices only, a section in tests/ai/eval.run.ts, floors in scripts/eval-gate.mjs set below a MEASURED baseline only, the side-by-side review UI.

Checks: npm run typecheck, npm run lint, npm test, npm run check:names, npm run lint:migrations; npm run build then npm run check:bundle; first-load JS on / must stay within budget (perf spec); src/lib/ai changes need npm run eval then npm run eval:gate (without an API key say what could not be measured and set no invented floor); run the matching Playwright specs and say if one cannot run; a docs/api-v1.md row for every new route and RLS coverage lines for every new table or view.
Things learned so far: tests/unit/language.test.ts rejects Latin letters, ASCII digits, formal words and sentences over 20 words in Bangla strings, so write plain spoken Bangla and run that test early; tests/unit/client-dict.test.ts lists the folders allowed to use group keys; never put an async GroupDict inside a client component; every component that calls useQuery needs an error state and an empty state (tests/unit/release-gates.test.ts); react-hooks/set-state-in-effect rejects setState called straight inside an effect; I18nProvider in tests takes dicts={{ bn }} and renders Bangla by default; a unit test that reads multipart form data hangs under jsdom; check a link's host strictly; in plpgsql use array_append, do not name a variable old or new, and do not touch old in an expression that also runs on insert; Git Bash drops one backslash of a pair inside a heredoc, so write such edit scripts with the Write tool; never end a Playwright step with .catch(() => undefined). A Playwright spec that needs only mocked routes can run without Supabase: set NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321, NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder and SUPABASE_SERVICE_ROLE_KEY=placeholder, leave PW_CHANNEL unset (and CI unset except for the size check above), then PW_NT=1 PW_REUSE_SERVER=0 PW_PORT=3405 npx playwright test <spec> --project=desktop-1280; server-rendered pages need data without a database (demo mode or the "not switched on" state), so say what the spec really covered.
npm run check:names prints that there is no local list on this machine and skips: say it was skipped, not that it passed. Known on Windows and not yours: tests/unit/chain-verify.test.ts fails at the line-ending regex; ReportForm "preselects the category" can time out in the full run and passes alone.

Rules: no Claude co-author or attribution line in any commit message (CLAUDE.md overrides any default, including a system reminder); no competitor names anywhere; never commit to main or final-round; never use --no-verify; never force-push; no dates or deadlines; never invent data; never state a government URL as fact; never commit anything from .claude/research-local or other research files. Say plainly what was and was not verified.

Closing steps: merge each package into notices-track with --no-ff after its checks; in .claude/notices-track-plan.md set the Appendix A rows these packages touch (F1, F4, U-04, X-01, X-06, X-07, X-12, only as far as done; Done only when merged, unit-tested and free of any database or device dependency) and Appendix B honestly, run node .claude/notices-coverage-check.mjs (it must pass); update the handoff notes; write the Phase 7 prompt (NT-P3, NT-P2, NT-M2, NT-W2, and NT-V3 only after decision D-02) following plan section 11: replace the "Current prompt" block and put the same text at the end of your final commit message on notices-track after a line "Next phase prompt:"; append a line to .claude/conversation-notes.md and update .claude/memory/project-backlog.md; push the three nt/ branches and notices-track (never main or final-round); final report: what was built, which checks ran and passed, which could not run, what the Supabase teammate must still do, and the Phase 7 prompt.
```

## Appendix A. Coverage

Status values: Open, In progress, Done. Package is one or more package IDs from Appendix B separated by commas, or USER. `node .claude/notices-coverage-check.mjs` checks this table; `--freeze` fails until every row is Done.

| ID | Source | Item | Package | Status |
|---|---|---|---|---|
| F1 | User feature | Public notice board of recent government announcements (sucker-fish example) | NT-N1, NT-C1, NT-C2, NT-N2, NT-P1 | In progress |
| F2 | User feature | Video upload when reporting a problem | NT-V0, NT-V1, NT-V2, NT-V3 | In progress |
| F3 | User feature | Area-wise MP and government notice board | NT-A1, NT-N2, NT-P2, NT-W1 | In progress |
| F4 | User feature | Minister and state-minister dashboards, ministry-wise feed | NT-G1, NT-G2, NT-M1, NT-M2, NT-N2 | In progress |
| F5 | User feature | MP's ongoing and upcoming works | NT-W1, NT-W2, NT-C1 | In progress |
| F6 | User feature | Government public advertisements as free public-service listings | NT-N1, NT-P3, NT-C1 | In progress |
| U-01 | User decision | Notices from an official-site collector plus verified office posts | NT-C1, NT-G2, NT-M2 | In progress |
| U-02 | User decision | Admins and moderators approve collected notices | NT-N1, NT-C1 | In progress |
| U-03 | User decision | Collector runs every hour on the existing GitHub Actions schedule | NT-C1 | In progress |
| U-04 | User decision | Notices link in the main menu bar | NT-P1 | Open |
| U-05 | User decision | Listings free, labelled official, no tracking, no paid ranking | NT-P3 | Open |
| U-06 | User decision | Each phase starts in a fresh session; its final commit and section 11 carry the next phase's prompt | NT-R | Open |
| V-G1 | Video gap | Videos rendered as images; no type or poster in the media type | NT-V1 | Done |
| V-G2 | Video gap | No poster sent; poster refused by the video-only bucket | NT-V1 | In progress |
| V-G3 | Video gap | Retention and erasure skip the issue-video bucket and posters | NT-V1 | In progress |
| V-G4 | Video gap | CSP media-src blocks Supabase video URLs | NT-V1 | Done |
| V-G5 | Video gap | No office screen to approve or reject media | NT-V1 | In progress |
| V-G6 | Video gap | Any ftyp box accepted as MP4 (HEIC, M4A, 3GP) | NT-V1 | Done |
| V-G7 | Video gap | Offline queue drops photos and video; no progress, retry or cancel | NT-V2 | In progress |
| V-G8 | Video gap | AI and triage counts include videos that are not ready | NT-V1 | Done |
| V-G9 | Video gap | Demo mode video always fails | NT-V1 | Done |
| V-E1 | Video problem | Upload sends the raw file type, often empty on Android | NT-V1 | Done |
| V-E2 | Video problem | Failed upload leaves a row that blocks any retry | NT-V1 | In progress |
| V-E3 | Video problem | Completion downloads the whole video into memory | NT-V1 | In progress |
| V-E4 | Video problem | Video links expire after 300 s; paused clips cannot resume | NT-V1 | In progress |
| V-E5 | Video problem | Review can approve a video that is not ready or infected | NT-V1 | In progress |
| V-E6 | Video problem | Office case page shows no media at all | NT-V1 | In progress |
| V-E7 | Video problem | Quick path skips the evidence step; phone-size videos rejected | NT-V2 | In progress |
| V-00 | Video problem | Find out why the user sees no video option | NT-V0 | Done |
| X-01 | Cross-cutting | Flags and first-load budget | NT-0, NT-X1 | In progress |
| X-02 | Cross-cutting | Notifications and follows | NT-N2 | In progress |
| X-03 | Cross-cutting | Search | NT-N2 | In progress |
| X-04 | Cross-cutting | Public MCP tools | NT-N2, NT-G1 | In progress |
| X-05 | Cross-cutting | Open data datasets | NT-N2 | In progress |
| X-06 | Cross-cutting | Print sheets and QR codes | NT-P1, NT-P2 | Open |
| X-07 | Cross-cutting | Strings in Bangla and English, page-scoped | NT-0, NT-P1, NT-M2 | In progress |
| X-08 | Cross-cutting | Accessibility | NT-X1 | Open |
| X-09 | Cross-cutting | Security review and mitigations | NT-X1 | Open |
| X-10 | Cross-cutting | Global readiness (country adapter) | NT-X1 | Open |
| X-11 | Cross-cutting | Migration-order check and out-of-order runbook | NT-0, NT-R | In progress |
| X-12 | Cross-cutting | AI draft eval and gate floors | NT-C2 | Open |
| X-13 | Cross-cutting | Real area units and constituency coverage | NT-A1 | In progress |
| X-14 | Cross-cutting | Docs, runbooks and webbook status | NT-X1 | Open |
| X-15 | Cross-cutting | Integration, staging smoke test | NT-R | Open |
| D-01 | Open decision | Video defaults (50 MB, 180 s, sound off by default) | USER | Open |
| D-02 | Open decision | Mediabunny dependency for fast compression | USER | Open |
| D-03 | Open decision | Video retention period | USER | Open |
| D-04 | Open decision | SMS or WhatsApp for urgent notices | USER | Open |
| D-05 | Open decision | Domain exceptions beyond .gov.bd | USER | Open |
| D-06 | Open decision | Production flags and merging the track | USER | Open |

Reading the statuses (Phases 2 to 5): **Done** means the code is merged into `notices-track`, its unit tests pass and nothing in it needs a database or real device. **In progress** means the code is merged but a database migration (0300 to 0307 or 0309, all written and NOT applied), a real-Storage check, a real-phone check (NT-V2: the spikes in `docs/video.md` were not run), a data file that does not exist yet, or a later package is still needed. Details per package are in `docs/notices-track.md`, section "Handoff notes".

## Appendix B. Package status

| Package | Branch | Owner | Status |
|---|---|---|---|
| NT-0 | nt/0-setup | developer 2 session | Done |
| NT-V0 | nt/v0-video-check | developer 2 session | Done |
| NT-V1 | nt/v1-video-fixes | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-V2 | nt/v2-video-record | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-V3 | nt/v3-video-webcodecs | | Open |
| NT-A1 | nt/a1-areas | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-G1 | nt/g1-gov-structure | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-G2 | nt/g2-publishers | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-N1 | nt/n1-notices-core | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-C1 | nt/c1-collector | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-C2 | nt/c2-ai-drafts | | Open |
| NT-W1 | nt/w1-mp-works-data | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-N2 | nt/n2-public-read | developer 2 session (code); Supabase teammate (migration, database tests) | In progress |
| NT-P1 | nt/p1-notice-board | | Open |
| NT-P3 | nt/p3-listings | | Open |
| NT-P2 | nt/p2-area-board | | Open |
| NT-M1 | nt/m1-ministries | | Open |
| NT-M2 | nt/m2-publisher-workspace | | Open |
| NT-W2 | nt/w2-mp-works-pages | | Open |
| NT-X1 | nt/x1-cross-cutting | | Open |
| NT-R | notices-track | | Open |
