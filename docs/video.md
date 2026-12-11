# Video: recording, size, upload and what was measured

Owner: notices track, package NT-V2 (migration 0309). The earlier package NT-V1 (migration 0300) made the existing video upload correct; this one makes it work on a poor connection and a small phone.

**Status, said plainly.** Everything in this file was written by a developer with no Supabase access, no Docker and no real phone. The code and the unit tests exist and the unit tests pass. **None of the spikes below has been run on a device or against hosted Storage.** Every measurement cell is empty on purpose: a number goes in only after someone measures it. The sizes in "Estimates" are arithmetic from bit rates, not measurements.

## How a video travels

1. The person records in the page (`VideoRecorder`), chooses a file, or uses the phone's own camera app. `checkVideo` looks at the size, the real container type (first bytes) and the length on the phone.
2. A file over 15 MB, or over the 50 MB cap, is offered "make smaller" (`video-shrink.ts`: the video is played into a 480p canvas and recorded again in real time). The original stays on the phone; the smaller copy is what is chosen. Over the cap, this is the only way to send it. Without `MediaRecorder` and canvas capture the person sees the size message instead.
3. The report is sent first, then the photos, then the video. The success screen is already showing while the video goes, with a percentage.
4. `POST /issues/{ref}/video` gives a slot (and, only when the server flag `video_resumable` is on, a resumable address). The file goes either to the signed URL in one request (the default) or, with the flag on, in 6 MB chunks (`tus-lite.ts`) that can resume after a cut. A refusal of the resumable path falls back to the signed URL for the same slot.
5. `POST …/video/{id}/complete` makes the server read the start and end of the stored file, confirm the real type and a video track (3GP included), the length, and run the malware hook. The video then waits for office review like a photo.
6. If the phone has no signal at any point, the file is kept in IndexedDB (`media-queue.ts`) under the report's queue id, and is sent by itself when the phone is online again. A video that was saved with an offline report waits until that report has its reference. The list of waiting videos is on "my reports" and can send now, retry or discard.

## Limits and settings

| Setting | Value | Where |
|---|---|---|
| Largest file | 50,000,000 bytes | `MAX_VIDEO_BYTES` in `src/lib/video.ts` and `src/lib/video-client.ts` (a unit test keeps them equal); bucket `issue-video` in 0309 |
| Longest video | 180 seconds | `MAX_VIDEO_SECONDS` (same two files); the recorder stops itself there |
| Types | MP4, WebM, QuickTime, 3GP | `video-sniff.ts` (brand decides, not the file name); 3GP also needs a video track |
| Videos a person may start in 24 hours | 5 (starting figure) | `app_settings.video_daily_limit`; `video_start_allowed()` |
| Recording picture | about 854×480, 24 frames a second, 600 kbit/s video, 32 kbit/s sound | `video-record.ts` |
| Resumable chunk | 6 MiB | `RESUMABLE_CHUNK` (the Storage service asks for exactly this) |
| Resumable upload | off | server flag `video_resumable` (0309 inserts it off) |
| Make smaller offered | above 15 MB | `SHRINK_OFFER_BYTES` |

## Estimates (arithmetic, not measured)

| | Per minute |
|---|---|
| No sound: 600 kbit/s | about 4.5 MB |
| With sound: 632 kbit/s | about 4.7 MB |
| 180 seconds with sound | about 14 MB |

Real encoders overshoot or undershoot their target, and a phone may ignore the bit rate. The measured column below stays empty until it is filled from real recordings.

## Codecs

The recorder takes the first type the browser says it can record, in this order: MP4 with H.264 (avc1), WebM VP9 with Opus, WebM VP8, plain WebM. Uploads accept MP4, WebM, QuickTime and 3GP by their first bytes. A phone that records HEVC inside MP4 or QuickTime is accepted by the container check, and the office's browser may not play it: the page offers a download then.

## Storage and data cost (assumptions, not measurements)

Every figure here is an **assumption** used to size the service; replace each with a measured or billed number.

| Assumption | Figure |
|---|---|
| Typical clip: 60 seconds recorded in the page, with sound | about 4.7 MB |
| Largest recorded clip: 180 seconds | about 14 MB |
| Largest chosen file | 50 MB (the cap) |
| 1,000 reports with a typical clip | about 4.7 GB stored |
| 1,000 reports with a file at the cap | about 50 GB stored |
| Data a citizen spends to send a typical clip | about 5 MB, more after a failed single upload (the resumable path, when on, resends only the unfinished part) |
| Data an office or reader spends to watch it once | about the size of the file |

Nothing is downloaded until a person taps play. The price per GB is not stated here: read it from the hosting plan on the day. Nothing is deleted by age until the retention period is decided (`docs/runbooks/video-operations.md`).

## The spikes

