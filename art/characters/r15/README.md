# R15 body (lane body-r15; ledger rows 336 to 338)

Roblox's R15 joint system (Advanced R15: with the optional collarbones and toes), smooth Rthro-proportioned bodies at 1.5 m, and Roblox Studio animations into the game.

## Licence (hard rule, 2026-11-14)

`github.com/Roblox/avatar`'s LICENSE limits its files to building for the Roblox platform and reserves derivatives to Roblox. Nothing in the game's skeleton or body is derived from those files:

- **Proportions** are our own anatomy at the classic 5-stud R15 heights (head 1.2, torso 2.0 of which the lower torso 0.4, legs 2.0, arms 2.0 studs). Each segment is scaled by Roblox's published Rthro multipliers (DevForum, "Rthro Scaling Specification", devforum.roblox.com/t/rthro-scaling-specification/199611).
- **Joints:** where each joint sits inside its segment (knee, elbow, the clavicle's sternal end, the ball of the foot) is ours.
- **Widths** are our own body's, times the same Rthro X and Z multipliers.
- **Names, tree and attachments** come from Roblox's public character specification (create.roblox.com/docs/avatar/character-bodies/specifications): bone names, the Advanced R15 tree and the attachment names.
- `check_studio.py` may compare our Studio FBX with Roblox's `R15_Block.fbx` as a local dev check, because making a file Studio imports is a Roblox-platform use.
  - The FBX lives only in the untracked `ref/` folder (`curl -sL -o art/characters/r15/ref/R15_Block.fbx https://raw.githubusercontent.com/Roblox/avatar/main/Legacy/rigs/R15_Block.fbx`).
  - It is never committed, never read by the build, and its mesh never ships.
  - Round 1's `measure_ref.py` and `r15_reference.json` are retired.

## Rebuild

```
B="LANE=game/body-r15 /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh blender /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P"
$B art/characters/r15/build_body.py -- all                        # out/r15_<build>{.glb,_hd.glb,_preview.glb,_dressed.glb,.fbx,.json}
$B art/characters/r15/build_body.py -- snatched lift=0.4 tag=neck40   # a neck-length still: out/r15_snatched_neck40_preview.glb
$B art/characters/r15/check_studio.py -- art/characters/r15/out/r15_snatched.fbx
cd web && for b in normal slender snatched; do
  node scripts/retarget-r15.mjs --rig ../art/characters/r15/out/r15_${b}_preview.glb --out ../art/characters/r15/out/r15_${b}_clips.glb
  node scripts/retarget-r15.mjs --rig ../art/characters/r15/out/r15_${b}_preview.glb --out ../art/characters/r15/out/r15_${b}_walk.glb --only Idle,Walk
done
cd web && node scripts/roblox-anim.mjs                            # studio/*.rbxmx -> out/studio_clips.glb (on the snatched body)
$B art/characters/r15/render_r15.py -- <dir> lineup | bend | clips <glb> <yaw> <actions> [<label>] | compare <name> <cz> <width> <glb>:<label>...
python3 art/characters/r15/skeleton_chart.py <out.png>
python3 art/characters/r15/convert_overlay.py <rbxmx> <dir>/measured.json <action> <out.png>
LANE=game/body-r15 .../withlock.sh devserver specs/evidence/body-r15/run.sh <abs-out-dir> name=x,z[,idle|walk][,zoom][,side]...
```

The untracked outputs (`*_preview`, `*_dressed`, `*_walk`, `*_clips`, `studio_clips`) regenerate in seconds.

## The in-world harness (dev only)

- `/student/dashboard?r15=idle|walk[&r15side=-1][&r15gap=0.9]` stands the three bodies in the real world, in a row beside you (today's 1.0 m character), facing the camera.
- It is `web/components/lab/R15Preview.tsx`, mounted from `IslandScene` only when `DEV` and `?r15` are set. It loads `out/r15_<build>_walk.glb` through the dev-only `/api/lab/r15/[file]` route.
- It is not the game's character runtime (step 6). The follow camera's default view looks toward +z, so "right" on screen is -x.

## The rig

- **Bones (23):** `Root > HumanoidRootNode > LowerTorso > UpperTorso > Spine > Chest > Head`.
  - `Chest > Left/RightClavicle > UpperArm > LowerArm > Hand`.
  - `LowerTorso > Left/RightUpperLeg > LowerLeg > Foot > ToeBase`.
  - These are Roblox's 15 parts plus the specification's optional Spine, Chest, clavicles and toes (Advanced R15). HeadBase and the fingers are left out.
- **Size:** the whole character is 1.5 m.
  - Each build has its own metres a stud (`stud_m` in its JSON), and its head is the Rthro head (classic x 0.942) at that scale.
  - Normal 0.264 m (5.7 heads), Slender 0.290 m (5.2), snatched 0.271 m (5.5).
  - The hairs move and scale with the head (`head_matrix`).
- **Rest pose:** arms down. Every bone points up with roll 0, so every joint's glTF rest rotation is identity.
- **Attachments** use Roblox's names (the specification's list, including the foot attachments), as empties on their bones.

## The bodies

- **Rthro Normal and Rthro Slender:** Roblox's published multipliers.
- **Shape on top of the Rthro numbers** (`SHAPE`):
  - Normal: broad-shouldered.
  - Slender: narrow all over.
  - Snatched: halfway between the two in Rthro numbers, with Normal's leg length, a waist ×0.78, hips ×1.08, seat ×1.1, chest ×1.08 and shaped calves.
- **Shape:** a ring cage, subdivided twice into the close-up body (12,384 tris), decimated symmetrically to the world body (778 tris or fewer: today's body 520 + tee 144 + shorts 114).
- **Skinning:** at most 4 influences a vertex.
- **Details (round 2b):**
  - hands: Roblox's modern mitten, the fingers together and a separate thumb;
  - feet: heel, instep, arch, toes rounded together, bent by ToeBase;
  - shoulders: a deltoid cap wider than the arm;
  - neck: a ring that flares the neck into the trapezius.
  - Round 2's fin on the right upper arm came from a mirrored shoulder ring (`u` in `build_mesh`).
- **Base layer** (`_dressed`): a tee and shorts cut from the cage subdivided once, the skin under them cut away. The turntable and the world shots wear it.
  - It is a look, not the world copies: the tee is about 800 tris and the shorts about 370.
  - Budget copies (144 and 114 tris) come with the wardrobe refit, because decimating thin shells sinks them into the body.
- **Studio:** `out/r15_<build>.fbx` is the world body split into Roblox's 15 `<Part>_Geo` pieces (still skinned across the joints), in studs, with the origin at the hips, the Advanced R15 bones and `_Att` attachments.
