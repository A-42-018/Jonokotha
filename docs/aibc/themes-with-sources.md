# Themes with source links (WP 11, the hero feature)

What it does: the AI groups what citizens said in public (public problems, published ideas, public questions, consultation statements) into a few themes for one area. Every theme links back to the texts it came from. A staff member reads each theme and approves it before it is shown on `/themes`. People decide, AI assists.

What is real (built, tested in code): migrations 0106-0108 (tables, public views, the audited functions `save_theme_drafts` and `review_theme`), the themes agent through `runAgent` (forced tool call, schema, fallback, `ai_runs` log), the keyword baseline, the number/date/place support check on theme text, the public page `/themes`, the staff screen `/office/themes`, and an evaluation set `tests/ai/dataset.themes.v1.json` with gate floors in `scripts/eval-gate.mjs`.

Rules the code keeps:
- A theme has at least 2 sources; the database checks each one is a real public text of the same area. A source that is hidden later drops out of the public links at once (the views join live).
- The theme text may hold only numbers, dates and places that occur in its own sources (the same check as for reply drafts, `src/lib/ai/support-check.ts`). If a model theme fails it, the keyword baseline is used and the result says "baseline".
- The exact number of sources is shown only from 5 up. Nothing shows who wrote a text.
- Only office managers, MPs and administrators of the area draft and approve; every approval, rejection and withdrawal writes an audit row. Editing the wording before approving is allowed and marked "edited".
- The public page says "grouped by AI, approved by staff" (or "baseline, no AI model") and shows the dates.

What is not claimed: the evaluation set is 41 invented texts and 22 invented theme texts written by the team, a development set (not held out). It measures the baseline grouping and the support check, not the quality of the model's grouping. A live-model quality number does not exist yet. Known limits: a number written in words, and a place called "main road", pass the check; staff read every theme. Themes are in the language of their sources; there is no translation. Not run here: the database, RLS and API suites (no Docker), and a real-model run.
