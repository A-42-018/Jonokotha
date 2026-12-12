# Data sovereignty and privacy (DRAFT)

## Data we handle
Citizen account (email/phone, display name), report text and area, optional
voice transcripts, case events. Personal contact data is kept separate from
public case content; the public issue page shows no personal data.

## Where data lives
- Postgres (Supabase) with Row Level Security. **Current project region: Oceania (Sydney, ap-southeast-2)**, free tier. Bangladesh has no nearby
  Supabase region; document the residency and latency trade-off before submission.
- Report text is sent to the model provider (Anthropic) for drafting and
  summaries. Inform users; send only the report text, never contact details.
- Browser speech-to-text may be processed by the browser vendor; typing is
  always available.

## Office priority sort (on demand)
When an office manager presses "Sort the problems with AI" (`POST /api/v1/office/ai-sort`), the model provider (Anthropic) processes, for each open case sent:
category, title, description (first 1500 characters), area, duration, who is affected, the "me too" count and the number of photos and videos.
Phone numbers, emails and ID-length numbers are removed first; no reference number, database id, reporter, staff name or file is sent. Nothing is sent on page
load or on a new report. The model-call log keeps a hash of the input and not the answer. The stored suggestion (level, one-sentence reason, short facts) is
visible only to that office and administrators and is deleted with the case. It is off by default (`ai_priority_sort`). Privacy notice wording: to be checked
by the team before this is switched on.

## Read-aloud and the speech provider
When a speech provider is configured (ElevenLabs, through `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID`), it acts as a processor of the text that is read aloud:
the server sends it that text and receives audio. Only public notice and reply text already on the screen is read, never a citizen's contact details. Phone numbers,
emails and ID-length numbers are removed on the server before the text leaves it, and the text is not stored by us. The app says on screen when audio comes from an outside
service. We have not reviewed the provider's own data-handling terms: that review is open. Spending is capped by a daily character limit (`TTS_DAILY_CHARS`, default 20000,
counted per server instance); at the cap, or when the provider fails or is not configured, the app falls back to the phone's own voice (bn-BD), which sends nothing anywhere.
How well the Bangla voice sounds on phones is not measured yet.

**Dadu's spoken answers (`POST /api/v1/helper/speech`).** Dadu's server voice uses the same provider: ElevenLabs is the processor of the sentence Dadu reads aloud, with the model named in `ELEVENLABS_MODEL` (default `eleven_v3`). It receives only the text of the answer shown on screen, after phone numbers, emails and ID-length numbers are removed and numbers are written out in Bangla words; no account, name or contact detail goes with it, our server does not log or store the text (only a short-lived in-memory clip cache holds the audio), and the key stays on the server. Microsoft Azure Speech remains the fallback when ElevenLabs is not set up, and the browser's own voice (nothing leaves the phone) when neither is. A daily character cap per server instance limits spending (`DADU_SPEECH_DAILY_CHARS`; without it 1000 for ElevenLabs, because its plan is a small monthly allowance, and 15000 for Azure). **Open:** no native Bangla speaker has listened to the ElevenLabs voice yet, so its Bangla quality and pronunciation of numbers are unmeasured; the provider's own data-handling terms have not been reviewed by us.

## Voice navigation (the microphone button on every page)
Off by default (`voice_nav` in `feature_flags` and `NEXT_PUBLIC_FLAG_VOICE_NAV`). It listens only after a person presses it. Before the first use the screen says:
"Some browsers (for example Chrome) process speech on the browser maker's servers. We store no audio and log no transcript."
The words are matched to a fixed list of pages and commands on the person's own device: they are not sent to our server or to an AI model, and not stored or logged.
Only the fact that the line was accepted is kept, in the browser. Where the browser cannot listen, the person types instead.

## What reaches the model provider
Before any call to the model, phone numbers, email addresses and ID-length
numbers (Bangla and English digits) are replaced with placeholders (`src/lib/pii.ts`,
unit-tested). The citizen is told what was removed. Names and street addresses
are not detected automatically, so the report form should tell citizens not to type them (frontend task).
Reports are also redacted before they are stored, because case pages are public.

**One exception (branch `plan-build`):** when a citizen chooses to add a photo of a written page, the photo is sent to the model as it is, because
a picture cannot be redacted before it is read. The screen says it goes to the AI and suggests covering names and ID numbers. Location and camera data are
removed from the file first, neither the photo nor the model's reading is stored, and phone, email and ID numbers are removed from the text that comes back.
The privacy notice says this (version 0.2). The feature has no off switch, and the wording is still part of the legal review.

## What is public
Public pages read only the views `public_cases` and `public_case_events`
(migration 0003). They omit `reporter_id`, staff ids and contact data. The raw
`cases` table is readable only by its owner and by staff (Row Level Security).

## Controls
- Secrets only in server environment variables.
- RLS on every table; staff status changes write an event row; full audit log in Phase 1.
- Rate limits on report drafting and submission; request size caps.
- Retention and deletion policy: proposal only, to be decided by the team and built in Phase 3 (export, correction, deletion jobs).

## Open items
- [ ] Pick the Supabase region and record the reasoning.
- [ ] Review the Anthropic data-handling terms and add a user-facing notice.
- [ ] Add consent text on first report.
