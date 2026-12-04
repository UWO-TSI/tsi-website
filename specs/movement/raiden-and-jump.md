# Movement page 2: the Raiden bases and the jump set

Lane movement, 2026-11-29. David's instruction, with the handoff source files: "read these and use these as the bases for
the movement reference". This spec covers two things:
- Raiden's run, walk and idle retargeted onto her, for David to judge against round 2 (`target-breakdown.md`, Round 2);
- the jump set, built from FlameMagicMoveset's double jump and booderman529's day3 and day4 scripts.

## Credits (ledger row 348: reuse with credit)

| Source (handoff `source/`) | Creator | What we reuse |
|---|---|---|
| RaidenShowcase.rbxl | the place's rig `katlel7meer` (creator of the showcase; no post link in the handoff) | the run, walk and Idle KeyframeSequences, retargeted (`art/roblox/kit/RaidenData.luau`, `HerRaiden.luau`) |
| FlameMagicMoveset-2.rbxl | RolfSpeaker (`@RolfSpeaker`; VFX by Akishuru, dummy spawner by wxrv, per its `Instructions & Credits` script) | the DoubleJump script's rules and timing (sim `airJumps`, `airJumpDelay`; PlayerAvatar's camera drop) |
| day3.rbxm (dragonwound) | booderman529 (twitter.com/booderman529) | the jump particle's timing: emitted at the feet as the body launches, after the wind-up |
| day4.rbxm (gravthrust) | booderman529 | the landing: `floorland` played on Landed, and its CameraShaker numbers |

The FlameMagic animation ids and every Roblox sound and texture id stay theirs and are not used. The repo holds no video
or frame of theirs.

## Raiden, read without Studio

The place was parsed from a scratch copy (the lane's `rbx.py`, extended with CFrame rotation ids, refs, Vector3 and
the sequence types). Opening it in Studio would have put a window on David's screen.

The rig is standard R6 with the usual Motor6D C0 and C1: hips 2 studs up, the HumanoidRootPart at the torso's centre,
and a katana welded to the right arm. All three loops are keyed at about 59 fps with linear easing.

| Sequence | Length | Keys | What it is |
|---|---|---|---|
| run | 0.475 s | 29 | A leaping run: both feet off the ground at the swaps, legs flung out to 1.6 times their length (R6 limbs are translated, not only turned), one arm carried back for the sword. |
| walk | 0.983 s | 59 | A small, upright stroll with the arms bent. |
| Idle | 1.661 s | 99 | A ready stance: knees soft, arms hanging forward. |

The other sequences are for later; none is built:
- on the hero rig: intro (14.98 s, 885 keys), finisher (12.61 s, 685), outro (5.92 s, 246) and stealth (4.05 s, 240);
- a matching camera sequence for each, under `CameraController.AnimSaves` (CameraPart and Main): intro cam 14.98 s,
  finisher cam 12.61 s, outro 5.92 s, stealth cam 4.05 s;
- the victims' sequences for each, on six further R6 rigs.

They are the material for a cutscene step (intro, outro) and a finisher in combat.

## The retarget (`HerRaiden.luau`, clips RaidenRun, RaidenWalk, RaidenIdle)

Each R6 key is played through R6's own joints, and her body follows it:
- **Hips:** her hips take the R6 torso's turn and the travel of its hip line, scaled 1.477 (her hip over the floor,
  2.9546 studs, over R6's 2).
- **Head:** her head takes the neck's turn in the torso's frame.
- **Feet:** each sole goes where the R6 leg's end is, from the hip line, scaled (sideways it is measured from her own
  hip). The ankle sits 0.51 studs up the leg, the foot is turned with the leg, and the knee points along the leg's
  front.
- **Fists:** each fist goes along the R6 arm's line from its shoulder. The length is scaled to her arm (1.987 studs
  against R6's 1.5) and held to `reach` of it, which sets the elbow's bend: run 0.8, walk 0.92, idle 0.95. The arm
  opens 10 to 12 degrees out from her side (an R6 arm hangs at its torso's edge, hers would cross her hips), and the
  elbow points back.
- **Knee bend:** where the R6 limb is straight, the knee bends because the root drops a little: run 0.15, walk 0.1,
  idle 0.08 studs.
- **Soft reach:** past 93% of a leg's reach (85% of an arm's), the target eases in toward full reach instead of
  snapping the joint straight in one frame.
