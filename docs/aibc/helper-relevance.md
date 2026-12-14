# Dadu (Mina) helper: why the answers were not relevant, and what changed

Written 2026-12-14 on branch `Update/dadu-helper-quality-0534bc`. The user's words: "The Jonokata helper is not well trained. I asked some question, but the answer are not relatable." They have not yet given real example questions; the cases below are invented (see "What is not verified").

## Short diagnosis

There is no model to "train". Mina has two layers: a keyword brain (`src/lib/helper/*`) that answers everyone, and an optional model layer (`src/lib/ai/helper.ts`) that only a **signed-in** person can reach, and only when the database switch `helper_ai` is on. The keyword brain was wrong for ordinary questions, and nothing sent those questions on to the model. Seven causes, with evidence:

1. **A model that most people never reach.** `src/app/api/v1/helper/chat/route.ts` (HEAD, line 26-27) calls `helperAi` only when `c.user` is set, a key exists and `flagState(c.sb, "helper_ai")?.enabled === true`. Migration `0090_helper_agent.sql` creates `helper_ai` as **off**. The host switches `NEXT_PUBLIC_FLAG_DADU_AI` and the gateway key do not turn it on. So unless an admin also switched `helper_ai` on in `/admin/flags` **and** the person is signed in, every answer is the keyword brain's. When the model layer was skipped nothing was logged, so it looked the same as "working".
2. **The wrong answers looked confident.** The route only asked the model when `confidence < 0.8`. A single common word such as "রিপোর্ট" scores 0.8. "আমার রিপোর্টের অবস্থা কী?" (what is the status of my report?) matched the keyword "রিপোর্ট" and got "how to report a problem". The status words ("অবস্থা", "status", "কী হলো") were not strong enough to win, and the answer was never handed to the model.
3. **Questions about a report already sent, a log in, notices and privacy had no topic.** There was no intent for notices, for "log in" written as two words, for a forgotten password, for who can see my name, for MP replies. They fell to the BM25 fallback over page guides.
4. **The fallback searched staff pages.** `kb.ts` indexed every page guide except `/demo`, so "where do I read notices?" returned "Writing office notices" (`/publish`, a page for office staff) with no link. "Is my data safe?" returned the open-data page. "ছবি কীভাবে যোগ করব" returned the MP-data method page.
5. **Prefix matching joined different words.** `hit()` in `intents.ts` accepted any word that starts with a Bangla keyword. "বাংলাদেশের রাজধানী কী" (capital of Bangladesh) matched "বাংলা" and answered about changing the language.
6. **Banglish and English phrasing was thin.** `normalize.ts` had no entry for "samossa", "amar", "obostha", "notice", "password" and similar, and "log in" or "sign up" as two words matched nothing. "ami ekta somossa janate chai" ended in "I am not sure".
7. **The model got too little to answer from.** It saw only the question and the best BM25 hits (same weak index as 4), a list of page paths without names, and no earlier turns, so a follow-up such as "and photos?" had no meaning. The prompt did not tell it to answer the asked thing first, to say "the site does not say", or to refuse questions that are not about Jonokotha.

Not checked (no key here, no access to the live database): whether `helper_ai` is on in production, and whether the gateway accepts forced tool use. Both can be read from the new log lines below.

## What changed

| Area | Change |
|---|---|
| Who gets the model (`chat.ts` `needsModel`, `route.ts`) | The model is asked unless the keywords were sure (score 3 or more, confidence 0.95), or it is a greeting, an emergency, a page guide or a spoken page change. Before, 0.8 counted as sure. The route now logs `helper_ai_skipped` with the reason (`signed_out`, `no_key`, `switch_off`) and `helper_ai_failed` with the provider reason, never the question text. |
| Keyword table (`intents.ts`) | New topics: photos, a report already sent (status), changing a sent report (honest "the site does not say"), MP replies, notices, who can see my data, deleting my data, sign in and forgotten password, budget, "no opinion about people". Joint keywords ("a+b"), higher weight for specific phrases, and a Bangla ending list instead of any prefix. |
| Banglish (`normalize.ts`) | Words people actually type: amar, ami, kothay, obostha, samossa, notice, password, photo and others. |
| Search (`kb.ts`) | Pages for office staff and print pages are not searched. |
| Pages (`navigate.ts`) | `/notices` (only when its switch is on; with it off Mina says the feature is not on yet), `/ask/inbox`, `/trust`, `/login` can be linked. |
| Page questions (`pagehelp.ts`) | "এটা কীভাবে জানাব?" is not "how do I use this page" when it names a topic. |
| Model input (`ai/helper.ts`) | The keyword brain's best topic as entry 1, the page map with what each page is for, the last four turns (personal details removed), a marker for topics the site does not cover. |
| Prompt (`HELPER_V1` v5) | Answer the asked thing first, admit what the site does not say, refuse off-topic and opinion questions, never say who someone's MP is or what is in their account, one best page first. |

