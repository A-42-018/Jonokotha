---
name: dev2-phase-prompts
description: For the developer 2 (notices track) plan, always give the next phase's ready-to-paste prompt for a fresh session; it also goes in the commit message
metadata:
  type: feedback
---

For the developer 2 plan (`.claude/notices-track-plan.md` on branch `notices-track`), always give the user the next phase's details as a ready-to-paste prompt that starts that phase in a fresh session. The same prompt goes at the end of the phase's final commit message on `notices-track` (after a line `Next phase prompt:`) and replaces the "Current prompt" block in section 11 of the plan.

**Why:** the user asked on 2026-12-09: "FOR DEVELOPER 2 plan implementation, always give next phase details prompt to start the the phase in a fresh session. Note this in the md file that this message goes with the commits".
**How to apply:** a phase is one wave of the plan's section 6 (phase table in section 11). After checking a finished phase, give the next phase's prompt in chat; make sure the phase's commit carried it. Prompts must be self-contained (what to read, branch steps, packages, checks, rules including no Claude co-author line, closing steps). See [[no-claude-coauthor]] and [[project-backlog]].
