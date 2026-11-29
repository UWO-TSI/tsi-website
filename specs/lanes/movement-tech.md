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

## Status

- (new)
