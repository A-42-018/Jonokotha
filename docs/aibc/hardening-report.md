# Hardening report (WP 13, first pass, what could be done on one machine)

Date: 2026-12-07. Environment: Windows 11, the dev server (`npm run dev`, port 3000) against the user's real Supabase project, the built-in browser pane, Chrome for Lighthouse. Nothing here was written to the live database. This is a self-check by the build team's session, not an outside test.

## 1. What was run, with the numbers

### Browser pass (signed out)

Pages: `/`, `/report` (draft screen only, nothing submitted), `/area`, `/ideas`, `/ask`, `/themes`, `/verify`, `/transparency`, `/transparency/decisions`, `/demo`, `/accessibility`, `/about`, `/help`, `/me`, `/login` (also `/login?need=1`). `/office`, `/office/map` and `/admin` were opened too: signed out they redirect to `/login?need=1&next=...`, so their content was **not** seen (no staff session here).

- Widths: 375 px and 1280 px (viewport emulation), Bangla and English. Total 15 pages x 2 widths x 2 languages = 60 page checks, plus home and report, home, area and themes with large text and high contrast.
- Per page the script measured: horizontal overflow (`scrollWidth` minus viewport), elements wider than the viewport, one `h1`, and text of an error page. **Result: 0 px overflow, no wide elements (outside SVG), exactly one `h1`, no error text on all 60 checks.**
- Console: the pane keeps only recent messages (9586 older ones were dropped before they could be read, probably development hot-reload output). The messages left at the end contained no errors. This is **not** a complete console audit.
- Not seen with eyes: only the home page at 375 px, `/report` at 375 px and the home page at 1280 px were looked at in screenshots. The other pages were checked by the measurements above, not by looking.

### The garbled home sample card

Source: not code. The row is `issues.ref = 'JK-2026-1004'` (created 2026-11-19, status `submitted`). Its stored `title` is `পাড়ার মোড়ে রাস্তায় বড় গর্ত, , দ্রারুত মেরামত দরকারতে বাইক পড়ে যাচ্ছে`; its `description` is clean. The neighbouring row `JK-2026-1005` (created 13 minutes later) has the intended title `পাড়ার মোড়ে রাস্তায় বড় গর্ত, রাতে বাইক পড়ে যাচ্ছে — দ্রুত মেরামত দরকার`. The garbled title looks like the same sentence with a phrase inserted at the wrong position. No code in `src` splices or edits a stored title (searched for caret and range edits, and read `AreaNews.tsx`, which renders `c.title` as stored; `src/lib/pii.ts` does not touch titles). It was probably typed or dictated on 2026-11-19 during testing. **Needs the PM or the user:** correct or delete that one row (`issues.title`), because the home page "area news" lists real reports only. It was not changed here (no writes to the live project).

### Accessibility with axe-core 4.x (injected in the page, WCAG A/AA rule set plus best practices)

| State | Before fix | After fix |
|---|---|---|
| Home, 375 px, Bangla | 1 serious (`label-content-name-mismatch`, the A- and A+ buttons), 1 moderate (`region`, the toolbar sat outside a landmark) | 0 |
| All 15 pages, 375 px and 1280 px, Bangla and English | same two items on every page (shared toolbar) | **0 violations** |
| Home and `/report` with the largest text size and high contrast on, 375 and 1280 px | not measured before | 0 violations |
| `/area`, `/themes` with largest text and high contrast, 375 px | not measured before | 0 violations |

Limits: axe finds about a third of real accessibility problems. Colour contrast over the hero photograph at 1280 px is reported by axe as "needs review", not pass; it was not reviewed by a person. Pages behind sign-in (office, admin, report review and send, case view) were **not** scanned.

### Fixes made

- `src/components/ui/AccessToolbar.tsx`: the text-size buttons (A-, A, A+) had an `aria-label` that did not contain their visible text; the name now comes from hidden text beside the visible "A-" (still read in the page language). The toolbar is now a labelled region (`<section aria-label>`) so it sits in a landmark. No string changed.

### Lighthouse 13.7.0, mobile (simulated slow 4G, 4x CPU), production build served locally (`next start`)

| Page | Performance | Accessibility | Best practices | SEO | LCP | FCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| `/` (two runs) | 63 and 65 | 100 | 100 | 100 | 9.7 s and 8.7 s | 4.1 s | 140 ms and 10 ms | 0 |
| `/report` | 80 | 100 | 96 | 100 | 3.8 s | 3.8 s | 70 ms | 0.004 |
| `/themes` | 82 | 100 | 96 | 100 | 3.6 s | 3.6 s | 50 ms | 0.011 |

