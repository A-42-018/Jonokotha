# Group 8: Staging and judge address

Checklist to hand to the reviewer. Rows to fill: `docs/aibc/signoffs.md`, IDs `8.1` onward. These decide whether anyone can open the product at all.

**Who:** The hosting account owner and the team lead.

## What to look at

- The hosting dashboard: the staging deployment is paused. It answered HTTP 503 `DEPLOYMENT_PAUSED` when a builder checked on 2026-12-06 (observation, not a sign-off).
- The README names the live address; make sure it is the address judges will use, or change it.
- `docs/runbooks/scheduling.md`: scheduled jobs and the cost switch; `docs/runbooks/demo-data.md`: sample data on staging.
- Group 6 decisions: what is on at that address.

## What a pass looks like

- `/api/health` answers 200; the Bangla home page loads; the golden path (sign in, report, reference id, public issue page, office queue, approval) works on that address.
- The team has written the one address in the README, the pitch and the video.

## What to write back

- Date, address (without any secret), who confirmed, what was switched on.

## Already checked by machine

- None. Needs the account owner.

Nothing on this page is a sign-off. Leave the register empty until the person has done the check.
