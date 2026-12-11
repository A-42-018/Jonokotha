---
name: check-a-page
description: Check a new or changed Jonokotha page in the browser. Use after building or editing anything a person will see.
---

# Check a page

1. Start the app with the `jonokotha-dev` preview (`.claude/launch.json`). It talks to the database in `.env`, which may be the live one: **look, do not save**.
2. A page behind a switch needs both switches (`docs/runbooks/feature-flags.md`). Put host switches in `.env.development.local` and delete the file afterwards.
3. Look at desktop width and at 375 px. Nothing may scroll sideways.
4. Look in Bangla and in English (cookie `lang`).
5. Check the three states: loading or empty, error, and "not switched on". An empty page says so; it never shows invented rows.
6. Sample data is labelled as sample. Counts of fewer than five people are hidden.
7. If there is nothing real to show, render the component with made-up props on a temporary page under `src/app/dev/`, then delete it.
8. Say what you saw and what you could not see (for example, no administrator account).
