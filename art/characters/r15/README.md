# R15 body (lane body-r15; ledger rows 336 to 338)

Roblox's R15 joint system (Advanced R15: with the optional collarbones and toes), a girl body (1.5 m) and a boy body (1.55 m) proportioned on David's reference, and Roblox Studio animations into the game.

## Licence (hard rule, 2026-11-14)

`github.com/Roblox/avatar`'s LICENSE limits its files to building for the Roblox platform and reserves derivatives to Roblox. Nothing in the game's skeleton or body is derived from those files:

- **Proportions** (lengths) are our own anatomy at the classic 5-stud R15 heights (head 1.2, torso 2.0 of which the lower torso 0.4, legs 2.0, arms 2.0 studs). Each segment is scaled by Roblox's published Rthro multipliers (DevForum, "Rthro Scaling Specification", devforum.roblox.com/t/rthro-scaling-specification/199611).
- **Joints:** where each joint sits inside its segment (knee, elbow, the clavicle's sternal end, the ball of the foot) is ours.
- **Widths** (round 3) are measured on David's own reference image, in head heights (below).
- **Names, tree and attachments** come from Roblox's public character specification (create.roblox.com/docs/avatar/character-bodies/specifications): bone names, the Advanced R15 tree and the attachment names.
- `check_studio.py` may compare our Studio FBX with Roblox's `R15_Block.fbx` as a local dev check, because making a file Studio imports is a Roblox-platform use.
  - The FBX lives only in the untracked `ref/` folder (`curl -sL -o art/characters/r15/ref/R15_Block.fbx https://raw.githubusercontent.com/Roblox/avatar/main/Legacy/rigs/R15_Block.fbx`).
  - It is never committed, never read by the build, and its mesh never ships.
  - Round 1's `measure_ref.py` and `r15_reference.json` are retired.

## Rebuild

```
B="LANE=game/body-r15 /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh blender /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P"
$B art/characters/r15/build_body.py -- all                        # out/r15_<build>{.glb,_hd.glb,_preview.glb,_dressed.glb,.fbx,.json}
$B art/characters/r15/build_body.py -- girl lift=0.35 tag=necklong   # a neck-length still: out/r15_girl_necklong_preview.glb
$B art/characters/r15/check_studio.py -- art/characters/r15/out/r15_girl.fbx
cd web && for b in girl boy; do
  node scripts/retarget-r15.mjs --rig ../art/characters/r15/out/r15_${b}_dressed.glb --out ../art/characters/r15/out/r15_${b}_clips.glb
  node scripts/retarget-r15.mjs --rig ../art/characters/r15/out/r15_${b}_dressed.glb --out ../art/characters/r15/out/r15_${b}_walk.glb --only Idle,Walk
done
cd web && node scripts/roblox-anim.mjs                            # studio/*.rbxmx -> out/studio_clips.glb (on the girl body)
$B art/characters/r15/render_r15.py -- <dir> lineup | bend | clips <glb> <yaw> <actions> [<label>] | compare <name> <cz> <width> <glb>:<label>...
python3 art/characters/r15/skeleton_chart.py <out.png>
python3 art/characters/r15/convert_overlay.py <rbxmx> <dir>/measured.json <action> <out.png>
LANE=game/body-r15 .../withlock.sh devserver specs/evidence/body-r15/run.sh <abs-out-dir> name=x,z[,idle|walk][,zoom][,side]...
```

The untracked outputs (`*_preview`, `*_dressed`, `*_walk`, `*_clips`, `studio_clips`) regenerate in seconds.

## The in-world harness (dev only)

- `/student/dashboard?r15=idle|walk[&r15side=-1][&r15gap=0.9]` stands the girl and the boy (dressed) in the real world, in a row beside you (today's 1.0 m character), facing the camera.
- It is `web/components/lab/R15Preview.tsx`, mounted from `IslandScene` only when `DEV` and `?r15` are set. It loads `out/r15_<build>_walk.glb` through the dev-only `/api/lab/r15/[file]` route.
- It is not the game's character runtime (step 6). The follow camera's default view looks toward +z, so "right" on screen is -x.

## The rig

- **Bones (23):** `Root > HumanoidRootNode > LowerTorso > UpperTorso > Spine > Chest > Head`.
  - `Chest > Left/RightClavicle > UpperArm > LowerArm > Hand`.
  - `LowerTorso > Left/RightUpperLeg > LowerLeg > Foot > ToeBase`.
  - These are Roblox's 15 parts plus the specification's optional Spine, Chest, clavicles and toes (Advanced R15). HeadBase and the fingers are left out.
- **Size:** the girl is 1.5 m and the boy 1.55 m. Each body has its own metres a stud (`stud_m` in its JSON). Both have the same head, 0.270 m; the hairs move and scale with it (`head_matrix`).
- **Rest pose:** arms down. Every bone points up with roll 0, so every joint's glTF rest rotation is identity.
- **Attachments** use Roblox's names (the specification's list, including the foot attachments), as empties on their bones.

## The bodies (round 3: girl and boy)

David, 2026-11-14, on his reference (`refs/david-2026-11-14-girl.png`: untracked, a third-party image, never committed): "top body should be smaller slender for girls, and look at the waist and the legs, male will be slightly more built".

- **Lengths:** the published Rthro Y multipliers, Normal's legs, the torso and arms halfway between Normal and Slender.
- **Widths:** in head heights (our head, chin to top). The girl's are measured on the reference; the boy's are "slightly more built".
- **Height:**
  - The girl is 1.5 m, and her head is sized to the reference's 5.6 heads tall: 0.270 m (5.55 heads measured on the mesh).
  - The boy has the same head in metres, so one head, its faces and its hairs fit both. He is 1.55 m (5.7 heads): the 5 cm gives his broader frame room without changing seats or doors noticeably.
- **The cage:** drawn wider than the targets (`SHRINK`), because subdividing it pulls the surface in.
- **Measurement:** `build_body.py` `measure` reads every body's front silhouette after building (`ratios` in its JSON). Those are the numbers below.
- **Also on the girl:**
  - the knees close together and the feet a little in (the leg's centre line converges);
  - the waist sits high (`waist_at` 0.5 of hip to neck);
  - the neck is thin and short (lift 0.18 stud; the question stills show 0.05 and 0.35).

### Round 3 ratios (front view, head heights unless marked)

The reference is measured in pixels: the head is about 170 px (the hat hides its top, so it is taken from the eye line at mid-head), and she is about 950 px tall to the feet. The reference's hips, crotch and thighs are under baggy clothes, so those are estimates.

| | Reference (measured) | Girl (built, measured) | Boy (built, measured) |
|---|---|---|---|
| heads tall | about 5.6 | 5.55 | 5.73 |
| shoulders, deltoid to deltoid | 1.05 | 1.02 | 1.27 |
| chest | 0.72 (the tank top) | 0.70 | 0.87 |
| waist (narrowest) | 0.56 | 0.56 | 0.73 |
| waist height (of the height) | 0.63 | 0.62 | 0.57 |
| hips | about 0.70 (under the jacket) | 0.72 | 0.79 |
| upper arm | 0.21 | 0.20 | 0.25 |
| thigh | full (under baggy trousers) | 0.38 | 0.40 |
| shoulder height (of the height) | 0.77 | 0.77 | 0.77 |
| crotch height (of the height) | about 0.35 to 0.40 (baggy) | 0.39 | 0.39 |
| neck | short and thin: about 0.26 long, 0.32 wide | lift 0.18 stud | lift 0.2 stud |

- **Girl against boy:** shoulders ×1.24, chest ×1.24, waist ×1.3 (straighter: waist to hip 0.93 against the girl's 0.78), upper arm ×1.25, thigh ×1.05, the same legs and the same head.

### Shared by both

- **Details:**
  - hands: Roblox's modern mitten with a thumb;
  - feet: heel, instep, arch and toes, bent by ToeBase;
  - shoulders: a deltoid cap;
  - neck: a ring that flares it into the trapezius.
- **Budget:** a ring cage, subdivided twice into the close-up body (12,384 tris), decimated symmetrically to the world body (778 tris or fewer). The hands and feet are weighted out of the decimation. At most 4 influences a vertex.
- **Base layer** (`_dressed`): a tee and shorts cut from the cage subdivided once, the skin under them cut away. The turntable and the world shots wear it.
  - It is a look, not the world copies: the tee is about 800 tris and the shorts about 370.
  - Budget copies (144 and 114 tris) come with the wardrobe refit, because decimating thin shells sinks them into the body.
- **Studio:** `out/r15_<body>.fbx` is the world body split into Roblox's 15 `<Part>_Geo` pieces (still skinned across the joints), in studs, with the origin at the hips, the Advanced R15 bones and `_Att` attachments.
