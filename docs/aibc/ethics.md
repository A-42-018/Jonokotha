# Ethical safeguards (DRAFT, written from the repository)

Required by the submission guide (masterplan §2.4, §2.8.5). Each safeguard says what is in the code, how it is checked, and what is **not** done or **not measured**. Counsel and native-Bangla review of the wording are open (`docs/aibc/pilot/counsel-review.md`).

One-page version with the code for each promise: `docs/aibc/safeguards.md`. Measured gaps by language and category: `docs/aibc/bias.md`. What we will measure about the effect on people: `docs/aibc/impact.md`.

## 1. People decide, AI assists

| Safeguard | Where | Check |
|---|---|---|
| No AI output changes a case, contacts an agency or reaches a citizen without a person | `docs/aibc/ai-architecture.md`; AI output is a draft or a pending `ai_suggestions` row that staff accept, edit or dismiss | RLS and API tests; the decision is logged |
| The citizen reviews the AI draft before sending; typing always works | `src/components/ReportForm.tsx` (AI-filled fields are labelled) | Playwright golden path (`tests/e2e/golden.spec.ts`) |
| Forced tool call, schema-validated output, typed fallback, every run logged | `src/lib/ai/run.ts`, table `ai_runs` | Unit tests; `ai_runs` records user and request id |
| Things the AI is never used for: rejecting reports, ranking citizens, inferring political opinion, judging credibility, identifying people from images, eligibility decisions | masterplan §2.8.5 | No such feature exists in the code; this is a design rule, not a test |

## 2. Privacy and data minimisation

- Phone numbers, emails and ID-length numbers are redacted before any model call and before storage (`src/lib/pii.ts`). Recall on the synthetic set is 10 of 10 with 0 false positives on 110 clean cases (`docs/aibc/eval-results.md`). **Names and street addresses are not detected**; citizens are told not to type them.
- Public pages read only views with explicit column lists; no reporter id, staff id, contact data or exact coordinate (`docs/aibc/data-sovereignty.md`, `docs/permission-matrix.md`).
- Row-level security on every table, with a test that fails if a table lacks it (`tests/rls/`).
- Admin reads of private records leave an audit row; staff reads inside their own scope are **not** logged (open decision, `docs/aibc/pia.md` §5).
- Report text goes to a model provider outside Bangladesh (redacted text only). Whether that is acceptable is a counsel decision, **not yet made** (`docs/aibc/pia.md`).
- No training on citizen submissions. No use of citizen data for evaluation without consent (the consent switch and flow are specified in `docs/aibc/pilot/ai-real-use.md`; no real examples have been collected).

## 3. Bias, language and honesty about quality

- Bangla, English and Banglish are all in the evaluation set (66, 37 and 15 cases). On the keyword fallback, Banglish category accuracy is 40.0% against 66.7% for Bangla: **a known gap in the fallback**, reported rather than hidden (`docs/aibc/eval-results.md`).
- The evaluation data is 118 synthetic cases written by the team. It says nothing about field performance, and the document says so. Routing, copilot reply quality and speech accuracy on real speakers are **not measured**.
- Unequal performance between districts, dialects, ages and devices is **not tested**; the plan is in `docs/aibc/pilot/ai-real-use.md` and the device matrix `docs/aibc/pilot/device-matrix.md`.
- AI output is labelled as AI; machine translation is labelled; sample data is flagged `is_demo` and shown as "নমুনা"; no real person, MP or statistic is invented.
- Confidence figures are the model's own report or absent; retrieval scores are labelled as not probabilities (`docs/aibc/ai-architecture.md`).

## 4. Safety

- Danger words force "urgent" and show fixed guidance with emergency numbers; no model writes that text (`src/lib/intake-v2.ts`, `docs/aibc/runbooks/imminent-harm.md`). The service is **not** an emergency service, and the wording has not had native or safety review.
- Content moderation queue with stored reasons and hide or restore (`docs/aibc/runbooks/content-takedown.md`). Who staffs moderation is a team decision, open.
- Children: no age gate; the service assumes adults. Policy for reports about minors is open (`docs/aibc/pia.md`).

## 5. Access, accountability and appeal

- Citizens can export their data, request deletion and manage consents (`/api/v1/me/*`, `docs/api-v1.md`); retention periods are proposals until counsel confirms (`docs/aibc/pilot/governance.md`).
- Every status change is an audited state-machine transition; the citizen sees each step on a public timeline.
- A non-AI path exists for every AI step (manual typing, rule-based fallback).
- Appeal and correction paths for rejected or closed reports are specified in the product plan; check each screen's actual state before quoting it.

- Government notices: AI only summarises fetched official text, a person approves every collected item, a corrected or withdrawn notice stays visible as such, and ministry figures are shown for one body at a time with small numbers hidden and no ranking (`docs/notices.md`, `docs/aibc/security-review-notices.md`). Following a ministry or a kind of notice is the person's own choice; views of notices are not tracked.
- Public-service listings are free and cannot be bought: no sponsor, priority or payment field exists, and the order is only by date (`docs/notices-public-service-listings.md`).

## 6. Not done (stated plainly)

No independent security test, no counsel sign-off, no native-Bangla review of the interface and emergency text, no screen-reader test with real users, no real-user evaluation. These are tracked in `docs/aibc/signoffs.md` (when present) and `docs/aibc/pilot/open-items.md`. Until a row there is filled, none of these is claimed.
