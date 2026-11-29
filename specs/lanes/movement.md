# Lane: movement

Branch `game/movement`, cut from `game/character-run` at a803f64be. Worktree `.claude/worktrees/movement`. Agent type: uwotsi-lane.

## The order (David, 2026-11-28)

The full brief is in `~/Developer/rovfx-review/handoff/PROMPT.md`, and the clip list is in `MANIFEST.md` in the same folder. Read both first. In short:

- **Build the movement and combat feel in Roblox Studio.**
- **Reuse first, reference second.** A file in `source/` that fits our rig and game is copied in and adjusted. One that doesn't fit is used as reference. The `clips/` videos are reference only.
- **The target is `clips/0-target/13-...mp4`.** It is the same video as `TSI Game/References/Movement/hovark-run-and-fight.mp4` in the vault. Running and basic fighting must match it 1:1: timing, poses, speed, camera, and how hits land.
- **Steps:**
  1. Break the target down frame by frame (30 fps) and write the numbers into a spec before building.
  2. Build in this order: run, walk and idle; then sprint and stop transitions; then the dash set (forward, back and side); then basic fighting (the M1 combo, hit reactions, hit-stop, camera feel).
  3. Use the weapon-class walks as reference: the great sword (#8), dual wield (#17) and gun (#27).
  4. Use the VFX clips as reference for the dash and hit effects.
  5. Check each step side by side against the target at the same frame rate.
- **Deliver:**
  - the spec with the measured numbers;
  - the animations and scripts in Studio;
  - side-by-side comparison videos against the target, for the run and for the M1 combo.

His earlier words on the same target: "make the movement system 1:1 to the reference for running, and basic fighing as well use this as reference to be 1:1".

His page 3 notes on movement (body-2m lane, 2026-11-28) still apply where the target doesn't settle a point:
- **Run:** "more exxagerated, like body center of gravity lower, bedning forward, the legs have longer stride when making contact and its like when extending the leg its slow but when making contact with the grodi the leg goes fast, big arm strides. walking speed should match the actual speed".
- **Jump:** "more exaggerated jump with deeper windup, longer airtime and hover in air longer before landing (this is more movement logic), when running really fast and jumping high theres a jump animation where the character has their hands up and waves a bit to show that theyre juping high and going fast".
- **Idle:** approved on page 3. Keep it unless the target says otherwise.

## Scope

This lane owns her locomotion and combat:
- idle, walk, run, sprint, start and stop;
- jump, including the high-speed jump, the airtime and the hover;
- the dash set;
- the M1 combo, hit reactions, hit-stop, knockback, camera shake and FOV.

body-2m keeps fishing, tools, holds, emotes and the residents. Coordinate through the coordinator for anything that touches both lanes, such as the HoldTool upper-body layer while running.

The game is the web game (React Three Fiber). Studio is where the work is authored and tested, and the clips reach the game through the existing pipeline:
- Studio KeyframeSequences, then `.rbxmx`, then `web/scripts/roblox-anim.mjs --hip 2.93`, then `r15_dl_*_clips.glb`.
- The recipe is in `art/characters/r15/README.md`; the local export is `art/roblox/kit/local/export.sh`.

Scripts (the dash logic, hit-stop, camera shake) are prototyped in Studio. After David approves, they are ported to `web/lib/game/` and the combat foundation (`specs/combat-foundation.md`).

## Source files and licence

- Ledger row 348 clears the RoVFX archive for reuse, with credit: keep the creator and the post link with each reused piece.
- **FlameMagicMoveset** was study-only under row 348 because it is a paid product reposted. David's brief of 2026-11-28 tells us to reuse its scripts and timing and to re-author its animations, so its scripts are now cleared for reuse, with credit. Its animation ids don't load anyway.
- **RaidenShowcase.rbxl:** real run, walk and idle KeyframeSequences. Inspect them and retarget them onto her rig if they fit.
- **day3.rbxm and day4.rbxm:** the jump particle and the landing sound and shake.
- Never commit third-party videos or frames to the repo, because it is public. Keep them in the handoff folder or the vault, and in scratch.

## Studio

- Her rig is at `Workspace.BodyClips.Her2m` in the tethos-kit place (placeId 126658128217801). The clip modules are `art/roblox/kit/HerLoco.luau` and the others.
- **One agent drives a Studio instance at a time.** body-2m holds tethos-kit right now.
- To avoid waiting, open the source .rbxl files and your own working place as **separate Studio instances**. Each gets its own `studio_id` from `list_roblox_studios`.
- Ask the coordinator before you touch tethos-kit, and only write to it once it has been handed to you.
- Keep your work in your own folders: `ReplicatedStorage.Movement` and `RBX_ANIMSAVES.Movement`.

## Rules

- Self-QA every clip frame by frame before it goes on a page.
- **Disk is tight (about 7 GB free).** Extract frames to scratch, delete them when done, and keep comparison videos small: H.264, under about 5 MB each.

## Status

- **Page 1 on review** (2026-11-28, version 2): https://claude.ai/artifact/5W2vz8k66dwMf1GfUvf13i (capabilities db and
  comments, marks in `approvals`; cards run, overlay, numbers, game, walk, idle). Built with `~/Developer/claudebrain-tools/review-page/mkpage.py`
  from `specs/evidence/movement/page-1/spec.json` (untracked: `*.json` is gitignored and its clips hold target frames).
  The page and its clips live in scratch only, because the side-by-side clips contain the third-party target.
