# Roles, scopes and permission matrix

Source: masterplan §5 and §14. Implemented in migration `0006_roles_scopes.sql` and `src/lib/auth.ts`.
The database is the authority (functions `office_can`, `office_scope`, RLS in step 3); the TypeScript copy only gives clean 403s, and `tests/db/roles.test.ts` fails if the two ever differ.

## Two layers

| Layer | Where | Values |
|---|---|---|
| Platform role | `profiles.role` | `citizen`, `staff`, `moderator`, `admin` |
| Office role (per constituency) | `office_members.office_role` | `case_officer`, `office_manager`, `mp`, `agency_liaison` |

- Only a `staff` account can hold an active office membership (trigger `office_members_guard`).
- A user's role is never taken from a request. Platform role and account status change only from the SQL editor, the service role or an admin (trigger `profiles_guard`); nobody changes them through the API.
- Staff with no active membership have no office access at all. The legacy single `staff` role was backfilled as `office_manager` of the demo constituency only.
- Admin acts in every constituency, but only with MFA once enforced, and every privileged admin action is audited (step 6).
- Moderators have no office permissions; their access is limited to moderation queues (RLS, step 3).

## Office permissions (`office_permissions` table)

"Assigned" means the action is allowed only on issues assigned to the actor.

| Action | Office manager | MP | Case officer | Agency liaison |
|---|---|---|---|---|
| view | yes | yes | assigned | assigned |
| acknowledge | yes | | | |
| assign | yes | | | |
| request_information | yes | | assigned | |
| forward | yes | | | |
| update (progress, internal notes) | yes | | assigned | assigned |
| resolve | yes | | | |
| close | yes | | | |
| decide (reject, duplicate, out of jurisdiction, office reopen) | yes | | | |
| view_analytics | yes | yes | | |
| publish (announcements, projects and milestones) | yes | yes | | |

Case officers recommend forwarding or resolution; the office manager performs it (§5.4). The MP views, sees analytics and (Phase 2) publishes announcements; the MP does not change case status. Changing this table is a migration plus an edit to `OFFICE_PERMISSIONS`, never an ad-hoc SQL update.

## MFA plan (§14: MP, moderator and admin)

- Enforcement is built: `mfa_required()` is true for moderators, admins and anyone with an active `mp` membership; `mfa_ok()` requires a Supabase TOTP session (`aal2` in the JWT) when `app_settings.enforce_mfa` is `true`. `office_can`, `office_scope`, `is_admin` and `is_moderator` all call it, so with the flag on an `aal1` session loses every elevated permission.
- The flag is `false` for now because the sign-in UI cannot yet enrol or challenge TOTP (frontend work: `supabase.auth.mfa.enroll/challenge/verify`). Dev sign-in has demo MP and moderator accounts (never admin); once the flag is on they lose their elevated permissions until they enrol TOTP, so turn off `DEMO_LOGIN` first.
- Before real MP, moderator or admin accounts exist: enable TOTP in Supabase Auth settings, ship the enrol/challenge screens, create the accounts, then set the flag with `update app_settings set value = 'true' where key = 'enforce_mfa';`. This is a Phase 3 security-review gate at the latest.
- Hosted Supabase may require the Pro plan for some MFA settings; confirm before relying on it.

## Table-by-table RLS matrix (migration `0007_rls.sql`)

Deny by default: RLS is on for every table in `public`, and a table with no policy is unreachable from a user session. Tested with six accounts (citizen A, citizen B, office A, office B, moderator, admin) plus anonymous, in `tests/rls/read.test.ts` (reads), `tests/rls/write.test.ts` (writes) and `tests/rls/coverage.test.ts` (every table must be listed). Run with `npm run test:rls` against a local Supabase; a failing test fails CI.

"Office" means a staff account with an active membership whose role holds the `view` permission for that issue's constituency. "Own" means `reporter_id`, `user_id` or `uploader_id` equals the session user.

| Table | Anonymous | Citizen (own) | Office (own scope) | Moderator | Admin |
|---|---|---|---|---|---|
| public_cases, public_case_events (views) | read, safe columns only | same | same | same | same |
| constituencies, agencies, issue_categories, office_permissions, knowledge_sources, representative_constituencies | read | read | read | read | read |
| representatives | verified only | verified only | verified only | verified only | all |
| profiles | none | own | own + reporters of viewable issues | own | all (read) |
| issues | none | read own; insert own with clean initial state | read per role; update status/assignment only for manager-grade roles | none | read and update all |
| issue_events | none | none (public timeline via view) | read for viewable issues | none | read all |
| issue_media | none | read own; insert own, private and pending | read for viewable issues | none | read all |
| issue_assignments | none | none | read for viewable issues | none | read all |
| issue_agency_referrals | none | public-visibility rows on own issues | read for viewable issues | none | read all |
| notifications | none | read own; mark own read | none | none | none |
| consents | none | read, insert and withdraw own | none | none | none |
| user_preferences | none | read, insert, update own | none | none | none |
| office_members | none | none | own row; managers read their office roster | none | read all |
| audit_logs | none | none | none | none | read (append-only; see docs/audit.md) |
| ai_runs, ai_suggestions | none | none | read only for issues in scope | none | read all |
| knowledge_chunks | none | none | read | none | read |
| graph_edges | none | none | none | none | read |
| issue_embeddings, app_settings | none | none | none | none | none (service role only) |

