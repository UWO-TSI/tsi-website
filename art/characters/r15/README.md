# R15 body (lane body-r15; ledger rows 336 to 338)

Roblox's R15 joint system (Advanced R15: with the optional collarbones and toes), a girl body (1.5 m) and a boy body (1.55 m) box-modelled on David's mannequin reference (round 4), and Roblox Studio animations into the game.

## Licence (hard rule, 2026-11-14)

`github.com/Roblox/avatar`'s LICENSE limits its files to building for the Roblox platform and reserves derivatives to Roblox. Nothing in the game's skeleton or body is derived from those files:

- **Proportions and joints** (round 4) are ours, placed on the body we modelled. The one Roblox number left is Rthro Normal's hip height in studs (DevForum, "Rthro Scaling Specification", devforum.roblox.com/t/rthro-scaling-specification/199611), which sets how many metres a stud is on our body (`stud_m`), so Studio root moves scale with our legs.
- **Shapes** (round 4) are modelled by eye on David's own reference image (`refs/david-2026-11-14-mannequin.png`, untracked), vertex by vertex (below).
- **Names, tree and attachments** come from Roblox's public character specification (create.roblox.com/docs/avatar/character-bodies/specifications): bone names, the Advanced R15 tree and the attachment names.
- `check_studio.py` may compare our Studio FBX with Roblox's `R15_Block.fbx` as a local dev check, because making a file Studio imports is a Roblox-platform use.
  - The FBX lives only in the untracked `ref/` folder (`curl -sL -o art/characters/r15/ref/R15_Block.fbx https://raw.githubusercontent.com/Roblox/avatar/main/Legacy/rigs/R15_Block.fbx`).
  - It is never committed, never read by the build, and its mesh never ships.
  - Round 1's `measure_ref.py` and `r15_reference.json` are retired.

## Rebuild

```
B="LANE=game/body-r15 /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh blender /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P"
$B art/characters/r15/build_body.py -- all                        # out/r15_<body>{.glb,_hd.glb,_preview.glb,_dressed.glb,.fbx,.json}
$B art/characters/r15/build_body.py -- girl heads=4.0 tag=h40     # the same body under a bigger head: out/r15_girl_h40_{preview,hd}.glb
$B art/characters/r15/build_body.py -- girl neck=0.025 tag=neck60 # 2.5 cm more neck (inside the height)
$B art/characters/r15/look_r15.py -- <dir> [build] [world] [flat] [bodies=girl:h40,girl:h45,...] [labels=a|b|...] [views=...]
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

### Her clip file (lane body-2m phase 1)

The player's model body (`web/components/game/character/ModelBody.tsx`, dev `?body=girl|boy`) loads `out/r15_dl_<build>_g15_h115_clips.glb`: today's 73 clips retargeted as stand-ins, with the Studio clips laid over them by name. Rebuild in this order (the retarget rewrites the file):

```
cd web && for b in girl boy; do f=../art/characters/r15/out/r15_dl_${b}_g15_h115_clips.glb
  node scripts/retarget-r15.mjs --rig ../art/characters/r15/out/r15_dl_${b}_g15_h115.glb --out $f   # stand-ins + Socket_R_Hand, Socket_L_Hand, Socket_Back
  node scripts/roblox-anim.mjs ../art/characters/r15/studio/her --rig $f --out $f --hip 2.95         # the Studio clips
  node scripts/roblox-anim.mjs ../art/characters/r15/studio/creator --rig $f --out $f --hip 2.93     # creator-v2's (CreatorCrouch)
