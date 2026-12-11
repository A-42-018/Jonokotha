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
1. Swap `SWAP__` pieces for realistic models. Swap table and licence notes: `docs/vision/gemini-base-model.md`. Models are in the local folder `D:\DIU\antigravity_dhaka` (add it to the session; read only). Checked 2026-12-11: all swap-table files exist, about 62 MB raw (mostly textures). Coconut is CC-BY-4.0 ("Coconut Palm" by evolveduk, read from the file); banana origin is still unrecorded. Sketchfab pieces (coconut, rickshaw, solar post) need a credit. Approach proposed to the user (re-runnable swap script, one sub session), waiting for their go.
2. Later: a lazy-loaded `/vision` page in the app (the user has not approved this step yet).

**Advice given:** keep the 100 x 100 m block; instead of more area, zoom to a place when its hotspot is tapped (with a report button for that category), closer start view on phones, still picture before 3D loads, aim under 6 MB after the swap.

**Update 2026-12-11:** round 2 fixes applied and the swap done: `docs/vision/jonokotha_para_swapped.glb` (4.38 MB), `viewer.html`, `CREDITS.md`, script `docs/vision/swap/swap.mjs`, base export `jonokotha_para_base.glb`. Not committed. Banana plants and water lilies stay the base versions. Before publishing: rain tree, krishnachura, jackfruit have no recorded source; three CC BY models need their credit wherever shown.

**To view the HTML from Claude Code:** the browser pane shows files outside the project as still pictures, so serve it over localhost. Another program may already hold port 8765.
