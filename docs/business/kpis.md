# Five KPIs for a paying office

What we promise to show an office, and honestly how each is measured today. Nothing here has a real-world value yet. Targets are goals to test in the first pilot, not results. Groups under five are never shown as a number.

| # | KPI | Definition | Target (to test) | How it is measured | State |
|---|---|---|---|---|---|
| 1 | Time to report | Minutes for a citizen to finish a report | Under 3 minutes | Timed task test with at least 10 people (`docs/aibc/pilot/kpi-baselines.md`, manual measurement). The product counts reports started and sent per day, which gives a completion rate but not a duration | Duration: manual. Completion rate: in the product |
| 2 | Triage speed | Hours to first response, and how often staff accept the AI suggestion | Half the office's own earlier time, if it has one | `office_kpis()`: median hours to first response, with and without the copilot; accepted-or-edited share per AI agent | In the product |
| 3 | Resolution with proof | Share of reports answered within the reply-time goal, and share resolved with a before and an after photo | 80% answered within the goal | Reply-time goals in `issue_sla`; verified results are the ones `/results` shows | Reply-time: in the product. Photo share: counted by hand until a report is added |
| 4 | Duplicates merged | Reports merged into one case, and "I have this problem too" taps | Track, no target for the first pilot | Merged cases (status duplicate) and `issue_affected` counts. Staff hours saved are an estimate: merged cases times the office's own minutes per case | Counts: in the product. Hours saved: estimate |
| 5 | People taking part | Supports, votes, questions and reports per month | Growth month over month | Daily event counters (`product_events`). These count actions, not unique people, on purpose: no user id is stored with them | Actions: in the product. Monthly active people: not measured |

Cost to serve each office is measured by the monthly usage statement (`/office/plan/statement`) and shown to admins on `/admin/pilot`. It counts direct costs only (AI calls and messages), and it needs migrations 0143 and 0144, which are not yet applied to the live database.

Association is not effect: an office that uses the copilot more may simply be a faster office. The pilot's time study is what tests the effect.
