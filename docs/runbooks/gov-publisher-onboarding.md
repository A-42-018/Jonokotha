# Onboarding a government publisher (NT-G2)

Who this is for: an administrator who gives an office of a government body the right to post notices. Nothing here is automatic and there is no self sign-up. The code and the database enforce the steps; this page tells people what to do around them.

Written without access to a running system: the steps describe what migration 0303 and the routes do; the migration was applied to the production database on 2026-12-11, but the steps have not been tried there.

## The rules in one place

- **Invitation only.** An administrator invites by email address. The address must be on one of the body's `official_domains` (the domain itself or a subdomain). If it is not, the invitation needs a recorded reason (10 characters or more) and the exception stays visible in the audit log.
- **The body must be verified first** (see `docs/runbooks/office-holder-update.md` for the two-person rule on bodies).
- **Three roles.** `viewer` reads. `editor` also drafts and submits. `approver` also returns, publishes, withdraws and corrects. Who may do what is the table `gov_permissions`, mirrored as `GOV_PERMISSIONS` in `src/lib/auth.ts`.
- **A member must be a staff account.** A new account starts as a citizen. After the person accepts, an administrator changes the account to staff in the accounts screen, and only then can the membership be verified.
- **Two administrators.** The administrator who invites cannot be the one who verifies. Nobody verifies their own account.
- **Ministries and their divisions need a second signature.** The first verification leaves the member pending; a second administrator (not the first signer) verifies again with a short note, and then the member is active.
- **Publishing, withdrawing and correcting need a two-step sign-in (TOTP)** while the setting `gov_publish_requires_mfa` is true. It is true by default. Drafting and submitting do not need it. The publisher screens send the person to `/mfa` first.
- **No inheritance.** A ministry account does not speak for its departments. Each body gets its own members.

## Steps

1. **Check the body.** It must be `verified` in `/admin/gov`. Note its official domains; add the real ones from the official site if they are missing (a body edit sends it back to draft, so a second person verifies again).
2. **Check the person outside the app, before inviting.** Pick one and keep the proof where your team keeps official records:
   - an official letter on the office's letterhead naming the person and the role, or
   - a call back to the number printed on the office's **official website** (never a number given by the person), or
   - meeting in person with an office ID.
   Never rely on the email alone.
3. **Invite.** `POST /api/v1/admin/gov/members` with `{body, email, role}` (and `exception_reason` only if the address is not on an official domain). The answer holds `invite_token` once. Hand it to the person through the channel you just checked (not by a forwarded message). Tokens last 14 days and work once.
4. **The person accepts.** They sign in with the invited address (it must be confirmed) and call `POST /api/v1/gov-invitations/accept` with the token. They become a **pending** member. A screen for this comes with the publisher workspace (NT-M2); until then an administrator or developer helps with the call.
5. **Make the account a staff account** (administrator, accounts screen). Without it, step 6 is refused (`not_staff`).
6. **A different administrator verifies.** `POST /api/v1/admin/gov/members/{id}/verify` with `{method, note}`: `method` is `official_letter`, `callback`, `in_person` or `other_documented`; the note says what was checked (10 characters or more, for example the date and who was called). For a ministry or a division, a second administrator repeats the call with `{note}` only.
7. **TOTP.** The new publisher opens `/mfa` and enrols an authenticator app. Check that `GET /api/v1/office/gov/me` shows `mfa_ok: true` after the sign-in with the code.
8. **Self-publish (optional, rare).** If a body is trusted to publish without a second approver, `POST /api/v1/admin/gov/bodies/{slug}/self-publish` with `{value: true, reason}`. A different administrator than the creator of the body entry must do it. Switching it off needs no reason.

## Suspending and removing

- **Suspend** at once when a phone is lost, a person moves, or an account looks misused: `POST /api/v1/admin/gov/members/{id}/status` with `{status: "suspended", reason}`. Their access stops immediately.
- **Reinstate** needs a different administrator than the one who suspended.
- **Remove** when the person leaves. A removed person is invited again if they return.
- A person whose platform role stops being staff loses access automatically (the database checks it on every call).

## What is recorded

Every step writes to the audit log (`gov_invitation.create`, `.accept`, `.revoke`, `gov_member.verify`, `.countersign`, `.suspend`, `.reinstate`, `.remove`, `gov_body.self_publish`). Invitations record only the email domain, never the full address, in the audit row. Verification notes are visible to administrators only; colleagues see names, roles and status.

## Not done here

- The screen for accepting an invitation and the publisher workspace (NT-M2).
- Sending the invitation by email (the token is handed over by a person, on purpose).
