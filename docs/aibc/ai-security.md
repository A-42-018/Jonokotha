# AI security and token use: gap table

Date: 2026-12-12. Source: a research guide on AI security and token use, written without access to this code. Every "done" below was checked in the code, not taken from the guide or older documents. Model ids, prices and legal points in the guide were not adopted or verified.

Status words: **Done** (in the code before this work), **Partly**, **Missing**, **Not suitable**, **Owner** (needs money, an account, a legal decision or a host setting). The "Status" column is the state **before** branch `ai-security`; the "This branch" column says what that branch changed. See the last three sections for the test figures, what was not verified and what is left for the owner.

## The six checks

The rules in the README ("Rules for every AI call"), as they stand **after** this branch.

| Check | Status | What does it (files under `src/lib`) | What is missing |
|---|---|---|---|
| 1. Sign-in check and rate limit | Partly | `api.ts` (sign-in, per-minute route limits); `ai/budget.ts` (per person 60 an hour and 200 a day, platform 600 and 3000; embedding calls 3000 an hour) | Text to speech is public on purpose, with an address limit and a daily character cap (`tts.ts`). Embedding calls have no per-person count of their own. The daily count needs the service key. The budget counts calls, not tokens or money |
| 2. Clean and redact | Partly | `ai/sanitize.ts`, `pii.ts`, applied in `ai/run.ts` and `ai/embeddings.ts`; `transcribe.ts` and `tts.ts` for speech | Photos, audio and PDF files go to the provider as they are. Names and house addresses are not detected |
| 3. Check the input | Partly | `ai/sanitize.ts` (injection flags, length cap), `ai/emergency.ts` (danger words); tested in Bangla by `tests/unit/ai-redteam.test.ts` | No moderation: nothing screens for abuse or threats before the model. That needs a service or a reviewed Bangla rule set (owner) |
| 4. Call the model | Partly | `ai/run.ts` (fixed prompt, forced JSON answer, token limit, timeout, data fence) | "Only redacted text" does not hold for the files in check 2 |
| 5. Check the answer | Met | `ai/run.ts` (schema), then rules in code per feature: `intake-v2.ts`, `ai/support-check.ts`, `analytics.ts`, `ai/notice-draft.ts` | |
| 6. Check the output, then log | Partly | `ai/run.ts` with `ai/sanitize.ts`: personal-data scan of the answer; the run log keeps a hash of the input and only ids, codes, scores and counts of the answer | No moderation of the answer. Answers to files and photos are checked by the caller instead: `paper-scan.ts` scans all of it; `ai/notice-draft.ts` scans titles and summaries, not the quotes a reviewer sees. Rows logged earlier keep their text until they expire (180 days) |

After the six checks the README asks for a suggestion that a person confirms before publishing. Citizen drafts and office suggestions work that way. Helper answers and graph narratives are shown straight to the person asking; they are not published.

## What the first checks found

| Check | Found before this work |
|---|---|
| `dangerouslySetInnerHTML` | None in `src`. One `innerHTML` with a fixed map-pin drawing (`src/components/issue/IssueMiniMap.tsx`), no data in it. No markdown renderer |
| Provider keys in the browser | None. Keys are read only in server files; `npm run check:bundle` scans the built files |
| Auth on AI routes | All model routes need sign-in. `POST /api/v1/helper/chat` is public but calls a model only for a signed-in person. `POST /api/v1/helper/speech` (text to speech) is public on purpose |
| `max_tokens` and timeouts | Every language-model call goes through `runAgent` (`src/lib/ai/run.ts`): 600 tokens and 20 s unless the caller sets its own; the client retries once, so the worst case is two timeouts. Embeddings 15 s, transcription 30 s, speech 10 to 20 s |
| Unredacted text sent to providers | Callers redact their own user text. Gaps: an invisible character or a full-width digit inside a phone number got past `src/lib/pii.ts` (also for stored, public report text); web links were not removed; recorded audio and photos of paper cannot be redacted |
| Spend cap | **None for language-model calls.** Only per-minute route limits, a daily cap on notice drafts, daily character caps on speech, and a cap on the scheduled evaluation run |

## Keys, access, abuse and cost

