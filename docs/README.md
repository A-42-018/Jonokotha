# Documentation index

Every documentation folder and the main files in each. Start with the [project README](../README.md) for the overview; this page is the map for everything else. Several documents are drafts or templates and say so at the top; read the status line before quoting one.

## By reader

| I want to... | Open |
|---|---|
| Understand the product and how to try it | [`../README.md`](../README.md), [`../README.bn.md`](../README.bn.md) (Bangla) |
| Judge the AI work | [`aibc/ai-usage.md`](aibc/ai-usage.md), [`aibc/ai-architecture.md`](aibc/ai-architecture.md), [`aibc/safeguards.md`](aibc/safeguards.md), [`aibc/ai-security.md`](aibc/ai-security.md), [`aibc/eval-results.md`](aibc/eval-results.md), [`aibc/bias.md`](aibc/bias.md) |
| Judge the business | [`business/business-model.md`](business/business-model.md), [`business/pricing.md`](business/pricing.md), [`business/projection.md`](business/projection.md), [`pitch/README.md`](pitch/README.md) |
| Run or change the code | [`backend-setup.md`](backend-setup.md), [`architecture.md`](architecture.md), [`api-v1.md`](api-v1.md), [`state-machine.md`](state-machine.md), [`runbooks/README.md`](runbooks/README.md) |
| Review security and privacy | [`security.md`](security.md), [`aibc/security-review.md`](aibc/security-review.md), [`aibc/pia.md`](aibc/pia.md), [`permission-matrix.md`](permission-matrix.md) |

## Product and engineering (this folder)

| File | What |
|---|---|
| [`masterplan_JONOKOTHA.md`](masterplan_JONOKOTHA.md) | The full product masterplan |
| [`masterplan-coverage.md`](masterplan-coverage.md) | Which masterplan items are built and where |
| [`architecture.md`](architecture.md) | Architecture record: one Next.js application, the 16 domain modules, data flow |
| [`workflows.md`](workflows.md) | Plain-language flows: report, MP approval, delegation, polls, location change, jobs |
| [`state-machine.md`](state-machine.md) | The 13 report statuses, every allowed move, the rules the database enforces |
| [`api-v1.md`](api-v1.md) | HTTP API: every route group and its conventions |
| [`permission-matrix.md`](permission-matrix.md) | Roles, scopes and who can do what |
| [`security.md`](security.md) | Security overview and honest known limits |
| [`audit.md`](audit.md) | Audit trail |
| [`backend.md`](backend.md), [`backend-setup.md`](backend-setup.md) | Backend plan; first-time Supabase setup |
| [`frontend.md`](frontend.md), [`design-system.md`](design-system.md) | Frontend plan; the design system in `src/components/ui` |
| [`report-flow.md`](report-flow.md) | The report form flow |
| [`mobile-audit.md`](mobile-audit.md) | Mobile UI audit (2026-12-12); also [`../UI_UX_AUDIT_REPORT.md`](../UI_UX_AUDIT_REPORT.md) |
| [`HOMEPAGE_REDESIGN_PLAN.md`](HOMEPAGE_REDESIGN_PLAN.md), [`UI_UX_MASTERPLAN.md`](UI_UX_MASTERPLAN.md), [`WORK_SPLIT.md`](WORK_SPLIT.md) | Design and work-split plans |
| [`global-readiness.md`](global-readiness.md) | What is configuration, what is tied to Bangladesh, what a second country needs |
| [`widget.md`](widget.md) | The area widget for news sites |
| [`video.md`](video.md) | Video reports: recording, size, upload, what was measured |
| [`notices.md`](notices.md) | Government notices and public-service features: status, pages, how a notice travels |
| [`notices-track.md`](notices-track.md), [`notices-track-messages.md`](notices-track-messages.md), [`notices-public-service-listings.md`](notices-public-service-listings.md), [`notices-bangla-review.md`](notices-bangla-review.md) | Notices track working notes, Bangla wording for native review |

## `aibc/`: AI, ethics, privacy, security, submission

The submission documents. Key files by topic:

