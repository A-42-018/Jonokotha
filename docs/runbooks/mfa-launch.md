# Two-step sign-in: the order for a real launch

Built in WP 16 (a), migration `0110_mfa_recovery_enforcement.sql`. What is real: recovery codes, the switch, the audit rows and the last-administrator guard are built and covered by tests that need a local Supabase (`tests/db/mfa-recovery.test.ts`); unit tests cover the screens. Not yet verified here: a run against a real Supabase project, and a real authenticator app on a real phone (WP 18, group 4 and 6).

## What the pieces do

- **Authenticator (TOTP)** is linked on `/mfa`. After the first link the screen shows 10 **recovery codes once**; only their SHA-256 hashes are stored (`mfa_recovery_codes`, no policies, no grants).
- **Using a recovery code** (`POST /api/v1/mfa/recovery`) burns that code and the rest of the set, and removes the person's old authenticator through the server's service role. It does **not** open a two-step session: the person links a new authenticator and makes a new set. It needs `SUPABASE_SERVICE_ROLE_KEY` on the server; without it the screen says recovery is not available.
- **The switch** is `app_settings.enforce_mfa`, changed on `/admin/security` (or `POST /api/v1/admin/mfa`). When on, MP, moderator and admin accounts need a two-step (aal2) session for `/office`, `/admin` and their APIs. Every change is audited with a reason.
- **The switch cannot strand everyone.** The database refuses to turn it on unless (1) the caller is in a two-step session, (2) the caller has unused recovery codes, (3) at least one active admin has a verified authenticator. While it is on, the last active admin who has a verified authenticator cannot be demoted or suspended (trigger `profiles_keep_usable_admin`).

## Order for launch (do not reorder)

1. **Mark the environment.** `update app_settings set value = '"production"' where key = 'environment';` (demo-data tools then refuse to run; see `demo-data.md`).
2. **Switch the demo login off.** Unset `DEMO_LOGIN` and `DEMO_PASSWORD` in the hosting settings and redeploy. Demo MP and moderator accounts have no authenticator, so they would be locked out by step 6 anyway.
3. **Remove the demo accounts.** The list is at the top of `supabase/seed/demo_users.sql` (`demo-*@jonokotha.test`). Check first: `select id, email from auth.users where email like 'demo-%@jonokotha.test';` then delete them as that file describes. Also run the demo-data reset while the environment is not yet production, or delete rows with `is_demo = true` as `demo-data.md` says. Never hand a demo account real data.
4. **Every real admin links an authenticator.** Each admin signs in, opens `/mfa`, links the app, and **saves the 10 recovery codes** (paper or a password manager; not the same phone). Moderators and MPs do the same when they are invited.
5. **Check the counts** on `/admin/security`: admins with an authenticator, and your own recovery codes left. At least two admins should have an authenticator before step 6, so one lost phone does not block the platform.
6. **Turn the switch on** on `/admin/security` with a short reason and the confirmation. If the screen says it is blocked, it names the missing piece (your two-step session, your recovery codes, or an admin with an authenticator).
7. **Check it works.** Sign out. Sign in as an admin: you are sent to `/mfa` and, after the code, back. Sign in as a staff office member with no MP role: not asked (only MP, moderator and admin accounts are).
8. **Write it down** in the sign-off register (`docs/aibc/signoffs.md`, group 6: enforcement on, demo accounts removed). Owner, date and result are filled by the people who did it, not by a script.

## A lost phone

1. The person opens `/mfa` and chooses "Lost your phone? Use a recovery code", types a code, then links a new authenticator and saves a new set.
2. No code left: another platform admin checks who the person is (a call, in person) and removes the factor in the Supabase dashboard (Authentication, Users, the user's MFA factors). The person links a new one.
3. The sole admin lost the phone and has no code: break-glass is the database. In the SQL editor run `update app_settings set value = 'false' where key = 'enforce_mfa';`, sign in with the password, link a new authenticator, make new codes, then turn the switch on again. This leaves an `app_settings` audit row; write the reason in the incident record (`docs/aibc/runbooks/incident-response.md`).

## What is not covered

- No SMS or email second step; only an authenticator app.
- The recovery use route is limited to 5 tries a minute per person and 10 per address; codes are 10 characters from a 32-letter alphabet. A security tester should try it (WP 18, group 5).
- If the server's service role key is missing, the recovery route refuses before it touches any code, so no code is burnt by a server that cannot finish the reset. If the key works for the code check but removing the old authenticator fails midway, the code is already used: the person asks a platform admin (lost-phone path 2).
