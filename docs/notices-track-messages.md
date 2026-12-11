# Notices track: notes to send, and decisions to make

## Messages for other owners (drafts, none sent)

Copy each one to the person who owns that area. All of it is on the branch `notices-track`; none of it is on `main` or `final-round`.

**1. Owners of WP A and WP B1 (AI calls)**

> On `notices-track`, `src/lib/ai/run.ts` has a new optional `documents` option (PDF blocks sent before the text). It is additive: calls without it send the same message as before. Please check it does not collide with your work in that file.

**2. Owner of ingestion**

> On `notices-track`, `src/lib/ingest/fetcher.ts` now refuses any address that is not a public host name (an IP address, a name without a dot, `.localhost`, `.local`, `.internal`, `.home.arpa`) with "not a public host". This applies to all ingestion, not only notices. It checks the name only, not the address it resolves to. Does any source you use need one of these?

**3. Privacy owner (needs a yes or no)**

> The notice collector can ask the model to summarise an official notice. Page text is redacted first, but an attached PDF cannot be redacted. It is sent only when the notice is a PDF or the page says almost nothing, and not when the title says it is a list of people; a list the title does not name could still be sent once. Do you agree? The switch `notice_ai_drafts` stays off until you do. Also: the new privacy text is only a draft in `docs/aibc/privacy-notice.md`; the `/privacy` page and the policy version are unchanged.

**4. Owner of the home page**

> First-load JavaScript on `/` is 152.0 KB gzip against the 150 KB budget. `final-round` without the notices track measures 151.9 KB, so it was over before. Who trims it, or does the budget change?

## Decisions for the user

| ID | Question | What is known |
|---|---|---|
| D-01 | Video limits | Built as 50 MB, 180 s, sound off by default. No real phone has been measured (`docs/video.md`). |
| D-02 | Add the Mediabunny library, for faster video compression (NT-V3)? | npm registry, version 1.66.6: licence MPL-2.0 (changes to the library's own files must be published; the app's other code is not covered); two dependencies, both type definitions; 11.9 MB unpacked on disk. The size that would reach the browser has **not** been measured: that needs the package installed. |
| D-03 | How long are videos kept? | Needs legal advice. The mechanism is built; screens say it is not decided. |
| D-04 | SMS or WhatsApp for urgent notices? | Costs money; would be done in BM-6 and metered in BM-3. |
| D-05 | Allow official domains beyond the Bangladesh government suffix? | Only that suffix is allowed now. |
| D-06 | Switch the flags on in production, and merge the track? | Not before the release checklist in `docs/notices-track.md`: no migration has ever run. |

Also undecided: whether to build the Phase 7 leftovers (publisher statistics by agency and district, an office's member list, the audit trail on a publisher's notice, scopes below seat level).
