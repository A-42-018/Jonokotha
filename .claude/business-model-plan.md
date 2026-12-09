> **Replaced on 2026-12-09 by `.claude/master-plan-final-round.md`.** Kept as history only; do not work from this file.

# Business-first implementation plan (2026-12-09)

Built from the user's two plans (`E:\Hackathon\Research\Jonokotha Commercial Business Plan.pdf` and `jonokotha-improvement-plan.csv`), the review in `.claude/plan-review-2026-12-09.md`, and the code. Runs together with the 425 sprint (`.claude/score-425-plan.md`).

## 0. Why the mentor is right

Our own files have no business model:
- `docs/aibc/demo-kit/qa.md` line 15: "Who pays? Not decided, and we have no price or revenue figure... Do not quote a number."
- `docs/aibc/pilot/cost-model.md` points to `docs/aibc/business.md` (the cost model, M.5). That file was never written.
- The pitch script forbids any figure for cost, revenue or users.
- Pilot tooling exists (`/admin/pilot`: sites, budget vs actual, KPI baselines; `ai_runs.cost_usd` logged per AI call), but no office is signed up and no plan or price exists in the product.

So the plan must make the model (1) decided, (2) written, (3) visible and working in the product, (4) backed by at least one outside signal (a letter of intent or a pilot).

## 1. The business model (proposed)

Defaults follow the CSV's rules. Prices are the CSV's "to test" launch prices; the user can change any of them.

| Block | Content |
|---|---|
| Who uses it, free | Citizens, forever. Rules: no ads, no data sale, no party money |
| Who pays | Public offices: Union Parishad, Pourashava and Upazila, MP constituency office (paid centrally from a public or programme budget, never by the MP personally), City Corporation, utilities (water, power). Donors fund pilots and rural roll-out |
| What they buy | A triaged, audited complaint desk with an AI copilot, public proof of work, and Bangla-first reach to every citizen |
| Flagship ("Needs-to-Proof") | AI finds what an area needs (themes with sources), the office commits and acts (projects, commitments), photos prove the fix (before and after, results page). Only the paid plans get the full loop |
| Plans (BDT per month, launch price to test) | Union Parishad 3,000 · Pourashava / Upazila 15,000 · MP office 20,000 · City Corporation 150,000 to 300,000 · Utility: to decide |
| What each plan unlocks | Core desk for all plans; Release 1.1 modules (consultations, commitments, priorities, surveys) from Pourashava up; Release 2 modules (budget, participatory budgeting, projects, RTI, open data, MP records) for MP office and City Corporation. Uses the feature switches that already exist |
| Add-ons | Setup fee, staff training, SMS and WhatsApp per message, paid surveys, print kits (QR posters, area report cards), API / MCP integration |
| Grants | Donor-funded pilots and district roll-outs (one-off implementation fee) |
| Costs | Hosting, database, AI per report (measured from `ai_runs.cost_usd`), speech, SMS, support staff time. Unit economics computed per plan |
| How we sell | Free 3-month pilot, then the office's plan. Case study from the pilot, then tenders on e-GP. Donor programmes. One utility partner |
| Not doing | Data sale, money from candidates or parties, collecting taxes and fees (bKash, Nagad) for now, private-sector white-label (later discovery only) |

## 2. Work packages, ranked by impact on "no business model"

### P0: the model exists and is visible (start now, done by 13 December)

**BM-8. Live site and modules on (ops)**
- Unpausing the site and pushing the code: the user handles these (2026-12-09).
- One session smoke-tests every flagged page (Release 1.1 and 2, channels, Dadu) against the live database (all 69 migrations are applied), fixes what breaks, lists which switches to turn on.
- Done when: the public address answers, each module page loads with real data or an honest empty state, the switch list is set on Vercel.

