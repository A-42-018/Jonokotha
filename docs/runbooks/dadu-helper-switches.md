# Dadu helper: the switches the host needs

The helper button (a floating button on every page) shows only when **both** switches are on: the host switch (build time) and the database switch (`/admin/flags`). See `docs/runbooks/feature-flags.md` for the general rule.

## Host switches (Vercel > Settings > Environment Variables, then redeploy)

| Variable | Value | What it turns on | Needs besides |
|---|---|---|---|
| `NEXT_PUBLIC_FLAG_DADU` | `1` | the helper button on every page (rule-based help) | nothing |
| `NEXT_PUBLIC_FLAG_DADU_AI` | `1` | AI answers in the helper (needs `DADU` on too) | `ANTHROPIC_API_KEY` on the server; database switch `helper_ai` |
| `NEXT_PUBLIC_FLAG_DADU_VOICE` | `1` | the voice entry and read-aloud button (needs `DADU` on too) | an ElevenLabs or Azure speech key for the server voice (`ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` or `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`); without one the browser voice is used; database switch `helper_speech` |

Only the exact value `1` counts. These are read when the app is **built**, so changing them needs a new deployment. Do not prefix a secret with `NEXT_PUBLIC_`.

## Database switches (`/admin/flags`, changed by an admin, audited)

`helper`, `helper_ai`, `helper_speech`. A host switch on with the database switch off shows the helper saying it is not switched on.

## Check what is on

```powershell
npm run check:flags
```

Prints each `NEXT_PUBLIC_FLAG_*` as `ON` or `off` for the environment it runs in (shell, then `.env.local` and `.env`) and a one-line verdict for the helper. `node scripts/check-flags.mjs --helper` exits 1 when `NEXT_PUBLIC_FLAG_DADU` is not 1, so a pipeline can stop on it. To see what the **host** has, pull the settings first (`vercel env pull .env.local`), then run it. It cannot read the host itself and does not read the database switches.

## When does Mina answer with the model?

Only when **all** of these hold: the person is signed in, `ANTHROPIC_API_KEY` (and `AI_BASE_URL` for a gateway) is set on the server, the database switch `helper_ai` is on, and the keyword brain was not sure (`needsModel` in `src/lib/helper/chat.ts`). Otherwise the answer is the keyword brain's, and it looks the same on screen. The panel marks model text as AI.

The server log says why the model was not used, without the question text:

| Log line | Meaning |
|---|---|
| `"info":"helper_ai_skipped","why":"signed_out"` | the person is not signed in |
| `"why":"no_key"` | no `ANTHROPIC_API_KEY` (or local model) on the server |
| `"why":"switch_off"` | `helper_ai` is off in `/admin/flags` (it is created off) |
| `"warn":"helper_ai_failed","reason":"timeout\|invalid_output\|error\|no_key"` | the model call failed; the keyword answer was shown |

Why answers can be off-topic and how this is measured: `docs/aibc/helper-relevance.md`.

## Not verified

The helper was not used by a person with the switches on; only that pages render without errors (smoke test, 11 December 2026). Nothing here sets a switch on the live host.
