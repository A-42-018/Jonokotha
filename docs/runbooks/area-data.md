# Area data runbook (NT-A1)

Who is this for: the person who loads the administrative units and the constituency-to-unit links into staging and production.
Migration 0301 gives the database the functions and the coverage view. It was written without database access and has **not been applied or tested against a database**. The data files do not exist yet: nobody has fetched or transcribed them, and nothing in this repository invents them.

## What is loaded, and from where

| Data | File | Source | How it is made |
|---|---|---|---|
| Divisions, districts, upazilas, unions | `supabase/seed/data/admin-units-bd.json` | geoBoundaries gbOpen, Bangladesh, levels ADM1 to ADM4 (names and outlines) | `scripts/build-admin-units.mjs` from the downloaded files and a Bangla-name list |
| Bangla names of those units | `--bangla names-bn.json` | a list whose licence allows reuse (record its name, link and licence) | prepared by a person; the build stops if any unit has no Bangla name |
| Which units each constituency covers | `supabase/seed/data/constituency-units-bd.json` | the Election Commission delimitation gazette | **transcribed by a person**; checked by a second person; never generated |

City corporations and wards are not in the geoBoundaries levels. They are added later from a sourced file with the same import.

The data files are not committed until they exist and their licence is recorded in the file header. If a source cannot be fetched, leave the file out and say so in the handoff; do not fill gaps.

## Order of work

1. Build the unit file (needs the network and the Bangla-name list):
   `node scripts/build-admin-units.mjs --fetch --bangla names-bn.json --bangla-source "name|url|licence"`
2. Validate it without a network: `node scripts/import-admin-units.mjs --check`
3. Staging first. Send it with an admin session cookie: `node scripts/import-admin-units.mjs --post https://<staging-host> --cookie "<admin session cookie>"`. Batches are at most 500 and parents go first. Repeating the import is safe.
4. A person transcribes `constituency-units-bd.json` from the gazette (header: source name, link, licence, date checked, `reviewed_by` = the second person who re-checked a sample).
5. Check it: `node scripts/check-constituency-units.mjs`. It reports the share of the 300 seats that have units and prints a 10% sample. The second person re-checks exactly that sample against the gazette before anything is imported.
6. Import it the same way, staging first: `node scripts/import-constituency-units.mjs --post https://<staging-host> --cookie "<admin session cookie>"`.
7. Open the area picker on staging (`/areas`), choose a district, an upazila and a union, and confirm the seat shown is the one the gazette names. Only then repeat on production.

The API has no bearer tokens; the scripts send the admin's browser session cookie. Use `--out <dir>` to write the batch bodies to files instead of sending them.

## Partial data is shown as partial

`public_area_coverage` lists every seat with `units_loaded`. A seat without unit links falls back to the district named on the seat (`relation: district_fallback`), and the match is never "certain" in that case: the citizen is asked to confirm. When coverage is below 100%, the area board must say the area data is partial (NT-P2). Do not hide the gap.

## If something is wrong

- A wrong link is corrected by importing the right one and removing the wrong row in `constituency_units` through an audited admin change; the import itself only adds.
- A wrong unit name is corrected by importing the unit again with the same code (the import updates names).
- Never edit the tables by hand in production without an audit entry.

## Checks the Supabase teammate runs for migration 0301

1. `npm run lint:migrations`
2. `npm run test:db` (includes `tests/db/areas.test.ts`) and `npm run test:api` (includes `tests/api/areas.test.ts`)
3. `npm run check:migration-order -- --yes`
4. `scripts/migrate-env.sh staging` with a dry run first
