# How we build with AI (AI development lifecycle)

What really happens, with where to see it. The longer history of the first phases is in `build-provenance.md`, section 3.

## The loop

| Step | Who | Evidence |
|---|---|---|
| 1. Decide what matters | People | One plan with numbered packages and a definition of done each |
| 2. Write the spec first (from December) | AI drafts, people can change it | `specs/` |
| 3. Build | An AI coding agent (Claude Code), one package at a time, on a branch | Commit messages carry the package id |
| 4. Check by machine | Type check, lint, unit tests, database-change lint, bundle secret scan, AI evaluation gate | `package.json` scripts; CI workflows in `.github/` |
| 5. Check by looking | The agent opens the pages at phone and desktop width | Notes per package, including what was **not** checked |
| 6. Decide to ship | People only: merging, pushing, applying database changes, switching features on | The agent is told not to do these unless asked |

## What the agent is given

| File | Purpose |
|---|---|
| `CLAUDE.md`, `AGENTS.md` | Standing rules: what it must never do, and that this framework version differs from what it knows |
| `.claude/memory/` | Short notes carried between sessions: decisions and the state of each task |

Reusable instructions ("skills") for finishing a change, changing the database and checking a page are written in [`skills/`](skills/README.md). They are not yet installed where Claude Code loads them, so no session has used them as skills.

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
