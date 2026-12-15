# Unit economics

What one office costs us per month, and what is left. **This is a model built on assumptions, not a measurement.** Published prices have a source below; everything else is marked "assumption". The product measures the real numbers once an office uses it (`ai_runs.cost_usd`, the usage statement and `/admin/pilot`).

Exchange rate used: BDT 125 = USD 1 (assumption, rounded from market quotes [5]).

## 1. AI cost per report

Three model calls follow a typical report. Output sizes are the hard caps set in the code (`maxTokens`); input sizes are assumptions that are deliberately generous.

| Call | Input tokens (assumption) | Output tokens (cap in code) | Claude Sonnet 5.5, BDT | Claude Opus 5.5, BDT |
|---|---|---|---|---|
| Intake draft | 2,500 | 600 | 1.38 | 2.75 |
| Routing suggestion | 1,500 | 400 | 0.88 | 1.75 |
| Office copilot | 3,500 | 900 | 2.00 | 4.00 |
| **Total per report** | | | **4.25** | **8.50** |

Prices per million tokens, input / output: Sonnet 5.5 USD 2 / 10, Opus 5.5 USD 4 / 20 [1]. Prompt caching would lower the input cost and is not counted.

**Planning figure: BDT 5 per report** (Sonnet 5.5 plus about 15% for retries and other small calls).

Which model: our measured intake accuracy is for Sonnet 5.5 (96.6% on 16 Nov and 95.8% on 11 Dec, 118 invented cases, `docs/aibc/eval-results.md`). The code's default model, if the server sets none, is Opus 5.5, so the server setting `ANTHROPIC_MODEL` decides which column applies. A small local model was tried and was not good enough (`docs/aibc/local-llm.md`).

Cost per report has **not** been measured: the evaluation run did not have the price settings. To measure it, set `AI_PRICE_IN_PER_MTOK` and `AI_PRICE_OUT_PER_MTOK` on the server.

## 2. Platform base cost (all offices together)

| Item | Per month | Basis |
|---|---|---|
| App hosting, Vercel Pro, one seat | USD 20 | [2] |
| Database, Supabase Pro, one project | USD 25 | [3] |
| Email, monitoring, backups, usage above the included amounts | about USD 55 | assumption |
| **Total** | **about USD 100 = BDT 12,500** | |

## 3. Cost and margin per office

Reports per month, support hours and the staff cost of BDT 500 an hour are all assumptions. "Platform share" spreads the base cost with room to grow.

| Per month, BDT | Union | Pourashava / Upazila | MP office | City Corporation |
|---|---|---|---|---|
| Price (low end) | 3,000 | 15,000 | 20,000 | 150,000 |
| Reports (assumption) | 100 | 400 | 600 | 4,000 |
| AI, BDT 5 a report | 500 | 2,000 | 3,000 | 20,000 |
| Support hours (assumption) | 2 | 6 | 8 | 40 |
| Support and moderation cost | 1,000 | 3,000 | 4,000 | 20,000 |
| Platform share | 300 | 600 | 800 | 5,000 |
| **Total cost** | **1,800** | **5,600** | **7,800** | **45,000** |
| **Left over** | **1,200** | **9,400** | **12,200** | **105,000** |
| **Margin** | **40%** | **63%** | **61%** | **70%** |
| Margin if the model is Opus 5.5 | 24% | 50% | 47% | 57% |
| Margin if reports are three times higher | 7% | 36% | 31% | 43% |

What this says: the Union plan is thin and only works if support stays light, so Union offices should be onboarded in groups. A fair-use limit on reports, or a per-report add-on above it, protects the margin if volume surprises us. Citizens are never refused a report because of it.

SMS is not in these figures: it is charged per message. A Bangla SMS holds fewer characters than an English one, so one notice is often two or more parts. Gateway list prices are about BDT 0.25 to 0.40 per part without a sender name and BDT 0.45 to 0.70 with one [4]; we have no quote.

## 4. Offices needed to break even

Fixed costs per month (assumptions): four people at BDT 60,000 = 240,000; platform 12,500; legal, security testing and travel 50,000. **Total about BDT 302,500.**

What each office contributes toward that (price minus AI and support):

| Plan | Contribution per month, BDT | Offices needed if all were this size |
|---|---|---|
| Union | 1,500 | 202 |
| Pourashava / Upazila | 10,000 | 31 |
| MP office | 13,000 | 24 |
| City Corporation | 110,000 | 3 |

With a mix of five Unions, three Pourashavas and two MP offices in every ten, break-even is **about 48 offices**.

## Sources

Looked up in December 2026. Vendor prices change; check before quoting.

1. Anthropic API price list, `https://platform.claude.com/docs/en/about-claude/pricing`.
2. Vercel pricing, `https://vercel.com/pricing`.
3. Supabase pricing, `https://supabase.com/pricing`.
4. Public price pages of Bangladeshi bulk SMS gateways, for example `https://bulksmsbd.com/bulksms-price.php`. List prices, not a quote to us.
5. Market quotes of 124 to 126 BDT per USD in early December 2026, for example `https://www.exchange-rates.org/converter/usd-bdt`. Not an official Bangladesh Bank rate.
