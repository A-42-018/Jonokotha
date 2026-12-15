# Feature flags and capability labels

- Flags are rows in `feature_flags` (`GET /api/v1/features` is public). Change with `POST /api/v1/admin/feature-flags {key, enabled, data_status?}` (admin, audited). Caches expire within 15 seconds per server instance.
- Switching a flag off makes its routes answer 404 `feature_disabled`; clients should hide the feature. Use it as the kill switch for `idea_comments`, `polls` and `video_reports` if abuse appears.
- `data_status` labels what users see: `live` (real, current), `sample` (example content), `demo` (demo account data), `planned` (not built or not confirmed). Never mark something `live` that is not. `official_registration`, `sms_verification` and `open311_api` stay `planned` until the matching integration or release exists.
- Every response carries `data_status`; records that say `is_sample`/`is_demo` override a `live` flag.

## The two switches each page needs

A page shows when **both** are on:

1. **Host switch**: an environment variable `NEXT_PUBLIC_FLAG_<NAME>=1` on the host, read at build time, so redeploy after changing it. Off means the page does not exist (404).
2. **Database switch**: the `feature_flags` row above, changed at `/admin/flags`. Off means the page says it is not switched on.

## Smoke test, 11 December 2026

Run on a developer machine with every host switch on, against the live database, **viewing only**: nothing was typed, saved or sent, so no form was tested. Public pages were opened signed out at phone width; office pages signed in as an office staff member. Database switches were left as they were.

| Part | Pages | Host switch (`NEXT_PUBLIC_FLAG_…`) | Database switch | Database today | What was seen |
|---|---|---|---|---|---|
| Consultations | `/consultations`, `/office/consultations` | `CONSULTATIONS` | `consultations` | on | Loads |
| Commitments | `/commitments`, `/office/commitments` | `COMMITMENTS` | `commitments` | on | Loads |
| Area priorities | `/priorities`, `/office/priorities` | `PRIORITIES` | `priority_ranking` | on | Loads |
| Polls and surveys | `/polls`, `/office/polls` | `SURVEYS` | `surveys`, `polls` | on | Loads |
| Office extras | office pages above | `OFFICE_RELEASE11` | `exports` and others | on | Loads |
| Budget | `/budget`, `/office/budget` | `BUDGET` | `budget_transparency` | on | Loads |
| Regional overview | `/office/region` | `REGIONAL` | `regional_admin` | on | Loads |
| Participatory budgeting | `/budgeting`, `/office/budgeting` | `BUDGETING` | `participatory_budgeting` | off | Says not switched on |
| Open data | `/open-data` | `OPEN_DATA` | `open_data` | off | Says not switched on |
| Volunteers and kiosks | `/volunteer`, `/office/volunteers` | `ASSISTED` | `assisted_reporting` | off | Says not switched on |
| Right to Information | `/rti` | `RTI` | `rti_helper` | off | Says not switched on |
| MP records | `/mp-records` | `MP_RECORDS` | `mp_records` | off | Says not switched on |
| Notices | `/notices`, `/notices/area/<key>` | `NOTICES` | `gov_notices` | off | Says not switched on |
| Government directory | `/gov` | `GOV_DIRECTORY` | `gov_directory` | off | Says not switched on |
| Area events (office) | `/office/events` | `AREA_EVENTS` | `area_events` | off | Said "could not load" with a retry button. **Fixed**: now says not switched on |
| WhatsApp and SMS | `/help/channels`, `/settings` | `CHANNELS` | `whatsapp_intake`, `sms_intake`, `sms_verification` | off | Says coming soon. Also needs the provider accounts |
| Publisher | `/publish` | `PUBLISHER` | `gov_publishers` | off | Only the signed-out page was seen (asks to sign in) |
| Mina helper | every page | `DADU`, `DADU_AI`, `DADU_VOICE` | `helper`, `helper_ai`, `helper_speech` | off | No page errors with the host switch on; the helper itself was not used |
| Read aloud | issue pages | `READ_ALOUD` | `read_aloud` | off | Not tried |
| AI priority sort | `/office` queue | `AI_SORT` | `ai_priority_sort` (migration 0317) | not applied | Not tried live. Seen with the demo sample only |

**Not tested**: every `/admin` page (no administrator sign-in in this test; that includes `R2_ADMIN` and `GOV_ADMIN`), `MP_WORKS`, `AREA_BOARD`, `HOME_NOTICES`, `DARK_MODE`, the video switches (`VIDEO_RECORDER`, `VIDEO_SHRINK`, `VIDEO_WEBCODECS`, which need a camera), and anything that saves.

`NEXT_PUBLIC_FLAG_RELEASE11=1`, `NEXT_PUBLIC_FLAG_RELEASE2=1` and `NEXT_PUBLIC_FLAG_NOTICES_TRACK=1` each switch on a whole group.

## Suggested first set for the demo

The parts that are on in the database and loaded cleanly: `CONSULTATIONS`, `COMMITMENTS`, `PRIORITIES`, `SURVEYS`, `OFFICE_RELEASE11`, `BUDGET`, `REGIONAL`. Leave the rest off until someone has turned on the database switch and tried saving once.
