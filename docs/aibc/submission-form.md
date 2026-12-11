# Submission form: answers ready to paste

Written 11 December 2026. The form closes on 15 December (BST) and only the team leader can save it.

- **[TEAM: …]** marks a fact only the team has. Fill it or delete the sentence. Do not guess.
- The form was not open while this was written. The field names follow the score breakdown read on 9 December, so a label may differ slightly.
- Nothing here has been submitted.

## 1. Do these first

1. **Put this work where judges can see it.** Most of the newer items are on the `plan-build` branch, which is not pushed. Merge and push before ticking them.
2. **Make the repository readable to judges.** On 11 December its files could not be fetched without signing in. Either make it public or give the organisers access.
3. **Open the demo address** and check the site is on: https://jonokotha.vercel.app
4. **Figma:** open the file, press Share, set "Anyone with the link: can view", copy the link.

## 2. Ticks

Tick only these. Each is backed by code or a measured run in the repository.

| Form line | Tick | Evidence |
|---|---|---|
| Data sources | Internal, Open Datasets, User Uploads, Synthetic, **Public Web (scraping)** | MP data copied from the parliament site; official notice collector |
| Storage targets | Relational, Vector, Object, **Data Warehouse (DuckDB)**, **Graph database (Neo4j)** (the form counts four) | `warehouse.md`; `graph-rag.md` |
| Graph database used | Neo4j. Say that it holds a derived copy of public data and was run on a developer machine; the site does not query Neo4j | `graph-rag.md`, "Run in Neo4j" |
| **Graph RAG (bonus)** | Yes. The site's helper looks the question up in the knowledge graph and answers from what it finds: right office in 16 of 24 test questions, against 0 without. Live only after the branch is merged and deployed, and for signed-in people with the `helper_ai` switch on | `graph-rag.md`, "In the helper"; `src/lib/helper/offices.ts` |
| Lakehouse / warehouse | **Lakehouse (Delta, Iceberg, Hudi)** and Data Warehouse (DuckDB) | Delta Lake tables written with delta-rs and read with DuckDB: `warehouse.md`, "Lakehouse"; `scripts/lakehouse.mjs` |
| Visualization tools | Recharts, Vega-Lite, D3.js | trends on `/transparency`; `warehouse-report.html`; `/transparency/network` |
| RAG methods | Naive, Vector DB, Contextual, Variable chunking, Knowledge Graph | `rag-upgrade.md` |
| Workflow automation | n8n, GitHub Actions, Vercel Cron, **LangGraph** | `n8n-workflow.md`, `.github/workflows/`, `agents/ts/langgraph.ts` |
| Agentic frameworks | **LangGraph, Mastra, OpenAI Agents SDK, Pydantic-AI, DSPy** | all five were run: `agent-frameworks.md` |
| Token optimisation | Anthropic prompt caching, Structured outputs, **Cheap-model routing**, **Context trimming** | `token-savings.md`. Routing is built and measured but switched off on the live site |
| Fine-tuning | **QLoRA / LoRA**, if the form asks for a method. Say plainly that it did not beat the word rules | `fine-tuning.md` |
| Local LLM runtimes | **Ollama, llama.cpp, LM Studio** | each ran the 118-case evaluation: `local-llm.md` |
| Local models | **Qwen, Llama, Gemma, Phi** (Qwen 2.5 3B, Llama 3.2 3B, Gemma 2 2B, Phi 3.5 mini) | `local-llm.md` |
| AI-DLC frameworks | AGENTS.md, **GitHub Spec-Kit** | `AGENTS.md`; `.specify/`, `specs/002-graph-helper-answers/`, `ai-dlc.md` |
| **Publish local environment, tunneling notes** | Yes. One tunnel was opened to the audit server, tested and closed | `tunnel.md` |
| MCP transport | Streamable HTTP, stdio | `mcp-inventory.md` |
| Frontend AI builders | Keep what is ticked only if each was really used: Claude Code and Recraft are in the repository's record. **[TEAM: confirm Claude Artifacts and ChatGPT Canvas]** | `build-provenance.md`, section 1 |

## 3. Do not tick

| Form line | Why not | What would make it true |
|---|---|---|
| AI-DLC: Claude Skills | Three skills are installed in `.claude/skills/`, but no session has loaded and used one yet | Start a new Claude Code session in the project, use `/finish-a-change` on a real change, and record it in `ai-dlc.md` |
| A fifth frontend AI builder | None really used. Figma's AI helped copy the design into Figma after it was built; it did not build the app | |
| An OCR tool | Reading a photo of a page is the language model looking at the picture, not an OCR product | |

## 4. Text answers

### Project name

> Jonokotha (জনকথা)

### One line

> A Bangla-first web app where citizens report local problems to their MP's office, AI drafts and sorts them, and people make every decision.

