# Lane: body-r15 (a new body on Roblox's joint system, and animations from Roblox Studio)

Worktree `.claude/worktrees/body-r15`, branch `game/body-r15`, cut from `feat/game-default-island` at the commit that adds this file. Agent type `uwotsi-lane`. Dev port 3484. Blender headless only, under the blender lock.

## David's asks (2026-11-14, verbatim; ledger rows 336 to 338)

- "i need you to redesign the character body, Redo body rigging system, proper joints match Roblox joint system, and from that i then wanna know if its possible to use roblox editor for animation movements and animations to then transfer over to my game sinnce roblox studio already have all the systems done so tis easier for you to develop ebtter animations and cutscenes and you can jsut copy it over"
- On the body's look: "move towards roblox like but i dont want rectangles i want smoothed out body parts and make them snatched like the modern roblox body"

## What we know (coordinator's research)

- **Roblox's joint system (R15):**
  - 15 joints: Root, Waist, Neck, and on each side Shoulder, Elbow, Wrist, Hip, Knee, Ankle. They are Motor6Ds between 15 parts:
    - the trunk and head: HumanoidRootPart, LowerTorso, UpperTorso, Head;
    - each arm: Left/Right UpperArm, LowerArm, Hand;
    - each leg: Left/Right UpperLeg, LowerLeg, Foot.
  - Roblox's newer 22-joint standard (`HumanoidRigDescription`) adds Spine, Chest, HeadBase, clavicles and toe bases. R15 is its subset.
  - David asked for "the Roblox joint system": build R15. Mention the 22 only if you find it buys something concrete, as a question.
- **Roblox's official reference rigs:**
  - `github.com/Roblox/avatar` (e.g. `Legacy/rigs/R15_Block.fbx`) is an official technical template, already OK'd and used for the head fit (`art/characters/skull/skull.json`, `art/characters/base/head_shape.py`).
  - Use it for joint names, the parent tree, the pivot positions as proportions, the rest pose and the attachment names (`RightGripAttachment`, `LeftGripAttachment`, `BodyBackAttachment`, `HairAttachment`, `HatAttachment`, `FaceFrontAttachment`, `NeckAttachment`, and so on).
  - It is a measuring template only. Never ship its meshes.
- **Studio has no animation export:**
  - Its Animation Editor saves a `KeyframeSequence` (Keyframes by time; under each, nested `Pose`s named by part, each a `CFrame` with easing style and direction).
  - Right-click it, then "Save to File", gives `.rbxmx` (XML) or `.rbxm` (binary).
  - Newer animations may be curve animations (`CurveAnimation` with float curves per channel).
  - A `Pose.CFrame` is the joint's Motor6D `Transform`: the part's offset from its rest, in the joint's frame (C0 and C1).
  - Roblox is Y-up and characters face -Z. Units are studs.
- **Today's rig:**
  - 22 `mixamorig:` bones, built in `art/characters/base/build_v6.py` (`BONES` about line 1044, weights after it; README section "Bones").
  - Clips: `web/public/assets/characters/v6/base/{v7_clips,v7_verbs,v8_clips,v8_staff,vb_clips}.glb`.
  - Runtime: `web/components/game/character/Character.tsx` (`Puppet` class, lines 235 to 631; see `CODEMAP.md`), `web/lib/game/character/{clips,rig}.ts` and their tests.
  - The head: v9/v10 (`specs/characters/head-roblox.md`, `head-v10.md`). David's 21 hairs attach the Roblox way (row 309). The faces are rows 302 and 306.
  - Outfits, hair and accessories: `art/characters/{outfits,hair,accessories}`. LODs: `art/characters/{lod1,lod2}`.

## Build, in order

1. **The skeleton.**
   - R15 exactly: Roblox's 15 joints and part names, its parent tree, pivots placed as on the reference rig (scaled to our body) and its rest pose.
   - Sockets become Roblox attachments, with Roblox's names (the hand grips replace `Socket_R_Hand` and `Socket_L_Hand`, `BodyBackAttachment` replaces `Socket_Back`, hair and hat at Roblox's points as today).
   - Built by script in Blender (a new `art/characters/r15/` beside `base/`) so a new body reruns it.