**BM-1. Business model pack (documents, no code)**
- `docs/business/business-model.md` (one-page canvas, the table above), `pricing.md` (plans mapped to the real modules and switches), `unit-economics.md` (AI cost per report from logged runs and the 118-case eval, hosting and database quotes, SMS rates; cost per office per month; margin per plan; number of offices to break even; every number with its source), `go-to-market.md` (pilot to case study to e-GP tender; donor path; utility path; first 10 targets by type, no names invented), `projection.md` (3 years, every line marked as an assumption), `risks.md`.
- Write the missing `docs/aibc/business.md` (M.5) so `cost-model.md` stops pointing at nothing.
- Update `docs/aibc/demo-kit/qa.md` ("Who pays?") and `pitch-script.md` to the new model.
- Business plan PDF v2: same structure as the user's PDF, facts corrected (69 migrations, 150 unit test files, MFA built, Realtime not live), the two overclaims removed, the data-sale and candidate streams replaced by the CSV rules.
- Needs the user: final prices, who funds us today, company or trade licence status.

**BM-4. Public sales pages (Bangla first, English)**
- `/pricing`: the plans, what each includes, add-ons, "citizens always free", "launch price, to be tested".
- `/for-offices`: value per buyer type, the Needs-to-Proof story, link to `/demo`, a time-saved estimator that uses only the visitor's own inputs and shows its assumptions, and a "request a pilot" form (stored with consent, audited, listed for admins).
- `/funding` ("Who funds us"): current funding as the user states it, and the three neutrality rules.
- Links from the footer and the office pages. Lazy-load anything heavy (first-load JS budget).

**BM-2. Plans and entitlements in the product**
- Migration: `plans`, `plan_features`, `office_subscriptions` (per constituency office: plan, status trial / active / paused, period, price snapshot, audited).
- Function `office_has_feature(constituency, feature)`; paid modules check it on the server, on top of the global switches.
- `/admin/plans`: assign a plan, start a trial, pause (with reason, audited). Office "Your plan" panel: plan, what is included, trial end.
- No payment collection: invoices are paid by bank transfer or through e-GP.
- Tests: unit, RLS coverage list, a db test (runs when a database is available).

**BM-3. Usage metering and monthly statement**
- Per office per month: reports received and handled, AI runs and cost (`ai_runs`), SMS and WhatsApp segments and cost (channels), storage.
- `/office/plan/statement`: printable pro-forma statement (reuse the print pages), clearly not a tax invoice.
- Extend `/admin/pilot` with cost per office and margin against the plan price.
- This turns unit economics into live numbers once a pilot runs.

### P1: proof and add-on revenue (16 to 22 December)

**BM-5. Proof pages**
- `/results`: resolved public cases with before and after photos; honest empty state until real cases exist.
- Impact counter on home, shown only above the privacy threshold.
- Area report card (printable, paid plans) and QR poster per area (print kit; reuse QR generator and print pages).

**BM-6. SMS live and multi-channel announcements**
- With the user's SMS gateway account: switch on channels, send office announcements to SMS, WhatsApp and the app at once, each message metered into BM-3. WhatsApp only after Meta business verification.

**BM-7. Pilot kit**
- Letter of intent and pilot agreement templates (Bangla and English), one-page offer per buyer type, pilot-to-plan conversion terms, update `docs/aibc/pilot/onboarding-training.md`.

**BM-9. Congress Day pitch (26 December)**
- Business slides: problem, customer, plans and prices, unit economics, go-to-market, traction (true numbers only: pilots, letters of intent), the ask. Update Q&A and rehearsal script. Rehearse twice.

### Outside actions (the team; start today, they take longest)
1. **Get 1 to 3 letters of intent or a free pilot** from a Union Parishad, Pourashava, MP office, NGO or utility. One signed letter changes the mentor's view more than any page.
2. Decide prices (defaults above) and give the facts for "Who funds us".
3. Company or trade licence status (needed for invoices and e-GP).
4. SMS gateway account; start Meta WhatsApp business verification.
5. After the final: e-GP registration, legal review, a utility contact.

### P2: after the final (from both plans)
Real pilots and KPI baselines, shared rate limiter, malware scanner, pentest, MFA switched on, security and accessibility certificates, flood and cyclone mode, phone line, live Q&A for meetings, Bangla scanning of paper complaints, budget linked to projects, paid surveys, "is it fixed?" reminder, private-sector discovery interviews. Payments (bKash, Nagad) stay parked.

