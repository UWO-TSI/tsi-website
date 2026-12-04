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

Page 4 marks (2026-12-04, https://claude.ai/artifact/8vpcTnGQKAYQQnhUrfo3eQ, relayed by the coordinator), verbatim:
- Approved: crouch, dash-set-2, lock-camera.
- back-4 (redo): "walk back toomuch movement now, slightly less, jogging back arm movement too much , and arms swinging too mich, make it the same arm movement as jogging forward"
- slide-4 (redo): "remove the circle effect thing in the very beginning and make something more subtle thats satisfying"
- strafe-4 (redo): "this is perfect, make the jog arm movement slightly less erratic and we are perfect"

Coordinator's round 5 reading: walk back chest twist between page 3 and round 4, about +-18 to 20 deg. Jog back arms
exactly the forward jog's arm swing (amplitude and elbow), twist about +-25. Slide: remove the ring or circle burst at
the start; instead a small low puff of dust kicked forward and sideways at the heel as she drops, plus a short skid
sound cue if one exists or a brief scrape streak; keep the approved trail. Jog strafe only: smooth the arm swing, a
little less amplitude, no jitter (her-pops on the arm bones); walk strafe as is. Cards slide-5, strafe-5, back-5;
stills or clips to the coordinator before republishing.

Page 3 marks (2026-12-04, https://claude.ai/artifact/7AawkjQCg2VjPoiMmZBx79, relayed by the coordinator), verbatim:
- crouch, dash-set-2, lock-camera: approve. Keep them as they are.
- slide-3: redo. "dust behind bigger but lighter less opacity and fades quicker"
- strafe-3: redo. "strafe jogging have arm swing side by side and like have the arm swin normally like normal jogging and walking  just sligthly angled like 45 instead of strght forward or backward. walk back needs to move shoulders more like right shoulder bit forward adn left, same with runnign back, the shoulder needs to move naturally"

Coordinator's round 4 reading: slide dust a bigger trail, lower opacity, shorter life (still dust, never a cloud). Jog
strafe arms swing like her normal jog (counter to the legs, elbows bent) in a plane turned about 45 deg toward the
travel; walk strafe the same at walk amplitude. Walk back and run back: shoulder counter-rotation following the stride
(right shoulder forward as the left leg steps back, and the other way), scaled from her forward walk/run. Cards slide-4,
strafe-4, back-4; stills and clips to the coordinator before republishing.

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

- **Page 5 published** (2026-12-04): https://claude.ai/artifact/44CBBtVgcDcJN8JYkuPyiK (capabilities db and comments,
  marks in `approvals`, empty at publish; cards slide-5, strafe-5, back-5, plus dash-set-2, lock-camera and crouch
  carried). Built with mkpage.py from scratch `mt/page5src/spec.json`, then the slide card given an audio player for
  `clips/slide-scrape.ogg` (mkpage has no audio field: an `audio` key on the item and one `i.audio ?` element patched
  into the built page's card()). The coordinator passed QA on all of round 5. Full tsc clean. Awaiting David.
- Round 5 detail (material in scratch `mt/r5`):
  Material in scratch `mt/r5` (never committed); `r5/before.glb` is page 4's four changed clips (from 2771c9079).
  Commits: 005373b12 (HerTech), 4dd608690 (slide FX).
  - Slide: the "circle" was the dash cooldown wisp (WISP swirls at the ankles) and the dash-ready swirl firing during
    the slide (it follows a dash): PlayerAvatar skips both while `state.mode === "slide"` (f.ready still updates, so
    the swirl doesn't fire late). `slideBurst` is now a small low `dustLow` puff (3, alpha 0.55, speed 1.2 to 1.8,
    spread 1.25) at the lead heel, the ground's grains at half, and one SLIDE_SCUFF where she drops. No skid sound
    exists in `public/audio/sfx` (vb-dive and footstep still play).
  - Jog strafe: arms averaged over +-0.06 s (`armAt`, 7 samples, `square`), the peak arm turn 36 to 26 deg per 1/59 s
    step; her-pops StrafeJogL/R now 31 (a foot). Walk strafe untouched (rbxmx unchanged).
  - Walk back twist 1.2 (chest +-19): passed QA. Jog back (QA: hands still at chin height): twist 0.47 (chest +-24),
    `arms = { lift = 20, amp = 0.7, out = 8 }`: the forward jog's own arm swing in the world at 0.7 about its mean
    (`swingAbout`), raised 20 of the chest's 46 deg uprighting, opened 8 deg; hands peak about 0.6 under the shoulder
    (the forward jog 0.26 over it), waist margin 0.94 (Jog 0.93). fbb3544c1. `r5/still-back-jog.png` has the forward
    jog column (scratch `mt/jogsheet.py`).
  - Slide scrape (QA asked for it): `slide-scrape.ogg`, ElevenLabs `eleven_text_to_sound_v3`, one take, 17 credits
    (flow lGYdpkyCrCptPxcDJlNu; prompts cap at 450 characters, so the style sheet is shortened). Raw 22.6% over 5 kHz,
    centroid 3.5 kHz: high shelf -6 dB at 4.5 kHz and a 7 kHz low-pass, then master.py actions: -18 LUFS, true peak
    -5, 0.32 s, 3.5% over 5 kHz, centroid 1.95 kHz. Plays at the drop (1, 0.5) under vb-dive. SOURCES.md and
    MANIFEST.md rows. 530d848ba. Scratch `mt/spec.py` measures a wav.
  - juice.test 19 passed, audio.test and audioFiles.test 22 passed; eslint clean on juice.ts, juice.test.ts,
    PlayerAvatar.tsx, audio.ts.
- **Page 4 published** (2026-12-04): https://claude.ai/artifact/8vpcTnGQKAYQQnhUrfo3eQ (capabilities db and comments,
  marks in `approvals`, empty at publish; cards slide-4, strafe-4, back-4, plus dash-set-2, lock-camera and crouch
  carried as approved). Built with mkpage.py (`~/Developer/claudebrain-tools/review-page/`) from scratch
  `mt/page4src/spec.json`; its clips and stills are in scratch `mt/page4src` and `mt/r4` (never committed). The
  coordinator passed QA on all three (back after the twist was raised). Awaiting David.
- **Round 4 commits:** 7bd4aa07d slide smoke, 33512eb9e strafe arms and back shoulders, 166c5ba02 stronger back twist.
- **Slide smoke** (juice.ts `SLIDE_SMOKE`): size 0.88 to 1.08 (was 0.58 to 0.72), grow 2.6, spread 1.3, alpha 0.32 (was
  0.55), life 0.4 to 0.55 s (was 0.7 to 1), fadeIn 7. Per-ground table unchanged. The heel dust is unchanged.
- **Strafe arms** (HerTech `strafeFix`): each arm is the gait's own (swing counter to the legs, its elbow and hand),
  its swing plane yawed `SWING_YAW` 45 deg into the travel, and carried up `armLift` (jog 20 of the chest's 40; the full
  40 put the jog's forward pump at her chin). `HANG` now only holds lift, armLift, headLift, reach, hop.
- **Back shoulders** (HerTech `reversed`, arg `twist`): the chest yaws a further twist x her hips' own yaw (the gait's,
  so it follows the stride; contralateral, kept per the coordinator: the shoulder opposite the leading leg comes
  forward), the head keeps its facing. Coordinator QA: 1.6 and 1 (chest +-22, +-33) didn't read, so WalkBack 2.5 (chest
  +-30, hips +-8.6) and JogBack 1.35 (chest +-39, hips +-17), 166c5ba02. Hands clear the pelvis as in the forward
  gaits. Shown in `r4/still-back-walk.png`, `still-back-jog.png` (top with a red shoulder bar, front, behind; page 3 vs
  round 4 at both stride extremes), `sbs-back.mp4`, `sbs-jogback.mp4`, `still-game-back.png`. Scratch
  `mt/render_view.py` (render_clip.py plus views `top` and `chase`, env BAR=1 for the shoulder bar; rend.sh uses it),
  `mt/backsheet.py`.
