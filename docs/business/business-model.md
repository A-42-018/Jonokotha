# Business model

Status: **launch plan, to be tested.** No office pays today, no pilot is signed and there is no revenue. Every price is a launch price to test; every forecast is an assumption. The other files in this folder hold the detail.

## In one paragraph

Citizens use Jonokotha free, forever. The public office that has to answer them pays a monthly fee for the work tools: the queue, the AI help, the follow-up and the public proof. Donor-funded pilots carry the first offices until they can budget for it.

## Rules that do not bend

1. Citizens pay nothing, ever.
2. No advertising.
3. No sale of anyone's data. Open data stays free.
4. No money from a political party or candidate. We sell to offices, not to campaigns.
5. An MP office's fee is paid centrally from a public or programme budget, never by the MP.
6. A paying office cannot hide, change or pre-approve a citizen's report. The database rules that stop it are the same for every plan.
7. Where a payment feature is ever added, any fee is paid by the office, not the citizen.

## Who buys, and why

| Buyer | Who decides | What they get | How we reach them |
|---|---|---|---|
| Union Parishad | Chairman, secretary | One queue instead of phone calls and paper; a reply in plain Bangla drafted for them | Free pilot, NGO partner, upazila introduction |
| Pourashava / Upazila Parishad | Mayor or Upazila Nirbahi Officer, with staff | Ward-level sorting, reply-time goals, duplicate merging, referrals to the right agency | Free pilot, then public procurement (e-GP) |
| MP constituency office | Office manager; budget holder is a public or programme fund | Organised constituent service, commitments with evidence, a public record of what was done | Free pilot funded by a programme |
| City Corporation | IT and public-relations departments, council | All modules, integrations, many wards, open data | Tender, after smaller references exist |
| Utility (water, power, drainage, roads) | Customer service department | A referral queue with the evidence already attached | Partnership first; price to decide |

Development partners and NGOs are funders of pilots rather than subscribers (see `go-to-market.md`). Private organisations (housing societies, factories, campuses) are a later discovery track: the data model is built around constituencies and public agencies, so selling to them needs real product work, not a new logo.

## The product we sell: Needs-to-Proof

1. Citizens report in Bangla, English or Banglish, by typing, voice or photo.
2. The AI finds what the area needs most and shows the reports behind each theme (staff approve first).
3. The office makes a commitment and does the work.
4. Photos before and after, on a public page, show it was done.

Every step is in the product today (`/report`, `/themes`, `/commitments`, `/results`). It has not yet been used by a real office.

## Packaging

| Plan | Monthly (launch price, to test) | Modules |
|---|---|---|
| Union Parishad | BDT 3,000 | Core |
| Pourashava / Upazila | BDT 15,000 | Core + Release 1.1 |
| MP office | BDT 20,000, paid centrally | Core + Release 1.1 + Release 2 |
| City Corporation | BDT 150,000 to 300,000 | Core + Release 1.1 + Release 2 |
| Utility | To be decided | Referral queue |

Add-ons: Dadu voice helper, API and MCP integration, setup, training, SMS and WhatsApp messages, paid surveys, print kits. Module lists and terms are in `pricing.md`.

## Revenue streams

| Stream | How it is charged | When it can start | What is ready today |
|---|---|---|---|
| Office subscription | Monthly per office | After a first pilot (months 4 to 9) | The product, with plans and entitlements (migrations 0140 to 0142, not yet applied to production); no payment collection |
| Donor-funded pilots and programmes | A grant or contract for a set of offices and a set time | Months 1 to 6 | Product, privacy controls and measurement tooling; legal review still needed |
| Setup and training | One-time fee per office | With the first paying office | Training plan and practice scenarios |
| SMS and WhatsApp | Per message | When a gateway account and Meta verification exist | Sending code built, not connected |
| API and MCP integration | Setup fee plus monthly | After a City Corporation or utility asks | Versioned API and MCP servers |
| Paid surveys for offices | Per survey | Later | Survey module built; paid flow not built |
| Print kits (QR posters, report cards) | Per kit | Later | Print pages and QR codes exist |
| Payment convenience fees | Paid by the office, never the citizen | Needs licensing research first | Nothing built |

## Why this can sustain itself

The variable cost of an office is small next to its fee: about BDT 5 of AI per report plus support time. The main cost is the team. At our planning assumptions, about 50 offices of mixed size cover a four-person team; fewer if a City Corporation is among them. The working is in `unit-economics.md` and `projection.md`.

## Why a buyer would choose it

Only claims the code backs:

- Bangla first, works on a basic phone, voice or typing.
- People decide, AI assists: no AI output changes a case, contacts an agency or messages a citizen without a person.
- Row-level security on the database tables, an append-only audit log and a tamper-evident case history.
- Measured AI results with their limits stated (`docs/aibc/eval-results.md`).
- A demo that runs without a database (`/demo`).

What we do **not** claim yet: legal review, an independent security test, accessibility certification, or any real-world result.

## Across borders

Country settings (locale, currency, administrative levels, helplines, channels) sit in one adapter per country (`src/lib/country/`). The same model, citizens free and the answering office pays, carries over; prices are re-set locally. USD equivalents are in `pricing.md`.

## Decided

On 11 December 2026 the team confirmed:

- **Prices:** the monthly figures in `pricing.md` are our launch prices, to be tested. They are not final.
- **Funding today:** Jonokotha is self-funded by the team. There are no grants and no sponsors.

## Open decisions (team)

The utility price; setup and training fees; company or trade licence status.
