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

## David's decisions (newest first)

**Page 1 marks (2026-11-28, relayed by the coordinator).** They change the order: the run and walk are redone first;
sprint start and stop pause and build on them.
- run (redo): "lacks the effect of white blur thing between stride, also body too low for this model, make the waist higher, and i need the stride to look like strides its too fast, so maybe when legs extend it slows down a bit"
- game (redo): "i want you to use the runnign animation as a refrence and mimic the low center of gravity and long strides for our models case. i want a slow jog and a sprint, based on character speed, like if i just hold shift, it goest to jog effect, but if i dash and combine movements i want the long strides"
- walk (redo): "this is too fast animation for walk, bigger stride less frequency"
- overlay, numbers: redo, no note (they follow from the run).
- idle: approved.

The coordinator's reading: the target is now a reference to mimic for her body, not a 1:1 copy. Keep the low centre of
gravity and long strides, but raise her waist (0.55 D hip height is too low on her proportions; find a height that still
reads low and driven) and slow the extended (flight) phase so each stride reads (ease into the split and hold it longer;
the swap stays quick). Add the white smear streak at the swap frames now (VFX clips in the handoff are the reference).
Two gaits by speed: Shift held is a slow jog; dash plus combined movement at high speed is the long-stride sprint (the
reworked run); blend on speed, and write the speeds and thresholds into the spec. Walk: bigger stride, lower step
frequency at the same ground speed, the planted foot holding. QA: "reads like the reference's feel on her body", not the
angle table; side-by-side at 30 fps; an in-game clip of jog, sprint, stop; stills to the coordinator before republishing;
republish as page 1 round 2 with new card ids (run-2, game-2, walk-2 ...), carrying idle.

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

- **Page 1 marked** (2026-11-28): run, game and walk to redo, overlay and numbers follow, idle approved (David's
  decisions above). Version 2 was: https://claude.ai/artifact/5W2vz8k66dwMf1GfUvf13i (capabilities db and
  comments, marks in `approvals`; cards run, overlay, numbers, game, walk, idle). Built with `~/Developer/claudebrain-tools/review-page/mkpage.py`
  from `specs/evidence/movement/page-1/spec.json` (untracked: `*.json` is gitignored and its clips hold target frames).
  The page and its clips live in scratch only, because the side-by-side clips contain the third-party target.
