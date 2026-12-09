# Review of the two business plans (2026-12-09)

Reviewed by the project manager against the code in this folder (the only truth about Jonokotha).
Files reviewed (outside the repo): `E:\Hackathon\Research\Jonokotha Commercial Business Plan.pdf` (6 pages) and `E:\Hackathon\Research\jonokotha-improvement-plan.csv` (31 rows).
The CSV's "Idea from" column names other platforms; those names are not copied here (see `CLAUDE.md`).

## 1. Facts checked today

| Claim | What the code says (2026-12-09) |
|---|---|
| Live site paused | **True.** `https://jonokotha.vercel.app/` answers 503 DEPLOYMENT_PAUSED today |
| Built features are hidden | **True.** Release 1.1 and 2 screens (consultations, commitments, priorities, surveys, budget, budgeting, RTI, open data, MP records, regional, channels, Dadu) sit behind `NEXT_PUBLIC_FLAG_*` switches (`src/lib/flags.ts`, `flags-more.ts`); none is set in the local `.env` |
| SMS and WhatsApp not working | **Half true.** Sending code exists (`src/lib/channels/`: WhatsApp Cloud API, SMS, inbound signature check, cost per message, flag `NEXT_PUBLIC_FLAG_CHANNELS`). Missing: provider accounts, WhatsApp business verification, money for messages |
| PDF: 48+ migrations, 107 unit test files | **Out of date:** 69 migrations, 150 unit test files |
| PDF: MFA enrolment UI still to build | **Out of date:** two-step sign-in with recovery codes and an enforcement switch is built (WP 16); what is left is switching it on and testing with a real authenticator |
| PDF: shared rate limiter still to do | **True:** `src/lib/rate-limit.ts` is in-memory per server |
| PDF: malware scanning to configure | **True:** a fail-closed hook exists (`MALWARE_SCAN_URL` in `src/lib/media.ts`); no scanner is connected |
| PDF: Supabase Realtime in the stack | **Not live:** the bell polls once a minute; the realtime flag is "planned" |
| PDF: "already satisfies donors' strictest procurement criteria out of the box" | **Overclaim:** legal review, pentest and the privacy sign-offs (`docs/aibc/signoffs.md`) are not done |
| PDF: "rebranded in days" for housing societies, factories, campuses | **Overclaim:** the data model is built around constituencies, MPs, agencies and Bangla civic text; another vertical needs real changes |
| CSV: show confidence and sources on AI | **Mostly built:** support check on copilot summary and reply (WP 1), "how sure" gauge (WP 4), themes with source links (WP 11), reading check (WP 6) |
| CSV: ask "is it fixed?" later | **Partly built:** "did you get a real answer?" exists (WP 3); the timed reminder does not (no sender) |
| CSV: QR posters | **Parts exist:** QR generator and print pages (WP 2) |
| CSV: results page, solved counter | **Parts exist:** home scoreboard hides counts under 5; there are no real solved cases yet, so any counter must show the honest empty state |

## 2. Conflicts between the two plans (user decision)

1. **Data sale.** CSV rule: "no ads, no data sale". PDF 4.6 sells anonymised trend reports to telecoms, ISPs and brands. Recommendation: follow the CSV rule; keep open data free; at most paid custom reports for public bodies and researchers.
2. **Political money.** CSV rule: "no party money", MP office paid centrally. PDF 4.5 sells retainers to political candidates. Recommendation: follow the CSV rule; drop candidates.
3. **Payments (PDF 4.3).** Taxes and fees through bKash or Nagad need government integration and payment licensing; far from our mission. Recommendation: park.
4. **First revenue (PDF 4.1).** The PDF says private B2B is "immediate"; the CSV says offices and institutions pay. Recommendation: lead with public offices (the product we have); treat private verticals as later discovery.

## 3. What to do, and when

Two dates drive the order: the form closes **15 December** and the final round (Congress Day) is **26 December**.

### Now, beside the 425 sprint (by 15 Dec)
1. **Unpause the live site** (user in Vercel, or the PM through the Vercel connector with the user's yes). Also check which code version it serves; the latest work is only local.
2. **Switch on the built features**: one session smoke-tests each flagged page against the real database, then the user sets the flags on Vercel and redeploys.
3. **Fix the PDF**: update numbers, remove the overclaims and the conflicts above.

### Before Congress Day (16 to 26 Dec)
4. Results page (resolved public cases with before and after photos; honest empty state).
5. QR poster per area (reuse the QR generator and print pages).
6. "Who funds us" page and a price page (the user supplies the facts and prices).
7. SMS first, if the user gets a gateway account; WhatsApp only after business verification.
8. One friendly pilot conversation, so the pitch has a named first user.

### After the final (business)
Real pilots, legal review, e-GP registration, a utility partner, security and accessibility certificates, shared rate limiter, malware scanner, pentest, MFA switched on, flood and cyclone mode, phone line, live Q&A for meetings, Bangla OCR (try the model's image reading first), area report card, budget linked to projects, paid surveys, "is it fixed?" reminder.

## 4. Verdict

- The CSV is the better plan: practical, ordered, and its rules (free for citizens, no data sale, no party money) protect trust. Its top 3 items are right and two of them are cheap.
- The PDF is a good pitch document but needs a fact pass: old numbers, two overclaims, and three streams that break the CSV's own rules.
- Neither plan is in conflict with the 425 sprint, except for session time. Only items 1 to 3 should run before 15 December.
