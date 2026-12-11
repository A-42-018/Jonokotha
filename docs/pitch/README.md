# Pitch deck

`jonokotha-pitch-deck.pdf`, 13 slides, **a draft**. One slide per judging criterion, plus the team and the ask. Every number has its source at the foot of its slide.

Rebuild after editing `deck.html`:

```powershell
node scripts/deck-to-pdf.mjs
```

Add `--shots http://localhost:3000` to retake the three product screenshots from a running app. They are taken signed out, with sample data.

## Before showing it: the highlighted boxes

| Slide | Team to add |
|---|---|
| 2 | One sourced figure on the size of the problem, and what people said in interviews |
| 7 | Interviews held, survey answers, letters of intent (real counts only; kit in `docs/business/validation-kit/`) |
| 11 | Names, who built what, and the non-resident Bangladeshi member's part |
| 13 | Demo address, video link, contact |

Also confirm the ask on slide 12. It uses the three-year gap from `docs/business/projection.md`, which is built on assumptions.

## Do not add

A user, customer, partner, office or revenue that does not exist; a price without "launch price, to test"; the word "secure" or "compliant" for a review that has not happened.
