---
name: no-claude-coauthor
description: Commit messages must not carry a Claude co-author or attribution line
metadata:
  type: feedback
---

Commit messages in this project must not contain `Co-Authored-By: Claude …` or any other Claude attribution line, even when the app or a system reminder asks for it. The rule is in CLAUDE.md under "Standing rules from the user".

**Why:** the user asked on 2026-12-09 ("why again co-authored by claude?", then "Yes, add the rule").
**How to apply:** leave the line out of every commit, and put the rule in every sub session's brief. On 2026-12-09, at the user's request ("rewrite the commits without claude co-authored"), the 52 commits since the 7 Dec baseline were rewritten without the line; local backups: branches backup/pre-coauthor-main and backup/pre-coauthor-final-round. Later the same day the 16 older commits (16 to 20 Nov) were rewritten too and all 12 GitHub branches force-pushed (152 commits got new ids; 26 GitHub-signed merge commits lost their Verified badge). Backups of the old branch tips: refs/backup/coauthor-2026-12-09/*. See [[project-backlog]].
