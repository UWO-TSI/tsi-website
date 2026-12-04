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

**Page 6 marks (2026-12-04, https://claude.ai/artifact/EAiSWzhx35yzReQmF1C342, relayed by the coordinator).** Page 6
approved. sprint-6: "only 2 and 4 is good, keep and make that as the proper animation now, remove 1 and 3". Clips 2 and
4 were s6-full-quarter and s6-full-realtime (the raised top speed), 1 and 3 the base ones: the full smear plays in
normal play now (the top-speed gate removed), the pre-frame and the page 6 timing kept. **The lane's movement work is
fully approved.**

**Page 5 marks (2026-12-04, https://claude.ai/artifact/KKzmDfK78hJvTa6GU4AJVD, relayed by the coordinator).** Everything
approved except sprint-5 (redo): "ok looks goot, its just the placement of the dash blur frame is not timed well, its a
little late, fix that then were good to go". Coordinator: move the smear (pre-frame and full frame) earlier so it lands
on the fastest part of the limb swing; measure where it fires now against the limbs' peak angular speed in the Run
cycle and in the dash-into-sprint swap; lead the peak by about 1 to 2 frames at 30 fps, before and after in ms;
quarter-time strip before and after (base and raised) to the coordinator; then page 6 with only sprint-6 new.

**Page 4 marks (2026-12-04, https://claude.ai/artifact/FGbzSqa7iRv78i1mcaHF3p, relayed by the coordinator).**
- Approved, keep as they are: idle, jog-4, jump-poses, jump-stills, numbers-2, numbers-3, overlay-2, runjump-4,
  sheet-4, startstop-3, walk-3.
- roll-4 (approved): "looks a bit messy but it works" (leave it).
- game-3 (approve, with a note): "make the actual speed of walking a bit faster and same with jog slightly faster, both
  slightly slightly faster, and then when you upgrade your agility stats in the future and ur max speed goes up, you can
  unlock the 4th blur animation at top speed"
- jump-4 (redo): "ok air time too long now, also height also too tall, shorter jump and shorter float. have it short and
  quick for beginning we will do character trait upgrades that change that later"
- sprint-4 (redo): "rn running blur only has 1 frame, but i n the reference they have a small preframe the fram before
  the blue where theres a little but of the blur on the legs and arms, have that, also our blur should be the characters
  color, so our character is beige so the blur is beige, if the character is black it matches, if the hcararcter wears
  clothes it will match the clothes colors"

**Page 5 brief (coordinator, 2026-12-04).** Walk and jog about 5 to 8 percent faster, the playback rates scaled with
the speed (no foot skate), old and new m/s stated. The 4th blur tier gated behind one named speed constant above today's
base top speed (a future agility stat raises it; no stat system now): base play shows tiers 1 to 3 only, the 4th works
when the cap is raised, a test for both. Jump: lower apex, shorter hang, short and quick, height and hang in named
constants for trait upgrades; keep the approved poses and the run-jump, re-check the landing timing; report the obby
reach and any step that becomes unreachable. Sprint smear: a pre-frame (one frame before the full blur, a light partial
smear on the arms and legs only, as in the reference); the smear in her actual colours per material (port body-push's
cda9cac2c in limbSmear.ts first: head and hair ghost with the torso, each ghost its material's colour every frame), then
the limbs and the pre-frame; stills of beige, a dark skin tone and one clothed look. movement-tech also touches
limbSmear.ts: keep the change contained and say what changed. Clips at quarter time with the pre-frame visible. Card ids
game-5, jump-5, sprint-5; stills and clips to the coordinator before republishing as page 5 with the approved carried.

**Page 3 marks (2026-12-04, https://claude.ai/artifact/61g2z6ikj2yPcFrRJymCXw, relayed by the coordinator).**
- walk-3 (approved: the walk at 1.8 m/s on her dev body stands), startstop-3, game-3, numbers-3, idle, jump-poses,
  jump-stills, numbers-2, overlay-2: approved.
- jog-3 (redo): "should still slow down a bit more"
- jump-3 (redo): "allow jump to jump higher and float in the air air time more, the roll animation needs rework, jump while running is buggy"
- roll-3 (redo): "needs to be completely remade properly look and research what normally human anatomy looks like dyuring jump roll and find reference videos to use"
- sprint-3 (redo): "the blur is still not done right, i dont want you to recreate the blur at this point i want you to take the blurred white effect, isolate it and connect it to our model. so isolate and take the blur and place it ontop of our model"

**Page 4 brief (coordinator, 2026-12-04).** Jog slower again (about 5.2 to 5.5 m/s, the clip at or below its natural
rate, feet planted, thresholds consistent; commit early for movement-tech). Jump higher with more float (lower gravity
near the peak or a short apex hover; numbers before and after; compare with the obby's step and ledge heights); fix the
running jump (trace the clip state and sim mode through a running jump and landing). Roll remade from real references
(parkour or safety shoulder roll: key poses and timings with links in this file; references only, nothing committed).
Sprint blur: isolate the target's white smear (frames 10/11, 18/19 and the fringes) with alpha into a flipbook sprite
sheet, played on camera-facing quads on her limbs at the swaps with the target's timing; replaces the procedural
crescents for the sprint; keep limbSmear's API; credit hovark_ (row 348) in the spec and a credits note by the asset;
commit only the isolated sheet. QA: 30 fps side-by-sides and strips; in-game jog, running jump, high jump, roll off the
1.5 m ledge side on, sprint swap; stills to the coordinator before publishing "movement page 4" (new card ids, carrying
the approved).

**Page 2 marks (2026-11-29, relayed by the coordinator; marked after page 1 round 2, so they settle the gaits).**
- raiden-run (redo): "raiden run slowed down should be jog and round 2 sprint should be the sprint speed, except round 2 sprint needs rework with the blur"
- raiden-walk (redo): "raiden walk is good but make the cahracter chest and head a little less down"
- raiden-idle (approve): "approved idle". The coordinator's reading: keep the already-approved idle (round 1), not Raiden's.
- jump-poses, jump-stills: approved.
- jump-game (redo): "no double jump yet, the roll in ground animation needs to be redone, roll only if falling from higher level, no ground shake when jumping"
- raiden-jog, raiden-game, raiden-pick, raiden-later, jump-questions: redo, no note (they follow from the above).

**Page 1 round 2 marks (2026-11-29, relayed by the coordinator).**
- run-2 (redo): "the blur is not matched properly, look at it frame from frame, find the best way to show the blur"
- game-2 (redo): "why is the jog so awkward, i will give running references for you to copy"
- jog-2 (redo): "that jog animation is horrendous"
- walk-2 (redo): "walk slowed and normal strides, i will give reference"
- stop-2 (approve): "make the animation continuous when sprinting"
- numbers-2, overlay-2: approved.

**Page 3 brief (coordinator, 2026-11-29).** Jog = Raiden's run slowed, played near its natural rate (about 7.5 m/s at
rate 1), Shift's speed set so it reads as a jog; drop the round 2 Jog. Walk = Raiden's walk with the chest and head less
bowed, the walk speed lowered so it plays near a natural rate (its carry is about 1.5 m/s at rate 1); the number and the
before/after on the page. Sprint = round 2's, the smear reworked frame by frame against the target's smear frames
(10/11, 18/19) and shown on the swap frames only; keep limbSmear's API (movement-tech calls `trigger`) or say so. Re-fit
RunStart and RunStop so start, jog, sprint and stop flow with no pop. Jump: double jump off (code kept behind its flag);
roll only on a fall from a higher level (landing below take-off by more than X, from the terrain's level heights); a
running jump lands on her feet; redo the roll on her body; no shake on an ordinary landing (big fall only, or none: say
which). Publish "movement page 3", new card ids, carrying idle, numbers-2, overlay-2, jump-poses, jump-stills. David may
send running references for the jog and walk.

**Page 2 brief (2026-11-29, relayed by the coordinator).** David pasted the handoff source list and said "read these
and use these as the bases for the movement reference". Task 1: retarget Raiden's run, walk and idle onto her (his call
per gait: Raiden base, round 2, or a blend), synced to walk 7.4, jog 12, sprint 16, side by side with round 2 and the
target. Task 2: the jump set from FlameMagicMoveset's double jump and flip, day3's jump particle and day4's landing sound
and shake, plus his page 3 jump notes. Coordinator answers: (a) on her dev body, FlameMagic's double jump with a
re-authored flip on a second Space tap, Space held still glides, out of combat's Air Step; whether it is universal or a
mountain unlock (progression stage 3, `moveUnlocks.ts`) is a question on the jump card. (b) The game's land SFX, louder
on a heavy landing; day3/day4 numbers onto `shakeCamera` and juice.ts's dust; say day3's emitters are missing.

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

- **Fully approved** (David, page 6, 2026-12-04). Head after this commit (see `git log`): the full smear frame plays on
  every swap in play. Removed: `BASE_TOP_SPEED`, `SMEAR_FULL_SPEED`, `update`'s `speed` and `topSpeed` arguments, dev
  `window.__smearTop`. **For the movement-tech merge:** `LimbSmear.update(dt, weight, phase?)` (the third argument is
  now the sprint clip's phase; page 5/6's speed and topSpeed are gone), `LimbSmear.stage`, `ClipRig.phaseOf(name)` in
  `Character.tsx`. Gates: tsc, eslint clean; vitest limbSmear and gaits 14/14.
- **Page 6 published** (2026-12-04, https://claude.ai/artifact/EAiSWzhx35yzReQmF1C342, db `approvals` (empty at
  publish), comments; built with `mkpage.py` from scratch `mv/p6/page6/spec.py`, page 5's cards merged in, clips copied
  server side). New: sprint-6 (the smear timed on the swing: pose-aligned before/after strip, quarter-time, real-time and
  dash clips); carried as approved: game-5, jump-5 and everything carried on page 5. Coordinator QA passed. Awaiting David.
- **Page 6 work** (head after 4b79e0cc1; spec "Page 6"): the swap now plays on the sprint clip's own frames. The whips
  peak at Run frames 0.75 and 10.75 (`SWAP_PEAKS`); the full frame starts `SMEAR_LEAD` 1 frame before each and lasts 1.2
  frames, the pre-frame the 1.2 frames before. Before: the full frame started 23 ms after the peak (raised, rate 1.25),
  the pre-frame 19 to 24 ms before it; after: full from 26 ms before to 7 ms after, pre-frame 59 to 73 ms before.
  **For the movement-tech merge:** `LimbSmear.update(dt, weight, speed?, topSpeed?, phase?)` (5th optional argument, the
  sprint clip's phase; without it the old fast-tip trigger), `LimbSmear.stage` (public), and `ClipRig.phaseOf(name)` in
  `Character.tsx`; ModelBody passes `body.r.phaseOf("Run")`. Dev `window.__smearLog` (each stage's start with the Run
  frame). Gates: tsc, eslint clean; vitest limbSmear 10/10.
- **Page 5 published** (2026-12-04, https://claude.ai/artifact/KKzmDfK78hJvTa6GU4AJVD, db `approvals` (empty at publish),
  comments; built with `mkpage.py` from scratch `mv/p5/page5/spec.py`, the approved page 4 cards merged in from page 4's
  `index.html` and their clips copied server side). Cards: sprint-5 (stills of base and raised top speed on beige, dark
  skin and a red top with navy trousers; quarter-time and real-time clips), game-5, jump-5 (obby numbers in plain words);
  carried: jog-4, runjump-4, roll-4 (with David's note), sheet-4, walk-3, startstop-3, numbers-3, idle, numbers-2,
  overlay-2, jump-poses, jump-stills. Coordinator QA passed. Awaiting David.
- **Page 5 work** (head after 2b54f67dc; spec `specs/movement/raiden-and-jump.md`, "Page 5"):
  - Walk 1.8 to 1.92 m/s, jog 5.3 to 5.65 (`MODEL_BODY_GAIT`, HerLoco `GAIT`), rates follow speed over stride; RunStart
    and RunStopL/R re-exported. `longJumpAt` = 0.92 x 16 over the jog. Her Roll untouched (still keyed to 5.3, approved).
  - Jump: `BASE_JUMP_HEIGHT` {1.25 m, 0.32 s}, `BASE_JUMP_HANG` {2, 0.45}, fall 1.2: held apex 1.34 m, airtime 0.79 s,
    float 0.33 s; grab reach about 2.5 m (village step and forest tiers out of reach again).
  - Smear (`limbSmear.ts`): the pre-frame (fringe cells 09/18 on every moving limb for `SMEAR.hold`, then the full
    frame); the full frame gated by `SMEAR_FULL_SPEED` 19 over `BASE_TOP_SPEED` 18 (sim `momentumCeiling`), needing both
    `update`'s `speed` and `topSpeed` (new optional args; `trigger` unchanged); per-limb colours (`colB`, `ring`
    attributes: upper part's colour within the knee or elbow radius, lower part's past it), tone mapped; pre-frame teeth
    lifted `PRE_LIFT` 0.12 toward white; flipbook pulled `PULL` 0.35 m toward the camera; fringes grow from the limb's
    surface (`limb.half`).
  - **For the body-push merge:** body-push's cda9cac2c (head and hair ghost with the torso) was cherry-picked, then its
    ghost machinery removed in 2b54f67dc (`ghost()`, `ghosts`, `ghosted`, `TORSO`, `HEAD`, `HEAD_BONE`): any see-through
    copy read as the sky's pale blue on every look (coordinator QA), so the torso, head and hair stay solid on the smear
    frame. Its test is replaced by "keeps her torso, head and hair solid in their own materials".
  - Dev hooks: `window.__smearTop` (her top speed for the smear), `window.__bodyRoot` (her rig, for recolouring).
  - Gates: tsc clean, eslint clean on changed files, vitest limbSmear and gaits 14/14. Worker rounds: 0 (small
    judgement edits by the lane).
- **Page 4 published** (2026-12-04, https://claude.ai/artifact/FGbzSqa7iRv78i1mcaHF3p, db `approvals` (empty at
  publish), comments; built with `mkpage.py` from scratch `mv/p4/page4/spec.py`, the approved page 3 cards merged in from
  page 3's `index.html` and their clips copied server side). Cards: sprint-4 (target vs hers at real time and a quarter,
  the swap strip), sheet-4, jump-4 (page 3 vs page 4 numbers, the obby note), runjump-4, roll-4 (reference strip, 30 fps
  side by side, the ledge in game), jog-4; carried: walk-3, startstop-3, game-3, numbers-3, idle, numbers-2, overlay-2,
  jump-poses, jump-stills. Coordinator QA passed on the stills. Awaiting David.
- **Page 4 work** (2026-12-04; spec `specs/movement/raiden-and-jump.md`, "Page 4"):
  - Jog 6.5 to 5.3 m/s (f7fc021e8, sent to the coordinator for movement-tech): Raiden's run at rate 0.71; RunStart and
    RunStopL/R re-exported.
  - Jump (`MODEL_BODY_JUMP`): 1.75 m / 0.4 s, fall 1.1, hang 2.6 m/s at 0.16: held apex 1.78 to 2.55 m (2.52 measured in
    game), airtime 1.2 to 2.0 s, float 0.72 to 1.42 s. The running-jump bug (trace `mv6-jumptrace`): every jog jump was
    a long jump (0.45 m, 0.37 s, wind-up clip in mid-air then AirFast), and a held Space chained hops from the wind-up;
    fixed with `longJumpAt` 2.78 (only at the round 2 sprint) as high as her jump, and PlayerAvatar `RUN_TAKEOFF`.
  - Roll remade (HerLoco `roll`: `ROLL_KEYS`, `ROLL_SURF` measured skin points, `ROLL_BACK` carried against travel):
    0.9 s, her `rollTime` 0.85; contact hand, forearm, back, left shin, right foot, never the head; mesh check within
    2.6 cm except two 6.4 cm samples; fastest bone turn 34 degrees a 60 fps frame.
  - Smear: the target's own white smear isolated (scratch `p4/sm/key.py`, `band.py`, `pack.py`) into
    `web/public/assets/game/fx/sprint-smear.png` (credits in `CREDITS.md` beside it), played by `limbSmear.ts`
    (`SHEET`, `flipbook`); the dash keeps the procedural crescents (`trigger`).
  - Dev hook: `window.__bodyClip` (ModelBody) and the trace's clip, long flag, y and vy; shoot steps `eval`, `down`,
    `up`, `burst`; sessions `mv6-*`.
- **Page 3 published** (2026-11-29, https://claude.ai/artifact/61g2z6ikj2yPcFrRJymCXw, db `approvals` (empty at
  publish), comments; built with `mkpage.py` from scratch
  `mv/page3/spec.json`, untracked: its clips hold target frames). Cards: sprint-3 (smear strip and side-by-sides),
  walk-3 (the walk speed 7.4 to 1.8 as David's choice), jog-3, numbers-3, startstop-3, game-3, jump-3, roll-3; carried:
  idle, numbers-2, overlay-2, jump-poses, jump-stills. Coordinator QA passed on the stills; the sprint and roll
  clips were reshot side on (sprint on the meadow off the plaza line at z 43, roll off the move lab's 1.5 m ledge).
  Awaiting David.
- **Studio sync pending** (coordinator: queue body-2m, movement-tech, then this lane). When tethos-kit is handed over:
  HerLoco, HerRaiden, RBX_ANIMSAVES.Movement (Walk, Jog, Run, RunStart, RunStopL, RunStopR, Roll; drop the old Jog
  there). **BodyAnims:** Studio's copy is body-2m's (436870153 at last check). Replace it only if its hash equals this
  branch's BodyAnims before 1ea3f771f; otherwise merge just the Raiden removal (the two lines that merged
  `HerRaiden.clips`) into Studio's copy. HerRaiden no longer has `clips` (only `H.loop`, `H.G`), so Studio's BodyAnims
  must lose those lines or it errors.
- **Page 3 code** (head after ed85a1d25):
  - Gaits: Walk = Raiden's walk lifted (`HerRaiden` `G.walk.chest` 7, `head` 5), Jog = Raiden's run, both via `H.loop`
    (shifted so the left foot lands at 0); Run = the round 2 sprint (its elbow pole fixed: a forearm flipped at the
    swap). `L.stride` Walk 1.46, Jog 7.5, Run 16. Round 2's `JOG_G`, `WALK_G`, `gait()` and page 1's `run()` removed.
  - Her speeds: ModelBody `MODEL_BODY_GAIT` {walk 1.8, sneak 0.54, sprint (Shift) 6.5}, her body only; `ClipRig.gaits`;
    `locomotion` thresholds at the geometric means (3.42 and 10.2, kept to 0.9 and 0.92 of them).
  - RunStart (1.2 s, from Idle only) into the jog, feet pinned, last frame = Jog frame 0; RunStopL/R re-based on the jog
    (6.5 m/s), first 5 frames the jog carrying on; the stop fires from Jog or Run only once `m.sprint` is off.
    `HerLoco` `GAIT` must match `MODEL_BODY_GAIT` and the sim's response/build/stop.
  - Roll: `HerLoco` `roll` (0.5 s), her `rollTime` 0.5.
  - Jump: `airJumps` 0; sim `rollBelow` (her 1 m) with `leftY`; the shake only on `roll`/`recover` events.
  - Smear: limbSmear.ts rewritten (one smear frame a step: limbs hidden, torso ghosted, bowed billboard crescents;
    fringes either side); API unchanged. render_cycle.py draws the same.
  - Gates: tsc clean, vitest sim/gaits/clips/clipRig/limbSmear 121 passed.
  - Worker rounds: DeepSeek Flash 2 (the web wiring: speeds, gaits, start/stop wiring, rollBelow, shake, bodybase
    removal); the clips, smear, renders and shoots by the lane.

- **Page 2 published** (2026-11-29, https://claude.ai/artifact/QDdimeeUWM9g8nvhtvZASp; db `approvals`, comments). Cards:
  raiden-run, raiden-jog, raiden-walk, raiden-idle, raiden-game, raiden-pick (per gait: Raiden, round 2 or a mix),
  jump-stills, jump-poses, jump-game, jump-questions (double jump: everyone, mountain unlock or not at all; Shift or
  double-tap W), raiden-later. Built with `mkpage.py` from scratch `mv/page2/spec.json` (untracked: its clips hold
  target frames). Awaiting David. Spec: `specs/movement/raiden-and-jump.md` (credits, numbers, checks).
- **Page 2 code** (head after f50cff667): `HerRaiden.luau` + `RaidenData.luau` (the R6 keys, retargeted; clips
  RaidenRun, RaidenWalk, RaidenIdle), dev `?bodybase=raiden` in ModelBody (Raiden as her Walk/Jog/Run/Idle at strides
  1.46/7.5/7.5, smear off). Jump set: sim `airJumps` (0 in the base kit) / `airJumpDelay` 0.25, `MoveInput.airJump`
  (latched in MoveSim), event `airjump` (kept off the wire: localAvatar, botBrain, protocol.test), no recover stagger after
  a double jump; ModelBody `MODEL_BODY_JUMP` (the draft's tuning plus airJumps 1); PlayerAvatar tap/hold in the air,
  `ANTIC` 0.1 on her body, dust after the wind-up, `AIR_JUMP_DIP` 1 m over 0.5 s, `LAND_SHAKE` 0.15 / 8.7; HerLoco
  `WINDUP`, `AirFast`, `AirFlip` (catalogue entries added: a clip missing from the catalogue counts as a loop and never
  plays as a one-shot). Not synced to Studio (tethos-kit untouched this round).
- Gates: tsc clean, eslint clean on changed files, vitest movement/character/net 589 passed; 4 failures predate this
  work (RodAura x3, look.test art vs web catalogue sync).
- Worker rounds: DeepSeek Flash, 2 (the web wiring); the retarget, clips, catalogue, recover fix and evidence by the lane.

- **Page 1 round 2 published** (2026-11-28, same URL https://claude.ai/artifact/5W2vz8k66dwMf1GfUvf13i; cards run-2,
  game-2, stop-2, jog-2, walk-2, overlay-2, numbers-2, idle carried). Built with
  `~/Developer/claudebrain-tools/review-page/mkpage.py specs/evidence/movement/page-1/spec-r2.json` (untracked; its clips
  hold target frames and live in scratch `mv/r2/v/`). Passed the coordinator's QA (stills and overlay). Awaiting David.
- **Head:** see `git log` (round 2 is 19ee7697b plus the fix commit after it; the smear alone is c32576539, for
  movement-tech to merge).
- **What round 2 is** (spec: `specs/movement/target-breakdown.md`, Round 2):
  - Sprint = clip Run (`HerLoco` `sprint`): 20 frames at 16 m/s (3 steps a second, 5.3 m a step), each step a 2-frame
    swap and an 8-frame flight that eases into the split (3 frames) and holds it. Legs placed from her hip in studs
    (`SPRINT_FOOT` keys {frame, forward, down}), hips 1.95 studs up at contact (page 1: 1.19). Arms, chest and lean are
    page 1's 16-frame tables read through `to16`.
  - Jog = new clip Jog (`JOG_G` through `gait`), 0.56 s, stride 11.8933 m/s at rate 1: Shift's 12 m/s.
  - Walk (`WALK_G`): F 1.4, B 1.9, beta 0.225, swing knee 0.68; stride 4.9416: 3.0 steps a second at 7.4.
  - Page 1's `run` (16 frames, 12 m/s, 9/7 warp) stays in HerLoco only as the basis of RunStart and RunStopL/R.
  - Game: `clips.ts locomotion(speed, walk, current, jog)`: with her Jog clip, Jog above 1.25 x walk (9.25, kept to 8.5),
    Run above sprint + 0.8 (12.8, kept to 12.4) (`SPRINT_OVER`); `contactsOf` gives Jog contacts [0, 0.5]; ModelBody
    `STRIDES = { Walk: 4.9416, Jog: 11.8933, Run: 16 }`. Today's body (no Jog) unchanged (gaits.test.ts).
  - Smear: `web/components/game/character/limbSmear.ts` (`LimbSmear`: `update(dt, weight)`, `trigger(duration, dir,
    speed)`, `SMEAR` constants). ModelBody gates it with smoothstep(Run weight, 0.5, 1). The Blender renders draw the same
    sheet (`render_cycle.py`, env SMEAR=1).
  - ModelBody drops today's stand-in Dash one-shot on the ground (`groundDash`), so the sprint plays through a dash
    (coordinator 2026-11-28; movement-tech's dash set replaces it). Air dashes unchanged.
  - Her dev clip file drops RunStart, RunStopL and RunStopR (hers and the stand-ins) until they are re-fitted: build it
    with scratch `mv/buildglb.sh` (the README recipe, minus those clips, plus `tools/dropclips.mjs`).
- **Studio** (tethos-kit, handed back at place version 40): HerLoco synced, hash 484666174 (40607 bytes); BodyAnims
  436870153 and HerIK 4150580 matched before the sync. `ServerStorage.RBX_ANIMSAVES.Movement` holds Idle, Run, Walk,
  Jog (pose sums Run 792.632937, Walk 2364.55059, Jog 1257.78779, matching the local export). CreatorAnims,
  RBX_ANIMSAVES.Creator and RBX_ANIMSAVES.Her2m untouched. RunStart/RunStop not synced.
- **Checks:** planted feet hold through every stance (Luau, 600 samples a cycle); sprint touchdown from 3 cm over the
  last third of a frame; leg IK misses 0 on the sprint, up to 0.27 studs in the flight of the walk and jog (the reaching
  leg straight). Gates: tsc clean, eslint clean on the changed files, vitest gaits, limbSmear, clipRig, clips 41/41.
- Delegation: the game wiring (gaits, strides, smear first draft) was worker-built (DeepSeek Flash, 1 round,
  brain-reviewed); the clips, the smear trigger, the dev double-mount fix and the evidence tools by the lane.

## Roll references (page 4; reference only, nothing committed: videos and frames stay in scratch)

Videos:
- Endless Reference, "Forward Roll Animation Reference | Athletic Male | Realtime" (side and front, 25 fps):
  https://www.youtube.com/watch?v=4_j3lt4Jg0c (grid overlay: https://www.youtube.com/watch?v=MWHP6Z5HRkU). The key
  poses below are read off it.
- StormFreerun, "Parkour Roll Tutorial | Learn Parkour": https://www.youtube.com/watch?v=7F2ghynVfMU (0:04, a drop off a
  wall landing into a roll).
- Ryan Doyle, "Parkour Roll Tutorial": https://www.youtube.com/watch?v=RgPd29MlHpg.
- Freedom in Motion, "How to do a Parkour Roll!! (Shoulder Roll)": https://www.youtube.com/watch?v=W7hzLcckbpc (2:24,
  a box drop into a roll).
- Origins Parkour, "Ultimate Parkour Roll Tutorial": https://www.youtube.com/watch?v=m-rIsUMjq5U; TappBrothers, "How to
  Land, Roll & Fall Safely": https://www.youtube.com/watch?v=2vSyoMoh1F4.

Text:
- JSSM 2013 (parkour roll vs precision and traditional landings): "an initial forefoot landing immediately followed by a
  shoulder roll leading with one side of the body and finishing on the opposite side"; 0.75 m drop; peak force at about
  80 ms (2.9 body weights, against 5.2 for a stiff landing). https://www.jssm.org/jssm-12-122.xml-Fulltext
- Coach Jon Magno (Lost Art of Handbalancing, "Parkour From Scratch #1"): roll from the trap or scapula, not the
  deltoid, "from your shoulder to your opposing hip", abs crunched. https://lostartofhandbalancing.com/4500-2/
- The guides agree: hands in a diamond ahead, the lead shoulder drops, the chin tucks to the opposite armpit, the back
  leg pushes over, the trailing leg folds under and its shin and heel land next, up from between the tailbone and hip
  into the run. https://parkour.fandom.com/wiki/Breakfalls (search snippet), https://breakingmuscle.com/how-do-you-roll-gymnastics-vs-parkour/

Key poses (Endless Reference, frame n at 25 fps; time from the fold) and hers (HerLoco `ROLL_KEYS`, u of 0.9 s):

| Pose | Reference | Hers |
|---|---|---|
| fold: deep squat, chest over the front knee, arms reaching | n44, 0 | u 0.14, 0.13 s |
| reach: hands to the floor ahead, back leg long behind, head turning in | n50, 0.24 s | u 0.26, 0.23 s |
| hands: elbows give, hips rising over, back leg leaving the floor | n54, 0.40 s | u 0.31, 0.28 s |
| shoulder: the back of the right shoulder down, legs over | n58, 0.56 s | u 0.38, 0.34 s |
| back: across it on the diagonal, legs tucked | n62, 0.72 s | u 0.52, 0.47 s |
| hip: onto the left buttock, chest coming up | n66, 0.88 s | u 0.66, 0.59 s |
| up: on the folded left shin, right foot planted | n72, 1.12 s | u 0.82, 0.74 s |
| run: rising off the right foot | n80, 1.44 s | u 1, 0.9 s |

The reference enters from a walk; hers from a 5.3 m/s landing, so the same order runs in 0.9 s (the time her body
takes to roll the distance her speed carries her: shorter and the ground contact skated).

## Source inventory (handoff `source/`)

| File | What it has | Use |
|---|---|---|
| RaidenShowcase.rbxl | R6 rig `katlel7meer` with a katana. run 0.475 s, walk 0.983 s, Idle 1.661 s (59 fps keys). Also intro 14.98 s, finisher 12.61 s, outro 5.92 s, stealth 4.05 s on the hero, a camera sequence for each (`CameraController.AnimSaves`), and victim rigs: for cutscenes and a combat finisher later | Retargeted for page 2 (`HerRaiden.luau`, `RaidenData.luau`; spec `specs/movement/raiden-and-jump.md`). Synced, the walk needs rate 5.07 at 7.4 and the run 1.6 / 2.13 at 12 / 16. |
| FlameMagicMoveset-2.rbxl (RolfSpeaker; VFX Akishuru, spawner wxrv) | `StarterPack.[Fire Magic Moveset].Dash.DashHandler` with presets forward, back, left and right; DoubleJump (0.25 s after Freefall, once, CameraOffset -3 studs eased back 0.5 s Sine Out); Sprint (double tap W, WalkSpeed 30); no flip logic (V.Flip is an unused id); X.Punching, Hurt1 to 3, Knockback, FollowupPunch; client VFX scripts; CameraShaker (EZ Camera Shake) | Double jump ported (page 2). The dash and strafe-lean are lane movement-tech's; combat later: reuse the scripts and timing, re-author the animations (their ids don't load). |
| day3.rbxm | booderman529's dragonwound: the `jump` Part is emitted at HRP -2.25 as the launch starts (0.4 s in); its emitters are NOT in the file (they live in the creator's day1.rbxl) | Timing ported: her take-off dust waits for the wind-up. |
| day4.rbxm | booderman529's gravthrust: `floorland` on Landed (Roblox id only), `ShakeOnce(2.85, 25, 0, 0.45)` | Ported: her landing shake; the game's land SFX, louder when heavy. |

They're read without Studio by `rbx.py` in scratch, a small parser for the Roblox binary format (zstd chunks through
the `zstd` CLI). Recreate it if scratch is cleared: INST, PROP and PRNT chunks, with interleaved and zigzag-encoded
ints and floats.

## Next

0. The coordinator merges game/movement (mind movement-tech's limbSmear.ts and body-push's cda9cac2c ghost removal).
   Still open for David: the obby's step heights against the 1.3 m jump and the 2.5 m grab.
1. Studio sync when tethos-kit is handed over (see Status; mind BodyAnims): HerLoco (GAIT walk 1.92, jog 5.65, the new
   Roll), and RBX_ANIMSAVES.Movement RunStart, RunStopL, RunStopR, Roll.
2. Then the M1 combo against the fight numbers in `target-breakdown.md`, hit reactions and hit-stop.

## Tools and gotchas

- Sessions `mv7-smear-*` and `mv8-*` still set `window.__smearTop`, which nothing reads since the gate went.
- **Page 6 tools (scratch `mv/p6/`, `mv/p5/ang.luau`):** `ang.luau` (the limbs' fastest world turn through the
  sprint at 240 Hz: the whip peaks), sessions `mv8-smear-base|full` (quarter time, logs `__smearLog`), `mv8-dash`;
  `strip6.py` tried to label tiles from the log, but the recorded video's clock drifts from the page clock by a few
  frames: align before/after rows on the pose by eye instead (`p5/board.py`, every frame).
- **The devserver lock can be held 20+ minutes by other lanes:** `withlock.sh` exits 75; loop the shoot up to 3 tries
  in one background command.
- **Page 5 tools (scratch `mv/p5/`):** `jumpnum.ts` (`npx vite-node` from `web/`: held and tapped jump numbers for
  candidate tunings, with the landing-pose timing), `tip.luau` (limb tip speed through the sprint clip), `sheet.py`
  (contact sheet of a clip), `board.py` (rows of chosen frames, `|`-separated specs), `dbg.ts` (LimbSmear on her real
  GLB in node: `npx vite-node --config vitest.config.ts`). Sessions `mv7-*` in shoot.mjs (`mv7-smear-base|full|dark|
  clothed`, `mv7-cycles`, `mv7-walk`, `mv7-jog`, `mv7-highjump-lit2` (front, lit), `mv7-runjump-held`); an `eval` step now
  prints a returned value. The in-game sun backlights the -PI/2 side of (23.5, 48.5) in the afternoon.
- **A new sprite attribute must be in the flipbook's `needsUpdate` list** or it uploads once and goes stale (page 5's
  arms read white until `colB` and `ring` were added).
- **Page 4 tools (scratch `mv/p4/`):** `build.sh Clip...` (local export, keep only those rbxmx, rebuild her clip GLB),
  `chk.luau` (pops, planted slip, RunStart end vs Jog 0), `roll.luau` (the roll's contact point and slip per frame),
  `chk2.luau` (the roll's fastest bone), `minz.py` (headless Blender: her skinned mesh's lowest point per 1/60 s and
  its bone), `surfpts.py` (her skin's extremes per bone in the Luau joint frames: `ROLL_SURF`), `strip.py` (a row of
  cropped frames), `sm/key.py`, `sm/band.py`, `sm/pack.py` (the smear isolation and the sheet). Reference videos in
  `p4/ref/` (yt-dlp, 480p): never commit them or their frames.
- **The worktree was deleted once (2026-12-04, another lane's `rm -rf .*`)**: her rig GLBs in `art/characters/r15/out/`
  are git-ignored; copy `r15_dl_*` (not `_clips`) from another worktree (character-run had them) and rebuild.
- **Seeing a 0.04 s smear in a recording:** `__bodyForce = { speed: 16, rate: 0.25 }` runs her body (the mixer and the
  smear) at a quarter time in place (`mv6-smearvid`); sped back up 4x it is the real-time version. A normal recording or
  burst screenshots catch few swaps.
- **The in-game straight from (23.5, 48.5) toward -z ends at a barrier at z 28.5:** a long trace hitting it reads as a
  dead stop (speed 0 with keys held).
- **Page 3 tools (scratch `mv/`):** `cycle3.sh <tag> Clip:frames:rate[:smear]` (export, keep this lane's rbxmx,
  `buildglb3.sh` with every studio/her clip, render), `p3/seqs.sh` (start, stop, roll on moving ground; travel from
  `p3/seq_env.sh`), `p3/strip.py` (target vs ours smear strip), `p3/chk3.luau` (world-space pops per bone, continuity
  between clips), `p3/plant.luau` (planted-foot slip), `p3/game2/sheet.py` (contact sheet of a video).
- **In-game clips drift:** shoot with `KEEPVID=1` and cut from the kept webm by eye (a contact sheet of the session);
  the computed lead misses by a second or more. Sessions `mv5-*` in shoot.mjs; `path` runs a session on another page
  (`/lab/move` has the 3 m cliff for the roll: teleport [5, -21], key `s` runs -x). In the member world near the spawn
  every level change is a slope the sim follows: no roll there. Teleports into unreleased land are moved to a refuge.

- **Page 2 tools (scratch `mv/`):** `rd/rbx2.py` (rbx.py plus rotation ids, refs, Vector3), `rd/dump.py` (R6 keys to
  `RaidenData.luau`), `rd/scripts.py` (every script's source), `rd/emit.py` (emitters, sounds, sequences decoded),
  `rd/qa.luau` and `rd/pop.luau` (slip, seam, pops, misses against the kit via `local/run.sh`), `tools/panes.py`
  (labelled side-by-side panes, `;`-separated specs, the target looped), `p2/game/strip.py` and `cand.py` (contact
  strips of an in-game clip). Sessions `mv4-*` in shoot.mjs; `""` in a keys list is a pause; the trace prints y in the
  air. Jump shots: camera `off: PI / 2` (the -PI/2 side runs into houses), dist 6, h 2.2 to 2.4, so the whole arc stays
  in frame; a double-jump tap needs Space held about 0.32 s first or the cut jump lands before 0.25 s.
- **topY tracks the apex** (sim.ts line ~645): every running jump lands with drop = its height, so it rolls at speed
  (rollDrop 1.2 < jumpHeight). That is today's behaviour, not page 2's.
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
- **Round 2 evidence (scratch `mv/`):** `cycle.sh <tag> [Run Jog Walk]` exports, keeps this lane's rbxmx, rebuilds the
  glb and renders (Run with SMEAR=1; env AIM/LENS frame the taller gaits: 0.95/85). `tools/sbs2.py` (side-by-side with
  different cycle lengths), `tools/loopvid.py` (panes of looping renders), `tools/overlay2.py` (her silhouette on the
  target's holds, aligned on the hip; keypoints from `measure/keypts.py`), `csheet.py` (contact sheets).
- **In-game clips:** `shoot.mjs` sessions `mv3-cycles`, `mv3-walk`, `mv3-jog`, `mv3-dash`, one clip a page load at
  960 x 600. The context's video starts seconds before the page clock and drops frames under load: clips are cut by the
  video's lead (length less page time, added 2026-11-28); several clips in one session drifted by seconds.
- **The smear was invisible in dev at first:** React's dev double mount ran the effect cleanup (`dispose` removed the
  mesh) on the same instance; `update` re-attaches it. Its alpha is vertex colour w (itemSize 4) times the brush map.
- **Stand-in clips:** her clip file starts from today's 73 clips retargeted, so a clip missing from `studio/her`
  (RunStart, Dash) plays today's version on her. Drop it (`dropclips.mjs`) or skip its trigger.
- PlayerAvatar plays the `Dash` one-shot on every dash event (`EVENT_CLIP`); ModelBody `groundDash` clears it on the
  ground for her body.