- **Loop seam:** over the last tenth of the loop, each track eases onto its first key. R6's run ends 5 degrees off its
  start.

### Synced to our speeds

The rate a gait plays at is the game's speed over the clip's own ground speed: the speed of her planted foot at rate 1,
the median through its contact.

| Gait | Clip | Ground speed at rate 1 | Game speed | Rate | Cycle in game |
|---|---|---|---|---|---|
| walk | RaidenWalk | 1.46 m/s | 7.4 | 5.07 | 0.19 s (about 10 steps a second) |
| jog (Shift) | RaidenRun | 7.5 m/s | 12 | 1.6 | 0.30 s |
| sprint | RaidenRun | 7.5 m/s | 16 | 2.13 | 0.22 s (about 9 steps a second) |

Round 2, for comparison: walk 4.94 (rate 1.50), jog 11.89 (1.03), sprint 16 (1.0).

The source's strides are short for our speeds. The game's walk is 7.4 m/s, three and a half times her height a second.
Raiden's stroll carries it only at five times its own speed, and its run at twice its own.

### Checks (`rd/qa.luau` against the kit)

| Clip | Planted foot slips | Loop seam | Fastest joint | IK misses |
|---|---|---|---|---|
| run | 4.3 cm through a contact | 0 | knee, 111 degrees a 60 fps frame | 0 |
| walk | 7.2 cm | 0 | 11 degrees a frame | 0 |
| idle | 0 | 0 | 0.4 degrees a frame | 0 |

The run's fast knee is R6's own snap: the front leg flicks from tucked to straight in about 2 frames. The walk's slip
comes from R6's swing: the foot's speed rises and falls through the contact, never steady.

## The jump set (her dev body, `?body=`)

### The rules

**FlameMagicMoveset's DoubleJump:**
- A second jump, once per airtime, allowed 0.25 s after leaving the ground (`TIME_BETWEEN_JUMPS`), reset on landing.
- It is a full jump: its JumpHeight is set and restored before `ChangeState(Jumping)`, so the arc is the normal one,
  and the speed is kept.
- It plays the DoubleJump animation, and the camera drops 3 studs (`Humanoid.CameraOffset`), eased back over 0.5 s
  (Sine, Out).

**Its Sprint:** a double tap of W within 0.4 s sprints (WalkSpeed 16 to 30). The sprint stops on releasing W, a hit,
an attack or a skill key. A jump pauses it and a landing resumes it. Not ported: our sprint stays Shift. The jog and
sprint by speed are page 1's.

**Its flip:** no script has flip logic. `Assets.Animations.V.Flip` is an Animation id that nothing plays. The flip
here is ours, on the double jump.

**day3 (dragonwound):** the take-off dust is emitted at the feet (`HRP * (0, -2.25, 0)`) at the moment of the launch,
0.4 s into the move, after the wind-up. The `jump` Part's emitters are missing from the file: they live in the
creator's day1.rbxl, which is not in the handoff. Only the timing is ported, onto juice.ts's takeoff dust. A new
particle would go through the asset pipeline.

**day4 (gravthrust):**
- On `Landed` it plays `floorland` (Volume 8). The file has only its Roblox id, so the landing keeps the game's own
  sounds; the heavy landing plays louder on her body.
- Its shake is `CameraShaker:ShakeOnce(2.85, 25, 0, 0.45)`: magnitude 2.85, roughness 25, no fade in, a 0.45 s fade
  out. day3 uses `(3, 25, 0, 0.55)`.

### In the game

