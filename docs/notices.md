# Government notices and public-service features (notices track)

What the track adds, how a notice travels, how to switch it on, and what has not been proven. The working notes for developers are `docs/notices-track.md`; the plan is `.claude/notices-track-plan.md`.

**Status, said plainly.** The code is written and its unit tests pass. The database migrations 0300 to 0312 were applied to the production database on 2026-12-11; the database tests have run only in CI, and **nothing has been tried on production**. No government page has been read, no live model has been asked, and no real publisher, office or citizen has used any of it. The pages were looked at with labelled sample data from a "Sample Ministry" only.

## The pages

| Page | Who | What it shows |
|---|---|---|
| `/notices`, `/notices/{ref}` | everyone | Recent official notices: tabs for all, my area, country and ministries, public-service listings, archive. Each notice names its issuer, links to the official page and says whether its summary was drafted by AI and checked by a person |
| `/notices/area/{key}` | everyone | One parliamentary seat: MP office announcements, alerts, local, district and national notices, coming events |
| `/print/notice/{ref}`, `/print/board/{key}` | everyone | A4 sheets with QR codes, for a wall |
| `/gov`, `/gov/{slug}`, `/gov/people/{id}` | everyone | Ministries and offices, their feed, their figures (small numbers hidden), who holds office, with sources |
| `/mp/{id}/works` | everyone | The MP's ongoing, upcoming and completed works and events |
| `/publish` | a verified office's publisher | Write, send for approval, publish, withdraw and correct notices |
| `/admin/notices`, `/admin/notice-sources` | administrators (moderators may review) | The review queue of collected notices; the list of official pages the collector reads |
| `/admin/gov`, `/admin/project-imports` | administrators | The structure of government; staged project records |
| `/office/events` | the MP's office | Area events |

Routes are in `docs/api-v1.md`, who may do what in `docs/permission-matrix.md`, life cycles in `docs/state-machine.md`, and the threats and their answers in `docs/aibc/security-review-notices.md`.

## How a notice reaches the public

1. **Collected.** Every hour the collector reads registered official pages (licence and robots.txt checked by a person first) and keeps a title, the link, the memo number, dates and attachment links. Nothing is public. An administrator or moderator approves, rejects or marks it a duplicate. See `docs/runbooks/notice-collector.md`.
2. **Posted by an office.** An invited and verified publisher drafts; another person approves, unless the body was allowed to publish alone. Publishing needs the second sign-in step. See `docs/runbooks/gov-publisher-onboarding.md`.
3. **Typed from a link.** Where a site's rules forbid collecting, an administrator types the notice from the official link and a second person publishes it.

The AI only summarises text fetched from the official page, and a person approves. A published notice is never silently changed: a correction is a new notice that supersedes the old one, and a withdrawn notice stays as a visible page with the reason.

Public-service listings (jobs, tenders, campaigns and similar) are free and cannot be bought: `docs/notices-public-service-listings.md`.

## Switching it on

Order matters. Do not switch a flag on before its migration is applied and its pages are built.

1. The migrations (0300 to 0312) are on the production database since 2026-12-11. Any other environment needs them first, in number order (`docs/aibc/runbooks/deploy-and-rollback.md`, "Two tracks, numbers out of order").
2. Build with `NEXT_PUBLIC_FLAG_NOTICES_TRACK=1`, or one build flag at a time (`src/lib/flags-nt.ts`; the menu link is `NEXT_PUBLIC_FLAG_NOTICES`).
3. Turn on the server flags one at a time: `gov_directory`, `gov_publishers`, `gov_notices`, `mp_works`, `area_events`, then `notice_collector` (after a source is registered) and `notice_ai_drafts` (after the live evaluation), and `video_resumable` only after its spike passes.
4. Switch the build flag for notices on together with the server flag `gov_notices`: notifications and search link to `/notices/{ref}`, which does not exist in a build without it.

Switching it on in production is the team's decision.

## Data that does not exist yet

- The list of ministries and divisions (`supabase/seed/data/gov-bodies-bd.json`), to be typed from the official list: `docs/runbooks/office-holder-update.md`.
- The administrative units and the units of each seat (`supabase/seed/data/admin-units-bd.json`, `constituency-units-bd.json`): `docs/runbooks/area-data.md`. Until then the area board says its coverage is partial, and scopes below seat level cannot be chosen.
- No collector source is registered. Office holders are typed one by one with a source, never seeded.

## Country settings

What differs by country is in `CountryAdapter.gov` (`src/lib/country/bd.ts`): kinds of bodies, titles of office holders, official domain suffixes and notice parsers. The database holds the same lists (check constraints in 0302) and the allowlist (`gov_source_domains`), so a second country also needs its seed rows and constraints. The adapter alone does not switch a country.

## Not built

- The short notices block on the home page (waits for the home-page speed work).
- Faster video compression with WebCodecs (NT-V3, waits for a decision on the dependency).
- In the publisher workspace: referrals by agency and district, a list of the office's other members, the audit trail on a notice, and scopes below seat level.
- SMS or WhatsApp for urgent notices (a cost decision).