done
```

- The Studio clips are `art/roblox/kit/BodyAnims.luau` with `HerLoco.luau` (in Studio: `ReplicatedStorage.BodyAnims` and `HerLoco`, built onto her own body `Workspace.BodyClips.Her2m`, saved in `ServerStorage.RBX_ANIMSAVES.Her2m`; page 1 and 2's on the kit's stand-in `Her` and `RBX_ANIMSAVES.Her`). Her body went into Studio from `export_studio_dl.py` (`out/r15_dl_girl_g15_h115.fbx`, private Model asset 84560028669724). `HerPreview.luau` is the playtest harness (camera, play, jump). `BodyAnims.toXml(seq)` writes the .rbxmx that sits in `studio/her/`.
- Each roblox-anim pass reads the file and lays its folder's clips over it by name, so keep both passes: dropping `studio/creator` drops creator-v2's CreatorCrouch.
- The body-2m clips are resampled in Studio with follow-through and breath (`M.resample`). Getting them out without pasting base64: `art/roblox/kit/local/export.sh` runs the same module locally under `luau` (`brew install luau`) with a few mocks and writes `studio/her/*.rbxmx`; check the key count, pose count and summed CFrame components it prints for each clip against the same sums taken in Studio.
- `--hip 2.95`: her Studio body's hip is 2.9546 studs up (0.33693 m a stud); root moves scale to her hip by that. The page 1 clips were keyed on the kit's rig (2.93): under 1% apart. creator-v2's pass keeps 2.93 (their rig).


## The in-world harness (dev only)

- `/student/dashboard?r15=idle|walk[&r15side=-1][&r15gap=0.9]` stands the girl and the boy (dressed) in the real world, in a row beside you (today's 1.0 m character), facing the camera.
- It is `web/components/lab/R15Preview.tsx`, mounted from `IslandScene` only when `DEV` and `?r15` are set. It loads `out/r15_<build>_walk.glb` through the dev-only `/api/lab/r15/[file]` route.
- It is not the game's character runtime (step 6). The follow camera's default view looks toward +z, so "right" on screen is -x.

## The rig

- **Bones (23):** `Root > HumanoidRootNode > LowerTorso > UpperTorso > Spine > Chest > Head`.
  - `Chest > Left/RightClavicle > UpperArm > LowerArm > Hand`.
  - `LowerTorso > Left/RightUpperLeg > LowerLeg > Foot > ToeBase`.
  - These are Roblox's 15 parts plus the specification's optional Spine, Chest, clavicles and toes (Advanced R15). HeadBase and the fingers are left out.
- **Size:** the girl is 1.5 m and the boy 1.55 m. Each body has its own metres a stud (`stud_m` in its JSON). Both have the same head, 0.333 m (the girl is 4.5 heads tall, the boy 4.65); the hairs move and scale with it (`head_matrix`).
- **Rest pose:** arms down. Every bone points up with roll 0, so every joint's glTF rest rotation is identity.
- **Attachments** use Roblox's names (the specification's list, including the foot attachments), as empties on their bones.

## The bodies (round 4: designed on the mannequin)

David, 2026-11-14, on his mannequin reference (`refs/david-2026-11-14-mannequin.png`: untracked, a third-party image, never committed): "use this as reference and use blender and properly fucking design it, the head needs to still be big, make neck visible and make legs thicker, make head bigger".

- **Box-modelled, not lofted.** `build_body.py` places a low-poly cage vertex by vertex (`TORSO`, `ARM`, `HAND`, `THUMB`, `LEG`, `FOOT`, in metres at the boy's size), with edge loops that follow the anatomy: the pelvis loop drops to the front (the "V"), the clavicle loop rises to the neck, the arm grows out of a hole in the side of the chest through the shoulder's ball. Then it is subdivided.
- **The forms:** the chest plate with the lower pec edge; deltoid caps; the clavicle line and a neck that shows; the ribcage into a defined waist; the pelvis "V"; full thighs bowed forward, the inner teardrop over the knee and no pinch at it, a calf widest just under the knee, a slim ankle clear of the foot; the upper arm with the deltoid's insertion pinch, biceps and triceps, the elbow's point and knob, the forearm full on the thumb side, a deep, thin wrist; a broad palm with the thumb set apart and a finger block that steps down and curls in, the fingertips near mid-thigh; feet box-modelled with a flat sole, a heel, an instep plane rising to the ankle and a squared toe (`FOOT_UV`, `FOOT`).
- **Form lines:** the pec edge, the "V", the front edge of each deltoid (where the cap meets the chest plate), the foot's top edge and the sole's edge are creased in the cage and shaded as hard edges (`sharp_edge`) on both bodies: the mannequin's seams. The rest of the deltoid's ring is creased for shape but soft (a hard ring boxed the shoulder in: round 4b's shoulder patch). On the world body an edge is hard only where it lies on a creased cage edge. The girl's pec edge is soft (not a line).
- **Two bodies:** the boy is the mannequin's build. The girl is the same design scaled region by region (`BODIES`): a smaller, slender top (shoulders ×0.81, chest ×0.83, waist ×0.83), fuller hips (×1.05) and thighs (×1.07), arms ×0.84, her knees a little in.
- **Head:** 0.333 m on both (David: "make head bigger"). `heads=` builds the same body under another head (the strip: 4.0, 4.5 and 5.0 heads).
- **Neck:** 3.5 cm longer than the design's base (`neck` in `BODIES`, inside the height), picked on the stills: at +0 the default hair hides it in the three-quarter view, at +6 cm it reads long. Chin to the sternal notch is 0.12 m.
- **Budget:**
  - close-up: the cage subdivided twice, 22,496 tris;
  - world: the cage itself (1,418 tris) with its vertices moved onto the smooth surface, reduced to 776 (girl) and 778 (boy) tris, symmetric, with the form lines, the neck, the hands and the feet held. Decimating the close-up body instead scattered the form lines.
  - at most 4 influences a vertex.
- **Measured** (`ratios` in each JSON; head heights of 0.333 m):

| | girl | boy |
|---|---|---|
| heads tall | 4.5 | 4.65 |
| shoulders, deltoid to deltoid | 1.38 (0.46 m) | 1.62 (0.54 m) |
| chest | 0.74 | 0.87 |
| waist (narrowest) | 0.64 | 0.75 |
| hips | 0.93 | 0.90 |
| upper arm | 0.22 | 0.26 |
| thigh | 0.45 (0.151 m) | 0.43 (0.145 m) |
| neck, under the chin | 0.26 | 0.30 |
| crotch height (of the height) | 0.32 | 0.32 |

- **Legs against the shoulders:** the mannequin's thigh is 0.25 of its shoulders (measured off the image, three-quarter view); the boy's is 0.28 and the girl's 0.33 (David: "make legs thicker").

### Shared by both

- **Base layer** (`_dressed`): a tee and shorts cut from the cage subdivided once by the bones that own each face, with straight hems (`bisect`), the skin under them cut away. The turntable and the world shots wear it.
  - It is a look, not the world copies: the tee is 1,200 tris and the shorts 920.
  - Budget copies (144 and 114 tris) come with the wardrobe refit.
- **Studio:** `out/r15_<body>.fbx` is the world body split into Roblox's 15 `<Part>_Geo` pieces (still skinned across the joints), in studs, with the origin at the hips, the Advanced R15 bones and `_Att` attachments.