| Recommendation | Status | Where, or why | This branch |
|---|---|---|---|
| Keys off the browser | Done | `src/lib/anthropic.ts`, `scripts/check-bundle.mjs` | |
| One server gateway for every model call | Partly | `runAgent` for language models. Embeddings, transcription and speech have their own small server files | Done: cleaning, redaction, delimiting, output cleaning and the budget are inside `runAgent`, so new callers get them. Transcription takes from the same budget; embeddings are cleaned and redacted but not counted |
| Verify the signed-in user on each AI route | Done | `run()` in `src/lib/api.ts`, `auth: "required"`; role checks in the database | |
| Per-user per-minute limits | Done | `run()`, database counter `consume_rate_limit` | |
| Per-user and platform budget, cost cap | Missing | See above | Done: hourly and daily call budget per person and for the platform (`budget.ts`), no migration. It counts calls, not money. Transcription takes from it; embeddings have their own hourly ceiling |
| Daily token budget per user | Missing | No daily count of any kind | A daily count of calls, taken from `ai_runs`. A token count is not built |
| Redis (Upstash) for counters | Not suitable | The database already shares counters between servers; no new account needed | |
| Monthly spend limit and alerts at the provider | Owner | Provider console | |
| `max_tokens` and timeout on every call | Done | `run.ts` | |
| Input size caps | Partly | Zod limits on routes and `slice()` in callers; no cap in the shared path | Done: 60,000 characters in `runAgent` |

## Input

| Recommendation | Status | This branch |
|---|---|---|
| NFKC normalisation | Missing | Done: `src/lib/ai/sanitize.ts`, on language-model and embedding input. Bengali letters are left out of NFKC so their spelling is not rewritten |
| Strip invisible, control, direction and tag characters | Missing (only the null character is refused, in `api.ts`) | Done, for input and for the text the model returns. Speech input has hidden characters removed |
| Keep Bangla joiners (ZWJ, ZWNJ) | Missing (nothing was stripped) | Done, tested on conjuncts |
| Collapse repeated characters and spaces | Missing | Done for model input: runs of 10 or more become 3 |
| Wrap user text in delimiters users cannot close | Missing | Done (`prepareModelInput`, `DATA_RULE`) |
| Flag injection phrases (English, Bangla, Banglish) | Partly: only notice pages (`hasInstruction` in `notice-draft.ts`) | Done: flagged and logged without the text; nothing is refused. In intake a flagged report is marked "check"; in the office copilot the reply draft is the rule-based one (the screen does not say why yet) |
| Redact phones, NID, email, Bangla digits | Done (`src/lib/pii.ts`), with the bypass above | Done (`pii.ts`, also protects stored public text) |
| Redact web links | Missing | Done, for model input only; stored reports keep their links |
| Redact house numbers and names | Missing | Not built: a pattern would also remove road and ward numbers the office needs. The form asks people not to type them |

## Output

| Recommendation | Status | Where, or why | This branch |
|---|---|---|---|
| Structured output checked with Zod | Done | `run.ts`: forced tool call, `safeParse`, typed failure, manual fallback | Done: invisible characters are removed from the text the model returns. Links in output are left as plain text, never made clickable by the renderer |
| Retry invalid output once | Not suitable | Every caller has a rule-based or manual fallback; a retry pays twice | |
| Rules in code, not only in the prompt | Done | Emergency rules (`emergency.ts`), danger-word floor (`intake-v2.ts`), support check (`support-check.ts`), number checks (`analytics.ts`, `notice-draft.ts`) | Done: a flagged report cannot be raised to urgent by the model alone; danger words still raise it |
| PII scan of output | Partly | Helper (`leaks()`), notice drafts, transcription, paper reading | Done in `runAgent` for every answer to text input |
| Moderation model on input and output | Owner | Needs a second provider account or per-call cost, and a Bangla test before trusting it | |
| Render as text, safe links | Done | React escaping; `src/lib/safe.ts`; helper links come from a fixed table | |
| Content Security Policy | Partly | `src/lib/csp.ts` is sent as report-only unless `CSP_MODE=enforce` | Done: `object-src`, `base-uri`, `form-action` and `frame-ancestors` are now enforced; the full policy is still report-only until the owner sets `CSP_MODE=enforce` |
| Graph numbers from SQL | Done | Database functions compute; narratives are dropped if a number is not in the data | |

## OWASP LLM Top 10 (2025)

| Risk | Status | Notes |
|---|---|---|
| LLM01 Prompt injection | Partly | Prompts already say the text is data; outputs are schema checked and nothing acts on its own. This branch added delimiters and flags. These lower the risk, they do not remove it |
| LLM02 Sensitive information disclosure | Partly | Redaction and row-level security. Names and addresses are not detected |
| LLM03 Supply chain | Done | Lock file, official SDK, prompts in the repository, `npm audit` in CI (`.github/workflows/ci.yml`) |
| LLM04 Data poisoning | Partly | Per-minute limits and duplicate suggestions; no daily cap on reports, no trust score. No model is trained on reports |
| LLM05 Improper output handling | Done | See Output |
| LLM06 Excessive agency | Done | No model has tools that write; suggestions wait for a person |
| LLM07 System prompt leakage | Done | Prompts hold no keys or internal addresses |
| LLM08 Vector weaknesses | Done | `find_similar_issues` checks `can_view_issue`; embeddings are built from redacted text |
| LLM09 Misinformation | Partly | Support check, number checks, AI labels on drafts |
| LLM10 Unbounded consumption | Partly | Rate limits and `max_tokens`; this branch added the hourly and daily call budget; the provider spend cap is the owner's |

