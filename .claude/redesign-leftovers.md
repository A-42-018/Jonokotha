# Redesign leftovers

What the UI redesign (batches 3 to 7, finished 2026-12-11) did not build, which pages are still hidden, and what is left for the owner.

## Everything skipped or not built, batches 3 to 7

Every page in the five mockup files was built. These parts of the mockups were left out.

### Batch 3
- Budget: sector chart, totals, percentages (the page promises never to add up figures); search box. "Dispute this data" became a card pointing to the existing "Ask about this" button.
- Commitments: "evidence attached" and reason line on list cards (shown on each commitment's page).
- Projects: photos (our drawings instead); progress bar on the list; "in progress" colour on steps.

### Batch 4
- Budget voting: progress bar on list cards. The server does not force a ballot to fit the budget; the page warns and still allows the vote.
- Transparency: category chart, "published decisions" count, second CSV button.
- Surveys block on /polls not restyled (not in the mockup).

### Batch 5
- Decision log: CSV export; counts on filter pills.
- Themes: "fewer than 5 are hidden" note (the app shows "a few").
- Open data: API docs button, row counts, file sizes.
- MP records: search, portraits, "challenge this record" button.
- Challenge: "published fact" and "MP record" types; 7-day public log.
- Consent sheet: relationship pills and checkboxes (nothing would store them).

### Batch 6
- RTI: Form-Ka download and sample wording.
- Terms: a "what you may do" list (would be new legal text).
- Docs: OpenAPI JSON download.
- Notice: separate PDF button (the browser's print dialog does it).
- Office case: phone tabs (jump links instead).

### Batch 7
- Announcements: category pills (an announcement has no category); "save draft" button (the server can store a draft, but there is no way to list or reopen one); a "no campaigning" rule (not an existing rule).
- Admin sign-in: a separate email-and-password-only form.
- Verification: table of waiting requests, search, waiting / verified / rejected counts (the system has no such list; the admin types the id).
- Moderation: table layout, appeals tag and count, "keep but remove the number" and "restore" actions, audit-log button in the header.

## Pages that exist in code but visitors cannot see (switches off, I did not change them)

- /budget (`NEXT_PUBLIC_FLAG_BUDGET`)
- /open-data, /mp-records, /volunteer, /volunteer/consent, /rti (Release 2 switch)

## Left for the owner

1. Should any of the hidden pages above be switched on?
2. No support email is set locally, so /challenge can only copy the text, not email it. Check the live site.
3. A list of waiting verification requests and reopenable announcement drafts would each need new server work.
4. The saved Playwright visual snapshots will no longer match the redesigned pages.
5. `src/components/charts/Donut.tsx` and `ColumnChart.tsx` are unused now (not deleted).
