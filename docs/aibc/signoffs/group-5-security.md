# Group 5: Independent security test

Checklist to hand to the reviewer. Rows to fill: `docs/aibc/signoffs.md`, IDs `5.1` onward. A real, independent tester. The earlier self-review is not a substitute.

**Who:** An independent security tester chosen by the team, with written authorisation from the system owner.

## What to look at

- `docs/aibc/pilot/pentest.md`: the brief, scope, rules of engagement and checklist (access control, PostgREST, auth, input, CSRF, uploads, business logic, AI).
- `docs/aibc/security-review.md` and `docs/security.md`: the team's own review and its known limits.
- The pentest tracker API (`/api/v1/admin/pentest`) for findings and retest; there is no admin screen for it yet.

## What a pass looks like

- A written report. Every high and critical finding is fixed and retested on the fixed build, or listed as accepted with a reason from the owner.
- The test ran against staging with test accounts only, never real citizen data.

## What to write back

- Tester or firm, date range, scope as agreed, number of findings by severity, fixed and retested counts, where the report is kept.

## Already checked by machine

- Dependency audit (high and above) passes in `npm run check:release` (2026-12-06). That is not a penetration test.

Nothing on this page is a sign-off. Leave the register empty until the person has done the check.
