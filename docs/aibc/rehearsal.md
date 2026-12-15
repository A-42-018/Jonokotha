# Rehearsal pack (WP 14): 5-minute demo, click-through checklists, fallback, known limits

Status: written, **not yet rehearsed by a person**. Nothing below was timed or run on stage. Fill the "Rehearsal log" at the end only with what really happened. Every screen named here is either live, sample or demo; things that are planned are listed in "Planned, not live" and are never shown as working.

Slides: `docs/pitch/jonokotha-pitch-deck.pdf` (draft; fill its highlighted boxes first, see `docs/pitch/README.md`). Rehearse once as slides then demo, and once with the demo failing, using slide 3 instead.

## Before you start (5 minutes ahead)
- [ ] Open the deployed address (or the local production build) and note the address and date in the log.
- [ ] Start from `/demo` ("Start the demo"): the yellow demo banner must be visible. The `JKD-` cases are made in code, not read from the database.
- [ ] Language is Bangla. A phone-size window for the citizen part, desktop for office and admin.
- [ ] Demo sign-in buttons appear only when the server has `DEMO_LOGIN=true` and a password set (`src/lib/demo.ts`). There is no demo admin: the admin screens need a real admin sign-in, so keep them for a short look only if that account is ready.
- [ ] Notifications off, no personal tabs, no real phone numbers or emails on screen. Charge the phone; keep the recorded video (if one exists, `recording-checklist.md`) on the presenter's device.

## 5-minute script (Bangla first; English line in brackets)

| Time | Screen | Say (Bangla) | English meaning |
|---|---|---|---|
| 0:00 | `/demo` | "জনকথা: নাগরিক বাংলায় এলাকার সমস্যা সংসদ সদস্যকে জানায়, আর সমাধান পর্যন্ত অনুসরণ করে। এআই সাহায্য করে, সিদ্ধান্ত নেয় মানুষ।" | Citizen reports in Bangla and follows it; AI assists, people decide. |
| 0:30 | `/demo` banner | "এখানে সব উদাহরণ তথ্য। কোনটি সত্যিকারের, কোনটি নমুনা, কোনটি পরিকল্পিত, পর্দাতেই লেখা আছে।" | Everything here is sample data; labels say which is which. |
| 0:45 | `/report` | One line in Bangla (for example about a pothole). The form fills category and title; show the draft, change one word, send yourself. | Citizen writes one line; AI drafts; the citizen reviews and presses send. |
| 1:45 | `/issue/JKD-2026-0103` | "রেফারেন্স পাওয়া গেল। প্রতিটি ধাপ সময়সহ দেখা যায়, নাম বা ফোন নেই।" | A reference; each step with a time; no name or phone. |
| 2:15 | `/area` (or `/themes`) | Show the area reports with the map, or the AI themes page: each theme links to its sources and staff approve first. | Public view of area reports; themes are drafted by AI, approved by staff. |
| 2:45 | `/office` (demo sign-in, staff) | "অফিস সাজানো সারি দেখে। সহকারী সারাংশ ও উত্তরের খসড়া দেয়; কর্মী সম্পাদনা করে সিদ্ধান্ত নেয়।" Open one case; show the summary and reply draft; edit one word. | Office sees a sorted queue; the copilot drafts; staff edit and decide. |
| 3:45 | `/docs` | "১১৮টি বানানো পরীক্ষায় বিভাগ ঠিক হয়েছে ৯৬.৬% (দ্বিতীয় বার ৯৫.৮%), শুধু শব্দ মেলানোয় ৬১%। এগুলো একজনের লেখা কাল্পনিক উদাহরণ, বাস্তব নাগরিক নয়।" Scroll to "not measured". | 96.6% (16 Nov) and 95.8% (11 Dec) against 61.0% on 118 invented cases from one author (`eval-results.md`). Say that these are not real citizens. |
| 4:30 | `/demo` or `/metrics` | "সত্যিকারের পাইলট অফিস এখনও নেই। সেটাই পরের ধাপ।" | No pilot office yet; that is the next step. |
| 5:00 | stop | Questions: use `demo-kit/qa.md`. If a number is not in `eval-results.md`, say "not measured". | |

Do not say: any partner, MP, office or ministry not in the repository; "safe", "secure", "compliant", "tamper-proof" about the whole product; any figure for cost, users, time saved or reach; that SMS or WhatsApp reporting works; that any review (counsel, native Bangla, security, screen reader) was done. The numbers come from `docs/aibc/eval-results.md`; if a run is repeated, update the line first.

