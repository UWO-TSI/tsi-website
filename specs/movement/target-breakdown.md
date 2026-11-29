# Movement target: frame-by-frame breakdown

Lane movement (`specs/lanes/movement.md`). The target is David's reference (handoff `clips/0-target/13-...mp4`, the
same video as the vault's `TSI Game/References/Movement/hovark-run-and-fight.mp4`). He wants running and basic
fighting 1:1 to it: timing, poses, speed, camera, how hits land. The video and its frames stay out of the repo (public).

Measured 2026-11-28 at its own 30 fps (339 frames, 576 x 1024 portrait, frame 0 = 0 s) with ffmpeg and OpenCV in
scratch: contact sheets read by eye, per-frame motion energy (mean absolute difference) for the beats, and phase
correlation on background strips for camera motion.

## What the video is

| Frames | Time | Content |
|---|---|---|
| 0 to 80 | 0 to 2.7 s | The sprint, side on. A looped cycle in place. |
| 81 to 179 | 2.7 to 6.0 s | The fight, over the shoulder. A looped punch combo, standing. |
| 180 to 217 | 6.0 to 7.2 s | A still split screen ("after export"): the run again. No new data. |
| 218 to 338 | 7.3 to 11.3 s | The TikTok outro. |

The character is a block R6 rig (no knees or elbows), 5 studs tall. The "2D VFX test" caption is the smear: white
streak cards drawn over the limbs on the frames they whip through.

## The sprint (frames 0 to 80)

**Camera.** Fixed, side on, level at about chest height, the horizon a little below mid-frame. She runs to screen left,
so the camera sees her left side. It never moves: the ground grid does not scroll (phase correlation on the ground
strips is 0.0 px on every frame), so the cycle plays in place. The video gives cadence and poses, not ground speed. The
character fills about 60% of the frame's width.

**Cycle.** Exactly 16 frames (0.533 s, 1.875 cycles and 3.75 steps a second). The motion energy repeats frame for frame
with that period over five cycles. Each cycle is two mirrored 8-frame steps, and each step is:

| Beat | Frames (step A / step B) | Length | What moves |
|---|---|---|---|
| Swap (contact) | 2 to 3 / 10 to 11 | 2 frames | The legs scissor: the front leg whips down and back, and the back leg whips forward. The arms swap front and back with them. The smear cards are drawn on frame 3 / 10 (and partly on 2 / 11). |
| Hold (flight) | 4 to 9 / 12 to 17 | 6 frames | The split held, drifting slowly: the front leg eases back from 45 to about 33 degrees, and the body sinks. |

The smear frames are 3, 10, 19, 26, 35 and so on. body-2m's handover read the contacts as 3, 11, 19, 26 and 35: the
same beats, with the swap's second frame taken on 11.

This is the reading of David's page 3 run note: "when extending the leg its slow but when making contact with the
ground the leg goes fast". The 2-frame swap is the ground contact (the planted foot sweeps back fast). The 6-frame hold
is the flight (the legs extend slowly).

**Where the limbs end** (corrected 2026-11-28 after the coordinator's silhouette review). The block rig's limbs are
straight and as long as its torso, while hers are half as long again relative to her torso, so matching limb angles
gave her a tall, wide leap. What the eye reads is where each foot and fist sits against the body, so that is what is
measured.

- **How:** in the side view, the target's torso centre T (the middle of its torso block), its hip centre (the block's
  lower end) and its head centre are read off gridded frames (4, 6, 9, 12, 13, 15 and 17, by hand, about 5 px of
  reading error). D is the hip-to-head-centre length, 153 to 177 px.
- **Lean:** the hip-to-head line, 31 to 44 degrees from vertical, easing up toward the end of each hold.
- **The ends**, {back, down} from T in units of D, averaged over both holds:

| End | Position | Angle from T (deg, + forward) | Distance (D) |
|---|---|---|---|
| Front foot (the leg block's end) | (-0.67, 0.64) | about 45 | 0.93 |
| Back foot | (1.05, 0.19) | about -80, level with the hip | 1.1 |
| Front fist | (-1.0, -0.07) | about 93, chest height | 1.0 |
| Back fist | (0.71, -0.45) | about -122, up behind by the head | 0.85 |

- **Hips:** 0.55 D off the ground, so the body is compact and low. The holds barely drift; the back fist starts down
  a frame before each swap.
- The target's near side looks bigger than its far side (a close camera) and its torso twists, so pose A and pose B
  differ by up to 0.4 D on the back foot and back fist. Hers uses their average, the same on both steps.

**Height.** The head is highest just after each swap (frames 4 to 5 and 12 to 13) and lowest just before it (frames 0
to 1, 9 and 16 to 17), about 4% of its height.

**For her (R15, 2.07 m), the run clip** (`art/roblox/kit/HerLoco.luau` `run`):
- Run is 16 frames long (0.5333 s). The left foot is down at phase 0, as the catalogue says.
- Each foot and fist is placed per frame at the target's position, from her own torso centre in her own D (2.15
  studs); IK solves her knees and elbows. So her hips drop to about 1.1 studs off the ground, her front knee bends with
  the foot out low, and her back foot is kicked up level with the hip. Her chest is keyed at 54 degrees (hips 24,
  chest 30), easing 4 degrees at the end of each hold; on screen her hip-to-head line reads 38 to 41.
- Contact: the planted foot sweeps back along the ground at 12 m/s for 1.5 frames. The clip plays at speed / 12, so
  at the game's sprint it is exactly the target's cadence.