## 3. Rules for these sessions

Same as `.claude/score-425-plan.md` section 0, plus:
- Honest numbers only: prices say "launch price, to test"; no customer, logo, user count or revenue that does not exist; projections say "assumption".
- Migration numbers reserved: BM-2 0140 to 0142, BM-3 0143 to 0144, BM-4 0145 (pilot requests), BM-5 0146, BM-6 0147.
- One owner per shared file across both plans: `src/lib/strings/index.ts` is owned by BM-4 (WP D of the 425 plan hands its line to BM-4 or the PM); root `package.json` by WP 0; `docs/aibc/build-provenance.md` by WP S; `src/app/admin/pilot` by BM-3.
- Never name other platforms in the product, docs or pitch.

## 4. Schedule (both plans)

| Date | Business track | 425 track |
|---|---|---|
| 9 to 10 Dec | BM-8 (with the user), BM-1, BM-4, BM-2 | WP 0, A, E, G |
| 10 to 12 Dec | BM-3 | B1, B2, C, D |
| 13 Dec | PM check and commits; push (user's yes); deploy | WP S, F |
| 14 Dec | Business pages live for the mentor | Fill and save the form |
| 15 Dec | Spare | Spare |
| 16 to 22 Dec | BM-5, BM-6, BM-7 | none |
| 22 to 25 Dec | BM-9 pitch, two rehearsals | none |
| 26 Dec | Congress Day | |

At most 6 sessions at once. If usage limits force a choice, the order is: BM-8, BM-1, BM-4, BM-2, BM-3, then the cheap 425 work (form-only, E, A, G, F, S), then the heavy 425 work (C, D, B1, B2), then P1.

Estimated session time for the business track: about 40 to 57 session-hours (BM-8 2 to 3, BM-1 4 to 6, BM-4 6 to 8, BM-2 6 to 9, BM-3 5 to 8, BM-5 6 to 8, BM-6 4 to 6, BM-7 2 to 3, BM-9 4 to 6). With the 425 track, about 90 to 130 session-hours in total over 17 days.

## 5. What the mentor will see by 14 December

1. A live site with the modules switched on.
2. A pricing page and a "for offices" page with a pilot request form.
3. Plans assigned per office in the admin, and a usage statement per office.
4. A business model pack with unit economics from measured costs.
5. (If the team gets it) a letter of intent from a real office.

## 6. Changes after reading the judging criteria (2026-12-09)

See `.claude/judging-criteria-2026-12-09.md`. Business Model is 20% of the final score and asks for **market validation** and **cross-border readiness**; the Pre-Judgment Score (425) is not a judging criterion. New items, all P0 unless marked:

- **J-1 Deliverables safe**: YouTube video 3 minutes or less with a thumbnail; no form edit that lowers a score. (Live site and GitHub push: the user handles these, 2026-12-09; not tracked here.)
- **J-2 Market validation**: 5 office-staff interviews and 10 to 20 citizen interviews or a short survey, written up in `problem.md` (removes its TODOs), plus the letters of intent from BM outside actions. This is the "evidence of demand" judges ask for.
- **J-3 Global readiness**: a country pack (real second-country config instead of the sample, for example a Bangla-speaking municipality outside Bangladesh or one other South Asian country; data and helplines left empty until sourced), English UI check, Open311 v2 (already built) shown in the deck, pricing in USD beside BDT.
- **J-4 Impact and ethics evidence**: KPI table with targets and how each is measured; bias write-up (accuracy per language and per category from the eval, what we do about gaps); one page of ethical safeguards with links to the code.
- **J-5 NRB and team**: fill `team.md` and `collaborators.md` (the NRB member's real role), shown on one slide.
- **J-6 Pitch deck** (with BM-9): investor-ready deck as PDF, one slide per criterion, every number with its source.

Priority if time runs short: J-1, BM-8, BM-1, J-2, BM-4, J-6, BM-2, J-4, J-3, J-5, BM-3, then the cheap 425 items, then the heavy 425 items (B1, B2, C, D).
