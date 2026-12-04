# Lane: movement-tech

Branch `game/movement-tech`, cut from `game/movement` at 1ad94c8eb. Worktree `.claude/worktrees/movement-tech`. Agent type: uwotsi-lane.

## The order (David, 2026-11-28, verbatim)

"make sure to start creating the movement animation system, remember we stll have dash and slide, and lefta dn right walk (strafe) and run and dash and slide and  when straifing it should have proper camera movement, slide should have legs infront and one hand in the back"

So this lane builds her movement animation system beyond the run and walk:
- **Dash set:** forward, back, left and right.
- **Slide:** the legs out in front and one hand back behind her on the ground.
- **Strafe:** walk and run, left and right, with the camera moving properly while strafing.

## Split with the movement lane

The movement lane (`specs/lanes/movement.md`, worktree `.claude/worktrees/movement`) is redoing the run, the walk, the Shift jog and the sprint from David's page 1 marks, then sprint start and stop. It owns `art/roblox/kit/HerLoco.luau` and the Run, Walk, Idle, RunStart, RunStop and Skid clips. Don't edit those.

This lane owns:
- the dash, slide and strafe clips;
- the module they're authored in, a new one beside HerLoco (for example `art/roblox/kit/HerTech.luau`);
- their game wiring;
- the strafe camera.

The wiring touches the same files as the movement lane: `web/lib/game/character/clips.ts`, `ModelBody.tsx`, `Character.tsx`, `PlayerAvatar.tsx`.
- Keep your edits there small and additive.
- Before your page, merge `game/movement` into this branch and resolve.
- Tell the coordinator if the two lanes collide.

The style follows David's page 1 marks for the movement lane:
- The handoff target (`~/Developer/rovfx-review/handoff/clips/0-target/`) and the reference clips are references to mimic on HER body (2.07 m R15), not copies.
- Use a low centre of gravity, strides that read as strides, and quick transitions with holds on the key poses.
- The white smear streak he asked for on the run's swap belongs on the dash too (the VFX clips in the handoff are the reference).

## What exists (read before building)

- **The sim:** `web/lib/game/movement/sim.ts`. A 120 Hz step with the modes ground, air, skid, roll, recover, mantle, splash and glide.
  - Dash: Q, 18 u/s at the press, easing to 0.55. A dash-jump carries it.
  - Shift sprint.
  - Keys are in `keys.ts`.
- **Slide spec:** `specs/movement-slide.md` (row 274): Ctrl/C crouch and slide, the momentum rules and the ramps. Check how much of it is built.
- **Movement specs:** `specs/movement.md`, `specs/movement-feel.md`.
- **Camera:** `web/lib/game/orbitCamera.ts`, `specs/camera-orbit.md`. A comment there says a held strafe circles you round slowly; find out what A/D do today.
- **Combat:** `web/lib/game/combat/` (dodge, clones that strafe) and `specs/combat-foundation.md`. Find whether there is a lock-on or a facing-locked mode that strafing belongs to.
- **FlameMagicMoveset-2.rbxl** (handoff `source/`): `StarterPack.[Fire Magic Moveset].Dash.DashHandler` with forward, back, left and right presets.
  - Its scripts and timing are cleared for reuse with credit (ledger row 350). Re-author the animations: its animation ids don't load.
  - The movement lane's file lists the parser (`rbx.py`) for reading it without Studio.
- **Reference clips:** handoff `MANIFEST.md`. The dash references are #6, #21, #22 and #24. The weapon-class walks are #8, #17 and #27.
- **Tools:**
  - The pipeline, render, side-by-side, numeric checks and Studio notes are in `specs/lanes/movement.md` under "Tools and gotchas".
  - In-game shooting: `specs/evidence/character-run/shoot.mjs`, with the fixed-angle follow camera and speed/clip traces.
  - The clear 20 m stretch: from (23.5, 48.5) toward -z.

## Strafe and the camera

Default, unless the code shows a better fit:
- She strafes, facing forward while moving sideways, whenever her facing is locked: combat drawn, a lock-on target, or any existing facing-lock mode you find.
- Outside that, A/D keep turning her as today.
- While strafing, the camera stays behind her shoulder line. It follows her sideways move with a short positional lag and no swing round her, so she slides across the frame and re-centres.
- Write the camera's numbers into a spec, and put the choice on the page as a question for David.

## Steps

