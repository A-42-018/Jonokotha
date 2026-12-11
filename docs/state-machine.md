# Issue state machine

Source: masterplan §9. Authority: the database function `transition_issue()` (migration `0008_state_machine.sql`).
Mirrors: `src/lib/transitions.ts` (validation, UI hints) and the table `issue_transitions` (readable by anyone, so the rules are transparent).
`tests/unit/transitions.test.ts` checks all 169 status pairs against an independent spec; `tests/db/transitions.test.ts` checks the database against the TypeScript table, every allowed and forbidden pair, every required field, and every office role.

## How status changes
- Status and the workflow columns (`assigned_to`, `master_issue_id`, `resolution_note`, `status_reason`, `appeal_route`, `resolved_at`, `closed_at`) cannot be edited directly by anyone. A trigger refuses it, including for the service role (status) and for any signed-in user (the rest). Change them only through:
  - `transition_issue(p_issue, p_to, p_fields jsonb, p_request_id)` — changes status.
  - `assign_issue(p_issue, p_assignee, p_reason, p_request_id)` — changes the assignee without changing status (not allowed on closed, rejected, duplicate or out-of-jurisdiction issues).
- Each transition writes exactly one `issue_events` row (actor, from, to, public message, internal note, metadata). Assignment changes write a non-public event.
- Callers: signed-in users through `supabase.rpc(...)` (permissions checked inside), the trusted server through the service role (any listed transition, required fields still enforced).
- An issue you cannot see behaves as "not found" (no information leak).

## Statuses (13)
`submitted` (system, on creation), `under_review`, `needs_information`, `acknowledged`, `assigned`, `referred_to_authority`, `in_progress`, `resolved`, `closed`, `rejected`, `duplicate`, `out_of_jurisdiction`, `reopened`.

## Allowed transitions
Actor: **office** needs the listed permission from `docs/permission-matrix.md`; **owner** is the reporting citizen; **system** is a trusted job.

| To | From | Actor / permission | Required fields |
|---|---|---|---|
| under_review | submitted, needs_information, reopened | office / update | none |
| under_review | needs_information | owner | message (the additional information) |
| acknowledged | submitted, under_review, needs_information, reopened | office / acknowledge | none |
| assigned | submitted, under_review, acknowledged, needs_information, referred_to_authority, reopened | office / assign | assignee |
| needs_information | submitted, under_review, acknowledged, assigned, referred_to_authority, in_progress, reopened | office / request_information | message (the question) |
| referred_to_authority | submitted, under_review, acknowledged, assigned, in_progress, needs_information, out_of_jurisdiction, reopened | office / forward | destination (agency_id or agency_name), forwarding_details (contact_channel or external_reference) |
| in_progress | under_review, acknowledged, assigned, referred_to_authority, reopened | office / update | responsible_party (an assignee, a referral on record, or an assignee/destination supplied now) |
| resolved | under_review, acknowledged, assigned, referred_to_authority, in_progress, reopened | office / resolve | resolution_note; evidence if the policy requires it |
| closed | resolved | office / close, or system | none after the review period; a reason before it (system waits) |
| closed | needs_information | office / close, or system | reason |
| rejected | submitted, under_review, acknowledged, assigned, needs_information, reopened | office / decide | reason, appeal_route |
| duplicate | same six as rejected | office / decide | master_issue |
| out_of_jurisdiction | same six as rejected | office / decide | reason |
| reopened | resolved, closed, rejected, duplicate, out_of_jurisdiction | office / decide | reason |
| reopened | resolved, closed, rejected | owner | reason (reopen or appeal) |

Everything else is refused (`JK001`). Nothing enters `submitted` after creation; no status moves to itself.

## Rules the database enforces
- **Duplicate:** `master_issue` must be another issue of the same office, itself not a duplicate, and the issue being marked must not already be a master (no chains). The original record is kept; the link is stored in `master_issue_id`.
- **Assignee:** must be an active `case_officer`, `office_manager` or `agency_liaison` of the issue's office (an MP cannot be assigned).
- **Closing a resolved issue:** after `citizen_review_period_days` (default 7) it needs no reason and the system can close it; before that an office needs a reason and the system is refused (`JK003`).
- **Reopening by the reporter:** from `resolved` or `closed` only within `reopen_window_days` (default 30) of resolution/closure (`JK003` after); appeals of a rejection are not time-boxed. The office can reopen at any time. Reopening clears `resolved_at`/`closed_at`, and the event metadata keeps the previous closure time and master link.
- **Evidence:** with `resolution_evidence_required = true`, resolving needs at least one `issue_media` row (or an `evidence_url`).
- **Citizen-facing text:** an explicit `message`; otherwise the required reason for `rejected` and `out_of_jurisdiction`, or the `resolution_note` for `resolved`. Internal notes and reasons for other transitions are never public.
- **Policy values are settings** (`app_settings`), not code: `citizen_review_period_days`, `reopen_window_days`, `resolution_evidence_required`. The defaults are pilot placeholders for the office to set; they are targets, not promises.