- The swaps follow the target's uneven steps: its smear frames are 10 and 19 (9 frames, then 7). Her cycle is authored
  even and played through a 9/7 warp (`RUN_STEP_A`), so both swaps land on its frames. Her frame i lines up with
  target frame i (rendered 7 frames into her cycle).
- No follow-through lag on any joint (`steady`): it smeared the 2-frame swap and pulled the IK-solved fists off.
- The smear cards are a VFX, not part of the clip. They come with the dash and hit effects unless David wants them on
  the run first.

**Self-QA: her ends against the target's, per annotated frame.** Her side render uses the same camera framing, the
same T and D measure, and real joints (ankle to ball for the foot, the wrist plus 0.1 m for the fist). Each cell is
target / hers (difference), angle in degrees from T, then distance in D. Re-measure with
`specs/evidence/movement/measure/` (README there).

| Target frame | Lean target / hers | Front foot | Back foot | Front fist | Back fist |
|---|---|---|---|---|---|
| 4 | 43.6 / 40.4 (-3.2) | 38 / 46 (+8), 0.9 / 0.92 D | -72 / -77 (-6), 1.2 / 1.01 D | 89 / 92 (+3), 0.95 / 0.92 D | -121 / -122 (-1), 0.91 / 0.78 D |
| 6 | 43.6 / 39.9 (-3.7) | 45 / 47 (+3), 0.95 / 0.99 D | -82 / -80 (+1), 1.09 / 1.05 D | 99 / 93 (-7), 0.98 / 0.96 D | -122 / -123 (-1), 0.95 / 0.79 D |
| 9 | 41.6 / 39.8 (-1.8) | 49 / 48 (-1), 0.98 / 1.04 D | -75 / -79 (-3), 0.79 / 1.02 D | 87 / 93 (+6), 0.95 / 0.94 D | -115 / -112 (+4), 0.95 / 0.73 D |
| 12 | 42.0 / 40.6 (-1.4) | 46 / 45 (-1), 0.9 / 0.89 D | -79 / -79 (+0), 1.18 / 1.04 D | 91 / 92 (+1), 1.09 / 0.99 D | -128 / -122 (+6), 0.71 / 0.75 D |
| 13 | 40.8 / 40.6 (-0.2) | 46 / 46 (+0), 0.88 / 0.92 D | -81 / -80 (+1), 1.2 / 1.05 D | 97 / 92 (-4), 1.0 / 1.0 D | -126 / -122 (+4), 0.75 / 0.76 D |
| 15 | 37.4 / 39.1 (+1.7) | 43 / 47 (+4), 1.03 / 0.95 D | -82 / -80 (+2), 1.13 / 1.06 D | 97 / 93 (-4), 1.12 / 1.0 D | -117 / -122 (-5), 0.82 / 0.76 D |
| 17 | 30.6 / 37.9 (+7.3) | 40 / 47 (+7), 1.06 / 0.98 D | -78 / -79 (-1), 1.11 / 1.05 D | 89 / 93 (+4), 1.14 / 0.98 D | -107 / -115 (-7), 0.87 / 0.73 D |

The worst difference is 8 degrees. The lean differs most at frame 17, where the target eases up to 31.

## The fight (frames 81 to 179)

**Camera.** Behind her left shoulder, close, three-quarter from behind. She faces screen right, her head near the top of
frame. The background drifts a steady 0.3 px a frame to the left (a slow pan, about 9 px a second), with no shake, no
zoom and no change on any hit. There is **no camera shake and no FOV punch in the target**.

**Stance.** The feet planted apart, the legs static. Both fists are up in a high guard by the face, the left arm in
front.

**The loop.** 33 frames (1.1 s). The motion energy repeats exactly at 97, 130 and 163. There are three punches per loop.
Each lands on a smear frame:

| Punch | Smear frames | Arm | Out | Held at full reach | Back to guard | Guard after |
|---|---|---|---|---|---|---|
| 1 | 84, 117, 150 | right (straight) | 1 frame | 3 (85 to 87) | 3 (88 to 90) | 8 frames |
| 2 | 99, 132, 165 | left (jab; the torso squares to the camera) | 1 | 3 (100 to 102) | 2 (103 to 104) | 1 |
| 3 | 106, 139, 172 | right | 1 | 2 (107 to 108) | 3 (109 to 111) | 5 |

The punches come 15 then 7 then 11 frames apart (0.5 s, 0.23 s, 0.37 s). Punches 2 and 3 are the quick one-two; 1 comes
after the longer pause. Every punch has **no wind-up**: guard, then the fist fully out on the next frame with a smear
card, then a hold at full reach. The retraction pulls the fist back and up past the guard before it settles. body-2m's
handover had 84, 99, 105, 116 and 131: the same beats counted from the last guard frame. Measured on the smears, they
are 84, 99, 106, 117 and 132.

**How hits land.** There is no target, so nothing is hit. The landing is the snap itself: a 1-frame smear, then a 2 to 3
frame freeze at full extension (this reads as the hit-stop), then the return. The arm reaches level from the shoulder.

## Still to measure (later steps, not page 1)

- The sprint start and stop, and the walk: not in the target. They use the supporting references (#10, #11 and #12 for
  the walk and idle) and David's page 3 notes.
- The dash set: references #6, #7, #21, #22 and #24, the VFX clips and FlameMagicMoveset's dash timing.
- Hit reactions and knockback: not in the target (no opponent). From the combat references when that step starts.
