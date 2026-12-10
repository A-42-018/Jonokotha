---
name: vision-3d-model
description: Handover for the 3D "neighbourhood we want" model (backlog 21): where the files are, what was checked, what comes next
metadata:
  type: project
---

The user wants a 3D sample of a clean Bangladeshi neighbourhood shown in Jonokotha (asked 2026-12-10). Plan the user approved: a basic moving GLB first, then swap in realistic models with Claude Code.

**State on 2026-12-11**
- Base model: `docs/vision/jonokotha_para.html` (copy of the file the user generated with an outside AI tool; the user's working copy is in their Documents folder under Codex, 2026-12-10). It runs in a browser and has a Download GLB button. No `.glb` file is saved in the project.
- Round 1 fixes checked: no console errors; export 1.92 MB, 68k triangles, 11 `HOTSPOT_` nodes, one `scene_loop` clip, 102 `SWAP__` and 42 `MOVE__` nodes, no animation on a `SWAP__` node.
- Not checked: reopening the GLB in a separate viewer, the whole 40 s loop for collisions, a phone.
- Round 2 (five small faults) is written in `docs/vision/fix-prompt-round-2.md`, not applied yet.

**Next**
1. Swap `SWAP__` pieces for realistic models. Swap table and licence notes: `docs/vision/gemini-base-model.md`. Models are in the local folder `D:\DIU\antigravity_dhaka` (add it to the session; read only). Coconut and banana model licences are unconfirmed; Sketchfab pieces need a credit.
2. Later: a lazy-loaded `/vision` page in the app (the user has not approved this step yet).

**Advice given:** keep the 100 x 100 m block; instead of more area, zoom to a place when its hotspot is tapped (with a report button for that category), closer start view on phones, still picture before 3D loads, aim under 6 MB after the swap.

**To view the HTML from Claude Code:** the browser pane shows files outside the project as still pictures, so serve it over localhost. Another program may already hold port 8765.
