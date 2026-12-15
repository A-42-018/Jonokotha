# After the final: where each item stands

The items planned for after Congress Day (P5-1 to P5-24). "Built" means the code is in the repository and its tests pass; new database migrations are **not** applied to the live database.

| Item | What | State |
|---|---|---|
| P5-1 | Real pilots, baselines, AI accuracy on real reports | Method written: [KPI baselines](../aibc/pilot/kpi-baselines.md), [AI on real use](../aibc/pilot/ai-real-use.md). Needs a pilot office |
| P5-2 | Legal review | Needs a lawyer |
| P5-3 | e-GP registration | Team |
| P5-4 | Utility partnership | [Plan](utility-partnership.md). Needs a utility |
| P5-5 | Independent pentest and certificates | Needs outside testers |
| P5-6 | Malware scanner | Built ([runbook](../runbooks/malware-scanner.md)). Not run against a real ClamAV |
| P5-7 | Flood and cyclone mode | Built (migration 0161) |
| P5-8 | Phone line | [Design](phone-line.md). Needs a telephony account |
| P5-9 | Live Q&A for meetings | Built (migration 0162), at `/live/{meeting ref}` |
| P5-10 | Reading paper complaints | Built. Tried on one printed Bangla page, not yet on handwriting. No OCR fallback |
| P5-11 | "Is it still fixed?" reminder | Built (migration 0160) |
| P5-12 | Budget lines on projects | Built |
| P5-13 | Paid surveys | Already there: surveys, with starting one limited to paid plans (migration 0141) |
| P5-14 | Confidence and sources on citizen AI text | Built for the report draft |
| P5-15 | Private-sector discovery | [Interview guide and tenant sketch](private-sector-discovery.md). Needs interviews |
| P5-16 | Payments through local rails | [Licensing notes](payments.md). Nothing built, on purpose |
| P5-17 | Volunteer-assisted reporting | Already built; [partner guide](volunteer-partners.md). Needs an NGO partner |
| P5-18 | PostGIS index | Migration 0163 written. The PostGIS part has not been run |
| P5-19 | Mina voice roll-out | [Test with users first](dadu-voice-test.md) |
| P5-20 | Area widget for news sites | Built ([how to embed](../widget.md)) |
| P5-21 | Upsell and expansion | Team |
| P5-22 | Older roadmap leftovers | Not built. The app still says "not switched on" for: appeals review, files on office updates and on ideas, how many people are affected (office view), a "still happening" button, area correction requests, and per-office reply targets and categories. Live notification updates are also still planned |
| P5-23 | Data products | [What we will and will not sell](data-products.md) |
| P5-24 | Retainers for mayors and councillors | Team |
