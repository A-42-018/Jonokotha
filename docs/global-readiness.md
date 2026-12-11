# Global readiness

Jonokotha runs in Bangladesh only. This page says what is already configuration, what is still tied to Bangladesh, and what a second place would need. No office, partner or user outside Bangladesh is claimed.

## What is already configuration

| Setting | Where |
|---|---|
| Country pack: languages, currency, date format, time zone, administrative levels, phone format, official web domains, notice readers | `src/lib/country/` (one file per country) |
| Which pack is active | `app_settings.country_code` in the database (`supabase/migrations/0036_country_adapters_open311.sql`), else Bangladesh |
| Areas, offices, agencies, categories, helplines | Database tables, not code |
| Interface language | Bangla and English; every visible string has both (`src/lib/strings/`) |

## Second place: West Bengal, India (draft)

Chosen because the language is the same, so the Bangla interface and the Bangla AI path carry over, while currency, phone numbers, levels of government and official domains all differ. That tests the pack without also testing a translation.

The draft is `src/lib/country/west-bengal.ts`. It is shown on `/admin/countries`, is **not** in the adapter registry and cannot be switched on.

| Needed before it could run | State |
|---|---|
| Languages, currency, time zone, level names, phone format, domain suffixes | Drafted in the pack |
| Emergency and helpline numbers, each from an official page with the date checked | Not collected. Left empty on purpose |
| Areas and boundaries from a source whose licence allows reuse | Not collected |
| Agency directory with a source link per entry | Not collected |
| Legal review: data protection law of India, where data is stored, rules on elected representatives | Not done |
| A local organisation to run it with | None. No contact has been made |
| Wording check by speakers there (West Bengal Bangla differs in some everyday and official words) | Not done |

## Still tied to Bangladesh in the code

Found by searching the source on 2026-12-11. Each one is a change to make before a second country could go live.

| Tied to Bangladesh | Where |
|---|---|
| The emergency number 999 is written into screens and fixed guidance, and does not come from the pack | `src/components/EmergencyNote.tsx`, `src/components/SiteFooter.tsx`, `src/lib/emergency.ts`, `src/lib/intake-v2.ts`, `src/lib/helper/intents.ts` |
| The locale `bn-BD` is used directly for speech and number formatting | `src/lib/tts.ts`, `src/lib/transcribe.ts`, `src/lib/readaloud.ts`, `src/components/report/useSpeech.ts` and a few screens |
| Bangladeshi phone patterns outside the pack | `src/lib/pii.ts`, `src/lib/report.ts`, `src/lib/channels-api.ts` |
| Wording that names the Bangladeshi system (MP, upazila, union) | `src/lib/strings/` |

The phone patterns in `src/lib/pii.ts` matter most: until they cover the new country, personal numbers would reach the model.

## Open standard for other tools: Open311

Jonokotha serves its public reports in the [Open311 GeoReport v2](http://wiki.open311.org/GeoReport_v2) format, read only, so a city's or a researcher's existing tools can use them without custom code. It is **switched off** (feature flag `open311_api`) until an operator decides to expose it.

Base path `/api/v1/open311/v2/`; every path ends in `.json` or `.xml`.

| Request | Returns |
|---|---|
| `GET discovery.json` | The endpoint and the formats |
| `GET services.json` | The report categories as services, with `service_code` such as `JK-ROADS` |
| `GET services/{service_code}.json` | One service definition |
| `GET requests.json` | Public reports. Filters: `service_request_id`, `service_code`, `start_date`, `end_date`, `status` (`open`, `closed`), `jurisdiction_id`. Last 90 days by default, at most 1000 |
| `GET requests/{service_request_id}.json` | One report |

What leaves: the public view only, with an approximate location, no reporter and no title. Sample data is hidden unless `include_sample=true`. `POST` is refused with 403, because a report needs a verified account. Code: `src/lib/open311.ts`.

## Language

Every interface string exists in Bangla and English. On 2026-12-11 eleven public pages were opened in English (home, report, pricing, for offices, results, funding, about, help, notices, plus transparency and privacy) and the only Bangla left was the language switch and the text of sample reports. Pages behind sign-in were not checked this way. A third language would need a new set of strings and its own AI evaluation; accuracy measured on Bangla says nothing about it (`docs/aibc/bias.md`).

## Prices outside Bangladesh

`/pricing` shows each plan in taka and in US dollars. The dollar figure is a conversion for international readers at a fixed rate (`src/lib/plans.ts`), not a price for another market. Prices for a second country are not set.