Safety is unchanged or tighter: the model still sees only the redacted question and now redacted earlier turns; answers with a number, an email or a web address are dropped; pages outside the allowed list are dropped; no change to what the route sends or logs about people. People decide, AI assists: Mina still cannot send, change or look up anything.

## Measured (offline, scripted brain only, as a signed-out person sees it)

Dataset: `tests/ai/dataset.helper.v1.json`, 112 invented questions (bn, en, Banglish) over report, status, MP, notices, privacy, login, offices, about, settings, emergency and off-topic. Runner: `tests/ai/helper.eval.ts`, part of `npm run eval`; floors in `scripts/eval-gate.mjs`; unit test `tests/unit/helper-relevance.test.ts`.

| Set | Questions | Right from keywords alone | Confidently wrong | Left to the model |
|---|---|---|---|---|
| Tuned (used while writing the keywords) | 62 | 100% | 0 | 0 |
| Held out, scored once before any tuning | 30 | **70.0%** (21/30) | 0 | 9 |
| Held out, after its misses widened the vocabulary | 30 | 96.7% (no longer clean) | 0 | 1 |
| Fresh (written after that, never tuned against) | 20 | **60.0%** (12/20) | 0 | 8 |

Before this change, on a first probe of 44 of the tuned questions, the keyword brain gave a wrong or non-answer for about 20 (status of a report, log in, notices, privacy, "can I add a photo", the capital of Bangladesh, and so on; see "Examples").

The honest numbers are the 70% and the 60%: keywords alone cannot answer every phrasing. The rest (30% to 40%) is handed to the model layer for signed-in people. For a signed-out person, or while `helper_ai` is off, those questions get the keyword brain's closest answer, which is now never presented as certain-and-wrong in these sets but can still be only loosely related. **To make most questions relevant for everyone, turn on `helper_ai` and decide whether signed-out people may use the model** (a product and cost decision: today it needs sign-in, as every other model route does).

## Examples (before -> after, signed out)

| Question | Before | After |
|---|---|---|
| আমার রিপোর্টের অবস্থা কী? | how to report a problem | status steps, link to my reports |
| how do I log in? | "I am not sure" | sign in, Google/Facebook/email, forgotten password |
| নোটিশ কোথায় দেখব? | "Writing office notices" (staff page), no link | notice board, link `/notices` |
| is my data safe? | open data page | what is public, what is not, link to the privacy policy |
| বাংলাদেশের রাজধানী কী? | change the language | "not sure", chips, and a way to a person |
| ami ekta somossa janate chai | "I am not sure" | how to report, link to the report page |
| can I delete a report after I send it? | how to report | "the site does not say", link to contact |

## What is not verified

- The live model path was **not run**: there is no API key in this session. The prompt, the input and the guards are unit-tested with a stand-in model (`tests/unit/helper-ai.test.ts`, `helper-quality.test.ts`). `EVAL_AI=1 npm run eval` with a key adds a live section to the report (right page, honest on unknown, no leak).
- The questions are invented by one author; the user's real questions have not been seen yet. Send 3 to 5 and they go straight into the dataset.
- The DB-backed route test (`tests/api/helper.test.ts`) needs Docker and local Supabase and was not run here.
- The facts in the new answers come from the site's own strings (privacy policy, login page, page guides). Whether a sent report can be changed, whether a person can sign in with a phone number, and whether a video can be added are not written on the site, so Mina says so instead of guessing.
