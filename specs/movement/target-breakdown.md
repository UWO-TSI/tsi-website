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

**Page 1 (superseded by round 2 below).** Her run was first placed 1:1 on the target: each foot and fist at the
target's position from her torso centre in her own D, 16 frames at 12 m/s, swaps on the target's uneven 9/7 steps. Its
per-frame table matched within 8 degrees, but David's marks (2026-11-28): "body too low for this model, make the waist
higher, and i need the stride to look like strides its too fast, so maybe when legs extend it slows down a bit", and
the white smear was missing. Measured in D, her hips sat 1.19 studs up, 40% of standing: her legs are half as long
again as the block rig's relative to its torso, so its proportions crouched her. That run (`HerLoco` `run`) is kept only
as the basis of RunStart and RunStopL/R until they are re-fitted.

## Round 2: the target mimicked on her body (page 1 round 2)

David's page 1 marks turn the target from a copy into a reference: "use the runnign animation as a refrence and mimic
the low center of gravity and long strides for our models case. i want a slow jog and a sprint, based on character
speed, like if i just hold shift, it goest to jog effect, but if i dash and combine movements i want the long strides";
the walk "too fast animation for walk, bigger stride less frequency". The bar is the target's feel on her body: a low
centre of gravity, long strides that read as strides, a quick swap with the white streak, the waist higher than page 1.

### Gaits

Her body picks the gait by ground speed (`web/lib/game/character/clips.ts` `locomotion` with her Jog clip; the sim's
speeds are unchanged, `web/lib/game/movement/sim.ts`). Each plays at speed / its stride (ModelBody `STRIDES`, from
`HerLoco` `L.stride`), so a planted foot holds the ground at any speed.

| Gait | Speeds (u/s, 1 u = 1 m) | Enters | Leaves (no flicker) | Cycle at rate 1 | Stride (m/s at rate 1) | At its usual speed |
|---|---|---|---|---|---|---|
| Idle | under 0.08 | | | | | |
| Walk | the walk, 7.4 | | | 1.0 s | 4.94 | 7.4: rate 1.5, 3.0 steps a second, 2.5 m a step |
| Jog | Shift held (`sprintSpeed` 12) | over 1.25 x walk (9.25) | under 1.15 x walk (8.5) | 0.56 s | 11.89 | 12: rate 1.0, 3.6 steps a second, 3.3 m a step |
| Run (the sprint) | a dash (18, easing to 16.2), chained dashes, hops and slides (up to `momentumCeiling` 18) | over sprint + 0.8 (12.8) | under sprint + 0.4 (12.4) | 0.667 s (20 frames) | 16 | 16: rate 1, 3 steps a second, 5.3 m a step |

- A dash from a Shift jog: 0.2 s of burst, the 0.12 s grace, then the bleed back to 12 at 18 u/s^2, so one dash shows
  the sprint for about 0.55 s (a cycle); chaining a dash every 0.5 s (its cooldown) holds it.
- Loops cross in step (`matchPhase`: the left foot down at 0 and the right at 0.5 in all three) over 0.15 s (x1.6, her
  eased fades): Walk to Jog, Jog to Run, back 0.18.
- At 12 m/s on her 1 m legs every gait above the walk has a flight, and the walk is a long lope (2.5 m steps). The jog
  reads slow by what it does not do: no split, no deep lean, no held pose.

### The sprint (clip Run, `HerLoco` `sprint`)

- 20 frames: each step a 2-frame swap (the contact: the planted foot whips back, the other through) and an 8-frame
  flight. The legs ease out into the split over 3 frames and hold it, the front foot sinking to the next contact.
- Placed from her hip in studs (not her torso in D): her hips ride 1.95 studs up at the contact (66% of standing,
  page 1's 1.19), rising to 2.14 just after the push-off.
- One foot by its own frame, its ankle {forward, down} from the hip (studs): 0 contact (1.75, 1.44); 2 swept back
  (-1.25, 0.78); 4.5 to 10 held out behind at hip height (-2.12 to -2.2, about 0.1); 11 whipped through under her
  (0.6, 0.62); 12 out in front (1.5, 0.86); 15 reaching (2.12, 1.06); 19.2 sinking (1.86, 1.3).
- Contact: down for 1.5 frames, carried back with the ground at 16 m/s. Measured on the clip (Luau, 600 samples a
  cycle): no drift through the plant; the foot touches down from 3 cm over the last third of a frame before it (6 cm
  of travel at 16 m/s).
- The chest, lean (her hip-to-neck line 45 to 48 degrees from vertical), arms (fists out front at chest height, up
  behind by the head) and which leg leads are page 1's tables read on 20 frames: the swaps at the same pace, the holds
  stretched from 6 frames to 8.

### The jog and the walk

- Jog (`JOG_G`): 0.56 s, the foot down 17% of the cycle (F 1.5, B 1.9 studs), the body 10 to 13 degrees in, the hips
  2.5 to 3.0 studs up (a springy flight), knees up to 1.25 studs, the forearms up (elbow 82) swinging 36 degrees.
- Walk (`WALK_G`): page 1's planted-foot lope with a longer stance (F 1.4, B 1.9, beta 0.225) and the swinging knee
  lower (0.68 studs, page 1 0.95): 3.0 steps a second at 7.4 (page 1: 4.1).
- Both: no drift through the stance. In the flight the reaching leg straightens up to 0.27 studs short of its mark.

### The smear (`web/components/game/character/limbSmear.ts`)

The target's "2D VFX" smear frame in 3D, on her sprint only (weighted by the Run clip's blend weight): for each leg
(hip, knee, ankle, toe tip) and arm (shoulder, elbow, wrist, fist tip), the sheet its joints swept over the last 0.09 s
(7 samples), trailing 1.6 times the path, white, opaque where its tip moved faster than 5 to 10 m/s relative to her
root, its trailing edge ragged like brush strokes (a 64 x 32 alpha map, each row starting at its own point). On the
swap the limbs whip at 15 to 55 m/s; in the hold they drift under 3, so it shows on the swaps alone (about 2 to 3 frames
at 30 fps, the target's 1 to 2). The side renders draw the same sheet in Blender (`render_cycle.py`, env SMEAR=1).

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
