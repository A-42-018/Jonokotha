# AI security and token use: gap table

Date: 2026-12-12. Source: a research guide on AI security and token use, written without access to this code. Every "done" below was checked in the code, not taken from the guide or older documents. Model ids, prices and legal points in the guide were not adopted or verified.

Status words: **Done** (in the code before this work), **Partly**, **Missing**, **Not suitable**, **Owner** (needs money, an account, a legal decision or a host setting). The "Plan" column says what this branch does about it.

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

| Recommendation | Status | Where, or why | Plan |
|---|---|---|---|
| Keys off the browser | Done | `src/lib/anthropic.ts`, `scripts/check-bundle.mjs` | |
| One server gateway for every model call | Partly | `runAgent` for language models. Embeddings, transcription and speech have their own small server files | Put cleaning, redaction, delimiting, output cleaning and the budget inside `runAgent`, so new callers get them |
| Verify the signed-in user on each AI route | Done | `run()` in `src/lib/api.ts`, `auth: "required"`; role checks in the database | |
| Per-user per-minute limits | Done | `run()`, database counter `consume_rate_limit` | |
| Per-user and platform budget, cost cap | Missing | See above | Hourly call budget per person and for the whole platform, in the database counter already there (no migration) |
| Daily token budget per user | Missing | Needs a new database function (`consume_ip_rate_limit` counts calls in windows of at most one hour) | Not built. The hourly call budget with capped input and output bounds spend |
| Redis (Upstash) for counters | Not suitable | The database already shares counters between servers; no new account needed | |
| Monthly spend limit and alerts at the provider | Owner | Provider console | |
| `max_tokens` and timeout on every call | Done | `run.ts` | |
| Input size caps | Partly | Zod limits on routes and `slice()` in callers; no cap in the shared path | Cap in `runAgent` |

## Input

| Recommendation | Status | Plan |
|---|---|---|
| NFKC normalisation | Missing | New `src/lib/ai/sanitize.ts`, applied to model input |
| Strip invisible, control, direction and tag characters | Missing (only the null character is refused, in `api.ts`) | Same |
| Keep Bangla joiners (ZWJ, ZWNJ) | Missing (nothing was stripped) | Keep them next to Bengali letters, remove elsewhere |
| Collapse repeated characters and spaces | Missing | Same file, never inside numbers |
| Wrap user text in delimiters users cannot close | Missing | Wrap every model input in `<input_data>`, strip the tag from the text first, say so in the shared rules |
| Flag injection phrases (English, Bangla, Banglish) | Partly: only notice pages (`hasInstruction` in `notice-draft.ts`) | Flag in the shared path; never block a report |
| Redact phones, NID, email, Bangla digits | Done (`src/lib/pii.ts`), with the bypass above | Close the bypass |
| Redact web links | Missing | For model input only; stored reports keep their links |
| Redact house numbers and names | Missing | Not built: a pattern would also remove road and ward numbers the office needs. The form asks people not to type them |

## Output

| Recommendation | Status | Where, or why | Plan |
|---|---|---|---|
| Structured output checked with Zod | Done | `run.ts`: forced tool call, `safeParse`, typed failure, manual fallback | Also remove invisible characters from the text the model returns |
| Retry invalid output once | Not suitable | Every caller has a rule-based or manual fallback; a retry pays twice | |
| Rules in code, not only in the prompt | Done | Emergency rules (`emergency.ts`), danger-word floor (`intake-v2.ts`), support check (`support-check.ts`), number checks (`analytics.ts`, `notice-draft.ts`) | A flagged report cannot be raised to urgent by the model alone |
| PII scan of output | Partly | Helper (`leaks()`), notice drafts, transcription, paper reading | |
| Moderation model on input and output | Owner | Needs a second provider account or per-call cost, and a Bangla test before trusting it | |
| Render as text, safe links | Done | React escaping; `src/lib/safe.ts`; helper links come from a fixed table | |
| Content Security Policy | Partly | `src/lib/csp.ts` is sent as report-only unless `CSP_MODE=enforce` | Enforce the parts that cannot break a page; full enforcement stays a host setting (Owner) |
| Graph numbers from SQL | Done | Database functions compute; narratives are dropped if a number is not in the data | |

## OWASP LLM Top 10 (2025)

| Risk | Status | Notes |
|---|---|---|
| LLM01 Prompt injection | Partly | Prompts already say the text is data; outputs are schema checked and nothing acts on its own. Delimiters and flags are added here. These lower the risk, they do not remove it |
| LLM02 Sensitive information disclosure | Partly | Redaction and row-level security. Names and addresses are not detected |
| LLM03 Supply chain | Done | Lock file, official SDK, prompts in the repository, `npm audit` in CI (`.github/workflows/ci.yml`) |
| LLM04 Data poisoning | Partly | Per-minute limits and duplicate suggestions; no daily cap on reports, no trust score. No model is trained on reports |
| LLM05 Improper output handling | Done | See Output |
| LLM06 Excessive agency | Done | No model has tools that write; suggestions wait for a person |
| LLM07 System prompt leakage | Done | Prompts hold no keys or internal addresses |
| LLM08 Vector weaknesses | Done | `find_similar_issues` checks `can_view_issue`; embeddings are built from redacted text |
| LLM09 Misinformation | Partly | Support check, number checks, AI labels on drafts |
| LLM10 Unbounded consumption | Partly | Rate limits and `max_tokens`; budget added here; provider cap is the owner's |

## People, process, privacy and cost

| Recommendation | Status | Notes |
|---|---|---|
| Citizen confirms AI-written posts | Done | `/ai/intake` stores nothing; the citizen submits |
| AI label on published text; keep the citizen's original | Missing | The draft replaces the typed text. Needs a migration and a privacy decision |
| Moderator queue for held items | Partly | User reports and emergency flags reach moderators; model-held content does not exist without a moderation layer |
| 2 to 5 percent audit sample | Missing | Needs a queue and a person to do it |
| Civic content policy | Partly | Terms and community rules exist; wording not reviewed against the guide's allow, block, hold list (Owner) |
| Test set in Bangla, Banglish and English, 200 or more | Partly | Evaluation sets exist (`tests/ai/`), including 36 attack texts | A red-team set of 50 or more attacks and 50 or more real-style complaints, run in `npm test`. Real citizen posts are still needed |
| Audit log with ids and token counts, no raw text | Partly | `ai_runs` stores a hash of the input, but most agents also store the model's answer, which can restate the redacted report |
| Privacy notice covers AI and transfer abroad | Partly, Owner | Says AI services receive text and photos. Voice recordings are not mentioned; legal wording under the data protection ordinance is for counsel |
| No-training provider settings | Owner | Provider terms not reviewed by us |
| Breach response plan naming who reports | Partly, Owner | `runbooks/incident-response.md` exists; the legal reporting duty is not written in it |
| Prompt caching | Done | `cache_control` on the fixed blocks; measured in `token-savings.md` |
| Smallest model per feature | Partly, Owner | `AI_CHEAP_MODEL` routes intake; off by default, every other call uses `ANTHROPIC_MODEL`. Choosing it changes cost and quality |
| Embeddings before model calls | Partly | Used for duplicates |
| Batch API | Not suitable yet | Few scheduled calls; a nightly delay gains little at this volume |
| Cache repeated helper answers | Missing | The scripted helper already answers most questions without a model |
| Summarise long chat history | Not suitable | No history is sent to a model |