Read these honestly: they are lab scores from a laptop with simulated throttling, on a local server, not a real phone on a real network. The home page is the weak one. Measured causes: the home document is about 599 KB uncompressed (123 KB gzip), and the first-load script includes a 608 KB chunk (224 KB and 160 KB are other chunks); the hero image itself is small (21 KB) and is requested early with high priority. Lighthouse's observed breakdown of the LCP element was about 1.3 s, so most of the 8.7 to 9.7 s is the simulated slow network parsing the large document and scripts. Not fixed in this pass (it touches the shared string dictionary sent to the browser). `/report` and `/themes` lose points on "best practices" because of an inspector issue (not examined) and on back/forward cache. Earlier reports in `docs/aibc/lighthouse/` are from a different, earlier build and are not comparable.

### Performance pass 2026-12-07 (home page weight)

Same method as above (Lighthouse 13.7.0, mobile, simulated slow 4G and 4x CPU, `next build` then `next start` on this laptop; performance category only). Before = the tree at HEAD built in a separate folder; after = the working tree. Home: 5 runs each, median shown; /report and /themes: 3 runs each. Simulated throttling: lab numbers, not a real phone. LCP on the home page moves between runs by up to a second in the simulator, so read the median.

| Measure | Before | After |
|---|---|---|
| Home performance score (median) | 65 | 68 |
| Home LCP (median, runs) | 9.2 s (8.7 to 9.3) | 6.7 s (6.7 to 7.2) |
| Home FCP | 4.1 s | 3.5 s |
| Home TBT | 17 ms | 16 ms |
| Home page weight in Lighthouse | 2,220 KiB | 1,505 KiB |
| Home HTML document (uncompressed / gzip) | 598 KB / 123 KB | 492 KB / 102 KB |
| First-load JavaScript, scripts in the home HTML (raw / gzip) | 1,113 KB / 304 KB | 505 KB / 153 KB |
| Largest JavaScript file | 608 KB | 224 KB (React DOM) |
| /report performance (median) | 80 | 87 |
| /report HTML document | 861 KB | 426 KB |
| /report LCP | 3.8 s | 3.2 s |
| /themes performance (median) | 82 | 87 |
| /themes LCP | 3.6 s | 3.2 s |

In 2 of the 11 first runs on the new build /report and /themes showed one outlier each (LCP 10.5 s and 15.9 s, a later text element became the LCP element); 12 further runs on /themes gave 3.2 s every time and the old build gave none in 15 runs. Treat that as simulator noise that was seen, not proven.

What changed:

1. **The 608 KB script was the whole string dictionary in both languages.** Client components that imported only a number or date helper from `@/lib/i18n` pulled the whole module (both languages) into the browser. They now import from `@/lib/format` (23 files; type imports stay on `@/lib/i18n`). Rule: a client component never imports a value from `@/lib/i18n`, only types.
2. **The page data carried the dictionary twice on /report** (once in the provider, once as a `t` prop to the report form). `ReportForm` now reads the strings from the provider (the `t` prop is still accepted for tests).
3. **Staff-only strings left out of the root page data.** The root layout sent every string of the language (about 190 KB of text). `src/lib/client-dict.ts` leaves out the office and admin groups; `app/office/layout.tsx`, `app/admin/layout.tsx` and `app/dev/layout.tsx` add their group back (`GroupDict`, nested providers now merge per language). `tests/unit/client-dict.test.ts` guards it: root plus groups equals the whole dictionary, and no client file outside the workspaces uses a group key.
4. **The 66 KB header logo SVG** was preloaded on every page, also on phones where it is not shown (hidden below 640 px). The header and footer logo images are now lazy (header also low priority), so the preload is gone and the hero picture has the bandwidth.

What remains: every page still carries about 370 KB (uncompressed) of strings in its page data, now about 150 KB of text for the root; the next step is more groups (feature areas such as the open-data and budget pages, legal text) or per-page strings. First-load JavaScript is 153 KB gzip, 3 KB over the 150 KB budget in `tests/e2e/perf.spec.ts` (React DOM 70 KB and Next 44 KB are the base; the old state was 304 KB, so that test was failing before). The Bangla heading font file (156 KB) and the 71 KB stylesheet are still loaded; the stylesheet blocks first paint. Playwright (budget test, axe) was not run in this pass (needs a browser); the accessibility markup was not changed.

### Server-only text out of the page data (11 December 2026)

First part of the next speed step. 19 string files that only server components read were still sent to the browser with every page. They are now left out (`SERVER_ONLY` in `src/lib/client-dict.ts`), and `tests/unit/client-dict.test.ts` follows every import from every client component and fails if browser code starts to read one of them.

| Strings in every page's data (uncompressed JSON) | Before | After |
|---|---|---|
| Bangla | 362 KB | 330 KB |
| English | 187 KB | 170 KB |

