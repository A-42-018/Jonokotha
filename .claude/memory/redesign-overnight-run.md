---
name: redesign-overnight-run
description: Unattended run from 2026-12-11 7 AM: finish UI redesign batch 3, then give batches 4 to 7 one by one to the ui-redesign session and check each; user is away
metadata:
  type: project
---

User, 2026-12-11 (night): "in the morning 7am you auto start the work and after finishing batch 3, then give the pdf's one by one and you analyze the work, dont wait for me or any permission, the floor is yours!! I will message you again after you finish all the redesign works". Keep the computer awake (lock screen).

**Session:** ui-redesign = local_525ff419-37ea-4498-9b32-b577b3ffb696 (shared checkout, branch final-round).

**PDFs, in this order:** C:\Users\USER\Downloads\Jonokotha-Redesign-Batch-4.pdf, then -5.pdf, -6.pdf, -7.pdf.

**State at hand-over:** batch 3 running: Projects list and project page done (reported, not checked by PM); commitments and budget page still to build.

**Loop per batch:**
1. SendMessage the session: finish batch 3 (later: do batch N from the PDF path). The user approved in advance: no proposals to wait on; make sensible choices and list them. Never invent data or features; keep the checks (typecheck, lint, test, build, check:bundle).
2. When it reports, PM checks: typecheck, lint, test; look at the changed pages in the browser (demo mode, desktop and phone). Send faults back before moving on.
3. After the check passes, have the changes committed on final-round (one commit per batch, no push, no Claude co-author line; standing rule from 2026-12-07 of a commit per finished package).
4. Update backlog item 22 and this file; start the next batch.

Do not push, deploy, delete, or touch notices-track. Leave open questions in the final report.

**Progress 2026-12-11 morning:** batch 3 checked and committed (d9cd7fb). Batch 4 checked (typecheck, lint, 1287 tests, screenshots) and sent for commit; batch 5 sent. The session saves headless screenshots in `.claude/research-local/redesign-shots/batch-N/` (the PM's hidden browser pane cannot render the pages).

**Finished 2026-12-11:** batches 3 to 7 built, checked and committed on final-round (d9cd7fb, 51c74c0, 58326d0, 9aae519, e781eb2), not pushed. Final build and check:bundle pass. Leftovers and owner questions: `.claude/redesign-leftovers.md`. Not run: Playwright e2e, database/RLS/API suites, real staff sign-in, real phone.