**Sim (`web/lib/game/movement/sim.ts`):**
- New tuning `airJumps` (0 in the base kit: today's game is unchanged) and `airJumpDelay` 0.25.
- A press with `MoveInput.airJump` in the air, after the delay and before the count runs out, jumps again on the jump's
  arc and keeps the speed (event `airjump`). The count resets wherever the air dash's does.
- A double jump lands on its feet: never the stagger (`recover`) however high it went; a roll at speed still happens.
- Tests: `sim.test.ts`, "the double jump".

**Her tuning (`ModelBody.tsx` `MODEL_BODY_JUMP`):**
- jumpHeight 1.45, jumpApexTime 0.36: higher, and slower to the top;
- fallGravity 1.15: a gentler fall;
- apexHangSpeed 2.6, apexHangGravity 0.3: a longer float at the apex while Space is held. This is the "hover".
- airJumps 1.

David's page 3 mark: "longer airtime and hover in air longer before landing". The numbers are the draft's
(body2m-movement-draft, eefe04aaa).

**Input (`PlayerAvatar.tsx`):**
- Out of combat, a tap of Space in the air is the double jump.
- With the leaf owned, a hold past `AIR_TAP` (0.18 s) while falling still opens the glider.
- Combat's Air Step (the class passive) is untouched.

**Her wind-up:**
- The Jump clip starts from the draft's `WINDUP`: a deep crouch, chest over the knees, arms swung back.
- The visual anticipation hold is 0.1 s on her body (0.06 elsewhere). The sim still leaves on the press.
- Her take-off dust waits for the drawn body to leave the ground, as day3's does.

**The high-speed jump:** a long jump (at 0.92 of sprint speed or more) plays `AirFast`, the draft's clip: arms thrown
up in a V and waving, legs split in a running leap. David's mark: "hands up and waves a bit".

**The double jump:**
- It plays `AirFlip`: from the take-off stretch she tucks, knees to chest and hands on her shins, and turns one forward
  flip about her middle (0.45 studs over the hips). The clip runs 0.5 s, with the spin eased.
- A light puff of takeoff dust goes off under her.
- The camera's focus drops 1.0 m (FlameMagic's 3 studs, at her 0.337 m stud) and eases back over 0.5 s (Sine, Out),
  scaled by the juice's `camDip`.

**Landing:** on her body every non-tap landing shakes the camera:
- `shakeCamera(0.15 * min(1, drop / 1.8), 8.7)`;
- 0.15 world units at a heavy landing, about 2.85 degrees of rotation at the follow camera's distance;
- decay 8.7 a second, so it is gone in about 0.45 s.

The game's Screen shake setting scales it (off with reduced motion).

### Open for David

- **The double jump:** for everyone from the start, unlocked on the mountain (progression stage 3; `moveUnlocks.ts`
  has the pattern), or not at all.
- **Sprint:** keep Shift, or FlameMagic's double tap of W.
- **Per gait:** Raiden's base, round 2, or a blend.

## Page 3: the gaits settled, the smear redone, the jump rules (2026-11-29)

David's page 2 marks settle the gaits: "raiden run slowed down should be jog and round 2 sprint should be the sprint
speed, except round 2 sprint needs rework with the blur"; "raiden walk is good but make the cahracter chest and head a
little less down"; the idle stays the approved one (round 1). Page 1 round 2: "the blur is not matched properly",
"walk slowed and normal strides", the stop "continuous when sprinting". Jump: "no double jump yet, the roll in ground
animation needs to be redone, roll only if falling from higher level, no ground shake when jumping".

### Speeds (her body only: ModelBody `MODEL_BODY_GAIT`, laid over the movement tuning as her jump is)

| | Before (today, every body) | Her body, page 3 | Clip, rate at that speed |
|---|---|---|---|
| Walk | 7.4 m/s | **1.8 m/s** | Raiden's walk, 1.46 m/s at rate 1: rate 1.23, 2.5 steps a second, 0.72 m a step |
| Sneak (C) | 2.2 (0.3 of a walk) | 0.54 (0.3 of her walk) | |
| Shift (the jog) | 12 m/s | **6.5 m/s**, page 4: **5.3 m/s** | Raiden's run, 7.5 m/s at rate 1: rate 0.87, 3.65 steps a second (page 4: rate 0.71, 2.98 steps a second), 1.78 m a step |
| Sprint (a dash, chained moves) | 16 to 18 | unchanged | round 2's sprint, 16 m/s at rate 1 |

At 7.4 Raiden's walk played 5.07 times its speed (10 steps a second). At rate 1.23 it is an ordinary walk for a body
2.07 m tall. The walk is the default pace of the whole game, so 1.8 is on the page for David: crossing the village
takes about four times as long at a walk; Shift's jog covers ground at about the old walk's pace.

The gaits by speed (`clips.ts` `locomotion` with `HerGaits`): Jog above the walk and jog's geometric mean (3.42 m/s,
page 4: 3.09), back to Walk below 0.9 of it (3.08, page 4: 2.78); Run (the sprint) above the jog and sprint's (10.2,
page 4: 9.21), back to the Jog below 0.92 of it (9.4, page 4: 8.47). Each clip plays
within about 1.4 times its own rate either side of its gait. Today's body keeps Walk and Run as before.

