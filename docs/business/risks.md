# Risks

State as of December 2026. "Built" means in the code; "planned" means not done.

| Risk | What could happen | Built | Still open |
|---|---|---|---|
| AI is wrong or unavailable | A report is mis-sorted, or the provider is down | A person approves everything; citizen edits the draft before sending; replies are checked for facts not in the case; keyword fallback and manual path | Accuracy on real reports is unmeasured; only invented test cases so far |
| Security and compliance | A leak or abuse stops a contract | Row-level security, audit log, personal details removed before AI calls, photo metadata stripped, two-step sign-in | The per-address rate limiter is per server; two-step sign-in is not yet enforced; no malware scanner connected; no independent security test; no legal review |
| Staff do not adopt it | The office stops opening the queue | Plain Bangla screens, drafted replies, training plan, demo for practice | Never tried with real staff |
| Trust and political integrity | Spam, fake accounts, or a dispute over what the public figures mean | Moderation queue, role separation, tamper-evident history, small groups hidden, sources and dates on public records | Who publishes the daily fingerprint outside the database is undecided |
| Seen as partisan | An office linked to a party damages the platform's name | Rules: no party money, no candidates, MP fee paid centrally, funding published at `/funding` | The funders list is not filled in |
| Nobody pays | Offices like it but have no budget line | Free pilot first; donor path; low entry price | No price has been tested |
| Slow government buying | A contract takes a year or more | Donor-funded pilots do not need it | e-GP registration not started |
| One supplier for AI | Price or terms change | One calling path with a typed fallback; a local-model option exists | The local model tried was too weak to use |
| Data outside Bangladesh | A rule requires local storage | Trade-off documented (`docs/aibc/data-sovereignty.md`) | Database region is outside the country; counsel has not decided |
| Small team | One person leaving stalls work | Documented code, tests, runbooks | Team roles not yet written down (`docs/aibc/team.md`) |
