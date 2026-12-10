# Base model of the neighbourhood we want (Gemini Pro, then Claude Code)

Gemini Pro builds a basic, moving GLB of a clean Bangladeshi neighbourhood. Simple pieces are swapped for realistic ones afterwards in Claude Code.

**How to use it**
1. Open Gemini Pro, turn on **Canvas**, paste the whole prompt.
2. Press **Download GLB** in the preview. If nothing downloads, save the code as `para.html`, open it in Chrome and press the button there.
3. To change something, send Gemini a screenshot and say what is wrong. Add: "keep all node names and the layout unchanged".
4. Bring `jonokotha_para.glb` back here. I check its names, movement and size before any swapping.

## The prompt

````text
You are a senior Three.js developer and low-poly environment artist. Build ONE self-contained HTML file that creates a 3D sample neighbourhood of Bangladesh called "যেমন পাড়া আমরা চাই" (the neighbourhood we want): clean, tidy, green, safe, with responsible citizens. It must look unmistakably Bangladeshi, bright and hopeful, in a clear low-poly style. This is a BASE MODEL: later each simple object will be replaced by a realistic one, so naming and structure matter as much as looks.

Give me the complete file. Never shorten code or write "rest stays the same".

## 1. Technology
- Three.js 0.170.0 as ES modules through an import map from https://cdn.jsdelivr.net/npm/three@0.170.0/ (OrbitControls and GLTFExporter from examples/jsm). No other libraries, no external models or images.
- Only MeshStandardMaterial. No custom shaders, no InstancedMesh, no postprocessing, no sprites or particles (they do not export to GLB).
- Share geometries and materials. Under 150,000 triangles. Exported GLB under 5 MB.
- Units are metres, Y is up, the ground is y = 0, origin at the centre of a 100 x 100 m block (x and z from -50 to 50).

## 2. Structure and names (most important)
- Everything exportable sits in one Group named jonokotha_para. Lights, camera, controls and UI stay outside it.
- A replaceable object is a Group named SWAP__<type>__<nn> (example SWAP__bldg_modern_5f_apt__01). Its pivot is the CENTRE OF ITS BASE on the ground, its front faces local +Z, and all its meshes are children. Position and rotation are set on the Group, never baked into geometry.
- A moving object is a Group named MOVE__<type>__<nn> that holds the animation, with the SWAP__ group as its only child, so swapping the child keeps the movement.
- Things with no replacement are named BUILD__<name>, ground pieces GROUND__<name>.
- Every name is unique. Use only letters, digits and underscores.
- Write one small factory function per type, so all copies are identical.

## 3. Types and sizes (width x height x depth). Match them closely.
bldg_modern_5f_apt 14x18x14 (5 floors, balconies, rooftop water tank, rooftop garden, solar panels)
shophouse_3f_arch 10x13x12.5 (arched shop fronts)
shophouse_4f_comm 10x15x13
bldg_mosque_local 11x12x12 (small neighbourhood mosque, one dome, one short minaret)
bldg_tin_shed_market 11x4.8x9 (corrugated tin roof, vegetable stalls)
tea_stall 3x2.7x2.8
thela_cart 1.4x1x2.7
rickshaw 1x1.9x2.5 (long side along Z, colourful hood, driver)
cng_rickshaw 1.3x1.7x2.4 (green auto-rickshaw, driver)
dhaka_bus 2.5x3x9.7
boundary_wall_4m 4.3x2.5x0.5
electric_pole 1.6x9.5x0.9 (neat, straight wires)
solar_post 0.3x6x1.3 (solar street light)
bench 1.2x0.9x0.5
post_bin 0.5x1x0.6 (green, biodegradable)
yellow_bin 0.6x0.9x0.6 (yellow, non-biodegradable)
hydrant 0.4x0.8x0.4
nouka_boat 1.4x1.2x6.2 (wooden country boat with a curved hood)
water_lily_pond_cluster 4.4x0.2x4.4 (with red-white shapla flowers)
rain_tree_samanea 11x7x11 (wide flat crown)
krishnachura_poinciana 10x5.4x10 (wide crown with red-orange flowers)
jackfruit_tree_kathal 7x7x7
tree_coconut 10x16x10
tree_banana 3.7x3.6x3.7

