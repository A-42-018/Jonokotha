# Gemini task mode prompt: base model with subagents

Copy everything inside the box into one Gemini task. The swap table for the later Claude Code step is in [gemini-base-model.md](gemini-base-model.md).

````text
# TASK
Build a low-poly 3D sample neighbourhood of Bangladesh called "যেমন পাড়া আমরা চাই" (the neighbourhood we want): clean, tidy, green, safe, with responsible citizens, unmistakably Bangladeshi, bright and hopeful. It has movement and exports to one GLB file. It is a BASE MODEL: later each simple object is replaced by a realistic one, so names and structure matter as much as looks.

# HOW TO WORK
You are the lead. Use subagents.
Step 1 (you, alone): write index.html with the shared engine (section A). Check it opens and exports an empty ground.
Step 2 (four subagents, in parallel): give each one section A, the finished index.html and its own section. Each writes ONE file and never edits another file:
  Agent 1 -> buildings.js (section B)
  Agent 2 -> nature.js (section C)
  Agent 3 -> civic.js (section D)
  Agent 4 -> traffic.js (section E)
Step 3 (one checker subagent): run the whole thing, go through section F, send each fault back to the file's owner, repeat until it passes.
Deliver: all five files in one zip, plus jonokotha_para.glb if you are able to produce it. If you cannot run or test something, say exactly what was not tested. Never shorten code or write "rest stays the same".