## Click-through checklist per role
Tick only what you saw work in this rehearsal. A box left empty is a finding.

### Citizen (phone width, signed out unless stated)
- [ ] Home loads in Bangla; language switch to English works and back.
- [ ] `/report`: type one line; category and title fill in; draft shown; edit; submit; a reference appears.
- [ ] `/issue/<reference>`: steps with times; no name or phone shown.
- [ ] `/area`: reports list and map; a category filter; "me too" on one report.
- [ ] `/ideas`, `/polls`, `/consultations`, `/projects`: each opens and shows the sample label.
- [ ] `/ask`: send a question (sample data in demo).
- [ ] `/themes`: themes show source links.
- [ ] `/mp`: choose district and thana, representative page opens.
- [ ] `/me` and `/notifications` after demo sign-in (citizen).
- [ ] Offline: turn the network off, open `/offline` or a visited page; the saved-report notice shows.

### MP office (desktop, demo sign-in as staff)
- [ ] `/office`: queue is sorted; filters work.
- [ ] Open one case (`/office/<ref>`): summary and reply draft appear, marked as AI help; edit; save or send a reply yourself.
- [ ] Case history shows the step you just made.
- [ ] `/office/map`, `/office/analytics`, `/office/kpis`: open and load.
- [ ] `/office/themes`: staff approve or reject a drafted theme.
- [ ] `/office/commitments`, `/office/projects`, `/office/polls`, `/office/consultations`: open.

### Admin (real admin sign-in; no demo admin exists)
- [ ] `/admin`: dashboard opens only for an admin; a staff or citizen account is refused.
- [ ] `/admin/audit`, `/admin/ai-runs`, `/admin/ai-evals`, `/admin/moderation`, `/admin/users`, `/admin/flags`, `/admin/health`: each opens.
- [ ] `/admin/appeals` shows "not switched on yet" (planned, see below), not a working queue.

## Fallback plan
| What fails | Do this |
|---|---|
| No network, or the site is down | Play the recorded backup video if it exists (it is **not made yet**, see `recording-checklist.md`); otherwise walk through the screenshots in `docs/screenshots/` and say they are screenshots. Run the local production build only if it was prepared and tested beforehand. |
| The AI model does not answer | The product has a fallback by design: the form still works and the person writes the report themselves; the office queue and case page work without a draft. Say so plainly and continue; do not pretend the draft appeared. Show the measured numbers in `/docs` instead. |
| The database is unreachable | Use demo mode (`/demo`): its `JKD-` cases come from code and do not touch the database. |
| Demo sign-in buttons missing | The server switch `DEMO_LOGIN` is off; show the office part from the screenshots or the replay on `/demo`. Do not type real credentials on screen. |
| Bangla voice or other media fails | Skip it; the script does not depend on voice. |
| A page looks wrong | Say "known limit" only if it is in the list below; otherwise note it in the log and move on. |

## Honest known limits (say these if asked)
- No pilot office, no real citizens yet; the demo data is invented.
- The accuracy numbers come from 118 invented cases, one author, one run; the AI quality on real Bangla reports is not measured.
- The reviews are not done: counsel, native Bangla speaker, security test, screen reader (`docs/aibc/signoffs.md` rows are empty).
- Bangla wording on newer screens is a draft awaiting a native review; the Bangla voice quality has not been heard by a person.
- Home page speed is below target on a simulated phone (Lighthouse mobile about 68, see `hardening-report.md`); first-load JavaScript is within the 150 KB budget at the last build (about 149.6 KB gzip, measured on a production build, Playwright not run).
- Database, RLS and API test suites and Playwright were not run in the environment that prepared this pack (no Docker, no browser run).
- SMS and WhatsApp reporting is planned, not connected. Realtime updates are planned; the bell polls.
- A live record (`JK-2026-1004`) has a garbled stored title; do not open it on stage until it is fixed.

## Planned, not live (never show as working)
Public meetings, the appeals admin panel (the screen says it is not switched on), search synonyms (some Bangla/English searches miss), sending of nudges (the ladder only shows what is late; nothing is sent), the staff priority-setting screen, and evidence file upload (for now one link can be given). Where a screen mentions them it says "not switched on yet". Checked 2026-12-07: no page, string or demo-kit document claims them as live; the demo-kit README lists them as "planned, not live".

## Rehearsal log (empty until it happens)
| Date | Who | Address | Time taken | What failed | Fixed? |
|---|---|---|---|---|---|
| | | | | | |