## 4. Layout (x, z). Do not let footprints overlap.
Roads: main road along the X axis, 8 m wide (z -4 to 4), with a dashed centre line. A 6 m lane along the Z axis (x -3 to 3). Raised footpaths beside both. Zebra crossings at x = -8 and x = 8. A covered drain with grates along z = -6.8 and z = 6.8. Grass elsewhere.
Street furniture: electric_pole at z = -5.5, x = -40, -20, 20, 40, with wires between. solar_post at z = 5.5 at the same x values. hydrant at (-6, 6). benches and bin pairs along the footpaths.

North-west, homes (fronts face +Z):
- bldg_modern_5f_apt at (-16,-18), (-33,-18), (-16,-37)
- bldg_mosque_local at (-35,-37)
- boundary_wall_4m in a row at z = -8 from x = -44 to -10, leaving gate gaps
- jackfruit and banana trees in the yards

North-east, school and clinic (fronts face +Z):
- BUILD__school at (22,-36), 26x8x10, two floors, long veranda, flag pole with the flag of Bangladesh
- BUILD__playground at (22,-18), 26x16, grass, two goal posts, a slide, a swing, children playing
- BUILD__clinic at (42.5,-18), 11x6x9, with a wheelchair ramp and a handrail
- trees along the east edge

South-east, services and market (fronts face -Z, towards the road):
- BUILD__ward_office at (15,15), 12x8x9
- BUILD__notice_board at (8,9)
- BUILD__waste_point at (23,9): a small roofed sorting station with a post_bin and a yellow_bin
- BUILD__water_point at (27,9): safe drinking water tap with a small roof
- tea_stall at (32,10), with people sitting
- shophouse_3f_arch at (35,19) and (45,19)
- bldg_tin_shed_market at (15,33) and (28,33)
- shophouse_4f_comm at (43,35)
- thela_cart at (22,25) loaded with vegetables

South-west, pond and park (this quarter stores rainwater):
- GROUND__pond centred (-28,28), 26x22, slightly sunk, clean blue-green water, brick edge
- BUILD__ghat: brick steps into the water at (-28,17)
- nouka_boat and three water_lily_pond_cluster on the water
- walking path around the pond, benches facing it
- rain_tree_samanea at (-46,14) and (-10,43); krishnachura_poinciana at (-11,13) and (-44,43); jackfruit at (-9,28); tree_coconut at (-46,30), (-30,45), (-18,45); tree_banana at (-36,46)

## 5. Signboards (Bangla, exactly this text)
Draw each on a canvas texture on a flat board. Load the Google Font "Hind Siliguri" and wait for document.fonts before drawing.
School: আদর্শ সরকারি প্রাথমিক বিদ্যালয়
Clinic: কমিউনিটি ক্লিনিক
Ward office: ওয়ার্ড কার্যালয়
Notice board: জনকথা: আপনার কথা, আপনার এলাকা
Water point: নিরাপদ পানি
Waste bins: পচনশীল and অপচনশীল
Entrance gate over the lane at z = 46: যেমন পাড়া আমরা চাই

## 6. Citizens
About 25 simple people with heads, bodies, arms and legs, in varied bright clothes: saree, salwar kameez, panjabi, shirt and trousers, school uniform, one wheelchair user, one person putting rubbish in a bin, one reading the notice board, one reporting a problem on a phone, one planting a tree, one cleaner with a broom.

