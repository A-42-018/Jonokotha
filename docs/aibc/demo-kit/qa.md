# Q&A sheet

Short answers a presenter can give. Each points to a file or page. If a question goes beyond the evidence, say "not measured" or "not done" rather than guess.

**Why AI at all?** Typing a clean, categorised report is the hard part for a citizen, and sorting a pile is the hard part for an office. AI drafts the form from free Bangla, English or Banglish text and gives staff a summary. It never sends or decides: the citizen presses send, staff decide (`docs/aibc/ethics.md`). On our 118 invented test cases the AI draft chose the right category 96.6% of the time (16 Nov) and 95.8% (11 Dec) against 61.0% for plain keywords (`docs/aibc/eval-results.md`). Caveat: synthetic text, one author, one run each.

**What about hallucination?** Four guards. (1) The model fills a fixed form through a forced tool call with a schema, and falls back to keywords if it fails (`src/lib/ai/`). (2) The citizen reviews and edits before sending. (3) Copilot replies are checked sentence by sentence: a number, date, place, phone or reference not found in the case is dropped (`src/lib/ai/support-check.ts`). (4) Insight notes with a number not in the data are dropped (`/docs`). Measured: 0 of 118 drafts had an unsupported number. Not measured: reply quality scored by a Bangla reviewer (`/docs`, "not measured").

**Privacy?** Phones, emails and ID-length numbers are removed before any model call, before storage and before embedding; recall 10/10 on planted items, 0 false alarms on 110 clean cases (`docs/aibc/eval-results.md`, `src/lib/pii.ts`). Names and addresses are NOT detected, and the form says so. Public pages read views that omit the reporter; photos lose their location data. Export, correction and deletion endpoints exist (`/api/v1/me/*`). Legal review is pending: the privacy impact assessment and notice are drafts (`docs/aibc/pia.md`). The database region is Sydney on the free tier, a trade-off written in `docs/aibc/data-sovereignty.md`.

**Bangla quality?** Intake accuracy by language: Bangla 95.5% (63/66), English 97.3% (36/37), Banglish 100% (15/15) on the invented set. The interface wording is a draft: **no native-Bangla review has been done** (`docs/aibc/signoffs.md`, group 3). Bangla speech accuracy is not measured; typing always works. A test checks that Bangla strings avoid formal office words and Latin digits (`tests/unit/language.test.ts`).

**Will anyone use it? (adoption)** Unknown today. No pilot office is signed up and no citizen has used it for a real report; the plan and its measures are in `docs/aibc/pilot/pilot-plan.md`. Design choices aimed at adoption: works on a basic phone in Bangla, voice or typing, installable, draft saved offline and sent when the network returns (`src/lib/offline-queue.ts`). SMS and WhatsApp reporting are planned, not connected.

**Who pays?** The public office that answers the reports, by the month: Union Parishad BDT 3,000, Pourashava or Upazila 15,000, MP office 20,000 (from a public or programme budget, never the MP's pocket), City Corporation 150,000 to 300,000. Citizens pay nothing. These are launch prices to test; nobody pays yet (`docs/business/pricing.md`).

**Is that enough to survive?** Not at first, and we say so. An office costs us about BDT 5 of AI per report plus support time, so each plan leaves a margin, but covering a small team takes about 50 offices. Today the team funds the work itself: no grants or sponsors yet, and no office pays. We plan for donor-funded pilots to carry the first years (`docs/business/unit-economics.md`, `projection.md`; every figure there is an assumption except published vendor prices).

**Why would an office pay?** One queue instead of calls and paper, replies drafted in plain Bangla, and public proof of what it fixed, with photos before and after. Whether offices will pay for that is the thing we still have to prove.

**Do you sell data or take political money?** No, to both. No ads, no data sale, no money from parties or candidates. A paying office cannot hide or change a report.

**Real versus planned?** Real: the screens in the tour, the database rules, the AI guards, the evaluation gate. Demo: the sample cases and the replay (labelled). Planned or not done: a real pilot, SMS and WhatsApp reporting, counsel and security reviews, native-Bangla review, screen-reader testing with people. Full table: `docs/aibc/demo-kit/README.md`; live view: `/docs`.

**What if the AI is down or wrong?** The form still works without AI (keyword fallback); the citizen can type everything; staff can ignore the copilot. Every state change is an audited transition, so a wrong AI suggestion leaves no automatic effect.

**Could an MP or staff member change the record silently?** Status changes are audited state-machine transitions shown on the public timeline (`docs/state-machine.md`, `docs/audit.md`). Each case's history is also hash-chained, so a changed or removed step can be detected (`docs/aibc/tamper-evident-history.md`). Limit: until someone outside publishes the daily fingerprint, the database owner is not covered. We do not use the word "blockchain".

**Does it work outside Bangladesh?** Not today. Country settings are one pack, and we drafted one for West Bengal in India, which shares the language. It cannot be switched on until emergency numbers and areas are sourced, the law is reviewed and a local organisation takes it on. A few Bangladesh-specific lines of code also have to move into the pack (`docs/global-readiness.md`). Public reports can be read in the Open311 standard.

**How do you know it is fair?** We only partly know. On invented test cases the AI draft is within two points between Bangla and English. The no-AI fallback is much weaker, worst for Banglish (40%) and for pollution and public-facility reports. Speech and dialects are not measured at all. The gaps and what we will do are written down (`docs/aibc/bias.md`).

**What will you measure in a pilot?** Whether citizens get an answer within the office's own goal, whether fixes can be seen, whether people who rarely type can report, and whether the office still uses it in week six. The targets were written before any data existed (`docs/aibc/impact.md`).
