# Sign-offs and outside actions register

This is the one list of things that **no code can do**: accounts, keys, reviews, real people with real devices, decisions and facts only the team holds. It exists because judges score evidence and safeguards, and these are the pieces of evidence nobody can build for you.

**Rules**

- The columns *owner*, *what was checked*, *date* and *result* are filled **only by the person who did the item**, or by a builder writing down what that person told them. A builder never writes a name, a date, a review, a sign-off, a key or a result on their own.
- An empty row means **not done**. The pitch, the trust page and the webbook must say so plainly (see "While a row is empty" below).
- A result is one of: `pass`, `pass with changes (say which)`, `fail (say why)`, `decided: on`, `decided: off`, `not applicable (say why)`.
- Never put a key, token, password or personal data in this file. Write "stored in the host's secret settings" instead.
- A webbook chip moves to Built only when the matching row here is filled (`.claude/webbook-source/README.md`).

One checklist per group (what to look at, where, what a pass looks like) lives in `docs/aibc/signoffs/`. Hand the checklist to the reviewer.

## Groups

| Group | Subject | Checklist |
|---|---|---|
| 1 | Provider accounts, keys and cost caps | [`signoffs/group-1-providers.md`](signoffs/group-1-providers.md) |
| 2 | Counsel review | [`signoffs/group-2-counsel.md`](signoffs/group-2-counsel.md) |
| 3 | Native Bangla review | [`signoffs/group-3-bangla.md`](signoffs/group-3-bangla.md) |
| 4 | People and devices for real checks | [`signoffs/group-4-devices.md`](signoffs/group-4-devices.md) |
| 5 | Independent security test | [`signoffs/group-5-security.md`](signoffs/group-5-security.md) |
| 6 | Switch decisions | [`signoffs/group-6-switches.md`](signoffs/group-6-switches.md) |
| 7 | Facts only the team holds | [`signoffs/group-7-team-facts.md`](signoffs/group-7-team-facts.md) |
| 8 | Staging and judge address | [`signoffs/group-8-staging.md`](signoffs/group-8-staging.md) |

## Register

