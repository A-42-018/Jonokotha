# API v1

Base path `/api/v1`. Source of truth for behaviour: the database functions (`docs/state-machine.md`) and RLS (`docs/permission-matrix.md`). This page is the endpoint list required by the definition of done. Implementation: `src/lib/api.ts` (pipeline), `src/lib/office-actions.ts`, `src/lib/citizen-actions.ts`, `src/lib/issues-service.ts`, routes under `src/app/api/v1/`. Tests: `tests/api/v1.test.ts` (run with `npm run test:api` against a local Supabase).

## Conventions
- **Identity** comes from the session cookie. Nothing in a body or query can set the reporter, role, constituency scope, status or assignee-by-others. Unknown body keys are rejected (422), not ignored.
- **Success:** `{ "data": ..., "page"?: { "next_cursor": string|null, "limit": n }, "request_id": "..." }`.
- **Error (one format everywhere):** `{ "code": "...", "message": "...", "field_errors": { "field": "reason" }, "request_id": "..." }`. `message` is for developers; the UI shows its own Bangla/English text chosen by `code`. Every response, success or error, has an `x-request-id` header. A client may send its own `x-request-id` (8-64 letters, digits, `.`, `_`, `-`); otherwise one is generated. The id is stored in the event metadata of every status change and written to one structured JSON log line per request (route, method, path, status, duration, actor id; never bodies, tokens or query strings).
- **Pagination:** `?limit=` (1-50, default 20) and `?cursor=` (opaque, from `page.next_cursor`). Order is newest first with the reference as tie-breaker, so pages never skip or repeat rows. A bad cursor is 422 `cursor`.
- **Idempotency:** `Idempotency-Key: <8-64 of A-Z a-z 0-9 _ ->` is required on `POST /issues` and optional on every other POST. A retry with the same key and the same request replays the stored response (header `Idempotent-Replay: true`) without doing the work again; the same key with a different request is 409 `idempotency_conflict`; a request still running is 409 `idempotency_in_progress` (retry in 2 s). Failed requests (4xx/5xx) do not consume the key. Keys are per user and expire after 24 hours.
- **Rate limits:** per signed-in user (shared across server instances, stored in the database) and per IP (best effort, per instance). 429 `rate_limited` with `Retry-After`.
- **Sizes:** JSON bodies up to 16 KB (413 `payload_too_large`).

| code | HTTP | meaning |
|---|---|---|
| `invalid_json` | 400 | body is not JSON |
| `idempotency_key_required` | 400 | `POST /issues` without the header |
| `unauthenticated` | 401 | sign in |
| `forbidden` | 403 | your role/scope may not do this |
| `not_found` | 404 | no such issue, unknown action, **or an issue you may not see** |
| `invalid_transition` | 409 | not allowed from the issue's current status |
| `rule_not_met` | 409 | a rule failed (review period, reopen window, feedback before resolution) |
| `conflict` | 409 | already done (for example feedback already sent) |
| `idempotency_conflict` / `idempotency_in_progress` | 409 | see Idempotency |
| `payload_too_large` | 413 | |
| `validation_failed` | 422 | see `field_errors` |
| `rate_limited` | 429 | |
| `internal_error` | 500 | quote the `request_id` |

Order of checks: authentication, size and JSON, rate limit, idempotency, validation, visibility (not found), whether the transition exists (409), then permission (403).

## Public
| Method and path | Auth | Notes |
|---|---|---|
| `GET /issues` | none | Filters `category`, `status` (one of the 13), `constituency` (key). Items: `ref, title, category, description, area, status` (13-state), `legacy_status` (4-label), `created_at, summary, similar_refs, constituency, is_sample`. No reporter, no confidence number. |
| `GET /issues/{ref}` | none | Same item plus `timeline: [{status, at, message}]`, public messages only. |

## Citizen (the reporter, on their own issue; others get 404)
| Method and path | Body | Effect |
|---|---|---|
| `POST /issues` | `title, category, description, area?, constituencyId?` (default `demo-1`) | 201 `{ref, status: "submitted"}`. Needs `Idempotency-Key`. Personal data is redacted before storing. 5 per minute per user. |
| `POST /issues/{ref}/additional-information` | `message` | `needs_information` -> `under_review`. |
| `POST /issues/{ref}/reopen` | `reason` | `resolved`/`closed` (within `reopen_window_days`) or `rejected` (appeal, no limit) -> `reopened`. |
| `POST /issues/{ref}/feedback` | `rating` 1-5, `comment?` | 201. Only after `resolved`/`closed`, once per issue. |

## Office (staff; scope enforced by RLS, permission by the database)
| Method and path | Body | Effect / who |
|---|---|---|
| `GET /office/issues` | filters `status`, `category`, `assigned` (`me`\|`none`) | The queue for the caller's offices; case officers see only assigned issues; admin sees all. |
| `GET /office/issues/{ref}` | | Detail with internal events, assignments, referrals and feedback. |
| `POST /office/issues/{ref}/acknowledge` | `message?`, `internal_note?` | manager. -> `acknowledged`. |
| `POST .../assign` | `assignee`, `reason?` | manager. -> `assigned` where the table allows, otherwise only the assignee changes. |
| `POST .../request-information` | `message` | manager, assigned case officer. -> `needs_information`. |
| `POST .../forward` | `agency_id` or `agency_name`, `contact_channel` or `external_reference`, notes | manager. -> `referred_to_authority`; records the referral. |
| `POST .../update` | `{note, public?}` **or** `{status: under_review\|in_progress, ...}` | manager, assigned case officer or liaison. A note writes an event (public only if `public: true`); a status needs a responsible party for `in_progress`. |
| `POST .../resolve` | `resolution_note`, `evidence_url?` | manager. -> `resolved`. |
| `POST .../close` | `reason?` | manager. -> `closed`; before the review period a `reason` is required. |
| `POST .../reject` | `reason`, `appeal_route` | manager. -> `rejected`. |
| `POST .../mark-duplicate` | `master_ref` | manager. -> `duplicate`, linked to the master. |
| `POST .../out-of-jurisdiction` | `reason` | manager. |
| `POST .../reopen` | `reason` | manager. From resolved, closed, rejected, duplicate, out of jurisdiction. |

MPs can read the queue and detail but cannot change status. Agency liaisons and case officers act only on issues assigned to them.

## Legacy routes (kept until the frontend moves; same services underneath)
| Route | Notes |
|---|---|
| `POST /api/intake` | **Removed (WP 0.4).** Use `POST /api/v1/ai/intake` (sign-in required, per-user and per-IP limits, origin check, AI run logged with user and request id). |
| `POST /api/cases` | **Removed (WP 0.4).** Use `POST /api/v1/issues`. |
| `POST /api/cases/[ref]/approve` | **Removed (WP 0.4).** `acknowledge` is `POST /api/v1/office/issues/{ref}/acknowledge`; "refer" is `POST /api/v1/office/issues/{ref}/forward` with `{"use_suggested_agency": true, "internal_note": "..."}` (the server picks the suggested agency and its channel; the note is kept; 422 `agency_id` if the issue has no suggested agency). |

## AI suggestions (Phase 1.9)

`POST /api/v1/ai/suggestions/{id}/decision` — body `{ "decision": "accept" | "edit" | "dismiss", "final_value"?: object }` (`final_value` required for `edit`). Office staff in scope (or admin) only; 403 otherwise, 409 `rule_not_met` if already decided, 422 for a missing `final_value`. Returns `{ id, decision, decided_at, final_value }`. Every decision is audited and mirrored onto `ai_runs.decision`. Nothing a suggestion contains is applied to an issue automatically.

AI calls go through `src/lib/ai/run.ts` (forced tool call, Zod-validated, typed outcome, logged to `ai_runs` through `log_ai_run()` which only the service role can call; without `SUPABASE_SERVICE_ROLE_KEY` on the server the run is a JSON log line). Prompts are versioned in `src/lib/ai/prompts/`. Cost appears only if `AI_PRICE_IN_PER_MTOK` and `AI_PRICE_OUT_PER_MTOK` are set.

## Duplicate Agent (Phase 1.8)

`POST /api/v1/office/issues/{ref}/duplicates` → `{ available, candidates: [{ suggestion_id, ref, score, reasons }] }`. Office staff in scope (or admin). Candidates are the nearest issues of the same office and category (cosine score at or above `DUPLICATE_MIN_SCORE`, default 0.80, to be tuned on the eval set); each becomes a pending suggestion. `available: false` means embeddings are not configured, so the office uses manual search. Accept or Edit through `/ai/suggestions/{id}/decision` records a `duplicate_of` graph edge (the master must be another issue of the same office); the status change itself is the separate `mark-duplicate` action.

Embeddings: hosted BGE-M3 (1024 dimensions) through any OpenAI-compatible `/embeddings` service. Server env: `EMBEDDINGS_BASE_URL`, `EMBEDDINGS_API_KEY` (and optional `EMBEDDINGS_MODEL`, default `BAAI/bge-m3`). Text is redacted before it leaves the server; new reports are indexed best-effort at submission (capped at 3 s), and `/duplicates` indexes the issue it is asked about. Existing issues are not back-filled yet.

## Engagement (Phase 2.5, migration 0014)

| Method and path | Auth | Notes |
|---|---|---|
| `POST /issues/{ref}/affected` | signed in | "আমারও একই সমস্যা". One per user per issue, idempotent. Returns `{ref, affected: true, affected_count}`. 409 `rule_not_met` for the reporter (their report already counts); 404 for hidden or unknown issues. |
| `DELETE /issues/{ref}/affected` | signed in | Withdraws it (idempotent). |
| `GET /me/follows` | signed in | The caller's follows: `{id, type: issue\|area\|category, target, label, created_at}`. |
| `POST /me/follows` | signed in | `{type, target}`: issue ref, constituency key or category slug. 201, idempotent (same follow returned). Max 200 per user (409 `rule_not_met`). |
| `DELETE /me/follows/{id}` | signed in | Someone else's id is 404. |

Only the **count** of affected users is public: `affected_count` on `GET /issues` items and `GET /issues/{ref}`. Who is never exposed; `issue_affected` and `follows` are readable only by their owner, and writes go through `set_issue_affected()`, `add_follow()` and `remove_follow()` (SECURITY DEFINER). Feedback and reopen/appeal already exist (see Citizen above).


# Phase 2 (migrations 0015-0020)

Same conventions as above (envelope, errors, pagination, rate limits). New error code: `unavailable` (503) for a feature whose server setting is missing (photo storage, Web Push, AI).
Everything below needs an `Idempotency-Key` only where stated; POSTs accept one optionally.

## AI helpers (signed in)
| Method and path | Notes |
|---|---|
| `POST /ai/intake` `{text, language?: bn\|en\|auto}` | Draft only; nothing is stored or submitted. Returns `title, category, description, area_hint, urgency (routine\|soon\|urgent), urgency_guidance, language, pii_warnings, source (ai\|fallback), how_sure (likely\|check)` (`likely` only when the model and the keyword rules agree on the category). Banglish accepted; Bangla output unless English was chosen or the text is English. Danger words always force `urgent`, whose guidance is fixed text pointing to 999. |
| `POST /ai/read-paper` (multipart `file`) | Reads a photo of a written page (JPEG, PNG or WebP, up to 8 MB) into text for the person to check. Returns `{available, text, legible (all\|partly\|none), pii_warnings}`. Neither the photo nor the text is stored; phone and ID numbers are removed. No OCR fallback: without a model it returns `available: false`. |
| `POST /ai/transcribe` (multipart `audio`, `language`) | Bangla or English speech to text; audio type checked by content, 10 MB, never stored; spoken personal data is redacted. `{available:false, reason}` when no provider is configured. Env: `TRANSCRIBE_BASE_URL`, `TRANSCRIBE_API_KEY`, `TRANSCRIBE_MODEL`. |
| `POST /ai/translate` `{text, to}` | On demand, always `machine_translated: true`; `available:false` means show the original. |

## Location, issues and media
| Method and path | Notes |
|---|---|
| `GET /constituencies/search?q=` | Manual area fallback (Bangla or English name, district, upazila). |
| `GET /representatives/lookup?lat=&lng=` or `?area=` | Constituency by point (boundary polygon with holes, else bounding box; `method` says which) and its verified current representatives. `needs_manual_choice: true` when nothing matches. |
| `GET /constituencies/locate?lat=&lng=` | Find my seat from my location. `method: boundary` with `seat` when exactly one verified seat boundary holds the point; otherwise `method: district` with the `district` and its `seats` (the person chooses; nothing is guessed); `method: none` when the point is in no district. The point is used for this one request and is not stored. District outlines: geoBoundaries ADM2 (CC BY 3.0 IGO), built by `scripts/build-district-boundaries.mjs` into `src/lib/data/bd-districts.json`. |
| `POST /issues` | Now also takes `lat, lng` (inside Bangladesh), `locationSource (device\|map\|manual_area)`, `locationAccuracyM`; `constituencyId` is optional when coordinates are sent (derived from the boundary; 422 `constituencyId` if no area contains the point). The exact point is private; `GET /issues*` items carry `location: {lat, lng, approximate: true}` snapped to a grid cell (`app_settings.public_location_precision_m`, default 300 m). |
| `GET /issues` | New filters: `area` (text), `from`, `to` (dates), `near=lat,lng` with `radius_km` (0.1-50, on the approximate points). |
| `POST /issues/{ref}/media` (multipart `file`, `caption?`) | Reporter only. Type decided by content (JPEG, PNG, WebP), up to 8 MB; re-encoded as JPEG (longest edge 1600) so all EXIF/GPS is dropped; optional malware-scan hook (`MALWARE_SCAN_URL`, fails closed); max 5 per issue; stored in the private `issue-media` bucket, `private` and `pending` until the office reviews it. Needs `SUPABASE_SERVICE_ROLE_KEY`. |
| `GET /issues/{ref}/media` | Photos and videos with signed URLs (photos 5 min, videos 1 hour). Each item has `type: image\|video`; a video adds `poster_url`, `duration_seconds`, `bytes`, `mime_type`, `has_audio`. Reporter and office: all finished, clean items; everyone else: only items approved for public display. Items that failed the safety check are never listed. |
| `POST /office/issues/{ref}/media/{id}` `{visibility, status, checklist?}` | Office (`update` permission) approves or rejects a photo or video and sets `private\|office\|public`. Only a finished, clean upload can be approved. A public video needs `checklist` `{no_bystanders, no_children, no_plates, sound_ok}` all true (migration 0300). Audited. |

