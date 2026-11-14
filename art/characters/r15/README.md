# R15 body (lane body-r15; ledger rows 336 to 338)

Roblox's R15 joint system, a smooth "snatched" body, and Roblox Studio animations into the game.

## Rebuild

```
B="/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P"
$B art/characters/r15/measure_ref.py                 # ref/R15_Block.fbx -> r15_reference.json (fetch the FBX first, below)
$B art/characters/r15/build_body.py -- all           # -> out/r15_<variant>{.glb,_hd.glb,.fbx,.json}
$B art/characters/r15/check_studio.py -- art/characters/r15/out/r15_between.fbx
cd web && node scripts/retarget-r15.mjs              # today's 73 clips -> out/r15_clips.glb (untracked)
cd web && node scripts/roblox-anim.mjs               # studio/*.rbxmx -> out/studio_clips.glb (untracked)
$B art/characters/r15/render_r15.py -- <dir> lineup | bend | clips <glb> <yaw> <actions> [<label>]
python3 art/characters/r15/skeleton_chart.py <out.png>
python3 art/characters/r15/convert_overlay.py <rbxmx> <dir>/measured.json <action> <out.png>
```

The reference rig is Roblox's official technical template. Fetch it into the untracked `ref/` folder and never commit it or ship its mesh: `curl -sL -o art/characters/r15/ref/R15_Block.fbx https://raw.githubusercontent.com/Roblox/avatar/main/Legacy/rigs/R15_Block.fbx`.

## The rig

- **Bones (17):** `Root > HumanoidRootNode > LowerTorso > UpperTorso > Head`. The arms (`UpperArm > LowerArm > Hand`) hang off `UpperTorso`, and the legs (`UpperLeg > LowerLeg > Foot`) off `LowerTorso`.
  - These are Roblox's 15 parts, plus the root and its `HumanoidRootNode` (`HumanoidRootPart` in Studio), exactly as in Roblox's FBX.
- **Joint heights** are R15's at `STUD` = 0.35833 m a stud (skull.json: our head is Roblox's classic head at this size).
  - The floor is at 0, the hips at 2 studs (0.717 m), the neck at 4 studs (1.433 m).
  - The arms' x moves in with each body's narrower torso. The shoulder sits over the arm's inner side, at the torso's edge, as on Roblox's rig.
- **Rest pose:** arms down (Roblox's). Every bone points up with roll 0, so every joint's glTF rest rotation is identity and a Roblox `Pose.CFrame` is the bone's local rotation.
- **Attachments** use Roblox's names, as empties on Roblox's bones:
  - `RightGripAttachment` and `LeftGripAttachment` replace `Socket_R_Hand` and `Socket_L_Hand`;
  - `BodyBackAttachment` replaces `Socket_Back`;
  - the hair and hat attachments are at the skull's hair point;
  - the face, neck, collar, shoulder, waist and root attachments are as Roblox has them.
- **The head** is today's v8 head with its face, moved up onto the R15 neck: `head_dy_studs` in each `out/r15_<variant>.json`, plus a 0.2-stud neck lift. Head pieces (hairs, hats) move by the same amount.

## The body

- **Built by script:** a quad cage of rings (torso, legs through a crotch split, arms through shoulder holes, mitten hands, simple feet), weighted per joint with long blends.
- **Close-up:** the high-def body is the cage subdivided twice (12,384 tris).
- **World:** the world body is the high-def decimated symmetrically to today's budget (778 tris: today's body 520 + tee 144 + shorts 114).
- **Variants:** `slim`, `between` and `athletic`, from David's words only. His references, when they come, win.
- **Studio:** `out/r15_<variant>.fbx` is the world body split into Roblox's 15 `<Part>_Geo` pieces (still skinned across the joints), with the head as `Head_Geo`, in studs, the origin at the hips and `_Att` attachments, laid out as Roblox's own R15 FBX.
