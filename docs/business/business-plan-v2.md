# Jonokotha (জনকথা): business plan, version 2

A Bangla-first web app where people report local problems and the office responsible answers them. Version 2, December 2026. It replaces version 1: figures were re-checked against the code and claims we could not support were removed.

**No office has signed up and there is no revenue. Prices are launch prices to test; forecasts are assumptions.**

## 1. Summary

A resident reports a broken road or a blocked drain by typing, speaking or sending a photo, in Bangla, English or Banglish. AI drafts the report; the resident checks it and sends it. The office gets a sorted queue with AI help, acts, and shows the result with photos on a public page. Every step has a time and a reference number.

**Principle: people decide, AI assists.** No AI output changes a case, contacts an agency or messages a citizen without a person. Every AI run is logged, and there is a non-AI path for each step.

**Business:** citizens use it free, forever. The public office pays a monthly fee for the tools to answer them. Donor-funded pilots carry the first offices.

## 2. The problem and who buys

Residents who use only a phone and only Bangla struggle with formal complaint routes and hear nothing back. Offices get the same complaint many times over, by phone and on paper, and cannot show what they fixed. (Local statistics and interviews are still being collected.)

| Customer | Decision maker | What it is worth to them |
|---|---|---|
| MP constituency office | Office manager; paid centrally | Organised constituent service, replies drafted in Bangla, commitments with evidence |
| Local government: Union, Pourashava, Upazila, City Corporation | Chairman, mayor, executive officer | Ward-level sorting, reply-time goals, duplicate merging, referrals |
| Development partners and NGOs | Programme managers | Funded transparency pilots, participatory budgeting, open data, assisted reporting |
| Public utilities | Customer service | Referrals with evidence attached instead of unsorted calls |
| Private organisations (later) | Societies, factories, campuses | A discovery track: it needs real product changes first |

## 3. Product and packaging

- **Core:** reporting by text, voice or photo; emergency words show the 999 notice; public status timeline; "I have this problem too"; approximate area map; ask your MP; office queue with reply-time goals and an audited status flow; AI summary, reply draft, duplicate and routing suggestions; agency liaison portal; results page with before and after photos.
- **Release 1.1 (built, behind switches):** consultations, community priorities, surveys, commitments.
- **Release 2 (built, behind switches):** participatory budgeting, budget and project trackers, open data, right-to-information requests, MP records, assisted reporting, regional administration.
- **Add-ons:** the Mina voice helper; API and MCP integration.

The product we lead with is **Needs-to-Proof**: AI finds what an area needs (with the reports behind it), the office commits and acts, photos prove it.

## 4. Pricing

| Plan | BDT per month | About USD | Modules |
|---|---|---|---|
| Union Parishad | 3,000 | 24 | Core |
| Pourashava / Upazila | 15,000 | 120 | Core, Release 1.1 |
| MP office (paid centrally, never by the MP) | 20,000 | 160 | Core, Release 1.1, Release 2 |
| City Corporation | 150,000 to 300,000 | 1,200 to 2,400 | Core, Release 1.1, Release 2 |
| Utility | To be decided | | Referral queue |

Launch prices, to test. Extra income: setup, training, SMS and WhatsApp per message, integration fees, paid surveys, print kits.

## 5. Revenue streams

| Stream | Earliest | Pricing | Ready today |
|---|---|---|---|
| Donor and NGO pilots | Months 1 to 6 | Grant or contract | Product built; legal review and security test still needed |
| Office subscriptions | Months 4 to 9 | Monthly by office size | Product built; billing is by invoice |
| Integration fees | After a large buyer asks | Setup plus monthly | Versioned API and MCP servers |
| Messages | When a gateway account exists | Per message | Sending code built, not connected |
| Surveys and print kits | Later | Per item | Parts built |

**Our rules:** citizens free forever; no advertising; no data sale (open data and any widget are free); no contractor directory; no money from parties or candidates; any payment fee is paid by the office, never the citizen.

## 6. What an office costs us

About BDT 5 of AI per report, plus support time. At our assumptions the plans leave 40% (Union) to 70% (City Corporation) after direct cost. About 48 offices of mixed size cover a four-person team.

## 7. Three years (assumptions)

| | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Paying offices at year end | 9 | 36 | 92 |
| Subscription income, BDT lakh | 4.8 | 32.4 | 95.1 |
| Result after costs, BDT lakh | -33.3 | -37.5 | -33.3 |

Subscriptions alone do not cover the team within three years. The gap, about BDT 1.04 crore (USD 83,000), is what donor funding is for.

## 8. What is built

- Next.js 16 and React 19 on Supabase (Postgres, sign-in, storage, vector search), with server-side Claude. Live updates currently refresh once a minute; instant updates are planned.
- Row-level security on the database tables, append-only audit log, tamper-evident case history. Phone numbers, emails and ID numbers are removed before any AI call. Photo location data is stripped. Exact coordinates are not published.
- Two-step sign-in with recovery codes is built; it is not yet enforced.
- Quality checks: 103 database migrations, 281 unit test files, browser and accessibility tests, a secret scan of the built app and an AI evaluation gate.
- A demo that needs no database, at `/demo`.
- AI accuracy so far: 96.6% (16 Nov) and 95.8% (11 Dec) correct category on 118 invented test cases, two single runs, against 61.0% for keywords. Invented cases from one author, not real citizens.

## 9. Plan

1. **First pilots (months 1 to 3):** one to three offices free for three months; close the security gaps (shared rate limiter, two-step sign-in on, malware scanning, independent security test); legal review.
2. **First paying offices (months 4 to 9):** move pilots to plans; offer Release 1.1; volunteer-assisted reporting through NGO partners.
3. **Scale (months 10 to 18):** government procurement registration; utilities on the liaison portal; faster map queries; Release 2 and voice guidance after testing with users.

## 10. Risks

| Risk | Answer |
|---|---|
| AI wrong or down | A person approves everything; keyword fallback; manual path |
| Security and compliance | Open items listed above are gates before real data at scale |
| Staff do not adopt it | Free pilot with training; replies drafted for them |
| Disputes over public figures | Sources and dates on records; small groups hidden; tamper-evident history |
| Nobody pays | Low entry price; donor path; we measure before we promise |

## 11. How we will know it works

Time to report; hours to first response; share answered on time and resolved with photo proof; duplicates merged; actions by citizens per month.