- **Coordinator QA (2026-12-04):** slide-4 and strafe-4 approved for the page (keep the jog's 20 deg arm raise).
- **Self-QA:** her-pops StrafeL/R 9, StrafeJogL/R 34 (an upper arm; the Jog itself 53), WalkBack 9, JogBack 50 (at the stronger twist too); legs
  unchanged (no misses). vitest juice.test 19 passed, eslint clean on juice.ts.
- **Page 3** (2026-12-04): https://claude.ai/artifact/7AawkjQCg2VjPoiMmZBx79. Round 3 head: see `git log` (63d872f79 slide shot, the jog side-shuffle commit before it, ba2114167 smoke step, 8c3ea8e50
  jog strafes stood up, 9ff7c781d arms, strafes re-derived, slide smoke; merges 7f167be8b of game/movement a4e72361f
  and 11026a1df of f7fc021e8).
- **Merged game/movement** at f7fc021e8 (Raiden's walk 1.46 stride, played at 1.8 m/s; the jog Raiden's run, 7.5
  stride, at 5.3 m/s). Conflicts: BodyAnims (HerRaiden now inside HerLoco), mods.sh, Character (`gaits` plus
  `directional`), ModelBody (MODEL_BODY_GAIT; STRIDES: strafes 1.46, jog strafes and JogBack 7.5, CrouchWalk keeps the
  round 2 4.9416 x 0.6).
- **Round 3 strafe arms (replaced in round 4)** (HerTech `strafeFix`, table `HANG`): each upper arm hangs by her side in her root's frame (walk out
  13, back 3, sway 6 timed to the gait's own arm swing, elbow 14; jog 14, 2, 10, 30), hands in line; no guard, no
  cross-body swing. Chest and head as round 2. The jog leans 56 deg (hips and chest), so the jog strafes get `lift` 40
  (hips before the legs are re-solved, chest by the same) and `headLift` 22: 16 deg lean, head 3 to 10 down.
