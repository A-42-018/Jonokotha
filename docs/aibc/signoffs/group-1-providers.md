# Group 1: Provider accounts, keys and cost caps

Checklist to hand to the reviewer. Rows to fill: `docs/aibc/signoffs.md`, IDs `1.1` onward. No key or secret is ever written in this repository or in the register.

**Who:** The account owner of each provider, with whoever manages the hosting settings.

## What to look at

- `.env.example` lists every variable by name, with placeholders only. Fill the real values in the host's secret settings (and `.env.local` on a laptop), never in a tracked file.
- `npm run check:env` reports set or unset for each variable and probes the services without printing keys.
- `docs/aibc/release11/open-items.md` explains what each channel needs (WhatsApp templates and the 24-hour window, SMS sender registration, prices are never assumed).
- `docs/runbooks/scheduling.md`: the scheduler secret and the cost switch (row 1.8).
- `docs/aibc/pilot/cost-model.md`: where costs are tracked; set a monthly cap per provider before switching a channel on.

## What a pass looks like

- For each provider: an account exists, the variables are set in the host, `npm run check:env` shows them as set, and one test message or call succeeded in the provider's test mode.
- A spending cap is set in the provider's console and in `docs/aibc/pilot/cost-model.md`.
- SMS and WhatsApp stay 'planned' on every screen until templates are approved and a test delivery worked.

## What to write back

- Owner (person who holds the account), what was checked (for example 'test email delivered, cap set'), date, result. Do not write the key.

## Already checked by machine

- `npm run check:env` logic and the delivery code paths with fake providers are covered by unit tests (`npm test`, last run 2026-12-06 in the working tree: all passing).

Nothing on this page is a sign-off. Leave the register empty until the person has done the check.
