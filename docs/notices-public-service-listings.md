# Public-service listings

The listings tab of the notice board (`/notices?tab=listings`) shows official notices that a government office published for the public: job circulars, tenders, awareness campaigns, admission and scholarship notices, auctions and public hearings.

## Why this is not advertising

- Nobody pays, and nobody can. No table has a column for a sponsor, a priority or a payment, and the order is only by publication time or by closing date, never by popularity.
- Every listing is an official notice that a person checked before it was published (collected items) or that a verified office published under the two-person rule.
- Every card says "Official notice, published free, not an advertisement".
- No tracker, no third-party embed, no referral parameter. An outbound link is the office's own page, shown with its host name, with `rel="noopener noreferrer"`.

## What is allowed

| Allowed | Not allowed |
|---|---|
| A notice of a verified public body, with its official link | A private company's or a person's offer, product or service |
| The closing date as the source states it | A date the source does not state |
| A job notice, with the fraud warning | Any request for money through the platform |
| A tender ID that the notice itself writes | A portal address built from that ID without a person confirming the format |

## Reader safety

Job listings always carry: "Apply only on the official website. Anyone asking for money is a scam." A reader can report any notice (moderation type `notice`).

## Limits

- The district filter finds notices addressed to the district itself, not to an upazila or union inside it.
- A tender ID is shown as text. The official procurement portal's address and link format have not been confirmed by a person, so no link is built from the ID.