| Topic | Files |
|---|---|
| Problem and impact | [`problem.md`](aibc/problem.md), [`impact.md`](aibc/impact.md), [`submission-form.md`](aibc/submission-form.md), [`team.md`](aibc/team.md) (template), [`collaborators.md`](aibc/collaborators.md) (template) |
| AI design | [`ai-architecture.md`](aibc/ai-architecture.md), [`ai-usage.md`](aibc/ai-usage.md), [`ai-dlc.md`](aibc/ai-dlc.md), [`build-provenance.md`](aibc/build-provenance.md), [`rag-upgrade.md`](aibc/rag-upgrade.md), [`graph-rag.md`](aibc/graph-rag.md), [`graph-evaluation.md`](aibc/graph-evaluation.md), [`themes-with-sources.md`](aibc/themes-with-sources.md), [`explainable-triage.md`](aibc/explainable-triage.md), [`helper-relevance.md`](aibc/helper-relevance.md), [`mcp-inventory.md`](aibc/mcp-inventory.md) |
| AI quality | [`eval-baseline.md`](aibc/eval-baseline.md), [`eval-results.md`](aibc/eval-results.md), [`bias.md`](aibc/bias.md), [`token-savings.md`](aibc/token-savings.md), [`local-llm.md`](aibc/local-llm.md), [`fine-tuning.md`](aibc/fine-tuning.md), [`agent-frameworks.md`](aibc/agent-frameworks.md) |
| Ethics and safeguards | [`ethics.md`](aibc/ethics.md), [`safeguards.md`](aibc/safeguards.md), [`terms.md`](aibc/terms.md), [`privacy-notice.md`](aibc/privacy-notice.md), [`pia.md`](aibc/pia.md), [`data-sovereignty.md`](aibc/data-sovereignty.md) |
| Security | [`ai-security.md`](aibc/ai-security.md), [`security-review.md`](aibc/security-review.md), [`security-review-refresh.md`](aibc/security-review-refresh.md), [`security-review-notices.md`](aibc/security-review-notices.md), [`security-ui.md`](aibc/security-ui.md), [`hardening-report.md`](aibc/hardening-report.md), [`phase3-audit.md`](aibc/phase3-audit.md), [`tamper-evident-history.md`](aibc/tamper-evident-history.md), [`restore-drill.md`](aibc/restore-drill.md) |
| Quality checks | [`lighthouse-0.8.md`](aibc/lighthouse-0.8.md), [`screen-reader-checklist.md`](aibc/screen-reader-checklist.md), [`auth-test-log.md`](aibc/auth-test-log.md), [`rehearsal.md`](aibc/rehearsal.md) |
| Business and scale | [`business.md`](aibc/business.md), [`scalability.md`](aibc/scalability.md), [`warehouse.md`](aibc/warehouse.md), [`n8n-workflow.md`](aibc/n8n-workflow.md), [`tunnel.md`](aibc/tunnel.md) |
| Demo and video | [`video-script.md`](aibc/video-script.md), [`demo-kit/README.md`](aibc/demo-kit/README.md) (one-pager, pitch script, Q and A, recording checklist) |
| Sign-offs and open items | [`signoffs.md`](aibc/signoffs.md) and the eight group files in [`signoffs/`](aibc/signoffs/group-1-providers.md); [`release11/open-items.md`](aibc/release11/open-items.md), [`release2/open-items.md`](aibc/release2/open-items.md), [`release2/second-country-pilot.md`](aibc/release2/second-country-pilot.md) |
| Bangla wording | [`language/signoff.md`](aibc/language/signoff.md), [`language/first-glance-test.md`](aibc/language/first-glance-test.md), `language/strings-review.csv` |
| Evidence files | `lighthouse/` (Lighthouse reports), `phase3/` (axe results and screenshots at 375 and 1280 px) |

### `aibc/pilot/`: running a pilot