Checked: unit tests, production build, and 14 pages in each language opened in Chrome from the dev server (no script errors, no sideways scroll). **Not measured:** Lighthouse, and the first-load JavaScript budget (this change does not touch the scripts). Still to do from the 7 December list: split the larger groups that browser code does read, the blocking stylesheet, the Bangla heading font, and the JavaScript budget.

### Home page speed, second pass (11 December 2026)

Method: Lighthouse 13.7.0, mobile, simulated slow 4G and 4x CPU, `next build` then `next start` on this laptop, 5 runs each, median shown. Before = the branch before this pass. Lab numbers, not a real phone.

| Home page | Before | After |
|---|---|---|
| Performance score | 62 | 64 |
| Largest paint (LCP) | 8.6 s | 8.3 s |
| First paint (FCP) | 4.4 s | 4.4 s |
| Total blocking time | 51 ms | 43 ms |
| Page weight | 1,866 KiB | 1,703 KiB |
| 150 KB first-load JavaScript budget (`tests/e2e/perf.spec.ts`) | failed by 37 bytes | passes |

What changed:

1. The Bangla and Latin heading font files carry only the weights headings use (156 → 100 KB, 43 → 30 KB).
2. The background pattern was saved again with fewer shades (183 → 45 KB); it is only used as a mask, so it looks the same.
3. The code that sends reports saved offline is loaded when it is first needed, not with every page.

Tried and not kept:

- **CSS inside the page** (`experimental.inlineCss`): worse. The page grew from 114 to 184 KB compressed, LCP 9.3 s, first paint 5.5 s.
- **Preloading the Bangla heading font:** no difference (8.3 s with and without).

Still slow: the largest paint is the home picture, behind a large page document, the scripts and a stylesheet that blocks the first paint. The next real step is sending fewer strings with each page (splitting the groups in `src/lib/client-dict.ts`); that was not done here. Single runs sometimes came in far faster (4.8 and 6.2 s), so the simulator is noisy.

### Notices track (developer 2): weight of `/` and Lighthouse, measured against `final-round`

Method: `next build` then `next start` on developer 2's Windows laptop, no database. Lighthouse **12.8.2** (not the 13.7.0 of the tables above, so do not compare across tables), mobile, simulated throttling. `final-round` was built from a separate copy on the same machine. Lab numbers, not a real phone.

| `/` | `final-round` | track, flags off | track, flags on |
|---|---|---|---|
| First-load JavaScript, gzip | 151.9 KB | 152.0 KB | 152.0 KB |
| HTML document, raw | 554,765 B | 554,920 B | 556,633 B |
| HTML document, gzip | 105,677 B | 105,701 B | 105,791 B |

**The 150 KB budget of `tests/e2e/perf.spec.ts` is broken (152.0 KB, the test fails with `CI=1`), with the notices flags off and on.** `final-round` alone is already over it (151.9 KB), so the track adds about 0.1 KB and is not the cause. The budget was not changed. The owner of the home page has to decide.

| Page | Build | Performance (runs) | Accessibility | Best practices | SEO | LCP | FCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|---|
| `/report` | `final-round` | 65, 58 | 100 | 96 | 100 | 6.9 to 7.0 s | 3.3 to 3.5 s | 220 to 450 ms | up to 0.006 |
| `/report` | track, flags on | 68, 67, 66 | 100 | 96 | 100 | 6.2 to 6.9 s | 3.3 to 3.5 s | 160 to 190 ms | 0 |
| `/notices` (demo samples) | track, flags on | 69, 70, 70 | 100 | 100 | 100 | 6.1 s | 3.5 s | 100 to 150 ms | 0.006 |

Read with care: one extra `final-round` run of `/report` gave no result at all and was dropped, the runs spread widely, and `/notices` was measured with the demo cookie because no database holds a notice. The numbers show no slowdown of `/report` from the track; they do not show an improvement either.

### Security refresh

See `docs/aibc/security-review-refresh.md`. Headline: 308 of 320 route files use `run()`, the other 12 have their own gate; all 132 public tables have RLS on the live project; `anon` has no write grant; the bundle check is clean (186 files); open findings are listed with severity.

### Full checks (run last, after the fix)

| Check | Result |
|---|---|
| `npm run typecheck` | 0 errors |
| `npm run lint` | 0 errors, 10 warnings (existing, unused variables in tests) |
| `npm test` | 142 test files passed, 1 skipped; 1248 tests passed, 1 skipped |
| `npm run build` (into a separate folder so the dev server kept running) then `npm run check:bundle` | build OK; `OK: 186 files ... no secrets found` |
| `npm run eval` and `npm run eval:gate` | OK; every floor passed (offline dataset; no real model call) |
| `npm run lint:migrations` | OK, 69 migrations |

### Load test, 12 December 2026 (local, one process)

