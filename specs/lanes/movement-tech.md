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

Page 1 marks (2026-11-29, relayed by the coordinator), verbatim:
- crouch: approved.
- lock-camera: approved. The lag numbers, the Y key and the toggle stay as built (he didn't change them).
- dash-set (redo): "these side dashes look a lil goofy, refine it"
- slide (approve): "refine it, make it feel more impactfcul that youre sliding"
- strafe (redo): "backward is good, strafe feels a lil off and weird maybe beause of the head placement is a bit unnatuiral and the arm swings"

## Status

- **Spec:** `specs/movement/tech.md` (survey, references measured, the plan, the strafe lock, the camera numbers).
- **Strafe lock** (coordinator's call, 2026-11-28: general movement, shift-lock style), committed 9c1a4d877:
  - Y toggles it (move action "Strafe lock" in `keys.ts`), a touch "Lock" button, and it is on automatically during
    combat's aim hold;
  - `MoveInput.face` in `sim.ts`: the facing eases to the camera's yaw, and a dash keeps it. A slide and the glider
    still face their travel;
  - `lib/game/movement/strafe.ts`: the sector (45 and 135 degrees, 10 degrees of hysteresis), the clip per sector
    (`strafeClip`), and the camera lag (`strafeFocus`: 0.12 s of the sideways speed, at most 1 u, damped at 5);
  - ClipRig `directional` maps Walk/Jog/Run and the dash to her variants where her body has them, so today's body is
    unchanged. While locked, `autoFollow` is off.
- **Merged game/movement round 2** (bf3b97641, d3bf22441): new Walk, Jog and Run, the smear gate, `groundDash`.
  - `groundDash` keeps a forward ground dash on the sprint (David's page 1 mark); the back and side dashes under the
    lock, and air dashes, play her dash set.
  - One LimbSmear per body: the sprint weight from the movement lane, plus `trigger(0.2, travel, 18)` on her dash.
- **Clips** (`art/roblox/kit/HerTech.luau`, local export only, not in Studio yet):
  - nine strafes (StrafeL/R, StrafeJogL/R, StrafeRunL/R, WalkBack, JogBack, RunBack), scripted from HerLoco's
    Walk, Jog and Run (`turned`: the feet's path turned 90 degrees, the hips 60, the chest and head back to forward;
    `reversed`: the gait backwards in time, the chest brought up), so they re-run when the gaits change. Planted
    feet exact; the swinging foot falls up to 0.17 studs short at full extension (her Walk itself 0.08);
  - the dash set (Dash, DashB, DashL, DashR), 16 frames: snap in over 2, hold through the 0.2 s burst, settle by 16.
    Re-keyed by hand (3d3d107ee) after the first keys put her hips on the floor. Standing, her torso centre sits
    1.52 D over the ankle; a hold wants about 1.0 to 1.3.
- **Cap** (coordinator's QA): under the lock, sideways and backwards stop at the jog clips (played at speed / the jog's
  stride); the sprint strafes and back-run were deleted (a sprint stride sideways was a horizontal leap).
- **Slide set and crouch** (fc5e2bf11): Slide (legs out in front, the trailing right hand flat on the ground behind),
  SlideIn, SlideInDash, SlideUp, SlideStand, SlideJump, SlideBonk, CrouchIdle, CrouchWalk (stride 0.6 of Walk's).
- **FlameMagicMoveset by RolfSpeaker** (VFX Akishuru, spawner wxrv) is the base. Its lean is ported (`moveLean`: 10
  degrees, 0.2 a frame; the side roll always, the forward pitch only under the lock). Its sprint and double jump are
  recorded in the spec for the movement lane.
- **Page 1 published:** https://claude.ai/artifact/AsLrRmQ82SwAV25HBZ3f3i (capabilities db and comments, marks in
  `approvals`; cards dash-set, slide, strafe, lock-camera, crouch). Built with `~/Developer/claudebrain-tools/review-page/mkpage.py`
  from `<scratch>/mt/page-spec.json`; the page and its clips live in scratch only (the side-by-sides hold
  third-party frames).
  - Questions on it: the lock key Y; toggle, hold or automatic with a weapon out; the camera lag numbers; and
    whether the forward ground dash keeps the sprint (movement lane's groundDash) or plays her forward Dash pose.
- **Studio** (tethos-kit, place version 45, handed back): `ReplicatedStorage.MovementTech.HerTech` (hash 858220368)
  and `ServerStorage.RBX_ANIMSAVES.MovementTech` (the 19 clips). Built from this branch's HerRig (347927768), HerIK
  (4150580) and BodyAnims (186026074), with Studio's HerLoco (484666174, equal to the branch's), in a temporary
  `MovementTech._build` folder that was then removed. Key and pose counts match the local export on all 19, and the
  sums agree to within 1e-5. HerTech in MovementTech requires HerIK and HerLoco beside it, so require a build copy, not
  that one. Nothing else in the place was touched.
- Gates: tsc clean, eslint clean on changed files, vitest movement/character/clipRig 355/355 (RodAura's 3 failures
  predate this lane).

## Next

1. Wait for David's page 1 marks (the coordinator relays them). Redo cards per his marks; republish as round 2 with
   new card ids.
2. After any clip change, re-sync the same way (ask the coordinator for tethos-kit first).
3. When the movement lane changes Walk or Jog again: merge game/movement, re-export (`<scratch>/mt/iter.sh`), and run
   `<scratch>/mt/luau/check.luau`. The strafes re-derive by themselves.

## Tools and gotchas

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
