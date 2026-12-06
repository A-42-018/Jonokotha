# Group 4: People and devices for real checks

Checklist to hand to the reviewer. Rows to fill: `docs/aibc/signoffs.md`, IDs `4.1` onward. These checks need real people and real hardware. WP 13 runs them; this page tells them what to do.

**Who:** Testers with a screen reader, a cheap old Android phone and an iPhone, speakers of Bangla from different districts and ages, and one real staff member.

## What to look at

- `docs/aibc/screen-reader-checklist.md`: TalkBack and VoiceOver through report, issue page, MP finder and help.
- `docs/aibc/pilot/device-matrix.md`: devices D1 to D4 and conditions C1 to C8 (C6 is the Bangla conjuncts: ক্ষ, ঙ্গ, র‍্যা, ত্র).
- the speech-test route `/api/v1/admin/ai/speech-tests` (no admin screen yet) and `docs/aibc/pilot/ai-real-use.md` section on Bangla speech: record word accuracy for report-by-voice and for read-aloud.
- A real staff session on the live site: the office queue, the live refresh, an approval (needs the staging address from group 8).

## What a pass looks like

- Every control is named, order makes sense, errors are announced.
- No broken glyphs, no clipped text at 200% zoom on the old phone.
- Speech accuracy is written down as measured, whatever it is, with the number of speakers and places.
- The staff member completes acknowledge and refer without help and says what confused them.

## What to write back

- Who (initials are fine), device and browser, date, what failed, with screenshot references.

## Already checked by machine

- Automatic accessibility checks at 375 and 1280 px in Bangla and English are in the Playwright suite (not re-run in this working tree on 2026-12-06: Playwright needs a browser and a running stack).

Nothing on this page is a sign-off. Leave the register empty until the person has done the check.
