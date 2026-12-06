# Explainable triage and shadow mode (WP 4)

What it is, what is real, what is planned. Everything here is a suggestion for the office to read. Nothing changes a case or its priority.

## Part 1: two gauges on the office case page (real, rules only)

- **How serious** (0 to 100): five visible parts add up: danger signal (up to 60), kind of problem (15), people affected (15), how long (10), service stopped or damage (10). Each part shows its points and the words or numbers found in the case. A level (low, normal, high, urgent) follows fixed thresholds (15, 35, 55).
- **How sure** (0 to 100): how much evidence the case carries: enough text, a known place, a photo, a clear kind, a known duration, a known head count. When the copilot has run, its own confidence can only lower this gauge, never raise it.
- **Withheld**: below 45 on "how sure" the level is not shown (the gauge is dashed, no number), with the reason. The office reads the case. A danger signal (an emergency phrase, or words such as live wire, collapse, dengue) is never withheld, even when the report is thin, and says so.
- No model call, no stored data: the gauges are computed when a staff member opens the case (`GET /api/v1/office/issues/{ref}/triage`, staff and admins only). Code: `src/lib/ai/triage.ts`, `src/lib/ai/triage-service.ts`, `src/components/office/TriagePanel.tsx` (shown inside the copilot panel).
- Word lists are drafts for the office team to review. They read Bangla and English, not Banglish; the eval shows that miss.

## Part 2: shadow mode (back-test, admin only)

- Page `/admin/shadow` (not yet in the admin side menu), API `GET/POST /api/v1/shadow/triage`.
- It runs the gauges silently on **closed** cases (resolved, closed, rejected, duplicate, out of jurisdiction) and stores the result in its own table `triage_shadow` (migration 0102). It writes nothing to `issues`, `issue_events`, referrals or notifications. The function `record_triage_shadow` is the only writer, admin only, audited.
- The office's real decision is the last priority a person set by hand, read **by the database from the audit log** (not supplied by the app). A case where nobody set a priority is counted as "no decision" and is not compared.
- Numbers (migration 0103): closed, checked, withheld, no decision, compared, exact match, within one step, a table of suggestion against office decision, and the biggest differences. With fewer than ten compared cases no percentage is shown.
- It is labelled on the page as a **back-test on past cases**. A match means similar, not correct. It says nothing about future cases. Today the product has no screen where staff set a priority, so on real data most cases will show "no decision" until WP 15 adds one. On demo data the comparison will be empty. That is the honest state.

## Checks

- Eval: `tests/ai/dataset.triage.v1.json` (30 invented cases, Bangla, English, Banglish; a development set the rules were tuned on, not a held-out result). Measured 2026-12-06: level exact 80.0%, within one step 96.0%, withheld or shown correctly 100%, danger never withheld 100%. Floors in `scripts/eval-gate.mjs`.
- Unit tests: `tests/unit/triage.test.ts`, `triage-panel.test.tsx`, `triage-shadow.test.ts` (shadow mode makes no write other than its own two functions). Database tests `tests/db/triage-shadow.test.ts` need Docker and a local Supabase.
