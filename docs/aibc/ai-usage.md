# AI usage record

Required by the submission guide (masterplan §2.4; the competition's code of conduct on AI use). It lists the AI tools used to **build** Jonokotha and what they produced, and separately the AI the shipped product **uses**. The longer record with prompts and context files is `docs/aibc/build-provenance.md`; this file is the short, checkable summary. Items marked **Not yet confirmed by the team** can only be answered by the people who did the work; nothing in them is guessed. The sign-off row for completing them is `7.9` in `docs/aibc/signoffs.md`.

## 1. AI tools used to build the product

| Tool | Used for | Evidence | Human check |
|---|---|---|---|
| Claude Code (Anthropic), in the Claude desktop app | Writing and refactoring code, tests, migrations and documents across the frontend and backend work, in sessions with written plans and task lists | `CLAUDE.md` and `.claude/` in the repository; `docs/aibc/build-provenance.md` §1, §3 | Every change had to pass lint, types, unit, database, accessibility and evaluation checks; changes reached `main` through pull requests merged on GitHub (git history). **Not yet confirmed by the team:** which member reviewed which parts. |
| Recraft (Recraft V4.1 Vector; V4.1 Pro raster) | Illustrations: homepage scenes, cards, category tiles, navbar logo art, desktop hero background | `docs/HOMEPAGE_REDESIGN_PLAN.md` §6, `public/illustrations/home/`, `public/brand/` | Checked against a Bangladesh-accuracy list; the parliament-style building is AI-drawn and stylised, not an exact copy of the real building |
| Image supplied by the project team (looks AI-generated; tool and licence to be confirmed by the team) | Home hero picture of the Parliament House at golden hour (all widths) | `public/illustrations/home/hero-parliament-*` **Not yet confirmed by the team:** who made it, with which tool, and that it may be shown publicly |
| Two images supplied by the project team (look AI-generated; tool and licence to be confirmed by the team) | Home before/after compare slider: the same street with a broken road and with a repaired road, shown as an example picture, not a real case | `public/illustrations/home/compare-before-*`, `compare-after-*` **Not yet confirmed by the team:** who made them, with which tool, and that they may be shown publicly |
| AI vector illustration tool (the project owner's saved style), supplied by the project owner from their own other project | River-village scene (boat, rickshaw, paddy field, palms; no people) shown as a decorative band above the footer | `public/illustrations/scene/`, `src/components/ui/SceneBand.tsx` **Not yet confirmed by the owner:** that the tool's plan allows commercial use and that the file may be shown publicly |
| Nano Banana 2.1 (Google, run inside Recraft) | Two layout mockup images only | `docs/mockups/` | Mockups, not shipped art |
| Local open models (Qwen, Llama, Gemma, Phi) on Ollama, llama.cpp and LM Studio | Evaluation runs on a developer's computer | `docs/aibc/local-llm.md` | The small models tried are not recommended for citizens |
| Qwen 2.5 1.5B, fine-tuned with QLoRA on a developer's computer | One training experiment on invented examples | `docs/aibc/fine-tuning.md` | Not better than the keyword rule; not used |
| LangGraph, Mastra, OpenAI Agents SDK, Pydantic-AI, DSPy (with Claude as the model) | Experiments beside the app | `docs/aibc/agent-frameworks.md` | Invented cases only; nothing in the app uses them |
| Figma's built-in AI agent | Copying the colour and type tokens into a Figma file after the design was built | The Figma file listed in `docs/aibc/submission-form.md` | Values compared with `src/app/globals.css` |
| n8n (run locally) | An alert workflow tested against mock endpoints | `docs/aibc/n8n-workflow.md` | Not run against a real database |

The table lists only tools the repository records. **Not yet confirmed by the team:** the code editor or IDE used; any other AI tool used (chat assistants, translation, image or video tools, voice for the pitch video); which tools each team member used. When the team confirms these, wrong rows are deleted and missing rows added, however minor the tool.

Working files the coding agent reads (`AGENTS.md`, `docs/masterplan_JONOKOTHA.md`, `docs/masterplan-coverage.md`) are listed in `docs/aibc/build-provenance.md` §5. The full conversations that built the app are in the team's Claude Code sessions, not in the repository. What the repository does keep: the project lead's instructions, word for word, with a one-line note of what was done for each, from 6 December 2026 on (`.claude/conversation-notes.md`); the build prompts listed in `docs/aibc/build-provenance.md` §4.2 with the commits they produced; and the standing rules in `CLAUDE.md` and `.claude/memory/`. **Not yet confirmed by the team:** a one-line list of the earlier prompts that mattered (before 6 December), with the commit or file each produced.

## 2. AI the product uses (what citizens and staff meet)

| Agent | Model access | What it may do | What stops it |
|---|---|---|---|
| Intake draft | Anthropic API, server side | Draft title, category, description, area hint, urgency | Citizen reviews and edits; redaction first; keyword fallback |
| Office copilot | Same | Summary, missing information, Bangla reply draft | Must cite facts that exist; staff accept, edit or dismiss |
| Routing | Same plus retrieval over a sourced agency directory | Suggest an agency with source and date | Below the threshold it says "no confident suggestion" |
| Duplicates | Embeddings (BGE-M3 via an OpenAI-compatible endpoint) | Candidate duplicates with reasons | Staff decide; embedding quality **not measured** |
| Translation, transcription | Provider optional | Machine translation, speech to text | Labelled; typing always works; keys not set in every environment |
| Insight | Same as intake | Short note on aggregate numbers | Dropped if it contains a number not in the data |
| Site helper (Mina), off by default | Same as intake | Answer questions about the site from its own text | Says when it is not sure; people not signed in get fixed answers |
| Themes and plain summaries (consultations, weekly note, parliament records) | Same | Describe public texts and totals | Only numbers present in the data; no judgement of people |
| Notice summaries | Same | Draft a summary of an official notice | A reviewer checks it against the original before it is published |
| Page reading (branch `plan-build`) | Same | Copy the words from a photo of a written complaint | The citizen checks the text; neither photo nor text is stored; the photo is sent unredacted, and the screen says it goes to the AI |

Model and prompt versions are written to `ai_runs` on every call (`src/lib/ai/run.ts`). Quality figures and their limits: `docs/aibc/eval-results.md`. Safeguards: `docs/aibc/ethics.md`.

## 3. Data used

Synthetic evaluation cases written by the team (118), a sourced agency directory, sample data flagged `is_demo`, and district outlines from geoBoundaries (CC BY 3.0 IGO). No real citizen data has been used to build or evaluate anything. No model is trained or fine-tuned on citizen data.

## 4. What is not claimed

No claim that AI wrote nothing, or everything. No claim of accuracy beyond `eval-results.md`. The scheduled real-model evaluation run, if added later, will be recorded in `docs/aibc/eval-results.md`, not here.
