# Notices track: architecture, shared objects and file owners

Working document of the notices track (developer 2). The full plan is `.claude/notices-track-plan.md`; this file is the short version a package owner needs open while working. Branches: integration branch `notices-track`, package branches `nt/<package>`. Migration numbers 0300 to 0349 belong to this track.

## Architecture in one page

Six features: a public notice board (F1), video upload when reporting (F2), an area notice board (F3), ministry and minister pages (F4), MP works (F5) and free public-service listings (F6).

- **Data.** A new `notices` table (not a generalised `announcements`), with satellite tables for areas, files, other sources and an allowlist of official domains. Government bodies and office holders live in `gov_bodies` and `gov_office_holders`. Publisher accounts are `gov_members`. All writes go through `security definer` functions that call `audit_write`; base tables are readable only through `gov_can(...)` or by admins and moderators; the public reads views only (`public_notices`, `public_board_items`, `public_gov_bodies` and so on).
- **Two ways in.** An hourly collector reads official government sites (existing ingestion framework in `src/lib/ingest/`), stages items as `collected`, and an admin or moderator approves each one. Verified offices post directly, with a second approver unless the body is allowed to self-publish. Publishing needs MFA.
- **AI.** Only summarises fetched official text; a person approves; never auto-published.
- **Money and ads.** Government advertisements are free public-service listings: labelled official, no tracking, no ranking, no sponsor column.
- **Flags.** Server flags (`feature_flags`): `gov_notices`, `gov_directory`, `gov_publishers`, `notice_collector`, `notice_ai_drafts`, `mp_works`, `area_events`, `video_resumable`. Build-time flags: `FLAGS.notices` in `src/lib/flags.ts` (the only one in first-load code) and `FLAGS_NT` in `src/lib/flags-nt.ts` (`govDirectory`, `publisher`, `mpWorks`, `areaBoard`, `videoRecorder`, `videoShrink`, `videoWebcodecs`, `govAdmin`, `homeNotices`). All default to off. `NEXT_PUBLIC_FLAG_NOTICES_TRACK=1` turns every one of them on; `NEXT_PUBLIC_FLAG_NOTICES=1` turns on only the menu link.
- **First-load budget.** JavaScript on `/` stays at or under 150 KB gzip (`tests/e2e/perf.spec.ts`). Only the `notices` flag and the `navNotices` string go into first-load code. Strings for the track are page-scoped through `GroupDict` and the groups `notices`, `publisher` and `reportMedia` in `src/lib/client-dict.ts` (empty until their packages add string files).
- **Order of work.** Phases (waves): 1 NT-0 and NT-V0; 2 NT-V1, NT-A1, NT-G1; 3 NT-V2, NT-G2, NT-W1; 4 NT-N1; 5 NT-C1, NT-N2; 6 NT-P1, NT-M1, NT-C2; 7 NT-P3, NT-P2, NT-M2, NT-W2, NT-V3; 8 NT-X1 and NT-R.

### Migration numbers

| No. | Package | Content |
|---|---|---|
| 0300 | NT-V1 | Video review hardening, stale uploads, purge, retention mechanism |
| 0301 | NT-A1 | `/areas` functions, unit closure, constituency-unit import |
| 0302 | NT-G1 | Government bodies, office holders, category map |
| 0303 | NT-G2 | Publisher members, invitations, permissions, MFA |
| 0304 | NT-N1 | Notices core, files bucket, state machine, domain allowlist |
| 0305 | NT-C1 | Collector kinds, parsers, staging |
| 0306 | NT-W1 | Project links, area events, event approvals |
| 0307 | NT-N2 | Public views, board, search, follows, notifications, open data |
| 0308 | NT-M1 | Statistics for one body |
| 0309 | NT-V2 | 50 MB cap, 3GP, daily limit, storage-policy fallback |
| 0310 | NT-C2 | AI draft switch, daily cap and claim function |
| 0311 | NT-W2 | Project import review functions; `ingestion_records.applied_by`, `applied_ref` |
| 0312 | after the merge | `audit_issues()` no longer copies report text into the audit log (it did through `search_key`, since 0116) |
| 0313 to 0339 | spare | Forward fixes |
| 0340 to 0349 | reconcile | Fixes found by `check:migration-order` or when merging with master-plan packages |

A migration depends only on lower numbers. Every file is re-runnable. Migrations reach staging or production only from `notices-track`, in number order. `npm run check:migration-order` (needs Docker, resets the local Supabase database, asks for `--yes`) compares a database built in number order with one built 0001-0132, then 03xx, then the rest.

## Shared-object registry (database objects this track redefines)

If you change one of these, say so in the package's commit message and keep this table current. The master-plan owners are told when a row first changes.