[`pilot-plan.md`](aibc/pilot/pilot-plan.md), [`onboarding-training.md`](aibc/pilot/onboarding-training.md), [`support-escalation.md`](aibc/pilot/support-escalation.md), [`kpi-baselines.md`](aibc/pilot/kpi-baselines.md), [`ai-real-use.md`](aibc/pilot/ai-real-use.md) (how to measure AI on real reports, with consent), [`cost-model.md`](aibc/pilot/cost-model.md), [`data-sources.md`](aibc/pilot/data-sources.md), [`device-matrix.md`](aibc/pilot/device-matrix.md), [`governance.md`](aibc/pilot/governance.md), [`counsel-review.md`](aibc/pilot/counsel-review.md), [`pentest.md`](aibc/pilot/pentest.md), [`open-items.md`](aibc/pilot/open-items.md).

### `aibc/runbooks/`: incident and recovery

[`incident-response.md`](aibc/runbooks/incident-response.md), [`imminent-harm.md`](aibc/runbooks/imminent-harm.md), [`content-takedown.md`](aibc/runbooks/content-takedown.md), [`key-rotation.md`](aibc/runbooks/key-rotation.md), [`restore-service.md`](aibc/runbooks/restore-service.md), [`deploy-and-rollback.md`](aibc/runbooks/deploy-and-rollback.md), [`environments.md`](aibc/runbooks/environments.md).

## `business/`: business model, plan and kits

| File | What |
|---|---|
| [`business-model.md`](business/business-model.md) | The model, the rules that do not bend, who buys, packaging, revenue streams |
| [`business-plan-v2.md`](business/business-plan-v2.md), [PDF](business/jonokotha-business-plan-v2.pdf) | The business plan, version 2 |
| [`pricing.md`](business/pricing.md), [`unit-economics.md`](business/unit-economics.md) | Launch prices to test; what one office costs us |
| [`go-to-market.md`](business/go-to-market.md), [`kpis.md`](business/kpis.md) | Three sales paths; five KPIs for an office |
| [`projection.md`](business/projection.md), [`risks.md`](business/risks.md) | Three-year projection (assumptions) and risk table |
| [`pilot-kit/`](business/pilot-kit/README.md) | Offers, pilot agreement, pilot-to-plan, donor one-pager, grant budget template (drafts) |
| [`validation-kit/`](business/validation-kit/README.md) | Office interview guide, citizen survey (Bangla), letter of intent, results template |

All figures in this folder are assumptions or launch prices to test; no office pays today and no pilot is signed.

## Other folders

| Folder | What |
|---|---|
| [`pitch/`](pitch/README.md) | Pitch deck source (`deck.html`), PDF and images; a draft |
| [`runbooks/`](runbooks/README.md) | 18 operational runbooks (and an index): feature flags, rate limits, scheduling, dead-letter jobs, two-step sign-in, malware scanner, notice collector, publisher onboarding, tamper-evident history, video operations, real-model run, channels launch, helper switches, demo data, area data, agency integrations, office-holder update |
| [`performance/`](performance/2026-12-14-speed-fix.md) | The 14 December 2026 speed investigation: where the time went, what changed, numbers |
| [`vision/`](vision/CREDITS.md) | The 3D neighbourhood page: credits (CC BY 4.0 required), build prompts, the viewer, swap scripts, screenshots |
| [`after-final/`](after-final/README.md) | Items planned after the final (P5-1 to P5-24): phone line, payments, data products, volunteer partners and more, each with its state |
| [`webbook/`](webbook/README.md) | A generated bilingual page listing every function and its state (Built, Partial, Planned); written on 2026-12-06 |
| [`workbook/`](workbook/jonokotha-workbook-bn.pdf) | Bangla tester workbook (PDF) |
| [`screenshots/`](screenshots/) | The README screenshots, regenerated by `scripts/readme-screenshots.mjs` |
| [`mockups/`](mockups/) | Layout mockup images (not shipped art) |

## Outside `docs/`

[`../specs/`](../specs/README.md) (feature specs in the Spec-Kit layout) · [`../agents/`](../agents/README.md) (agent-framework experiments and a fine-tuning kit; not used by the app) · [`../workflows/n8n/`](../workflows/n8n) (an exported alert workflow) · [`../.github/workflows/`](../.github/workflows) (the seven GitHub workflows) · [`../config/environments.json`](../config/environments.json) · [`../CLAUDE.md`](../CLAUDE.md) and [`../AGENTS.md`](../AGENTS.md) (rules for AI coding agents).