- **Spec:** `specs/movement/target-breakdown.md`, the target measured frame by frame (run and fight).
- **Run** (`art/roblox/kit/HerLoco.luau` `run`), reworked after the coordinator's silhouette review (2026-11-28; it
  passed his QA on the second round). Each foot and fist is placed per frame where the target's is, measured from its
  torso centre in units of its hip-to-head length D, on her own torso and D; IK bends her knees and elbows.
  - The tables are `RUN_FOOT_*` and `RUN_HAND_*`. The hips are about 1.1 studs off the ground, the chest keyed at 54
    degrees (her hip-to-head line reads 38 to 41 on screen) and eased 4 degrees at the end of each hold.
  - The steps follow the target's uneven 9 and 7 frames through `warp` (`RUN_STEP_A = 9`; 8 plays them even).
  - The clip has no follow-through lag on any joint (`steady`).
  - The planted foot sweeps with the ground at 12 m/s for 1.5 frames. The clip plays at speed / 12.
  - Self-QA: the per-frame table in the spec is within 8 degrees on every annotated frame; the overlay is on the page.
  - The mapping: her frame i lines up with target frame i when rendered 7 frames into her cycle (`START=7`).
- **Walk:** the draft's planted-foot light jog with these changes:
  - the hips carried higher;
  - beta 0.25, F 1.1, B 1.6, stride 3.6388, so about 4 steps a second at 7.4 u/s;
  - the arms raised: elbow 70, swing 32;
  - the touchdown dip fixed (the landing foot now bounds the root over the last fifth of its swing).
- **Idle:** unchanged (approved on body-2m page 3).
- **Game:** `ClipRig.strides` (Character.tsx) plays a gait at speed / stride; ModelBody sets `STRIDES = { Walk: 3.6388,
  Run: 12 }` for her body only. Tested in `clipRig.test.ts`.
- **Studio** (tethos-kit, place version 37, handed back to the coordinator):
  - `ReplicatedStorage.HerLoco` is synced: its hash 6202183 matches the repo.
  - BodyAnims (436870153) and HerIK (4150580) are body-2m's 375919738 versions, which this branch now carries.
  - `ServerStorage.RBX_ANIMSAVES.Movement` holds Run, Walk and Idle. Their pose sums match the local export.
  - `RBX_ANIMSAVES.Her2m` is untouched.
  - The local export rewrites every clip file, but only Run is this lane's. This branch has body-2m's older HerTools
    and HerFish, so check out every other `studio/her/*.rbxmx` after exporting. Walk only changes its pose order.
- **Gates:** tsc clean, eslint clean on the changed files, `clipRig.test.ts` 5/5.

## Source inventory (handoff `source/`)

| File | What it has | Use |
|---|---|---|
| RaidenShowcase.rbxl | R6 rig `katlel7meer` with a sword. run 0.475 s (continuous swings of about 100 degrees, one arm back for the sword), walk 0.983 s (a 20 degree stroll), Idle 1.66 s, baked at 60 fps | Reference only: none matches the target's held-pose run, and the walk would slide at 7.4 u/s. |
| FlameMagicMoveset-2.rbxl | `StarterPack.[Fire Magic Moveset].Dash.DashHandler` with presets forward, back, left and right; DoubleJump, Flip; X.Punching, Hurt1 to 3, Knockback, FollowupPunch; client VFX scripts | The dash and combat steps: reuse the scripts and timing, re-author the animations (their ids don't load). |
| day3.rbxm | dragonwound skill: a ModuleScript (5.4 KB) and a KeyframeSequence | The jump particle; to read at the jump step. |
| day4.rbxm | gravthrust skill: a ModuleScript (7.4 KB) and a KeyframeSequence | The landing sound and shake; to read at the jump step. |

They're read without Studio by `rbx.py` in scratch, a small parser for the Roblox binary format (zstd chunks through
the `zstd` CLI). Recreate it if scratch is cleared: INST, PROP and PRNT chunks, with interleaved and zigzag-encoded
ints and floats.

## Next

