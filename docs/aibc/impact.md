# Impact: what we will measure, and the target

**No impact has been measured yet.** No office runs a pilot and no citizen study has been done. Every target below is a goal to test, written down before the data exists so that it cannot be bent to fit it afterwards. The office-facing KPIs are in `docs/business/kpis.md`; this page is about the effect on people.

Rules: groups under five are never shown as a number; sample data (`is_demo`) is never counted; a result is published with its sample size and limits, including when the target is missed.

| # | What should change | KPI | Target (to test) | How it is measured | Exists today? |
|---|---|---|---|---|---|
| 1 | Citizens get an answer | Share of reports with a first response inside the office's reply-time goal | 80% | Reply-time goals per report (`issue_sla`), `office_kpis()` | Measured in the product; no real data |
| 2 | Problems get fixed, visibly | Share of resolved reports with a before and an after photo | 50% in a pilot | The verified results listed on `/results` | The list exists; the share is counted by hand |
| 3 | People who struggle to type can report | Share of testers who finish a report unaided, using voice if they like | 8 of 10, including 3 who rarely type | Task test with written consent (`docs/aibc/pilot/kpi-baselines.md`) | Not done |
| 4 | Bangla speakers are served as well as English speakers | Gap in category accuracy between Bangla and English | 5 points or less | `npm run eval`, see `docs/aibc/bias.md` | Measured on synthetic text: 1.8 points |
| 5 | People without a smartphone are not left out | Reports made with a volunteer's help, or by message | Track; no target for a first pilot | `assisted_reports`; `issues.source_channel` | Counted in the product; the modules are switched off by default |
| 6 | Citizens know what happened | Share of surveyed reporters who can say the current state of their report | 7 of 10 | Short survey at the end of a pilot | Not done |
| 7 | Offices keep using it | Cases handled in week 6 compared with week 2 | Not lower | `office_kpis()` weekly | Measured in the product; no real data |

Public-interest goals these serve: UN Sustainable Development Goal targets 16.6 (accountable, transparent institutions) and 16.7 (responsive, participatory decision-making). This is the direction of the work, not a claim of measured contribution.

## What would show we are wrong

- Offices answer no faster than before, compared with their own earlier figure.
- Testers who rarely type cannot finish a report.
- Staff dismiss the AI suggestion more often than they accept or edit it (then the suggestion should be changed or removed).