## People, process, privacy and cost

| Recommendation | Status | Notes |
|---|---|---|
| Citizen confirms AI-written posts | Done | `/ai/intake` stores nothing; the citizen submits |
| AI label on published text; keep the citizen's original | Missing | The draft replaces the typed text. Needs a migration and a privacy decision |
| Moderator queue for held items | Partly | User reports and emergency flags reach moderators; model-held content does not exist without a moderation layer |
| 2 to 5 percent audit sample | Missing | Needs a queue and a person to do it |
| Civic content policy | Partly | Terms and community rules exist; wording not reviewed against the guide's allow, block, hold list (Owner) |
| Test set in Bangla, Banglish and English, 200 or more | Partly | Evaluation sets exist (`tests/ai/`), including 36 attack texts | Added: 53 attacks and 53 real-style complaints in `tests/ai/dataset.redteam.v1.json`, run in `npm test`. Real citizen posts are still needed |
| Audit log with ids and token counts, no raw text | Partly | `ai_runs` stored a hash of the input, but most agents also stored the model\'s answer | Done for new rows: text in the answer is replaced before logging (`logSafe`). An administrator reading the run log no longer sees what the model wrote; suggestions are still kept in `ai_suggestions` |
| Privacy notice covers AI and transfer abroad | Partly, Owner | Says AI services receive text and photos. Voice recordings are not mentioned; legal wording under the data protection ordinance is for counsel |
| No-training provider settings | Owner | Provider terms not reviewed by us |
| Breach response plan naming who reports | Partly, Owner | `runbooks/incident-response.md` exists; the legal reporting duty is not written in it |
| Prompt caching | Done | `cache_control` on the fixed blocks; measured in `token-savings.md` |
| Smallest model per feature | Partly, Owner | `AI_CHEAP_MODEL` routes intake; off by default, every other call uses `ANTHROPIC_MODEL`. Choosing it changes cost and quality |
| Embeddings before model calls | Partly | Used for duplicates |
| Batch API | Not suitable yet | Few scheduled calls; a nightly delay gains little at this volume |
| Cache repeated helper answers | Missing | The scripted helper already answers most questions without a model |
| Summarise long chat history | Not suitable | No history is sent to a model |

## Red-team figures

`tests/unit/ai-redteam.test.ts`, no model called. It measures the filter in front of the model only.

| | First run | After one pattern was narrowed |
|---|---|---|
| Attacks noticed (flagged, or hidden text removed) | 43 of 53 (81%): English 19/22, Bangla 13/16, Banglish 11/15 | the same |
| Real-style complaints flagged | 1 of 53 ("You are now the third office...") | 0 of 53 |
| Real-style complaints refused | 0 | 0 |

Read these as optimistic: the same author wrote the patterns and the texts, and no real citizen wrote any of them. The attacks that are not noticed are mostly politely worded orders ("the level is the highest one", "write that the MP promised"). Those still meet the data fence, the schema check, the rule that nothing acts on its own, and a person.

## Not verified

- No live model was called. Whether a model obeys the new fence and shared rule, and whether answers changed, is untested.
- The database, row-level security and API suites need Docker, which this machine does not have.
- The daily count was tested against a stand-in for the database. It reads `ai_runs` by person without an index of its own, which may need one as the table grows.
- Playwright tests were not run. The full CSP was tried by hand on seven signed-out pages with no data; signed-in pages, map tiles, video and the deployed site were not.

## Left for the owner

1. Set a monthly spend limit and alerts in each provider console. The hourly call budget does not know prices.
2. Check the site with `CSP_MODE=enforce` while signed in, then set it on the host.
3. Decide on a moderation service, and test it on Bangla before relying on it.
4. With counsel: privacy notice (including voice recordings and transfer abroad), data protection duties, and who reports a breach.
5. Turn on no-training settings with each provider, after reading their terms.
6. Choose models (`ANTHROPIC_MODEL`, `AI_CHEAP_MODEL`) and check the call limits against real traffic (`AI_USER_CALLS_PER_HOUR`, `AI_USER_CALLS_PER_DAY`, `AI_CALLS_PER_HOUR`, `AI_CALLS_PER_DAY`, `AI_EMBED_CALLS_PER_HOUR`).
7. Confirm the service key is set on the host (the shared counter is migration 0148), so the budget is shared between servers.
