# Plan: voice navigation on every page (2026-12-12)

## What already exists (checked in the code)
- The Dadu helper button is on every page (when its page switch is on) and its panel has a microphone (`src/components/dadu/DaduPanel.tsx`).
- `src/lib/helper/navigate.ts` turns Bangla or English words ("রিপোর্ট করতে চাই", "take me to polls") into one page from a fixed table. It never builds an address from the person's words, and skips pages whose switch is off.
- Speech to text uses the browser (`src/lib/speech.ts`, `useSpeech`). Server speech to text exists (`TRANSCRIBE_*`) but no key is set.
- Dadu can read answers aloud (ElevenLabs, 1,000 characters a day).

So voice navigation exists, but it is hidden two taps deep, covers only public pages, and only goes to pages.

## Gaps
1. No one-tap microphone on the page itself.
2. Staff, moderator and admin pages are left out on purpose.
3. No page commands: go back, scroll, read this page, open the menu, change language or text size.
4. Browsers without speech recognition (for example Firefox) get only an error message.
5. No clear notice about where the audio goes.

## Design
- **One mic button on every page**, next to the Dadu button (one combined control on phones so nothing covers content). Press to talk; never listens by itself and never listens in the background.
- **Show what was heard and what will happen** ("Opening: polls"), with a two-second cancel, as Dadu already does.
- **Commands run by fixed rules first** (free, offline, predictable). The AI is asked only when no rule matches and `helper_ai` is on, and it may only pick from the same allowed list.
- **Allowed list by role:** public pages for everyone; office or admin pages only for people whose role can open them (reuse `src/lib/landing.ts`). The server still checks permission on every page.
- **Safe commands only:** open a page, back, scroll, read the page, language, text size, contrast, help. **Voice never submits, sends, deletes, approves, signs out or changes a case.** For those it opens the page and the person presses the button.
- **Accessibility:** keyboard shortcut, a visible listening state, spoken and written feedback, works with large text and both themes.
- **Fallback:** where the browser cannot listen, hide the mic and offer a typed "Where do you want to go?" box that uses the same rules.
- **Privacy:** before first use, one plain line: in some browsers (for example Chrome) speech is processed by the browser maker's servers. We store no audio and log no transcript. Add this to the privacy page and `docs/aibc/data-sovereignty.md`.

## Work packages
| # | Work | Main files | Done when |
|---|---|---|---|
| V1 | Command engine: extend the table with page commands and Bangla phrasings; role-aware list; tests with at least 80 Bangla, Banglish and English phrases, including ones that must do nothing | `src/lib/helper/navigate.ts`, new `src/lib/voice/commands.ts` | Tests pass; destructive words never produce an action |
| V2 | Global mic button and feedback strip, typed fallback | new `src/components/voice/`, `src/app/layout.tsx`, `src/lib/strings` | Works on 375 and 1280 px, both languages, keyboard reachable, nothing covered |
| V3 | Read the page aloud and accessibility commands, reusing the read-aloud and toolbar code | `src/components/voice/`, `AccessToolbar` | Each command works in the browser |
| V4 | Staff commands by role | `commands.ts` | Demo citizen cannot be sent to `/office` |
| V5 | Privacy line, docs, webbook, feature switch `voice_nav` (default off) | docs, strings | Switch off shows nothing |

Order: V1, V2, then V3 to V5. No migration is needed except possibly the switch row.

## Coordinate with
Your developer is fixing the mobile layout. V2 adds a floating button, so build it after their branch is merged, or tell them about it, to avoid two people editing the same layout files.

## Your decisions
1. One mic button beside Dadu, or make the Dadu button itself do voice with a long press? (Recommended: a separate small mic; long press is hard to discover.)
2. Should staff pages be included in the first version? (Recommended: no, public pages first.)
3. Is browser speech recognition acceptable for privacy, or should we pay for a server speech service?

## Not verified
Nothing is built. Bangla recognition quality varies by phone and browser and has not been tested on real devices.