## Error codes (SQLSTATE) and HTTP mapping used by the API
| Code | Meaning | HTTP |
|---|---|---|
| `JK404` | issue not found, or not visible to the caller | 404 |
| `42501` | caller may not make this transition | 403 |
| `JK001` | transition not in the table | 409 |
| `JK002` | missing or invalid field (`DETAIL` = field name) | 422 |
| `JK003` | rule not met (review period, reopen window) | 409 |

## Legacy UI labels
The current UI knows four labels. `public_cases.status` stays one of `received | acknowledged | referred | resolved` (mapped); `public_cases.status_detail` and `CaseRecord.statusDetail` carry the real status. Mapping: submitted, under_review, needs_information, reopened -> received; acknowledged, assigned, in_progress, rejected, duplicate, out_of_jurisdiction -> acknowledged; referred_to_authority -> referred; resolved, closed -> resolved. The last three of the acknowledged group are temporary until the UI shows the real labels.

The former `POST /api/cases/[ref]/approve` (acknowledge or refer; removed in WP 0.4, replaced by `/api/v1/office/issues/{ref}/acknowledge` and `/forward` with `use_suggested_agency`) ran through `transition_issue()`, and the v1 routes still do. "Refer" sends the issue to the agency the routing suggested and the staff member approved, and records the referral with that agency's official site as the channel. It can now also return 409 (transition not allowed from the current status), 422 or 500, in addition to 401, 403 and 404.

## What the frontend must change (when ready)
- Read `statusDetail` and show labels for all 13 statuses (Bangla labels are in masterplan §19.4).
- Handle the new approve failures (409, 422).
- Office actions beyond acknowledge/refer arrive with the `/api/v1/office/issues/{id}/...` endpoints (step 5).

## Notices (NT-N1, migration 0304)

A different machine from the issue one above: an official notice (a notice, circular, tender, job circular, awareness message and so on) has its own life cycle. Authority: the `security definer` functions of `supabase/migrations/0304_notices_core.sql`, each of which writes an `audit_write` row. Mirrors: `TRANSITIONS`, `canMove` and `twoPersonOk` in `src/lib/notice-rules.ts` (checked against this table by `tests/unit/notice-rules.test.ts`). The migration was applied to production on 2026-12-11; not tried there.