## Ideas and questions
| Method and path | Notes |
|---|---|
| `GET /ideas`, `GET /ideas/{ref}` | Public (published and decided ideas): `constituency, category, status, sort=supported` filters, cursor pagination; `support_count`, never who. The author also sees their own pending idea. |
| `POST /ideas` `{constituency, category?, title, body}` | Verified account; 5 per day; personal data redacted; starts `pending_review` until a moderator publishes. |
| `POST/DELETE /ideas/{ref}/support` | One per verified account, not your own; returns the count. |
| `GET /ideas/{ref}/similar`, `POST /ideas/new/similar` (body `{constituency, text}`) | Similar ideas in the same area (trigram similarity); the second form checks a draft before posting. The draft text is sent in the body, never in the URL (URLs reach logs); `GET /ideas/new/similar` answers 404. |
| `POST /office/ideas/{ref}/decision` `{decision: under_consideration\|planned\|declined, note?}` | Office manager (`decide`); a decline needs a note. Audited. |
| `GET /ideas/{ref}/links` | Public. The consultations, polls and budget options an office linked to this idea (only public ones in the idea's own area). `available: false` while migration 0313 is not applied. |
| `GET /office/ideas/{ref}/links` | Office (`view`). What can be linked, and what is linked. |
| `POST /office/ideas/{ref}/links` `{action: add\|remove, kind: consultation\|poll\|budget_option, target_ref, option_position?, note?}` | Office manager (`decide`). The target must be public and in the idea's area. Audited. |
| `GET /office/area-events/{id}/outcome` | Office (`view`). The saved outcome of a meeting (draft or published), or null. Behind server flag `area_events`. |
| `POST /office/area-events/{id}/outcome` `{decided, follow_up?, publish?}` or `{withdraw: true}` | Office (`publish`). Only for a published event that has started. Where the MP's approval is on, a person without approval rights saves a draft only. Audited. The public text is `public_event_outcomes`, shown on the event's own page. |
| `GET /questions`, `GET /questions/{ref}` | Public questions (moderated) with their thread; the asker and the in-scope office also see private ones. |
| `POST /questions` `{constituency, visibility: private\|public, title, body}` | Verified account; 3 per hour, 10 per day. Public ones wait for moderation. |
| `POST /questions/{ref}/messages`, `POST /questions/{ref}/close` | Asker or office (`update`); 30 citizen messages per question, 5 per 10 minutes. |
| `GET /me/questions`, `GET /office/questions`, `POST /office/questions/{ref}/assign` | Own questions; office queue (RLS decides what a case officer sees); manager assigns to an active member. |

## Representatives, projects, responsiveness
| Method and path | Notes |
|---|---|
| `GET /representatives`, `GET /representatives/{id}` | Verified only. Profile fields each carry `source_url` and `checked_at`; detail adds recent announcements and projects. |
| `GET /constituencies/{key}/responsiveness?from=&to=` | `received, answered, pending, median_hours_to_first_response`, the stated date range and `method_url` for ONE area. "Answered" = a status change or note by someone other than the reporter. There is no comparison or ordering across areas. |
| `GET /announcements`, `POST /office/announcements`, `POST /office/announcements/{ref}/withdraw\|publish` | MP or office manager (`publish`). Audited. |
| `GET /projects`, `GET /projects/{ref}`, `POST /office/projects`, `POST /office/projects/{ref}`, `POST /office/projects/{ref}/milestones[/{id}]` | Projects with milestones; a source link needs the date it was checked; a delayed milestone needs a note. Audited. |

## Feed and notifications (signed in)
| Method and path | Notes |
|---|---|
| `GET /me/feed?personalized=true\|false` | Public issues; what you explicitly follow first, then newest. Never ordered by popularity; no inference about the person; each item has `why` (issue, area, category or null). `personalized=false` or the preference off gives plain newest-first. |
| `GET /me/notifications?unread=true`, `POST /me/notifications/{id}/read`, `POST /me/notifications/read-all` | Header `x-unread-count`. Text is generic (reference number and a short label, Bangla with `en`), never the issue content. |
| `GET/PUT /me/notification-preferences` | `channels {push,email}`, `muted_types`, `quiet_hours {start,end}` (HH:MM, your `timezone`), `personalization_enabled`. Quiet hours delay push and email, never the in-app item. |
| `GET /notifications/vapid-key`, `POST/DELETE /me/push-subscriptions` | Web Push opt-in. Push is sent **without a payload**; the service worker fetches `/me/notifications` after waking (frontend). |
| `POST /api/internal/notifications/deliver` | Scheduled worker, `Authorization: Bearer $CRON_SECRET`. Sends due push and email (Resend or Postmark: `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`), retries with backoff 1, 2, 4, 8 minutes, dead-letters after 5 tries. Events: status change (reporter and followers), new issue in followed area or category (once per day), question reply, idea decision or publication, announcement. |

## Office AI and analytics
| Method and path | Notes |
|---|---|
| `POST /office/issues/{ref}/copilot` | Summary, missing-information checklist and a Bangla reply draft as three pending `ai_suggestions` with citations (the facts used) and confidence; rule-based `source: fallback` without a model or when the answer cites nothing valid. Needs `update` on the issue. Nothing is sent; staff edit and approve through `/ai/suggestions/{id}/decision`, and a public reply is posted by staff via `update`. |
| `POST /office/issues/{ref}/routing` | Routing Agent: retrieves agency and rule chunks (semantic if embeddings are set, else lexical), proposes an agency with citations (source, URL, date checked). `suggestion: null` + `reason` means no confident suggestion. Demo and real sources never mix. |
| `GET /office/analytics?constituency=&days=` | `view_analytics` (office manager, MP). Groups under 5 are hidden; hotspots are approximate grid cells; duplicate clusters come from a recursive walk over `duplicate_of` edges. |
| `POST /office/analytics/reports`, `GET /office/analytics/reports`, `POST .../{id}/approve\|withdraw`, `GET /analytics/reports` | A frozen snapshot is a draft until an office manager approves it; only approved reports are public. A generated narrative is dropped if it contains a number not in the statistics. |
| `POST /api/mcp` | MCP server (JSON-RPC over HTTP), `Authorization: Bearer <staff access token>`; row-level security applies as that person. Tools: `search_cases`, `agency_directory`, `case_timeline`, `area_statistics` (read-only) and `propose_note` (creates a pending suggestion only). Every call is audited (tool and argument keys). |

## Admin and moderation
| Method and path | Notes |
|---|---|
| `POST /reports` `{type: issue\|idea\|question\|media, ref, reason, details?}` | Verified account; one report per person and item; 10 per day. |
| `GET /admin/moderation`, `POST /admin/moderation/items`, `POST /admin/moderation/review` | Moderators and admins. The queue shows excerpts of public content only (no reporter or author, no private issue data). `hide\|restore\|dismiss` and `publish\|reject` need a reason; audited. |
| `POST /office/invitations`, `GET /office/invitations`, `POST /office/invitations/{id}/revoke`, `POST /invitations/accept` | Staff join by invitation (single-use token, only its hash is stored, 7 days). Office managers invite case officers and agency liaisons into their own office; admins invite anyone; an MP invitation needs a verified representative of that area. Accepting needs the matching confirmed email. |
| `POST /admin/representatives/{id}/verify`, `PUT /admin/representatives/{id}/fields`, `POST /admin/accounts/{id}` | Admins. Verification needs an official source link; each field a source and check date; role or suspension changes need a reason and not on yourself. Audited. |
| `GET /admin/ai/runs`, `GET/POST /admin/ai/evals`, `GET /admin/audit` | Admins. Reading the run log or the audit trail is itself audited (`admin.access`). |
| `POST /admin/constituencies/import` `{source, geojson}`, `POST /admin/knowledge/ingest` `{rules?}` | Boundary import from a sourced file (closed rings inside Bangladesh, source name, URL, licence and fetch date required); knowledge index rebuild (idempotent). |

## Phase 3 (migrations 0021–0023)

All routes follow the common rules (session identity, Zod validation, rate limit, structured errors, `request_id`). A browser request that changes data and carries an `Origin` header for another site gets 403 `cross_site`. On `/admin/*` and `/office/*`, MPs, moderators and admins on a password-only session get 403 `mfa_required` once `enforce_mfa` is true.

| Method and path | Public or private | Audit | Notes |
|---|---|---|---|
| `GET /me/profile` | private | no | Own profile and `deletion_requested_at`. |
| `PATCH /me/profile` `{display_name?, preferred_language?: bn\|en}` | private | `privacy.profile_corrected` (before and after) | Strict body; unknown fields are 422. 10 per minute. |
| `GET /me/export` | private | `privacy.export` | Everything the person gave or caused, as a JSON download (`Content-Disposition: attachment`, `no-store`). Excludes role, staff notes and other people's data. 3 per minute. |
| `POST /me/deletion-request` | private | `privacy.deletion_requested` | 202. Repeating is harmless. Erasure runs in the daily job after 14 days. |
| `DELETE /me/deletion-request` | private | `privacy.deletion_cancelled` | `{cancelled: boolean}`. |
| `GET /me/consents`, `POST /me/consents` `{consent_type, policy_version, granted}` | private | `privacy.consent_granted` / `_withdrawn` | One open row per type; withdrawing stamps `withdrawn_at`. |
| `GET /office/kpis?constituency=&days=30` | private | no | Office manager or MP (`view_analytics`). Every metric has `definition`; groups under 5 are `null` with `suppressed: true`. Metrics: received, unassigned workload, median hours to first response, forwarding rate, reopen rate, median hours in each status, handling time with versus without an accepted copilot draft (an association, not proof of effect), AI acceptance per agent. |
| `GET /admin/kpis?days=30` | private | no | Administrators. New accounts, active reporters, issues submitted, abuse report rate, content hidden, notification delivery and dead letters, AI error rate, AI cost. |
| `GET /api/health` | public | no | `{ok}` only; 503 when the database is unreachable. For uptime checks. |
| `POST\|GET /api/internal/maintenance` | internal | `privacy.retention_run` | `Authorization: Bearer $CRON_SECRET`. Daily: deletes expired idempotency keys, rate-limit rows, notifications, AI runs and old deliveries; erases accounts past the 14-day grace; removes their photos from Storage; checks queue and AI health and posts alerts to `ALERT_WEBHOOK_URL`. |

Imminent-harm fields (no new route): `POST /ai/intake` may return `source: "emergency"` and an `emergency` object; `POST /issues` and `POST /questions` may return the same `emergency` object next to their normal result. Shape: `{kind: self_harm|violence|child_in_danger, guidance: {bn, en}, numbers: ["999", ...]}` (type `Emergency` in `src/lib/types.ts`). The UI must show `guidance` prominently and must not replace it with model text. The item is flagged in the moderators' queue as `unsafe` (automatic).

Error codes added: `forbidden` with `field_errors._` = `cross_site` or `mfa_required`.

### Frontend handoff for Phase 3 (backend cannot do these)

1. **TOTP enrolment and challenge** (`supabase.auth.mfa.enroll / challenge / verify`) for MP, moderator and admin sign-in. When it ships, backend sets `enforce_mfa` to true. Until then a 403 with `field_errors._ = "mfa_required"` on `/admin/*` or `/office/*` should route the person to the challenge screen.
2. **Privacy notice and terms pages** from `docs/aibc/privacy-notice.md` and `docs/aibc/terms.md` (Bangla first, drafts until counsel signs off). Record acceptance with `POST /me/consents`.
3. **"আমার তথ্য" and "অ্যাকাউন্ট মুছুন"** in settings: `GET /me/export`, `POST` and `DELETE /me/deletion-request`, date from `GET /me/profile`.
4. **Emergency guidance**: when `source === "emergency"` or an `emergency` object is returned, show `guidance[lang]` and the numbers prominently, above any other result.
5. **Report-only CSP**: open the app with the browser console and report any `Content-Security-Policy-Report-Only` violation; backend switches `CSP_MODE=enforce` when a week passes clean.

---

# Phase 5 additions (migrations 0030–0036)

Every response now also carries `"data_status": "live" | "sample" | "demo" | "planned"` next to `data` (B5.13): `sample` or `demo` when the returned records say so (`is_sample`, `is_demo`), the flag's label when the route sits behind a feature flag that is not `live`, otherwise `live`. New error code `feature_disabled` (404, `field_errors._` = the flag key): the route is behind a feature flag that is switched off. Each row says: public or private, audit, rate limit per minute (user / IP). "MFA" means the §14 rule applies once `enforce_mfa` is on.

## MP, office and delegation (B5.1)
| Method and path | Who | Body / effect | Audit |
|---|---|---|---|
| `POST /office/constituencies/{key}/mp-approval` | MP of the area, admin (10/30) | `{required}`: turn "MP approves publications" on or off. It has an effect only while an active MP exists in the area | `constituency.mp_approval` |
| `GET /office/approvals?status=` | requester, MP, admin (30/60) | Approval requests (announcement, public reply, project change) | |
| `POST /office/approvals/{id}/decision` | MP, admin (30/60) | `{decision: approve\|reject, note?}`; a rejection needs a reason (422). Approving publishes the announcement, posts the reply or applies the project change; the requester is notified. 409 when already decided; managers get 403, case officers and other offices 404 | `approval.approve` / `approval.reject` |
| `POST /office/issues/{ref}/public-reply` | manager, assigned officer, MP (20/60) | `{note}` (personal data removed). **201** when posted; **202** `{approval_required: true}` when the area requires the MP's approval. The generic `update` with `public: true` is refused (409 `approval_required`) in such areas | `reply.request_approval` |
| `POST /office/announcements`, `.../{ref}/publish` | as before | In an approval area an office manager's publish answers `status: "pending_approval", approval_required: true`; the public sees it only after approval | `announcement.request_approval` |
| `POST /office/projects/{ref}` | as before | adds `delay_explanation` (10–500 characters): **required whenever `expected_end_date` moves later**; in an approval area the change waits for the MP (`approval_required: true`) | `project.request_approval` |
| `POST /office/tasks`, `GET /office/tasks?status=&mine=1` | MP, office manager delegate; assignees read their own (20/60) | `{constituency, assignee, title, detail?, due_date?, issue_ref?}`; the assignee must be active case officer or manager of that area; assignee notified | `task.delegate` |
| `POST /office/tasks/{id}/status` | assignee, or whoever delegates (cancel only) | `{status: open\|done\|cancelled}` | `task.done` … |
| `GET /office/mp/overview?constituency=&days=` | `view_analytics` (MP, manager) | area analytics (groups under 5 hidden) + `pending_approvals` + `open_tasks` | admin reads logged |

An MP can neither alter audit history nor delete reports: no write grant on `audit_logs`, `issue_events` or `issues` exists for any session role (`tests/rls/phase5.test.ts`).

## Agency liaison and referral stages (B5.2, B5.4)
| Method and path | Who | Effect | Audit |
|---|---|---|---|
| `POST /office/invitations` | as before | `agency_id` (uuid) is **required** for `role: agency_liaison`; accepting binds the member to that agency | `invitation.*` |
| `GET /liaison/cases` | agency liaison (30/60) | Cases referred to the caller's agency **in the caller's area only**: `referral_id, ref, title, category, description, area, constituency_key, forwarded_at, acknowledged_at, task_status, registration_status, external_reference, contact_channel, closure_evidence`. No reporter, no internal notes; direct reads of `issues` and `issue_events` stay closed | |
| `POST /liaison/referrals/{id}/acknowledge` | that referral's liaison | `task_status: acknowledged`, referral stage `forwarded` → `received` | `referral.acknowledge` |
| `POST /liaison/referrals/{id}/updates` | same | `{note, public?}`; public only if the office published the referral | `referral.update` |
| `POST /liaison/referrals/{id}/reference` | same | `{external_reference?, channel?}` (one required) | `referral.reference` |
| `POST /liaison/referrals/{id}/close` | same | `{evidence (≥5 chars), note?}` closes the agency task; later updates are 409 | `referral.close` |
| `POST /office/referrals/{id}/register` | manager with `forward` | `{reference?, proof}`: sets `officially_registered`. **409 `no_integration` unless an administrator has confirmed an integration for that agency**; the database refuses the state without proof and an integration | `referral.register` |
| `POST /admin/agency-integrations` | admin (10/30) | `{agency_id, kind: api\|email_gateway\|portal, status: planned\|confirmed\|retired, note?}` | `agency_integration.*` |
| `GET /issues/{ref}/referrals` | public (120 IP) | Published referrals of a public issue: `agency_name, registration_status, forwarded_at, acknowledged_at, task_status, integration_confirmed`. **Stages:** `forwarded` = our office sent it; `received` = the agency's liaison confirmed receipt; `officially_registered` = proven, with a confirmed integration. Never inferred. Proof and references are not public | |

## Administration (B5.3) — all admin only, audited, MFA-gated
| Method and path | Body / effect |
|---|---|
| `GET /features` (public) / `GET, POST /admin/feature-flags` | flags `{key, enabled, data_status}`; POST `{key, enabled, data_status?, description?, create?}`. Routes with a flag answer `feature_disabled` when off (`idea_comments`, `polls`, `video_reports`) |
| `GET /categories` (public: active) / `POST /admin/categories` | `{slug, name_bn, name_en, parent?, default_priority?, is_active?}`; never deleted, only deactivated; `service_code` (`JK-ROADS`) is immutable (B5.15) |
| `GET, POST /admin/sla-policies` | `{constituency?, category?, ack_target_hours, update_target_hours, note?}` per office and category; an office manager may set their own area's, global needs admin |
| `POST /admin/constituencies/{key}` | `{name_bn?, name_en?, district?, upazila_or_city?, is_active?}`; boundaries come from `POST /admin/constituencies/import` |
| `POST /admin/agencies` | `{key, name_bn, name_en, categories, source, url?, checked_at, jurisdiction_level?, contact_channel?}`: a source and check date are required |
| `GET /admin/accounts?role=&status=` | id, display name, role, status, office roles (no email); the read is audited. Role changes: `POST /admin/accounts/{id}` (existing) |
| `POST /admin/platform-invitations`, `DELETE .../{id}`, `POST /invitations/platform/accept` | moderators and admins join by invitation (token shown once, matching confirmed email, single use, 3 days) |
| `GET, POST /admin/integrations` | providers with `enabled` and `key_present` (secrets are never returned or stored) |
| `GET /admin/security-events?kind=&hours=` | auth failures, rate-limit hits, permission denials, blocked cross-site requests; IPs are salted hashes; kept 90 days |
| `GET, POST /mfa/recovery-codes` | signed-in user: GET = how many unused codes (never the codes); POST = new set of 10 (needs a two-step session; plain codes shown once, only hashes stored; 5/min) |
| `POST /mfa/recovery` | `{code}`: a valid one-time code removes the old authenticator so a new one can be linked; opens no session by itself (5/min) |
| `GET, POST /admin/mfa` | GET = enforcement state and counts; POST `{enabled, reason}` = the switch. Turning it on is refused without a two-step session, recovery codes and one admin with an authenticator (`rule_not_met`: `no_recovery_codes`, `no_usable_admin`); audited |
| `GET /admin/system-health` | database, storage, queues, jobs, AI provider, notification delivery |
| `GET, POST /admin/knowledge-sources` | `{action: add\|refresh\|retire, ...}`; adding needs name, link, licence |
| `POST /admin/demo-data` | `{action: load\|reset}`; **403 in production** (`APP_ENV` / `VERCEL_ENV`) and `rule_not_met` when `app_settings.environment = 'production'` |
| `GET /admin/jobs?status=`, `POST /admin/jobs/{id}/requeue` | background jobs and dead letters |
| `GET /events?days=` | daily product-event counters |

## Ideas, polls, projects, snapshot (B5.5)
| Method and path | Who | Effect |
|---|---|---|
| `GET, POST /ideas/{ref}/comments` | public read; verified account writes (10/30, 10 a day) | `{body 2–500}`, personal data removed; list has no author; report with `POST /reports {type: "idea_comment", ref: <id>}`; moderators hide or restore with a reason (`moderate_item`) |
| `GET /polls`, `GET /polls/{ref}`, `POST /polls/{ref}/vote` | public read; verified account votes | one vote per account; `results` hidden until closed (or `results_visibility: always`) **and** at least 5 votes; `my_option_id` for the voter |
| `GET, POST /office/polls`, `POST /office/polls/{ref}/{publish\|close\|cancel}`, `GET .../results` | MP, office manager of the area | `{constituency, question, options[2..10], closes_at?, results_visibility?}`; draft → open → closed; the office sees results any time. Due polls close themselves and followers who have not voted get one reminder (job `poll_maintenance`) |
| `GET /constituencies/{key}/snapshot?from=&to=` | public | `{reported, in_progress, resolved, last_updated, definition}` for public issues created in the range (default 30 days); not a ranking |
| `POST /office/projects/{ref}/details` | MP, manager | `{budget_source?, budget_verified_at?, procurement_ref?, contractor_name?}`; a budget source needs its verification date; publish procurement details only where lawful |
| `GET /projects/{ref}` | public | now also `budget_source, budget_verified_at, procurement_ref, contractor_name, delay_explanation` |
| `GET, POST /projects/{ref}/feedback` | public summary; verified account writes | `{rating 1–5, comment?}` once, only when `completed`; average shown from 5 answers |
| `POST /me/follows` | citizen | `type` may now be `project` (ref) or `representative` (id of a verified representative); listed by `GET /me/follows` |

## Report fields and video (B5.6)
`POST /issues` accepts `duration` (≤100 characters, "how long") and `affectedWho` (≤200, "who or what is affected"); both are office-only (`GET /office/issues/{ref}` returns `duration_text`, `affected_who`) and are not in any public view. Video, one per issue, private and pending review until the office decides:
1. `POST /issues/{ref}/video` `{mime_type: video/mp4|webm|quicktime|3gpp, bytes ≤ 50 MB, duration_seconds ≤ 180, caption?}` → `{id, upload: {path, token, signed_url, method, max_bytes, resumable?}}` (the reporter only; 409 when a video exists; 429 with `field_errors.video = daily_limit` and `Retry-After` once the person has started `video_daily_limit` videos in 24 hours).
2. The client uploads straight to storage on the signed URL (serverless request bodies are too small for video); originals are stored as sent, never transcoded.
3. `POST /issues/{ref}/video/{id}/complete` → the server checks size and the real container type (not the declared one) and runs the malware hook if configured (fails closed); a bad file is deleted and the row `rejected` (422 `video`).
4. Optional `POST /issues/{ref}/video/{id}/poster` (multipart `file` ≤ 1 MB): the poster frame captured on the device, re-encoded with metadata removed, stored in the photo bucket at `<issue>/posters/<media>.jpg`.
5. `DELETE /issues/{ref}/video/{id}` (the reporter only): takes back an unfinished, failed or unwanted video (objects and row removed) unless the office already made it public, so a failed upload never blocks a new one. 404 for anyone else; 409 `video_public` when public.

NT-V2 (migration 0309): the limit is 50 MB (was 20 MB) and `video/3gpp` is accepted (a 3GP file still needs a video track, step 3). `upload.resumable` `{endpoint, bucket, object_name, chunk_bytes}` is present only while the server flag `video_resumable` is on (it starts off): the browser may then send the file to `endpoint` as a resumable (TUS 1.0) upload in `chunk_bytes` pieces, authorised by the person's own session and the insert-only storage policy of 0309, and must still call step 3 afterwards. The `signed_url` stays valid as the fallback. The daily-limit check is skipped until 0309 is applied. Written without a database: not run against one.

NT-V1 changes to step 3: the server reads only the start (and, when the index sits at the end, the end) of the stored file with ranged requests; checks the brand (HEIC, AVIF, M4A, M4B, M4P and 3GP are refused), a video track and the duration (above the cap plus 2 s, or more than 20% off the browser's figure, is refused); records `has_audio` and `container_brand`; field errors `size`, `type`, `no_video`, `long`, `duration`.
`GET /issues/{ref}/media` lists photos and videos (`type`, signed `url`, `poster_url`); only office-approved public items are shown to the public.

## Hierarchy and location (B5.7)
| Method and path | Who | Effect |
|---|---|---|
| `GET /admin-units?level=&parent=<code>` | public | division → district → upazila/city → union/ward (imported, sourced, dated) |
| `POST /admin/admin-units/import` | admin | `{source: {name, url, license, fetched_at}, units[≤500]}` parent first; a union under a division is 422; repeatable |
| `POST /admin/constituencies/{key}/units` | admin | link units to an area |
| `GET /areas?parent=<code>` | public | NT-A1: children of one area for the area picker, `{level, label_bn, label_en, areas: [{id, name_bn, name_en}]}`; no parent = districts; unknown parent = empty list. `Cache-Control: public, s-maxage=86400` |
| `GET /areas/{id}/constituencies` | public | NT-A1: every constituency one area can belong to, in the `/representatives/lookup` shape plus `certain` and `relation` (`covering`, `partial`, `district_fallback`) per match; `needs_manual_choice` unless exactly one covering match; unknown area = empty list; cached for a day |
| `POST /admin/constituency-units/import` | admin | NT-A1: `{source: {name, url, license, fetched_at, reviewed_by}, items[≤500]: [{constituency_key, unit_codes[]}]}` from the delimitation gazette; second reviewer required; audited; repeatable |
| `GET /constituencies/lookup?lat=&lng=` | public | `{candidates: [{key, name_*, method, certain}], uncertain, manual_choice_allowed}`: **all** areas that could contain the point |
| `POST /issues` | citizen | with coordinates but no `constituencyId`, several candidates → 422 `constituencyId: ambiguous` (the person chooses) |
| `POST /issues/{ref}/location` | reporter, office with `update` | `{lat, lng}`; same area → 200 applied; would move the report or cannot be placed → **202** `{review_id, candidates}` |
| `GET /office/location-changes`, `POST .../{id}/decision` | manager of the current area, admin | `{decision, target?, note?}`; approving moves the issue (assignee cleared) and is audited |

## Runtime and notifications (B5.8, B5.9)
- `POST /api/internal/jobs/run` (Bearer `CRON_SECRET`): enqueues the periodic jobs (`poll_maintenance`, `purge`, `notify_deliver`), claims due jobs and runs them. Retry backoff 30 s × 2^attempts (max 1 h), dead letter after 5 attempts, abandoned jobs reclaimed after 10 minutes.
- Realtime publishes only `notifications` (RLS: your own rows) and `office_inbox_counts` (managers, MP, admin). `POST /events {name, lang?}` counts a product event; nothing identifying is accepted or stored.
- New notification types: `report_submitted`, `case_assigned`, `feedback_request`, `appeal_answered`, `affected_count` (count only), `project_update`, `idea_update`, `poll_closing`, `approval_decision`, `task_assigned`. Announcements are **opt-in** (`announcement_opt_in`). Essential types (own report, replies, appeals, approvals, tasks, assignments) cannot be muted; the others carry a signed one-click link `GET|POST /notifications/unsubscribe?u=&type=&t=` (needs `UNSUBSCRIBE_SECRET` or `CRON_SECRET`). Emails are Bangla first, then English, generic text only. SMS exists only as an adapter for critical verification with consent and a budget (`src/lib/notify/sms.ts`); no provider is configured.

## Agents, personalization, search, country (B5.10–B5.12)
- `POST /ai/translate` returns `{available, translation?, original, source, target, machine_translated: true, label, reason?}`; no model call when the text is already in the target language. `POST /ai/idea-assist {title, body}` returns `{clearer_title, questions[≤4], encouragement, source: "ai" | "rules", reason?}` (suggestions only; rules fallback when the model fails). Every agent prompt starts with a cacheable block (shared rules + Bangla glossary), then the agent's prompt, then the person's style (`simple_language_mode`).
- `GET, PATCH, DELETE /me/personalization`: view everything personalization uses; change `simple_language_mode`, `voice_first`, `numeral_style` (`bn`\|`en`), `personalization_enabled`, `announcement_opt_in`; DELETE resets (removes all follows, defaults every switch; audited). `GET /me/feed` answers with `x-simple-language` / `x-voice-first` headers and uses the plain summary in simple mode.
- `GET /search?q=&constituency=`: public issues and ideas; Bangla and Banglish match each other (`rasta bhanga` finds `রাস্তা ভাঙা`), Bangla digits work. OTP codes are normalised with `normalizeOtp` (`src/lib/digits.ts`, used by the login form); phone normalisation is in the country adapter (`src/lib/country/bd.ts`) and no phone sign-in exists yet.
- `GET /country`: the active adapter (locale, currency, date format, administrative levels, channels, emergency numbers). `POST /country {code, config, activate?}` (admin): a country can be activated only when its code-side adapter exists (409 otherwise).

## Open311-ready identifiers (B5.15)
Public issue items now include `service_request_id` (= `ref`, stable, never reused) and `service_code` (`JK-ROADS`, from `issue_categories.service_code`, immutable). The views `public_open311_requests` and `public_open311_services` map them to GeoReport v2 field names (`service_request_id, service_code, service_name, description, status open|closed, lat, long` (approximate point), `requested_datetime, updated_datetime`), so the Release 2 API is a read-only route with no migration.

## Phase 6 (migrations 0060–0062): pilot readiness and operations

All routes follow the common rules (session identity, strict Zod bodies, rate limit, structured errors, `request_id`, CSRF origin check, MFA gate on `/admin/*` and `/office/*`). Admin routes need an administrator; everything is also enforced by the database (RLS and function checks), so a missing UI check never opens a hole. Error details come as `field_errors._`: `licence_not_checked`, `second_person`, `consent_required`, `already_offered`, `already_held`, `severity_blocks_acceptance`. Design notes and procedures: `docs/aibc/pilot/`.

### Public (no sign-in)
| Method and path | Notes |
|---|---|
| `GET /helplines` | Verified, in-date helplines only: `key, number, name_bn, name_en, purpose_*, source_url, verified_at, review_due_at, is_demo`. Cached 5 min. Never shows who verified |
| `GET /data-sources` | Enabled, licence-checked sources: `key, name, kind, url, license, attribution, is_demo, last_run_at`. Show the attribution (ODbL) where OSM data is used |
| `GET /retention-policies` | `data_class, description, retain_days, action, status (enforced\|proposed), counsel_reviewed` |
| `GET /service-notices` | Active notices now: `severity (info\|maintenance\|degraded\|outage), title_bn/en, body_bn/en, starts_at, ends_at`. Cached 30 s. For the status banner |
| `GET /kpi-baselines?constituency=` | Published baselines only: `metric_key, value, n, suppressed, period_*, definition, method, published_at, is_sample`. Value and n are null when suppressed (fewer than 5) |

### Citizen
| Method and path | Body | Audit | Notes |
|---|---|---|---|
| `POST /me/eval-examples` | `{issue_ref, language?: bn\|en\|mixed}` | `eval.example_submitted` | Offers one of the caller's own non-demo reports as an AI evaluation example. Needs the open consent `ai_eval_example` (`POST /me/consents`), else 409 `consent_required`; once per report (409 `already_offered`). Text is redacted again before storing. 5 per minute |
| `GET /me/eval-examples` | | | Own offers: `id, status, language, created_at, reviewed_at` (never the text) |
| `DELETE /me/eval-examples/{id}` | | `eval.example_withdrawn` | Blanks the text. Withdrawing the consent or deleting the account does the same |

### Office
| Method and path | Body | Notes |
|---|---|---|
| `POST /office/kpi-baselines/snapshot` | `{constituency, days: 7..365}` | Office manager or MP of that office (or admin): stores **draft** baselines computed by `office_kpis()`: received, median hours to first response, forwarding and reopen rates, handling hours with and without copilot, north-star outcomes per month. 404 for other offices |

### Administrator: data ingestion and helplines (B6.2)
| Method and path | Body | Notes |
|---|---|---|
| `GET\|POST /admin/ingestion/sources` | `{key, name, kind, url (https), license, attribution?, refresh_hours?, min_interval_ms? (>=1000), max_bytes?, is_demo?}`; for the kinds `gov_notices`, `gov_tenders`, `gov_jobs`, `gov_gazette`, `gov_projects` also `{parser: npf_notice_table\|rss\|atom\|link_list_pdf\|json_list\|ckan, issuer (slug of a verified body; optional only for gov_projects), default_kind?, priority? 1..9, max_new_per_run? 1..100, fetch_detail?}` | Register (disabled). Unknown keys such as `personal_data` are 422; robots and personal data rules cannot be switched. A `gov_*` address must be on an official domain (422). Those fields are refused for other kinds. `GET` also returns them, with `issuer` as a slug |
| `POST /admin/ingestion/sources/{key}/preview` | `{}` | Administrator (3 per minute): fetch the registered page once and parse it. Writes nothing, works while the source and the `notice_collector` flag are off. Returns `{outcome: ok\|blocked_robots\|http_error\|too_large\|error\|parse_failed, http_status, bytes, robots_allowed, total, items[] (20 at most)}`; 409 `no_parser` or `source_domain` |
| `POST /admin/ingestion/sources/{key}/licence` | `{license_ok, checked_on?, enable?}` | Record the licence reading; only then can the source be enabled. Audited |
| `POST /admin/ingestion/sources/{key}/toggle` | `{enabled}` | 409 `licence_not_checked` when enabling an unchecked source |
| `POST /admin/ingestion/sources/{key}/run` | `{}` | Run now (3 per minute): polite fetch, lineage, staging. Returns `{status: ok\|unchanged\|blocked_robots\|http_error\|too_large\|error, staged, rejected}` |
| `GET /admin/ingestion/runs?source=&limit=`, `GET /admin/ingestion/sources/{key}/records?status=` | | Run history; staged records (payload, status, `pii_flags`) |
| `GET\|POST /admin/helplines` | `{key, number: 3-6 digits, name_bn, name_en, purpose_*?, source_url? (https), is_demo?}` | Propose (status `pending`, hidden). Changing number, names or source resets to pending |
| `POST /admin/helplines/{key}/verify` | `{decision: verified\|rejected, method (10+ chars), evidence_checksum?, valid_days: 7..365 = 90}` | A **different** administrator than the proposer (409 `second_person`). Shown publicly until `review_due_at`; then hidden and marked stale by the daily job |
| `POST\|GET /api/internal/ingest` | | `Authorization: Bearer $CRON_SECRET`. Refresh due sources and expire stale helplines. Works for about 40 seconds; sources not reached are reported as `skipped_budget` and stay due. `.github/workflows/collector.yml` calls it hourly when `SCHEDULES_ON` is `true`. The daily `/api/internal/maintenance` does the same and reports `ingestion` and `pilot` in its output |

### Administrator: governance, operations, pen-test (B6.3, B6.4, B6.7)
| Method and path | Body | Notes |
|---|---|---|
| `GET\|POST /admin/legal-holds` | `{subject_type: user\|issue, subject_id (user id or issue ref), reason (10+), authority_ref}` | One open hold per subject (409 `already_held`). Blocks erasure of the account (and of anyone who filed a held report); audited |
| `POST /admin/legal-holds/{id}/release` | `{reason}` | 404 when already released |
| `POST /admin/service-notices` | `{severity, title_bn, title_en, body_*?, starts_at?, ends_at?}` | Publishes a notice (see public `GET /service-notices`) |
| `POST /admin/service-notices/{id}/resolve` | `{}` | |
| `GET\|POST /admin/pentest` | `{title, severity: critical\|high\|medium\|low\|info, reported_by, category?, affected?, description?, round?, reported_on?}` | GET returns `{summary: {total, by_status, blocking_launch, rounds}, findings}`. POST gives `ref` like `PT-001` |
| `POST /admin/pentest/{ref}` | `{status, fix_ref?, retest_by?, retest_note?, acceptance_reason?}` | Transitions: open -> fix_in_progress -> fixed_pending_retest (needs `fix_ref`) -> retest_passed or retest_failed (needs `retest_by` and a note). Critical and high cannot be `accepted_risk` (409). Illegal jumps 409 `invalid_transition` |

### Administrator: pilot (B6.1)
| Method and path | Body | Notes |
|---|---|---|
| `GET /admin/pilot?month=YYYY-MM-DD` | | `{sites, budget, cost_report}`; the report gives per line budget, actual, variance, `over_budget`, totals and `actual_per_site_usd`. AI inference actuals come from `ai_runs` |
| `POST /admin/pilot/sites` | `{constituency, status: planning\|onboarding\|live\|paused\|ended, categories[], support_contact?, escalation_contact?, office_verified_at?, starts_on?, notes?}` | `live` needs a verified office date, contacts and at least one known category (422 otherwise) |
| `PUT /admin/pilot/budget` | `{line, monthly_budget_usd, basis}` | Lines: hosting_app, hosting_database, ai_inference, speech, email_sms, support, moderation, security_testing, other |
| `POST /admin/pilot/costs` | `{month, line, amount_usd, note?, source_ref?}` | |

### Administrator: AI on real use and KPI baselines (B6.5, B6.6)
| Method and path | Body | Notes |
|---|---|---|
| `GET /admin/ai/eval-examples` | | Pending offers with their text (through a function; the column is not granted to anyone) |
| `POST /admin/ai/eval-examples/{id}/review` | `{decision: approve\|reject, category?, expected_agency_key?, language?, note?, pii_checked, text_override?}` | Approval needs a known category and `pii_checked: true` |
| `GET /admin/ai/eval-set` | | Approved examples as `{generated_at, examples[]}` for `EVAL_REAL_EXPORT`. `no-store`, audited. Keep the file out of git |
| `GET /admin/ai/routing-accuracy?days=90&include_demo=false` | | AI routing suggestion vs the office's first referral, overall and by confidence band; small bands suppressed |
| `GET\|POST /admin/ai/thresholds` | `{key: duplicate_min_score\|routing_min_confidence\|stt_min_confidence, value: 0..1, basis: {n >= 30, metric, method, measured_on, ...}}` | 422 without evidence. Audited with before and after. Not yet read by the running code (see `docs/aibc/pilot/ai-real-use.md`) |
| `GET\|POST /admin/ai/speech-tests` | `{provider, language?, district, age_band, environment, samples, word_error_rate, participants_consented: true, notes?}` | Aggregates only. GET gives sample-weighted WER by environment, age band and district |
| `GET /admin/kpi-baselines?constituency=` | | Drafts and published rows with method |
| `POST /admin/kpi-baselines/manual` | `{constituency, metric, value, n, method, definition, period_start, period_end}` | Metrics: accessibility_task_completion_pct, copilot_time_study_with_minutes, copilot_time_study_without_minutes, citizen_satisfaction_pct, report_completion_rate_pct |
| `POST /admin/kpi-baselines/publish` | `{constituency, period_end}` | Makes the drafts public; replaces earlier published values of the same metrics |
| `POST /admin/kpi-baselines/withdraw` | `{constituency, period_end, reason}` | |

### Frontend handoff for Phase 6 (backend cannot do these)
1. Service-notice banner from `GET /service-notices` on every page.
2. Emergency block: render `GET /helplines` (999, 333 when verified); until verified show only what the app already hardcodes, labelled as unverified in code review, not in the UI.
3. Attribution line (ODbL and any other licence) from `GET /data-sources` wherever its data is used (map).
4. Optional switch "use my report to test the AI" calling `POST /me/consents {consent_type: "ai_eval_example"}` and `POST /me/eval-examples`; plain Bangla copy that it is optional, redacted, reviewed by a person and removable.
5. Public "how we measure" page from `GET /kpi-baselines` and `GET /retention-policies`, with definitions and method visible.
6. Admin screens for the registers above (sources, helplines, holds, notices, pen-test, pilot, eval review, thresholds) can wait; every action works over the API.

## Phase 7 (Release 1.1; migrations 0070–0074)

Common rules as before: session identity, strict Zod bodies, per-user and per-IP rate limits, structured errors, `request_id`, CSRF origin check, MFA gate on `/admin/*` and `/office/*`, `Idempotency-Key` accepted on creates. Permission is decided by the database. Every public figure follows the **5-person rule** (a number that would describe fewer than 5 people is `null` with a `suppressed` flag). Feature flags (`GET /features`): `consultations`, `idea_arguments`, `idea_threshold`, `project_checkins`, `surveys`, `commitments`, `priority_ranking`, `weekly_briefs`, `exports` are on; `whatsapp_intake`, `sms_intake`, `channel_notifications`, `read_aloud` are **planned** (a route behind an off flag answers 404 `feature_disabled`). Error details in `field_errors._`: `consultation_closed`, `statement_limit`, `duplicate`, `moderated`, `not_open`, `published`, `no_report`, `not_closed`, `argument_limit`, `argument_daily_limit`, `own_point`, `checkin_limit`, `checkin_daily_limit`, `photo_not_allowed`, `survey_closed`, `already_answered`, `round_closed`, `address_in_use`, `link_limit`, `alert_limit`, `reviewed`, `tts_not_configured`, `tts_failed`, `mfa_required`.

### Consultations (B7.1)
Lifecycle: draft → (pending_approval →) open → closed → reported. Where the area requires MP approval and an MP is active, an office manager's "open" waits for the MP or an administrator (the same rule as announcements). Statements are 5–140 characters, no replies. One vote per verified account per statement; a vote can be changed while open.

| Method and path | Body | Notes |
|---|---|---|
| `GET /consultations?constituency=&status=open\|closed\|reported` | | Public. `statement_count`, `participant_count` (null under 5) |
| `GET /consultations/{ref}` | | Public. `statements[]` (`id, text, kind, my_vote`), `next_statement_id` (first one you have not voted on). **No per-statement counts** until the report is published |
| `POST /consultations/{ref}/statements` | `{text: 5..140}` | Verified account. Goes to `pending_review`; max 3 per consultation, 10 a day. Personal data is removed first |
| `PUT /consultations/{ref}/statements/{id}/vote` | `{vote: agree\|disagree\|pass}` | Verified account; open consultations only. 409 `consultation_closed` |
| `GET /consultations/{ref}/report` | | Public, published reports only: groups (A, B; at least 5 people each; `hidden_groups` counts the rest), per-statement agreement overall and per group, `pattern` (`common_ground\|divided\|mixed\|low_support`), `summary_bn`, `you_said_we_did`, `actions` |
| `GET\|POST /office/consultations` | `{constituency, question 10..200, description?, seed_statements[≤10], closes_at (≤120 days)}` | `publish` permission. Starts as a draft with approved seed statements |
| `GET /office/consultations/{ref}` | | Draft state, all statements with moderation status, the report draft |
| `POST /office/consultations/{ref}/status` | `{action: open\|close}` | Open needs 2 approved statements. Returns `pending_approval` when the MP rule applies |
| `POST /office/consultations/{ref}/decision` | `{decision: approve\|reject, note? (reject needs 5+)}` | MP (`approve` permission) or admin |
| `POST /office/consultations/{ref}/statements/{id}/moderate` | `{action: approve\|reject, reason? (reject)}` | Office with `publish`, moderator or admin |
| `POST /office/consultations/{ref}/summary` | `{generate_narrative?: boolean}` | Needs `view_analytics`. Groups the (identity-free) vote matrix, stores an aggregate **draft**; the AI note is kept only if every number in it is in the data. 5 per minute |
| `PUT /office/consultations/{ref}/report` | `{summary_bn (the reviewed text), you_said_we_did?, actions[], publish?: boolean}` | Review; with `publish: true` (consultation must be closed, `you_said_we_did` 20+ chars) the report goes public, the consultation becomes `reported`, and participants and area followers are notified |

### Messaging channels (B7.2, B7.4)
A phone number is linked from the app first (so every message maps to a real account). Consent and the privacy notice come first; the case is created only after "হ্যাঁ"/"yes" to the draft.

| Method and path | Body | Notes |
|---|---|---|
| `GET /me/channels` | | Own links (`address_hint` is the last 3 digits) |
| `POST /me/channels` | `{channel: whatsapp\|sms, address (+8801…), accept_privacy: true, policy_version?}` | Records the consent (`channel_whatsapp`/`channel_sms`) and returns a one-time `code` (30 minutes) the person sends **from that number**. 409 `address_in_use`, 429-style `link_limit` |
| `PATCH /me/channels/{id}` | `{updates_enabled}` | Stop or resume updates on that channel |
| `DELETE /me/channels/{id}` | | Deletes the number, withdraws the consent, blanks stored messages |
| `PUT /me/notification-preferences` | `channels: {sms?, whatsapp?}` added | SMS and WhatsApp updates need the switch **and** an active link; they carry only the generic title and reference |
| `GET\|POST /webhooks/whatsapp` | provider payload | Meta handshake (`hub.challenge`) and inbound messages. `X-Hub-Signature-256` is checked against `WHATSAPP_APP_SECRET` (401 otherwise). Behind flag `whatsapp_intake` |
| `POST /webhooks/sms` | `{id, from, text}` | Header `x-signature` = HMAC-SHA256(raw body, `SMS_WEBHOOK_SECRET`). Behind flag `sms_intake` |
| `GET /admin/channels/costs` | | Messages, segments and spend this month per channel; spend counts only messages whose price the operator configured (`messages_without_known_cost`) |
| `PUT /admin/channels/budget` | `{channel, month?, budget_usd}` | Alert to administrators at 80 % and 100 %; non-essential sends pause at 100 % |
| `POST /office/area-alerts`, `GET /area-alerts?constituency=` | `{constituency, title_bn, title_en?, body?}` | Office with `publish`; 2 a day per area. Goes to followers of the area in-app and on the channels they switched on |
| `GET /office/disaster-mode?constituency=`, `POST /office/disaster-mode`, `DELETE /office/disaster-mode?constituency=` | `{constituency, kind: flood\|cyclone, days: 1-14, note?}` | Office with `publish`. While on, the home and area pages show a warning with 999 and safety steps; it ends by itself (migration 0161) |

Inbound conversation (fixed texts, Bangla first): unknown number → "link your account" (nothing stored); a message with a valid code from the claimed number → link and privacy notice; text → emergency guidance if imminent harm is detected (no AI, nothing created), otherwise a draft is sent back; "হ্যাঁ" creates the issue (`source_channel` = `whatsapp`\|`sms`, same reference, timeline, rate limits); "না" cancels. SMS text is limited to 3 parts (UCS-2: 70/67 units per part) and shortened at a grapheme boundary.

### Ideas: for/against points and support threshold (B7.5)
| Method and path | Body | Notes |
|---|---|---|
| `GET /ideas/{ref}/arguments` | | `{for: [], against: []}`, most helpful first |
| `POST /ideas/{ref}/arguments` | `{side: for\|against, body 5..280}` | Verified; publishes at once, can be reported (`POST /reports` now accepts `type: idea_argument`). 3 per idea, 10 a day |
| `PUT /ideas/{ref}/arguments/{id}/helpful` | `{on}` | One mark per account; not on your own point |
| `GET\|PUT /office/constituencies/{key}/idea-policy` | `{support_threshold: 3..100000, response_days: 3..90}` | `decide` permission. Ideas already past the threshold are marked at once |
| (public ideas) | | `GET /ideas` and `/ideas/{ref}` gain `support_threshold, threshold_reached_at, response_due_at, responded_at, response_state` (`awaiting_response\|overdue\|answered\|answered_late`, computed on read). Only supporters who follow the area count toward the threshold. `POST /office/ideas/{ref}/decision` on such an idea needs a reasoned note (20+) |

### Project check-ins (B7.3)
| Method and path | Body | Notes |
|---|---|---|
| `GET /projects/{ref}/checkins` | | Approved only; `label: "citizen_submitted"`, `photo_url` (signed, 5 min) |
| `POST /projects/{ref}/checkins` | `{note 5..500, visited_at? (≤60 days back)}` | Verified; 2 per project and 5 a day. Pending until reviewed |
| `POST /projects/{ref}/checkins/{id}/photo` | multipart `file` | The author, once, while pending. JPEG/PNG/WebP, 8 MB; re-encoded (EXIF and GPS dropped); malware hook |
| `GET /office/projects/{ref}/checkins` | | All states |
| `POST /office/checkins/{id}/moderate` | `{action: approve\|hide, reason? (hide)}` | Office `publish`, moderator, admin. Nothing here changes the project's official status |
| `POST /office/checkins/{id}/response` | `{text 5..500}` | Public office response; the author is notified |

### Surveys, satisfaction, commitments, priorities (B7.6–B7.8)
| Method and path | Body | Notes |
|---|---|---|
| `GET /surveys`, `GET /surveys/{ref}` | | Open and closed surveys with questions |
| `POST /surveys/{ref}/responses` | `{answers: {<question id>: 1..5 \| "<option>"}}` | Verified; every question answered; once (409 `already_answered`) |
| `GET /surveys/{ref}/results` | | Office any time; others after closing and with 5+ respondents |
| `GET\|POST /office/surveys`, `POST /office/surveys/{ref}/status` | `{constituency, title, description?, questions[1..8]: {kind: rating\|choice, prompt, options?}, closes_at?}`; `{status: open\|closed\|cancelled}` | Rating and fixed choices only (no free text) |
| `GET /analytics/satisfaction?constituency=&days=` | | Public: average and distribution of after-closure ratings; null under 5 ratings |
| `GET /commitments`, `GET /commitments/{ref}` | `?constituency=&status=` | Public; `label: "office_commitment"`, links to announcement, project and idea, `history[]` |
| `GET\|POST /office/commitments` | `{constituency, title, description?, due_date?, announcement_ref?, project_ref?, idea_ref?, publish?}` | Links must be in the same area. With the MP rule, publishing waits (`pending_approval`) |
| `POST /office/commitments/{ref}/decision`, `/status` | `{decision, note?}`; `{status: in_progress\|delivered\|delayed\|dropped, note?, evidence_url? (https), evidence_text?}` | `delivered` needs evidence; `delayed` and `dropped` need a public reason (10+). History is append-only |
| `GET /priorities`, `GET /priorities/{ref}` | | Non-binding rounds (`label: "non_binding"`) |
| `PUT /priorities/{ref}/ranking` | `{items: [id…] (1..5, in order)}` | A verified account that follows the area; replaceable until close |
| `GET /priorities/{ref}/results` | | Points per need (rank 1 = 5 … rank 5 = 1) after closing with 5+ participants; office any time |
| `GET\|POST /office/priorities`, `POST /office/priorities/{ref}/status` | `{constituency, title, description?, items[3..12], closes_at?}`; `{status}` | |

### Briefs, exports, heatmaps, KPIs, read-aloud (B7.9–B7.13)
| Method and path | Notes |
|---|---|
| `GET /office/briefs`, `POST /office/briefs/{id}/review` `{decision: approve\|withdraw, narrative?}` | Weekly job creates one **draft** per area (counts only; the Insight Agent drafts prose when a key exists and the numbers check passes). Reviewers (`publish`) see drafts; approving shares it with the office and notifies them |
| `GET /office/exports?kind=cases\|ideas&constituency=&days=&format=csv\|html` | `view_analytics`. CSV is UTF-8 with BOM and formula-injection guard; `html` is print-ready (the browser prints it to PDF with correct Bangla shaping). No titles, descriptions, names or exact locations. Audited with kind, format, row count |
| `GET /analytics/heatmap?constituency=&days=&category=&cell_m=500..5000` | Public. Cells with 5+ public issues only; `cells_hidden` counts the rest; `emerging` flag |
| `GET /office/analytics/clusters?...&cell_m=250..5000` | Same rule at finer cells plus `category_clusters` |
| `GET /office/kpis/release-1-1?constituency=&days=`, `GET /admin/kpis/release-1-1` | Consultation participation and report rate, idea-threshold on-time rate, check-ins, priority and survey participation, channel share, satisfaction, area alerts, commitments delivered. Each with `definition` |
| `GET /ai/speak` | `{available, lang, max_chars, fallback}`. With `available: false` use the browser's speech synthesis (`bn-BD`) |
| `POST /ai/speak` | `{text ≤1200, lang?}` → audio. Signed-in; personal data redacted before the provider; 503 `tts_not_configured` without a provider. Behind flag `read_aloud` |

### Notification events (B7.13)
New types (mutable unless noted): `consultation_opened`, `consultation_report`, `idea_update`, `idea_threshold` (office), `idea_response_due` (office), `area_alert`, `checkin_response`, `brief_ready` (office), `channel_reply` (a public office reply on a WhatsApp/SMS case; carried on the same channel), `channel_cost_alert` (admin). Jobs: `release11_maintenance` (hourly: close due consultations, surveys and rounds, idea reminders 48 h before and once when overdue, channel cost alerts, trim messages older than 90 days, delete files of erased accounts) and `weekly_briefs` (weekly), both run by `POST /api/internal/jobs/run`.

### Frontend handoff for Phase 7 (backend cannot do these)
Screens for each section above; the privacy notice and consent text for linking a number; badges "citizen-submitted", "office commitment", "non-binding"; the print stylesheet for the HTML export; read-aloud buttons that call `GET /ai/speak` and fall back to `speechSynthesis`.

## Phase 8 (Release 2; migrations 0080–0083)

Common rules as before: session identity, strict Zod bodies, per-user and per-IP rate limits, structured errors, `request_id`, CSRF origin check, MFA gate on `/admin/*` and `/office/*`, `Idempotency-Key` accepted on creates. Permission is decided by the database. Each feature has a flag (`GET /features`); flags marked **off** stay off until the named condition is met. Shapes: `src/lib/types.ts` "Phase 8".

### Budget and expenditure transparency (B8.1; flag `budget_transparency`, on)
Figures are public only while their source document is **verified by a different moderator or administrator** than the person who recorded it. The platform never adds up, estimates or compares amounts.

| Method and path | Body | Notes |
|---|---|---|
| `GET /budget/sources?constituency=&fiscal_year=2026-27` | | Public. Verified sources only: title, publisher, link, kind, fiscal year, optional SHA-256 of the archived copy |
| `GET /budget/entries?constituency=&fiscal_year=&kind=allocated\|released\|spent&project=&source=` | | Public. Each entry names its source, the page (`source_page`) and the link. A withdrawn source or a retracted entry disappears at once |
| `GET\|POST /office/budget/sources` | `{constituency, title 5..200, publisher, doc_kind, source_url (https), published_on?, fiscal_year (YYYY-YY), doc_sha256?}` | Office with `publish`. Starts `pending`. GET lists with entry counts |
| `POST /office/budget/sources/{ref}/entries` | `{kind, label 3..150, amount ≥ 0, source_page, project_ref?}` | Source must be pending or verified; `public: true` only when verified |
| `POST /office/budget/sources/{ref}/withdraw` | `{reason 5..500}` | Hides the source and all its entries |
| `POST /office/budget/entries/{id}/retract` | `{reason 5..300}` | Hides one entry |
| `GET /admin/budget/sources` | | Moderator or admin: the verification queue (all areas) |
| `POST /admin/budget/sources/{ref}/verify` | `{decision: verify\|reject, note? (reject needs 5+)}` | Moderator or admin, never the recorder (409/422 `self_verification`). Audited |

### Agency integrations and signed receipts (B8.2; flag `official_registration`, **off**)
"Officially registered" (B5.4) still needs a **confirmed** integration. The only automatic path is a receipt signed by the agency's own system (Ed25519); we keep the public key only. Nothing is registered until an agency actually does this.

| Method and path | Body | Notes |
|---|---|---|
| `GET /admin/agency-integrations` | | Admin. Integrations with `has_key`, `key_fingerprint` (never the key), `receipts` count |
| `POST /admin/agency-integrations` | `{agency_id, kind, status, note?}` | As in Phase 5 |
| `PUT /admin/agency-integrations/{id}/key` | `{public_key_pem}` | Admin. Ed25519 SPKI PEM only (422 otherwise). Audited |
| `POST /integrations/agency/receipts` | `{integration_id, referral_id, agency_reference 1..120, issued_at (ISO, ≤ 7 days old), signature (base64)}` | Public but signed. Signed text: `jonokotha-receipt-v1\n{integration_id}\n{referral_id}\n{agency_reference}\n{issued_at}`. Every failure is the same 403 (unknown integration, wrong key, other agency's referral, stale). Success sets `officially_registered` with the signed receipt as proof; a replay answers `already: true`. 30 per minute per IP |

### Assisted reporting: volunteers and kiosks (B8.3; flag `assisted_reporting`, **off**)
A volunteer is a verified account an office manager approved for one area; it carries no office permission. A report for someone else needs the full consent, stored with the case in one transaction. The person's identity is not stored; the case belongs to the volunteer's account, is labelled `assisted` for the office, and follows every normal rule. Texts are drafts (`reviewed: false`).

| Method and path | Body | Notes |
|---|---|---|
| `GET /volunteers/rules` | | Public. `conduct_version`, `consent_version`, conduct points and consent text (bn, en) |
| `POST /volunteers/apply` | `{constituency, accept_conduct: true, conduct_version}` | Verified account. 409 if already applied |
| `GET /volunteers/me` | | Own records |
| `POST /volunteers/{id}/withdraw` | | Own record only |
| `GET /kiosks?constituency=` | | Public help points (label and place) |
| `GET /office/volunteers?constituency=` | | Office with `assign`: volunteers (with 30-day report counts) and kiosks |
| `POST /office/volunteers/{id}/decision` | `{decision: approve\|reject\|suspend\|reinstate, note? (reject and suspend need 5+)}` | |
| `POST /office/kiosks`, `POST /office/kiosks/{id}/retire` | `{constituency, label 3..80, place_text?}` | Office with `assign` |
| `POST /volunteer/reports` | `{constituency, kiosk_id?, consent: {method: read_aloud_agreed\|signed_paper\|kiosk_screen, version, agreed_to_file: true, agreed_to_publish: true, understands_no_account: true, language}, title, category, description, area?, lat?, lng?}` | Approved volunteer of that area only (403 otherwise). `Idempotency-Key` required. Personal data removed; daily cap per volunteer (`app_settings.assisted_reports_per_day`, default 30, `daily_limit`). Returns the reference to give the person; an emergency phrase returns `emergency` guidance and flags the case |
| `GET /volunteer/reports` | | The volunteer's own assisted cases |

### Open-data portal (B8.4; flag `open_data`, **off** until counsel confirms the licence)
| Method and path | Notes |
|---|---|
| `GET /open-data` | Public catalogue, `licence` (`code`, `url`, `reviewed`), attribution text, `min_group_size: 5` |
| `GET /open-data/{slug}?format=json\|csv&constituency=&from=&to=` | Datasets: `issues-monthly`, `resolution-monthly`, `projects`, `budget-entries`. Aggregates drop any cell under 5 and report `hidden_cells` (also header `x-hidden-cells`); header `x-licence`. CSV is UTF-8 with BOM and formula-safe. 30 per minute per IP |

### Regional administration (B8.5; flag `regional_admin`, on)
A regional administrator is a staff account an administrator scopes to one administrative unit (and everything below it). They see **aggregate counts per area**, never cases, reporters or notes; no policy elsewhere is widened.

| Method and path | Body | Notes |
|---|---|---|
| `GET /office/regions/mine` | | Own units |
| `GET /office/regions/overview?unit=CODE` | | Per area: `open_issues`, `new_30d`, `resolved_30d`, `overdue_first_response`, `active_staff`, `has_mp`. 403 without a scope |
| `GET\|POST /admin/regional-admins` | `{user_id, unit_code, level, note?}` | Admin. The person must be an active staff account. Audited |
| `POST /admin/regional-admins/{id}/revoke` | | Admin |

### Participatory budgeting (B8.6; flag `participatory_budgeting`, **off**)
Only for an office that controls a real budget and pledged to follow the result. A cycle needs a **verified budget source** (B8.1) of the same area, a public pledge, options costing at least half the budget, and the MP's (or an administrator's) approval. Approval voting, one ballot per verified local account, results after closing and with 5+ voters; the office must then record whether it followed the result (a "no" needs a public reason).

| Method and path | Body | Notes |
|---|---|---|
| `GET /participatory-budgets?constituency=&status=open\|closed`, `GET /participatory-budgets/{ref}` | | Public; options carry `approvals` and `funded` only after closing with a valid result; `my_ballot` for the signed-in citizen |
| `PUT /participatory-budgets/{ref}/ballot` | `{option_ids[1..max_choices]}` | Verified account that follows the area; replaceable until closing |
| `GET\|POST /office/participatory-budgets` | `{constituency, budget_source_ref, title, description?, budget_amount, pledge 20..1000, max_choices 1..10, closes_at (≤ 120 days), options[2..30]: {title, description?, cost}}` | Office with `publish` |
| `GET /office/participatory-budgets/{ref}` | | Office view with live participant count |
| `POST /office/participatory-budgets/{ref}/request-open` \| `decision` `{decision: approve\|reject, note?}` (MP or admin) \| `close` \| `outcome` `{followed, reason? (10+ when false)}` \| `cancel` `{reason}` | Funding rule at close: options by approvals (ties: lower cost), while the budget lasts; under 5 voters nothing is funded and `result_valid` is false |

### Right to Information helper (B8.7; flag `rti_helper`, **off** until counsel reviews wording and deadlines)
The platform drafts and tracks; it **never files or sends** anything and stores no applicant name, address or ID: the draft has bracketed placeholders for the citizen to fill in. Dates are self-reported and labelled so. Working days skip Friday and Saturday only; holidays are unknown, so a due date is the earliest possible.

| Method and path | Body | Notes |
|---|---|---|
| `GET /rti/guide` | | Public: steps (bn, en), deadlines from `app_settings.rti_rules` with `reviewed`, official channels with `verified`, `we_never_file: true` |
| `POST /rti/drafts` | `{agency_id? or agency_name?, subject 5..150, info_requested 20..2000, period?, format: electronic\|paper_copy\|inspection, language: bn\|en}` | Verified account; 50 drafts max. Personal data in the text is removed (`personal_data_removed`). Returns `draft_text` |
| `GET /rti/drafts`, `GET\|PATCH\|DELETE /rti/drafts/{id}` | PATCH `{action: mark_filed\|mark_answered\|mark_appealed\|close, on?, channel?, agency_reference?}` | Owner only (404 for anyone else). `timeline` = `state`, `earliest_due_on`, `self_reported: true` |

### MP activity from official records (B8.8; flag `mp_records`, **off**)
Individual records only (question asked, bill introduced, committee membership, debate contribution, other), each with an official source name, link and check date. Written by moderators or administrators (never the MP's own office) and published only by a **second** person who stands behind the plain-Bangla summary. The AI draft is optional, kept only if every number is in the excerpt and no evaluative word is used. **No count, rank, rating or score exists anywhere**; attendance is deliberately not a kind.

| Method and path | Body | Notes |
|---|---|---|
| `GET /mp-records?representative_id=&kind=`, `GET /mp-records/{ref}` | | Public, newest first, with a neutrality `note`. Any other query parameter (for example `sort`, `rank`) is refused with 422 |
| `GET\|POST /admin/mp-records` | `{representative_id, kind, title, occurred_on, session_label?, source_name, source_url (https), source_checked_at, excerpt? ≤ 1500}` | Moderator or admin |
| `POST /admin/mp-records/{ref}/summary` | `{}` | Needs the excerpt. Returns `summary_draft` (`ai_summary_source: ai_draft`) or `none`. 5 per minute |
| `POST /admin/mp-records/{ref}/publish` | `{summary_bn 10..800, from_draft?}` | A different person than the creator (409 `self_review`); evaluative wording is a 422 on `summary_bn` |
| `POST /admin/mp-records/{ref}/withdraw` | `{reason}` | |

### Open311 GeoReport v2, read side (B8.9; flag `open311_api`, **off** until the operator decides to expose it)
Base `/api/v1/open311/v2/`, `.json` or `.xml` on every path: `discovery`, `services`, `services/{service_code}`, `requests`, `requests/{service_request_id}`. Fields follow the standard; data is the public report view only (approximate points, no reporter, no title). `requests` filters: `service_request_id`, `service_code`, `start_date`, `end_date` (ISO), `status=open,closed`, `jurisdiction_id` (area key); default window 90 days, at most 1000. Sample data is hidden unless `include_sample=true` (not standard). `POST` answers 403 in Open311's error format: a report needs a verified account.

### Second-country readiness (B8.10)
| Method and path | Body | Notes |
|---|---|---|
| `GET /admin/countries/{code}/readiness` | | Admin. Five gates: `legal_review`, `electoral_review`, `data_protection_review`, `language_review`, `hosting_residency`; `ready` |
| `PUT /admin/countries/{code}/gates/{gate}` | `{status: open\|cleared, evidence_ref 5..300, reviewer 3..150, note?}` | Admin. Clearing needs the document reference and the named external reviewer. Not for `BD` |
| `POST /country` | as in Phase 5 | Activating any country other than `BD` now needs all five gates cleared (409 `country_not_ready`) |

### Frontend handoff for Phase 8 (backend cannot do these)
Screens for each section; the labels "assisted report", "verified source", "advisory until the office's pledge is recorded", "self-reported date"; the volunteer conduct and consent screens and the printed consent sheet (texts are drafts); the open-data page with licence and attribution; the MP-record cards (no numbers, no sorting by performance); a kiosk mode (large text, auto-clear after a report) if kiosks are used.

## Dadu (জমির দাদু)

| Route | Auth | Limit | Flag | Notes |
|---|---|---|---|---|
| `POST /helper/chat` | optional | 20/min per IP, 30/min per user | `helper` | body `{messages[1..10] {role: user\|bot, text ≤500}, lang: bn\|en, page: path, voice: boolean}`; answer `{blocks[], intent, confidence, source: rules\|kb\|emergency\|ai, lang, mood}`. Blocks: `text`, `chips`, `link`, `navigate` (only when `voice` is true), `handoff`, `emergency`. Every `href` comes from a fixed table. |
| `GET /helper/speech` | optional | 120/min per IP | `helper_speech` | `{available, provider: elevenlabs\|azure\|null, model, max_chars, voices}`; `available` is true only when ElevenLabs (`ELEVENLABS_API_KEY` and a valid `ELEVENLABS_VOICE_ID`) or Azure is set up; `voices` lists the Azure voices only when Azure is the provider; no key, voice id or region is ever returned |
| `POST /helper/speech` | optional | 30/min | `helper_speech` | `{text ≤600, lang}` → `audio/mpeg` (ElevenLabs first, Azure if that is not set up); 503 `unavailable` (`_: not_configured\|provider_error\|timeout`) or 429 `rate_limited` (`daily_cap`) |

## Office operations (WP 9)

Office staff only; the database (`office_can`, `transition_issue`, `assign_issue`) decides. Migrations 0104 and 0105, not yet applied to any database.

| Route | What it does |
|---|---|
| `GET /office/queue-map` | Open cases with a position (exact position for staff), a count of those without one, and `truncated` over 500. Read-only. |
| `POST /office/batch` `{action: "acknowledge" \| "assign_me", refs: [1..50], confirm: true}` | Runs the single-case action on each case in turn and answers one result per case. Refuses without `confirm: true`. Each case is audited by the database; one extra `office.batch` audit row records the batch. |
| `GET /office/coverage-gap?constituency=&days=7..365&cell_m=500..5000` | Grid of the area: `none`, `few` (1 to 4, no number) or `ok` (5 or more, with count). |
| `GET /office/queue-flags?constituency=` | `again`: open reports near an earlier resolved one (150 m, 180 days, same type); `nudge`: cases past their reply-time target in rungs 1 to 3. Nothing is sent. |
| `GET` / `POST /office/issues/{ref}/steps` | Step checklist of one case: list, add (`title`, optional `agency_name`). |
| `POST` / `DELETE /office/issues/{ref}/steps/{id}` | Tick or untick (`{done}`), or remove a step that is not ticked. Audited. Never changes the case status. |
| `GET /office/issues/{ref}/photo-matches` | Staff only: `{refs}` of other reports (that the caller may view) holding a photo with the same content hash. A hint; changes nothing. |

## Office screens (WP 15)

Office only; the database (`office_can`, `is_admin`) decides. Migrations 0111 to 0113, not yet applied to any database. Reply-time targets are goals of the office and are never shown to citizens.

| Route | What it does |
|---|---|
| `GET /office/queue-overview?constituency=` | `state` (exact counts and one timer per open case from `office_queue_state`), `satisfaction` (public summary, nothing under 5 ratings), `suggested` (rule-based level per case, no model), `again`, `nudge`. Any part that cannot be read is `null`. |
| `GET /office/staff?constituency=` | Members of one office: name, office role, status, `can_edit`. No e-mail address. Manager, MP, administrator. |
| `POST /office/staff/{id}/role` `{role, reason}` | Never your own. A manager: case officer and agency liaison only (a liaison needs an agency). An administrator: any role. The last manager cannot be demoted. Audited with the reason. |
| `POST /office/staff/{id}/status` `{status: active\|suspended, reason}` | Same limits. Audited with the reason. |
| `GET /office/approval-queue?constituency=&status=` | Requests waiting for the MP, with the text to decide on. Decide with `POST /office/approvals/{id}/decision`. |
| `GET /office/approval-state?constituency=` | Switch state, whether an MP is active, whether the caller may decide or switch. Switch with `POST /office/constituencies/{key}/mp-approval`. |
| `GET` / `POST /office/projects/{ref}/evidence` | Office-only evidence notes (`note`, optional `url`). Add: manager or MP, audited. Nothing is published. |
| `GET /office/audit-log?constituency=&before=&limit=` | Audit trail of one office, no before/after values, actors as office roles. Manager, MP, administrator. The read is itself recorded. |
| `GET /liaison/cases`, `POST /liaison/referrals/{id}/acknowledge \| updates \| reference \| close` | Already existed; the agency liaison screen now uses them. |

## AI priority sort (migration 0317, not yet applied)

The office's "sort the problems with AI" button. Nothing calls it except a staff member pressing the button (or "sort again" on one row). Needs the
feature switch `ai_priority_sort` (added off) and, on the page, `NEXT_PUBLIC_FLAG_AI_SORT=1`. It writes only suggestions (`ai_priorities`, `ai_priority_runs`);
no case, event, notification or public view changes.

| Route | What it does |
|---|---|
| `POST /office/ai-sort` `{constituency, redo?: [ref]}` | Office manager (`assign`) or administrator. Sends the redacted text of the open cases that have no up-to-date suggestion (newest first, at most 40, in batches of 10) to the model and stores one suggestion each: `level` (`urgent` is shown as "critical"), one-sentence `reason`, `facts`, `emergency`. A case is up to date while a fingerprint of what was sent is unchanged; `redo` sorts the named cases again and resets their decision. Returns `{sorted, left, items, lastRun}`. All or nothing. Errors: `unavailable` with `_` = `not_ready`, `no_key`, `timeout`, `refused`, `invalid_output` or `error`; `rule_not_met` with `_` = `daily_cap` (200 cases per area in 24 hours, failed runs counted) or `already_running`; `rate_limited` (4 a minute per user and per office). |
| `POST /office/ai-sort/{ref}/decision` `{decision: "accept" \| "change" \| "ignore", level?}` | Staff who may `update` the case. `change` needs `level`. May be done again later; every decision is audited with who and when. Returns `{ref, decision, final_level, decided_at}`. |

Emergencies found by the fixed rules (`src/lib/emergency.ts`) are stored as `urgent` whatever the model says, and stay first in the queue whatever staff choose as the level.

## Government structure (NT-G1, migration 0302)
Public routes read only verified data and sit behind the server flag `gov_directory` (off until switched on: 404 `feature_disabled`). They are cached `public, max-age=60, s-maxage=300, stale-while-revalidate=600`. Admin routes are not behind the flag, so the data can be entered before it is shown. Every write is audited; a body or office holder is only ever public after a DIFFERENT person verified or published it (`rule_not_met` with `self_verification` or `self_review`).

| Method and path | Who | Effect |
|---|---|---|
| `GET /gov/bodies?kind=&level=&parent=<slug>&q=&limit=&after=<slug>` | public | verified bodies, ordered by slug; `page.next_cursor` is the last slug; `parent_slug` is set only while the parent is verified |
| `GET /gov/bodies/{slug}` | public | `{body, children, office_holders: {current, past}, agencies}` for one verified body; unknown or unverified = 404 |
| `GET /gov/office-holders?body=<slug>&title=&current=1` | public | published and ended holders of verified bodies; `photo_path` only for a holder linked to a verified MP (that MP's existing photo) |
| `GET /gov/office-holders/{id}` | public | one such holder; draft or withdrawn = 404 |
| `GET /admin/gov/bodies?status=&q=&limit=&after=` | admin, moderator | every body with `created_by_me` (the signed-in person cannot verify those) |
| `POST /admin/gov/bodies` | admin | `{slug, kind, level, name_bn, name_en, parent_slug?, admin_unit_code?, short_name?, website_url?, notice_board_url?, official_domains?, source_url?, source_checked_at?}`: create (201) or edit (200); always a draft afterwards; an unchanged repeat keeps `verified`; the website must sit on an official domain; local bodies need a unit at the matching level; cycles refused |
| `POST /admin/gov/bodies/{slug}/verify` | admin, moderator | `{decision: verify \| reject \| deactivate \| reactivate, note?}`; `verify` is refused for the creator and needs the source link and check date; `reject` and `deactivate` need a note of 5 characters or more |
| `POST /admin/gov/import` | admin | `{source: {name, url, license, fetched_at}, items[≤500]}`: a sourced list of bodies, parents first; imported bodies are drafts; repeatable |
| `GET /admin/gov/office-holders?status=&body=` | admin, moderator | every holder with its body and `created_by_me` |
| `POST /admin/gov/office-holders` | admin | `{id?, body_slug, name_bn, name_en, title, portfolio_note?, term_start, source_url, source_checked_at}`: one source link per person, dates not in the future, no photo field; an edit of a published holder sends it back to draft; an ended or withdrawn one cannot be edited. There is no bulk import of people |
| `POST /admin/gov/office-holders/{id}/publish` | admin, moderator | a different person than the creator; the body must be verified; a body has one current `minister` and one `head_of_government` (end the earlier term first: `current_holder_exists`) |
| `POST /admin/gov/office-holders/{id}/end` | admin, moderator | `{term_end, note?}` between the start date and today; the person stays visible as a past holder |
| `POST /admin/gov/office-holders/{id}/withdraw` | admin, moderator | `{reason}` (5 characters or more); hides the record at once; cannot be reopened |
| `GET /admin/gov/category-map` | admin, moderator | `{categories, map: [{category, basis, note, body}]}` |
| `POST /admin/gov/category-map` | admin | `{category, body_slug, basis?: primary \| supporting \| oversight, note?, remove?}`; for statistics only, report routing is unchanged |
| `POST /admin/gov/agency-link` | admin | `{agency: <agency key>, body_slug: <slug> \| null}` |

The public MCP tool `agency_directory` also returns `gov_body` and `ministry` for an agency linked to a verified body (both null otherwise).

## Verified publisher accounts (NT-G2, migration 0303)
Invitation only; there is no self sign-up. Everything below is private (`Cache-Control: private, no-store` where a token or a membership is returned). Rules live in the database: single-use token, the invited and confirmed email, a different administrator to verify, a second signature for ministries, and a two-step (aal2) session for publish, withdraw and correct. Refusals use the stable codes: 409 `self_verification` / `self_countersign` / `self_reinstate` / `self_approval` / `already_invited` / `already_member` / `not_staff` / `body_not_verified`; 403 with `field_errors._ = mfa_required` when the second step is missing.

| Method and path | Who | Effect |
|---|---|---|
| `GET /office/gov/me` | signed in | `{memberships[], mfa_ok, aal}`: the caller's own memberships (pending and suspended too) with `actions` and `mfa_actions`; reading never needs the second step |
| `POST /gov-invitations/accept` | signed in | `{token}` (48 hex characters): the invited person, with the invited and confirmed email, becomes a **pending** member; nothing is allowed until verified |
| `GET /admin/gov/members?body=<slug>` | admin | `{members[], invitations[]}` with the short form of the verification (method, when, who by "me"); no notes, no tokens |
| `POST /admin/gov/members` | admin | `{body, email, role: editor \| approver \| viewer, exception_reason?}`: the address must be on one of the body's `official_domains`, otherwise a recorded reason of 10 characters or more; the body must be verified; the token (`invite_token`) is returned once and no email is sent |
| `POST /admin/gov/members/invitations/{id}/revoke` | admin | revoke a pending invitation |
| `POST /admin/gov/members/{id}/verify` | admin | `{method: official_letter \| callback \| in_person \| other_documented, note (10+)}`: records the out-of-band check; refused for the member and for the administrator who invited; the account must already be an active staff account; for a ministry or a division the member stays pending until a second administrator calls this again with `{note}` (countersign) |
| `POST /admin/gov/members/{id}/status` | admin | `{status: active \| suspended \| removed, reason (5+)}`: reinstating (`active`) is refused for the administrator who suspended; a removed member must be invited again |
| `POST /admin/gov/bodies/{slug}/self-publish` | admin | `{value, reason?}`: lets a body publish without a second approver; `true` needs a reason of 10+ characters, a verified body and an administrator other than the creator of the body entry |

## MP works data and area events (NT-W1, migration 0306)
Nothing here is invented: the migration seeds no project and no event. Server flags `mp_works` and `area_events` are **off** until an administrator switches them on; while off, every route below answers 404 `feature_disabled`. Writes go only through audited database functions, and where an MP's approval is on for the area they wait as approval requests like any other publication (a new event: target type `event`; a change to a published event: `event` with `payload.changes`; a change of project links: `project_change` with `payload.links`; both are checked again when applied).

| Method and path | Who | Effect |
|---|---|---|
| `GET /representatives/{id}/works` | public | `{representative_id, constituencies[], ongoing[], upcoming[], recently_completed[], delayed_milestones[], upcoming_events[], commitments_due[], as_of}` for a verified MP; unknown, unverified or malformed id = 404. Works are the projects linked to the MP plus projects of the MP's current areas that name no MP. No ranking, no score. Cached 60 s |
| `GET /area-events?constituency=&kind=&from=&to=&project=&limit=` | public | published events, and cancelled ones that were published (with `cancel_reason`), soonest first; `from` and `to` are dates (default: from a day ago); `kind` is one of `inauguration, foundation_stone, public_hearing, camp, meeting, distribution, other`; `limit` 1-100. Drafts and waiting events never appear. Cached 60 s |
| `GET /area-events/ics?` same filters | public | the same list as an iCalendar file (`text/calendar`): CRLF lines folded at 75 octets, text escaped, times in UTC, `STATUS:CANCELLED` for a cancelled event |
| `GET /office/area-events?constituency=&status=&limit=` | office, administrator | every event of the area in every status, never cached |
| `POST /office/area-events` | manager, MP, administrator | `{constituency, kind, title (5-150), starts_at, publish?, description?, ends_at?, venue_text?, source_url (https)?, project_ref?, representative_id?}`; answers 201 `{ref, status, approval_required}`; `publish: true` publishes, or sends it to the MP where approval is on; `Idempotency-Key` optional; the time must be between 30 days ago and 2 years ahead; free text goes through the personal-data filter. Audited |
| `PATCH /office/area-events/{ref}` | same | `{constituency, publish?, ...fields}`: change a draft (and publish it), or a published event (waits for the MP where approval is on); a cancelled event cannot be changed (409); an event waiting for the MP cannot be changed (409). Audited |
| `POST /office/area-events/{ref}` | same | `{status: cancelled \| draft, reason?}`: `cancelled` needs a public reason of 5-300 characters; `draft` takes a waiting event back. Audited |
| `POST /office/projects/{ref}/links` | manager, MP, administrator | `{representative_id?, implementing_body_slug?, agency_key?, work_kind?, location_text?, lat?, lng?}`; a key set to `null` clears it; the MP must serve the project's area, the body must be verified, latitude and longitude go together; the place is stored to about 100 m and shown publicly to about 1 km. Answers `{ref, approval_required}` |
| `GET /projects`, `GET /projects/{ref}` | public | now also carry `representative_id, implementing_body_slug, implementing_body_name_bn/en` (a verified body only), `agency_key, work_kind, location_text, lat, lng, source_kind`; `GET /projects` also filters by `representative=`, `body=`, `kind=` and `phase=ongoing\|upcoming\|completed` |

## Notices core (NT-N1, migration 0304)
Private routes for the people who post and review notices. The public read routes come with NT-N2 (0307). Everything here answers `Cache-Control: private, no-store`. Every rule (two people, self-publish, the daily cap, the domain allowlist, the state machine, the two-step session) is the database's (`docs/state-machine.md`); each write route calls `requireGovAction` (office) or the reviewer check (admin) before it writes. Refusals: 403 with `field_errors._` = `mfa_required` (start the second step) or `no_permission`; 409 `invalid_transition` (not allowed from this status); 409 `rule_not_met` with `_` = `self_approval`, `self_publish_not_allowed`, `daily_cap`, `duplicate_memo`, `duplicate_source`, `correction_open`, `correction_target_changed`, `body_not_verified`, `draft_limit`, `file_limit` or `duplicate_file`; 422 with the field name (a link off the allowlist is `source_domain`). The migration was applied to production on 2026-12-11; these routes have not been tried there.

The office routes sit behind the server flag `gov_publishers` (404 `feature_disabled` while it is off).

| Method and path | Who | Effect |
|---|---|---|
| `GET /office/gov/notices?body=&status=&kind=&limit=&after=` | members of a body, administrator | `{items[], source_suffixes[]}`: notices of the caller's bodies (an administrator names `body`); never collected items; cursor paging; `source_suffixes` lets a form check a link before sending |
| `POST /office/gov/notices` | editor, approver | `{body: <slug>, kind?, topics?, title_bn?, title_en?, summary_bn?, summary_en?, body_bn?, body_en?, memo_no?, issued_on?, closes_at?, closing_note?, expires_at?, scope_level?, source_url?, source_checked_at?, areas?: [{admin_unit_id} or {constituency_id}]}`: a new draft; answers 201 `{ref, status: draft, ...}`. A plain closing day means the end of that day in the country's time zone. `constituencies?: [<seat key>]` replaces `areas` and makes the notice seat-scoped (also on PATCH; an unknown key is 422) |
| `GET /office/gov/notices/{ref}` | any member with `view` | the notice with `areas[]` and `files[]` |
| `PATCH /office/gov/notices/{ref}` | editor, approver | the same fields (only the keys sent; `null` clears a text) and `areas`: change a draft; 409 once it is submitted |
| `POST /office/gov/notices/{ref}/submit` | editor, approver | draft to submitted; 422 with the first missing field (`issuer`, `title_bn`, `summary_bn`, `areas`) |
| `POST /office/gov/notices/{ref}/return` | approver | `{note (5+)}`: submitted back to draft |
| `POST /office/gov/notices/{ref}/publish` | approver, two-step | published; 409 `self_approval` for the person who wrote, changed or submitted it (unless the body may self-publish); 409 `self_publish_not_allowed` for a draft that was never submitted; 10 per minute |
| `POST /office/gov/notices/{ref}/withdraw` | approver, two-step | `{reason (10+)}`: withdrawn; the page stays as a tombstone with this public reason |
| `POST /office/gov/notices/{ref}/correct` | approver, two-step | `{note (5+), fields?}`: answers 201 with a new draft (`correction_of`); publishing it supersedes the old notice |
| `POST /office/gov/notices/{ref}/files` | editor, approver | multipart field `file` (PDF, JPEG or PNG, 10 MB at most: a PDF must start with `%PDF-`, an image is re-encoded; scanned, 503 when a configured scanner is unreachable) or JSON `{url, title?}` for an official link; drafts only; at most 10 |
| `DELETE /office/gov/notices/{ref}/files/{id}` | editor, approver | remove an attachment from a draft |
| `GET /admin/notices?status=&origin=&kind=&body=&limit=&after=` | administrator, moderator | the review queue (`status` defaults to `collected`) and every other state |
| `GET /admin/notices/{ref}` | administrator, moderator | the notice with areas, files and `possible_duplicates[]` (`same_page`, `same_page_other_source`, `same_memo`, `same_title`) |
| `PATCH /admin/notices/{ref}` | administrator | change a draft the administrator typed from a link |
| `POST /admin/notices/from-link` | administrator | `{issuer: <slug of a verified body>, source_url (https, allowlisted), fields?, areas?}`: a draft with origin `admin`; 409 `duplicate_source` when the page is already a notice. A different administrator or moderator publishes it |
| `POST /admin/notices/{ref}/review` | administrator, moderator | `{decision: approve \| reject \| duplicate, note?, duplicate_of?: <ref>, changes?: {issuer?, ...fields, areas?}, constituencies?: [<seat key>]}` (`constituencies` makes it a seat-scoped notice and replaces `areas`; an unknown key is 422): approving needs the second step and publishes; `reject` needs a note of 5+ characters; `duplicate` keeps the other notice and remembers this link on it |
| `POST /admin/notices/{ref}/publish` | administrator, moderator, two-step | publish a notice typed from a link; 409 `self_approval` for the typist |
| `POST /admin/notices/{ref}/withdraw` | administrator, moderator, two-step | `{reason (10+)}`: for a collected or typed notice (a body's notice is withdrawn by the body) |
| `POST /admin/notices/{ref}/hide` | administrator, moderator, two-step | `{reason (10+)}`: published or withdrawn to hidden (not public at all) |
| `POST /admin/notices/{ref}/unhide` | administrator, two-step | `{reason (10+)}`: back to what it was |
| `POST /admin/notices/{ref}/files`, `DELETE /admin/notices/{ref}/files/{id}` | administrator, moderator | the same as the office file routes, for a collected item or a typed notice |
| `POST /admin/notices/{ref}/ai-draft` | administrator, moderator | behind `notice_ai_drafts` (404 `feature_disabled`): reads the official page (robots.txt obeyed) and stores an AI draft on a collected item; answers `{ref, fields, flags[], used_model, original_text, quotes[], action_needed}`. Publishes nothing; 409 `invalid_transition` unless collected; 503 with `_` = `no_key`, `nothing_to_read`, `timeout`, `refused`, `invalid_output`, `error`, `not_logged`, `not_saved` or `not_configured`; 10 a minute |
| `POST /api/internal/notice-drafts` | internal | `Authorization: Bearer $CRON_SECRET`. Hourly after the collector: one AI draft within `notice_ai_daily_cap` a day; nothing without the flag, the cap or a model provider |
| `GET /admin/notice-domains` | administrator, moderator | the allowlist of official domain suffixes |
| `POST /admin/notice-domains` | administrator | `{suffix, reason (10+), active?}`: add an exception or switch one off; the default suffix cannot be switched off (409 `default_domain`). Audited |

### Government notices: public read side (NT-N2, migration 0307)

All routes read only the public views, so a draft, submitted, collected, rejected or hidden notice never appears. All are behind the server flag `gov_notices` (404 `feature_disabled` while off). Public answers carry `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600`.

| Method and path | Who | Notes |
|---|---|---|
| `GET /notices?kind=&body=<slug>&constituency=<seat key>&national=0&q=&open=1&scope=&limit=&cursor=` | public | published notices and withdrawn tombstones, newest first; `state_label` is `active`, `closed`, `corrected` or `withdrawn`; `constituency` includes national ones unless `national=0`; `open=1` keeps only `active` |
| `GET /notices/{ref}` | public | `{notice, areas[], files[]}`; a withdrawn notice has no text, link or files, only `withdraw_reason` |
| `GET /notices/{ref}/files/{id}` | public | 302 to the official link, or to a 10-minute signed link for a stored file; `private, no-store`. A stored PDF that no scanner cleared is not listed and answers 404 |
| `GET /notices/feed?format=atom\|rss&lang=bn\|en&kind=&body=` | public | the latest 50 notices, withdrawn ones left out; `max-age=900` |
| `GET /board/{constituency}?kinds=a,b&national=0&limit=&cursor=` | public | one list of `item_type` `notice`, `announcement`, `alert`, `event` for the seat; `kinds` takes item types or kinds |
| `GET /gov/bodies/{slug}/feed?format=json\|atom\|rss&descendants=1&lang=&limit=&cursor=` | public | the notices of one verified body, with the bodies under it when asked |
| `GET /gov/bodies/{slug}/stats?months=` | public (flag `gov_directory`) | figures of one body and everything under it: reports by month, referrals, notices, projects, reports by division; counts from 1 to 4 are null |
| `GET /me/notice-feed?limit=&cursor=` | signed in | notices from followed bodies (and those under them), followed kinds and followed areas; `private, no-store` |

Changes to existing routes: `POST /me/follows` also takes `type: gov_body` (slug of a verified body) and `type: notice_kind` (a notice kind); `GET /search` also returns `kind: notice` (current published notices only); `POST /reports` and the moderation routes accept `type: notice` (hide needs a reason of 10+ characters and the second sign-in step; only an administrator restores); `muted_types` accepts `gov_notice`; `GET /open-data/{slug}` also serves `gov-notices`, `gov-bodies`, `gov-office-holders`, `area-events` (still behind `open_data`). The public MCP server also has `government_notices`, `area_notice_board` and `government_directory`.

## Project import review (NT-W2, migration 0311)

| Route | Body / query | Notes |
|---|---|---|
| `GET /admin/project-imports` | `status=staged\|applied` | Administrators. Staged `gov_projects` records |
| `POST /admin/project-imports/{id}/apply` | `{ref}` or `{constituency, title, status?}`, plus `source_url`, `checked_at` | Never writes a budget |
| `POST /admin/project-imports/{id}/reject` | `{reason}` (5+) | |
| `POST /admin/project-imports/{id}/budget` | `{budget, verified_at}` | A different administrator than the one who applied (409 `self_approval`) |

## Pilot requests (BM-4, migration 0145)

An office asks for a free pilot from `/for-offices`. The contact details are personal data: administrators only, every read recorded, kept one year at most.

| Method and path | Body | Notes |
|---|---|---|
| `POST /pilot-requests` | `{organisation, buyer_type: union\|municipal\|mp_office\|city\|utility\|ngo\|other, contact_name, contact, consent: true, area?, message?, lang?}` | No sign-in. `contact` is an email or a phone number. 201 `{received: true}`. 5 a minute per address; the database also stops at 3 a day per contact and 100 a day in all (429). 503 where migration 0145 is not applied. A filled `website` field (hidden from people) is answered 201 and thrown away |
| `GET /admin/pilot-requests` | | Newest 200 |
| `POST /admin/pilot-requests/{id}` | `{status: new\|contacted\|closed}` | |
| `DELETE /admin/pilot-requests/{id}` | | Removes it for good (the person asked) |

## Plans and entitlements (BM-2, migrations 0140 to 0142)

No payment is collected: a subscription is a record an administrator keeps. The database enforces it: for an office with a plan, starting a new item in a paid module that the plan does not cover is refused with `rule_not_met` (`field_errors._ = "plan_required"`). An office with no plan assigned is not limited. Existing items, citizens' participation and citizens' reports are never affected.

| Method and path | Body | Notes |
|---|---|---|
| `GET /office/plan?constituency=` | | The caller's own office: `{assigned: false}` or `{assigned: true, plan, status, starts_on, ends_on, price_bdt, addons[], features[]}`. 503 where the migrations are not applied |
| `GET /admin/subscriptions` | | Every office with a plan |
| `PUT /admin/subscriptions` | `{constituency, plan: union\|municipal\|mp_office\|city\|utility, status: trial\|active\|paused\|ended, starts_on, ends_on?, price_bdt, addons?: [helper\|open311_api], note?}` | Creates or replaces. Audited |
| `DELETE /admin/subscriptions/{constituency}` | | Back to "no plan assigned". Audited |

Gated tables: `consultations`, `priority_rounds`, `surveys`, `commitments`, `pb_cycles`, `budget_sources`, `kiosks`. The other paid features (open data, right-to-information, MP records, regional administration) and the two add-ons are recorded on the subscription but not blocked: they are run by the platform, not started by an office.

## Usage and statements (BM-3, migrations 0143 and 0144)

Counted from records the platform already keeps; no new tables. Sample data is never counted. An AI run counts for an office only when it belongs to one of its reports, a text message only when it names one; AI run records are deleted after 180 days. A run or message with no recorded price is counted in `unpriced`, so a cost is a minimum while that is above zero (AI cost is recorded only when `AI_PRICE_IN_PER_MTOK` and `AI_PRICE_OUT_PER_MTOK` are set).

| Method and path | Who | Returns |
|---|---|---|
| `GET /office/plan/statement?constituency=&month=YYYY-MM` | The office's own staff, administrators | `{constituency, name_bn, name_en, month, plan: {plan, status, price_bdt} \| null, usage: {reports, ai: {runs, cost_usd, unpriced, tokens_in, tokens_out}, sms: {segments, cost_usd, unpriced}, whatsapp: {…}, storage: {added_bytes, total_bytes, unsized_files}}}`. 503 where the migrations are not applied |
| `GET /admin/usage?month=YYYY-MM` | Administrators | `{month, offices: [the same per office]}` for every office with a plan or a real report |

## Engineer office work orders (migration 0320)
Behind the `work_orders` flag (off by default). An engineer office is an agency with `executes_work`, set by an administrator on `/admin/engineer-offices`; only an administrator can invite to it, move a member into it, or switch a suspended account back on. Stages: `sent` → `accepted` → `inspected` → `scheduled` → `in_progress` → `done` → `verified` (also `returned`, `declined`, `cancelled`). The issue stays `referred_to_authority` until the office verifies the work.

| Method and path | Who (per minute, user/IP) | Effect | Audit |
|---|---|---|---|
| `GET /office/issues/{ref}/work-order` | office scope (60/90) | `{orders, offices, category}`: this report's work orders, newest first, and the engineer offices with an account in its area | |
| `POST /office/issues/{ref}/work-order` | manager with `forward` (20/40) | `{agency_id, instructions?, due_date?, public?, share_photos?}`. Forwards the report and creates the order. 409 `work_open`, 409 `no_engineer` | `work.send` |
| `GET /office/work-orders?stage=` | office scope (30/60) | Orders in the caller's areas, by default `done` (waiting for the check) | |
| `POST /office/work-orders/{id}/verify` | manager with `resolve` (30/60) | `{note, photo_ids[]}`: publishes the chosen work photos and resolves the report. The person who submitted the work is refused (409 `self_review`) | `work.verified` |
| `POST /office/work-orders/{id}/return` | same | `{reason}`: back to the engineer office | `work.returned` |
| `GET /engineer/work-orders` | engineer account (60/90) | The office's orders in the caller's areas: report text, area, instructions, dates; the exact spot only while open. Never the reporter | |
| `POST /engineer/work-orders/{id}/stage` | that order's engineer office (30/60) | `{stage: accepted\|inspected\|scheduled\|in_progress, note?, scheduled_date?}`; forwards only; the note is public when the order is | `work.<stage>` |
| `POST /engineer/work-orders/{id}/decline` | same | `{reason}`, only before work starts | `work.declined` |
| `GET /engineer/work-orders/{id}/photos` | same (60/90) | Work photos, and report photos the office shared while the order is open; 5-minute links | |
| `POST /engineer/work-orders/{id}/photos` | same (20/40) | Multipart `file`, `phase: progress\|completion`, `caption?`; re-encoded, private until verified; at most 8 per order | `work.photo_add` |
| `DELETE /engineer/work-orders/{id}/photos/{photo}` | same (20/40) | Before the work is submitted | `work.photo_remove` |
| `POST /engineer/work-orders/{id}/submit` | same (30/60) | `{note}`; needs at least one completion photo (409 `photo_needed`) | `work.done` |
| `GET /issues/{ref}/progress` | public (60 IP) | Dated steps: `agency_name, stage, note, created_at, scheduled_date, due_date, current_stage`. A private report only for its reporter. Never names a person | |
| `GET /admin/engineer-offices` | administrator (30/60) | `{enabled, areas, agencies}`: every agency with its engineer accounts and waiting invitations | read is recorded |
| `POST /admin/engineer-offices` | administrator (20/60) | `{key, executes_work}`: mark or unmark an agency as an engineer office | `agency.executes_work` |

The setup screen reuses `POST /admin/agencies` (new office, with `executes_work`), `POST /office/invitations` (`role: agency_liaison`, `agency_id`), its revoke route and `POST /office/staff/{id}/status`. The invited person opens `/invite?token=…`, which redirects to `/join/{token}`; they sign in with the invited address and accept there (`POST /invitations/accept`).

## Live docs page (migration 0321, applied to production on 2026-12-15)

The public page `/docs` and its data. An administrator can switch it off or give it a start and an end; while it is closed, everyone else
gets 404 `feature_disabled` from these routes and the database itself returns no content. Before the migration is applied, `GET /docs` answers
with the built-in text, no team and no figures.

| Method and path | Who (per minute, user/IP) | Effect | Audit |
|---|---|---|---|
| `GET /docs` | public (60 IP) | `{state, sections[{key, group, title, body, updated_at}], team, stats}`. Figures are counts only; under 5 is `null`; example records are not counted | |
| `GET /docs/export` | public (30 IP) | The page as one Markdown file | |
| `GET /docs/team/{id}/photo` | public (240 IP) | A member's photo (JPEG), only while the page is open | |
| `GET /admin/docs` | administrator (120 user) | Settings, every section with built-in, draft and published text, members, figures | |
| `POST /admin/docs` | administrator (60) | `{action: access, enabled, starts_at, ends_at, duration?: {amount, unit: hours\|days}}`, `{action: move, key, step: -1\|1}` or `{action: team_name, name}` | `docs.access`, `docs.order`, `docs.team_name` |
| `GET /admin/docs/sections/{key}` | administrator (120) | The last 30 published versions | |
| `POST /admin/docs/sections/{key}` | administrator (60) | `{action: save\|publish, heading, text}`, `{action: discard\|unpublish}` or `{action: restore, version}` (restores as a draft) | `docs.publish`, `docs.unpublish` |
| `POST /admin/docs/team` | administrator (60) | `{id?, name, role, email?, show_email}`; `show_email` is off unless set and needs an email; at most 20 members | `docs.member_add`, `docs.member_edit` |
| `POST /admin/docs/team/{id}` | administrator (60) | `{action: delete\|remove_photo}` or `{action: move, step}` | `docs.member_delete`, `docs.member_photo` |
| `POST /admin/docs/team/{id}/photo` | administrator (20) | Multipart `file`; cut to 320x320 JPEG, metadata removed | `docs.member_photo` |
