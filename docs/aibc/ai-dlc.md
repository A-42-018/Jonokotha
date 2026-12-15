# How we build with AI (AI development lifecycle)

What really happens, with where to see it. The longer history of the first phases is in `build-provenance.md`, section 3.

## The loop

| Step | Who | Evidence |
|---|---|---|
| 1. Decide what matters | People | One plan with numbered packages and a definition of done each |
| 2. Write the spec first (from December) | AI drafts, people can change it | `specs/`, set up with GitHub Spec-Kit from the second feature on |
| 3. Build | An AI coding agent (Claude Code), one package at a time, on a branch | Commit messages carry the package id |
| 4. Check by machine | Type check, lint, unit tests, database-change lint, bundle secret scan, AI evaluation gate | `package.json` scripts; CI workflows in `.github/` |
| 5. Check by looking | The agent opens the pages at phone and desktop width | Notes per package, including what was **not** checked |
| 6. Decide to ship | People only: merging, pushing, applying database changes, switching features on | The agent is told not to do these unless asked |

## What the agent is given

| File | Purpose |
|---|---|
| `CLAUDE.md`, `AGENTS.md` | Standing rules: what it must never do, and that this framework version differs from what it knows |
| Team notes (kept privately, outside the repository) | Short notes carried between sessions: decisions and the state of each task |

Reusable instructions ("skills") for finishing a change, changing the database and checking a page are written in [`skills/`](skills/README.md). They were installed in `.claude/skills/` on 11 December 2026. **First use, 11 December 2026:** the coordinating session loaded `finish-a-change` with Claude Code's Skill tool and followed it: ran the type check, lint and unit tests (1952 passed, 2 skipped), updated the plan row and the backlog, and committed only its own files. The other two skills have not been used yet.

## Spec-Kit, as used

GitHub Spec-Kit 1.5.0 was installed from its official repository on 11 December 2026 and initialised in this project (`.specify/`). It was used for one feature, the helper's office answers (`specs/002-graph-helper-answers/`):

1. A short constitution, five principles (`.specify/memory/constitution.md`).
2. The specification from Spec-Kit's template, with its quality checklist.
3. The plan, created by `setup-plan.ps1`, with a check against the constitution.
4. The task list, and then the code, test first.

It paid off once before any code was written: the specification said the helper should call the model more often, and checking that assumption showed 23 of the 24 test questions already reach it, so the requirement was dropped.

## Guardrails that have mattered

- **Honesty rule.** No invented customer, quote, number or review. Missing facts stay as marked blanks.
- **The live database is read-only to the agent.** New database changes are written and tested, not applied.
- **Checks gate the claim.** A package is not called done on the agent's word: the commands must pass.
- **Say what was not verified.** For example, the database test suites need Docker, which the build machine does not have.

## Where it falls short

- The database and security suites do not run on every machine, so some changes are tested only against stand-ins.
- The same agent writes the code and its tests; a person should review both before it ships.
- Screens are checked by the agent at two widths, not by users.

The same principle applies inside the product: AI drafts, a person decides (`safeguards.md`).
