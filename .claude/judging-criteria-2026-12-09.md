# Judging criteria and final-round requirements (read 2026-12-09)

Source: the hackathon's event page and its Training & Resources tab, read in the user's Chrome on 2026-12-09 (read only). Summarised in our own words. Announcements: none. Templates, tools, learning library, prompt library and FAQs tabs: empty.

## 1. Congress Day judging (26 December 2026, Dhaka)

At least 5 judges per submission; weighted total scaled to 0 to 100.

| # | Criterion | Weight | What judges look for | Top band |
|---|---|---|---|---|
| 1 | Innovation | 20% | Original, non-obvious use of AI; systems-level thinking, not an incremental tweak | Breakthrough or globally competitive |
| 2 | Technical Execution | 20% | Clear input to processing to output flow, why each model was chosen, depth of AI integration (LLM, RAG, multimodal), reliability, explainability of the AI core | Production-grade, ready for real deployment |
| 3 | Business Model (+ Global Readiness) | 20% | Clear value proposition, how it earns or sustains itself, how users adopt it, whether it works across borders, **evidence of market validation or demand** | Scalable, globally adaptable economic model |
| 4 | Real-World Impact (+ Ethical AI) | 20% | Size of the problem, measurable outcomes or KPIs, responsible data use, bias mitigation, transparency of the AI | High social return with documented ethical safeguards |
| 5 | Scalability (+ NRB Collaboration) | 10% | Can it scale technically and operationally: cloud, modular design, infrastructure; NRB or global collaboration; international standards | Clear deployment path and strong global collaboration |
| 6 | Presentation | 10% | Storytelling, demo, explaining AI decisions, professionalism and confidence | Compelling, data-driven, investor-ready |

## 2. "Final Program" phase on the same site

- Required deliverables: YouTube demo (3 minutes or less, public or unlisted, with a thumbnail), demo URL, GitHub repo, pitch deck, full prompt library, MCP servers built and used.
- Formats: YouTube and public links; PDF deck optional.
- Its own weights (different from section 1): Impact 25%, Technical 25%, AI & Data 20%, Innovation 15%, Execution 15%.
- Common mistakes it warns about: **restricted links, missing YouTube, edits after submission that lower the score**.

Which set applies on 26 December is not stated; section 1 is the one shown as the event's judging criteria. Plan for section 1, and meet every deliverable in section 2.

## 3. The Pre-Judgment Score (355/425) is not a judging criterion

It is an automatic "submission richness" score shown before judges review. It may help, but the 5 judges score the six criteria above.

## 4. Where we stand against each criterion (from the code, 2026-12-09)

| Criterion | Strong evidence we have | Gaps |
|---|---|---|
| Innovation | Needs-to-Proof loop (themes with sources, commitments, before/after); tamper-evident case history; Bangla/English/Banglish intake; Dadu voice helper; staff and public MCP servers | One clear "what is new" story in the deck |
| Technical | RLS on every table, audited SQL functions, AI fallbacks, `ai_runs` log, 118-case eval gate, explainable triage gauges, Open311 v2 endpoint | Real-model eval run never done (live site and GitHub push: the user handles them) |
| Business model | Pilot cost tooling, cost per AI call logged | No price, no plan, no buyer, **no market validation**; nothing on cross-border use |
| Impact and ethics | `ethics.md`, `pia.md`, KPI baselines, per-language eval numbers, PII redaction, human approval | No measured outcome from real use; `problem.md` still has 3 TODOs (statistics, interviews); bias write-up is thin |
| Scalability and NRB | `scalability.md`, feature switches, sample second country, Open311, WCAG checks (axe 0 violations) | `team.md` (8 TODOs) and `collaborators.md` (3 TODOs): the NRB member's role is not shown |
| Presentation | Pitch script, rehearsal script, demo tour, video script | **No pitch deck file**; video must stay 3 minutes or less with a thumbnail |
