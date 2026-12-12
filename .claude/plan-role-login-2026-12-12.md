# Plan: role-based sign-in and sign-up (2026-12-12)

Request: "There is no roles based login/sign up interface in our app. First research how the Bangladesh government websites handle this, then make a plan for our app."

## 1. What we have today (from the local code)

- One `/login` page for everybody: email and password (sign in / new account tabs), Google and Facebook, or an emailed code. `src/app/login/page.tsx`, `src/components/LoginForm.tsx`, `PasswordAuth.tsx`.
- Only a small hint when someone is sent from `/office` or `/admin`: an amber box "staff only" (`staff` / `admin` variants).
- A one-click demo login with six role buttons (`src/components/DemoLogin.tsx`), temporary and switched by `DEMO_LOGIN`.
- Roles exist in the database: platform role (`citizen`, `staff`, `moderator`, `admin`), office roles per constituency (`office_manager`, `case_officer`, `mp`, `agency_liaison`), and government publisher roles (`gov_members`). Two-step sign-in (`/mfa`) exists but enforcement is off.
- Invitations already exist as APIs: office invitations, platform invitations, government members (`/api/v1/office/invitations`, `/api/v1/admin/platform-invitations`, `/api/v1/invitations/accept`, `/api/v1/invitations/platform/accept`). There is no screen that tells a person "I am an MP / an office worker / an agency officer: where do I sign in or join?"
- Result: a staff member, an MP or an agency officer lands on the same citizen form, with a "new account" tab that would only make a citizen account.

## 2. What the Bangladesh government sites do (research, 12 December 2026)

Sources were limited. Official pages for the grievance system and the single sign-in system gave no login steps through search, so only the points marked "official" are firm. Everything else is secondary and should be checked on the live sites before we copy any detail.

| Site | What it does | Confidence |
|---|---|---|
| Election Commission NID services (services.nidw.gov.bd) | Two separate doors: **register** ("claim account": NID or form number plus date of birth, then an activation code to mobile or email) and **sign in** (user ID and password, then a one-time code). A later step uses the NID Wallet app with face check. Registration is for existing card holders. A separate path exists for people abroad (codes by email). | Official FAQ and claim page; later news items support it |
| National Portal (portal.gov.bd, many office sites) | Information portal. Registration is not applicable for the public. Office staff manage content through a separate back office. | Wikipedia and search summary |
| Grievance Redress System (grs.gov.bd, Cabinet Division with a2i) | Citizens submit complaints online to the right office. Three tiers of officers behind it: the officer in charge, the complaint resolution officer, the appeal officer, then the Cabinet Division cell. So **officers have their own roles and screens**, citizens have the complaint form. Login steps not found. | Official guideline PDFs; login details unverified |
| myGov (profile and single sign-on, standards at standards.mygov.bd) and Doptor SSO | Government plans one account that other services accept (single sign-on, NID/BRN/TIN/BIN check). Officer systems use their own single sign-on. | Secondary summaries |
| NBR e-Return (tax) | Mobile one-time code for sign-in; special email code path for people abroad. | News report |

Patterns worth copying (in our own words):
1. **Two clear doors at the front:** "I am a citizen" (register or sign in) and "I work in an office" (sign in only).
2. **Officers never self-register.** Their accounts come from an invitation or an administrator. The public register door makes citizen accounts only.
3. **A code after the password** for anything that matters (one-time code, then a second factor for powerful roles).
4. **An alternative route for people who cannot use the normal one** (abroad, no phone).
5. **Escalation tiers are visible** (officer, resolution officer, appeal): each tier sees only its own work.

What we should NOT copy: NID checks. We hold no agreement for NID data and the project's principle is to collect as little personal data as possible. A mobile or email code is enough for citizens.

## 3. Proposed design