2. **The body.** One smooth, continuous skinned body: no blocks, no seams at the joints.
   - Roblox-like proportions: longer arms and legs than today's 3 heads tall.
   - "Snatched": a defined waist and clean shoulders and hips, like the modern Roblox bodies.
   - Our head, faces and David's hairs stay as they are.
   - Matte, our palette, the poly budget of today's body or less.
   - Weights so every R15 joint bends cleanly: elbows and knees keep their volume, and the waist twists without collapsing.
   - **References:** David is asked to send the modern Roblox bodies he means (catalog pages or screenshots, as with row 301). Until they arrive, model two or three variants from his words alone, so he can point at one: say slim, athletic, and between. Note on the evidence that they're from his words only. When his references arrive (the coordinator relays them), they win.
3. **The converter: Roblox animation to our clip.**
   - A script (Node, in `web/scripts/`, or Python in `art/characters/r15/`) reads a `KeyframeSequence` from `.rbxmx`. Add `.rbxm` binary if a maintained parser is cheap to use; otherwise say so. It also reads curve animations if you can, or reports that it can't.
   - It writes a glTF animation clip on our rig: each pose's rotation to the bone of the same joint, the Root's translation scaled by our height against the R15 template's, and easing sampled to keyframes.
   - Unit tests on hand-written `KeyframeSequence` files: a single elbow bend, a nested pose tree, an easing curve and a root move.
4. **A Studio-ready rig.**
   - Export our character (rig and skinned body) in the form Studio's 3D Importer takes (FBX or glTF), so David can animate our actual body in Studio, not only the stock R15 dummy.
   - Write the exact steps for David in `specs/characters/roblox-animation.md`:
     - import;
     - animate in the Animation Editor;
     - Save to File as `.rbxmx`;
     - drop the file in the folder the converter reads (`art/characters/r15/studio/`).
   - Keep the steps short, with no Studio jargon he doesn't need.
5. **Port today's clips.**
   - Retarget the existing clips (idle, walk, run, the verbs, the emotes, volleyball, the staff) from the Mixamo rig to R15, so the game keeps moving on the new body.
   - Same timing; fix by hand where retargeting breaks (the shoulder shrugs that lived on the clavicles have nowhere to go: say where that shows).
6. **The game on the new rig.**
   - `Character.tsx`, `clips.ts`, `rig.ts`, the held items, the weapon sockets, the hair and accessory attach, the LODs and the creator's portrait all run on R15. Tests updated.
   - **Outfits, hair and accessories:** refit what has to move with the new body.
     - If refitting the whole wardrobe is big, refit a representative set first (two tops, two bottoms, a one-piece, three hairs, a hat, glasses, the backpack) and list the rest with an estimate.
     - Stop there and report rather than refitting everything before David has picked a body.

Stop after steps 1 to 4 plus a first pass of 5. Report so David can pick a body before steps 5 and 6 are finished.

## Evidence

All of it is headless. Use the blender lock for renders.

- `br-skeleton`: the R15 skeleton beside the reference rig's joints (front and side), labelled.
- `br-body`: each body variant as a turntable mp4 plus stills (front, side, three quarter), beside today's body, with the head and a hair on.
- `br-bend`: each variant's joints bending (elbow, knee, waist twist, shoulder raise, hip lift), as one clip.
- `br-clips`: idle, walk and run on the new body in game (the new world, desktop).
- `br-convert`:
  - a hand-written `KeyframeSequence` converted and playing on our character;
  - the converter's test output;
  - a frame-by-frame overlay of a converted pose against the expected joint angles.
- `br-studio`: the exported Studio rig file, and the steps page.
- `br-questions`: the 22-joint question if it applies, the clavicle loss, the wardrobe refit size, anything else.

Gates:
- tsc clean;
- vitest (new world, once);
- lint on touched files;
- `perf:check` once at the end on the new world scene (characters changed);
- pack every GLB written into `web/public` (`cd web && node scripts/pack-glbs.mjs <files>`).

## Rules for this lane

