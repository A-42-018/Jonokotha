---
name: research-and-plans
description: Where the local-only research, master roadmap and UI/UX plan are, what state they are in, and the rules that protect them
metadata:
  type: project
---

State on 2026-12-06 (updated by the project manager; see [[project-backlog]] and [[project-manager-role]]):

- **Local-only folder** `.claude/research-local/` (in `.gitignore`; never commit, push or copy into tracked files; competitor names live only there). Contains: `README.md` (rules), `inbox/` (the user's three research sheets), `analysis/` (template, reports 1 to 3, review log, harvested data), `master-roadmap.md` (version 1.2: clusters, work packages, quality bar, order of work, no calendar of my own), `wp-briefs.md` (briefs for implementer accounts), `ui-ux-plan-draft.md` (ideas U1-U11), `ui-reference.md` (the user's own reference project for UI/UX, ideas only).
- **Dates:** only the team's own (masterplan: Congress Day 26 Dec 2026, sprint windows) and the user's rule of no commits or pushes before 7 Dec 2026. The PM must not invent deadlines or time estimates (the user objected on 2026-12-06).
- **Rules:** no competitor or team name in anything tracked; the sheet's row for our own project is false and was excluded; take ideas, never code; the local project is the only truth about Jonokotha.
- **Research sessions** could not write into `.claude/research-local/analysis/` (a hook blocked them); the project manager does not copy for them. Final copies of reports 1 and 2 are in the side-notes folder named in the backlog.
- **Who builds:** the user will implement the whole plan with several Claude accounts. Briefs: `.claude/research-local/wp-briefs.md`. `CLAUDE.md` tells implementer accounts they are not the PM. This PM account's weekly usage is nearly spent (10% left on 6 Dec). Recommended before parallel work: `git init` (WP 0.2) so accounts use separate branches or worktrees.
- **UI/UX reference study delivered and folded into work package 7** (see `master-roadmap.md`, Wave 2). Report: `ux-reference-report.md` in the side-notes folder named in the backlog.