- **Jog strafes are a side-shuffle** (coordinator: the turned jog split her legs "like a jumping jack"): `turned`'s
  `shuffle` scales each foot's reach along the travel from the hips by `reach` 0.58 (spread 4.23 to 2.45 studs) and the
  hips' and feet's rise over their lowest by `hop` 0.5; stride 7.5 x 0.58 (`T.stride`, ModelBody STRIDES), so at 5.3
  m/s the rate is 1.22. The knee pole comes from the gait's own foot (from the scaled one it flipped the leg 180 deg).
- **Re-derived:** StrafeL/R and WalkBack from the approved walk; StrafeJogL/R and JogBack from the 5.3 jog.
  CrouchWalk, Dash and the slide clips keep their committed (approved) rbxmx: the local export now writes them about
  1 deg different (HerLoco's new run feeds them). **Coordinator (2026-12-04): the Studio sync carries the committed,
  approved rbxmx for CrouchWalk, Dash and the slide set, not the drifted source** (David approved those exact clips).
- **Round 3 slide smoke (round 4 changed its recipe)** (juice.ts `SLIDE_SMOKE`, `SLIDE_SMOKE_BY`): one soft billboard puff a beat 0.35 u behind the seat,
  life 0.7 to 1 s, drifting back, grow 2.1, alpha 0.55 times the ground's (soil and sand 1 at size 1.15, grass 0.7,
  wet sand 0.75, snow 0.85, stone and boards 0.75 at 0.95, water none; the first values, 0.4 and 0.55, barely read
  on the paving). DeepSeek worker, 2 rounds (one a redo after the
  worktree was deleted by another lane's script), brain-reviewed.
- **In game:** `mt-sprintslide-s` (the page's shot: a dash, the sprint held 0.2 s, a 0.55 s slide on the wide paving,
  the camera south, pulled back and raised over the grass: dist 5.2, h 3; trimmed to 1.45 s and the bottom strip cropped,
  where a resident walked past). `mt-sprintslide` (the low camera), `mt-dashslide` (16 m/s), `mt-strafe` (lock on, walk
  and Shift jog). Shift alone tops out at the 5.3 jog, so `mt-slide` only slides 1.7 m now. From the north side the
  plaza's lamps, benches and walls block the shot.
- **Self-QA:** her-pops StrafeL/R 9 (Walk 8), StrafeJogL/R 31 at rate 1 (the Jog itself 53);
  no leg misses; ankles within 0.11 studs of the gait's.
- Gates: tsc clean, eslint clean on changed files, vitest movement/character/net/perf 415 passed (RodAura's 3 failures
  predate this lane).
- **Studio: MovementTech re-sync pending** until Studio is back: everything since place version 45 (round 2's list
  plus rounds 3 to 5's strafes and backs: StrafeL/R, StrafeJogL/R, WalkBack, JogBack). No Studio instance was connected.
- Page 2: https://claude.ai/artifact/NvVwiMUF5avuJfNJE6GSe8. Page 1: https://claude.ai/artifact/AsLrRmQ82SwAV25HBZ3f3i.

## Next

1. Wait for David's page 5 marks (the coordinator relays them). Redo cards per his marks; republish with new card ids.
2. Studio re-sync, left pending until Studio is back (coordinator, 2026-12-04). When the coordinator hands over
   tethos-kit: re-sync `ReplicatedStorage.MovementTech.HerTech`
   and `ServerStorage.RBX_ANIMSAVES.MovementTech` as in round 1 (a temporary `MovementTech._build` folder, check key and
   pose counts against the local export, remove the build folder). For CrouchWalk, Dash and the slide set, load the
   committed rbxmx files, not clips built from HerTech's source (about 1 deg drift).

## Tools and gotchas

- **Round 3 tools (scratch `mt/`; tmp cleanup wiped round 2's):** `rend.sh <glb> <out> "<clip> <view> <frames>"...`
  (render_clip.py from any GLB, LOOP=1; run under the Blender lock), `sbs.py <out.mp4|png> <frames> "label=dir"...`
  (labelled panels: a looping H.264 clip or a still strip), `luau/arms2.luau` (arm directions, hands vs hips),
  `luau/lean.luau` (chest or head and hip world lean), `luau/legs.luau` (leg misses, ankle heights vs the gait).
  `r2-clips.glb` is the page 2 clip file (the before). Page 2's cards: `page2/items.json` (from its index.html).
- **Her clip file** `art/characters/r15/out/r15_dl_girl_g15_h115_clips.glb` is gitignored: a recreated worktree has
  none. Copy the `r15_dl_*` files from the movement worktree's `out/`, then `cd web && node scripts/roblox-anim.mjs
  ../art/characters/r15/studio/her --rig <clips glb> --out <same> --hip 2.95`.
- After `export.sh`, keep only this round's changed clips: `git checkout --` every other `studio/her/*.rbxmx`.
- her-pops.mjs is not on this branch: `git show a7dae6be4:web/scripts/her-pops.mjs` into web/scripts, run, delete.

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

## David's page 5 marks (2026-12-04, relayed by the coordinator)

Every card approved: slide-5, strafe-5, back-5, crouch, dash-set-2, lock-camera. **The lane is fully approved.** Next: merge into game/body-push (coordinator), and the MovementTech Studio re-sync when tethos-kit is open.