### 3.1 Front door: one entry page, three doors (`/start`-style chooser at `/login`)
- Door 1, **Citizen**: sign in or create an account (today's form, kept as is). Optional phone code later.
- Door 2, **Office staff** (MP, office manager, case officer, agency liaison): sign in only, plus "I have an invitation" (paste the link or code). No "new account" tab.
- Door 3, **Platform team** (moderator, administrator): sign in only, with the two-step code shown as part of the form.
- Each door says in one plain sentence what the role can do (reuse the demo labels) and why there is no sign-up for staff ("accounts for offices come by invitation").
- Keep deep links: `/office` and `/admin` still send people to the matching door with the existing amber note.

### 3.2 Invitation sign-up (the "role-based sign-up")
- A page `/join/[token]` that reads the invitation (role, constituency or agency, who invited), asks the person to create or confirm their account, accepts the invitation through the existing `invitations/accept` and `invitations/platform/accept` APIs, then sends them to the right home screen.
- Invitation states shown clearly: valid, expired, already used, wrong account.
- Office managers invite from `/office/staff` (exists); administrators invite platform roles from `/admin` (exists). Check both screens show the link or send the email.

### 3.3 After sign-in: land in the right place
- Role-aware redirect: citizen to `/me`, office roles to `/office`, moderator to moderation, admin to `/admin`. A person with several roles gets a small "continue as" choice.
- A visible "Signed in as: role, area" chip in the header (reuse the trust-chip style).

### 3.4 Safety
- Two-step sign-in is part of doors 2 and 3 (enrolment screen exists as `/mfa`; turning enforcement on is a separate owner decision, see `docs/runbooks/mfa-launch.md`).
- No role can be chosen by the user. The role always comes from the database, never from the door they clicked.
- Rate limits and the existing audit log cover sign-in and invitation acceptance.
- Demo login stays off by default and is removed before real users (existing rule).

### 3.5 Honesty and language
- All new text in Bangla first and English, from the string tables. Mark Bangla wording as awaiting native review like the other new pages.
- No NID collection, no claim that accounts are "government verified".

## 4. Work packages (for building sessions, one at a time on separate files)

| # | Work | Files (main) | Done when |
|---|---|---|---|
| R1 | Three-door chooser on `/login`, copy and strings (bn, en) | `src/app/login/page.tsx`, new `src/components/login/RoleDoors.tsx`, `src/lib/strings` | Page shows three doors; staff and platform doors have no "new account" tab; checked at 375 and 1280 px, both languages |
| R2 | `/join/[token]` invitation sign-up page with all states | new `src/app/join/[token]/page.tsx`, `src/lib/invitations-*.ts` | Valid, expired, used and wrong-account states; accepts through existing APIs; tests |
| R3 | Role-aware redirect after sign-in, "continue as", header role chip | `src/app/auth/callback`, `src/proxy.ts`, `src/components/ui/TopNav.tsx` | Each demo role lands on its home; multi-role choice works; tests |
| R4 | Staff-side: check invitation send/copy-link on `/office/staff` and `/admin`; add "copy invitation link" if missing | `src/app/office/staff`, admin users page | A manager can invite and the invitee can complete R2 end to end on the local app |
| R5 | Two-step code inside doors 2 and 3 (flow polish only; enforcement stays off) | `src/app/mfa`, login components | Enrol and challenge work for MP and moderator demo accounts locally |
| R6 | Citizen phone-code option (later, needs an SMS provider; stays "coming soon" until then) | none yet | Not started; blocked by provider account |
| R7 | Docs and webbook: update the roles chapter and `docs/permission-matrix.md`; add the tester checklist | docs, `.claude/webbook-source` (coordinating session) | Docs match the screens |

Order: R1 and R2 first (they fix the visible gap), then R3, R4, R5. R1, R2, R3 touch different files, but R1 and R5 both touch login components, so run R5 after R1.

## 5. Needs the owner's decision
1. Are the three doors right, or should staff and platform be one "staff" door?
2. Should citizens also be able to sign in with a phone code later (needs an SMS provider and money)?
3. Do you want two-step enforcement for MP and moderator turned on before judging (it adds a step for the demo accounts)?

## 6. Not verified
- The research used web search only; official pages for GRS and myGov sign-in could not be read. Check them before quoting any detail to the judges.
- Nothing has been built yet.