1. **Survey.** Read the above and write `specs/movement/tech.md`: what the sim already does for dash, slide and strafe; what clips she plays for each today; what's missing; and the plan with measured timings from the references and FlameMagic's DashHandler.
2. **Dash set:** forward, back, left and right on her body, matched to the sim's dash curve, with the streak.
3. **Slide:** legs in front, one hand trailing behind on the ground, entering from a sprint or a dash and leaving to a run or a stand. Do the crouch too if the slide spec's crouch is built.
4. **Strafe:** walk and run, left and right (plus back-pedal if the facing lock needs it), with the camera behaviour above.
5. **Wire them** to her body only (today's body unchanged), and check every hand-off in game.

## The QA bar

The coordinator checks before anything goes on a page.
- Self-QA every clip frame by frame: run `her-pops.mjs` and `her-fk.mjs`, and check that planted feet hold.
- For the slide, check the trailing hand reaches the ground and the legs don't go through the ground.
- Send the coordinator (SendMessage to "main") the side-by-sides against the references at 30 fps, the stills and in-game clips (dash in four directions, sprint into slide, strafe left and right with the camera) BEFORE publishing.
- Then publish a review page with the review-page tools (capabilities db and comments, marks in `approvals`).

## Rules

- **Studio:** tethos-kit is shared with three other lanes this round.
  - Author through the local luau export (`art/roblox/kit/local/export.sh`) and only ask the coordinator for tethos-kit at the end, for the sync.
  - Keep work in `ReplicatedStorage.MovementTech` and `RBX_ANIMSAVES.MovementTech`.
- **Repo:** never commit third-party video or frames, because the repo is public.
- **Disk:** tight, at about 5 GB free. Keep scratch small, delete renders once they're on a page, and keep comparison videos H.264 under about 5 MB.
- When the page is up, update this file (Status, Next) and stop.

## David's decisions

Page 2 marks (2026-12-04, relayed by the coordinator), verbatim:
- dash-set-2, crouch, lock-camera: approved.
- slide-2 (approve): "now add slight effects now to make slide look more convincable and juicy, like slight smoke dust behind"
- strafe-2 (redo): "keep arms down and more relaxed"
- Also approved on the movement lane's page 3: Raiden's walk at 1.8 m/s (walk-3). The movement lane is still changing
  the jog (he wants it slower again).

Coordinator's round 3 brief (2026-12-04): a soft smoke and dust trail behind her for the whole slide (light, low,
drifting, fading over 0.6 to 1 s; thicker on dirt and sand, paler on stone, nothing on water; reuse juice.ts and the
slide dust; "slight", juicy not heavy). Strafe arms hang near her sides with a small natural sway, elbows soft, no
raised guard or cross-body swing; head level and forward; in strafeFix. Merge game/movement (a4e72361f+), re-derive
the walk strafes and the back-walk from the approved walk (1.8 m/s on her dev body). Jog strafes wait for the slower
jog: ask the coordinator for its commit. Cards slide-3, strafe-3; stills to the coordinator before republishing.

Page 1 marks (2026-11-29, relayed by the coordinator), verbatim:
- crouch: approved.
- lock-camera: approved. The lag numbers, the Y key and the toggle stay as built (he didn't change them).
- dash-set (redo): "these side dashes look a lil goofy, refine it"
- slide (approve): "refine it, make it feel more impactfcul that youre sliding"
- strafe (redo): "backward is good, strafe feels a lil off and weird maybe beause of the head placement is a bit unnatuiral and the arm swings"

## Status

- **Page 2 published** (2026-11-29): https://claude.ai/artifact/NvVwiMUF5avuJfNJE6GSe8 (capabilities db and comments,
  marks in `approvals`; cards dash-set-2, slide-2, strafe-2, plus lock-camera and crouch carried as approved). Built
  with `mkpage.py` from `<scratch>/mt/page-spec-2.json`; the page, its clips and the strips live in scratch `mt/page2`
  and `mt/r2/v` (third-party frames, never committed). The coordinator passed QA on the stills before publishing.
  Awaiting David.
- **Head:** see `git log` (round 2 is af84412c5 merge, dffe4cb1a slide wiring, 1c0c39133 clips, then this file).
- **Merged game/movement** at 899f566e7 (page 2: Raiden gaits behind `?bodybase=raiden`, the jump set): six union
  conflicts (BodyAnims, mods.sh, shoot.mjs, ModelBody, clips.ts, sim.ts). The clip GLB is gitignored and rebuilt by
  `iter.sh`.
