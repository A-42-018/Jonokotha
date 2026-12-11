# Business model summary (M.5)

Citizens use Jonokotha free. Public offices pay a monthly fee for the tools to answer them. **No office pays today and no pilot is signed.** Detail: `docs/business/`.

## Cost per constituency per month

The line names match the pilot cost tooling (`docs/aibc/pilot/cost-model.md`, `/admin/pilot`), so the model and the measured cost can be compared line by line. Figures are for one MP office and are **assumptions** except where a published price exists (`docs/business/unit-economics.md`). Exchange rate BDT 125 = USD 1.

| Line | BDT per month | USD | Basis |
|---|---|---|---|
| `hosting_app` + `hosting_database` | 800 | 6.4 | Share of a USD 100 platform base (Vercel Pro USD 20, Supabase Pro USD 25, the rest assumed) |
| `ai_inference` | 3,000 | 24 | 600 reports at BDT 5 (published model prices, assumed token sizes) |
| `speech` | 0 | 0 | Browser voice by default; the server voice is optional and not priced |
| `email_sms` | 0 | 0 | SMS is charged to the office per message |
| `support` | 2,500 | 20 | 5 staff hours at BDT 500 (assumption) |
| `moderation` | 1,500 | 12 | 3 staff hours at BDT 500 (assumption) |
| `security_testing`, `other` | 0 | 0 | Carried as a company fixed cost, not per office |
| **Total** | **7,800** | **62.4** | |

Price of the MP office plan: BDT 20,000 (launch price, to test), so about 61% is left toward fixed costs.

## How it earns

Subscriptions by office size (BDT 3,000 to 300,000 a month), donor-funded pilots, setup and training, per-message SMS and WhatsApp, integration fees. No ads, no data sale, no party money.

## Honest position

Subscriptions alone do not cover a team within three years under our assumptions; donor programmes fill the gap (`docs/business/projection.md`). The evidence of demand is still to be collected (interviews and letters of intent).
