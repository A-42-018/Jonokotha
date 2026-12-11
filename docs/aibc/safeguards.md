# Ethical safeguards, one page

The longer version, with what is still open, is `docs/aibc/ethics.md`. Each line names the code that does it.

| Promise | How it is kept | Where |
|---|---|---|
| People decide, AI assists | AI writes drafts and suggestions; a citizen sends, a staff member approves. No AI step changes a case on its own | `src/components/ReportForm.tsx`, `src/lib/ai/run.ts`, `src/lib/ai/routing.ts` |
| Danger comes first | Words that suggest danger to life show fixed emergency guidance with 999; no model is asked and no model writes that text | `src/lib/intake-v2.ts` |
| Personal data stays out of the model | Phone numbers, emails and ID numbers are removed before any model call. Names and addresses are **not** detected | `src/lib/pii.ts` |
| Every AI answer is checked | Output must match a fixed shape or a rule-based fallback is used; every run is logged | `src/lib/ai/run.ts` |
| No invented numbers | Weekly briefs and themes are dropped if they contain a number that is not in the source data | `src/lib/analytics.ts`, `src/lib/themes/core.ts` |
| Urgency can be explained | Urgency is shown as plain signals from rules, and is withheld when the text is too thin to judge | `src/lib/ai/triage.ts`, `docs/aibc/explainable-triage.md` |
| The database enforces access | Row-level security on every table, and a test that fails if a table has none | `supabase/migrations`, `tests/rls/coverage.test.ts` |
| History cannot be quietly rewritten | Case events are chained by hashes that anyone can check | `supabase/migrations/0099_event_hash_chain.sql`, `docs/aibc/tamper-evident-history.md` |
| Looking leaves a trace | When an administrator reads private records, an audit row is written | `supabase/migrations/0010_audit.sql` |
| Small groups stay hidden | Public counts under five are not shown | `supabase/migrations/0070_consultations.sql`, `supabase/migrations/0032_engagement_polls.sql`, `/metrics` |
| Your data is yours | Export it, ask for deletion, withdraw consent | `src/app/api/v1/me` |
| Money cannot buy silence | A paying office cannot hide, change or pre-approve a report; paid plans never limit citizen reports | `/funding`, `supabase/migrations/0141_plan_entitlements.sql` |
| We say where we are weak | Measured gaps are published with their limits | `docs/aibc/bias.md` |

**Never done with AI:** rejecting reports, ranking citizens, guessing political opinion, judging who is believable, recognising faces, deciding eligibility. This is a design rule: no such feature exists in the code.

**Not done yet:** independent security test, legal review, native-Bangla review of the wording, screen-reader test with real users, any test with real users.
