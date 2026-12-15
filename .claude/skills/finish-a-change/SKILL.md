---
name: finish-a-change
description: Run Jonokotha's checks and commit a finished change. Use when a feature, fix or document is ready to be called done.
---

# Finish a change

"Done" means the checks passed and you can say what was not checked.

1. Run, from the project root, and read each exit code (a pipe can hide a failure):
   - always: `npm run typecheck`, `npm run lint`, `npm test`
   - if `src/` changed: `npm run build`, then `npm run check:bundle`
   - if `src/lib/ai` changed: `npm run eval`, then `npm run eval:gate` (offline unless `EVAL_AI=1`, which costs money)
   - if a migration was added: `npm run lint:migrations`
2. New or changed pages: look at them (skill `check-a-page`).
3. Update the package row in the plan and add one line to the team's local backlog notes (`.claude/memory/project-backlog.md`, not in the repository).
4. Commit only the files you changed. **No Claude co-author or attribution line.** Do not push, merge or deploy unless the user asked for that.
5. Report what was built, what was verified and what was not. `npm run test:db` needs Docker; if it did not run, say so.

Never put another project's name, a secret or personal details in a tracked file.