Run them with the review page `/dev/video-spike` (`src/components/dev/VideoSpike.tsx`). It exists only in a development build, or in a preview deployment that sets `VIDEO_SPIKE=1` on purpose; **never set that on the live site**. Each button writes a block of JSON. Paste the result into the matrix.

### Spike 1: resumable upload on hosted Storage

- Question: does the project's Storage accept a resumable (TUS) upload, and can it be authorised with the signed upload token the server already creates?
- **Not run.** It needs a hosted project and a signed-in session. Whether the resumable endpoint accepts a signed upload token was **not confirmed** from the documentation available while writing this, so it is treated as unknown.
- What was built instead (the safe path): migration 0309 contains the insert-only fallback policy `issue_video_own_slot_insert` on `storage.objects` (only a signed-in person, only in `issue-video`, only the path of their own `awaiting_upload` video row; no select, update or delete). The plain signed upload stays the default. The resumable path is code-complete and unit-tested against a fake server, and is switched on only by the server flag.
- The page's "Run the resumable upload" button tests this fallback variant with the person's own session: it makes a slot, sends zero-filled bytes, cuts after the first 6 MB chunk, resumes, and cancels the slot.
- To pass: second try reports `resumed: true`, the object exists in the bucket afterwards, and the chunk sequence has no repeated range. Then, and only then, the Supabase teammate sets `video_resumable` to on.
- Result: _not run_.

### Spike 2: what each browser can record

- Question: which of the recorder types does each browser accept, and how many MB a minute does a real recording use?
- **Not run on any device.** Fill the matrix from the page's "List what this browser supports" and "Record 10 s" buttons.

| Phone and browser | Type chosen | No-sound MB/min | Sound MB/min | Can it record in the page | Wake lock | IndexedDB | Notes |
|---|---|---|---|---|---|---|---|
| Low-end Android, Chrome | | | | | | | |
| Samsung phone, Samsung Internet | | | | | | | |
| iPhone, Safari | | | | | | | |
| Facebook in-app browser (Android) | | | | | | | |
| Facebook in-app browser (iPhone) | | | | | | | |
| Desktop Chrome with a fake camera (the automated e2e) | | | | | | | |

### Spike 3: how long the "make smaller" re-encode takes

- Question: for a 60 second clip, how long does the canvas re-encode take on a low-end phone, and does it stall?
- **Not run on any device.** It plays in real time, so a 60 second video should take about 60 seconds if the phone keeps up; whether low-end phones do is the unknown.

| Phone | Source MB | Seconds | Seconds of work per video second | Result MB | Stalls over 3 s | Notes |
|---|---|---|---|---|---|---|
| | | | | | | |

### Spike 4: does the hosting plan allow 50 MB files

- Question: the bucket is set to 50 MB in 0309, but a hosted project also has a global file size limit. If that is lower, the bucket limit is not the effective one.
- **Not run.** Check the Storage settings of the hosted project, or upload a file above the limit with the spike page (set "Size in MB" to 55 and see whether it is refused).
- If the global limit is lower than 50 MB: lower `MAX_VIDEO_BYTES` in `video.ts` and `video-client.ts` to match (the unit test then still passes) and lower the bucket limit; the "make smaller" path is the way people send a longer video.
- Result: _not run_.

## What was not tried, so nothing here should be read as working on a device

- No real phone, no hosted Storage, no database. Desktop Chrome with a fake camera ran `tests/e2e/video.spec.ts` (record, send, no signal then send, daily limit) against a mocked server. Canvas re-encode, IndexedDB with a full disk, the wake lock and the resumable path were tested only with fake browser parts.
- Fragmented MP4 from some browsers' recorders may have no length in its header. The server then has no figure to compare with the one the phone reported; whether `inspectVideo` accepts that for real recordings is unconfirmed.
- The poster frame of a recorded WebM, and playback of a recorded clip in the office, were not looked at.
- Pause and resume of a single upload by the person is not built; cancel (stop shrinking), retry (the waiting list) and automatic resume are.
- The faster compression with WebCodecs is NT-V3 and is not here.

## For the Supabase teammate

Apply `supabase/migrations/0309_video_record.sql` after 0300 and 0032. It is written to be re-run safely and has **not** been applied or run against a database.

```powershell
npm run lint:migrations
npm run test:db -- tests/db/video-record.test.ts
npm run test:api -- tests/api/video-record.test.ts
npm run test:e2e:nt
```

Then, in order:

1. Confirm the bucket: `issue-video` has `file_size_limit` 50000000 and allows `video/3gpp`. Compare with the project's global Storage limit (spike 4).
2. Run spikes 1 to 3 on real phones and fill the tables above.
3. Only if spike 1 passes, set `video_resumable` to on (Admin → feature flags). With it off, uploads use the plain signed URL exactly as before.
4. Look at `video_daily_limit` (starts at 5) against real storage cost, and `video_storage_alert_bytes` from 0300.
