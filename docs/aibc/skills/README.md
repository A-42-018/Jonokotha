# Claude Skills for this project

Three skills that write down how we already work:

| Skill | When |
|---|---|
| [finish-a-change](finish-a-change/SKILL.md) | A change is ready to be called done: which checks, what to report, how to commit |
| [add-a-database-change](add-a-database-change/SKILL.md) | A feature needs a table, view, function or policy |
| [check-a-page](check-a-page/SKILL.md) | A page was built or changed and has to be looked at |

**Installed** in `.claude/skills/` on 11 December 2026, where Claude Code loads project skills from. A session started before that does not see them. After changing a file here, copy it over again from the project folder:

```powershell
robocopy docs\aibc\skills .claude\skills /E /XF README.md
```

Claim "Claude Skills" only after a session has really used one.
