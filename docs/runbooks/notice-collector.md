# Notice collector: adding a source, running it, and what to do when it breaks

Status: written with migration `0305_notice_collector.sql`, which was applied to the production database on 2026-12-11 and has **not** been tried there. No source is registered, and no government address has been checked by anyone. Nothing here has been observed running.

## What it does

Reads official pages that a person registered, and puts what it finds into a review queue as `collected` notices. Nobody outside administrators and moderators can see a collected notice. It keeps a title, the link, the number and dates the page states, and links to attachments. It does not keep page text and writes no summary.

## Before registering a source (a person does this)

1. Open the page and read the site's licence or terms of use. If they do not allow collection, stop. Notices from such a site are typed in one at a time (`/admin/notices`, from a link).
2. Run the check, which reads `robots.txt`, fetches the page once and prints what would be read. It writes nothing.

   ```
   node scripts/check-notice-source.mjs <https address> <parser>
   ```

3. Compare the printed titles, dates and numbers with the page. If they are wrong, try another parser; if none fits, do not register the page.
4. The issuing body must exist and be verified (`/admin/gov`).

| Parser | For a page that is |
|---|---|
| `npf_notice_table` | a table of notices with title, date and file columns |
| `rss`, `atom` | a feed |
| `link_list_pdf` | a list of links to PDF files |
| `json_list` | a JSON array of items with a title and a link |
| `ckan` | an open-data portal's search answer |

## Registering and switching on (`/admin/notice-sources`)

1. Register: address, licence text as you read it, parser, issuing body. A domain that is not `.gov.bd` must first be added to the official domains with a reason.
2. "Preview" shows what the parser reads, writing nothing.
3. Record that you checked the licence. Only then can the source be switched on.
4. Switch on the feature flag `notice_collector` (it starts off). While it is off, notice sources are not listed as due and nothing can be staged.

Changing the address or the licence text switches the source off again until the licence is checked again.

## When it runs

`.github/workflows/collector.yml` calls `/api/internal/ingest` hourly, only when the repository variable `SCHEDULES_ON` is `true`, and only once the workflow is on the default branch. The daily maintenance run also reads due sources. A source is due when `refresh_hours` have passed (24 by default). One call works for about 40 seconds; sources it did not reach are reported as `skipped_budget` and stay due. Sources with `priority` 1 go first.

## Limits

- At most `max_new_per_run` new notices per run (20 by default); the rest are picked up next time.
- A notice is not collected twice: same link, same memo number of the same body, or same attachment file. A rejected item is not collected again.
- A title holding a mobile number or an e-mail address is not stored.
- With "read each notice's page" on, only pages and PDF files on the source's own host are opened, and a PDF only to take its checksum (5 MB at most). Files are not copied.

## When something is wrong

| What you see | Likely cause | What to do |
|---|---|---|
| Run status `blocked_robots` | `robots.txt` disallows the page, or could not be read | Leave the source off. Do not work around it |
| `error`, "parse failed" | The page changed its layout | Run the check script; switch the source off until the parser fits |
| `error`, `collector_off` | The flag is off | Switch on `notice_collector` if collection should run |
| `http_error` or `too_large` | The page moved or grew | Open it in a browser; update the address and check the licence again |
| Many `rejected` reviews from one source | Wrong parser or wrong page | Switch the source off |

To stop everything at once, switch off `notice_collector`.