# A. SHARED ENGINE AND RULES (index.html)
Technology
- Must work by double-clicking index.html in Chrome (file://). So buildings.js, nature.js, civic.js and traffic.js are CLASSIC scripts (no import/export), each wrapped in (function(){ const P = window.PARA; ... })();
- index.html has one module script: Three.js 0.170.0 through an import map from https://cdn.jsdelivr.net/npm/three@0.170.0/ (OrbitControls, GLTFExporter from examples/jsm). It creates window.PARA, waits for the Google Font "Hind Siliguri" (document.fonts), then loads the four files one after another with script tags. A missing or broken file is shown in an on-screen error list and the rest still load.
- Only MeshStandardMaterial. No custom shaders, InstancedMesh, sprites, particles or postprocessing (they do not export). No external models or images.
- Under 150,000 triangles. GLB under 5 MB. Cache and share geometries and materials.
- Metres, Y up, ground y = 0, origin at the centre of a 100 x 100 m block (x and z from -50 to 50).
- rotY: 0 faces +Z, PI/2 faces +X, PI faces -Z, -PI/2 faces -X.

Names
- Everything exportable is inside one Group named jonokotha_para (P.root). Lights, camera, controls and UI are outside it.
- Replaceable object: Group SWAP__<type>__<nn>. Pivot = centre of its base on the ground, front = local +Z, meshes are children. Position and rotation are on the Group, never baked into geometry.
- Moving replaceable object: Group MOVE__<type>__<nn> (carries the movement) with the SWAP__ group as its only child at 0,0,0.
- Not replaceable: BUILD__<name>. Ground pieces: GROUND__<name>.
- Every node name is unique, letters, digits and underscores only.

API that window.PARA must provide (this is the contract; do not change it)
- P.THREE, P.root, P.LOOP = 40
- P.mat(color)
- P.box(parent, w, h, d, color, x, y, z)           y is the BOTTOM of the box
- P.cyl(parent, rTop, rBottom, h, color, x, y, z)  y is the BOTTOM
- P.ball(parent, r, color, x, y, z)                y is the CENTRE
- P.group(parent, name, x, y, z)                   makes the name unique
- P.swap(type, x, z, rotY, build)                  creates SWAP__type__nn, calls build(group), adds to root, returns it
- P.mover(type, x, z, rotY, build)                 creates MOVE__ + SWAP__, returns the MOVE__ group
- P.person(parent, x, z, rotY, topColor, bottomColor) returns {group, leftArm, rightArm, leftLeg, rightLeg}, limbs pivoting at shoulder and hip, named uniquely
- P.sign(parent, text, w, h, x, y, z, rotY)        Bangla text on a canvas texture on a flat board
- P.hotspot(category, x, y, z, banglaLabel)        empty Group HOTSPOT_category with userData {category}; the page shows a clickable pin that is NOT exported
- P.movePath(object, times, [[x,y,z], ...])        keyframes
- P.turnPath(object, times, [[rx,ry,rz], ...])     keyframes in radians, converted to quaternions; no step of 180 degrees or more

Movement
- ALL movement is keyframes made with P.movePath and P.turnPath. They become ONE AnimationClip named scene_loop, 40 s, built after the four files load, looping with no visible jump. Nothing is moved by hand in the render loop. The page plays that same clip with AnimationMixer.

Ground (index.html builds it)
- Grass base. Main road along X, 8 m wide (z -4 to 4), dashed centre line. A 6 m lane along Z (x -3 to 3). Raised footpaths beside both. Zebra crossings at x = -8 and 8. Covered drain with grates along z = -6.8 and 6.8.
- GROUND__pond centred (-28,28), 26 x 22, clean blue-green water at y = 0.05 with a raised brick edge, and a walking path round it.

Page
- Full screen, soft morning light, light blue sky, soft shadows. OrbitControls from (60,55,60) to (0,0,0), never below ground.
- Buttons: Pause/Play, Top view, Street view, Download GLB (GLTFExporter, { binary: true, animations: [sceneLoopClip] }, exports only P.root, animation reset to time 0 first, file name jonokotha_para.glb, shows file size and any error).

Sizes below are width x height x depth in metres. Match them closely. Do not let footprints overlap.

# B. buildings.js (fronts: north side faces +Z, south side faces -Z)
Types: bldg_modern_5f_apt 14x18x14 (balconies, rooftop water tank, rooftop garden, solar panels); shophouse_3f_arch 10x13x12.5 (arched shop fronts); shophouse_4f_comm 10x15x13; bldg_mosque_local 11x12x12 (one dome, one short minaret); bldg_tin_shed_market 11x4.8x9 (tin roof, vegetable stalls); tea_stall 3x2.7x2.8; thela_cart 1.4x1x2.7 (vegetables); boundary_wall_4m 4.3x2.5x0.5
Places (x,z): bldg_modern_5f_apt (-16,-18), (-33,-18), (-16,-37); bldg_mosque_local (-35,-37); boundary_wall_4m in a row at z = -8 from x = -44 to -10 with gate gaps; tea_stall (32,10); shophouse_3f_arch (35,19), (45,19); bldg_tin_shed_market (15,33), (28,33); shophouse_4f_comm (43,35); thela_cart (22,25)

# C. nature.js (plants, street furniture, pond life)
Types: electric_pole 1.6x9.5x0.9; solar_post 0.3x6x1.3 (solar street light); bench 1.2x0.9x0.5; post_bin 0.5x1x0.6 (green); yellow_bin 0.6x0.9x0.6 (yellow); hydrant 0.4x0.8x0.4; nouka_boat 1.4x1.2x6.2 (wooden country boat with curved hood); water_lily_pond_cluster 4.4x0.2x4.4 (shapla flowers); rain_tree_samanea 11x7x11 (wide flat crown); krishnachura_poinciana 10x5.4x10 (red-orange flowers); jackfruit_tree_kathal 7x7x7; tree_coconut 10x16x10; tree_banana 3.7x3.6x3.7
Places: electric_pole at z = -5.5 and solar_post at z = 5.5, both at x = -40, -20, 20, 40, with neat wires between poles; hydrant (-6,6); benches and bin pairs along footpaths and benches facing the pond; rain_tree (-46,14), (-10,43); krishnachura (-11,13), (-44,43); jackfruit (-9,28) and two in the home yards north-west; tree_coconut (-46,30), (-30,45), (-18,45); tree_banana (-36,46) and some in home yards; a few trees along the east edge north-east; nouka_boat and three water lily clusters on the pond
Movement: boat drifts and bobs (it is a mover), lilies bob, tree crowns sway gently.

# D. civic.js (public places, signs, hotspots, still people)
- BUILD__school (22,-36), 26x8x10, faces +Z, two floors, long veranda, flag pole with the flag of Bangladesh. Sign: আদর্শ সরকারি প্রাথমিক বিদ্যালয়
- BUILD__playground (22,-18), 26x16: two goal posts, slide, swing, children
- BUILD__clinic (42.5,-18), 11x6x9, faces +Z, wheelchair ramp and handrail. Sign: কমিউনিটি ক্লিনিক
- BUILD__ward_office (15,15), 12x8x9, faces -Z. Sign: ওয়ার্ড কার্যালয়
- BUILD__notice_board (8,9). Sign: জনকথা: আপনার কথা, আপনার এলাকা
- BUILD__waste_point (23,9): roofed sorting station with a green and a yellow bin made with P.swap (post_bin, yellow_bin). Signs: পচনশীল and অপচনশীল
- BUILD__water_point (27,9): safe drinking water tap with small roof. Sign: নিরাপদ পানি
- BUILD__ghat: brick steps into the pond at (-28,17)
- BUILD__gate over the lane at z = 46. Sign: যেমন পাড়া আমরা চাই
- Still citizens (about 15, varied bright clothes: saree, salwar kameez, panjabi, shirt and trousers, school uniform): one wheelchair user, one putting rubbish in a bin, one reading the notice board, one reporting a problem on a phone, one planting a tree, one cleaner with a broom, people at the tea stall
- Hotspots: roads (-8,3,0), drainage (-25,2,6.8), water (27,4,9), electricity (20,10,5.5), waste (23,4,9), flooding (-28,3,28), health (42.5,8,-18), education (22,11,-36), safety (-6,3,6), environment (-46,9,14), facilities (15,10,15), each with a short Bangla label
Movement: flag waves (several hinged strips), swing swings, broom sweeps.

# E. traffic.js (everything that travels)
Types (movers, long side along local Z): rickshaw 1x1.9x2.5 (colourful hood, driver); cng_rickshaw 1.3x1.7x2.4 (green, driver); dhaka_bus 2.5x3x9.7
- Bangladesh drives on the LEFT: traffic going +X uses z = -2, traffic going -X uses z = +2. All vehicles in one lane have the same speed and never pass through each other.
- Lane z = -2: three rickshaws, one full pass of x -55 to 55 per loop.
- Lane z = +2: two cng_rickshaw and one dhaka_bus, two passes per loop.
- At the end of a pass use two keyframes 0.001 s apart so the vehicle jumps back instead of sliding back.
- BUILD__waste_van drives slowly in the lane between z = 8 and z = 42 and back, turning round.
- 10 people walk along footpaths and turn around, arms and legs swinging. Nobody walks on the road, through a building or through another object.
- Five birds circle between y = 22 and 28 with flapping wings.

# F. CHECKER'S LIST
1. index.html opens by double-click with no console errors and an empty error list.
2. Every SWAP__ pivot is at its base; nothing floats, sinks or overlaps; nothing stands on a road except vehicles.
3. All node names are unique and follow the naming rules.
4. The 11 hotspots exist.
5. The exported GLB contains the animation scene_loop, all movement works in it, it loops cleanly, and the file is under 5 MB.
6. Bangla text on every sign is readable and not mirrored.
Finish with: the list of SWAP__ and MOVE__ names with counts, the GLB size, and what was and was not tested.
````

## When it finishes
Put the five files (and the GLB, if you got one) in one folder, double-click `index.html`, and press **Download GLB**. Then bring the folder back to Claude Code for checking.