Raiden's walk lifted: her chest 7 degrees and her head 5 back (`HerRaiden` `G.walk.chest`, `head`). Both Raiden loops
start where her left foot comes down (walk 0.52 s in, run 0.345 s), so the game's contacts are the left at 0 and the
right at 0.48 (`HER_CONTACTS`).

### The start and the stop

- **RunStart** (1.2 s, Shift from standing only): her body eases from Idle into the jog joint by joint while the jog's
  cadence rises from 0.55 of its own and the steps grow with the travel (`startX`, the sim's build on her speeds). Each
  foot is pinned from touchdown to lift-off: the right steps out first, the left pushes off from where it stood. Its
  last frame is Jog's frame 0 (checked: 0.000002 degrees apart), so the game hands over with no pop. A walk into Shift
  crosses Walk to Jog in step instead.
- **RunStopL/R** (0.667 s, approved on page 1 round 2): re-based on the jog, at 6.5 m/s (0.87 m of glide). Its first
  5 frames are the jog carrying on from the braking foot's contact, easing into the brake, so a jog let go flows into
  it. From the sprint the game blends into it over 0.19 s (eased), and only once Shift is let go, not at a dash's end.
- Checks (Luau, 60 samples a second): RunStart's planted feet move at most 6.5 cm, the stops' under 2 cm after the
  grip; the fastest world turn of any bone is 43 degrees a 60 fps frame in RunStart, 52 in the stops, 36 in the roll.
- The sprint's swap flipped a forearm (167 degrees in a frame): the elbow's pole is now back, down and out. The swap
  frame itself still whips the arms through about 90 degrees (the reference's one-frame swap), under the smear frame.

### The smear (`web/components/game/character/limbSmear.ts`; the Blender renders draw the same)

The target read frame by frame at its swaps (10 and 19): the limbs are not drawn. Their place is filled by thin white
crescents, several per limb, one for each point along it, each the arc that point swept, bowed round the hip or
shoulder, ragged where it trails; the torso shows through faintly and the head stays solid. One frame per step. On the
frame before and after (9 and 11, 18 and 20) the fast limb carries only a short ragged fringe on its trailing edge.

Ours: when her limbs' fastest tip crosses 10 m/s (the swap), for 0.04 s (one target frame) the moving limbs' meshes
are hidden, the torso drawn at 0.45 opacity, and each limb drawn as 4 crescents (mid-thigh or mid-upper-arm, knee or
elbow, mid-shin or forearm, toe or fist) over its last 0.07 s, stretched 1.1, bowed out from the joint by 0.3 of the
chord, at most 0.8 m long, 0.17 m wide on a leg and 0.12 on an arm, tapering at both ends. It fires again only once
every limb has slowed under 5 m/s. Any other frame a limb faster than 5 m/s trails a 0.04 s fringe. The crescents face
the camera (vertex shader), so they read from the side and from behind. `update(dt, weight)` and `trigger(duration,
dir, speed)` are unchanged (lane movement-tech's dash calls `trigger`: it streaks without hiding limbs).

### The jump

- **The double jump is off** (`MODEL_BODY_JUMP.airJumps` 0). The sim, the input and the flip stay behind the flag.
- **The roll only after a fall from a higher level**: new sim tuning `rollBelow` (0 in the base kit: today's rule, the
  drop from the apex). Her body has 1 m: a landing rolls (at 5 m/s or more) only when it is at least 1 m below where she
  left the ground (`leftY`: a jump, a hop, walking off an edge; a double jump or an air dash does not reset it). 1 m is
  half the smallest step between the world's levels (the deck at 1, the village at 3; the forest's tiers about 2.8),
  and above the ground's roll. A running jump on level ground (her apex 1.45) lands on her feet; today it rolled.
- **Her Roll** (0.5 s, her `rollTime` 0.5): from the landing reach she folds into a tight tuck as she pitches forward,
  rolls one turn over her shoulders and back, kept on the ground each frame (her lowest point on the floor), and comes up
  into a low crouch and onto her feet. It replaces the stand-in roll on her body.
- **No shake on an ordinary landing.** Kept for a big fall only: the shake plays with the roll or the stagger
  (`recover`), never on a landing that ends on her feet.
- Tests: `sim.test.ts` "with rollBelow, a running jump on flat ground lands on its feet and a running drop off a level
  still rolls".
