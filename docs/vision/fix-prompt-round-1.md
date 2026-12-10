# Fix prompt, round 1: `jonokotha_para.html`

Checked on 2026-12-10 by running the page. Paste the box below into the same tool that made the file, with the file attached or open.

````text
Fix the existing file jonokotha_para.html. Do NOT rewrite it from scratch. Keep it one self-contained file, keep the layout and all existing SWAP__ names, keep Download GLB working, GLB under 5 MB (it is 1.37 MB now). I ran it: there are no console errors, but these faults are real.

## A. Broken (fix all)
1. THE POND IS INVISIBLE. The ground base box has its top at y = 0 and the water's top is at y = -0.15, so grass covers the water, lilies and most of the boat. Make the water clearly visible (surface about y = 0.06 inside the brick edge, or cut a real hole in the ground). Put the boat and lilies on the surface, update their keyframes, and make the ghat steps go visibly into the water.
2. FOOTPATHS RUN ACROSS THE ROADS. GROUND__footpath_x and GROUND__footpath_z are 100 m boxes, 0.24 m high, so vehicles drive through them. Split them into pieces that stop at both carriageways, joining at the four corners. The drains at z = ±6.8 must also stop at the lane.
3. HOTSPOTS ARE MISSING FROM THE GLB. addHotspot() adds them to scene. Add them to the jonokotha_para group instead (the clickable pins stay page-only).
4. WARD OFFICE FACES AWAY FROM THE ROAD, showing a blank wall. Rotate it to face -Z.
5. GATE SIGN IS INVISIBLE. addSign() always puts the text face at +Z of the board, even when rotY = PI. Offset the face along the rotation, and show "যেমন পাড়া আমরা চাই" on BOTH sides of the gate.
6. WASTE SIGNS পচনশীল and অপচনশীল sit on top of each other, hidden under the roof. Put them side by side, each above its own bin, visible from the road.
7. SCHOOL FLAG POLE IS INSIDE THE BUILDING. Move it to world position (7.5, -29) in the school yard. The red disc must stay visible while the flag waves (attach it to a strip or use a canvas texture across the strips).
8. PLAYGROUND: one crossbar runs across the whole field. Make two proper goals (about 3 m wide, 2 m high) at the two ends. Make the slide a real slide with a ladder. The swing must swing forwards and back (rotate about X, about ±20 degrees), not tilt sideways.
9. COCONUT AND BANANA TREES look like crossed sticks in a star. Rebuild the leaves: tapered, drooping fronds that start at the top of the trunk and fan outward; broad leaves for banana. Keep their sizes.
10. WASTE VAN drives on the grass at x = 6. Put it in the lane, keeping left (going +Z use x = 1.5, going -Z use x = -1.5), between z = 8 and z = 42.
11. WALKERS PASS THROUGH benches, bins and the wheelchair user. Walkers use z = ±4.6; move benches and bins to z = ±5.9; move the wheelchair user clear of the walking line.
12. BIRDS fly at 8 m through the apartment blocks. Move them to y = 22 to 28, turn each to face its direction of travel, use more keyframes for the circle, and at least 8 keyframes per wing flap.
13. "রাস্তার দৃশ্য" BUTTON puts the camera against a shop wall. Use camera (-48, 5, 0), target (0, 2, 0).
14. WHEELCHAIR: wheels are turned 90 degrees and the person stands through the seat. Wheels must roll forward, person must sit.
15. MOSQUE gets duplicate windows because cols: 0 is read as 3 (options.cols || 3). Use ??.

## B. Movement must survive swapping
Later each SWAP__ object is deleted and replaced, so animation on nodes inside it is lost.
- Water lilies animate the SWAP__ node itself: wrap each in a MOVE__ parent and animate that.
- Trees sway a child node inside SWAP__: wrap each tree in a MOVE__ parent and sway the whole tree very slightly (under 1 degree).
- Wheels, arms, legs and bird wings may stay as they are.

## C. Make it look better
- Windows on all four sides of every building; no blank walls when the camera turns.
- More Bangladeshi colour: different wall colours for the three apartment blocks and the shops, painted shop signboards in Bangla, rickshaws with painted backs.
- Bigger notice board so "জনকথা: আপনার কথা, আপনার এলাকা" can be read from the footpath.
- The water point sign floats in front of its roof: fix it to the roof edge.

## Before you answer
Run it and check from the top view, the street view and a close view of the pond, ward office, school, gate and waste point. Export the GLB and confirm it contains 11 HOTSPOT_ nodes and the scene_loop animation. Report what you changed and what you could not test.
````
