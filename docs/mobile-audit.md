# Mobile UI audit (2026-12-12)

Scope: layout, alignment, spacing and sizing on real phone widths. No behaviour, route, API, permission, migration or feature-flag changes.

Method: `npm run dev` with a local-only `.env.development.local` (placeholder Supabase URL/key so the client does not crash; `NEXT_PUBLIC_FLAG_RELEASE11=1`, `NEXT_PUBLIC_FLAG_DARK_MODE=1`, `NEXT_PUBLIC_FLAG_DADU=1` to see the gated areas; file is git-ignored and removed at the end). Citizen pages checked with the `jk_demo=1` cookie (the site's own simulated demo mode, `/demo`), so no real database or secrets were used. Signed-in staff/admin screens have no working demo sign-in without a real Supabase project (`DEMO_LOGIN` needs real seeded accounts), so those were checked with the existing `/dev/screens/[name]` review harness (already in the repo for exactly this purpose) instead; this is noted per page below.

Breakpoints: 360×800, 375×812, 390×844, 414×896, 768×1024 (portrait), one phone in landscape. Bangla/English via the `lang` cookie, dark/light via `localStorage["jonokotha:theme:v1"]`, text size via `localStorage["jk-text-size"]`, contrast via `localStorage["jk-contrast"]`.

Legend: 🔴 fixed, 🟡 fixed (minor), ⚪ checked, no issue, ❓ could not check.

## Home `/`, header, bottom tab bar, Dadu button

| Width | Finding | Fix |
|---|---|---|
| 360–414 | 🔴 The quick-settings gear tab (`QuickSettings.tsx`, fixed at a device-remembered `top: 55%` by default) sat on top of the hero "জানান →" send button and the second row of category chips on first visit (nobody has dragged it yet), on every phone height tested. | Changed the tab's default vertical position from 55% to 73%, a band clear of the hero card above and the Dadu helper button below on 800–896px tall screens. Still fully user-draggable, same behaviour. |
| 360, A+ (xlarge text) | 🔴 `min-h-11`/`min-w-11` scale with the root font, so at 125% text the header's area-picker, bell, language switch and sign-in button all need ~25% more room; the header row (`TopNav.tsx`) is deliberately one row that never wraps, and the only item allowed to shrink (the area-picker wrapper, `min-w-0 shrink`) was squeezed from 44px down to about 1–2px — effectively gone — while the rest kept their full size. | Gave the picker wrapper a real floor (`min-w-11` instead of `min-w-0`) so it can never shrink below a touch target, and made the header's language switch fall back to its short "EN"/"বাং" form (it already did this under 360px) whenever the text size is "large" or "xlarge" on a phone/tablet width, freeing the room the picker now keeps. |
| 360, A+ (xlarge text) | 🟡 Observed, not changed: at xlarge text the Dadu helper button (fixed, bottom-anchored) can touch the hero heading's last line on the very shortest phone height (800px) if a banner also pushes content down (e.g. the demo banner, or the not-yet-live home notices card). Button stays tappable; this is a floating action button sitting over scrollable content, same as it does further down the page. Left as-is: fixing it fully would mean a scroll-aware (behavioural) change, outside this task's scope. |
