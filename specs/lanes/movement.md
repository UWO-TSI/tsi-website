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

## Next

1. Spec: frame-by-frame numbers for the target, written to `specs/movement/target-breakdown.md`.
2. Inventory `source/`: what fits her rig as is, what needs retargeting, and what is reference only.
3. Run, walk and idle, then a side-by-side video, then page 1 for David.
