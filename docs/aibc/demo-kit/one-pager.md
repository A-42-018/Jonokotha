# Jonokotha (জনকথা): one page

**What it is.** A Bangla-first web app (installable PWA) where a citizen in Bangladesh describes a local problem in their own words, checks an AI-written draft, sends it, and follows it by reference number. The MP's office gets a sorted queue with an AI helper. **People decide, AI assists.**

**The problem.** Citizens have no clear way to reach their MP about a broken road or a dark street, and no way to see what happened next. Offices have no sorted queue. (Problem statement and its open fact gaps: `docs/aibc/problem.md`; we add no statistics that are not in that file.)

**How it works.** Citizen writes or speaks (`/report`) -> personal details are removed on the server -> AI drafts category, title and urgency -> citizen reviews and sends -> office queue (`/office`) with summary, missing information and reply draft, every fact in a draft checked against the report text -> status steps shown on a public page with no personal data (`/issue/...`).

**What is built (screens you can open).** Report form, case status page, office queue and case workspace, ideas, polls, consultations, area view, public measures (`/metrics`), technical evidence page (`/docs`).

**Measured, with limits** (`docs/aibc/eval-results.md`, 118 invented cases, one run each on 16 Nov and 11 Dec): intake category accuracy 96.6% (114/118) and 95.8% (113/118) against 61.0% for the keyword fallback; routing top-1 97.5% (115/118) against 64.4%; 0 of 118 drafts with an unsupported number; personal-detail removal found 10 of 10 planted items with 0 false alarms on 110 clean cases. Not measured: Bangla reviewer scores for replies, speech accuracy, anything about real citizens.

**Safety by design.** The database decides: row-level security on every table, audited state changes, no business logic in route handlers (`docs/architecture.md`, `docs/security.md`). AI output is a suggestion, never a decision (`docs/aibc/ethics.md`).

**Honest status.** No real pilot yet; no counsel, native-Bangla, security or screen-reader sign-off yet (`docs/aibc/signoffs.md`, all rows empty). SMS and WhatsApp reporting are planned, not connected.

**Try it in three minutes:** `/demo`.