| Object | Changed in | Why | Other owner to tell |
|---|---|---|---|
| `erase_user_data_unchecked` | 0300 | returns `storage_paths` and `video_paths` | privacy owner |
| `run_retention` | 0300 | removes private videos of closed issues when `video_retention_days_after_close` is set | privacy owner |
| `review_issue_media` | 0300 | refuses approve or public unless ready and clean; checklist overload | none |
| `issue_media_limit` | 0300 | ignores stale `awaiting_upload` rows | none |
| `issue-video` bucket limits | 0309 (NT-V2; 0300 does not touch the bucket) | 50 MB, `video/3gpp` | none |
| policy `issue_video_own_slot_insert` on `storage.objects` | 0309 | insert-only fallback for resumable upload: a signed-in person may create only the object of their own `awaiting_upload` video row (through `video_own_open_slot()`); no read, change or delete | storage and privacy owner |
| `mfa_required` | 0303 | an active publisher (`gov_members`) counts, so `enforce_mfa` covers them; publishing needs the second step regardless, through `gov_can()` and `gov_mfa_ok()` | SEC-2 |
| `gov_bodies_select` policy, columns `gov_bodies.self_publish_reason`, `self_publish_by` | 0303 | an active member reads their own body; self-publish is set only through `gov_body_set_self_publish` | none (0302 is this track's) |
| `moderation_reports` target-type check | 0304 | adds `notice` | moderation owner |
| `ingestion_sources` kind check and columns | 0305 | `gov_*` kinds (added to whatever the constraint lists), `parser`, `issuer_body_id`, `default_kind`, `priority`, `max_new_per_run`, `fetch_detail`; trigger `ingestion_sources_gov_guard` (official domain) | ingestion owner |
| `register_ingestion_source` | 0305 | a second function with `p_parser` for the `gov_*` kinds; the 0060 one is unchanged. A hand-written call with exactly six positional arguments would now be ambiguous (the app and the tests pass names or eight) | ingestion owner |
| `ingest_due_sources` | 0305 | **dropped and created again** with more result columns, ordered by priority; notice sources only while `notice_collector` is on | ingestion owner |
| `approval_requests` target-type check, `decide_approval`, `office_approval_queue` | 0306 | adds `event` | approvals owner |
| `public_projects` | 0306 | columns appended only | P5-12 (budget lines); the second to merge rebuilds the view with both sets (0340 to 0349) |
| `set_search_key`, `search_public` | 0307 | adds `notice` (same signature and columns) | search owner |
| follows constraints, unique index and `add_follow` | 0307 | columns `gov_body_id`, `notice_kind`; adds `gov_body` and `notice_kind`. The target-type list is written out, so a type added by another track must be added here too | notifications owner |
| `report_content`, `moderation_queue`, `moderate_item` | 0307 | the 0071 bodies with a `notice` branch (hide and restore call `notice_hide` and `notice_unhide`) | moderation owner |
| trigger `notify_notice_trg` on `notices` | 0307 | type `gov_notice` through `notify_user` (unchanged); setting `notice_notify_daily_cap` | notifications owner |
| `open_datasets` rows | 0307 | `gov-notices`, `gov-bodies`, `gov-office-holders`, `area-events` | open-data owner |

## Never touched by this track

- `notify_user`, `trg_notify_announcement`, `save_announcement`, `set_announcement_status` and the channel tables (BM-6). Notices notify through the existing `notify_user` with a new type `gov_notice`.
- `src/lib/rate-limit.ts` (SEC-1).
- `me_feed` (a new `me_notice_feed` is added instead).
- `announcements` and `area_alerts` are only read through views.
- `src/lib/flags-more.ts` is not edited.
- Print route `print/[kind]/[ref]` is not edited; `print/notice/[ref]` and `print/board/[key]` are added beside it (static segments win).

## File owners

One owner per merge window for every shared file. A package edits a shared file with a small, additive change, merges into `notices-track` first, and the next package starts from there.

| Shared file | Edited by (in phase order) |
|---|---|
| `src/lib/strings/index.ts` | NT-V1, NT-G1, NT-P1, NT-M1, NT-M2, NT-V2 (one added line each) |
| `src/lib/client-dict.ts` | NT-0 (groups); then NT-P1, NT-M2, NT-V2 add their string files to their group |
| `src/lib/flags.ts` | NT-0 only (the `notices` line) |
| `src/lib/flags-nt.ts` | NT-0 creates; later packages only read it |
| `src/lib/nav-items.ts`, `src/lib/strings/nav.ts` | NT-P1 |
| `src/app/office/layout.tsx` | NT-W1 (events link) |
| `src/lib/admin-sections.ts` | NT-G1, NT-C1 |
| `tests/rls/coverage.test.ts` | NT-N2 (`NT_TABLES`, `NT_VIEWS`) and every package that adds a table |
| `docs/api-v1.md` | every package that adds a route (a row each) |
| `package.json` | NT-0 (scripts); NT-V3 (dependency, after decision D-02) |
| `src/lib/demo-sim.ts` | NT-V1, NT-N2 |
| `src/lib/engagement.ts`, `profile-data.ts`, `notifications.ts`, `notifications-api.ts`, `search-api.ts`, `release2.ts`, `admin-service.ts`, `mcp-public.ts` | NT-N2 (small additive changes) |
| `src/lib/auth.ts`, `src/lib/supabase/server.ts` | NT-G2 |
| `src/lib/ai/run.ts` | NT-C2 (additive `documents` option, done; the owners of WP A and WP B1 still have to be told) |
| `src/lib/ingest/run.ts`, `fetcher.ts`, `src/lib/pilot-service.ts` (source registration), `/api/internal/ingest` | NT-C1 |
| `src/components/ReportForm.tsx` | NT-V2 |
| `src/lib/helper/pagehelp.ts` | NT-P1, NT-M1 pages (guides added with NT-C2) |

Files created by this track belong to the package that creates them (see the package list in the plan, section 6).

## Video: why the option is not seen

Package NT-V0 (investigation, no code change). Findings are from reading the code on `notices-track`; what could not be checked is listed at the end so nobody mistakes it for a pass.

**What is certain from the code**

1. **The video button exists, but only on step 4 of 5 ("Evidence").** `src/components/report/EvidenceStep.tsx` mounts `VideoPicker` (button "add video", gallery file picker). Commit `77d35d4` (the baseline that introduced `VideoPicker`) is an ancestor of `notices-track`, so any deployment built from `notices-track` or from `final-round` after the baseline contains the screen.
2. **The quick "AI draft" path skips that step (cause E7, the most likely reason).** After "AI draft", `ReportForm.tsx` shows "Check the draft" (`rfToReview`, calls `toReview()`), which does `setStep(LAST)` and jumps from step 0 straight to the review step. Evidence (photos and video) is never shown. The review step has no "add a video" button; it only shows the video row, with an edit link, once a video already exists. A citizen who uses the AI draft and "Check the draft", which is the path the interface encourages, never sees a video option. Nothing in the quick path mentions video.
3. **The server flag is seeded on.** Migration `0031_admin_config.sql` seeds `video_reports` as enabled and `live`; no later migration changes it. The three video routes use `feature: "video_reports"`: when an admin has switched the flag off, they answer 404 `feature_disabled`, and the report form only learns this **after** the citizen taps send (message `vdOff`), so a switched-off flag also looks like "video does not work". Whether the flag is on in the deployment the user opened is **not known** (see the open checks).
4. **Demo mode cannot upload video (gap G9).** With the cookie `jk_demo=1` the browser answers from `src/lib/demo-sim.ts`, which has no video routes; `api()` then falls through to the real server, where the demo visitor is not signed in, so the upload fails and the form shows the "video failed" message.
5. **The size limit rejects ordinary phone videos (part of E7).** `MAX_VIDEO_BYTES` is 20,000,000 in `src/lib/video-client.ts` (and `20000000` on the bucket `issue-video` in migration 0032). A normal phone recording of 180 seconds is much larger than 20 MB, so even a citizen who finds the button is told the file is too big. NT-V2 raises the cap to 50 MB and adds in-app recording and "make smaller".
6. **File picker.** The picker uses `<input type="file" accept="video/mp4,video/webm,video/quicktime">` with no `capture` attribute and no "record now" button. In-app browsers (for example the browser inside a social app) often ignore or restrict file inputs; there is then no way to pick or record. This is a risk to confirm on real devices, not something the code proves.
7. **Evidence step is easy to miss even on the long path.** The video block sits under the photo button on step 4 and is only reached by pressing "Next" three times (category, describe, location).

**Causes that apply, in order of likelihood:** (2) the quick path skips Evidence, then (5) the 20 MB cap, then (3) the flag if an admin switched it off, then (4) demo mode, then (6) in-app browsers.

**Fixes** belong to NT-V1 (G9 demo upload, office review) and NT-V2 (E7: "Add photo or video" on the quick path and an explicit "Add a video" on the review step; 50 MB cap; recorder; resumable upload).

**Not verified (needs the user, or a runtime):**

- Which address the user opened, and the commit that deployment was built from. Vercel could not be read from here, so `git merge-base --is-ancestor 77d35d4 <sha>` was run only against `notices-track` (it is an ancestor), not against the deployed commit. Ask the user for the address, read the deployment's commit in Vercel (read-only) and run the check.
- `GET /api/v1/features` on that host (is `video_reports` on?). Not called.
- The quick path on a real 375 px phone view. Verified by reading the code only, not by running it in a browser.
- File picker behaviour in in-app browsers and on low-end Android. Not tested on devices.

## Handoff notes (keep this section current)

Written for the teammate who finishes the database side. Update it at the end of every package.

### Database migrations: applied to production on 2026-12-11

Developer 2 had no Supabase access, so the packages below were written and handed over without a database. Since then:

- **0300 to 0312 are applied to the production database** (2026-12-11, at the owner's request: one transaction through the dashboard SQL editor, with their rows added to `supabase_migrations.schema_migrations`). Checked afterwards: 82 files and 82 recorded versions, the 12 new tables with RLS on, the 3 new `issue_media` columns, `audit_issues()` in its 0312 form.
- **Do not edit 0300 to 0312.** Any fix goes in 0313 or later.
- **Not checked:** no database tests were run against production and the app was not smoke tested on it. The database tests have run only in CI's local database. `npm run check:migration-order` has never been run.

### Status of the track

| Package | State | Migration written | Migration applied | Tested against a database |
|---|---|---|---|---|
| NT-0 | Done (its check report was given in chat and is not in this repository) | none (no SQL in this package) | not applicable | not applicable |
| NT-V0 | Done (findings below, section "Video: why the option is not seen") | none | not applicable | not applicable |
| NT-V1 | Code done, merged into `notices-track` | `0300_video_hardening.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-A1 | Code done, merged into `notices-track` | `0301_areas.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-G1 | Code done, merged into `notices-track` | `0302_gov_structure.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-G2 | Code done, merged into `notices-track` | `0303_gov_publishers.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-W1 | Code done, merged into `notices-track` | `0306_mp_works.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-V2 | Code done, merged into `notices-track`; **no spike was run on a device or on hosted Storage** | `0309_video_record.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-N1 | Code done, merged into `notices-track` | `0304_notices_core.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-C1 | Code done, merged into `notices-track`; **no source registered, no government page read** | `0305_notice_collector.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-N2 | Code done, merged into `notices-track` | `0307_notice_public.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-P1 | Code done, merged into `notices-track`; the Home strip (HomeNotices) is NOT built (the performance work is not in `final-round`) | none | not applicable | **NO** (pages checked with demo samples only) |
| NT-M1 | Code done, merged into `notices-track` | `0308_gov_body_stats.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-C2 | Code done, merged into `notices-track`; **the live model was not run** | `0310_notice_ai_drafts.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-P3 | Code done, merged into `notices-track` | none | not applicable | **NO** (checked with demo samples only) |
| NT-P2 | Code done, merged into `notices-track` | none | not applicable | **NO** (checked with demo samples only) |
| NT-M2 | Code done, merged into `notices-track`; some plan items not built (see its note) | none | not applicable | **NO** (unit tests only; no publisher account) |
| NT-W2 | Code done, merged into `notices-track` | `0311_project_import_review.sql` | Production, 2026-12-11 | CI only (passed on `main`, 0c2bdc8); not on production |
| NT-X1 | Code and documents done, merged into `notices-track`; the screen-reader pass, real devices and the first-load budget are open | none | not applicable | **NO** |
| NT-R | Migrations applied to production (2026-12-11); staging, flags and smoke test **not done** (checklist below) | none | Production, 2026-12-11 | **NO** |

### What the Supabase teammate runs

The migrations are applied. What is left (data, keys, flags, smoke test) is in "NT-R: release checklist" at the end of this file. The package notes below were written before the first database run: where they say to apply a migration, that is done.

### NT-V1: video correctness (migration 0300, applied to production 2026-12-11)

- File: `supabase/migrations/0300_video_hardening.sql`. It adds three columns to `issue_media` (`has_audio`, `container_brand`, `review_checklist`); redefines `issue_media_limit` (stale `awaiting_upload` rows no longer count), `review_issue_media` (refuses approve or public unless the file is ready and clean; new overload with the checklist), `erase_user_data_unchecked` and `run_retention` (both now cover video paths); adds `sweep_stale_video_uploads` (24 h); and inserts the `video_retention_days_after_close` setting and its retention register row. The shared objects it redefines are in the registry above.
- Written but unrun tests: `tests/db/video.test.ts`, and the changed cases in `tests/api/phase5-admin-engagement.test.ts`. `tests/rls/coverage.test.ts` needed no new line (no new table or view).
- Already run (no database needed): typecheck, lint, the unit tests of this package, `check:names`, the production build and `check:bundle`, `lint:migrations`.
- Not verified: the server-side ranged reads against real Storage (a unit test feeds `inspectVideo` bytes; the real HTTP range request has not been made), the malware hook with a real scanner, the e2e test for the video flow (not extended, Playwright not run), and 375 px on a real phone.
- Wording: the Bangla text in `officeMedia.ts` and `mediaGallery.ts` needs a native-speaker review before launch.
- Left for NT-V2: 3GP is refused for now; the 20 MB cap is unchanged until NT-V2 changes it.

### NT-A1: areas (migration 0301, applied to production 2026-12-11)

- File: `supabase/migrations/0301_areas.sql`. New objects: `unit_and_ancestors`, `unit_and_descendants`, `area_level_label`, `area_children`, `constituency_relevant_units`, `area_constituencies`, `import_constituency_units`, and the view `public_area_coverage`. No existing function is redefined. It relies on `admin_units` and `constituency_units` from 0033.
- New routes: `GET /api/v1/areas`, `GET /api/v1/areas/{id}/constituencies` (both cached for a day), `POST /api/v1/admin/constituency-units/import`. Rows are in `docs/api-v1.md`.
- Written but unrun tests: `tests/db/areas.test.ts`, `tests/api/areas.test.ts`, and the `public_area_coverage` line in `tests/rls/coverage.test.ts`.
- Data: **none loaded and none in the repository.** `supabase/seed/data/admin-units-bd.json` and `supabase/seed/data/constituency-units-bd.json` do not exist. The scripts (`build-admin-units.mjs`, `import-admin-units.mjs`, `check-constituency-units.mjs`, `import-constituency-units.mjs`) are written and syntax-checked, and the pure helpers are unit-tested; they have not been run against real files. Steps, sources and the second-person check are in `docs/runbooks/area-data.md`.
- Not verified: the e2e test of the `/areas` picker (Playwright not run), the picker against real data, and the unit-hierarchy recursion on a full country tree (performance).

### NT-G1: government structure (migration 0302, applied to production 2026-12-11)

- File: `supabase/migrations/0302_gov_structure.sql`. New tables `gov_bodies`, `gov_office_holders`, `category_gov_bodies`; new column `agencies.gov_body_id`; views `public_gov_bodies` (verified bodies) and `public_gov_office_holders` (published or ended holders of verified bodies); the hierarchy guard trigger (cycles, level order, country, local bodies need a unit at the matching level); functions `gov_body_save` (internal), `gov_body_upsert`, `gov_body_verify`, `gov_bodies_import`, `office_holder_save`, `office_holder_publish`, `office_holder_end_term`, `office_holder_withdraw`, `link_agency_body`, `set_category_body`; server flag `gov_directory` (off, planned). No existing function is redefined.
- The two-person rule is in the database (JK003 `self_verification`, `self_review`) and in a check constraint, not only in the screen. One current `minister` and one `head_of_government` per body (partial unique index). There is **no seed of people** and no photo column.
- New routes: public `GET /api/v1/gov/bodies`, `.../bodies/{slug}`, `.../office-holders`, `.../office-holders/{id}` (behind `gov_directory`, cached for minutes); admin routes under `/api/v1/admin/gov/` (bodies, verify, import, office-holders and its publish, end, withdraw, category-map, agency-link). Rows are in `docs/api-v1.md`.
- New screen `/admin/gov` (`src/components/gov-admin/`), built only when `NEXT_PUBLIC_FLAG_GOV_ADMIN=1` (or `NEXT_PUBLIC_FLAG_NOTICES_TRACK=1`). Strings in `src/lib/strings/govAdmin.ts` (admin group, page-scoped). `src/lib/admin-sections.ts` lists it only when the flag is on.
- The public MCP tool `agency_directory` now adds `gov_body` and `ministry`. It falls back to the old answer when the `gov_body_id` column does not exist yet, so the code can be deployed before the migration without breaking the tool.
- Written but unrun tests: `tests/db/gov.test.ts`, `tests/api/gov.test.ts`, `tests/rls/gov.test.ts`, and the table and view lists in `tests/rls/coverage.test.ts` (`NT_TABLES`, `NT_VIEWS`). Run unit tests (they pass): `gov-rules`, `gov-data`, `gov-service`, `gov-admin`, `mcp-agency-ministry`.
- Data: **`supabase/seed/data/gov-bodies-bd.json` does not exist.** No list of ministries was fetched or checked, so none was written; the scripts `scripts/check-gov-bodies.mjs` and `scripts/import-gov-bodies.mjs` are ready (syntax-checked, their helpers unit-tested, never run against a real file). Steps and sources: `docs/runbooks/office-holder-update.md`.
- Not verified: the migration itself (no database), the hierarchy guard against a full tree, the admin screen in a browser (unit-tested with a fake server only; Playwright not run), the Bangla wording in `govAdmin.ts` (native review needed), and the moderator path through the API (a moderator can verify and publish but cannot open the admin screen).

### NT-G2: verified publisher accounts (migration 0303, applied to production 2026-12-11)

- File: `supabase/migrations/0303_gov_publishers.sql`. New tables `gov_permissions` (seeded, readable by everyone like `office_permissions`), `gov_members`, `gov_invitations`; functions `gov_scope`, `gov_mfa_ok`, `gov_can`, `gov_can_explain`, `gov_invite`, `gov_invitation_revoke`, `gov_accept_invitation`, `gov_member_verify` (records method and note; second signature for ministries and divisions), `gov_member_set_status`, `gov_body_set_self_publish`, `gov_my_memberships`, `gov_team`, `gov_admin_members`; setting `gov_publish_requires_mfa` = true. Redefines `mfa_required()`, replaces the policy `gov_bodies_select`, adds two columns to `gov_bodies` (see the registry).
- Two-person rules in the database (check constraint plus JK003): the verifier is not the member and not the inviter (`self_verification`); the countersigner is not the first signer (`self_countersign`); a suspended member is reinstated by someone else (`self_reinstate`); self-publish is not switched on by the creator of the body entry (`self_approval`). Members must be staff: trigger `gov_members_guard` (23514) and the `not_staff` check in `gov_member_verify`.
- Decisions to confirm: accepting makes a **pending** member (the account stays a citizen until an administrator makes it staff, because `profiles_guard` stops a non-administrator from changing a role); no inheritance down the body tree; an administrator may only view (`view`, `view_stats`) and never posts as a body; the invitation token is returned once and **no email is sent** (the runbook has a person hand it over through the checked channel).
- New code: `src/lib/gov-members.ts` (services and `requireGovAction`, for the notice routes of NT-N1), `src/lib/gov-page.tsx` (`guardGovMember`, `govBodyFor`, `govPage`), `guardGov` in `src/lib/guard.ts` (sends a publisher without a two-step session to `/mfa`), `GovRole`, `GovAction`, `GOV_PERMISSIONS`, `GovMembership`, `govCheck`, `govCan` and the extended `mfaRequired` in `src/lib/auth.ts`. `src/lib/supabase/server.ts` needed no edit: it already passes the rows of `fetchActorRows`, which now include the active publisher memberships (an extra parallel read of `gov_members`).
- New routes (rows in `docs/api-v1.md`): `GET /office/gov/me`, `POST /gov-invitations/accept`, `GET` and `POST /admin/gov/members`, `.../members/{id}/verify`, `.../members/{id}/status`, `.../members/invitations/{id}/revoke`, `POST /admin/gov/bodies/{slug}/self-publish`. Runbook: `docs/runbooks/gov-publisher-onboarding.md`.
- Written but unrun tests: `tests/db/gov-publishers.test.ts`, the matrix case in `tests/db/roles.test.ts`, `tests/rls/gov-members.test.ts`, `tests/api/gov-members.test.ts`, and the lines for `gov_members`, `gov_invitations` and `gov_permissions` in `tests/rls/coverage.test.ts` (`NT_TABLES`, and `gov_permissions` in `ANON_READABLE`). Unit tests that pass: `gov-auth`, `gov-members`, `gov-page`.
- "Publish is refused without aal2": the publish routes belong to NT-N1. Here it is tested at the database (`gov_can_explain` answers `mfa_required` at aal1) and in the service helper `requireGovAction`. The first route that uses the helper must call it before any write.
- Not verified: the migration itself (no database); the real TOTP step-up (a test session cannot reach aal2); the screen for accepting an invitation and the publisher workspace (NT-M2 builds them; until then accepting is an API call); the `/mfa` redirect of `guardGov` in a browser.
- Extra cost: every signed-in request now reads `gov_members` once more (in parallel with the profile and office reads).

### NT-W1: MP works data and area events (migration 0306, applied to production 2026-12-11)

- File: `supabase/migrations/0306_mp_works.sql`. **No seed**: it inserts no project and no event (a db test checks that), and both server flags `mp_works` and `area_events` are inserted **off**. New table `area_events` (RLS on; office members and administrators read; nobody writes directly), new view `public_area_events`, new sequence `area_event_ref_seq`; new columns on `projects` (`representative_id`, `implementing_body_id`, `agency_id`, `work_kind`, `location_text`, `lat`, `lng`, `source_kind`, `import_record_id`). `public_projects` is rebuilt with every old column in its place and the new ones appended (the P5-12 owner merges after this one: see the registry). Functions: `area_event_clean`, `area_event_apply`, `project_links_clean`, `apply_project_links` (internal, no client grant), `update_project_links`, `save_area_event`, `set_area_event_status`, `public_mp_works`, and the redefined `decide_approval` and `office_approval_queue` (everything else in them is as in 0030 and 0113). Trigger `trg_notify_area_event` (one `area_event` notification per follower who switched announcements on; it swallows its own errors).
- Rules in the database: the MP of a link must be verified and serve the project's area; the implementing body must be **verified** (an unverified body is never named in the public view); the agency must exist; latitude and longitude go together; the place is stored to about 100 m and shown to about 1 km; an event starts between 30 days ago and 2 years ahead and ends no earlier than it starts; published needs a time; cancelled needs a reason; `source_url` is https only; a cancelled event cannot be changed.
- Approval: where `mp_approval_required` is on and the MP is active, a new event waits as `pending_approval` (request target type `event`), a change to a published event is a request with `payload.changes`, and a change of project links is a `project_change` request with `payload.links`. The fields are checked again when the request is approved (a request may be days old). The MP and administrators are never held back. A rejected new event goes back to draft. A waiting event cannot be edited, only withdrawn.
- New code: `src/lib/mp-works.ts` (services, the iCalendar writer `buildIcs`), `src/lib/mp-works-api.ts` (browser side: Bangladesh-time conversion, form rules, link diff, approval payload display), `src/lib/strings/officeEvents.ts` (added to the `office` group in `client-dict.ts` and to `parts`), `EventsOffice.tsx`, `ProjectLinksForm.tsx` (opened from each project card), the events link and `/office/events` (behind `FLAGS_NT.areaEvents`, a new line in `flags-nt.ts`), approval display for events and links in `ApprovalsPanel.tsx`, and the new optional columns and the `representative`, `body`, `kind`, `phase` filters in `src/lib/reps-projects.ts` (it falls back to the old columns when Postgres answers 42703, so the code can ship before the migration).
- New routes (rows in `docs/api-v1.md`): `GET /representatives/{id}/works`, `GET /area-events`, `GET /area-events/ics`, `GET` and `POST /office/area-events`, `PATCH` and `POST /office/area-events/{id}`, `POST /office/projects/{ref}/links`.
- Written but unrun tests: `tests/db/mp-works.test.ts`, `tests/rls/mp-works.test.ts`, `tests/api/mp-works.test.ts`, `tests/e2e/real/events.spec.ts`, and the lines for `area_events` and `public_area_events` in `tests/rls/coverage.test.ts`. Unit tests that pass: `mp-works` (iCalendar escape and fold, the services, the kind lists against the SQL check constraints, the project fallback) and `mp-works-ui` (Bangladesh time, form rules, the events screen, the links form, the approvals display).
- Decisions to confirm: the public works answer lists projects linked to the MP **and** projects of the MP's current areas that name no MP (never another MP's); an event is public only from `published_at`; events older than 180 days drop out of the public view; an event notification goes only to followers with announcements switched on; the office picks the MP from `/representatives/lookup` for the area, the implementing body is typed as its slug (a picker for bodies needs `GET /gov/bodies` search and is left for NT-M2); the public works **page** is NT-P1's, this package ships data and API only.
- Not verified: the migration itself (no database); the trigger and notification delivery; the approval flow end to end against real rows; the `public_projects` rebuild next to the P5-12 columns; the screens in a browser (only jsdom); the calendar file in a phone calendar app (only the text format is tested).

### NT-V2: data-friendly recording and resumable upload (migration 0309, applied to production 2026-12-11, spikes NOT run)

- **The spikes were not run.** They need real phones and a hosted project, and developer 2 has neither. `docs/video.md` holds the notes, the empty phone matrix and the empty MB-per-minute cells, and the page `/dev/video-spike` (`src/components/dev/VideoSpike.tsx`) has one button per spike. Nothing was measured; every figure in that file is arithmetic from bit rates and says so. Whether the resumable endpoint accepts the signed upload token was **not confirmed**.
- **Safe path chosen** (as the plan says to when spikes cannot run): the plain signed upload stays the default; migration 0309 already contains the insert-only fallback policy so the resumable path can be switched on later with no new migration; the server flag `video_resumable` starts **off**; the resumable code is written and tested only against a fake server.
- File: `supabase/migrations/0309_video_record.sql` (lint passes: it is a text check only). Bucket `issue-video` to 50,000,000 bytes and `video/3gpp`; setting `video_daily_limit` (5, a starting figure) and `video_start_allowed()`; `video_own_open_slot()` and the policy `issue_video_own_slot_insert`; the flag. Every statement can be re-run. No new table or view, so no new line in `tests/rls/coverage.test.ts`.
- Server code: `src/lib/video.ts` (50 MB, 3GP, the daily limit answering 429 `daily_limit`, `upload.resumable` while the flag is on; before 0309 is applied the limit function is missing and the code carries on without it), `src/lib/video-sniff.ts` (3GP accepted as `video/3gpp`; the server still demands a video track, tested), `src/lib/video-client.ts`. The row for `POST /issues/{ref}/video` in `docs/api-v1.md` is updated; no new route.
- Browser code, all loaded only on demand: `video-record.ts` (type choice, constraints, WebM length repair, the recording session), `video-shrink.ts` (canvas re-encode at 480p in real time), `tus-lite.ts` (TUS 1.0 client), `media-queue.ts` (IndexedDB queue and its rules), `video-send.ts` (send now or keep, and send what is kept), `VideoRecorder.tsx`, `VideoPicker.tsx` (record button, camera-app fallback, make smaller, the consent line for a smaller copy), `AddEvidence.tsx` (reporter-only card on the issue page), `WaitingVideos.tsx` (list on "my reports"), `ReportForm.tsx` (the report goes first, the success screen shows at once and the video continues there with a percentage; a button on review adds a photo or video; offline, the video is kept with the report), `offline-queue.ts` (a queued report records its video's length and size), `queue-store.ts` and `QueueSync.tsx` (send kept videos when the phone is online). Strings: `src/lib/strings/videoPlus.ts` in the `reportMedia` group, mounted by the new `src/app/report/layout.tsx` and `src/app/me/layout.tsx` (and already by `/issue/[ref]`). Shared files touched additively: `src/lib/strings/index.ts`, `src/lib/client-dict.ts`, `docs/api-v1.md`, and one name in the exempt list of `tests/unit/release-gates.test.ts` (`AddEvidence.tsx` asks the server only whether the person is the reporter and holds no list).
- A test of NT-V1 changed on purpose: `tests/api/phase5-admin-engagement.test.ts` now expects 422 above 50 MB (it expected it above 20 MB); `video-sniff.test.ts` now expects 3GP to be accepted.
- Unit tests that pass: `tus-lite` (chunks, cut, resume, backoff, stop, refusals), `video-record` (type order, constraints, WebM length repair, the session with fake browser parts), `video-shrink`, `media-queue`, `video-send` (resumable upload on a slot with a fake server, fallback, keep and resend), `video-start` (limits, flag, daily limit), `video-picker`, `report-video` (the report form), `waiting-videos`, `add-evidence`, `offline-queue`, `video-sniff`, `video-inspect`.
- Written but unrun: `tests/db/video-record.test.ts`, `tests/api/video-record.test.ts`, `tests/e2e/video.spec.ts` (Chromium with a fake camera; mock server only, so it does **not** cover the resumable path, which needs the person's session token in the browser; that path is covered only by the unit tests above).
- Decisions to confirm: the daily limit of 5; sound off by default in the recorder; "make smaller" offered above 15 MB; a video is copied into IndexedDB before it is sent so a closed page can resume it (this doubles the phone's storage use for a minute); kept videos are sent quietly in the background and a refused one shows on "my reports"; `AddEvidence` is hidden on resolved reports; there is no separate preview screen after recording (the video is kept at once and can be removed or recorded again); no pause button.
- Not verified: the migration itself; the storage policy; hosted file-size limit; the resumable path with a real token; `MediaRecorder`, camera, wake lock, canvas capture and IndexedDB on any real phone or in-app browser; whether the browser's recorder output (fragmented MP4, WebM) passes the server's length check and plays in the office; the screens at 375 px by eye.

- Browser run on this machine (installed Chrome with a fake camera, the dev server started with placeholder Supabase values, mocked API, **no database**): **all 10 runs of `tests/e2e/video.spec.ts` pass** (record 3 seconds and send; no signal, then send; daily limit; the accessibility checks at 375 and 1280 px, in both viewports), and so does the existing `tests/e2e/offline.spec.ts`. Command: set `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder` and `SUPABASE_SERVICE_ROLE_KEY=placeholder`, leave `CI` and `PW_CHANNEL` unset, then `PW_NT=1 PW_REUSE_SERVER=0 PW_PORT=3405 npx playwright test tests/e2e/video.spec.ts --workers=1`; `VIDEO_SPEC_DEBUG=1` prints the page console, failed requests and recorder events. The resumable (chunked) path is still not covered by any browser run. Not run: any real phone, the in-app browsers, hosted Storage.
- Real-browser runs found and fixed five problems that jsdom tests could not see: (1) the site header `Permissions-Policy` said `camera=()` and blocked the camera on every page (now `camera=(self)`; `src/lib/security-headers.ts`, its test, `docs/aibc/security-ui.md`); (2) the report form's send mutation was **paused by TanStack Query while the phone is offline**, so a report sent with no signal was never saved on the phone (the existing offline spec failed for the same reason; fixed with `networkMode: "always"` in `src/components/ReportForm.tsx`); (3) the code that keeps a video on the phone was fetched only when needed, so once the connection had dropped it could not load and the video was not kept (now fetched as soon as a video is chosen); (4) with "save the file first", a video refused for the daily limit stayed saved on the phone and would have been sent and refused again (now removed; unit test added); (5) the spec's own Start button match, and its guessed wizard clicks, which swallowed their errors and ran out the test timeout.
- Unit tests, lint (0 errors), typecheck, `npm run build`, `npm run check:bundle` and `npm run lint:migrations` passed. The full `npm test` fails only `chain-verify` (the known Windows line-ending case); `ReportForm.test.tsx` "preselects the category" can time out when the whole suite runs at once and passes alone. `npm run check:names` was skipped (no local list on this machine; the "name guard FAILED" line printed during `npm test` comes from the guard's own unit test, which feeds it a fake list).

NT-V2 is the last package of Phase 3.

### NT-N1: notices core (migration 0304, applied to production 2026-12-11)

- File: `supabase/migrations/0304_notices_core.sql` (`npm run lint:migrations` passes; that is a text check only: **the SQL has never been parsed or executed**, because no Postgres is available on developer 2's machine). Expect to fix errors on the first run and record the fixes. New tables `notices`, `notice_areas`, `notice_files`, `notice_sources`, `gov_source_domains` (seed: the `.gov.bd` suffix only); private bucket `notice-files`; settings `notice_default_expiry_days`, `notice_daily_cap_per_body`; flags `gov_notices`, `gov_publishers` (both off); every write is a `security definer`, audited function. Adds `notice` to the `moderation_reports` target types (the current list is read from the constraint, so other tracks' types are kept). **No notice, body or person is seeded.**
- New code: `src/lib/notice-rules.ts`, `src/lib/notices.ts`, office routes under `/api/v1/office/gov/notices/` (flag `gov_publishers`), admin routes under `/api/v1/admin/notices/` and `/api/v1/admin/notice-domains`. Rows are in `docs/api-v1.md`, `docs/state-machine.md` and `docs/permission-matrix.md`. No screen and no UI string.
- Written but unrun tests: `tests/db/notices.test.ts`, `tests/rls/notices.test.ts`, `tests/api/notices.test.ts`, and the five table names added to `NT_TABLES` in `tests/rls/coverage.test.ts`. Unit tests that pass (no database): `notice-rules`, `notices` (services and routes with a fake Supabase client).
- Fix to NT-G1 made here: the official-domain check of `gov_body_save` (0302) and its two TypeScript copies accepted `https://good.domain:x@other.host/`. 0302 was not applied, so the file was corrected in place.
- Left for NT-N2 (0307): accepting a report on a notice in `report_content` and showing it in the moderation queue; the public views; `search_key` (the column exists, nothing fills it); whether a file with `scan_status = 'not_scanned'` is ever shown.
- Left for NT-C1 (0305): a collected item is inserted with origin `collector`, status `collected`, `source_url`, and `source_hash = notice_url_hash(source_url)`; the same page on another site goes to `notice_sources`.
- Decisions to confirm: admin routes are not behind a flag (so notices can be prepared before the board is switched on); a malware scan fails closed only when a scanner is configured, otherwise the file is stored as `not_scanned`; uploaded images are re-encoded to JPEG (WebP is accepted); the two-person rule also covers the last editor and the submitter; columns beyond the plan (`hidden_from`, `closing_note`, `source_hash`, `correction_note`, `last_edited_by`, `submitted_at`, `reviewed_by`, `withdrawn_at`, `hidden_by`, `hidden_at`); admin routes beyond the plan (detail and change, publish, withdraw, unhide, files); administrators and moderators may withdraw a collected or typed notice, but only a body's members correct one; any administrator may unhide, including the one who hid; the daily cap of 20 counts office publications in 24 hours and a body has at most 100 open drafts; the expiry days are starting figures; the closing date may be one day before the issue date (time zones); the list of 22 topics and the Bangla kind labels in `notice-rules.ts` need review (they are outside the dictionary, so the language test does not check them).
- Not verified: the migration itself; the bucket; a real upload, download or delete in Storage; a real scanner; the real two-step (aal2) session; any route against a real database.
- Checks on developer 2's machine: typecheck, lint (0 errors), unit tests, `npm run build`, `npm run check:bundle`, `npm run lint:migrations`. The full `npm test` fails `chain-verify` (known Windows line-ending case), and `ReportForm.test.tsx` "preselects the category" timed out in the full run and passes alone. `npm run check:names` was skipped (no local list). No browser test: the package has no screen.

### NT-C1: the collector (migration 0305, applied to production 2026-12-11)

- File: `supabase/migrations/0305_notice_collector.sql` (`npm run lint:migrations` passes: a text check only; the SQL has been read through but never parsed or executed). It registers **no source**, inserts the flag `notice_collector` (off) and adds no table or view, so `tests/rls/coverage.test.ts` needs no new line. New functions `notice_known_urls`, `notice_stage_collected` (service role only).
- Teammate commands, from `notices-track`: `npm run lint:migrations`, `npm run test:db`, `npm run test:api`, `npm run test:rls`, `npm run check:migration-order -- --yes`, then `scripts/migrate-env.sh staging` with a dry run first.
- New code: `src/lib/ingest/notice-candidates.ts` and `parsers/` (npf table, rss, atom, PDF link list, JSON list, CKAN), `fetcher.ts` (`politeFetchBinary`), `run.ts` (collector path, 40-second budget), `src/lib/notice-sources.ts` (list and preview), `src/lib/notices-admin-api.ts`, `src/components/notices-admin/`, `/admin/notice-sources` and `/admin/notices` (both only when `NEXT_PUBLIC_FLAG_GOV_ADMIN=1` or the track flag), `scripts/check-notice-source.mjs`, `.github/workflows/collector.yml`, `docs/runbooks/notice-collector.md`. New route `POST /admin/ingestion/sources/{key}/preview`; the review route also takes `constituencies`.
- Written but unrun tests: `tests/db/notice-collector.test.ts`, `tests/api/notice-collector.test.ts`. Unit tests that pass: `notice-collector` (parsers on invented pages, candidates, the run with a fake web and database), `notice-sources` (preview, registration, the two screens with a fake server).
- Not verified: the migration; any parser against a real government page (the page shapes are assumed: run `scripts/check-notice-source.mjs` on each page before registering it); the hourly workflow (it runs only once on the default branch with `SCHEDULES_ON=true`); the two admin screens in a real browser (they need a signed-in administrator and a database); the Bangla wording in `noticesAdmin.ts` (native review needed).
- Decisions to confirm: both screens sit behind the government-admin build flag; `fetch_detail` and `notice_known_urls` go beyond the plan; the flag is enforced in the due list and in staging (preview works while it is off); a same-host `http` link is read as `https`; a rejected item is never collected again; the review screen offers national or parliamentary-seat scope only (no area data is loaded for districts and upazilas); detail pages and PDF files are opened only on the source's own host.

- Checks on developer 2's machine: typegen, typecheck, lint, `npm run lint:migrations`, `npm test` (only the known `chain-verify` Windows line-ending case fails), `npm run build`, `npm run check:bundle`. `npm run check:names` was skipped (no local list). No browser test: the two screens need a signed-in administrator and a database.

### NT-N2: public read model (migration 0307, applied to production 2026-12-11)

- File: `supabase/migrations/0307_notice_public.sql` (`npm run lint:migrations` passes: a text check only; the SQL has never been parsed or executed, so expect to fix errors on the first run and record them). Views `public_notices`, `public_notice_files`, `public_notice_areas`, `public_board_items` (anonymous select); functions `public_area_board`, `public_area_notices`, `public_body_feed`, `me_notice_feed`, internal `notice_in_constituency`, `notice_root_ref`; the notice search key and its backfill; follows, notifications, reports and open-data changes listed in the registry. Needs 0301 to 0306 first (0307 reads `public_area_events` from 0306).
- Teammate commands, from `notices-track`: `npm run lint:migrations`, `npm run test:db`, `npm run test:api`, `npm run test:rls`, `npm run check:migration-order -- --yes`, then `scripts/migrate-env.sh staging` with a dry run first. After applying: the public routes answer only when the flag `gov_notices` is on.
- New code: `src/lib/notices-public.ts`, `feed-xml.ts`, `mcp-notices.ts`, `notice-datasets.ts`, `followed-bodies.ts`, `demo/notices.ts` (samples from a "Sample Ministry"), seven routes (rows in `docs/api-v1.md`). Follow lists read the old columns when Postgres answers 42703, so the code can ship before the migration; the notice routes themselves need it.
- Written but unrun tests: `tests/db/notice-public.test.ts`, `tests/api/notice-public.test.ts`, and the four view names added to `NT_VIEWS` in `tests/rls/coverage.test.ts`. Unit tests that pass: `notices-public` (feeds parsed as XML, the services with a fake database, the file redirect, datasets, MCP tools, demo samples), `mcp-public` (the tool list).
- Decisions to confirm: a stored PDF that no scanner cleared is **not** public (links to the official site and re-written images are); without a configured scanner an office's uploaded PDF therefore never shows. A national notice does not go to every area follower unless it is urgent (the plan's words could be read to mean all of them). One message per chain of corrections (`notice:<first ref>`), so a correction does not tell the same person again. Notifications are sent only while `gov_notices` is on. Search leaves out withdrawn and corrected notices; the list keeps them. An area alert counts as closed after 30 days. The daily cap of 5 is a starting figure. `public_area_notices`, the `national` filter and `starts_at` on the board go beyond the plan.
- Left for later packages: the pages `/notices` and `/notices/{ref}` do not exist yet, so a notification or search hit opens a 404 until NT-P1 (keep `gov_notices` off until then); the settings switch for muting `gov_notice` and the type labels of followed bodies and kinds in "my profile" (NT-P1 or NT-M1).
- Not verified: the migration; every view, function and trigger against real rows; signed links against real Storage; the feeds in a feed reader; the MCP tools against a database; the board's speed with many notices (`notice_in_constituency` walks the unit tree per row).

- Checks on developer 2's machine: typecheck, lint, `npm run lint:migrations`, `npm test` (only the known `chain-verify` Windows line-ending case fails), `npm run build`, `npm run check:bundle`. `npm run check:names` was skipped (no local list). `perf.spec.ts` on a production build: the picture budget passes; **first-load JavaScript on `/` is 152.0 KB gzip, over the 150 KB budget**, with the notices flags off and on. The build from before this phase measures the same 152.0 KB, so this phase did not add it; it must be fixed before NT-P1 adds the menu entry. No browser test of notice screens: there are none yet.

### NT-P1: public notice board (no migration)

- Pages: `/notices` (server-rendered; tabs all, my area, country and ministries, listings, archive through `?tab=`; plain GET filters; "older notices" by cursor), `/notices/{ref}`, `/print/notice/{ref}` (two QR codes). They exist only with `NEXT_PUBLIC_FLAG_NOTICES=1` (or the track flag) or in demo mode, so switch that build flag on together with the server flag `gov_notices`, or the notification and search links to `/notices/{ref}` answer 404.
- Code: `src/lib/notices-board.ts` (shapes and rules), `src/lib/notices-api.ts` (server reads: data, planned or error), `queryNotices` and `queryNotice` in `notices-public.ts` (shared with the API), `src/components/notices/` (the plan's small components are grouped in `parts.tsx`, `NoticeList.tsx`, `BoardControls.tsx`, `FollowButtons.tsx`), strings `notices.ts`. Main menu entry and `navNotices`. Follow lists name government bodies and notice kinds; Settings can mute `gov_notice`; `area_event` was added to the server's mutable types.
- Verified: typecheck, lint (0 errors), unit tests (`notice-board`, language, dictionary split, release gates), `npm run build`, `check:bundle`, and `tests/e2e/notices.spec.ts` (10 passed at 375 and 1280 px, Bangla and English, axe) **in demo mode only**.
- Not verified: the pages against a real database (the "planned", live-list, tombstone, correction and file-link paths are covered by unit tests of their parts only), following and reporting by a signed-in person, the printed sheet on paper, a QR scan with a phone, the Bangla wording (native review needed).
- Not built: `HomeNotices` on the home page, because the home-page speed work has not merged into `final-round`. The phone bottom bar has no notices tab; phones reach the board from the home links and notifications.

### NT-M1: ministry and minister pages (migration 0308, applied to production 2026-12-11)

- File: `supabase/migrations/0308_gov_body_stats.sql` (`npm run lint:migrations` passes: a text check only; the SQL has been read through but never parsed or executed). New functions `gov_body_tree` (internal), `public_gov_body_stats`, `public_gov_body_division_stats` (anonymous). No table, view or existing object is changed, so `tests/rls/coverage.test.ts` needs no new line. Needs 0302, 0304 and 0306.
- Teammate commands, from `notices-track`: `npm run lint:migrations`, `npm run test:db`, `npm run test:api`, `npm run test:rls`, `npm run check:migration-order -- --yes`, then `scripts/migrate-env.sh staging` with a dry run first.
- New code: `src/lib/gov-board.ts`, `gov-public-api.ts`, `demo/gov.ts`, query functions in `gov.ts`, route `GET /gov/bodies/{slug}/stats`, pages `/gov`, `/gov/{slug}`, `/gov/people/{id}` (build flag `NEXT_PUBLIC_FLAG_GOV_DIRECTORY` or the track flag, and server flag `gov_directory`), `src/components/gov/`, strings `govPages.ts`.
- Written but unrun tests: `tests/db/gov-stats.test.ts`, `tests/api/gov-stats.test.ts`. Verified: `tests/unit/gov-pages.test.tsx`, and `tests/e2e/gov.spec.ts` (4 passed at 375 and 1280 px, Bangla and English, axe) **in demo mode only**.
- Decisions to confirm: reports are matched only through category links with basis `primary`; a body below national level gets no report figures (a report cannot yet be placed inside its area); a true zero is shown, only 1 to 4 is hidden; notice and project counts are not suppressed because each item is public; division names are shown as stored on the parliamentary seat (one language); the structure tab shows the parent by its address name.
- Not verified: the migration; the figures against real rows; speed with many reports; the Bangla wording (native review needed). Seeing real offices also needs the body list data file, which does not exist yet.

### NT-C2: AI drafts for collected notices (migration 0310, applied to production 2026-12-11; the live model NOT measured)

- File: `supabase/migrations/0310_notice_ai_drafts.sql` (a spare number; `npm run lint:migrations` passes: a text check only). Flag `notice_ai_drafts` (off), setting `notice_ai_daily_cap` (20, a starting figure), column `notices.ai_tried_at`, function `notice_ai_claim` (service role only). No new table or view, so no new line in `tests/rls/coverage.test.ts`.
- Code: prompt `notice_summary` v1; `src/lib/ai/notice-draft.ts` (the rules around the model); `src/lib/notice-ai.ts` (reads the official page, stores the draft through `notice_set_ai_draft`); `POST /admin/notices/{ref}/ai-draft`; `POST /api/internal/notice-drafts`, called hourly by `.github/workflows/collector.yml`; the review screen shows the draft beside the original with its warnings.
- **Change in a shared file:** `src/lib/ai/run.ts` gained an optional, additive `documents` option (PDF blocks). The owners of WP A and WP B1 have **not** been told yet: tell them before merging further.
- **For the privacy owner:** page text is redacted before it is sent to the model provider; an attached PDF **cannot** be redacted. It is sent only when the notice is a PDF or the page says almost nothing, and never when the title says it is a list of people. A list the title does not name can still be sent once; the model is asked to mark it and its summary is then replaced.
- The original page text is shown only right after a draft is made on screen; nothing of the page is stored. Drafts made by the hourly job show the flags and the link to the official page.
- Not verified: no real official page was fetched, no real model was called (no key on this machine), no database run. `tests/db/notice-ai.test.ts` is written and **not run**. Floors in `scripts/eval-gate.mjs` cover the plain-code checks only (`docs/aibc/eval-results.md`).
- To switch on after 0310 is applied: set `ANTHROPIC_API_KEY`, run `EVAL_AI=1 npm run eval` and record it, then turn `notice_ai_drafts` on.

### Phase 6 closing checks

- On developer 2's machine, after NT-C2: typecheck, lint (0 errors), `npm test` (1,718 pass, 1 skipped; only the known `chain-verify` Windows line-ending case fails), `npm run lint:migrations`, `npm run build`, `npm run check:bundle`, `npm run eval` and `npm run eval:gate`. `npm run check:names` was skipped (no local list).
- Browser specs `notices.spec.ts` and `gov.spec.ts` ran with demo samples and mocked routes only (14 passed, 2 skipped). No database test ran.
- **First-load size:** `/` is 152.0 KB gzip of JavaScript with the flags off and on; `origin/final-round` alone measures 151.9 KB on the same machine. The 150 KB budget is therefore already broken outside this track, which adds about 0.1 KB. The budget was not changed; the owner of the home page decides.

### NT-P3: public-service listings (no migration)

- The listings tab of `/notices` now has an order choice (newest, or closing soonest), a district choice, follow and Atom feed per kind; every listing card, detail and print sheet says it is free and not an advertisement, and a job warns about requests for money. Policy: `docs/notices-public-service-listings.md`.
- Limits: the district filter finds notices addressed to the district itself only (not places inside it), reads at most 300 of them, and appears only when a notice is addressed to a district (the area data files do not exist yet, so on a real database it stays hidden for now). A tender ID is shown as text: no link to a procurement portal is built, because a person has not confirmed its address or format.
- Not verified: the new queries against a database (unit tests and demo samples only).

### NT-P2: area notice board (no migration)

- `/notices/area/{key}` (MP office announcements, alerts of the last 3 days, local notices, district, division and national notices with a switch for national ones, coming events, a link to projects) and `/print/board/{key}` (8 latest current items and a QR code). `/area` and the "my area" tab link to it. Reads `public_area_board` (0307) and `public_area_coverage` (0301).
- The board reads at most 51 items, so in a very busy area older sections can be short. The works teaser links to `/projects` until NT-W2's page exists.
- Not verified: against a database; demo samples and unit tests only.

### NT-M2: publisher workspace (no migration)

- `/publish` (drafts, waiting, published), `/publish/new`, `/publish/{ref}` (edit, files, submit, return, publish, withdraw, correct), `/publish/stats` (links to the office's public figures) and `/publish/team` (the person's own roles, read-only). Behind `FLAGS_NT.publisher`; sign-in required. The office create and change routes now also take seat keys (`constituencies`).
- **Not built:** referrals by agency and district on the stats page (needs a new database function); a list of an office's other members (no route a member may call); an audit trail on the notice page (no route); scopes below seat level (the area data files do not exist). NT-X1 added `tests/e2e/publisher.spec.ts`, which drives audit copies of the screens with mocked answers; the real pages still need a signed-in publisher and a database.
- Not verified: against a database or with a real publisher account; unit tests only (rules, composer, steps by role).

### NT-W2: MP works pages and project import review (migration 0311, applied to production 2026-12-11)

- `/mp/{id}/works` (ongoing, upcoming, completed, map; step timeline; coming events and steps by month; calendar file). Behind `FLAGS_NT.mpWorks` and the server flag `mp_works`. Linked from the MP page; `/projects` has a status filter.
- `/admin/project-imports` (behind `govAdmin`): create or link a project from a staged `gov_projects` record with a source and a checked date; a second person writes the budget text with its verified date.
- Not verified: `tests/db/project-import.test.ts` only checks that citizens are refused (add apply and budget cases), and the map was not seen with real places.

### NT-X1: cross-cutting completion (no migration)

- Country adapter: `CountryAdapter.gov` (body kinds, office-holder titles, official domain suffixes, notice parsers) in `src/lib/country/`; `scripts/check-notice-source.mjs` reads it. `tests/unit/country-gov.test.ts` fails if `gov.bd` is written in `src/` or `scripts/` outside the Bangladesh adapter, the demo data and two MP data scripts, or in a 03xx migration other than 0304.
- **Change in a shared file, tell the ingestion owner:** `src/lib/ingest/fetcher.ts` now refuses any address that is not a public host name (an IP address, a name without a dot, `.localhost`, `.local`, `.internal`, `.home.arpa`) with "not a public host". It applies to **all** ingestion, not only notices. It checks the name only, not the address it resolves to.
- Security: `docs/aibc/security-review-notices.md` (seven threats, what stops each, the test for it, what is left over) and `tests/unit/notices-security.test.tsx`. The tests of database rules read the SQL text only.
- Accessibility: `tests/e2e/publisher.spec.ts` (new) and the print pages in `notices.spec.ts` run axe in Bangla and English; the publisher, admin and office screens are checked as audit copies under `/dev/screens/` with mocked answers, for 44 px controls, no side scroll and one keyboard-only path. Fixed: the notice preview in the composer was an empty link when there was no title. Read in the code: kind and state chips carry words, days left are written out with local numerals, notice text carries `lang`.
- Performance: numbers in `docs/aibc/hardening-report.md`. **First-load JavaScript on `/` is 152.0 KB against 150 KB**; `final-round` alone is 151.9 KB.
- Documents: `docs/notices.md`, `docs/runbooks/video-operations.md`, `docs/video.md`, `docs/state-machine.md`, `docs/permission-matrix.md`, `docs/aibc/` (ethics, privacy notice draft, screen-reader checklist section 4, deploy runbook), webbook entries marked Partial. `scripts/migrate-env.sh` takes `--include-all` as an optional third argument (never run against a project).
- **Not done:** the privacy text is a **draft in `docs/aibc/privacy-notice.md` only**: the `/privacy` page in the app and the policy version in `src/lib/legal.ts` were not changed. The screen-reader listening pass was not done. `npm run test:e2e:nt` does not include `tests/e2e/gov.spec.ts` (run it by name).
- Still open from Phase 7: referrals by agency and district on the publisher stats page, the list of an office's members, the audit trail on the publisher notice page, scopes below seat level, apply and budget cases in `tests/db/project-import.test.ts`, the works map with real places.

#### Checks on developer 2's machine

- On the final code: `npm run typecheck`; `npm run lint` (0 errors, 11 warnings that were there before); `npm test` (1,759 pass, 1 skipped; only the known `chain-verify` Windows line-ending case fails); `npm run lint:migrations` (a text check); `npm run build` and `npm run check:bundle`; `npm run eval` and `npm run eval:gate`. `npm run check:names` was skipped (no local list).
- Browser, the track's specs (`publisher`, `notices`, `gov`, `video`) with `PW_NT=1`, mocked or demo data: 75 passed, 3 skipped.
- Browser, the whole suite with CI's settings (production build, placeholder Supabase values, installed Chrome rather than CI's Chromium): 233 passed, 216 skipped, 1 flaky (the no-signal case of `video.spec.ts`, passed on retry), **16 failed**. The same 16 tests fail on `final-round` (`56db858`) alone, for the same reasons, so the track did not cause them. None was fixed here:
  - `emergency.spec.ts` (4): the page has two `tel:999` links and the spec expects one.
  - `security.spec.ts`, upload limits (4): more than one file input (two on `final-round`, three with the track's camera input).
  - `security.spec.ts`, content security policy (1): times out waiting for a map tab on `/area`, so the pages after it are not checked.
  - `golden.spec.ts` (2): a signed-out visitor on `/report` is not sent to `/login`.
  - `release-gates.spec.ts` (2): `/transparency` is shown although the spec expects "not found" while Release 2 is off.
  - `audit.spec.ts`, `/login` at 375 px (2): the first heading is hidden.
  - `perf.spec.ts` (1): the first-load budget above.

### First database run: CI on pull request 32 (2026-12-10 run, read 2026-12-11)

Migrations 0300 to 0311 applied cleanly to CI's local database, their first run anywhere. At that time no hosted database had them; production got them, with 0312, on 2026-12-11.

| Check | Result on pull request 32 | Ours | Also on `main` |
|---|---|---|---|
| database (`test:db`) | 50 tests failed | 29, fixed in the commit "Fix the notices track failures found by the first database run" | 21 |
| checks (stops at `test:e2e`) | 16 failed, 1 flaky | the flaky one | all 16 |
| security | secret scan stops with "Resource not accessible by integration" | no | fails on pull requests only |
| Vercel | "Deployment was blocked" | no | yes |
| eval-gate | passed | | |

- The 29 fixes ran in CI on `main` (0c2bdc8, 2026-12-11) and passed: 780 database tests passed, 21 failed, all 21 listed under "Also on `main`".
- Real faults fixed: 0309 now lets `issue_media` hold a 50 MB video (an old check stopped at 20 MB); 0305's `register_ingestion_source` needs `p_issuer` (null is allowed), which ends an ambiguity with the function of 0060.

#### Follow-up on `final-round` (2026-12-11): the failures left on `main`

- **The 21 database tests: fixed in code, NOT yet run against a database** (none on this machine). The next CI run is the check, and later steps of those tests have never run.
  - Real faults: report text reached the audit log (new migration `0312_audit_no_report_text.sql`; rows already written stay, the log is append-only); a reporter asking to forward their own report to the suggested agency got an answer that showed the routing, now 403.
  - Stale tests: `ai-office`, `helper` (15 second flag cache), `event-chain`, `triage-shadow`, `rls/coverage` (seven newer tables).
- Secret scan on pull requests: the security job now has `permissions: { contents: read, pull-requests: read }`.
- The double video upload (flaky `video.spec.ts`) was real: coming back online could start two drains at once. Drains now run one at a time and one video is uploaded once.
- Home page first-load JS 152.3 KB to 149.74 KB (budget 150): the account dropdown, the quick-settings tab and the Bangla date load after the page.
- The sample (demo) mode now answers the heatmap request.
- Accessibility: `/metrics` had a definition list nested one level too deep.
- Browser tests updated to the current screens (`audit`, `emergency`, `golden`, `release-gates`, `security`).
- Found once the content security policy test could finish: the report form's validation library tried `eval`, which the proposed policy forbids. Switched off in `src/lib/report.ts`.
- Checks on this code: typecheck, lint (0 errors), 1,807 unit tests, migration lint, build, bundle check, and the browser suite with CI's settings (installed Chrome): no failure left. Database, RLS and API suites NOT run.
- Windows note: inside the Claude desktop app, Playwright can hang with no output while deleting its temporary Chrome profiles.

### NT-R: release checklist for the Supabase teammate (migrations applied; the rest has NOT been run)

Since pull request 34 the track is in `main`. Where this file says to run something "from `notices-track`", run it from `final-round`. The production database has 0300 to 0312 (2026-12-11), so the code can be deployed.

**1. On a machine with Docker, from `final-round`**

- `npm ci`, then `npm run lint:migrations`, `npm run test:db`, `npm run test:api`, `npm run test:rls`, `npm run check:migration-order -- --yes`.
- With the local database running (`npx supabase start`): `npm run test:e2e:real` (it includes the unrun `tests/e2e/real/events.spec.ts`).
- 0300 to 0312 are applied to production: do not edit them. Correct with a new number (next free: 0313) and record every fix here.

**2. Data and keys, before the screens mean anything**

- Three data files do not exist: `supabase/seed/data/admin-units-bd.json`, `constituency-units-bd.json`, `gov-bodies-bd.json`. Sources and the second-person check: `docs/runbooks/area-data.md`, `office-holder-update.md`. Office holders are entered by one person and published by another, never seeded.
- Test accounts: an administrator with two-step sign-in, a moderator, an MP office member, a publisher invited and verified as in `docs/runbooks/gov-publisher-onboarding.md`.

**3. Apply the migrations: done for production** (2026-12-11, see "Database migrations" above)

- A staging project, if one is used, still needs them: `scripts/migrate-env.sh staging <project-ref>` (needs `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD`). Read the dry run. If it refuses lower-numbered files, run it again with `--include-all` and go on only if the list is exactly the expected files ("Two tracks, numbers out of order" in `docs/aibc/runbooks/deploy-and-rollback.md`).

**4. Switch on in staging, one at a time**

Build with `NEXT_PUBLIC_FLAG_NOTICES_TRACK=1` (or the single build flags in `src/lib/flags-nt.ts` and `NEXT_PUBLIC_FLAG_NOTICES`). Server flags: `docs/runbooks/feature-flags.md`.

| Server flag | Before switching it on |
|---|---|
| `gov_directory` | body list imported and verified |
| `gov_publishers` | one publisher verified |
| `gov_notices` | the build has the notices pages, or notification links answer 404 |
| `mp_works`, `area_events` | the MP office account works |
| `notice_collector` | one source whose licence and robots.txt a person checked (`docs/runbooks/notice-collector.md`) |
| `notice_ai_drafts` | the privacy owner agreed that a PDF is sent unredacted; `ANTHROPIC_API_KEY` set; `EVAL_AI=1 npm run eval` recorded |
| `video_resumable` | the spikes in `docs/video.md` passed on hosted Storage and real phones |

**5. Smoke test in staging**

- As the anonymous role, selecting from `notices`, `gov_members` and `area_events` returns nothing; `public_notices` shows only published notices and tombstones.
- Publishing without two-step sign-in is refused. A link outside the allowed domains is refused. An HTML file renamed `.pdf` is refused.
- A publisher drafts, submits, publishes, corrects and withdraws a notice; a follower gets one message per chain of corrections.
- The audit log shows two different people for every published office holder.
- Collector: `node scripts/check-notice-source.mjs <address> <parser>` on one checked source, a staging run, approval by a moderator; the public page shows the official link and the checked date; a duplicate is merged.
- The area coverage report states how many seats have units.
- Video: the phone matrix with measured MB per minute; a 60 s clip survives a forced cut on slow 3G and resumes; the poster shows; the office approves it as public with the checklist; erasing an account leaves no object in either video bucket (check the storage listing).

**6. Production** is the user's decision (D-06): deploying `main` and the flags.

### After Phase 8: material for people (documents only)

- `docs/notices-bangla-review.md`: the Bangla text the track added under `src/`, listed by script with the English beside it where the code has it. **Not reviewed yet.** It is a copy, so corrections go into the source files.
- `docs/notices-track-messages.md`: draft messages for the other owners (**none sent**) and the facts for D-01 to D-06.
- Branches: pull request 31 put only the plan of this track on `main`; the packages and migrations 0300 to 0311 are not on `main` or `final-round`. `origin/final-round` had nothing that `notices-track` lacked.
- Checks: typecheck, lint (0 errors), coverage check, `npm test` (`chain-verify` fails as before on Windows; a few other tests failed in the full runs, a different set each time, and all of those files passed when run alone). `check:names` was skipped (no local list). No build: nothing under `src/` changed.