## 7. Movement
All movement must be real THREE.AnimationClip keyframes on named Groups (position, rotation or scale only), in ONE clip named scene_loop, 40 seconds long, looping with no visible jump. Do not move anything from the render loop by hand: the page plays the same clip with AnimationMixer that goes into the GLB.
- Bangladesh drives on the LEFT: traffic going +X uses z = -2, traffic going -X uses z = +2. All vehicles in one lane have the same speed and never pass through each other.
- Lane z = -2: three rickshaws, one full pass of x -55 to 55 per loop.
- Lane z = +2: two cng_rickshaw and one dhaka_bus, two passes per loop.
- When a vehicle wraps from one end to the other, use two keyframes 0.001 s apart so it jumps instead of sliding back. Wheels turn.
- A waste collection van (BUILD__waste_van) drives slowly down the lane between z = 8 and z = 42 and back.
- 10 people walk along footpaths and turn around, with swinging arms and legs. Nobody walks on the road.
- The boat drifts and bobs, the water lilies bob, tree crowns sway gently, the flag waves (several hinged strips), the swing swings, the broom sweeps, five birds circle with flapping wings.

## 8. Hotspots
Add empty Groups, with userData {category}, at these points (x, y, z):
HOTSPOT_roads (-8,3,0), HOTSPOT_drainage (-25,2,6.8), HOTSPOT_water (27,4,9), HOTSPOT_electricity (20,10,5.5), HOTSPOT_waste (23,4,9), HOTSPOT_flooding (-28,3,28), HOTSPOT_health (42.5,8,-18), HOTSPOT_education (22,11,-36), HOTSPOT_safety (-6,3,6), HOTSPOT_environment (-46,9,14), HOTSPOT_facilities (15,10,15)
In the page only (not in the GLB), show each as a small clickable pin with a Bangla label.

## 9. The page
- Full screen, soft morning light, light blue sky, soft shadows.
- OrbitControls, starting at (60,55,60) looking at (0,0,0), with limits so the camera never goes under the ground.
- Buttons: Pause/Play movement, Top view, Street view, and Download GLB.
- Download GLB uses GLTFExporter with { binary: true, animations: [sceneLoopClip] }, exports only jonokotha_para, resets the animation to time 0 first, saves jonokotha_para.glb and shows the file size. If export fails, show the error on screen.

## 10. Check before you answer
Confirm in your head that: the file runs with no console errors; every SWAP__ pivot is at its base; nothing floats or sinks; the layout has no overlaps; the animation is inside the exported GLB; the Bangla text is readable.

After the code, list every SWAP__ and MOVE__ name you created with its count.
If the answer is too long for one reply, send it in clearly numbered parts that join into one file, never leaving anything out.
````

## Swap table (for the Claude Code step later)
Paths are inside `D:\DIU\antigravity_dhaka\`. Read only; copy what is used.

| SWAP type | Replace with | Note |
|---|---|---|
| bldg_modern_5f_apt, shophouse_3f_arch, shophouse_4f_comm, bldg_mosque_local, bldg_tin_shed_market, tea_stall, thela_cart, cng_rickshaw, dhaka_bus, boundary_wall_4m, electric_pole, nouka_boat | `reference\dhaka\assets\<name>.glb` (`_v0`…`_v3` give colour variety) | textures inside; shrink them |
| rickshaw, bench, post_bin, yellow_bin, solar_post, hydrant | `trees\park\<name>.glb` | textures are separate files named in `<name>.json`; rickshaw is long along X, so turn it |
| rain_tree_samanea, krishnachura_poinciana, jackfruit_tree_kathal, water_lily_pond_cluster | `trees\<name>.glb` | about 8 MB each for the trees; shrink |
| tree_coconut | `reference\vegetation\sketchfab\rt_coconut.glb` | confirm licence |
| tree_banana | `trees\user_native\Banana_Tree_1.glb` | origin not recorded: confirm or keep Gemini's |

Licences: Sketchfab pieces need a credit line wherever the model is shown (including the video). School, clinic, ward office and people stay Gemini's own.

## Checks when the GLB comes back
Read-only look at the file: all `SWAP__`, `MOVE__` and `HOTSPOT_` names present, one `scene_loop` clip, size under 5 MB, and a visual check in the browser. Putting it on the website (`/vision`) is a later step, after the swap.