**Statuses (7):** `collected` (found by the collector, not public), `draft`, `submitted`, `published`, `withdrawn` (a visible tombstone), `rejected`, `hidden` (not public at all). **Expired is not a status:** a notice is expired when `now() > expires_at`; the public read model (0307) moves it to the archive and the status stays `published`. **Origins:** `collector` (found on an official site), `office` (a verified body's publisher), `admin` (an administrator typed it from an official link when robots.txt blocks collection).

| Function | From | To | Origin | Who (see `docs/permission-matrix.md`) |
|---|---|---|---|---|
| `notice_save_draft` | (new), draft | draft | office, admin | a body's editor or approver (`draft`); an administrator for an `admin` draft |
| `notice_submit` | draft | submitted | office | editor or approver (`submit`); refused while a required field is missing |
| `notice_return` | submitted | draft | office | approver (`return`); a note of 5+ characters |
| `notice_publish` | submitted | published | office | approver (`publish`, two-step); not the person who created, last changed or submitted it, unless the body may self-publish |
| `notice_publish` | draft | published | office | approver, **only** where `gov_body_set_self_publish` allowed it for the body (otherwise `JK003 self_publish_not_allowed`) |
| `notice_publish` | draft | published | admin | an administrator or moderator (two-step) who is **not** the typist |
| `notice_review_collected` approve | collected | published | collector | administrator or moderator (two-step); may correct fields, set the issuer and the areas in the same call |
| `notice_review_collected` reject | collected | rejected | collector | administrator or moderator; a reason of 5+ characters |
| `notice_review_collected` duplicate | collected | rejected | collector | administrator or moderator; `duplicate_of` names the notice kept; the link of the rejected one is added to that notice's `notice_sources` |
| `notice_withdraw` | published | withdrawn | any | approver (`withdraw`, two-step); an administrator or moderator for a collected or typed notice; a public reason of 10+ characters. A notice that was superseded cannot be withdrawn (withdraw the newer one) |
| `notice_correct` | published | (a new draft, `correction_of`) | office | approver (`correct`, two-step); one open correction at a time. Publishing the draft sets `superseded_by` on the old notice in the same step |
| `notice_hide` | published, withdrawn | hidden | any | administrator or moderator (two-step); a reason of 10+ characters |
| `notice_unhide` | hidden | what it was (`hidden_from`) | any | administrator only (two-step) |

Everything else is refused: `JK001` (not allowed from this status), `JK003` (a rule: `self_approval`, `self_publish_not_allowed`, `daily_cap`, `duplicate_memo`, `duplicate_source`, `correction_open`, `correction_target_changed`, `body_not_verified`, `draft_limit`, `file_limit`, `duplicate_file`), `JK002` (a field: the field name is in `detail`), `JK404` (not found), `42501` (no permission or no two-step session).

**Rules the database enforces (not only the screens)**
- **Two people.** The approver of an office or admin notice is none of the people who created it, last changed it or submitted it (`created_by`, `last_edited_by`, `submitted_by`), unless the body may self-publish; a check constraint repeats this. A correction draft counts its author as the creator, so someone else publishes it too. Collected items have no author: the reviewer is the second pair of eyes.
- **Self-publish** only for a body where an administrator switched it on (`gov_body_set_self_publish`, 0303: a reason, and not the person who created the body entry). `self_published` records when it happened. It never applies to `admin` or `collector` notices.
- **Two-step sign-in.** Publishing, withdrawing and correcting need an aal2 session while the setting `gov_publish_requires_mfa` is true (`gov_can` for a body's members, `gov_mfa_ok()` for staff). The API answers 403 with `field_errors._ = mfa_required`.
- **Daily cap.** A body publishes at most `notice_daily_cap_per_body` (starting figure 20) office notices in 24 hours (`JK003 daily_cap`); at most 100 open drafts per body.
- **Links.** `source_url` and attached links are https only and must sit on an allowlisted suffix (`gov_source_domains`, seeded with the country's official suffix; an exception needs an administrator's recorded reason). The page identity is `source_hash`, the hash of the canonical link; one page is one notice (`notices_source_hash_uq`).
- **Text only.** No HTML tags and no control characters in any text field; Bangla digits in a memo number are stored as ASCII digits; body text only on office posts.
- **Complete before it leaves draft.** An issuer, `title_bn`, `summary_bn` (10 to 1000 characters), a source link for `collector` and `admin` notices, and areas that match the scope (a national notice has none; any other scope names units of exactly that level, or constituencies for `constituency`).
- **Expiry.** `expires_at` is the closing date if the source states one, otherwise the publishing time plus `notice_default_expiry_days` for the kind (a setting; starting figures).
- **Files.** At most 10 per notice, only while the notice is a draft (or collected, for reviewers); an uploaded file is a PDF, JPEG or PNG of 10 MB at most in the private bucket `notice-files`, checked and scanned by the server before the row is added (`scan_status` `clean` or `not_scanned`).

## Government structure, area events and project imports (migrations 0302, 0306, 0311)

The migrations were applied to production on 2026-12-11; not tried there.

| Record | Moves | Who | Rule |
|---|---|---|---|
| Government body | draft → verified (`gov_body_verify`) | administrator or moderator | never the creator; source link and checked date needed |
| | draft → draft (rejected, with a reason); verified or draft → inactive (reason); inactive → draft | administrator or moderator | a reason of 5+ characters |
| Office holder | draft → published (`office_holder_publish`) | administrator or moderator | never the creator; the body is verified; one current minister and one head of government per body |
| | published → ended (`office_holder_end_term`) | administrator or moderator | end date between the start and today |
| | any → withdrawn (final) | administrator or moderator | a reason; enter a new record instead of reopening |
| Area event | draft → published (`save_area_event`) | office members who may publish | where the MP must approve: draft → pending_approval → published, or back to draft on rejection |
| | any but cancelled → cancelled (final), or → draft (`set_area_event_status`) | same | cancelling needs a reason shown to the public |
| Staged project record | staged → applied or rejected (0311) | administrator | the budget text is confirmed by a second person, with a verified date |