- **Round 2, what changed** (HerTech.luau):
  - **DashL/R:** a sharp lateral bound. Page 1 leaned away from the travel with arms winged. Now the roll is +34 into
    the travel, the trail foot pushes long (lat 0.8, down 1.18, within her 1.14 D leg reach) then tucks, the lead knee
    lifts, the arms are bent guards, and the head is counter-rolled level and yawed 10 into the dash (new `headYaw` key
    field, mirrored). Same 16-frame timing. Forward Dash and DashB are unchanged.
  - **Strafe fix layer** `strafeFix` wraps `turned` (so it survives a re-derive): the chest takes the gait's own chest
    world turn yawed CHEST_YAW 12 into the travel; the head takes the gait's own head world turn (level, the lock's
    forward); the arms keep ARM_FWD 0.3 of the forward swing about the cycle mean and turn ARM_CROSS 0.45 of it across
    the body (signed); elbows +12. WalkBack and JogBack are untouched (approved).
  - **Slide:** `slidePose(sh, drop)`. The Slide loop has a sway (1.2 deg at 3 cycles) and a chatter (1.1 deg at 12
    cycles, 0.015 u bob at 15). SLAM = drop 1 (hips 0.12 lower, chest 24 forward). SlideIn 0.27 s (slam at 0.13) and
    SlideInDash 0.24 s (slam at 0.11), through `slamFrom` (arms only halfway at the slam, so they don't whip).
    `aboveGround` clamps the ankles to 0.14 over the ground in every `keysClip` blend.
  - **Slide game juice** (DeepSeek worker, 1 round, reviewed): slideKick 1.5 to 3, camera dip 1.1, squash 3.5, a
    slideBurst on every slide entry (remote fx too), pale dust at the seat (full) and lead heel (0.8) on stone and
    boards, the `vb-dive` SFX (rate 1.15, gain 0.55) plus a softer footstep. Question on the page: a ground-aware
    slide scrape SFX through the asset pipeline, yes or no.
- **Self-QA:** no misses on DashL/R; slide hand 0.135 over the ground and held; her-pops (deg per 1/60 s) DashL/R 25,
  StrafeL/R 12, StrafeJog 21/30, SlideInDash 31, SlideIn 40 (the right wrist, one frame in the slam; holding the
  wrists at S0 made it 54).
- **Studio: MovementTech re-sync pending.** Changed since place version 45: DashL, DashR, StrafeL/R, StrafeJogL/R,
  Slide, SlideIn, SlideInDash, SlideUp, SlideStand, SlideJump, SlideBonk. No Studio instance was connected. The
  coordinator asked David to open tethos-kit; body-2m has the first slot, this lane the second.
- **Movement's new gaits:** Raiden's walk and jog are still behind `?bodybase=raiden`, so Walk and Jog are unchanged.
- Gates: tsc clean, eslint clean on changed files, vitest movement/character/net 609 passed (RodAura's 3 failures
  predate this lane).
- Earlier (page 1, still true): the strafe lock (Y, `MoveInput.face`, `strafe.ts`), the sideways and back cap at the
  jog, `groundDash`, one LimbSmear per body, the FlameMagic lean, the slide set and crouch. Page 1:
  https://claude.ai/artifact/AsLrRmQ82SwAV25HBZ3f3i.

## Next

1. Wait for David's page 2 marks (the coordinator relays them). Redo cards per his marks; republish with new card ids.
2. When the coordinator hands over tethos-kit (after body-2m): re-sync `ReplicatedStorage.MovementTech.HerTech` and
   `ServerStorage.RBX_ANIMSAVES.MovementTech` the same way as round 1 (a temporary `MovementTech._build` folder,
   check key and pose counts against the local export, remove the build folder).
3. When the movement lane commits its new Walk and Jog (Raiden's): merge game/movement, re-export (`<scratch>/mt/iter.sh`),
   run `<scratch>/mt/luau/check.luau` and her-pops, and re-render the strafes. The fix layer rides on top unchanged.

## Tools and gotchas

- **Round 2 tools (scratch):** `mt/rows.py` (chosen frames per row, also takes 180x216 ref frames), `mt/sbsn.py`
  (N-panel side-by-side at 30 fps, a `ref:` panel can mirror), `mt/luau/r2probe.luau` (ankle heights and misses per
  frame), `mt/luau/r2leg.luau` (per-frame shin turn). her-pops runs from `web/scripts` (copy it in, run, delete).
- A plain joint blend that drops the root (the slide entries) pushes a planted ankle under the ground: `aboveGround`.

- **Iterate on a clip:** edit HerTech, then `zsh <scratch>/mt/iter.sh <out> "<Clip> <view> <frames> [rate]"...`. It
  exports, restores every non-lane `studio/her/*.rbxmx`, rebuilds her clip file and renders under the Blender lock
  (`specs/evidence/movement-tech/renders.sh`, `render_clip.py`; views left, right, front, back, q; env START, LOOP).
  Tile with `tile.py`, or `<scratch>/mt/strip.py` (one row per clip).
- **Numeric checks:** `<scratch>/mt/luau/check.luau` through `art/roblox/kit/local/run.sh`: misses, ground clearance,
  planted slip and direction for the strafes, and the largest joint turn per 1/60 s.
- **Small renders mislead:** a 150 px tile of her big head and hunched back read as upright when the FK said 64
  degrees. Check the GLB (`web/scripts/her-fk.mjs` pattern) or a full-size frame before re-keying.
- **In game:** `LANE=game/movement-tech withlock.sh devserver specs/evidence/movement-tech/run.sh <out> mt-dash
  mt-slide mt-dashslide mt-strafe mt-back` (port 3511; one clip per page load; the follow camera at zoom 0.5). Under
  the lock her facing follows the camera, so a fixed shoot camera (`cam: { world: true }`) steers her into barriers:
  shoot on the follow camera.
- `look.test.ts` checks `art/characters/character_catalog.json` equals web's: copy web's over after adding clips.
- `RodAura.test.ts` fails 3 tests at this base (the rod assets), not this lane's.
