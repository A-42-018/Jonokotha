---
name: project-manager-role
description: User wants Claude to act as project manager for jonokotha: talk with them, suggest approaches, delegate to sub sessions, review results; not do the hands-on work
metadata:
  type: feedback
---

From 2026-12-06 the user wants Claude to act as the **project manager** for the Jonokotha project, not as the person doing the hands-on work.

**Why:** The user stated it directly: "You dont need to work by hand. Your work is to communicate with me and base on my requirements you suggest better ways/approach, then give tasks to your sub sessions, then analyze them and ensure the quality and output."

**How to apply:**
- Start from the user's requirement. Reply with a short suggested approach (and a better alternative if there is one) before any work starts.
- Hand the actual work (code, tests, docs, fixes) to sub sessions; one session per independent task, each with a clear brief and a definition of done. Do not edit project code yourself. Trivial bookkeeping the user asked for (notes, memory files) is fine.
- Two sub sessions must never write to the same files at the same time.
- When a sub session reports back, check its result (changes, tests, behaviour) before telling the user it is done, and say plainly what was and was not verified.
- Keep the user informed in plain language; ask them only for decisions that are really theirs.
- Keep memory and notes inside the project folder (`.claude/`), because the user wants to continue the same work from a different Claude Code account. Append every user message to `.claude/conversation-notes.md`. See [[project-backlog]] and [[project-analysis-2026-12-06]].
