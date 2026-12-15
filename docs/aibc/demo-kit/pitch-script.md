# Three-minute pitch script

Target 3:00 at a calm pace (about 400 words). Left column is what to say; right is what is on screen. Every claim has a row in the evidence table below: if a row is not true on the day, cut the sentence. Never add a number that is not in the table.

| Time | Say | On screen |
|---|---|---|
| 0:00 | "Jonokotha lets a citizen in Bangladesh tell their MP about a local problem in Bangla, and follow it until something happens. The AI helps; people decide." | `/demo`, tour visible |
| 0:15 | "Here a citizen writes one line. The AI drafts the report. Personal details are removed first. The citizen checks it and presses send themselves." | `/report` (demo banner visible: "this is sample data") |
| 1:00 | "They get a reference. This page shows each step with a time, and no name or phone." | `/issue/JKD-2026-0103` |
| 1:30 | "The office sees a sorted queue. The helper suggests a summary and a reply, and drops any fact that is not in the report. A staff member edits and decides." | `/office` (demo sign-in, labelled) |
| 2:15 | "We measured it on 118 invented test cases: the draft picked the right category 96.6% of the time in one run and 95.8% in a second, against 61% for plain keywords. These are invented cases from one author, not real citizens, and the page says what we did not measure." | `/docs`, numbers and "not measured" list |
| 2:40 | "Citizens are free, forever. The office pays monthly, from three thousand taka for a union. Those are launch prices to test. No ads, no data sale, no party money." | `/pricing` |
| 2:50 | "No pilot office yet. That is our next step." | `/for-offices` |

## Evidence table: every claim and where it lives

| Claim in the script | Evidence (file or page) |
|---|---|
| Citizen writes in Bangla, AI drafts, citizen sends | `/report`, `src/lib/ai/prompts/index.ts`, `docs/aibc/ethics.md` |
| Personal details removed first | `src/lib/pii.ts`, `docs/aibc/data-sovereignty.md`, `/docs` |
| Reference and public status steps with no name or phone | `/issue/JKD-2026-0103`, `docs/aibc/data-sovereignty.md` |
| Office queue, summary and reply draft | `/office`, `src/lib/ai/copilot.ts` |
| Facts not in the report are dropped | `src/lib/ai/support-check.ts`, `docs/aibc/eval-results.md` |
| 96.6% (114/118, 16 Nov) and 95.8% (113/118, 11 Dec) against 61.0% (72/118) category accuracy | `docs/aibc/eval-results.md`, `/docs` |
| Synthetic cases, one author, not real citizens | `docs/aibc/eval-results.md` (Limitations), `/docs` |
| What is real, demo, planned | `docs/aibc/demo-kit/README.md`, `/demo`, `src/lib/capability.ts` |
| No pilot office yet | `docs/aibc/pilot/pilot-plan.md` |
| Citizens free; office plans from BDT 3,000 a month, launch price to test; no ads, no data sale, no party money | `docs/business/pricing.md`, `docs/business/business-model.md`, `/pricing` |
| Reviews not done (counsel, native Bangla, security, screen reader) | `docs/aibc/signoffs.md` |

## Do not say
- Any user, partner, MP, office, institution or ministry name that is not in the repository.
- "Safe", "secure", "compliant", "tamper-proof", "blockchain", or any claim that a review happened.
- Any figure for revenue, users, time saved or reach, or any price without "launch price, to test".
- That SMS or WhatsApp reporting works. It is planned.