1. **Sprint start and stop** (the coordinator's go, 2026-11-28; the run passed his QA). The target has no start or stop
   (its run is an in-place loop), so build them from the run's own poses and David's references (#1, #10 and #22; the
   FlameMagic sprint in `source/`, read with the binary parser described above), in this lane's 1:1 style:
   - **Start:** from Idle or Walk into the run's first held split over the sim's `sprintBuild` (0.9 s from walk to
     sprint speed, `web/lib/game/movement/sim.ts`). A push-off lean, the first step short.
   - **Stop:** the glide-out on release (`stopResponse`) and the skid (`skidSpeed`, `skidAngle`; a `Skid` clip already
     exists as a stand-in) back to Idle.
   - Find out first how `ClipRig` and `clips.ts` blend Walk, Run and Idle today (crossfades, `fadeK` 1.6 on her body).
     Add one-shot or transition clips only where the blends can't carry it.
   - Each gets a side-by-side or in-game clip and goes on page 2. Self-QA: the measuring tools.
2. Wait for David's page 1 marks (the coordinator relays them). Questions on the page: should the walk speed drop so
   she can do a real walk, and should the run's smear streaks come now (they'd cover the mid-swap tuck)?
3. Then the dash set (FlameMagic's DashHandler; references #6, #21, #22 and #24), then the M1 combo against the fight
   numbers in the spec (a 33-frame loop; punches 1 frame out, 2 to 3 held, 2 to 3 back; no camera shake or FOV change
   in the target), hit reactions and hit-stop. Then the jump: the draft's wind-up, AirFast and `MODEL_BODY_JUMP` are on
   branch `body2m-movement-draft` (eefe04aaa), not taken yet.
4. Each step gets a side-by-side at 30 fps checked with the overlay and angle table, a page, and a Studio sync (ask the
   coordinator for tethos-kit first).

## Tools and gotchas

- **Measuring against the target:** `specs/evidence/movement/measure/` (README): gridded frames to read points, `tgt.py`
  (the target's measured ends), Blender keypoints, the per-frame table, the silhouette overlay, the labelled
  side-by-side. Leaf bones' tails are invented by Blender's glTF import: measure joints only.
- **Measuring the target:** copy it to scratch. Contact sheets via `tools/sheet.py` (OpenCV and PIL). The ffmpeg build
  has no `drawtext`. Motion energy (the mean absolute difference per frame) finds the beats and loops. Phase
  correlation on background strips shows camera motion. The run is in place: the ground doesn't scroll.
- **Rendering her clips like the target:** `specs/evidence/movement/render_cycle.py` (headless Blender, under the
  blender lock).
  - Usage: `-- <clips.glb> <action> <out> <frames> side|back`, with env `RATE` for the game's rate (walk at 7.4 u/s is
    `7.4/3.6388`).
  - The 106 mm side camera from her left, aimed at 0.62 m, matches the target's framing (her D about 170 px).
  - Set 30 fps before the glTF import, or the actions key at 24.
- **Side by side:** in scratch, `tools/sbs.py target.mp4 <renders> <out.mp4> 0 80 9 16 250 "<label>" [slow]` (offset 9:
  her frame 0 is target frame 9) and `tools/pair.py` for still sheets.
- **Numeric checks:** `art/roblox/kit/local/run.sh <file.luau>` runs scratch Luau against the kit modules. Use it to
  check the planted foot's ground position (`fk(Foot).z - speed/0.33693 * t` constant) and a loop's continuity (the
  pose at p=1 equals p=0: the draft walk broke this).
- **Clip file:** `zsh art/roblox/kit/local/export.sh`, then `cd web && node scripts/roblox-anim.mjs
  ../art/characters/r15/studio/her/Run.rbxmx --rig <girl clips glb> --out <same> --hip 2.95`.
- **In game:** `LANE=game/movement withlock.sh devserver specs/evidence/movement/run.sh <out> mv1-loco` (port 3497;
  the session is in `specs/evidence/character-run/shoot.mjs`). The follow-camera play from (30, 40) runs her into the
  fountain basin: pick another spot for moving shots.
- **Studio sync without pasting text:**
  - Send the module zstd-compressed and base64-encoded (`zstd -19 | base64`, about 10 KB for HerLoco).
  - In Studio, decode with `EncodingService:Base64Decode` then `DecompressBuffer(..., Zstd)`, and set the source with
    `ScriptEditorService:UpdateSourceAsync`.
  - Check the hash `(a*31+byte) % 1000000007`.
- **Building sequences in Edit mode:** clone the kit modules into a temp folder and `require` the clones (require
  caches the old source). Then `BodyAnims.build(workspace.BodyClips.Her2m)` and keep the clips you need.
- `open -a RobloxStudio <file>` started a Studio that never opened the place (a hidden dialog). Parse files locally
  instead, and quit the PID you started.