- **Sprint start and stop: built and self-checked, paused before a page** (commit 19725b629; David's page 1 marks came first). Not on a
  page, not synced to Studio, not seen by the coordinator. What exists (worker-built, brain-reviewed, 1 worker round):
  - The blend check: from Idle she faded to Walk (0.32 s), jogged it 0.72 s, then faded to Run at 9.25 u/s (0.24 s
    between two very different poses); on release the speed falls under Run in 1 frame, so she trotted a slowing Walk
    0.63 s, then Idle; her Skid was the old stand-in. None of these could carry a push-off or a brake.
  - `HerLoco` `RunStart` (36 frames): from standing into Run's frame 0 over the sim's speed curve from rest with the
    sprint held (`startX`, the same numbers as `clips.ts startSpeed`), so a planted foot is pinned: touchdowns at 6,
    13, 20.1 and 28.9, steps lengthening from 1.3 m to the run's 3.2 m, a push-off lean peaking at 46 degrees (the
    run's 40) as the hips drop, arms pumping; from frame 20 it is the run (same lift-offs). The scale-ups are curves
    `S_LEG`, `S_HIP`, `S_LEAN`, `S_ARM`.
  - `RunStopL` / `RunStopR` (20 frames, mirrors): authored for a release at 12 m/s (the sim's e^-7.5t glide-out,
    `stopX`); the foot in front strikes out ahead at 1.5, scrapes 0.31 m to frame 7 (the game moves her 0.64 m in 4
    frames, more than a planted leg can take: a planted brake read as a squat), then grips; the body pitches back to
    -7 degrees at 5 and rocks forward to +10 as the back foot lands beside it at 8; Idle's first frame at 20.
  - Her own `Skid` (12-frame loop): braced back, left foot out ahead, arms out, a small shudder.
  - Game: `ClipRig.transition` (Character.tsx) lays them over locomotion on bodies that have the clips (today's body
    has none: unchanged). RunStart when `motion.sprint` (PlayerAvatar: Shift held while steering, not winded) leaves
    Idle or Walk, entered from a walk on the step with the same foot (`startFromWalk`), played at speed /
    `startSpeed(t)` (`startRate`); it ends on its last frame into Run. RunStopL/R when Run's speed falls faster than
    30 u/s^2 (`brakeFoot` by Run's phase, entered at `stopFrom(speed)`), until Idle or she speeds up. Fades in
    `clips.ts FADES`. While one plays, `motion.authored` holds off the whole-body start/stop tip (PlayerAvatar
    `leanStep`) and ModelBody's chest lean, which doubled the authored lean (she crawled on the push).
  - QA done: pins constant through every plant (Luau check), all leg IK misses 0; RunStart's run section against the
    target (`cmp_start.py` in scratch, her frames 20 to 35): worst 7.5 degrees, swaps on the target's smear frames 26
    and 35; in-game traces show RunStart from standing and from a walk, Run, RunStop to Idle, the skid then RunStart.
    The last in-game shoot (session `mv2-startstop`) is clean on all three runs (start, run, brake 4 m short of the
    barrier; walk into start, run, brake; start, skid, start back); its clips were in scratch only, reshoot for page 2.
  - Gates: tsc clean, eslint clean, vitest clips, clipRig and sim 105/105.
  - When the run is redone, RunStart's frames 20 to 36 follow the new run tables automatically, but its curves, plant
    frames (`START_KF`, `START_PLANT`) and RunStop's frame 0 (`run0` at frame 12 / 4) assume the current 9/7 warp and
    the 12 m/s stride: re-check pins and the hand-off after any change to the run's timing or speed.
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

1. **Redo the run and walk, and the jog and sprint gaits, from David's page 1 marks** (David's decisions above; the
   coordinator's reading there is the brief). Start a fresh agent for it. Before adding anything, check how input and
   the sim handle Shift and the dash today (`web/lib/game/movement/sim.ts`: `sprintSpeed` 12, `sprintBuild`, dash
   `dashEnd`, `momentumCeiling`, `overspeedDecay`; ModelBody `STRIDES`; `ClipRig.strides`; `clips.ts locomotion`).
   Write the speeds and thresholds picked into the spec. The smear streak at the swaps is a VFX (references in the
   handoff `clips/vfx/`). Page 1 round 2 with new card ids (run-2, game-2, walk-2 ...), carrying idle; stills to the
   coordinator first; Studio only after asking (body-2m and creator-v2 need tethos-kit this round too).
2. **Resume sprint start and stop** (Status above): re-check them on the new run and jog, then page 2 (side-by-side
   of the start against the target at 30 fps, the stop and skid renders with `render_seq.py`, the in-game clips and
   traces), stills to the coordinator first, then the Studio sync (export RunStart, RunStopL, RunStopR, Skid into
   `RBX_ANIMSAVES.Movement`, HerLoco hash check).
3. Then the dash set (FlameMagic's DashHandler; references #6, #21, #22 and #24), then the M1 combo against the fight
   numbers in the spec (a 33-frame loop; punches 1 frame out, 2 to 3 held, 2 to 3 back; no camera shake or FOV change
   in the target), hit reactions and hit-stop. Then the jump: the draft's wind-up, AirFast and `MODEL_BODY_JUMP` are on
   branch `body2m-movement-draft` (eefe04aaa), not taken yet.
4. Each step gets a side-by-side at 30 fps, a page, and a Studio sync (ask the coordinator for tethos-kit first).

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
- **Clips back to back on a moving ground:** `specs/evidence/movement/render_seq.py` (headless Blender, the blender
  lock): env `SEQ` (steps of action, start s, frames, rate, loop) and `TRAVEL` (metres travelled per output frame);
  floor stripes every 0.5 m move with her, so a planted foot visibly holds. The travel for a start or stop comes from
  `startX` / `stopX` (the same formulas in Python).
- **Testing a new clip in Luau before exporting:** copy `art/roblox/kit/*.luau` and `local/` to scratch, edit there,
  run checks with that copy's `local/run.sh` (print each foot's height, `gz = z - travel/0.33693` through a plant, and
  `pose.miss*`). `torso(pose)` already counts the root's height in the pose: set the height after calling it.
- **The local export** writes every clip; after it, `git checkout --` every modified `studio/her/*.rbxmx` that isn't
  this lane's (the worker and I did this each time).
- **In game with her body moving:** the shoot camera `cam: { rel: true, world: true, off }` (a fixed world angle that
  follows her position; added this round). A heading-relative camera turns her in circles, because the input steers by
  that camera. The clear straight stretch: from (23.5, 48.5) toward -z, 20 m to a barrier at z 28.5 (camera `off:
  -PI / 2`, key `a`); other spots tried hit barriers within 4 to 10 m. `traceOn` / `traceOff` steps log speed, `S`
  sprint held, `A` her start or stop playing, `W` winded, the sim mode and position every 50 ms: use them to tell a
  stop from a wall.
- **The game's generic start/stop juice** (PlayerAvatar `leanStep`, up to 9 degrees on the whole body, and ModelBody's
  chest spring, up to 5.7) adds to any authored lean: an authored clip carrying its own weight sets `motion.authored`.

