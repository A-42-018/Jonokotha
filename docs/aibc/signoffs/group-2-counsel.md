# Group 2: Counsel review

Checklist to hand to the reviewer. Rows to fill: `docs/aibc/signoffs.md`, IDs `2.1` onward. Counsel means a Bangladeshi lawyer. Until a row is filled, the matching document stays an unreviewed draft and says so.

**Who:** A lawyer chosen by the team, plus the person who will own data protection.

## What to look at

- `docs/aibc/privacy-notice.md`, `docs/aibc/terms.md`, `docs/aibc/pia.md` (the open decisions in section 5).
- `docs/aibc/pilot/governance.md`: the counsel checklist, retention per data class, legal holds, residency map.
- `GET /api/v1/retention-policies` and the admin retention table: which periods are enforced by code and which are only proposed.
- Consent texts in `src/lib/strings/` (phone numbers, AI evaluation examples) and the volunteer conduct rules for assisted reporting (`docs/aibc/release2/open-items.md`).
- Open-data licence placeholder; Right to Information deadlines and wording (`docs/aibc/release2/open-items.md`).
- Evidence video: how long it is kept (`docs/aibc/pilot/governance.md`, retention rows).
- Report text redacted of phone, email and ID numbers goes to a model provider outside Bangladesh (`docs/aibc/data-sovereignty.md`).

## What a pass looks like

- The lawyer states, per document, 'acceptable', 'acceptable with these changes' or 'not acceptable', in writing.
- Changes are made, the document header says 'reviewed' with the date and name only after that, and the public retention view can then show counsel reviewed.

## What to write back

- Date, lawyer or firm, scope, advice in short, changes made, follow-up due: `docs/aibc/pilot/counsel-review.md` has the table. Mirror the result here.

## Already checked by machine

- Nothing. Law needs a person.

Nothing on this page is a sign-off. Leave the register empty until the person has done the check.
