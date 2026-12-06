# Report flow (WP 5)

What it does, what is real, what is planned.

- **Draft first, sign in at send (real).** `/report` no longer redirects a signed-out visitor. The whole draft is kept on the phone (local storage). At the last step the button reads "Sign in and send" and goes to the sign-in page, which returns to `/report` with the draft restored. Photos are not kept across sign-in; the screen says so. If the session ends during sending, the draft is kept and a sign-in link appears.
- **Fewer taps (real).** After the AI draft, "Check the draft" jumps straight to the review step (up to three taps fewer). Place and photos stay one tap away through the review rows.
- **What happens next and reply target (real, needs migration 0098).** `GET /api/v1/report-help/reply-target` reads the office's own configured targets (`sla_policies`, migration 0011; most specific policy wins). The card shows "about N hours/days" as the office's goal and says it is not a promised time. If no policy exists it says plainly that no target is set. No date or clock time is ever shown.
- **What helps the office (real).** Three short tips per report type, plain text (`src/lib/strings/reportFlow.ts`).
- **Photo coach (real, on the phone).** Brightness and sharpness are measured on a 160 px copy drawn in the browser (`src/lib/photo-quality.ts`). Nothing is uploaded for it; the tip never blocks sending. Thresholds are rough tuning values.
- **Similar reports nearby with "Me too" (real, needs migration 0098).** `GET /api/v1/report-help/similar` returns open public reports of the same type within about 1 km, matched on the approximate public point. Private reports are never returned; the answer carries no coordinates. The browser rounds the pin to about 100 m before asking. "Me too" uses the existing `POST /issues/{ref}/affected` and needs sign-in.
- **Receipt (WP 2) on the success screen.**

Not run here: database and API tests (no Docker/Supabase), browser checks at 360 px (checked by reasoning and unit tests only). Planned: a video button (WP 17 slot is marked in `EvidenceStep.tsx`) and a clarity helper.
