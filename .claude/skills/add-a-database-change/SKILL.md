---
name: add-a-database-change
description: Add a Supabase migration to Jonokotha safely. Use when a feature needs a new table, view, function, policy or column.
---

# Add a database change

The database decides who may do what; route handlers hold no business logic.

1. Take the next free number above the newest migration applied to the live database (0313 or later since 11 December 2026). Never reuse or edit an applied migration.
2. Write SQL that is safe to run twice (`if not exists`, `create or replace`, `drop … if exists` before a trigger or policy).
3. For every new table: switch on row-level security, and give no direct grant when writes must go through a function. Functions are `security definer` with `set search_path = public`, check the caller themselves, and have `revoke all … from public, anon` before the grants.
4. Add the table or view to `tests/rls/coverage.test.ts` and write the database test in `tests/db/`.
5. In the app, treat "the object does not exist yet" (`PGRST202`, `42883`, `42P01`) as a calm "not in the database yet" state, so the page works before the migration is applied.
6. Run `npm run lint:migrations`.
7. **Do not apply it to the live database.** That is the team's step. If the number is lower than the newest applied one, follow "Two tracks, numbers out of order" in `docs/aibc/runbooks/deploy-and-rollback.md`: dry run first, and go on only if the list is exactly the expected files.
