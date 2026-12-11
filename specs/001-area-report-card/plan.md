# Plan: area report card and QR poster

## Approach

Two server-rendered pages, like the existing noticeboard sheet (`src/app/print/board/[key]/page.tsx`): no client JavaScript beyond the print button, the QR code drawn by `QrCode`.

No database change: the counts come from the public view `public_cases`, read as a visitor. Migration number 0146, reserved for this package, is not needed.

## Files

| File | What it holds |
|---|---|
| `src/lib/report-card.ts` | Reads the counts; applies the hiding rule. Pure rule function, unit-tested |
| `src/lib/strings/reportCard.ts` | Bangla and English text, added to the strings index |
| `src/app/print/report-card/[key]/page.tsx` | The card |
| `src/app/print/poster/[key]/page.tsx` | The poster |
| `src/app/start/[key]/route.ts` | Where the QR codes lead: chooses the area on the phone, then opens the report form or the area's figures. Added while building: the report form takes its area from the phone's saved choice, so a plain link would have filed a scanned report under the sample area |
| `src/app/results/page.tsx`, `src/app/office/analytics/page.tsx` | Two links to the sheets for the area |
| `tests/unit/report-card.test.ts` | The hiding rule, demo rows left out, failed read |

## The hiding rule

A row is reported, being worked on, solved. "Reported" includes the other two plus the rest, so one hidden part could be found by subtraction. Therefore: if "reported" is under 5, hide all three; otherwise hide each part under 5, and if exactly one of {working, solved, rest} is under 5 and not zero, hide the smallest shown part as well.

## Risks

- A public count query per print is cheap, but the pages are `force-dynamic`; no caching is added.
- The address in the QR code comes from `NEXT_PUBLIC_SITE_URL`, else the request's host, as the other print pages do.
