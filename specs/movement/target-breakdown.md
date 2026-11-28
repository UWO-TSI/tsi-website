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

**Poses**, in the world, measured from straight down (+ forward). Pose A is frames 4 to 9: the near (left) leg in front
and the far (right) arm in front. Pose B is frames 12 to 17, the mirror.

| Part | Start of hold | End of hold |
|---|---|---|
| Torso lean | 45 to 50 deg forward (the torso block's proportions; the line from shoulder to hip reads 37) | the same |
| Front leg (straight) | +45 deg | +33 deg, the foot just over the ground |
| Back leg (straight) | -70 to -80 deg, nearly level behind | the same |
| Front arm (straight) | +90 deg, level forward | the same |
| Back arm (straight) | about -85 deg, level behind and up by the head | the same |
| Head | upright on the lean, looking ahead | the same |

**Height.** The head is highest just after each swap (frames 4 to 5 and 12 to 13) and lowest just before it (frames 0
to 1, 9 and 16 to 17). It drops about 10 px of 280, about 4% of her height. The hips are low throughout: a 33 to 45
degree straight front leg reaching the ground puts the hip at about 0.8 of standing hip height.

**For her (R15, 2.07 m), the run clip:**
- Run is 16 frames long (0.5333 s). The left foot is down at phase 0, at the start of the swap after pose A's hold, as
  the catalogue says (left at 0, right at 0.5).
- Contact covers phase 0 to 0.125 (the 2-frame swap). The planted foot sweeps back along the ground over that time.
- The game's sprint is 12 u/s. At 12 u/s the 0.533 s cycle covers 6.4 u (3.2 u a step), and the ground passes 0.8 m
  (2.37 studs) under the foot during the 2-frame contact. So her stride is 12 m/s at rate 1: the clip plays at rate
  speed / 12, exactly 1 at sprint speed, and the planted foot holds the ground.
- The poses are the table above. Her knees and elbows bend only a little (the reference's limbs are straight blocks),
  so the silhouette matches. Built at a 45 degree lean (hips 20, chest 25); a 37 degree lean read upright beside the
  target's blocks.
- Her swaps land a frame apart from the target's on alternate steps: the target's two steps run 9 and 7 frames from
  smear to smear (swap A smears on its first frame, swap B on its second), hers an even 8 and 8. Frame 0 of her cycle
  lines up with the target's frame 9.
- The smear cards are a VFX, not part of the clip: built with the dash and hit effects unless David wants them on the
  run first.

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