- Never fetch art references. Roblox's official reference rig is the one OK'd technical template.
- Never ship a Roblox mesh, texture or animation.
- Never open Roblox Studio, or any window, app or audio on David's screen. Studio is David's to run.
- UI you touch (the creator) is the flat kit only (rows 334 and 335).
- Blender only as `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P <script>`, under `LANE=game/body-r15 /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh blender ...`.

## Status

- **Head:** see the last `[build]` commit on `game/body-r15` (the coordinator's report has the SHA). Round 2 is done; David picks a body next.
- **Licence (round 2):** nothing is derived from `R15_Block.fbx` any more.
  - `measure_ref.py` and `r15_reference.json` are deleted.
  - Joints come from our anatomy at classic proportions times the published Rthro multipliers.
  - Names, the tree and attachment names come from Roblox's public specification.
  - `check_studio.py` still compares against the FBX locally (untracked `ref/`).
  - The round 1 commit `4b8354def` still has `r15_reference.json` in its history; the coordinator may want to squash it before merging.
- **Bodies:** `build_body.py` builds three:
  - Rthro Normal (head 0.264 m, 5.7 heads);
  - Rthro Slender (head 0.290 m, 5.2 heads);
  - snatched (between the two, Normal's legs, waist ×0.84, hips ×1.04; head 0.271 m, 5.5 heads).
  - All are 1.50 m. Each is 776 to 778 tris in the world and 12,384 in close-up, with at most 4 influences a vertex.
  - The head (faces and hair with it) is the Rthro head at each build's scale.
- **Rig:** Advanced R15, 23 bones: R15, plus `Spine` and `Chest`, plus `Left/RightClavicle` (under Chest, parenting the upper arms, as Roblox's specification has it), plus `Left/RightToeBase`.
  - The coordinator asked for the clavicles under UpperTorso. The spec requires the Spine > Chest chain for them, so it is included.
  - Attachments: the spec's 19, including the foot ones.
- **Studio:** `check_studio.py` passes all three FBXs:
  - the Advanced R15 tree;
  - Root and LowerTorso at 0, 0, 0;
  - 15 skinned parts, at most 4 influences, none on Root;
  - all 17 of Roblox's own attachments on the same bones.
  - The steps page says to import with Rig Type Rthro (Rthro Narrow for slender) and to add a HumanoidRigDescription.
- **Retarget:** all clips moved onto Advanced R15. The collarbones now carry Shrug (17.6 degrees), the volleyball reaches and dives (up to 63) and Ult_Necromancer and Ult_Transmuter. `ToeBase` carries the walk and run toe roll (21 and 30).
  - `FIX.Run` keeps 72% of the knee bend, 88% of the thigh swing and 45% of the hips' rise and fall.
- **Converter:** the root move now scales by the body's own metres a stud (its JSON), or by `--hip` for Studio's dummy. The overlay check passes on the snatched rig (0.0001 degrees, 0.0000 mm).
- **In-world harness (dev only):** `/student/dashboard?r15=idle|walk` (`components/lab/R15Preview.tsx`, `/api/lab/r15/[file]`). Shots under the devserver lock with `specs/evidence/body-r15/run.sh`.
- **Gates (round 2):**
  - tsc clean;
  - eslint clean on the touched files;
  - vitest: 415 files, 3,863 tests passed, 4 skipped;
  - `perf:check` and pack not run: production renders nothing new (the harness is dev-gated) and no GLB went into `web/public`.
- **Evidence** (`specs/evidence/body-r15/`):
  - in the world: `br-world-{door,bench,dock,resident}-{play,close}.webp`, `br-world-wide.webp`, `br-world-walk-{plaza,dock}.mp4`;
  - bodies: `br-body-turntable.mp4`, `br-body-{front,side,three-quarter,back,hd-vs-world}.webp`;
  - joints: `br-bend.mp4` (with the collarbones and toes), `br-skeleton.png` (no Roblox rig in it);
  - clips: `br-clips-retargeted.mp4` and `-sheet.webp`, `br-clips-collarbones-volleyball.mp4`;
  - converter: `br-convert-wave.mp4`, `br-convert-overlay.png`, `br-convert-tests.txt`;
  - Studio: `br-studio-check.txt`;
  - open questions: `br-question-neck-{front,three-quarter}.webp`, `br-question-baselayer-{front,three-quarter}.webp`.
- **Round 2b** (the coordinator's review of round 2):
  - **Fin:** the fin on the right upper arm came from a mirrored shoulder ring; it is fixed.
  - **Hands:** Roblox-style mittens with a separate thumb.
  - **Feet:** heel, instep, arch, toes rounded together, bent by ToeBase.
  - **Shoulders and neck:** a deltoid cap, and the neck flares into the trapezius.
  - **Shape:** Normal broad-shouldered, Slender narrow, snatched an hourglass (waist ×0.78, hips ×1.08, seat ×1.1, chest ×1.08, calves).
  - **Decimation:** the hands and feet are weighted out of it, so they keep their shape at 778 tris.
  - **Idle:** the arms hang relaxed. `HANG` in `retarget-r15.mjs` turns arms near today's 23° hang in to 6°, fading out by 90°.
  - **Base layer:** the world shots and the turntable wear it (`_dressed`: shells from the once-subdivided cage, the skin under them cut away). One skin-only still remains for the question.
  - **Evidence:** `br-fixes-before-after.webp` is the arm, hands and feet before and after.
  - **Gates (2b):** tsc clean; eslint clean on the touched files; vitest 415 files, 3,863 tests passed; Studio check OK on all three FBXs; overlay 0.0001 degrees. `perf:check` not run (the harness is dev-only).
- **Round 3:** two bodies replace the three builds.
  - **Girl:** 1.5 m and 5.6 heads tall, the reference's ratios. She measures:
    - shoulders 1.02, chest 0.70, waist 0.56 at 0.62 of her height, hips 0.72, upper arm 0.20, thigh 0.38 (head heights);
    - knees close together and feet a little in;
    - neck lift 0.18 stud.
  - **Boy:** 1.55 m with the same 0.270 m head. He measures shoulders 1.27, chest 0.87, waist 0.73, hips 0.79, upper arm 0.25.
  - **Ratios:** the README's "Round 3 ratios" table sets the reference against both.
  - **Where the numbers live:** `BODIES` and `SHRINK` in `build_body.py`; `measure` writes each body's ratios into its JSON.
  - **Reference comparison:** `br-body-front-with-ref.webp` stays local (`specs/evidence/body-r15/.gitignore`).
  - **Gates (round 3):** tsc clean; eslint clean on the touched files; vitest 415 files, 3,863 tests passed; Studio check OK on both FBXs; overlay 0.0001 degrees.
- **Round 4:** the bodies are designed on David's mannequin (`refs/david-2026-11-14-mannequin.png`), box-modelled in Blender. Round 3's ellipse-ring builder is gone.
  - **The cage:** `build_body.py` places every vertex by hand (`TORSO`, `ARM`, `HAND`, `THUMB`, `LEG`, `FOOT`, metres at the boy's size), edge loops on the anatomy (the pelvis loop drops to the front, the clavicle loop rises to the neck, the arm grows from a hole in the chest's side), subdivided twice for the close-up body.
  - **The forms:** chest plate and lower pec edge, deltoid caps, clavicles and a visible neck, ribcage into a defined waist, the pelvis "V", full thighs to the knee, a calf with a curve, a slim ankle, upper arm, elbow, tapering forearm, palm with a thumb and a finger block, shaped feet with a squared sole.
  - **Form lines:** the pec edge, the "V", the arm holes and the soles are creased and shaded hard (`sharp_edge`) on both bodies, like the mannequin's seams. The girl's pec edge is soft.
  - **World body:** the cage itself on the smooth surface, reduced to the budget with the form lines, neck, hands and feet held (decimating the close-up body scattered the lines). Girl 778 tris, boy 776; close-up 21,856.
  - **Head:** 0.333 m on both: the girl is 4.5 heads tall, the boy 4.65. `heads=` builds the strip.
  - **Neck:** +3.5 cm inside the height, picked on `br-neck.webp` (at +0 the hair hides it in three-quarter; at +6 cm it reads long). Chin to sternal notch 0.12 m.
  - **Legs:** thigh 0.145 m (boy) and 0.151 m (girl): 0.28 and 0.33 of the shoulders, against the mannequin's 0.25.
  - **Measured** (head heights of 0.333 m), girl / boy: shoulders 1.36 / 1.55 (0.45 / 0.52 m), chest 0.73 / 0.86, waist 0.64 / 0.75, hips 0.93 / 0.90, upper arm 0.22 / 0.26, thigh 0.45 / 0.43, neck 0.26 / 0.30, crotch height 0.32 of the height. Table in the README, "The bodies (round 4)".
  - **Girl:** the same design scaled by region (`BODIES`): shoulders x0.84, chest x0.85, waist x0.83, hips x1.05, thighs x1.07, arms x0.84, knees a little in.
  - **Base layer:** cut by owning bone with straight hems (`bisect_plane`); the tee 1,200 tris, the shorts 920 (a look; budget copies come with the wardrobe).
  - **Renders:** `look_r15.py` (new) renders the bodies under a key light from the front left, front, three-quarter at the mannequin's angle (yaw -35), side and back, optional `world`, `flat`, tagged builds and labels. `render_r15.py` uses the same key light and the mannequin's three-quarter angle.
  - **Rig, weights, Studio FBX, converter:** unchanged in kind. Joints are now placed on the modelled body in metres; `stud_m` is our hip height over Rthro Normal's (2.96 studs). Clips retargeted onto both; `roblox-anim.mjs` rerun.
  - **Gates (round 4):** tsc clean; vitest 415 files, 3,863 tests passed (4 skipped); eslint: no TS or JS touched; Studio check OK on both FBXs (`br-studio-check.txt`); converter overlay 0.0001 degrees, 0.0000 mm. `perf:check` and pack not run: no GLB went into `web/public` and production renders nothing new (the harness is dev-only).
  - **Evidence** (`specs/evidence/body-r15/`): `br-body-design.webp` (new: skin, four views), `br-body-front-with-ref.webp` (local only), `br-body-{front,three-quarter,side,back}.webp`, `br-body-turntable.mp4`, `br-body-hd-vs-world.webp`, `br-body-flat.webp` (new), `br-head-strip.webp` (new), `br-neck.webp` (new), `br-bend.mp4`, `br-clips-retargeted.mp4` and `-sheet.webp`, `br-convert-wave.mp4`, `br-convert-overlay.png`, `br-skeleton.png`, `br-studio-check.txt`, the world shots `br-world-{plaza,bench,dock}-{play,close}.webp`, `br-world-wide.webp`, `br-world-walk-{plaza,dock}.mp4`. Deleted as stale: `br-world-{door,resident}-*` (the door spot put the camera in a house), `br-question-neck-*`, `br-question-baselayer-*`, `br-fixes-before-after.webp`, `br-clips-collarbones-volleyball.mp4`.
- **Round 4b** (the coordinator's review of round 4):
  - **Shoulder patch:** the arm hole was a hard ring, which boxed the shoulder into a dark square on the world body. Now only its front edge (armpit to shoulder, where the deltoid meets the chest plate) is a hard line; the rest is creased soft. On the world body an edge is hard only where its middle lies on a creased cage edge (the reduction made edges across faces between line vertices).
  - **Feet:** box-modelled (`FOOT_UV`, `FOOT`): a flat sole with a hard edge, a heel, an instep plane rising to the ankle, a squared toe, the top edge of the block a line.
  - **Lower legs:** no pinch at the knee; the calf widest just under it (z 0.21 to 0.25 m), tapering to a slim ankle at 0.09 m, clear of the foot. Thighs unchanged.
  - **Hands:** broader and longer (palm 0.10 m front to back, 0.152 m wrist to tip on the boy, the fingertips near mid-thigh); the finger block steps down from the palm; the thumb is bigger and set apart, forward and out.
  - **Boy's shoulders:** wider and squarer (0.54 m deltoid to deltoid, was 0.52), the deltoid ring bigger and set further out. The girl's top is held by her profile (0.46 m, was 0.45).
  - **Counts:** world 776 (girl) and 778 (boy) tris, close-up 22,496.
  - **Evidence rerun:** `br-body-design.webp`, `br-body-front-with-ref.webp` (local), `br-body-{front,three-quarter,side,back}.webp`, `br-body-flat.webp`, `br-body-hd-vs-world.webp`, `br-body-turntable.mp4`, `br-bend.mp4`, `br-world-plaza-close.webp`; also `br-head-strip.webp`, `br-neck.webp`, `br-clips-retargeted.mp4` and `-sheet.webp`, `br-convert-wave.mp4`, `br-convert-overlay.png`, `br-skeleton.png`, `br-studio-check.txt`. The other world shots (`br-world-{plaza-play,bench-*,dock-*,wide}`, the walks) still show round 4's bodies.
  - **Gates (4b):** tsc clean; vitest 415 files, 3,863 tests passed (4 skipped); no TS or JS touched; Studio check OK on both FBXs; overlay 0.0001 degrees, 0.0000 mm.
- **Approved:** nothing yet.

## David's decisions

Round 4 (2026-11-14, verbatim, on Body R15 2, with his second reference `art/characters/r15/refs/david-2026-11-14-mannequin.png`: a grey mannequin body, three-quarter view; untracked, third-party, never committed; vault copy `References/Character references/2026-11-14 body design (mannequin).png`):
- "the r15 body is horrible, use this as reference and use blender and properly fucking design it, the head needs to still be big, make neck visible and make legs thicker, make head bigger"

Round 3 (2026-11-14, verbatim, on Body R15 1 and his reference `art/characters/r15/refs/david-2026-11-14-girl.png`: untracked, third-party, never committed):
- "look at the body proportions and redo the game character avatar. top body should be smaller slender for girls, and look at the waist and the legs, male will be slightly more built"

Round 2 (2026-11-14, verbatim, relayed by the coordinator):
- On the body: "look into the rthro character body shape"
- On height: "shrink head and make the character 1.5 m tall and let me see what they look like against the world"
- On joints: add Roblox's optional collarbone and toe joints (he picked "Add them").
- Coordinator's licence rule (hard, from now on): github.com/Roblox/avatar's LICENSE limits its files to building for the Roblox platform and reserves derivatives. The game's skeleton and body are not derived from `R15_Block.fbx`: joints come from our own body's anatomy plus Roblox's public docs (names, hierarchy, attachment names, the Rthro scaling numbers). `check_studio.py` may compare our Studio FBX to it locally; the FBX stays untracked under `ref/`.

## Next

1. **Round 4: design the body properly.** Done (Status, Round 4); waiting on David: the head size from the strip, smooth or flat, the form lines. Round 3 is rejected. What was wrong, seen side by side with the reference: the round 3 bodies are tubes of ellipse rings with no forms; the neck hides under the hair; the legs are pencils; the head is too small.
   - **Model it as an artist would, in Blender (headless, scripted).** Not rings of ellipses. Box-model a low-poly cage whose vertices sit on the forms in the mannequin, vertex by vertex, with edge loops that follow the anatomy, then subdivide. Look at the reference image for each step. The forms to get:
     - a chest plate with the lower pec edge;
     - shoulder caps (deltoids) that read as their own shape;
     - the clavicle line, and a neck that clearly shows between the head and the shoulders;
     - the ribcage tapering into a defined waist;
     - the pelvis line (the reference's "V" at the hips);
     - full thighs that taper to the knee, a calf with a curve, a slim ankle;
     - an upper arm, an elbow and a tapering forearm;
     - hands with a thumb and a finger block (the reference's hands, not mittens);
     - shaped feet.
   - **Shading:** smooth, the way David asked in row 337 ("smoothed out body parts"). The reference is faceted. Add one card showing the same body flat-shaded, and ask him which.
   - **Head:** bigger than round 3's 0.27 m. Build at 4.5 heads tall (about 0.33 m head at 1.5 m). Add one strip card at 4.0, 4.5 and 5.0 heads, same body, and ask which.
   - **Neck:** visible from the front and the three-quarter view under the default hair. Longer than round 3's 0.18 stud. Pick the length from the stills, not from a number.
   - **Legs:** thicker. Match the reference's thigh and calf widths against its own shoulders, measured off the image.
   - **Two bodies stay** (round 3's decision). The boy is the mannequin's build. The girl uses the same design language: a smaller, slender top, a defined waist and fuller hips and thighs. Keep 1.5 m for her and 1.55 m for him.
   - **Keep everything else:** the Advanced R15 rig and names, the weights rules (elbows and knees keep their volume), the poly budget, the Studio FBX, our head, faces and hairs, the licence rule. Model by eye from David's image only. Never download or open a Roblox body mesh.
   - **Evidence:** the same set as round 3 (front, three-quarter, side, back, with the reference beside the boy, a turntable, the joints bending, the world shots, a walk), plus the head-size strip and the flat-shaded card. The reference comparison stays local (gitignored), as before.
2. When David approves a body: the rest below.
2. **Step 5, finish:** look at every retargeted clip on the picked body and hand-fix what reads wrong (add entries to `FIX` in `web/scripts/retarget-r15.mjs`).
3. **Step 6:**
   - `Character.tsx`, `clips.ts`, `rig.ts` and `heldMesh.ts` move to the Advanced R15 names, with `Socket_*` becoming the Roblox attachments.
   - Then the LODs, the creator portrait and the tests.
   - The 1.5 m height: the camera, seats (`seatHeight`), doors and the collision capsule.
   - Delete the harness (`R15Preview.tsx`, `/api/lab/r15`, the mount in `DefaultIslandWorld.tsx`) once the real runtime shows the bodies.
4. **Wardrobe:** a representative set first, then the rest (sizes under Tools and gotchas). The head pieces now scale as well as move (`head_matrix` in the body's JSON).
5. Gates, `perf:check` once on the new world, pack the GLBs into `web/public`, evidence in the game.

## Tools and gotchas

- **Look renders while designing:** `look_r15.py -- <dir> build` rebuilds both bodies and renders them under the key light; set them beside the mannequin to judge. The key light stays with the camera: never rotate it with the bodies (the side and back go dark).
- **Blender 5 glTF import** adds an `Icosphere` mesh (a bone shape) to imported rigs: `import_hair` skips it.
- **zsh:** `rm -rf dir/x_*` with no match fails and stops a `&&` chain.
- **Blender:** `LANE=game/body-r15 /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh blender /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art/characters/r15/<script>.py -- ...`
  - It runs fast: the build is about 20 s for all three, the lineup render about 30 s.
- **Swap** was 36 GB during this round, so hold only one lock at a time.
- **The reference FBX** lives in the untracked `art/characters/r15/ref/`, for `check_studio.py` only; the curl command is in the README.
- **Untracked outputs:** `out/*_{preview,dressed,walk,clips}.glb` and `studio_clips.glb`. Regenerate them with the README's commands before running the harness.
- **World shots:** `run.sh` changes into `web/`, so pass it an absolute output directory. The default follow camera looks toward +z, so the harness row's "right" is -x; pass `side=-1` to put the row on +x.
- **Shell loops:** zsh doesn't word-split `$var`, so loop over explicit commands.
- **Blender reading packed GLBs:** Blender can't import meshopt-packed GLBs. The unpacked sources are `art/characters/base/v8_clips.glb` (body, head and clips) and `art/characters/hair/full/*.glb`. The Node scripts read packed GLBs too.
- **Render JSON:** `render_r15.py clips` finds the body's JSON beside the GLB, or falls back to `out/r15_between.json` for the head offset.
- **Wardrobe refit size** (catalogue): 25 outfits, 12 accessories, 34 hairs and 24 Roblox accessories, plus 91 LOD1 GLBs and LOD2.
  - **Head pieces** (32 hairs, 2 hair accessories, about 9 accessories, about 20 Roblox accessories): 100% on the head, so they are a rigid transform by the body's `head_matrix` (a move and a scale) plus a rename of `mixamorig:Head` to `Head`. One script, about half a day with the hidden cuts and `fit_check.py`.
  - **Body pieces:**
    - 19 garment models in `outfits/build_outfits.py` (shells on `base/body_shape.py` with weights from the v6 skin), about 1.5 days: port `body_shape` and the weight source to the R15 body, then rerun.
    - 4 shoe models.
    - The backpack, shoulder bag and necklace, plus 3 Roblox neck items (tie, scarf, bowtie).
  - **LODs:** rerun `build_lod.py`.
  - **Total:** about 3 lane-days, about 1 day of it for the representative set.
