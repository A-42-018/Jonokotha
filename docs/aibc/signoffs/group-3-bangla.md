# Group 3: Native Bangla review

Checklist to hand to the reviewer. Rows to fill: `docs/aibc/signoffs.md`, IDs `3.1` onward. The reviewer is a native Bangla speaker who is not the author, preferably with basic education rather than a language specialist.

**Who:** A native Bangla reviewer (two for the emergency text).

## What to look at

- `docs/aibc/language/strings-review.csv`: every string with Bangla and English. Fill `reviewer_ok (y/n)` and, for each `n`, `better_wording`. Regenerate with the command in `docs/aibc/language/signoff.md`.
- Emergency guidance (`src/lib/emergency.ts`, strings it uses): second reviewer, plus someone who knows emergency numbers.
- A scored sample of AI reply drafts and routing citations: use the evaluation-example routes under `/api/v1/admin/ai/` (no admin screen for them exists yet) or `docs/aibc/pilot/ai-real-use.md` for how examples are collected with consent; score clarity, correctness, tone, and whether a claim is invented.
- Simple-language texts: the pages that offer simple language mode.

## What a pass looks like

- Every row of the sheet has `y`, or a better wording that a developer applies and the reviewer re-checks.
- Reply drafts: the reviewer scores each on a scale written down first; the result is the measured number, however low.

## What to write back

- Reviewer name or initials as they wish, date, number of strings checked and number changed, scores. The log table is in `docs/aibc/language/signoff.md`.

## Already checked by machine

- Automatic language tests (mixed scripts, digits, formal verb forms, long sentences, missing keys) pass in `npm test` (2026-12-06, working tree). They cannot judge whether a sentence is natural.

Nothing on this page is a sign-off. Leave the register empty until the person has done the check.