Rules that hold across tables:
- Nobody deletes or truncates anything through the API (no privileges, no policies).
- Server-written tables (audit_logs, notifications, ai_runs, ai_suggestions, graph_edges, issue_events, issue_assignments, issue_agency_referrals, office_members, app_settings, knowledge_chunks, issue_embeddings) refuse inserts from every user session; server code uses the service role or SECURITY DEFINER functions.
- The content of a report (title, description, area, category, constituency, reporter, reference, timestamps) cannot be changed by any user session, including staff and admin (trigger `issues_guard`). Corrections need the service role and are audited.
- Anonymous visitors hold privileges only on reference tables and the two public views.
- Internal events (`issue_events.is_public = false`) and `internal_note` never reach `public_case_events`.
- Moderators can read none of this yet; they get access to moderation queues when `moderation_reports` is built (Phase 2).

## Phase 2 tables (migrations 0014-0020)

Tested in `tests/rls/phase2.test.ts` (read matrix for citizen A/B, office A/B, moderator, admin and anonymous; direct writes refused for every account) and listed in `tests/rls/coverage.test.ts`. No user session can insert, update or delete these tables directly: all writes go through audited SECURITY DEFINER functions, which re-check identity, scope and permission.

| Table | Who can read it |
|---|---|
| `issue_affected`, `idea_supports`, `follows`, `notification_deliveries`, `push_subscriptions` (id, user, dates only) | the user it belongs to |
| `ideas` | author, office with `view` in that constituency, moderators, admins (everyone else through `public_ideas`, published and decided only) |
| `questions`, `question_messages` | asker, in-scope office (`view`; case officers only when assigned), admins. **Not moderators.** Public moderated questions through `public_questions` and `public_question_messages` |
| `announcements`, `projects`, `project_milestones` | in-scope office, admins (everyone through the `public_*` views; drafts never) |
| `representative_fields` | everyone, but only for verified representatives; admins see all |
| `moderation_reports` | the reporter, moderators, admins |
| `office_invitations` | office managers of that office (`assign`), admins; never `token_hash` |
| `analytics_reports` | office with `view_analytics`, admins (approved reports through `public_analytics_reports`) |
| `ai_eval_runs` | admins |

The new office permission `publish` (announcements, projects, milestones) belongs to the office manager and the MP. Moderators act only through `moderation_queue()`, `moderate_item()` and `review_pending()`: they see excerpts of public content, never reporter or author identity and never private issue data. A citizen becomes staff only by accepting an invitation addressed to their confirmed email (`profiles_guard` allows exactly that one role change, for one minute after acceptance).

## Known gaps (tracked)
- **AI fields at insert.** `issues.ai_summary`, `ai_agency`, `ai_similar` and `ai_confidence` are written by the citizen's own session during submission, so a determined citizen could forge them through the API. Impact: advisory fields shown to staff. Fix: step 8/9 moves them into server-written `ai_suggestions`, after which the insert policy rejects them.
- **Status changes** go only through `transition_issue()` / `assign_issue()` (see `docs/state-machine.md`); direct edits of status and workflow columns are refused for everyone.
- **Citizen sees `assigned_to` on own issues** (a staff user id, no name). Acceptable for now; the office-actions API will expose a display name instead.
- **MFA is not enforced yet** (see above).


## Phase 5 additions (migrations 0030-0036)

New office permissions (kept identical in `src/lib/auth.ts`; `tests/db/roles.test.ts` compares): **`approve`** (MP) decides approval requests; **`delegate`** (MP, office manager) assigns tasks to office staff. An MP still holds no write access to `audit_logs`, `issue_events` or `issues` (`tests/rls/phase5.test.ts`).