| ID | Group | Item | Owner | What was checked | Date | Result |
|---|---|---|---|---|---|---|
| 1.1 | 1 | Email provider account, sending address and monthly cost cap | | | | |
| 1.2 | 1 | Web push keys (VAPID pair) created and set on the server | | | | |
| 1.3 | 1 | SMS provider contract, sender ID or short code, price per segment, approved message templates, cost cap | | | | |
| 1.4 | 1 | WhatsApp Business account, verified number, approved message templates, price per message, cost cap | | | | |
| 1.5 | 1 | Speech provider for the server voice (read-aloud) with a chosen Bangla voice, and cost cap | | | | |
| 1.6 | 1 | Embeddings provider key (duplicate finder and retrieval) | | | | |
| 1.7 | 1 | Model key and spend cap for the scheduled real-model quality run | | | | |
| 1.8 | 1 | Scheduler secret (CRON_SECRET) set in the host and in the repository, and the decision on the cost switch SCHEDULES_ON | | | | |
| 2.1 | 2 | Privacy notice draft | | | | |
| 2.2 | 2 | Terms draft | | | | |
| 2.3 | 2 | Privacy impact assessment draft | | | | |
| 2.4 | 2 | Every retention period still marked 'proposed' (civic record after the reporter leaves, audit logs, staged ingestion records, photos of open reports) | | | | |
| 2.5 | 2 | Consent wording (including phone numbers and AI evaluation examples) and volunteer conduct rules | | | | |
| 2.6 | 2 | Open-data licence (a placeholder today) | | | | |
| 2.7 | 2 | Right to Information deadlines and wording | | | | |
| 2.8 | 2 | How long evidence video is kept | | | | |
| 2.9 | 2 | Provider region and transfer of redacted report text abroad | | | | |
| 2.10 | 2 | Age policy and handling of reports about minors | | | | |
| 3.1 | 3 | Interface wording (every string in the review sheet) | | | | |
| 3.2 | 3 | Emergency-path text (needs a second reviewer) | | | | |
| 3.3 | 3 | A scored sample of AI reply drafts | | | | |
| 3.4 | 3 | A scored sample of routing citations | | | | |
| 3.5 | 3 | Simple-language texts | | | | |
| 4.1 | 4 | Screen reader on phones (TalkBack and VoiceOver) through the main flows | | | | |
| 4.2 | 4 | Bangla conjunct letters on a cheap old Android phone | | | | |
| 4.3 | 4 | Bangla speech accuracy: report by voice and read-aloud on real phones, different people and places | | | | |
| 4.4 | 4 | A real staff session on the live site (queue, live refresh, approval) | | | | |
| 5.1 | 5 | Tester chosen, written authorisation and safe-harbour sentence given, scope agreed | | | | |
| 5.2 | 5 | Test of the public API and the AI endpoints carried out | | | | |
| 5.3 | 5 | Findings fixed and retested; report kept | | | | |
| 6.1 | 6 | Switch decision, judging deployment: Group r11: support threshold, surveys, consultations, community priorities, commitments, polls and office tools, dark theme | | | | |
| 6.2 | 6 | Switch decision, real launch: Group r11: support threshold, surveys, consultations, community priorities, commitments, polls and office tools, dark theme | | | | |
| 6.3 | 6 | Switch decision, judging deployment: Group r2: budgeting, budget information, MP records, open data, assisted reporting | | | | |
| 6.4 | 6 | Switch decision, real launch: Group r2: budgeting, budget information, MP records, open data, assisted reporting | | | | |
| 6.5 | 6 | Switch decision, judging deployment: The Dadu helper (text, AI answers, voice) | | | | |
| 6.6 | 6 | Switch decision, real launch: The Dadu helper (text, AI answers, voice) | | | | |
| 6.7 | 6 | Switch decision, judging deployment: Message channels with area alerts | | | | |
| 6.8 | 6 | Switch decision, real launch: Message channels with area alerts | | | | |
| 6.9 | 6 | Switch decision, judging deployment: The standard open feed | | | | |
| 6.10 | 6 | Switch decision, real launch: The standard open feed | | | | |
| 6.11 | 6 | Switch decision, judging deployment: Two-step sign-in enforcement (MFA) | | | | |
| 6.12 | 6 | Switch decision, real launch: Two-step sign-in enforcement (MFA) | | | | |
| 6.13 | 6 | Switch decision, judging deployment: One-click demo logins | | | | |
| 6.14 | 6 | Switch decision, real launch: One-click demo logins | | | | |
| 7.1 | 7 | How MP records are entered, and whether the official sources may be reused | | | | |
| 7.2 | 7 | Team roles (docs/aibc/team.md filled by the team) | | | | |
| 7.3 | 7 | Collaborator record (docs/aibc/collaborators.md filled by the team) | | | | |
| 7.4 | 7 | Statistics with sources for the scale of the problem | | | | |
| 7.5 | 7 | Interview or survey evidence (who, when, how many, consent) | | | | |
| 7.6 | 7 | Which country to show as the second country | | | | |
| 7.7 | 7 | Whether any agency will accept signed receipts | | | | |
| 7.8 | 7 | Whether a real pilot with an office can happen (office, verified representative, tester group, named owners) | | | | |
| 7.9 | 7 | AI usage record completed by the team (editor, other tools, build prompts) | | | | |
| 8.1 | 8 | Paused staging deployment resumed (WP 0.1) | | | | |
| 8.2 | 8 | The one address judges will use confirmed | | | | |
| 8.3 | 8 | What is switched on at that address written down and matches group 6 | | | | |

## While a row is empty: what the pitch and the trust page say

Use these plain lines (or shorter ones that say the same). Do not soften them.

| Group | Line to use while rows are empty |
|---|---|
| 1 | "Email, push, SMS and WhatsApp messages are built and tested with fake providers; no real provider account is connected yet, so nothing is sent to citizens." (Replace per channel as accounts are connected.) |
| 2 | "Our privacy notice, terms and retention periods are drafts. A lawyer has not reviewed them yet." |
| 3 | "The Bangla wording is checked by automatic tests, not yet by a native-speaker reviewer." |
| 4 | "Screen-reader, old-phone and Bangla-speech checks with real people have not been done yet. Automatic accessibility checks pass." |
| 5 | "No independent security test has been done. We ran our own review." |
| 6 | "These features exist in the code but are switched off at the judging address: (list from the decisions)." |
| 7 | "Team, collaborator, statistics and interview evidence are not in this submission yet." (Never replace this with an estimate.) |
| 8 | "The judging address is: (confirmed address), or: the staging site is not available." |

## Observations by builders (not sign-offs)

These are facts a builder saw. They do not fill any row above.

- Staging address check, 2026-12-06 (builder, from a command-line request): `https://jonokotha.vercel.app/api/health` answered HTTP 503 `DEPLOYMENT_PAUSED`. Group 8 stays empty until the account owner resumes the deployment and the team confirms the address.
- Checks that need no person and have been run are named in each checklist under "Already checked by machine", with the date they were run.
