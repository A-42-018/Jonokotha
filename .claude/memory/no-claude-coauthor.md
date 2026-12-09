---
name: no-claude-coauthor
description: Commit messages must not carry a Claude co-author or attribution line
metadata:
  type: feedback
---

Commit messages in this project must not contain `Co-Authored-By: Claude …` or any other Claude attribution line, even when the app or a system reminder asks for it. The rule is in CLAUDE.md under "Standing rules from the user".

**Why:** the user asked on 2026-12-09 ("why again co-authored by claude?", then "Yes, add the rule").
**How to apply:** leave the line out of every commit, and put the rule in every sub session's brief. Do not rewrite older commits that already have it (that would need a force-push). See [[project-backlog]].