| Table | Who can read it |
|---|---|
| `approval_requests` | the requester, MP of the area (`approve`), admins |
| `office_tasks` | the assignee, MP and manager of the area (`delegate`), admins |
| `agency_integrations`, `platform_invitations`, `integration_settings`, `security_events`, `background_jobs`, `product_events` | admins only |
| `feature_flags` | any signed-in user (anonymous clients use `public_feature_flags()`) |
| `idea_comments` | author, in-scope office, moderators, admins (published comments on public ideas through `public_idea_comments`, no author) |
| `polls`, `poll_options` | in-scope office (`view`), admins (open and closed ones through `public_polls`, `public_poll_options`) |
| `poll_votes` | the voter's own row only; results through `poll_results()` |
| `project_feedback` | the author, in-scope office, admins (counts through `public_project_feedback`, average from 5) |
| `admin_units`, `constituency_units`, `country_adapters` | everyone (reference data) |
| `location_change_requests` | the requester, offices that can view the issue, admins |
| `office_inbox_counts` | managers (`acknowledge`), MP (`view_analytics`), admins; published to Realtime |

**Agency liaison** (per agency and area): no direct table access to issues or events. `liaison_cases()` returns the safe columns for referrals to their agency in their area; `liaison_acknowledge`, `liaison_add_update`, `liaison_record_reference` and `liaison_close_task` are the only writes. **Platform roles** moderator and admin can also be granted by invitation (`create_platform_invitation`, `accept_platform_invitation`).

## Changing staff roles (WP 15, migration 0112)

Nobody changes their own role or status, administrators included. An office manager moves a member between case officer and agency liaison (a liaison needs an agency) and suspends or reactivates those two roles. Only an administrator changes a manager or an MP, or makes someone a manager or an MP. The last active manager cannot be demoted or suspended. A reason of 5 characters is required and is written to the audit log (`staff.role_change`, `staff.status_change`).

## Notices (NT-N1, migration 0304)

Who may do what with a notice. A body's role comes from `gov_members` (0303); the actions are `gov_permissions` rows, mirrored in `GOV_PERMISSIONS` in `src/lib/auth.ts` (`tests/db/roles.test.ts` fails if they differ). Applied to production on 2026-12-11; not tried there.

| Action | editor | approver | viewer | administrator | moderator | needs a two-step session |
|---|---|---|---|---|---|---|
| read a body's notices (`view`) | yes | yes | yes | all notices (read only) | all notices | no |
| create or change a draft (`draft`) | yes | yes | no | only an `admin`-origin draft they typed | no | no |
| submit (`submit`) | yes | yes | no | no | no | no |
| return to draft (`return`) | no | yes | no | no | no | no |
| publish (`publish`) | no | yes (not their own work, unless the body may self-publish) | no | an `admin`-origin draft that someone else typed | the same | **yes** |
| withdraw (`withdraw`) | no | yes | no | collected or typed notices only | the same | **yes** |
| correct (`correct`) | no | yes | no | no | no | **yes** |
| review a collected item (approve, reject, duplicate) | no | no | no | yes | yes | approve: **yes** |
| type a notice from a link (`notice_from_link`) | no | no | no | yes | no | no |
| hide | no | no | no | yes | yes | **yes** |
| unhide | no | no | no | yes | no | **yes** |
| mark urgent (`is_urgent`) | no | no | no | yes | no | no |
| add or switch off an allowlisted domain (`notice_domain_set`) | no | no | no | yes (a reason is recorded) | no | no |
| attach a file (draft; collected for reviewers) | `draft` right | `draft` right | no | typed or collected | collected | no |

**Table access (RLS).** `notices`, `notice_areas`, `notice_files`, `notice_sources`: a select policy only, for administrators, moderators and active members of the issuing body (`gov_can(issuer_body_id, 'view')`); a draft or a collected item is invisible to the public and to every other body; no grant of any write to anyone. `gov_source_domains`: administrators and moderators read; writes only through `notice_domain_set`. The public reads views only (0307). The bucket `notice-files` has no storage policy: only the server (service role) writes, and a download is a short-lived signed link.

**Routes.** `/api/v1/office/gov/notices/**` (members; the existing two-step gate applies; each write calls `requireGovAction` before it writes; server flag `gov_publishers`) and `/api/v1/admin/notices/**`, `/api/v1/admin/notice-domains` (administrators and moderators). Rows are in `docs/api-v1.md`.

## Government structure, publishers and area events (migrations 0302, 0303, 0306, 0311)

Applied to production on 2026-12-11; not tried there.

| Action | Who | Second person |
|---|---|---|
| Add or change a government body, import a sourced list, link agencies and categories | administrator | verification is by someone else (administrator or moderator) |
| Add an office holder | administrator | publishing is by someone else |
| Invite a publisher, set their status | administrator | the verifier is not the member or the inviter; ministries and divisions need a second signature; reinstating is by someone else |
| Allow a body to publish alone | administrator | not the person who created the body entry |
| Create, change, publish or cancel an area event | the MP office's members with `publish` for that seat | the MP, where approval is required |
| Apply or reject a staged project record | administrator | the budget text is confirmed by another administrator |

`gov_members` and `gov_invitations` are readable by administrators and by members for their own body; `gov_permissions` is readable by everyone; none is writable directly.
