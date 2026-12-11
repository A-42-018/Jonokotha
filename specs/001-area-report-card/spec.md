# Spec: area report card and QR poster

## Why

An office that fixes things needs a way to show it to people who never open the app: a sheet for the noticeboard. And people need an easy way in: a poster they can scan.

## Who

- An office member who prints and pins up the sheets.
- A resident who reads them, with or without a smartphone.

## What

**Report card** (`/print/report-card/<area key>`): one A4 page for one area.

- The area's name and the date it was printed.
- For the last 90 days: problems reported, being worked on, solved.
- The same three for all time.
- A QR code and the written address of the area's results.
- One line saying what the numbers count.

**Poster** (`/print/poster/<area key>`): one A4 page.

- "Report a problem in your area", the area's name.
- Three short steps: say or type the problem, check it, send it.
- A large QR code and the written address of the report page.
- The emergency line: this is not for emergencies.

## Rules

1. A count under 5 is not shown as a number (the same rule as the home page). If any of the three in a row is hidden, the others in that row must not let a reader work it out by subtraction. A number that is hidden only to protect another may be large: label it "not shown", never "fewer than 5".
2. Sample reports are never counted. A sample area is marked as sample on the sheet.
3. Public data only. No sign-in needed. No names.
4. Bangla first; English when the reader chose English.
5. Prints in black and white on one page, without menus.
6. If the numbers cannot be read, the sheet says so and shows no zero.

## Done when

- Both pages open for a real area and for the sample area, and an unknown area key gives "not found".
- Each fits one printed A4 page.
- The office can reach both from its own screens, and a visitor from the results page.
- Unit tests cover rule 1 and rule 2.

## Not now

Per-ward cards, charts, sending the card by SMS, a stored history of cards.