### Short description

> A citizen describes a local problem by typing or speaking in Bangla, English or Banglish. Personal details are removed, AI drafts the title, category and urgency, and the citizen checks it before sending. The MP's office gets a sorted queue with a summary, missing information and a reply draft. The citizen follows the case by reference number on a public page that shows no personal data. People decide, AI assists.

### Problem

> People in Bangladesh have no simple, trackable way to tell their elected representative about a broken road, a blocked drain or a dark street. Reports travel by phone calls, personal contacts and social media. They get lost, repeated or sent to the wrong agency, and the person never learns what happened. MP offices have no organised view of what their area needs. [TEAM: one figure on the size of the problem, with its source] [TEAM: what people said in interviews: how many, who, when]

### What is new

> Jonokotha follows a need all the way to proof. AI groups what an area reports and shows the reports behind each theme; the office makes a public commitment; photos before and after show the work. Every step of a case is written to a history that can be checked for changes. It works in Bangla, English and Banglish, with a voice helper for people who find forms hard, and offers public civic data to any AI assistant through our own MCP server.

### How the AI works, and why these models

> Input: text or speech, or a photo of a written page. Before text reaches a model the server removes phone numbers, emails and ID numbers, and rules check for danger to life; if they find it, fixed emergency guidance is shown and no model is asked. (A photo of a page, which the person chooses to send, is read as it is.) Claude then drafts the report as a fixed structure that is checked field by field. For the office it summarises, drafts replies that must cite facts from the case, and suggests the responsible agency from a sourced directory using BGE-M3 vector search. If the model fails or answers in the wrong shape, plain word rules take over, so reporting never stops. Nothing the AI writes reaches a citizen or an agency without a person approving it. We chose Claude because it scored 96% on our Bangla, English and Banglish test set, against 61% for word rules and 36% to 58% for four small open models run on our own computer.

### What we measured

> On 118 test cases written by the team: category accuracy 96.6% and 95.8% in two runs, against 61.0% for word rules; the suggested agency was right 97.5% of the time; no draft contained a number the citizen had not written; the removal of personal details found 10 of 10 planted items with no false alarms on 110 clean cases. These are invented texts, not real citizens' reports, and no real office has used the system yet.

### Business model

> Citizens use Jonokotha free, forever. The office that has to answer them pays monthly for the work tools: the queue, the AI help, the follow-up and the public proof. Launch prices, to be tested: Union Parishad BDT 3,000, Pourashava or Upazila BDT 15,000, MP office BDT 20,000 paid centrally from a public or programme budget, City Corporation BDT 150,000 to 300,000. Donor-funded pilots carry the first offices. No advertising, no sale of data, no money from parties or candidates, and a paying office cannot hide or change a citizen's report. The team funds the work itself today. There is no paying customer and no revenue yet. [TEAM: interviews, survey answers or letters of intent, real counts only]

### Impact and responsible AI

> What we will measure with a first office: time to report (goal under 3 minutes), hours to first response, share answered within the reply-time goal, duplicate reports merged, and people taking part. Safeguards in the product: personal details removed before AI sees text; a person approves every outward action; the office assistant must cite the facts it used; results for each language are measured and published, including where the system does badly (the word rules used when AI is unavailable are much weaker in Banglish); groups of fewer than five are never shown as numbers. Not yet done: legal review, review by native Bangla speakers, an independent security test and a screen reader test.

### Scale and other countries

> One modular Next.js application on Vercel with Supabase Postgres, where the database enforces who can see and do what, so adding servers does not change security. Country settings (language, currency, levels of government, emergency numbers) are a pack of their own; a draft pack for West Bengal exists and is not switched on. Open311 and a versioned API let other systems connect. No load test has been run. [TEAM: the non-resident Bangladeshi member or advisor and exactly what they contributed, or delete this]

### Fine-tuning / adaptation

> We fine-tuned a small open model (Qwen 2.5 1.5B) with QLoRA on our own graphics card to sort reports into categories, using 279 invented examples in Bangla, English and Banglish. On our 118 test cases it went from 64 right to 67, which is within chance, and simple word rules still do better with 72. It did learn something: on held-back examples written like its training data it went from 8 of 31 to 15. Our conclusion is that a few hundred examples written by one person are not enough, so the live site does not use it. We would need many real reports, labelled by people, before trying again.

### Agent frameworks

> We built the same office case assistant in LangGraph.js, Mastra, the OpenAI Agents SDK and Pydantic-AI and ran each three times on 32 questions over invented cases. All scored 28 to 31 of 32 and none wrote anything it was not asked to, which we treat as a tie. DSPy prompt optimisation on the report category made no difference (92.4% before and after), so we kept the simpler prompt. These are experiments beside the app, not part of the live product.

### Local models

