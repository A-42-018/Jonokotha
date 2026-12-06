# Group 6: Switch decisions

Checklist to hand to the reviewer. Rows to fill: `docs/aibc/signoffs.md`, IDs `6.1` onward. Each row is one decision, written as 'on' or 'off', for the judging deployment and separately for a real launch. Rows 6.1 to 6.14 come in pairs: judging first, then launch.

**Who:** The team (the owner of the product decides; a builder only writes it down).

## What to look at

- `.env.example` (feature switches), `src/lib/flags.ts`, `src/lib/flags-r2.ts`, `src/lib/flags-dadu.ts`, and the feature-switch API (`/api/v1/admin/feature-flags`); the admin screen for switches is planned (WP 16), not built.
- `docs/runbooks/feature-flags.md`: how to switch a feature off or relabel its data.
- `docs/aibc/release11/open-items.md` and `docs/aibc/release2/open-items.md`: what each group needs before it can honestly be on.
- MFA: `docs/api-v1.md` ('enforce_mfa') and `docs/security.md`. Demo logins: README section on one-click logins: they let anyone become staff; keep OFF for judging and real users unless the team decides otherwise and says so on screen.

## What a pass looks like

- A decision is written for every switch, and what is on at the judging address is the same as what row 8.3 says.
- Anything switched on shows its status honestly on screen (live, sample, demo or planned).
- The golden path still works with each group on and off (WP 13 runs this).

## What to write back

- Decision (on or off), date, who decided. Nothing else.

## Already checked by machine

- Defaults: every switch listed is off by default in the code (README, 'Also built, behind feature flags'). That is a fact about the code, not a decision.

Nothing on this page is a sign-off. Leave the register empty until the person has done the check.
