# Two-step sign-in: the test to run before switching it on

For the person doing it. Needs a **staging** Supabase project (not production), one phone with an authenticator app (Google Authenticator, Microsoft Authenticator or Aegis) and about 30 minutes. Fill the last column with what really happened.

## What is already checked, and what is not

| Checked by automated tests | Not checked by anyone yet |
|---|---|
| Recovery codes, the switch, its refusals and the last-administrator guard in the database (`tests/db/mfa-recovery.test.ts`, run on 11 December 2026 against a local Postgres stand-in, not a real Supabase) | Linking a real authenticator app |
| The screens, with a fake server (unit tests) | Signing in with a code, losing the phone, the redirect to `/mfa` on a real deployment |

## Before

1. Staging has all migrations applied and `SUPABASE_SERVICE_ROLE_KEY` set on the server.
2. In the Supabase dashboard, Authentication, multi-factor: the authenticator app (TOTP) method is on.
3. Two test accounts with the admin role (A and B) and one office staff account without the MP role (S).

## Steps

| # | Do this | Expect | Result |
|---|---|---|---|
| 1 | Sign in as A, open `/mfa`, scan the code with the phone, type the six digits | Linked; ten recovery codes shown once | |
| 2 | Save the codes, reload `/mfa` | The codes are not shown again | |
| 3 | Sign out and sign in as A (the switch is still off) | `/admin` opens without asking for a code | |
| 4 | Open `/admin/security` as B (no authenticator) and try to turn the switch on | Refused, and the screen says what is missing | |
| 5 | As A, in a two-step session, turn it on with a reason | On | |
| 6 | Sign out, sign in as A | Sent to `/mfa`; after the code, back to the page you wanted | |
| 7 | Type a wrong code | Refused | |
| 8 | Sign in as S | Not asked for a code | |
| 9 | Sign in as B | Sent to `/mfa` to set one up; no admin page opens without it | |
| 10 | As A, choose "Lost your phone?", type one recovery code | Old authenticator removed; asked to link a new one | |
| 11 | Type the same recovery code again | Refused | |
| 12 | Link the phone again and save the new codes | New set of ten; the old ones no longer work | |
| 13 | With A the only admin who has an authenticator, try to remove A's admin role | Refused | |
| 14 | Turn the switch off with a reason | Off; the audit log shows both changes | |

If any row differs from "Expect", do not switch it on in production; note what you saw.

## After

Production follows `mfa-launch.md`, in that order. Switching it on is the team's decision.
