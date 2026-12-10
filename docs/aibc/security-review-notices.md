# Security review: government notices (notices track, NT-X1)

Scope: the code of the notices track (publishers, notices, the collector, AI drafts, files, public pages and feeds). Method: reading the code and the SQL, and unit tests. **This is a self-review, not a penetration test. No SQL of this track has ever run**, so every mitigation marked "database" is a design that has not been proven. Nothing was tried against a real government site, Storage, scanner or model.

Tests: `tests/unit/notices-security.test.tsx` has one block per threat below for the parts that run without a database; the database tests named in the tables are written and have **not** been run.

## 1. Impersonating an office

Someone posts a notice that looks official.

| Mitigation | Where | Test |
|---|---|---|
| No self sign-up: an administrator invites, to an address on the body's official domain | database (0303) | `tests/db/gov-publishers.test.ts` (not run) |
| A different person verifies the member by an outside check; ministries need a second signature | database (0303), `docs/runbooks/gov-publisher-onboarding.md` | same (not run) |
| Only a member of that body, with the publishing role, may publish for it | `govCan` in `src/lib/auth.ts`, `requireGovAction`, database `gov_can` | unit: impersonation; `tests/unit/notices.test.ts` |
| Publishing, withdrawing and correcting need the second sign-in step | same | unit: impersonation; `tests/unit/notices.test.ts` |
| Two people for each office notice; a daily cap per body | database (0304) | `tests/db/notices.test.ts` (not run) |

Left open: the outside check is a human step that code cannot enforce; a stolen publisher session with its second step can publish what a self-publishing body allows.

## 2. Link injection

A notice carries a link that looks official and goes elsewhere.

| Mitigation | Where | Test |
|---|---|---|
| https only, on an allowlisted suffix; look-alike hosts, user names in the address and backslashes are refused | `domainAllowed` in `src/lib/notice-rules.ts`; database `notice_domain_ok` | unit: link injection; `tests/unit/notice-rules.test.ts` |
| The page shows the host name beside the button and opens it with no opener | `OfficialLink` in `src/components/notices/parts.tsx` | unit: link injection |
| Stored text only: no HTML in any field | `plainTextProblem`; database `notice_txt` | `tests/unit/notice-rules.test.ts` |

Left open: any page on an allowlisted domain passes, including a taken-over government subdomain or an open redirect there. An exception added by an administrator widens the list for everyone.

## 3. Making the collector call places it should not (SSRF)

| Mitigation | Where | Test |
|---|---|---|
| Only registered sources on an official domain are fetched; the list is filtered again at run time | database (0305) | `tests/db/notice-collector.test.ts` (not run); unit: text check |
| https only; **a host written as numbers, `localhost`, a one-word name or an internal ending is never called** (added by this review) | `publicHostName` in `src/lib/ingest/fetcher.ts` | unit: forgery |
| Redirects are not followed | same file | unit: forgery |
| Detail pages and files only on the source's own host; size cap and timeout | `src/lib/ingest/run.ts`, `src/lib/notice-ai.ts` | `tests/unit/notice-collector.test.ts`, `notice-ai.test.ts` |

Left open: names are not resolved before the call, so an allowlisted domain whose DNS points at an internal address (or changes between checks) is not caught; a response without a declared size is read whole before the size is checked. Both would need a custom network agent. The preview and "fetch now" actions are administrators only.

## 4. Instructions hidden in a page (prompt injection)

| Mitigation | Where | Test |
|---|---|---|
| The model gets the page as data and can only fill a fixed form; it has no tool that acts | `src/lib/ai/notice-draft.ts` | `tests/unit/notice-ai.test.ts` |
| Words aimed at a machine are flagged to the reviewer | `hasInstruction` | unit: prompt injection |
| A number or date the page does not write is dropped or flagged | `applyDraft` | `tests/unit/notice-ai.test.ts` |
| Nothing is published without a person | database (0304) | `tests/db/notice-ai.test.ts` (not run) |

Left open: **the live model has not been evaluated**; the floors in `scripts/eval-gate.mjs` cover only the plain-code checks. The flag looks for a few known phrases and will miss others. A PDF cannot be redacted before it is sent to the model provider (a question for the privacy owner).

## 5. File uploads

| Mitigation | Where | Test |
|---|---|---|
| The type is decided by the bytes; images are re-encoded; 10 MB and 10 files at most | `checkUpload` in `src/lib/notices.ts` | unit: file uploads; `tests/unit/notices.test.ts` |
| The malware scan fails closed when a scanner is set | `scanForMalware` | `tests/unit/notices.test.ts` |
| A private bucket; downloads are short-lived signed links; a PDF no scanner cleared is not public | database (0304, 0307) | `tests/db/notice-public.test.ts` (not run) |

Left open: **no scanner is configured**, so uploads are stored as `not_scanned`; a scanned PDF can still carry content that misleads.

## 6. Poisoned collected content

An official page that was tampered with, or that holds markup or personal data.

| Mitigation | Where | Test |
|---|---|---|
| Only a title, link, number, dates and attachment links are kept; markup removed; unsafe links dropped | `src/lib/ingest/notice-candidates.ts` | unit: poisoned content |
| Phone numbers and e-mail addresses taken out of titles; the database refuses a title that still has one | same; database (0305) | unit: poisoned content |
| Feeds escape every value | `src/lib/feed-xml.ts` | unit: poisoned content |
| A person reviews every item; a published item can be hidden or withdrawn | database (0304) | `tests/db/notices.test.ts` (not run) |

Left open: a false notice on a real official page looks genuine to the collector and may to a reviewer. The source link and checked date are shown so a reader can look.

## 7. Being a bad guest (scraping)

| Mitigation | Where | Test |
|---|---|---|
| robots.txt read and obeyed; an unreachable one means no fetch; a gap between requests, longer if the site asks; an honest user agent | `src/lib/ingest/fetcher.ts` | unit: politeness; `tests/unit/ingest.test.ts` |
| A time budget per run and a cap on new items; attachments are not stored | `src/lib/ingest/run.ts` | `tests/unit/notice-collector.test.ts` |
| A source stays off until a person records the licence check | database (0060, 0305) | `tests/db/notice-collector.test.ts` (not run) |

## Before real use

Run the database, API and row-level tests; evaluate the live model; set a malware scanner; keep two-step sign-in enforced for publishers; ask an outside reviewer to look at sections 1 and 3.
