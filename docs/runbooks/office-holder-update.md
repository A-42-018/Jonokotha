# Government structure and office holders runbook (NT-G1)

Who is this for: the two people who keep the list of government bodies and the people who hold the top offices up to date.
Migration 0302 gives the database the tables, the functions and the public views. It was written without database access and has **not been applied or tested against a database**. The first list of bodies does not exist in the repository: nobody has fetched and checked it yet, and nothing here invents it.

## The rule that matters

**Two different people.** Whatever one person enters, a different person verifies (a body) or publishes (an office holder). The database refuses the same person (`self_verification`, `self_review`), and the admin screen switches the button off and says why. So at least two accounts are needed: two administrators, or one administrator and one moderator (a moderator can verify and publish through the API, but only administrators open the admin screen).

Nothing is public until the second person has checked it. Changing a verified body, or editing a published office holder, sends it back to draft, so what the public sees was always checked.

## Where each kind of fact comes from

| Fact | Source | Notes |
|---|---|---|
| Ministries, divisions and their official websites | the Cabinet Division's official list, and each body's own site | one source link and the date it was checked for every body; the website must be on one of the body's stated official domains (for example `.gov.bd`) |
| Departments, directorates, agencies | the parent ministry's own site | the parent goes first |
| Local bodies (city corporations, parishads, administrations) | the Local Government Division and each body's own site | each needs an administrative unit code (see `docs/runbooks/area-data.md`) at the matching level |
| Ministers, state ministers, deputy ministers, advisers, the head of government | the official cabinet page or a gazette notice | **one source link per person**, typed in by hand in `/admin/gov`; there is no file of people and no bulk import |

If a source cannot be reached, or its terms do not allow reuse, leave that body out and say so in the handoff. Do not copy from memory or from a news site.

## Loading the list of bodies (first time, and when many bodies change)

1. A person writes `supabase/seed/data/gov-bodies-bd.json` from the official list. Header: `source` with `name`, `url` (https), `license` (or terms) and `fetched_at`. Each body: `slug`, `kind`, `level`, `name_bn`, `name_en`, `parent_slug` (parents first), `admin_unit_code` for local bodies, `website_url`, `official_domains`, and its own `source_url` and `source_checked_at` when it differs from the header. The Bangla names must be real Bangla names (the check refuses a file where they equal the English ones).
2. Check it without a network: `node scripts/check-gov-bodies.mjs`. It prints counts per kind and level.
3. Staging first: `node scripts/import-gov-bodies.mjs --post https://<staging-host> --cookie "<admin session cookie>"`. Batches are at most 500; the import is repeatable and an unchanged body stays as it was.
4. Imported bodies are **drafts**. In `/admin/gov`, the second person opens each body, compares the source link with the official page and verifies it.
5. Only then switch on the public directory: set the server flag `gov_directory` to on (admin screen "Feature flags"). Until then the public routes answer 404.

## When the cabinet changes

Do this for each person, in this order. At step 2 the old minister moves from "current" to "past" on the public page; the new one appears only at step 4, after the second person published.

1. **Collect the sources.** For every ministry that changed hands, find the official notice (the cabinet page or the gazette). Write down the link and today's date.
2. **First person: end the old terms.** In `/admin/gov`, tab "Office holders", open the published record and press "End the term" with the last day in office. The person stays visible as a past holder with the end date. A body has only one current minister and one head of government, so this must come before the new one is published.
3. **First person: add the new people.** Tab "Office holders", "New office holder": body identifier, names in Bangla and English, title, start of term, the source link and the date it was checked. No photo can be entered. If the person is also a member of parliament, the existing approved photo of that member is shown automatically.
4. **Second person: check and publish.** Open the draft, compare every field with the source, press "Publish". If something is wrong, "Withdraw" it with a reason and add a corrected record.
5. **Both: look at the public page.** `/api/v1/gov/bodies/<slug>` lists the current and past office holders.
6. **A wrong entry that is already public:** withdraw it (it disappears at once and cannot be reopened) and add the corrected one as a new record. Never edit the database by hand; every change leaves an audit entry.

When a body is merged or closed, a different person than the one who asks for it presses "Deactivate" with a reason. Its office holders disappear from the public view too.

## Category map and agency link

Tab "Categories and agencies": the map from a problem category (roads, water, …) to the body that mainly answers for it. It is for statistics and the directory only: **it does not change where a report goes.** The same tab links an agency (by its key) to a body, so the public agency directory (and the public MCP tool `agency_directory`) can name the body and its ministry. Nothing is mapped by default; fill it in only from a source.

## Checks the Supabase teammate runs for migration 0302

1. `npm run lint:migrations`
2. `npm run test:db` (includes `tests/db/gov.test.ts`), `npm run test:api` (includes `tests/api/gov.test.ts`) and `npm run test:rls` (includes `tests/rls/gov.test.ts` and the table and view lists in `tests/rls/coverage.test.ts`)
3. `npm run check:migration-order -- --yes`
4. `scripts/migrate-env.sh staging` with a dry run first; production only after staging is checked

The screen is built only when `NEXT_PUBLIC_FLAG_GOV_ADMIN=1` (or `NEXT_PUBLIC_FLAG_NOTICES_TRACK=1`) is set at build time; the public routes need the server flag `gov_directory`.
