# Hand-off: sample problems in every category

Branch `feature/category-samples`, cut from `main` at `376a0b8`. Pull request 33 into `main`: https://github.com/A-42-018/Jonokotha/pull/33 (open, not merged). Last updated 2026-12-11.

## What the user said (word for word)

These lines are kept here and not in `.claude/conversation-notes.md`: the notices branch (pull request 32) also adds lines at the end of that file, and two branches doing that conflict. Copy them there once both are merged.

- 2026-12-11 (passed on by the managing session): "There is multiple problem category but there is no sample problem in the individual categories, for the judges we need to make minimum3-5 problems per category using real scenarios and real images matching the problem, you can downlaod problem-wise images from web". Outcome: done, see below.
- 2026-12-11: "Update the handoff notes, then push and open pr. And ensure all PR's from us dont have any conflicts". Outcome: this file written, branch pushed, pull request opened, conflict between the two open pull requests removed.

## What is in the branch

- 37 sample problems: roads 4; drainage, water, electricity, waste, flooding, health, education, safety, environment, facilities and other 3 each. Bangla and English, mixed statuses.
- Cases: `src/lib/demo/cases.ts` (two added lines) and `src/lib/demo/samples.ts`. Map points: `src/lib/demoSampleSpots.ts`.
- Photos and credits: `src/lib/demoSamplePhotos.ts` and `public/demo/issues/JKD-2026-0101.webp` to `JKD-2026-0137.webp` (freely licensed, from Wikimedia Commons).
- `scripts/seed-demo.mjs` loads the same cases from `supabase/seed/data/sample-issues.json`. After changing a case, rewrite that file: `UPDATE_SAMPLES=1 npx vitest run tests/unit/sample-issues.test.ts`.
- The office case page shows the sample photo of a seeded case (`src/components/office/SampleCasePhoto.tsx`).

## What a visitor sees

- Demo mode (area list, filters, map, problem pages): the samples show once the branch is deployed. `main` has no demo office view.
- Real public pages and the office view: they read the database, so they need the seed.

## Loading a database (needs a person with access; never run so far)

`.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, and `supabase/seed/seed.sql` already applied.

- Preview, connects to nothing: `node scripts/seed-demo.mjs --dry-run`
- Load: `npm run seed:demo`. It first deletes every issue marked as demo, then adds the 37 as `JK-2026-0101` to `JK-2026-0137`.

## Checked

- Typecheck, lint (0 errors), build, bundle check.
- Unit tests: two failures in the full run, `chain-verify` (Windows line endings, known) and one `ReportForm` test that timed out under load and passes alone.
- Browser in demo mode: every category filter, map, problem pages, phone and desktop widths in both languages.

## Not checked

- The seed against a real database, and so the office page with seeded rows (its photo block has a unit test).
- End-to-end, database, RLS and API suites (no Docker). Name guard (no local list on the machine used).

## Merging

- With pull request 32 (`notices-track`): no conflicting files, in either order.
- With `feature/engineer-office` (not pushed yet): its demo office view in `src/app/office/[ref]/page.tsx` does not show the sample photo. Add `<SampleCasePhoto>` there after merging.

## Open

- Photos worth replacing with the team's own: 0103 (broken lamp in daylight), 0106 (school gate, no traffic), 0107 (pharmacy shelf with Chinese labels), 0111 (road bridge railing, the text says footbridge), 0128 and 0133 (clearly not local). Replace the file in `public/demo/issues/` and its row in `src/lib/demoSamplePhotos.ts`.
- Seen, not changed: without a database, demo mode does not answer `/api/v1/analytics/heatmap`, so the map's density layer fails to load.

## Prompt to continue

```text
Continue Jonokotha's sample-problems work on branch feature/category-samples. Read .claude/handoff-category-samples.md first. Then: (1) when someone with database access has run npm run seed:demo, check the area page, a problem page and the office view; (2) swap the photos listed under "Open" if the team has better ones; (3) when feature/engineer-office is merged, show SampleCasePhoto in its demo office view. No Claude attribution in commits.
```
