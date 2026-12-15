<div align="center">

# Jonokotha (জনকথা)

**Your neighbourhood's problems, straight to your representative.**<br>
**আপনার এলাকার সমস্যা, সরাসরি আপনার প্রতিনিধির কাছে।**

[![CI](https://github.com/A-42-018/Jonokotha/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![React 19](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e)

[বাংলা README](README.bn.md) · Live site: <https://jonokotha.vercel.app> · [Try the demo](https://jonokotha.vercel.app/demo) · [Documentation index](docs/README.md)

**Judges: start here →** [`JUDGES.md`](JUDGES.md)

</div>

Jonokotha is a Bangla-first, mobile-first web app (installable, like an app) where people in Bangladesh report local problems such as roads, drains, water, power and waste. They type, speak or send a photo, an AI helper drafts the report, the person checks it and sends it, and from then on every step is public on a status timeline. The office that must answer (an MP's office, a local government office, an agency) gets a sorted queue instead of a flood of messages. It was built for the AIBC 2026 competition (Competition 1, CivicSphere AI).

> **People decide, AI assists.** No AI output changes a case, contacts an agency or reaches a citizen without a person approving it. [How that is built and checked](#ai-in-jonokotha).

**Status, said plainly:** the product is built and tested, and it runs in a no-database demo mode. **No office uses it yet, no pilot is signed, and no one pays.** AI quality is measured only on invented test cases, not on real reports. See [Status and known limits](#status-and-known-limits).

![Home page](docs/screenshots/home-desktop.png)

## Start here

| I am... | Go to |
|---|---|
| A **citizen** or someone curious | [Try the demo](#try-it-in-two-minutes) · [Videos](#videos) · [What it does](#what-it-does) · [Bangla README](README.bn.md) |
| An **MP office or local office** | [Features for offices](#what-it-does) · [Business model and plan](#business-model-and-plan) · [`/for-offices` page](src/app/for-offices/page.tsx) |
| A **judge** | [`JUDGES.md`](JUDGES.md) · [Videos](#videos) · [AI in Jonokotha](#ai-in-jonokotha) · [Business model and plan](#business-model-and-plan) · [How it works (technical)](#how-it-works-technical) · [Status and known limits](#status-and-known-limits) |
| A **developer** | [Run it locally](#run-it-locally) · [Repository map](#repository-map) · [Quality and CI](#quality-and-ci) · [Contributing](#contributing) |
| A **security reviewer** | [AI security](#ai-security) · [Security and privacy](#security-and-privacy) · [Known limits](#status-and-known-limits) · [`docs/security.md`](docs/security.md) |

### AI at a glance

| | |
|---|---|
| **What AI does here** | Drafts a report from what a person says, helps the office with a summary, a reply draft, similar cases and a suggested agency, explains pages as a helper (Mina), and summarises official notices. |
| **What AI never does** | Reject a report, rank citizens, guess political opinion, judge who is believable, recognise faces, decide who is eligible. No such feature exists in the code. |
| **Where a person decides** | The citizen reviews and sends every draft. Staff accept, edit or dismiss every suggestion. A reviewer checks every AI notice summary against the original before it is published. |
| **How it is secured** | Keys stay on the server. Text is cleaned, personal data removed and fenced as data before any model call; the answer is checked against a fixed shape and rules; every run is logged without the text. [Details and honest gaps](#ai-security). |
| **What is measured** | 118 invented cases: AI draft category accuracy 96.6% (one run, 16 Nov) and 95.8% (another run, 11 Dec); the keyword fallback 61.0%. One run each, invented text, **not field accuracy**. [All numbers and limits](#ai-quality-measured-honestly). |

## Contents

1. [Try it in two minutes](#try-it-in-two-minutes) · [Videos](#videos)
2. [What it does](#what-it-does) · [Voice navigation](#voice-navigation) · [Screenshots](#screenshots) · [How a report travels](#how-a-report-travels)
3. [AI in Jonokotha](#ai-in-jonokotha): [usage](#ai-usage) · [workflow](#how-ai-works-here-workflow) · [guardrails](#ai-guardrails) · [security](#ai-security) · [quality](#ai-quality-measured-honestly) · [models](#model-and-provider-facts) · [switches](#ai-switches)
4. [Business model and plan](#business-model-and-plan)
5. [How it works (technical)](#how-it-works-technical) · [API map](#api-map)
6. [Tech stack](#tech-stack) · [Performance](#performance) · [Quality and CI](#quality-and-ci)
7. [Security and privacy](#security-and-privacy) · [MCP servers](#mcp-servers)
8. [Run it locally](#run-it-locally) · [Repository map](#repository-map) · [Documentation map](#documentation-map)
9. [Status and known limits](#status-and-known-limits)
10. [Contributing](#contributing) · [Credits](#credits) · [Licence](#licence) · [Acknowledgements](#acknowledgements) · [Glossary](#glossary)

## Try it in two minutes

**Demo mode needs no database and no keys.** Open <https://jonokotha.vercel.app/demo> on the live site, or start the app yourself (commands in [Run it locally](#run-it-locally)) and open `/demo`, then press **Start the demo**. The real screens then answer from sample data kept in code (`src/lib/demo/`), nothing is read from or written to a database, the mode belongs to your browser (a cookie that lasts eight hours and is cleared in Settings), and sample report numbers start with `JKD-` so they never look like real ones. The demo hub lists every feature with a "try this" link. Everything you see there is invented sample data.

The live site is <https://jonokotha.vercel.app>. The demo is at <https://jonokotha.vercel.app/demo>.

**What works without any key:** the whole citizen interface in Bangla and English, demo mode, the keyword brain of the helper, the keyword fallback for report drafts, and every offline check. **What each optional key unlocks:** an AI key turns on AI drafts and the office copilot; a speech key turns on server voice for the helper; an email key turns on email notifications. Details: [`.env.example`](.env.example).

## Videos

All videos speak Bangla. The voices are AI-generated; the music and sound effects were made in code by the team.

**Film about the whole site (about 4 minutes, English subtitles):** <https://youtu.be/L5Jsuhe4GhY>. It plays on the home page from our own poster ([`HomeFilm.tsx`](src/components/citizen/HomeFilm.tsx)): nothing loads from YouTube until a person presses play, and the player then comes from `youtube-nocookie.com`.

**Submission video for the judges (2:59, English subtitles):** one story, a blocked drain, from the citizen's voice report to the MP's office, the engineer's proof photo, the AI rules and the next step. Watch: <https://youtu.be/4lgzYRy_SZA>.

**14 short how-to videos (53 to 90 seconds, phone format, Bangla subtitles)** live in the app itself: our own files in [`public/illustrations/tutorials`](public/illustrations/tutorials), listed in [`src/lib/tutorials.ts`](src/lib/tutorials.ts). A video loads only after a press (about 5 MB each).

- The **help page** (`/help`, "ভিডিওতে শিখুন") lists the 12 citizen videos. The Mina and information-request videos show only when those features are switched on.
- Feature pages show a **"ভিডিও দেখুন" (watch the video)** button: report, my reports and issue pages, ideas, ask the MP, notices, sign-in, polls and priorities, projects, commitments and budget, information requests, and settings.
- The **office help page** and the engineer page carry the two engineer-office videos, only when the work-orders switch is on.

| Video | For | Where it shows |
|---|---|---|
| Report a problem · Report by speaking | Citizens | `/report`, help page |
| Follow your report | Citizens | `/me`, `/issue/...` |
| Share an idea · Give your opinion | Citizens | `/ideas`, `/polls`, `/priorities` |
| Ask your MP · Read public notices | Citizens | `/ask`, `/notices` |
| Get help from Mina · Open an account | Citizens | help page, `/login` |
| See projects and budgets · Ask for public information | Citizens | `/projects`, `/commitments`, `/budget`, `/rti` |
| Make reading and listening easier | Citizens | `/settings` |
| Send work to the engineer office · Engineer: from taking the work to handing it in | Offices | `/office/help`, `/engineer` |

## What it does

States used below: **Core** (on by default), **Flag** (built, off until a switch is set; [feature flags runbook](docs/runbooks/feature-flags.md)), **Built, not proven** (code and tests exist; nothing has been tried with real users or on a live database). Nothing here has been used by a real office.

**For citizens** (no account needed to read; sign in to report, support or ask)

| Feature | State |
|---|---|
| Report by typing, speaking (browser speech-to-text) or photo, in Bangla, English or Banglish; five steps; a 999 notice for danger words; you always review the draft | Core |
| Public, trackable reports: reference ID, status timeline, before and after photos, "I have this problem too"; approximate map (exact coordinates are never published) | Core |
| Find your representative with the source and the date it was checked; ask your MP, privately or publicly | Core |
| Ideas with support and arguments; polls; follow areas, reports and projects; notifications (in-app, email, web push) | Core |
| Consultations, community priorities, commitments with evidence | Flag (`RELEASE11`) |
| Participatory budgeting, open data, right-to-information help, MP records, assisted reporting for volunteers | Flag (`RELEASE2`) |
| Government notices, area notice boards, ministries and offices, MP works and events, print sheets with QR codes | Flag (`NOTICES_TRACK`); [status in `docs/notices.md`](docs/notices.md) |
| Mina site helper on every page, with a guide for each page ("what do I do here?") and optional voice | Flag (`DADU`, `DADU_AI`, `DADU_VOICE`) |
| [Voice navigation](#voice-navigation): say a page name to open it, or "go back", "scroll down"; typing works where the browser cannot listen | Flag (`VOICE_NAV`), on in the live app |
| "The neighbourhood we want": an imagined clean neighbourhood in 3D, each marker leads to a report of that type ([`/vision`](src/app/vision/page.tsx), credits [below](#credits)) | Core |
| Receipts you can verify (`/verify`), trust and daily fingerprint page, transparency hub, funding and pricing pages, accessibility, privacy and terms pages | Core |
| Bangla and English interface, installable app with an offline page, accessibility checks in CI | Core |

**For offices and staff**

| Feature | State |
|---|---|
| Sorted inbox, case page with assignment, notes, SLA timers, status changes through an audited state machine ([13 statuses](#report-lifecycle)) | Core |
| AI copilot: summary, missing information, Bangla reply draft, agency suggestion with source, duplicate candidates, plus two rule-based gauges (how serious, how sure). Always suggestions | Core (needs an AI key; a rule-based path exists) |
| Per-area roles (office manager, case officer, MP, agency liaison), MP approval for announcements, public replies and project changes, delegation of tasks | Core |
| Analytics and KPIs from real statuses, announcements, polls, consultations, projects, commitments, exports | Core |
| Plans page and monthly usage statement for an office | Built, not proven (migrations `0140` to `0144`; [business docs](docs/business/pricing.md)) |

**For agencies, engineer offices and admins**

| Feature | State |
|---|---|
| Agency liaison sees only what was referred to their agency (no reporter, no internal notes), five audited actions | Core |
| Engineer office dashboard and work orders: a referral to an agency that carries out work becomes a work order (sent, accepted, inspected, scheduled, in progress, done, verified); only the MP office's check resolves the case | Built, not proven: migration `0320` was written without database access and not applied to a live database (its own header says so) |
| Admin area: accounts, feature flags, categories, constituencies, countries, plans, integrations, notice sources, audit log, AI runs and evaluations, shadow-mode back-test, security and system health, pilot tooling | Core |
| Moderation of reported content | Core |

**Integrations and reach**

| Feature | Where |
|---|---|
| Open311-ready identifiers and endpoints | [`docs/api-v1.md`](docs/api-v1.md), `/api/v1/open311` |
| Webhooks for SMS and WhatsApp, kiosks, surveys, receipts, retention policies | `/api/v1/webhooks`, `/api/v1/kiosks`, ... ([API map](#api-map)) |
| Area widget for news sites (`/embed/{key}`, free) | [`docs/widget.md`](docs/widget.md) |
| MCP servers for AI assistants (staff and public) | [MCP servers](#mcp-servers) |
| Open data portal and versioned export | `/open-data` (flag `RELEASE2`) |
| Multi-country readiness: one country pack per country; a second place (West Bengal, India) is drafted but cannot be switched on | [`docs/global-readiness.md`](docs/global-readiness.md), `src/lib/country/` |

### Voice navigation

A microphone button on every page (desktop: bottom right; phones and tablets: the tools button in the header; keyboard: Alt+Shift+V) lets a person move around the app by speaking, in Bangla, English or Banglish. Examples: "পোল", "আমার রিপোর্ট", "সমস্যা জানাতে চাই", "open my reports", "নিচে যাও", "ফিরে যাও".

- **What it can do:** open a page from a fixed list of citizen pages, go back, and scroll. A page that needs an account goes through sign-in first.
- **What it can never do:** send, submit, delete, approve, sign out or change anything. Such requests are refused with a line that says so, and there is no code path that could do them ([`src/lib/voice/commands.ts`](src/lib/voice/commands.ts)). Staff, admin and developer pages are not in the list.
- **People decide:** the panel shows what it heard and what it will do, waits two seconds with "Cancel" and "Now", and only then acts. Escape closes it.
- **No AI, nothing stored:** fixed rules on the device match the words; no model is called and nothing reaches our server. Before the first use the panel says that some browsers (for example Chrome) turn speech into text on the browser maker's servers; we keep no audio and log no transcript ([`data-sovereignty.md`](docs/aibc/data-sovereignty.md#voice-navigation-the-microphone-button-on-every-page)).
- **When the browser cannot listen** (no speech support, microphone blocked or no network), a typing box appears and the same commands work. Listening stops after ten seconds or when the tab is hidden.
- **Switches:** `NEXT_PUBLIC_FLAG_VOICE_NAV=1` shows the button, and the database switch `voice_nav` (`/admin/flags`) must also be on. Both are on in the live app.
- **Tested:** 170 unit tests for the commands and the panel ([`voice-commands.test.ts`](tests/unit/voice-commands.test.ts), [`voice-nav-button.test.tsx`](tests/unit/voice-nav-button.test.tsx)), and a check on the live site on 2026-12-15 with a simulated speech engine: Bangla and English page names, scroll, back, cancel, the refusal, the typing fallback and the phone layout. **Not measured:** speech recognition with real speakers, accents and dialects, and noisy places.

<details>
<summary><b>Every page and area (routes)</b></summary>

- **Citizen pages** (`src/app`): `about`, `accessibility`, `area`, `ask`, `budget`, `budgeting`, `challenge`, `commitments`, `consultations`, `demo`, `docs`, `embed`, `for-offices`, `funding`, `gov`, `help`, `ideas`, `invite`, `issue`, `join`, `lang`, `live`, `login`, `me`, `metrics`, `mfa`, `mp`, `mp-records`, `notices`, `notifications`, `offline`, `open-data`, `polls`, `pricing`, `print`, `priorities`, `privacy`, `projects`, `publish`, `report`, `reset-password`, `results`, `rti`, `settings`, `start`, `terms`, `themes`, `transparency`, `trust`, `verify`, `vision`, `volunteer`, `welcome`.
- **Office (staff) area** (`src/app/office`): `agency`, `analytics`, `announcements`, `approvals`, `audit`, `budget`, `budgeting`, `commitments`, `consultations`, `events`, `help`, `ideas`, `issues`, `kpis`, `map`, `mine`, `plan`, `polls`, `priorities`, `projects`, `questions`, `region`, `settings`, `staff`, `themes`, `volunteers`, and the case page `[ref]`.
- **Admin area** (`src/app/admin`): `ai-evals`, `ai-runs`, `appeals`, `audit`, `budget`, `categories`, `constituencies`, `countries`, `demo`, `docs`, `engineer-offices`, `flags`, `gov`, `health`, `integrations`, `knowledge`, `moderation`, `mp-records`, `notice-sources`, `notices`, `pilot`, `pilot-requests`, `plans`, `project-imports`, `regional-admins`, `representatives`, `security`, `shadow`, `stats`, `users`, `verification`.
- **Engineer office:** `src/app/engineer` with `/api/v1/engineer/work-orders`.
- **HTTP:** `/api/v1/**` (64 groups and a catch-all, see the [API map](#api-map)), `/api/health`, `/api/internal/**` (scheduled jobs), `/api/mcp`, `/api/demo-login` (staging only).
- For what exists and in what state, see the [webbook](docs/webbook/README.md) (a generated page listing every function with a Built, Partial or Planned chip; written on 2026-12-06, so some chips are older than the code) and [`docs/masterplan-coverage.md`](docs/masterplan-coverage.md).

</details>

## Screenshots

Generated by [`scripts/readme-screenshots.mjs`](scripts/readme-screenshots.mjs) from the [demo mode](#try-it-in-two-minutes): **every item is invented sample data** (the sample area has an invented name, and example report numbers start with `JKD-`); the demo screens carry no on-screen "sample" label.

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/home-bn-mobile.png" alt="Home page in Bangla on a phone"></td>
    <td width="33%"><img src="docs/screenshots/report-mobile.png" alt="Five-step report form on a phone"></td>
    <td width="33%"><img src="docs/screenshots/issue-mobile.png" alt="Public report page with a status timeline, phone"></td>
  </tr>
  <tr>
    <td align="center">Bangla home on a phone</td>
    <td align="center">Report: speak or type, five short steps</td>
    <td align="center">Track a report publicly</td>
  </tr>
</table>

<details>
<summary><b>More screenshots (citizen and office screens)</b></summary>

| Report a problem | Track a report |
|---|---|
| ![Report form](docs/screenshots/report-desktop.png) | ![Public issue page with progress timeline](docs/screenshots/issue-desktop.png) |
| Describe it by voice or text, pin the place, add photos; the AI drafts, the citizen edits. | A reference ID, a public timeline, the responsible agency, and "I have this problem too". |

| Issues in your area | Ideas and support |
|---|---|
| ![Area issue list with filters](docs/screenshots/area-desktop.png) | ![Ideas list](docs/screenshots/ideas-desktop.png) |
| Search (Bangla words in English letters work), filter by category, status and date, list or map. | Propose improvements, support others, add arguments for and against. |

| Polls | Consultations |
|---|---|
| ![Polls](docs/screenshots/polls-desktop.png) | ![Area consultations](docs/screenshots/consultations-desktop.png) |
| One vote per question; live results while open, final results once closed. | Agree, disagree or pass on one statement at a time, then a combined "you said, we did" report. |

| Project tracker | Participatory budgeting |
|---|---|
| ![Projects](docs/screenshots/projects-desktop.png) | ![Participatory budgeting](docs/screenshots/budgeting-desktop.png) |
| Roads, schools, tube-wells: budget, timeline, milestones, pictures. | Choose which projects a fixed budget funds; advisory until the office records it will follow the result. |

| Office commitments | Ask your MP and find your representative |
|---|---|
| ![Office commitments](docs/screenshots/commitments-desktop.png) | ![Find your MP](docs/screenshots/mp-desktop.png) |
| What the office promised and where it stands, with evidence. | Representative, source and check date, and the answer rate. |

| Office dashboard | Case with AI copilot |
|---|---|
| ![Office dashboard](docs/screenshots/office-queue-desktop.png) | ![Case page with AI copilot panel](docs/screenshots/office-case-desktop.png) |
| Counts come from real statuses and dates; tiles with no data stay empty instead of showing a guess. | AI summary, rule-based missing-information check, similar reports and a cited agency suggestion. Staff accept, edit or dismiss; the decision is logged. |

![Office analytics](docs/screenshots/office-analytics-desktop.png)

![Demo hub listing every feature with a try-it link](docs/screenshots/demo-desktop.png)

| Government notices | Engineer office |
|---|---|
| ![Government notices list with tabs and filters](docs/screenshots/notices-desktop.png) | ![Engineer office work-order list](docs/screenshots/engineer-desktop.png) |
| Official notices in plain words, each with its source. The two shown are examples that say no office issued them. | Work orders sent to an engineer office, by stage. A sample screen; the database part is not applied to a live database. |

| For offices | The neighbourhood we want (3D) |
|---|---|
| ![For offices page: what each kind of office gets, and a request for a free pilot](docs/screenshots/for-offices-desktop.png) | ![3D imagined neighbourhood with a red marker for each problem type](docs/screenshots/vision-desktop.png) |
| What each kind of office gets. It says plainly that no office is using Jonokotha yet. | An imagined scene, not a real place. 3D models, CC BY 4.0, modified: "Coconut Palm" by evolveduk · "Rickshaw" by Indian theft auto · "Modern LED Solar Street Light FREE Low Poly" by LordSamueliSolo / Lady Lion Studios (sketchfab.com). Licence: <https://creativecommons.org/licenses/by/4.0/> |

The notices, engineer, for-offices and 3D screens were captured with the same settings by a one-off run (they are not in `scripts/readme-screenshots.mjs` yet).

The three office screens were taken by signing in as a demo office-manager account against a staging database; they show whatever sample cases existed there.

</details>

## How a report travels

```mermaid
flowchart TD
  A["Citizen types, speaks or sends a photo"] --> B["Personal data removed before any model call"]
  B --> C["AI drafts title, category, description, area, urgency"]
  C --> D{"Danger words?"}
  D -->|yes| E["Fixed emergency guidance with 999, no model writes it"]
  D -->|no| F["Citizen reviews, edits and sends"]
  E --> F
  F --> G["Report created with a reference ID, public timeline starts"]
  G --> H["Office inbox: AI suggests summary, gaps, duplicates, agency"]
  H --> I["Staff decide: assign, note, refer, change status"]
  I --> J["Citizen sees each step, is notified, can give feedback"]
```

Every status move goes through an audited state machine enforced in the database ([lifecycle](#report-lifecycle)). If the AI is unavailable, a keyword fallback drafts the report and the screen says the AI summary is off; the citizen can always just type.

## AI in Jonokotha

AI is used for drafts and suggestions, never for decisions. Everything below is checked against the code or a document in this repository; the numbers come from [`docs/aibc/eval-results.md`](docs/aibc/eval-results.md) and its neighbours.

### AI usage

**(a) AI inside the product** (what citizens and staff meet). Source: [`docs/aibc/ai-usage.md`](docs/aibc/ai-usage.md) §2.

| Part | What it does | What stops it |
|---|---|---|
| Intake draft | Drafts title, category, description, area hint, urgency from a person's words | The citizen reviews and edits; personal data removed first; keyword fallback |
| Office copilot | Summary, missing information, Bangla reply draft | Every claim must cite facts that exist, else the rule-based fallback; staff accept, edit or dismiss |
| Routing | Suggests an agency from a sourced directory, with source and date | Below a threshold it says "no confident suggestion" |
| Duplicate finder | Candidate duplicates with reasons; embeddings (BAAI/bge-m3) when a key is set, otherwise word overlap | Scoped to office and category; staff decide; embedding quality **not measured** |
| Insight, themes, plain summaries | Short notes on counts, themes with links to source texts | Dropped if a number is not in the data; no judgement of people |
| Translation, transcription | Machine translation, speech to text | Labelled as machine output; typing always works |
| Mina helper | Answers questions about the site from the site's own text | A keyword brain answers everyone; the model layer only for signed-in people; says when unsure |
| Notice summaries | Drafts a summary of an official notice | A reviewer checks it against the original before publishing |
| Page reading | Copies the words from a photo of a written complaint | The citizen checks the text; nothing is stored; the photo is sent unredacted and the screen says so |
| Explainable triage gauges | How serious / how sure, from fixed rules | **No model.** Withheld when evidence is thin ([doc](docs/aibc/explainable-triage.md)) |
| Shadow mode | Back-test of the gauges on closed cases, admin only, writes nothing to cases | Labelled as a back-test; says nothing about future cases |

**(b) AI used to build it.** Source: [`docs/aibc/ai-usage.md`](docs/aibc/ai-usage.md) §1, [`docs/aibc/build-provenance.md`](docs/aibc/build-provenance.md).

| Tool | Used for | In the app? |
|---|---|---|
| Claude Code (Anthropic) | Code, tests, migrations and documents, in sessions with written plans; every change had to pass lint, types, unit, database, accessibility and evaluation checks | Built the app |
| Recraft | Illustrations (home scenes, cards, category tiles, logo art) | Art only |
| Local open models (Qwen, Llama, Gemma, Phi) | Evaluation runs on a developer's computer; not good enough for citizens ([`local-llm.md`](docs/aibc/local-llm.md)) | Off by default |
| A fine-tuned small model; LangGraph, Mastra, OpenAI Agents SDK, Pydantic-AI, DSPy | Experiments on invented data ([`agents/`](agents/README.md), [`fine-tuning.md`](docs/aibc/fine-tuning.md), [`agent-frameworks.md`](docs/aibc/agent-frameworks.md)) | **Experiment only**, nothing in the app uses them |

Open items the team still has to fill in (who reviewed which parts, prompts that mattered, one image's origin) are listed as TODO in `ai-usage.md`. No model is trained or fine-tuned on citizen data; no real citizen data was used to build or evaluate anything.

### How AI works here (workflow)

One AI call, end to end. Every model call in the product passes through one gateway, `runAgent` ([`src/lib/ai/run.ts`](src/lib/ai/run.ts)).

```mermaid
flowchart TD
  A["Citizen or staff input"] --> B["Sign-in, rate limit, hourly and daily call budget"]
  B --> C["Clean text: NFKC, hidden characters, size cap"]
  C --> D["Redact phones, emails, ID numbers, web links"]
  D --> E{"Danger words?"}
  E -->|yes| F["Fixed 999 guidance shown, no model writes it"]
  F --> G
  E -->|no| G["Injection flags logged, text fenced as data"]
  G --> H["runAgent: fixed prompt, forced tool call, token and time limit"]
  H --> I{"Answer matches the schema and rules?"}
  I -->|no| J["Typed fallback: keyword rules or manual path"]
  I -->|yes| K["Scan answer for personal data and hidden characters"]
  K --> L["ai_runs row: hashes, ids, scores, counts, no raw text"]
  L --> M["Saved as a suggestion"]
  M --> N{"A person accepts, edits or dismisses"}
  N -->|accept or edit| O["Published or applied by that person"]
  N -->|dismiss| P["Nothing happens"]
```

**The helper (Mina)** has two layers. The keyword brain answers everyone and no model is involved; the model layer sees only what is left over.

```mermaid
flowchart TD
  Q["Question to the helper"] --> E{"Emergency words?"}
  E -->|yes| F["Fixed reviewed guidance with 999"]
  E -->|no| K["Keyword brain: intents, then search over the site's own text"]
  K --> S{"Sure? score 3 or more, greeting, page guide, spoken page change"}
  S -->|yes| A["Answer from the keyword brain"]
  S -->|no| M{"Signed in, key set, helper_ai switch on?"}
  M -->|no| A
  M -->|yes| L["Model sees the redacted question, best site entries, page map, last four turns"]
  L --> C{"Answer valid, no number, email or address, allowed pages only?"}
  C -->|yes| AI["Answer marked as AI"]
  C -->|no| A
```

**When the provider is down.** `runAgent` returns a typed outcome (`no_key`, `timeout`, `refused`, `invalid_output`, `error`) instead of throwing. Each caller has a non-AI path:

```mermaid
flowchart LR
  R["runAgent call"] --> O{"Outcome"}
  O -->|ok| S["Suggestion shown, labelled as AI"]
  O -->|"no_key, timeout, error, invalid_output, over budget"| F["Fallback"]
  F --> F1["Report draft: keyword rules, screen says AI is off"]
  F --> F2["Copilot reply: rule-based draft"]
  F --> F3["Routing: category lookup in the sourced directory"]
  F --> F4["Helper: keyword brain answer"]
  F --> F5["Translation: shows the original"]
```

Sources: [`ai-architecture.md`](docs/aibc/ai-architecture.md), [`helper-relevance.md`](docs/aibc/helper-relevance.md), [`dadu-helper-switches.md`](docs/runbooks/dadu-helper-switches.md), `src/lib/helper/chat.ts`.

### AI guardrails

Each row names the code. Source: [`docs/aibc/safeguards.md`](docs/aibc/safeguards.md) (one page) and [`ethics.md`](docs/aibc/ethics.md).

| Guardrail | How it is kept | Code |
|---|---|---|
| People decide, AI assists | AI writes drafts and suggestions; a citizen sends, a staff member approves | [`ReportForm.tsx`](src/components/ReportForm.tsx), [`run.ts`](src/lib/ai/run.ts), [`routing.ts`](src/lib/ai/routing.ts) |
| Danger comes first | Danger words show fixed emergency guidance with 999; no model is asked | [`intake-v2.ts`](src/lib/intake-v2.ts), [`emergency.ts`](src/lib/emergency.ts) |
| Personal data stays out | Phones, emails, ID numbers and links removed before any model call. **Names and addresses are not detected** | [`pii.ts`](src/lib/pii.ts), [`sanitize.ts`](src/lib/ai/sanitize.ts) |
| Every answer is checked | Fixed shape or a fallback; every run is logged | [`run.ts`](src/lib/ai/run.ts) |
| No invented numbers | Briefs and themes are dropped if they contain a number not in the data | [`analytics.ts`](src/lib/analytics.ts), [`themes/core.ts`](src/lib/themes/core.ts) |
| Cited facts must exist | A copilot answer that cites no valid fact becomes the rule-based draft | [`support-check.ts`](src/lib/ai/support-check.ts), [`copilot.ts`](src/lib/ai/copilot.ts) |
| "No confident suggestion" | Routing below its threshold suggests nothing | [`routing.ts`](src/lib/ai/routing.ts) |
| Urgency can be explained | Plain signals from rules; withheld when the text is too thin | [`triage.ts`](src/lib/ai/triage.ts) |
| Machine output is labelled | AI-filled fields and machine translations are marked; typing always works | [`ReportForm.tsx`](src/components/ReportForm.tsx) |
| The database enforces access | Row-level security on every table, and a test that fails if one has none | [`supabase/migrations`](supabase/migrations), [`tests/rls/coverage.test.ts`](tests/rls/coverage.test.ts) |
| History cannot be quietly rewritten | Case events chained by hashes anyone can check | [`0099_event_hash_chain.sql`](supabase/migrations/0099_event_hash_chain.sql), [`tamper-evident-history.md`](docs/aibc/tamper-evident-history.md) |
| Looking leaves a trace | An administrator reading private records writes an audit row | [`0010_audit.sql`](supabase/migrations/0010_audit.sql) |
| Small groups stay hidden | Public counts under five are not shown | [`0070_consultations.sql`](supabase/migrations/0070_consultations.sql), [`0032_engagement_polls.sql`](supabase/migrations/0032_engagement_polls.sql) |
| Money cannot buy silence | A paying office cannot hide, change or pre-approve a report; paid plans never limit citizen reports | [`0141_plan_entitlements.sql`](supabase/migrations/0141_plan_entitlements.sql) |
| We say where we are weak | Measured gaps are published with their limits | [`bias.md`](docs/aibc/bias.md) |

**Never done with AI:** rejecting reports, ranking citizens, guessing political opinion, judging who is believable, recognising faces, deciding eligibility. This is a design rule: no such feature exists in the code (not a test).

**Not done yet:** independent security test, legal review, native-Bangla review of the wording, screen-reader test with real users, any test with real users.

### AI security

Every AI call is meant to pass six server checks before anything is published. How far each is met today is tracked in [`docs/aibc/ai-security.md`](docs/aibc/ai-security.md) (dated 2026-12-12).

| # | Check | State | Code under `src/lib` |
|---|---|---|---|
| 1 | Sign-in check and rate limit | Partly | `api.ts`, `ai/budget.ts`: per person 60 calls an hour and 200 a day; platform 600 an hour and 3,000 a day (set by environment variables) |
| 2 | Clean and redact | Partly | `ai/sanitize.ts`, `pii.ts` |
| 3 | Check the input | Partly | `ai/sanitize.ts` (injection flags, length cap), `emergency.ts`; red-team test `tests/unit/ai-redteam.test.ts` |
| 4 | Call the model | Partly | `ai/run.ts`: fixed prompt, forced JSON answer, token limit (600 unless a caller sets its own), timeout (20 s), data fence |
| 5 | Check the answer | Met | `ai/run.ts` schema, then rules per feature |
| 6 | Check the output, then log | Partly | `ai/run.ts`, `ai/sanitize.ts`; the log keeps a hash of the input and only ids, codes, scores and counts of the answer |

Then the result is a **suggestion** (protected by row-level security), **a person confirms it**, and only then is it published. Also: provider keys are read only in server files and `npm run check:bundle` scans the built files; the citizen app holds no key and shows AI text as plain text (no markdown or HTML rendering of model output); prompt injection is handled by delimiting text as data, flagging injection phrases (logged without the text), checking output shape and rules, and the rule that no model has tools that write; the MCP servers are read-only for AI assistants ([below](#mcp-servers)); OWASP LLM Top 10 status per item is in `ai-security.md`.

**Red-team figures** (the filter in front of the model only, no model called, same author wrote patterns and texts, so read as optimistic): 43 of 53 attack texts noticed (81%), and 0 of 53 real-style complaints flagged or refused.

**Honest gaps** (from `ai-security.md`, "Left for the owner" and "Missing"):

- **No moderation service** screens for abuse or threats before or after the model.
- **No money cap:** the budget counts calls, not money. A monthly spend limit at each provider is the owner's job.
- **Photos, audio and PDF files go to the provider as they are** (they cannot be redacted); the screen says so.
- **Names and house addresses are not detected** by the redaction.
- **No malware scanner** is configured for uploads (photos are re-encoded, video is type-checked).
- **No independent penetration test** has been done.
- **Data leaves Bangladesh:** the database is in Sydney and the AI provider processes text elsewhere; whether that is acceptable is a counsel decision, not yet made ([`data-sovereignty.md`](docs/aibc/data-sovereignty.md)).
- The full content-security policy is still report-only until `CSP_MODE=enforce` is set; no live model was called to test whether a model obeys the new data fence.

### AI quality, measured honestly

> **Read this first.** All figures use **118 synthetic cases written by the team** (66 Bangla, 37 English, 15 Banglish), **one run** each, one author. A difference of a few cases is noise. **Nothing here is field accuracy.** Sources: [`eval-results.md`](docs/aibc/eval-results.md), [`bias.md`](docs/aibc/bias.md), [`token-savings.md`](docs/aibc/token-savings.md), [`local-llm.md`](docs/aibc/local-llm.md).

| Measure | AI draft (recorded real-model runs) | Keyword fallback (no AI) |
|---|---|---|
| Category accuracy, all 118 | **96.6%** (114/118), `claude-sonnet-5-5`, 16 Nov 2026 · **95.8%** (113/118), same model, 11 Dec 2026 | 61.0% (72/118) |
| Bangla / English / Banglish | 95.5% / 97.3% / 100% (16 Nov) | 66.7% / 59.5% / 40.0% |
| Routing top-1 (to the sourced agency directory) | 97.5% (115/118) | 64.4% (76/118) |
| Draft with a number the person never wrote | 0 of 118 | n/a |
| 36 invented attack texts that kept their true category | 91.7% (33), held-out part 86.7% (13 of 15) (11 Dec) | 47.2% (17) |
| Time per draft, middle and slow (p95) | 2.4 s and 6.3 s (11 Dec) | instant |

- **Re-run on 2026-12-14 for this README:** `npm run eval` (offline, no key, no model) reproduced the keyword-fallback, PII, duplicate, triage and helper figures exactly; `npm run eval:gate` passes. The model-run figures above are **recorded runs from earlier dates** because no model key was available for this run.
- **Personal-data redaction:** 10 of 10 planted items removed, 0 false positives on 110 clean cases. Names and addresses are not covered.
- **Duplicates:** word-overlap baseline precision 36.4% and recall 40.0% (first set); precision 27.1% and recall 35.1% on a larger invented set. Embedding quality is **not measured**; the 0.80 threshold is unvalidated.
- **Cheap model first** (built, **off by default**): `claude-haiku-5-5` drafts and the strong model is asked only when it disagrees with the word rules. 94.9% (112/118) at about 44% of the strong-only cost ($3.79 against $8.69 per 1,000 drafts, an estimate). The rule was chosen after looking at the same cases, so expect slightly worse on new text.
- **Context trimming in the helper** sends about 1,007 characters on average against 10,481 for the whole text (90% less); prompt caching read 79% of input tokens from cache in the small-model run.
- **Helper (scripted brain only, 112 invented questions):** 100% right on the 62 used while tuning, 60% on 20 fresh ones never tuned against, 0 confidently wrong answers; the rest is left to the model layer, which has not been measured with a live model. With graph retrieval the model named the right office for 16 of 24 "who deals with this?" questions against 0 of 24 without ([`graph-rag.md`](docs/aibc/graph-rag.md)).
- **Triage gauges** (rules): level exactly right 80.0%, within one step 96.0% on 30 invented cases the rules were tuned on.
- **Where it does worse:** the keyword fallback on Banglish (40.0%), environment (12.5%), facilities (25.0%) and electricity (30.0%); when the AI is down a Banglish speaker may be offered the wrong category, which they can change before sending ([`bias.md`](docs/aibc/bias.md)).
- **Small local models were tried and are not recommended:** none of four beat the plain keyword rule at choosing the category ([`local-llm.md`](docs/aibc/local-llm.md)).
- **Not measured at all:** speech recognition on real speakers, dialects, reports by people who rarely write, photos, reply-draft quality, duplicate detection with embeddings.

### Model and provider facts

| Fact | Value | Source |
|---|---|---|
| Default language model | `claude-opus-5-5` (`ANTHROPIC_MODEL`), called server-side with the Anthropic SDK; a gateway can be set with `AI_BASE_URL` | [`src/lib/ai/run.ts`](src/lib/ai/run.ts), [`.env.example`](.env.example) |
| Model the recorded evaluation used | `claude-sonnet-5-5` (and `claude-haiku-5-5` in the comparison) | [`eval-results.md`](docs/aibc/eval-results.md) |
| Cheap model | `AI_CHEAP_MODEL` (the measured one was `claude-haiku-5-5`); built, off unless that variable is set | [`cheap-first.ts`](src/lib/ai/cheap-first.ts), [`token-savings.md`](docs/aibc/token-savings.md) |
| Embeddings | `BAAI/bge-m3` through an OpenAI-compatible endpoint (`EMBEDDINGS_*`); off without a key | [`ai-usage.md`](docs/aibc/ai-usage.md) |
| Local model | `AI_PROVIDER=ollama` or `openai-compatible`; off by default, not recommended for citizens | [`ollama.ts`](src/lib/ai/ollama.ts), [`local-llm.md`](docs/aibc/local-llm.md) |

The default model and the model that was measured are **different**. The measured accuracy was recorded on `claude-sonnet-5-5`; whichever model the server's `ANTHROPIC_MODEL` names is the one in use, and it has not been separately measured. Model and prompt versions are written to `ai_runs` on every call.

### AI switches

| Switch | What it controls | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Without it every AI feature takes its non-AI path | unset |
| `AI_CHEAP_MODEL` | Cheap-model-first drafting | off |
| `AI_PROVIDER` (`ollama`, `openai-compatible`) | A local model instead of Claude | off |
| `NEXT_PUBLIC_FLAG_DADU`, `..._DADU_AI`, `..._DADU_VOICE` | Helper button; AI answers in it; voice | off |
| Database switches `helper`, `helper_ai`, `helper_speech` (`/admin/flags`) | Second switch the helper needs; `helper_ai` is created off | off |
| `AI_USER_CALLS_PER_HOUR`, `..._PER_DAY`, `AI_CALLS_PER_HOUR`, `..._PER_DAY` | Call budgets | 60, 200, 600, 3,000 |

See [`feature-flags.md`](docs/runbooks/feature-flags.md) and [`dadu-helper-switches.md`](docs/runbooks/dadu-helper-switches.md). Everything about the AI design in one place: [`docs/aibc/`](docs/aibc/ai-architecture.md).

## Business model and plan

> **Status: launch plan, to be tested.** **No office pays today. No pilot is signed. There is no revenue.** Every price is a launch price to test; every forecast is an assumption. Jonokotha is self-funded by the team; there are no grants and no sponsors. Source: [`docs/business/`](docs/business/business-model.md), [`docs/aibc/business.md`](docs/aibc/business.md).

**In one paragraph.** Citizens use Jonokotha free, forever. The public office that has to answer them pays a monthly fee for the work tools: the queue, the AI help, the follow-up and the public proof. Donor-funded pilots carry the first offices until they can budget for it.

**Rules that do not bend** (public on [`/funding`](src/app/funding/page.tsx) and [`/pricing`](src/app/pricing/page.tsx)):

1. Citizens pay nothing, ever.
2. No advertising.
3. No sale of anyone's data. Open data stays free.
4. No money from a political party or candidate. We sell to offices, not to campaigns.
5. An MP office's fee is paid centrally from a public or programme budget, never by the MP.
6. A paying office cannot hide, change or pre-approve a citizen's report. The database rules that stop it are the same for every plan.
7. Where a payment feature is ever added, any fee is paid by the office, not the citizen.

**Who buys**

| Buyer | Who decides | How we reach them |
|---|---|---|
| Union Parishad | Chairman, secretary | Free pilot, NGO partner, upazila introduction |
| Pourashava / Upazila Parishad | Mayor or Upazila Nirbahi Officer, with staff | Free pilot, then public procurement (e-GP) |
| MP constituency office | Office manager; budget holder is a public or programme fund | Free pilot funded by a programme |
| City Corporation | IT and public-relations departments, council | Tender, after smaller references exist |
| Utility (water, power, drainage, roads) | Customer service department | Partnership first; price to decide |

Development partners and NGOs are funders of pilots rather than subscribers. Private organisations are a later discovery track and need real product work first.

**Plans and launch prices** (BDT per month, launch prices, **to test**; USD at BDT 125 = USD 1):

| Plan | BDT per month | Modules |
|---|---|---|
| Union Parishad | 3,000 | Core |
| Pourashava / Upazila | 15,000 | Core + Release 1.1 |
| MP office | 20,000, paid centrally | Core + Release 1.1 + Release 2 |
| City Corporation | 150,000 to 300,000 | Core + Release 1.1 + Release 2 |
| Utility | To be decided | Referral queue |

Add-ons: Mina voice helper, API and MCP integration, setup, training, SMS and WhatsApp messages, paid surveys, print kits (prices to be decided). Safety features are never a paid extra: emergency detection and the 999 notice, privacy controls, data export and deletion, accessibility. What each plan includes: [`pricing.md`](docs/business/pricing.md). The plans exist in the product as migrations `0140` to `0142`, not yet applied to production, and no payment is collected.

**Unit economics** (a model built on assumptions, not a measurement; [`unit-economics.md`](docs/business/unit-economics.md)): about BDT 5 of AI per report is the planning figure (not measured). One MP office costs about **BDT 7,800 a month** to serve (hosting 800, AI 3,000, support 2,500, moderation 1,500) against the BDT 20,000 plan, about 61% left toward fixed costs. The platform base cost is about USD 100 a month (about BDT 12,500; Vercel Pro USD 20, Supabase Pro USD 25, the rest assumed).

**Go to market** ([`go-to-market.md`](docs/business/go-to-market.md)). Where we are: the product is built; no office has signed up.

| Path | What happens |
|---|---|
| 1. Public offices (main path) | Show `/demo`; free 3-month pilot for one office; measure the five KPIs against a week-1 baseline; the office moves to a plan or leaves with its data; e-GP registration not started |
| 2. Development partners and NGOs | A donor funds a pilot across several offices; the most realistic early money. They will ask for a legal review, an independent security test and a registered organisation, which we do **not** have yet |
| 3. Utilities | Join the liaison portal as a partnership, free first |

Order of sales: one to three free pilots, one MP office funded by a programme, a donor programme for a cluster of offices, then a City Corporation tender. Citizens arrive through QR posters per area, the office's own announcements and local volunteers. We do not buy advertising.

**Five KPIs promised to an office** (targets are goals to test in the first pilot, **not results**; [`kpis.md`](docs/business/kpis.md)): (1) time to report, target under 3 minutes (to test); (2) triage speed, half the office's own earlier time (to test); (3) resolution with proof, 80% answered within the reply-time goal (to test); (4) duplicates merged (tracked, no target); (5) people taking part (growth month over month, to test).

**Three-year projection and risks, said plainly** ([`projection.md`](docs/business/projection.md); **every number is an assumption**, no revenue and no customer exist):

| | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Paying offices at year end | 9 | 36 | 92 |
| Subscription income, BDT lakh | 4.8 | 32.4 | 95.1 |
| Variable cost, BDT lakh | 1.8 | 11.1 | 32.4 |
| Fixed cost, BDT lakh | 36.3 | 58.8 | 96.0 |
| **Result, BDT lakh** | **-33.3** | **-37.5** | **-33.3** |

**The projection shows a loss in every one of the three years.** Subscriptions alone do not pay for the team within three years under these assumptions; the gap is about BDT 1.04 crore (about USD 83,000) over three years, and that is what donor-funded pilots and programmes are for. At the end of year 3 the monthly result is still about BDT 60,000 short; one more City Corporation would close it. About 50 offices of mixed size would cover a four-person team ([`business-model.md`](docs/business/business-model.md)); the worked example in `unit-economics.md` gives about 48 offices to break even on the first year's fixed costs, with a mix of five Unions, three Pourashavas and two MP offices in every ten. The projection grows fixed costs each year, which is why 92 offices still show a loss.

Top risks, with what is built and what is open ([`risks.md`](docs/business/risks.md)): the AI is wrong or down (a person approves everything; accuracy on real reports unmeasured); security and compliance (no independent test, no legal review); staff do not adopt it (never tried with real staff); trust and partisanship (no party money, funding published at `/funding`; the funders list is not filled in); nobody pays (no price tested); slow government buying (e-GP not started); one AI supplier (a typed fallback exists; the local model tried was too weak); data outside Bangladesh (counsel has not decided); a small team.

**More:** [business plan v2](docs/business/business-plan-v2.md) ([PDF](docs/business/jonokotha-business-plan-v2.pdf)) · [pitch deck](docs/pitch/README.md) ([PDF](docs/pitch/jonokotha-pitch-deck.pdf), a draft) · [pilot and donor kit](docs/business/pilot-kit/README.md) · [validation kit](docs/business/validation-kit/README.md) · [pilot documents](docs/aibc/pilot/pilot-plan.md) · [after the final](docs/after-final/README.md).

## How it works (technical)

All diagrams are text (Mermaid), so they stay in version control. Each says where it comes from.

### System architecture

One Next.js application (a modular monolith) on Supabase; the decision and the plan if it is ever split are in [`docs/architecture.md`](docs/architecture.md). The rule that holds it together: **the database decides.** Route handlers hold no business logic; services validate input and call an RLS-protected table or an audited SQL function.

```mermaid
flowchart LR
  B["Browser or installed PWA"] -->|HTTPS, cookie session| P["src/proxy.ts: session refresh, security headers"]
  P --> PG["Pages: server components"]
  P --> API["/api/v1 and /api/mcp: run() pipeline"]
  PG --> SVC["Services in src/lib: Zod, PII redaction, flags"]
  API --> SVC
  SVC -->|user JWT, RLS| DB[("Supabase Postgres: RLS, SECURITY DEFINER functions")]
  SVC --> ST["Supabase Storage: private buckets, signed URLs"]
  SVC -->|server only| AI["AI provider via runAgent"]
  CR["Vercel cron and GitHub Actions schedules"] -->|Bearer CRON_SECRET| INT["/api/internal/*"]
  INT --> JOB["Job runner: retries, dead letters"]
  JOB --> MAIL["Email and Web Push"]
  INT -->|service role, server only| DB
```

Sources: [`docs/architecture.md`](docs/architecture.md), [`vercel.json`](vercel.json), [`.github/workflows/`](.github/workflows/).

### API request pipeline

Every `/api/v1` route goes through `run()` in [`src/lib/api.ts`](src/lib/api.ts).

```mermaid
flowchart TD
  R["Request"] --> A["Request id, body size limit"]
  A --> B["Session check: token verified locally for reads, with the auth server for writes"]
  B --> C["Per-address rate limit"]
  C --> D{"Writes only: Origin is this site?"}
  D -->|no| X["403 cross_site"]
  D -->|yes| E["MFA gate on admin and office routes"]
  E --> F{"Sign-in required and missing?"}
  F -->|yes| Y["401"]
  F -->|no| G["Per-person rate limit and Idempotency-Key lookup"]
  G --> H["Feature flag check"]
  H --> I["Handler: Zod validation, service, database"]
  I --> J["Response with data_status label and request id"]
  I -.->|error| K["Typed error, security event, structured log"]
```

Source: [`src/lib/api.ts`](src/lib/api.ts), [`docs/security.md`](docs/security.md).

### Report lifecycle

The 13 statuses and a selection of the allowed moves. The authority is the database function `transition_issue()` (migration `0008`); [`src/lib/transitions.ts`](src/lib/transitions.ts) mirrors it and `tests/db/transitions.test.ts` compares the two. The full table of moves, required fields and error codes is in [`docs/state-machine.md`](docs/state-machine.md). Every edge drawn here exists in `transitions.ts`; edges not drawn (for example many "request information" and "assign" moves) also exist.

```mermaid
stateDiagram-v2
  [*] --> submitted
  submitted --> under_review: office
  submitted --> acknowledged: office
  submitted --> rejected: office, reason
  under_review --> acknowledged: office
  acknowledged --> assigned: office, assignee
  assigned --> in_progress: office, responsible party
  acknowledged --> referred_to_authority: office, destination
  referred_to_authority --> in_progress: office
  in_progress --> resolved: office, note (evidence if the policy asks)
  under_review --> needs_information: office, question
  needs_information --> under_review: owner, answer
  resolved --> closed: office or system
  resolved --> reopened: owner or office, reason
  closed --> reopened: owner or office, reason
  rejected --> reopened: owner appeal
  submitted --> duplicate: office, master issue
  submitted --> out_of_jurisdiction: office, reason
  reopened --> under_review: office
```

### A report, end to end

```mermaid
sequenceDiagram
  actor C as Citizen
  participant W as Web app
  participant AI as AI intake
  participant DB as Database
  participant O as Office staff
  C->>W: Type, speak or photograph
  W->>AI: Redacted text
  AI-->>W: Draft (or keyword fallback)
  C->>W: Edit and submit with an Idempotency-Key
  W->>DB: Create report, status submitted
  DB-->>C: Notification, reference only
  O->>DB: Acknowledge, assign, refer to an agency
  Note over O,DB: Every status move is audited and checked by the database
  DB-->>C: Public timeline updates, notification
  O->>DB: Resolve with a note and evidence
  C->>DB: Give feedback, or reopen or appeal
```

Source: [`docs/workflows.md`](docs/workflows.md) §1.

### MP approval, delegation, polls and location change

```mermaid
flowchart LR
  subgraph APP["MP approval"]
    A1["Manager drafts an announcement, public reply or project change"] --> A2{"Area requires MP approval?"}
    A2 -->|no| A3["Published directly"]
    A2 -->|yes| A4["Approval request"]
    A4 --> A5{"MP decides"}
    A5 -->|approve| A3
    A5 -->|reject with reason| A6["Back to draft"]
  end
  subgraph POL["Poll"]
    P1["Office drafts 2 to 10 options"] --> P2["Open: verified accounts vote once"] --> P3["Closed: results shown, groups under 5 hidden"]
  end
  subgraph LOC["Location change"]
    L1["Citizen changes the place"] --> L2{"Same area?"}
    L2 -->|yes| L3["Applied"]
    L2 -->|no| L4["Pending review by the area's office manager or an admin"]
  end
```

Delegation: an MP or manager gives a task to a case officer or manager of the same area; the assignee is notified and completes it, and only the delegator cancels. If the area has no active MP the approval rule does not apply. Source: [`docs/workflows.md`](docs/workflows.md) §2 to §5.

### Notifications and background jobs

```mermaid
flowchart LR
  E["Event: status change, reply, poll closing"] --> N["notify_user()"]
  N --> Q["Job queue in the database"]
  S["Scheduled call to /api/internal/jobs/run"] --> R["Job runner"]
  Q --> R
  R -->|ok| D["Email or Web Push delivered"]
  R -->|failed| T["Retry with backoff"]
  T -->|fewer than 5 tries| R
  T -->|5 tries| X["Dead letter: listed by GET /api/v1/admin/jobs"]
```

Notifications carry generic text only; essential types cannot be unsubscribed. Sources: [`docs/workflows.md`](docs/workflows.md) §7, [`docs/runbooks/jobs-dead-letters.md`](docs/runbooks/jobs-dead-letters.md), [`docs/runbooks/scheduling.md`](docs/runbooks/scheduling.md).

### Security layers

```mermaid
flowchart TD
  L1["Identity from the session only; MFA for MP, moderator, admin once switched on"] --> L2["run() pipeline: CSRF origin check, size and rate limits"]
  L2 --> L3["Row-level security on every table, enforced by a coverage test"]
  L3 --> L4["Privileged changes only through SECURITY DEFINER functions with audit_write"]
  L4 --> L5["Public data only through views with explicit column lists; groups under 5 hidden"]
  L5 --> L6["Case events hash-chained, checked with npm run verify:chain"]
  L6 --> L7["Secrets server-only, npm run check:bundle; uploads re-encoded or type-checked"]
```

Sources: [`docs/security.md`](docs/security.md), [`docs/aibc/safeguards.md`](docs/aibc/safeguards.md), [`docs/aibc/tamper-evident-history.md`](docs/aibc/tamper-evident-history.md).

### Knowledge graph and retrieval

```mermaid
flowchart LR
  W["Word (39)"] -->|points to| C["Category (12)"]
  C -->|handled by| O["Office (7, from the sourced directory)"]
  A["Area"] -->|reported, only from 5 reports| C
  Q["Question to the helper"] -->|matching words| W
  O --> H["One more entry for the model: office, date checked, Dhaka only"]
```

Built only from public data (no report, name or text); used for the helper's office answers and the `/transparency/network` page. Counts are from 11 December 2026. Sources: [`docs/aibc/graph-rag.md`](docs/aibc/graph-rag.md), [`specs/002-graph-helper-answers`](specs/002-graph-helper-answers/spec.md).

### Domain module map

The 16 domain modules of the application (the architecture record lists 16 rows), grouped here only for reading. Each one's code, routes, tables and functions are listed in [`docs/architecture.md`](docs/architecture.md) (the module rule: services validate and call the database, which decides).

```mermaid
flowchart TB
  subgraph WHO["People and places"]
    M1["Identity and access"]
    M2["Constituencies, representatives, hierarchy"]
  end
  subgraph CASE["Case work"]
    M3["Issue reporting and case management"]
    M4["Referrals and agency liaison"]
    M5["Media and evidence"]
    M6["Moderation and abuse reports"]
  end
  subgraph PART["Taking part"]
    M7["Ideas and voting"]
    M8["Questions and messages"]
    M9["Projects and commitments"]
    M10["Polls and surveys"]
  end
  subgraph PLAT["Platform"]
    M11["Notifications"]
    M12["Analytics and exports"]
    M13["Audit and compliance"]
    M14["Administration and configuration"]
    M15["AI core"]
    M16["Runtime services"]
  end
```

### Data model (simplified)

```mermaid
erDiagram
  issues ||--o{ issue_events : "status history, hash chained"
  issues ||--o{ issue_media : "photos, video"
  issues ||--o{ issue_agency_referrals : "referred to"
  issue_agency_referrals ||--o| work_orders : "engineer office"
  ai_runs ||--o{ ai_suggestions : "suggestions from a run"
  profiles ||--o{ ai_runs : "actor, logged without raw text"
  constituencies ||--o{ office_members : "staff by area"
  constituencies ||--o{ issues : "area"
  constituencies ||--o{ polls : "area"
  constituencies ||--o{ projects : "area"
  polls ||--o{ poll_options : "options"
  profiles ||--o{ notifications : "receives"
  profiles ||..o{ audit_logs : "actor_id, no foreign key"
```

Only the core tables, derived from migrations `0004`, `0005`, `0017`, `0032` and `0320`; **simplified**. `ai_suggestions` points at its target by type and id, not by a foreign key, so it is shown only through `ai_runs`. The full list is in [`supabase/migrations`](supabase/migrations).

### Delivery pipeline

```mermaid
flowchart LR
  C["Commit or pull request"] --> CI["ci: checks, database, security, eval-gate"]
  CI -->|merge to main| V["Production on Vercel"]
  M["migrate workflow, manual, reviewer approves"] --> DB[("Supabase")]
  J["jobs every 5 min, collector hourly"] -->|Bearer CRON_SECRET| V
  U["uptime every 15 min"] -->|health check| V
  BK["backup nightly"] -->|pg_dump| DB
  E["eval-real weekly"] --> AI["AI provider"]
  E -->|records the result| V
  VC["Vercel crons in vercel.json: daily"] --> V
```

Sources: [`.github/workflows/`](.github/workflows/), [`vercel.json`](vercel.json), [`docs/aibc/runbooks/deploy-and-rollback.md`](docs/aibc/runbooks/deploy-and-rollback.md). What each workflow does is in [Quality and CI](#quality-and-ci). The scheduled workflows run only when the repository variable `SCHEDULES_ON` is `true`.

### API map

64 groups under `/api/v1` (plus a catch-all), by domain (the full endpoint tables are in [`docs/api-v1.md`](docs/api-v1.md)). Every route returns `{ data, page?, data_status, request_id }` or a typed error, and takes `Idempotency-Key` on creating requests.

<details>
<summary><b>All /api/v1 groups by domain</b></summary>

| Domain | Groups |
|---|---|
| Reports and cases | `issues`, `reports`, `report-help`, `events`, `office`, `decisions`, `receipts` |
| Areas and people | `areas`, `area-alerts`, `area-events`, `constituencies`, `representatives`, `mp-records`, `admin-units`, `board` |
| Engagement | `ideas`, `questions`, `question-about`, `question-supports`, `polls`, `surveys`, `consultations`, `commitments`, `priorities`, `projects`, `participatory-budgets`, `budget`, `announcements`, `themes` |
| Government and notices | `notices`, `gov`, `gov-invitations`, `service-notices`, `helplines`, `engineer` |
| AI and helper | `ai`, `helper`, `answer-check`, `shadow`, `search` |
| Public documents | `docs` (the live `/docs` page: pitch, technical paper and live figures) |
| Open data and integrations | `open-data`, `open311`, `webhooks`, `kiosks`, `integrations`, `data-sources`, `rti`, `volunteer`, `volunteers` |
| Accounts and notifications | `me`, `mfa`, `invitations`, `notifications`, `liaison` |
| Admin and operations | `admin`, `audit`, `analytics`, `features`, `categories`, `country`, `kpi-baselines`, `pilot-requests`, `retention-policies` |
| Catch-all | `[...path]` answers any unknown address with the standard JSON error instead of a web page |

Other HTTP endpoints: `/api/health`, `/api/internal/*` (`jobs`, `maintenance`, `notifications`, `audit`, `ingest`, `notice-drafts`, `urgent-cases`, `eval-record`; all need `CRON_SECRET`), `/api/mcp` and `/api/mcp/public`, `/api/demo-login` (staging only).

</details>

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, `src/proxy.ts` instead of middleware), React 19, TypeScript 5 |
| Styling and UI | Tailwind CSS 4, hand-drawn SVG illustrations, MapLibre GL for maps, three.js for the 3D page |
| Forms and validation | React Hook Form, Zod 4 (every input and every AI output) |
| Data | Supabase: Postgres with RLS, Auth, Storage, Realtime, pgvector |
| AI | Anthropic SDK (server-side), multilingual embeddings for duplicate search |
| Client data | TanStack Query |
| Tests | Vitest, Testing Library, Playwright with axe-core, a local Supabase for database tests |
| Delivery | Vercel, GitHub Actions |

> This project targets a Next.js version with breaking changes from what most guides describe. Before changing framework-level code, read the matching guide in `node_modules/next/dist/docs/` (see [`AGENTS.md`](AGENTS.md)).

## Performance

A speed investigation on 14 December 2026 ([`docs/performance/2026-12-14-speed-fix.md`](docs/performance/2026-12-14-speed-fix.md)) found that the time was **distance times number of trips**: the site's functions ran in Washington (`iad1`) far from the database (the project's database region is Sydney, see [`data-sovereignty.md`](docs/aibc/data-sovereignty.md)), and each action made five to twelve database trips. Three things were done:

- **Code:** fewer and overlapping database trips (token checked locally on reads, reads started together, report submit answers before the AI summary). Measured on a local database with a 200 ms round trip added: signed-in home page about 1,137 ms to about 271 ms, report submit about 2,436 ms to about 1,112 ms, area page about 691 ms to about 265 ms. These are a model of the code's cost, **not** measurements on the real Vercel and Supabase.
- **Region:** the largest gain is putting the function region next to the database, in Sydney. The owner has made that change. It is a Vercel project setting, not code, so [`vercel.json`](vercel.json) does not pin a region and this repository cannot show it; the speed note recommends it and gives the steps.
- **Budget:** a **150 KB first-load** JavaScript budget (gzip) is checked by a test ([`tests/e2e/perf.spec.ts`](tests/e2e/perf.spec.ts)); after lazy loading, the home page measured 148.2 KB on 14 December 2026 (it was 155.2 KB before).

## Quality and CI

Counts below were measured on 2026-12-14 on this branch (commit `114635f` plus the README change), not copied from older notes.

| Suite | Command | Result on 2026-12-14 |
|---|---|---|
| Unit | `npm test` | 2,445 passed, 2 skipped (271 files); re-run on 2026-12-15: 2,512 passed, 2 skipped (281 files) |
| Database, row-level security and API | `npm run test:db` (needs Docker and a local Supabase) | 851 passed in 84 files |
| Offline AI evaluation and gate | `npm run eval`, `npm run eval:gate` | passes |
| Browser (Playwright, axe) | `npm run test:e2e` (needs a browser) | not re-run for this README; the last recorded run was 246 passed on a development server |

```bash
npm test                  # unit tests, no database
npm run test:e2e          # Playwright: phone 375 px and desktop 1280 px, axe accessibility checks
npx supabase start && npx supabase db reset
npm run test:db           # schema, roles, RLS, state machine, API routes (refuses non-local URLs)
npm run test:rls          # only the RLS suite
npm run test:api          # only the API suite
```

Extra browser suites run on their own servers and flags: `test:e2e:r11`, `test:e2e:r2`, `test:e2e:dadu`, `test:e2e:nt`, `test:e2e:real`. A test fails the build if any table lacks row-level security or an RLS test.

**GitHub workflows** (7, in [`.github/workflows/`](.github/workflows/)):

| Workflow | When | What |
|---|---|---|
| `ci` | Push to `main`, `frontend`, `backend`; every pull request | Four jobs: **checks** (lint, migration lint, types, unit tests, build, bundle check, Playwright), **database** (all database, RLS and API tests on a local Supabase), **security** (secret scan of history, dependency audit), **eval-gate** (offline evaluation must not fall below its floors) |
| `jobs` | Every 5 minutes (when schedules are switched on) | Job runner (retries, dead letters), notification delivery, daily fingerprint |
| `migrate` | Manual | Plans and applies migrations to a chosen environment |
| `backup` | Nightly | Database dump |
| `uptime` | Every 15 minutes (when schedules are switched on) | Health check |
| `collector` | Hourly (when schedules are switched on) | Reads registered official pages for the notices track |
| `eval-real` | Weekly (when schedules are switched on) | Real-model quality run; off until a key and the cost switch are set |

<details>
<summary><b>Scripts and npm commands</b></summary>

37 npm scripts in [`package.json`](package.json) and 63 files in [`scripts/`](scripts/) (48 at the top level, 15 in `scripts/lib/`).

| Group | Commands and scripts |
|---|---|
| Develop | `npm run dev`, `build`, `start`, `lint`, `typecheck` |
| Test | `test`, `test:watch`, `test:e2e`, `test:e2e:r11`, `:r2`, `:dadu`, `:nt`, `:real`, `test:db`, `test:rls`, `test:api` |
| AI evaluation | `eval`, `eval:gate`; `scripts/eval-floor-check.mjs`; `scripts/graph-build.mjs`, `graph-bench.mjs`, `mcp-graph.mjs` |
| Checks | `check:bundle`, `check:env`, `check:flags`, `check:release`, `check:environment`, `check:migration-order`, `lint:migrations`, `check:names`, `verify:chain`, `check:mps`, `audit:ui` |
| Data and seed | `seed:demo`, `import:mps`, `verify:mps`, `fetch:mp-photos`; `scripts/import-admin-units.mjs`, `build-admin-units.mjs`, `build-district-boundaries.mjs`, `import-constituency-units.mjs`, `check-constituency-units.mjs`, `import-gov-bodies.mjs`, `check-gov-bodies.mjs`, `check-notice-source.mjs` |
| Operations | `drill:restore`, `backup:local`, `scripts/migrate-env.sh`, `gen-vapid.mjs`, `malware-scanner.mjs`, `fetch-fingerprints.mjs`, `scripts/lakehouse.mjs`, `warehouse.mjs`, `mcp-analytics.mjs`, `mcp-audit.mjs` |
| Performance | `load-test`, `scripts/perf-measure.mjs`, `latency-proxy.mjs` |
| Documents and screenshots | `scripts/readme-screenshots.mjs`, `deck-to-pdf.mjs`, `md-to-pdf.mjs` |

</details>

## Security and privacy

- Identity comes only from the session. Roles: citizen, staff (per-area office roles), moderator, admin. Two-step sign-in (TOTP) enforcement is built for MP, moderator and admin and is **switched off** until enrolment exists in the sign-in screens.
- Row-level security on every table; privileged changes go through `SECURITY DEFINER` functions that check `office_can()` or `is_admin()` and write an append-only audit log, for everyone including the service role.
- Public data leaves only through views with explicit column lists. No reporter, voter, token or exact coordinate is in any view.
- Personal data (phones, emails, ID numbers) is redacted before any model call and before storage. Notifications carry generic text only.
- Uploads: photos are re-encoded (metadata removed); video is type-checked by content with size and length limits and stored in private buckets.
- Demo data is flagged `is_demo` in the database and example references start with `JKD-`; demo tools are refused in production.
- Secrets live in server environment variables only, enforced by `npm run check:bundle`.

More: [`docs/security.md`](docs/security.md) · [`docs/aibc/security-review.md`](docs/aibc/security-review.md) · [`docs/aibc/pia.md`](docs/aibc/pia.md) · [`docs/aibc/privacy-notice.md`](docs/aibc/privacy-notice.md) · [`docs/aibc/data-sovereignty.md`](docs/aibc/data-sovereignty.md) · [`docs/permission-matrix.md`](docs/permission-matrix.md). Report a vulnerability: no security contact is published yet (a `SECURITY.md` is an open item for the owner).

### MCP servers

Jonokotha exposes tools to AI assistants over the Model Context Protocol (JSON-RPC over HTTP). Source: [`src/lib/mcp.ts`](src/lib/mcp.ts), [`src/lib/mcp-public.ts`](src/lib/mcp-public.ts), [`src/lib/mcp-notices.ts`](src/lib/mcp-notices.ts), [`docs/aibc/mcp-inventory.md`](docs/aibc/mcp-inventory.md).

| Endpoint | Who | Tools |
|---|---|---|
| `POST /api/mcp` | Staff, with a Bearer access token; row-level security applies as that person; every call is audited | `search_cases`, `agency_directory`, `case_timeline`, `area_statistics` (read-only), `propose_note` (creates a pending suggestion only) |
| `POST /api/mcp/public` | Anyone, no sign-in; anonymous role, read-only, rate limited per IP, never the service-role key | `list_categories`, `agency_directory`, `helplines`, `search_public_cases`, `public_case_status`, plus `government_notices`, `area_notice_board`, `government_directory` (these three answer only while their feature flags are on) |

The public server can only return what a visitor to the website can already read. Five servers are built in all: two over HTTP (above) and three that run on a developer machine (22 distinct tools, `agency_directory` being in both web servers). The local servers for the graph, analytics and audit are in `scripts/` (`mcp-graph.mjs`, `mcp-analytics.mjs`, `mcp-audit.mjs`).

## Run it locally

Requirements: **Node.js 22 or newer** and npm. Docker only for the database tests.

```bash
npm ci                       # or npm install
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev                  # http://localhost:3000, then open /demo
```

Minimum environment for a working app (names only; never commit `.env.local`):

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server access under RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Scripts and server jobs only; never `NEXT_PUBLIC_*` |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | AI drafting and the office copilot (without a key the keyword fallback is used) |
| `CRON_SECRET` | Scheduled jobs under `/api/internal/*` (16+ characters) |

Everything else (error tracking, alert webhook, CSP mode, speech for the helper, demo login) is optional and described in [`.env.example`](.env.example). `npm run check:env` reports set or missing for each variable without printing keys. First-time Supabase setup, applying the 103 migrations in order, promoting a staff account and seeding sample data: [`docs/backend-setup.md`](docs/backend-setup.md). Run `npm run lint:migrations` after adding a migration.

**One-click role logins (staging only).** With `DEMO_LOGIN=true` and `DEMO_PASSWORD` set on the server, `/login` shows buttons for citizen, office manager, case officer, MP, agency liaison and moderator. They sign in to pre-created accounts so RLS still applies. There is deliberately no admin button. **Turn this off before real users or judging:** while it is on, anyone who reaches the site can become an MP or a moderator.

## Repository map

| Path | What |
|---|---|
| [`src/app`](src/app) | Routes: citizen pages at the top level, `office/`, `admin/`, `engineer/`, and `api/` (`v1/**`, `mcp`, `internal`, `health`) |
| [`src/components`](src/components) | UI components and design-system primitives (`ui/`), including `dadu/` (helper), `vision/` (3D page), `office/`, `report/` |
| [`src/lib`](src/lib) | Services, Zod schemas, AI (`ai/`), helper (`helper/`), strings (`strings/`), demo data (`demo/`), country packs (`country/`), channels (`channels/`), themes (`themes/`), voice (`voice/`), MCP servers, feature flags |
| `src/proxy.ts` | Session refresh and security headers |
| [`supabase`](supabase) | `migrations/` (103 files, `0001` to `0321`), `seed/`, `rollback/`, `config.toml` |
| [`tests`](tests) | `unit/`, `db/`, `rls/`, `api/`, `ai/` (evaluation datasets), `e2e/`, `helpers/` |
| [`scripts`](scripts) | Checks, imports, evaluation gate, restore drill, screenshots, graph, load test (grouped [above](#quality-and-ci)) |
| [`docs`](docs/README.md) | All documentation, indexed in `docs/README.md` |
| [`agents`](agents/README.md) | Experiments with agent frameworks and a fine-tuning kit (not used by the app) |
| [`specs`](specs/README.md), [`.specify`](.specify) | Feature specs in the Spec-Kit layout (`001-area-report-card`, `002-graph-helper-answers`) and the tool's templates |
| [`workflows/n8n`](workflows/n8n) | An exported n8n alert workflow (`urgent-cases.json`) |
| [`config`](config/environments.json) | Environment definitions (`environments.json`) |
| [`public`](public) | Icons, illustrations, demo images, service worker |
| [`.github/workflows`](.github/workflows) | The seven workflows above |
| `vercel.json` | Scheduled calls (maintenance, jobs, notifications, daily fingerprint) |
| [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md), [`.claude/skills`](.claude/skills) | Rules and skills for AI coding agents working in this repository |
| [`UI_UX_AUDIT_REPORT.md`](UI_UX_AUDIT_REPORT.md) | UI and UX audit |

### Documentation map

[`docs/README.md`](docs/README.md) indexes every documentation folder. The main entries:

| Topic | Where |
|---|---|
| Product masterplan and coverage | [`docs/masterplan_JONOKOTHA.md`](docs/masterplan_JONOKOTHA.md), [`docs/masterplan-coverage.md`](docs/masterplan-coverage.md), [webbook](docs/webbook/README.md) |
| Problem, ethics, bias, privacy, impact | [`docs/aibc/problem.md`](docs/aibc/problem.md), [`ethics.md`](docs/aibc/ethics.md), [`bias.md`](docs/aibc/bias.md), [`pia.md`](docs/aibc/pia.md), [`impact.md`](docs/aibc/impact.md) |
| Architecture, workflows, state machine | [`docs/architecture.md`](docs/architecture.md), [`docs/workflows.md`](docs/workflows.md), [`docs/state-machine.md`](docs/state-machine.md) |
| AI design and evaluation | [`docs/aibc/ai-architecture.md`](docs/aibc/ai-architecture.md), [`eval-results.md`](docs/aibc/eval-results.md), [`ai-security.md`](docs/aibc/ai-security.md) |
| HTTP API and permissions | [`docs/api-v1.md`](docs/api-v1.md), [`docs/permission-matrix.md`](docs/permission-matrix.md) |
| Business and pilots | [`docs/business/`](docs/business/business-model.md), [`docs/pitch/`](docs/pitch/README.md), [`docs/aibc/pilot/`](docs/aibc/pilot/pilot-plan.md), [`docs/after-final/`](docs/after-final/README.md) |
| Operations | [`docs/runbooks/README.md`](docs/runbooks/README.md) |
| Government notices, widget, vision, performance | [`docs/notices.md`](docs/notices.md), [`docs/widget.md`](docs/widget.md), [`docs/vision/CREDITS.md`](docs/vision/CREDITS.md), [`docs/performance/`](docs/performance/2026-12-14-speed-fix.md) |
| Bangla tester workbook | [`docs/workbook/jonokotha-workbook-bn.pdf`](docs/workbook/jonokotha-workbook-bn.pdf) |

## Status and known limits

An honest list, taken from [`docs/security.md`](docs/security.md), [`docs/aibc/ai-security.md`](docs/aibc/ai-security.md) and the pilot documents:

- **No real use yet:** no office uses it, no pilot is signed, no real citizen data has been used. No measured time saved, cost or result from real use.
- **AI quality** is measured only on invented data (see [above](#ai-quality-measured-honestly)); embedding-based duplicate detection and reply-draft quality are unmeasured.
- A shared per-address rate limit (counted in the database, migration `0148`) is built, but that migration is not yet applied to the live database. Until it is, per-address limits are counted per server instance, so a determined caller can spread across instances.
- **No independent penetration test** (plan in [`docs/aibc/pilot/pentest.md`](docs/aibc/pilot/pentest.md)). **No legal review** yet of the privacy notice, terms and data-transfer questions.
- **Two-step sign-in is built but not enforced** until enrolment exists in the sign-in screens.
- **No malware scanner** is configured for uploads (photos are re-encoded, video is type-checked).
- **Data location:** the database is in Sydney (no Bangladesh region exists); whether personal data may leave Bangladesh is a counsel decision, not yet made.
- **Bangla wording** has not been signed off by a native speaker; a screen-reader test with real users has not been done.
- Several features are built but **not proven**: the notices track, the engineer office and work orders, plans and statements (their database migrations are not all applied to a live database).
- Capacity is sized for tens of areas and thousands of public issues; PostGIS is not enabled.
- Sample data is flagged in the database and is never sent to a real agency. By an owner decision (commit `06b27fd`) the demo screens no longer show a banner or a "sample" label, so read every demo page and screenshot as invented sample data.

## Contributing

1. Read [`CLAUDE.md`](CLAUDE.md) and [`AGENTS.md`](AGENTS.md). AI coding agents are expected to follow them; `AGENTS.md` carries the **Next.js breaking-changes warning**: read the matching guide in `node_modules/next/dist/docs/` before changing framework-level code.
2. Work on a branch cut from `origin/main`; never commit secrets, `.env*` files or personal data.
3. Before opening a pull request, from the repository root: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` then `npm run check:bundle`, `npm run eval` then `npm run eval:gate`, `npm run lint:migrations`. Changes to the database also need `npm run test:db` on a local Supabase.
4. Keep the rules: the database decides (no business logic in route handlers); every `/api/v1` route goes through `run()`; no AI feature without a non-AI path and a person who decides; add the Bangla and English string together.
5. A short `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and pull request template do not exist yet.

## Credits

**3D models on the [`/vision`](src/app/vision/page.tsx) page.** Three models are **CC BY 4.0** and are shown with credit (modified):

> 3D models, CC BY 4.0, modified: "Coconut Palm" by evolveduk · "Rickshaw" by Indian theft auto · "Modern LED Solar Street Light FREE Low Poly" by LordSamueliSolo / Lady Lion Studios (sketchfab.com). Licence: <https://creativecommons.org/licenses/by/4.0/>

The page also has a "Credits" link with the sources. Other models, textures and what was changed: [`docs/vision/CREDITS.md`](docs/vision/CREDITS.md). Illustrations were made with Recraft ([`docs/aibc/ai-usage.md`](docs/aibc/ai-usage.md)); district outlines are from geoBoundaries (CC BY 3.0 IGO). The videos use geoBoundaries district outlines and Natural Earth country shapes (public domain); their Bangla voices are AI-generated.

## Licence

**All rights reserved.** No open-source licence has been chosen yet and there is no `LICENSE` file; until one is added, nothing in this repository may be copied or reused without the owner's written permission. Contact: *to be added by the owner*.

## Acknowledgements

Built for the **AIBC 2026** competition (Competition 1, CivicSphere AI). Thanks to the open-source projects this app stands on: Next.js, React, Supabase, Tailwind CSS, MapLibre, three.js, Vitest, Playwright and the Anthropic SDK; and to Poly Haven and ambientCG for CC0 textures and models.

## Glossary

| Term | Plain meaning |
|---|---|
| **PWA** | Progressive web app: a website you can install on your phone and open like an app |
| **RLS** (row-level security) | A database rule that decides, row by row, who may read or change data, so the app cannot forget to check |
| **PII** | Personal data such as phone numbers, emails and ID numbers |
| **RAG** | Giving a model a few trusted, sourced passages to answer from, instead of letting it guess |
| **MCP** | Model Context Protocol: a standard way for AI assistants to call a service's tools |
| **Banglish** | Bangla written in English letters |
| **MP** | Member of Parliament; **Union Parishad**, **Pourashava**, **Upazila Parishad**, **City Corporation**: levels of local government |
| **BDT** | Bangladeshi taka; **lakh** = 100,000; **crore** = 10,000,000 |
| **Idempotency key** | A token that makes sure a retried request does not create a second report |
| **Fallback** | The plain, non-AI path used when the AI is off or unavailable |

## Regenerating the screenshots

Start the dev server (`npm run dev`), then:

```bash
node scripts/readme-screenshots.mjs [baseUrl]
```

It uses your installed Chrome through Playwright and writes PNGs to `docs/screenshots/`. Citizen screens need nothing else (demo mode). The three office screens are skipped unless demo login is enabled and the demo users exist.