> We ran four open model families on our own computer (an RTX 3060 with 12 GB): Qwen 2.5 3B, Llama 3.2 3B, Gemma 2 2B and Phi 3.5 mini on Ollama, and the same Qwen model also on llama.cpp and LM Studio. Each was scored on the same 118 reports. They chose the right category 36% to 58% of the time, below the 61% of simple word rules and far below Claude's 96%, so the live site does not use them. Gemma 2 did best and was fastest, about one second per report, and the three runtimes ran at about the same speed. The app can switch to a local model for offices that must keep text on their own machine, and it accepts only an address on that machine.

### Saving tokens

> Prompt caching (79% of input tokens read from cache in a test run with the small model), fixed-shape answers, and the site helper sends only the few passages that match a question (90% less text). We also built cheap-model routing: a small model drafts first and the strong model is asked only when the draft disagrees with the word rules. On our test set it scored 94.9% against 95.8% for the strong model alone, at about 44% of the cost. It is switched off on the live site.

### Warehouse and lakehouse

> Public report counts are copied into a DuckDB warehouse, and each build is also written into Delta Lake tables, so any earlier version can still be queried with DuckDB. Only counts go in, and groups smaller than five are hidden. It is built on a developer's computer; the website does not depend on it.

### Knowledge graph

> We derive a small graph from public data: words, problem categories and the offices responsible, each office with its source and the date it was checked. The site's helper uses it for retrieval: when you ask who deals with a problem, the matching office is looked up in the graph and handed to the AI to answer from. On 24 test questions it named the right office 16 times, against none without the graph, and it always said the list covers Dhaka only. The same graph loads into Neo4j and is offered to AI assistants through our own MCP server. As a replacement for report routing it was not clearly better (66.1% against 64.4% for word rules), so routing is unchanged.

### MCP servers we built (five)

| Name | One line to paste |
|---|---|
| `jonokotha` | Office staff's AI searches cases and proposes notes that a person must accept |
| `jonokotha-public` | Any AI assistant reads public civic data: categories, agencies, helplines, public case status |
| `jonokotha-audit` | Checks that case history was not altered |
| `jonokotha-analytics` | Answers questions from a warehouse of public counts |
| `jonokotha-graph` | Says which office deals with a problem, and why, from the knowledge graph |

### MCP servers we used

> The built-in browser of the Claude desktop app, to open pages and check them at phone and desktop width.

[TEAM: add others only if really used for this project, with what each did. Claude in Chrome was used to read the submission pages on 9 December.]

### Tunneling usage notes

> We opened a Cloudflare quick tunnel to our audit MCP server, which checks that case history was not altered, so that it can be reached from outside our machine, and tested it through the public address with a script. Only that read-only server was exposed, never the web app or its database, and it refused every request without a one-time 64-character token (tested: no token and a wrong token both got HTTP 401). With the token it listed its three tools and answered a call. The address was open for 16 seconds and returned an error once closed. What we learned: anyone can reach a tunnel address, so the server behind it has to check who is asking, and the tunnel should be closed as soon as the job is done.

### Prompt library

> Every product prompt is in the repository, numbered by version, and listed with its job and safeguards in `docs/aibc/build-provenance.md`, section 4.

[TEAM: add the prompts you used to build the app (section 4.2 of that file is still marked "to confirm"). The page's own hint says to polish the prompt library.]

## 5. Links

| Field | Paste |
|---|---|
| GitHub repository | https://github.com/A-42-018/Jonokotha (see section 1) |
| Demo | https://jonokotha.vercel.app [TEAM: confirm it is on] |
| Figma / design | https://www.figma.com/design/WCmaqjzYVknMt0xSKVkNkl/Jonokotha-design-tokens-and-home-page (needs the view link, section 1) |
| YouTube demo (3 minutes or less, public or unlisted, with a thumbnail) | [TEAM: record and upload; script in `video-script.md`, thumbnail in `demo-kit/thumbnail.jpg`] |
| Pitch deck (PDF) | `docs/pitch/jonokotha-pitch-deck.pdf`, a draft with highlighted boxes to fill (`docs/pitch/README.md`) |

## 6. Team

| Name | Role | Institution | What they built |
|---|---|---|---|
| [TEAM] | Team leader | [TEAM] | [TEAM] |
| [TEAM] | [TEAM] | [TEAM] | [TEAM] |

The same facts go into `team.md` and `collaborators.md`, which are still empty.

## 7. Everything only the team can supply

- Names, roles and institutions; who built what.
- The non-resident Bangladeshi member's or advisor's part, if there is one.
- A sourced figure on the size of the problem.
- Interviews, survey answers, letters of intent: real counts only (kit in `docs/business/validation-kit/`).
- Video link, contact address, and confirmation of the demo address.
- Which MCP servers and AI builders were really used by hand.
- The prompts used to build the app.
