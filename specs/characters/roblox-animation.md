# Animating in Roblox Studio for our game

Ledger row 338. David, 2026-11-14: "use roblox editor for animation movements and animations to then transfer over to my game".

Our character runs on Roblox's R15 joints (row 336), with Roblox's optional collarbones and toes (Advanced R15, David's round-2 choice), so an animation made in Studio's Animation Editor plays on it as made. Studio can't export animations, so the converter reads the file Studio saves.

## Steps for David

1. **Bring our character into Studio (once per body).**
   - Open a place.
   - Avatar tab, then **Import 3D**. Pick `art/characters/r15/out/r15_<body>.fbx` (`normal`, `slender` or `snatched`; `snatched` until you pick).
   - In the importer, set **Rig Type** to **Rthro** (for `slender`, **Rthro Narrow**) and leave the rest as it is. It should arrive about 6.5 studs tall, like an Rthro avatar.
   - Because it has the collarbones and toes, insert a **HumanoidRigDescription** into the character after the import. Roblox's docs say Advanced R15 animations need it to work properly ("Character body specifications", "Advanced R15 rigs").
2. **Animate it.**
   - Avatar tab, then **Animation Editor**. Click the character and give the animation a name.
   - Pose it and add keyframes, as on any R15 rig. Any easing is fine.
   - Keep it in keyframes. If the editor has switched to curves, use the editor's `...` menu to convert back to keyframes.
   - Save it from the editor's `...` menu.
3. **Save it to a file.**
   - In the Explorer: **ServerStorage**, then **RBX_ANIMSAVES**, then the character. Your animations are in there.
   - Right-click the animation, then **Save to File**. Pick the type **.rbxmx** (not .rbxm).
   - Once, also save the character itself: right-click it in the Workspace, then **Save to File**, as `.rbxmx`. The converter reads its joints from that file.
4. **Put the files in `art/characters/r15/studio/`.** Tell the coordinator, who runs the converter and puts the clips in the game.

You can also animate Studio's stock R15 dummy. Our rig is the same joint system, so those animations convert too.

## What the converter does (`web/scripts/roblox-anim.mjs`)

`cd web && node scripts/roblox-anim.mjs [file or folder] [--rig <body.glb>] [--out <clips.glb>] [--fps 30] [--hip <studs>]`

The defaults are `art/characters/r15/studio/`, `art/characters/r15/out/r15_snatched_preview.glb` and `art/characters/r15/out/studio_clips.glb`.

- **Reads** every `KeyframeSequence` in an `.rbxmx`: each `Keyframe`'s time, and the nested `Pose`s under it.
  - Poses with `Weight` 0 are the editor's placeholders and are skipped.
- **Joints:** a `Pose.CFrame` is its Motor6D's `Transform` (`Part1 = Part0 * C0 * Transform * C1^-1`).
  - It goes to our bone of the same part name.
  - If a file holds the character (its Motor6Ds), their `C0` and `C1` are used. Otherwise the joints are taken unrotated, as R15's are and as our rig's are.
- **Axes:** Roblox is Y up with the character facing -Z, and glTF faces +Z, so the converter makes a half turn about Y.
- **Root move:** `LowerTorso`'s move scales by the body's metres a stud (its `.json`), so a move made on our Studio rig lands the same distance in the game. For Studio's stock R15 dummy, pass `--hip 2` (its hips are 2 studs up).
- **Advanced R15:** poses named `Spine`, `Chest`, `LeftClavicle`, `RightClavicle`, `LeftToeBase` and `RightToeBase` go to our bones of those names, as every other pose does.
- **Easing:** Linear, Constant, Cubic, CubicV2, Elastic and Bounce are sampled to keyframes at 30 fps.
  - Roblox's pose `In` and `Out` are TweenService's reversed (Roblox's `PoseEasingDirection` docs), and the converter follows that.
  - Legacy `Cubic` follows the editor's preview, the same as `CubicV2`. Roblox's engine plays legacy `Cubic` reversed at run time; that is Roblox's bug.
- **Not read:**
  - `.rbxm` (binary): it says to save as `.rbxmx`.
  - Curve animations (`CurveAnimation`): it says to convert them to keyframes.
  - Keyframe markers and events.
- **Checks:**
  - `web/scripts/roblox-anim.test.ts` uses hand-written files: an elbow bend, a nested pose tree, a rig with a rotated `C0`, easing, a root move, both refusals and the glTF output.
  - `art/characters/r15/convert_overlay.py` checks a converted clip, as Blender plays it from the GLB, against the angles the file asks for, frame by frame.

## Not verified

No one has opened Studio for this lane. Studio is David's to run. `art/characters/r15/check_studio.py` checks the FBX as Blender reads it:

- Roblox's specification: the Advanced R15 tree, Root and LowerTorso at 0, 0, 0, studs, the 15 skinned `<Part>_Geo` parts, at most 4 influences and none on Root.
- Roblox's own R15 FBX, locally only: every attachment on the same bone.

Not known until David's first import: how Studio names the optional bones in a saved animation (the converter assumes the bone names), and whether Studio adds the HumanoidRigDescription itself.