Tool: `npm run load-test` (`scripts/load-test.mjs`, no dependency; it refuses any address that is not this machine). Plain signed-out GET requests to three public pages (`/about`, `/accessibility`, `/help`) in rotation, 3 warm-up requests per page not counted, 20 seconds each run.

Machine: Windows 11, AMD Ryzen 7 7700 (16 logical CPUs), 31 GB RAM, Node 22. Client and server on the same machine, one server process, loopback network.

**Setup that changes what the numbers mean:** the server was started with **no real database**: `NEXT_PUBLIC_SUPABASE_URL` pointed at an address where nothing listens (`http://127.0.0.1:9`) and a placeholder key, so nothing could touch the live project. The sign-in proxy (`src/proxy.ts`) still runs on every request and fails to reach the database, as it would in an outage. These pages do not read the database themselves. So the figures show the app's own rendering cost with a failing session check, not the cost of real queries.

| Server | Concurrent clients | Requests | OK | p50 | p95 | p99 | Requests per second |
|---|---|---|---|---|---|---|---|
| `next dev` (development mode) | 10 | 130 | 100% | 1527 ms | 1882 ms | 1905 ms | 6.4 |
| `next dev` | 50 | 159 | 100% | 7758 ms | 9547 ms | 10465 ms | 6.5 |
| `next start` (production build) | 10 | 830 | 100% | 242 ms | 266 ms | 279 ms | 41.3 |
| `next start` | 50 | 848 | 100% | 1222 ms | 1274 ms | 1825 ms | 41.2 |

What this shows: no errors and no failed requests up to 50 concurrent clients. Throughput stopped rising at about 41 requests per second in production mode, and latency grew in step with the number of clients (queueing on one process), so the single process was saturated at 10 clients already. The development server is about six times slower and says nothing about the live site.

What this does **not** show: any page that reads the database, any signed-in route, the report-sending path, the AI routes, uploads, the shared rate limit under load, Vercel's real serverless behaviour (many instances, cold starts), a real network, or a realistic mix of traffic. It is not a capacity claim for the live site and must not be quoted as one. An earlier run with `/api/health` included was discarded: with the database unreachable that route waits about 7 seconds for every request, which measures the outage and not the route. A load test against a throw-away environment with a seeded database is still **not done**.

## 2. What remains (found, not fixed)

1. Home page weight (above): the document and the shared script are large; needs a decision on how the string dictionary is sent.
2. The garbled row `JK-2026-1004` in the live database (above).
3. Contrast over the hero photograph at desktop width needs a person to look at it.
4. Screens behind sign-in were not scanned by axe or Lighthouse (office queue, map, approvals, themes review, admin panels, report review and send, case view).
5. Lighthouse `/report` and `/themes` best-practices 96: the inspector issue was not read in detail.
6. Console errors: a full audit across navigation would need a recorder that survives page loads.

## 3. Checks that need people, Docker or outside accounts (NOT run)

| Check | Why it was not run |
|---|---|
| Database, RLS and API suites (`npm run test:db`, `test:rls`, `tests/api`) for migrations 0090 to 0132 | Need Docker and a local Supabase; they write and delete data, so they must never run against the live project |
| Restore drill (`docs/aibc/restore-drill.md`) | Needs a scratch database; not repeated |
| Load test with a seeded database, database-backed and signed-in routes (the local run above used no database) | Needs a throw-away Supabase; load must never be aimed at the live project |
| Playwright end-to-end suite | Needs a browser setup and a seeded local database |
| Golden path with each switch group on and off (r11, r2, Dadu, channels, MFA enforcement) | Needs a throw-away environment where switches can be flipped and data written |
| Real phones: matrix of cheap Android and iPhone, slow network | Needs devices and people |
| Real screen reader pass (TalkBack, VoiceOver, NVDA) | Needs a person; `docs/aibc/screen-reader-checklist.md` |
| Bangla conjunct letters on an old Android | Needs the device |
| Bangla speech accuracy of report-by-voice and read-aloud (the speech key works; audio quality has not been heard by a person) | Needs people and phones; results must be published as measured |
| Office queue live refresh with a real staff session on the live site | No staff session in this environment |
| Channel delivery end to end (SMS, WhatsApp, email) | Needs provider test accounts (WP 18) |
| Real authenticator against MFA enforcement | Needs a person and a test admin account |
| Real-model eval run (scheduled workflow) | Needs the deployed app and cost cap; local `npm run eval` is offline |
| Independent penetration test | Needs an outside tester |
| Item 6 of the WP 13 brief (dead flags and "coming soon" screens) | Dead flags: the registry test in `tests/unit/capability.test.tsx` passes (each remaining flag is read by a screen). A site-wide search for "coming soon" wording on screens that work was **not** done |
