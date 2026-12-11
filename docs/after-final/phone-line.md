# A phone line for complaints

For people without a smartphone, or who cannot read or type. **Nothing is built**: it needs a telephone number and a telephony provider, which the team has to arrange.

## The call

1. Answer in Bangla. Say first: "If anyone is in danger, hang up and call 999."
2. Say that the call is recorded to write down the complaint, and that the recording is not kept. Press 1 to agree; anything else ends the call.
3. Ask the area, then "Tell us the problem", up to two minutes.
4. Read back a short summary. Press 1 to send, 2 to say it again.
5. Send the reference number by SMS.

## How it fits what exists

| Step | Existing piece |
|---|---|
| Speech to text | The transcription service (`src/lib/transcribe.ts`) |
| Draft with category | The intake draft, with its emergency rules (`src/lib/intake-v2.ts`) |
| Consent without an account | The assisted-report consent record (migration 0081) |
| SMS with the reference | The SMS sender (`src/lib/channels/provider.ts`) |

New work: the provider's webhook with its signature check, a report channel called `phone`, and a rule for who owns such a report (suggestion: a named office account, as volunteer reports do now).

## Needed from the team

A provider that offers numbers in Bangladesh, its price per minute, and a lawyer's view on call recording consent.

## Do not launch until

Bangla speech-to-text has been measured on phone-quality audio ([protocol](../aibc/pilot/ai-real-use.md)). A wrong transcription that nobody can read back is worse than no phone line.
