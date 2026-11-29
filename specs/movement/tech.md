# Her movement tech: dash set, slide, strafe and the strafe camera

Lane movement-tech (ledger row 351). David, 2026-11-28: "make sure to start creating the movement animation system, remember we stll have dash and slide, and lefta dn right walk (strafe) and run and dash and slide and  when straifing it should have proper camera movement, slide should have legs infront and one hand in the back".

Her body only (the 2.07 m R15 model, `ModelBody.tsx`, dev `?body=girl`). Today's body is unchanged. The run, walk, jog, sprint, start and stop are the movement lane's (`specs/movement/target-breakdown.md`, `art/roblox/kit/HerLoco.luau`). This lane's clips live in `art/roblox/kit/HerTech.luau`.

## 1. What exists today

### The sim (`web/lib/game/movement/sim.ts`, 120 Hz)

| | Numbers |
|---|---|
| Dash (Q) | `dashSpeed` 18 u/s at the press, over `dashTime` 0.2 s easing (power `dashEase` 2) to `dashExit` 0.9 of it, 16.2. It covers 3.36 u in the burst. Then `keepGrace` 0.12 s holds 16.2 on plain ground, then `overspeedDecay` 18 u/s² bleeds it back to the gait: to the sprint (12) in 0.23 s, to a walk (7.4) in 0.49 s. Cooldown 0.5 s from the press, 1 air dash (lift 2 u/s), a dash-jump within 0.12 s carries it. Stamina 0.2 a dash. |
| Dash direction | The stick (camera-relative), or her facing with no stick. **The sim turns her facing to the dash direction**, so outside a facing lock every dash is a forward dash. |
| Slide (Ctrl / C) | Held faster than 1.12 × walk (8.3 u/s). Friction 4.2 u/s² on flat ground: a slide from the sprint lasts 1.1 s, a dash-slide (enters at 16.2 after the burst) 2.1 s. The slope pushes it (24 × sine). It turns gently (2.2/s). It ends at a walk (into the crouch while held), on letting go (stands into the run, the grace holding its speed) or on a bonk. A slide-jump: 0.55 u high, 0.27 s to the apex. Events `slide`, `dashslide`, `landslide`, `slidejump`, `stand`, `bonk`. |
| Crouch | Built: the key held at a walk or slower crouch-walks at 2.2 u/s (`crouch` on the state). |
| Facing | Always eases to the velocity (rate 14/s). No strafe in the sim. |

### The facing locks that exist

There is no lock-on target and no shift-lock. The only lock is combat's (the ruins, `lib/game/combat/actions.ts combatFacing`):
- an attack or ability snaps her to the aim and holds it `AIM_HOLD` 0.6 s (a combo keeps refreshing it);
- standing, she turns to the aim;
- moving with no hold, she faces the way she moves.

During the hold she moves in any direction while facing the aim, and the drawn clip is the forward walk or run: her feet slide sideways or backwards. A dash in the hold goes the stick's way while she keeps facing the aim: the forward Dash clip plays sideways or backwards.

### The camera (`lib/game/orbitCamera.ts`, `IslandAtmosphere.tsx useFollowCamera`)

The camera sits rigidly on a focus that PlayerAvatar writes: her position plus a lead along her velocity (up to 1.5 u, damped at 3/s). The auto-follow (row 282) eases the heading in behind her travel after 1 s of no camera input, at most 0.6 rad/s, so A/D held outside combat turn her and slowly circle the view round. In the ruins under mouse-look the auto-follow is off and the mouse owns the yaw. Nothing changes the camera while strafing, because nothing strafes.

### Her clips today (`r15_dl_girl_g15_h115_clips.glb`)

Dash (0.37 s), Slide (1.2 s loop), SlideIn, SlideInDash, SlideUp, SlideStand, SlideJump, SlideBonk, CrouchIdle and CrouchWalk are all stand-ins: today's body's clips retargeted onto her. None is authored on her body. There is no strafe clip, no back-pedal and no directional dash. The game plays Dash as a one-shot on the `dash` event and the slide set by event and mode (PlayerAvatar, `moveFx.ts EVENT_CLIP`).

The dash's effects today: a dust burst, afterimages (a ghost at 0.07 s and through the burst), and the `streak` particles round the body.

## 2. References, measured (30 fps)

| Source | What it shows | Numbers |
|---|---|---|
| FlameMagic `Dash.DashHandler` (ledger row 350, reused with credit) | Four presets (forward, back, left, right), each relative to the character's facing (LookVector, -LookVector, -RightVector, RightVector); W, A, S or D chorded with Q | Wind-up 0.21 s (walk speed 1.5 while the animation plays), then a BodyVelocity of 60 studs/s (about 16.8 m/s) for 0.31 s, walk speed back at 0.70 s, busy for 0.71 s, cooldown 2.5 s. Dust at the feet in the ground's colour, a sound at the launch. |
| #24 (side dashes, hero battlegrounds style) | A low sideways lunge | In 2 frames, held low 6 to 8, back to standing over 6: 14 frames (0.47 s). Body tilted about 45 degrees into the travel, the lead leg reaching out to the side, the trailing leg tucked under, the arm on the lead side flung up and out, the other across the chest. |
| #24 (back) | Back handsprings | 1.2 s each: too long for our 0.2 s dash. Reference for flair only. |
| #06, #21 (side dashes) | Cartwheels and aerial side flips | 1.0 to 1.3 s: too long; reference only. |
| #22 (TSB and CBG dash recreation) | Forward dash | About 10 frames with the body pitched near horizontal, the legs tucked, the weapon arm trailing; white streak lines trail the body on the second dash. |

Our dash is instant (no wind-up) and shorter than every reference, so the clips take the references' shapes on the sim's curve: snap in, hold through the burst, settle into the gait.

### FlameMagicMoveset-2 (the base, David 2026-11-28: "read these and use these as the bases for the movement reference")

Credit: FlameMagicMoveset-2 from the RoVFX archive (handoff `source/`; ledger rows 348 and 350: its scripts and timing reused with credit, its animations re-authored). The file names no creator; the post's author is to be added here when the coordinator has it. Read with `rbx.py` (data only) from a scratch copy.

| Script | What it does | Numbers | Here |
|---|---|---|---|
| `Dash.DashHandler` and its `Presets` (forward, back, left, right) | The four dashes relative to the facing; the Presets are only animation ids (no keyframes in the file) | Wind-up 0.21 s, 60 studs/s for 0.31 s, back at 0.70 s, busy 0.71 s, cooldown 2.5 s | Our sim's dash is instant and shorter (0.2 s burst); the four clips are re-authored on it (section 3) |
| `StarterCharacterScripts.Leaning` | Every render step: the RootJoint tips by the move's direction against the facing, forward part as pitch and sideways part as roll, each times 10 degrees; each hip counters the roll by 10 degrees; lerped 0.2 a frame; nothing under 2 studs/s | 10 degrees, 0.2 a frame (about 13/s at 60 fps), 2 studs/s | Ported: `strafe.ts moveLean`, applied on her hips and thighs in ModelBody. The sideways roll always (it is only non-zero when she strafes); the forward pitch only under the strafe lock, so it does not stack on the movement lane's authored run lean |
| `Sprint` and `SprintHandler` (the movement lane's) | Double-tap W within 0.4 s to sprint; walk speed 16 to 30 (25 on the server's `Running` value); a jump stops the run animation and it resumes on landing; E or C ends it | 0.4 s double tap, 16 to 30 studs/s | Recorded only |
| `DoubleJump` (the movement lane's) | A second jump once falling for 0.25 s; the camera's offset drops 3 studs and tweens back over 0.5 s (Sine Out) | 0.25 s, 3 studs, 0.5 s | Recorded only |
| Flip | No flip script in the file | | |

## 3. The plan

### Dash set: `DashF`, `DashB`, `DashL`, `DashR` (16 frames, 0.533 s, one-shots)

| Frames | Sim | Pose |
|---|---|---|
| 0 to 2 | the press, 18 u/s | snap into the dash pose (the references' 2-frame launch) |
| 2 to 8 | the burst, 18 to 16.2 | held, a little drift; the white streak and afterimages |
| 8 to 12 | the grace, 16.2 | the legs come under her |
| 12 to 16 | the bleed | into the gait's pose (Run frame 0 at speed; Idle if no stick) |

- **Forward:** pitched far forward (about 60 degrees), hips low, both legs tucked behind and under, the arms swept back.
- **Back:** the hips low and back, the chest forward over the knees braced against the travel, the feet skimming in front, the arms forward.
- **Left and right (mirrors):** #24's lunge: tilted about 45 degrees into the travel, the lead leg reaching out, the trailing leg tucked, the lead arm up and out, the other across.
- Which plays: the dash direction against her drawn facing. Within 45 degrees of it, forward; past 135, back; between, left or right. Outside a facing lock this is always forward (the sim turns her to the dash).
- The white smear streak: the movement lane's `limbSmear.ts` (one instance per body, shared with the run's swaps), triggered for the burst (0.2 s, along the dash direction, at the dash speed).

### Slide: legs in front, one hand back on the ground

- **Slide** (loop): hips just off the ground, the torso lying back about 45 degrees, the lead leg straight out in front with its heel skimming, the other leg bent with its foot by the lead knee (both legs in front), the hand on the bent leg's side trailing behind on the ground, the other arm forward and up for balance; a small shudder.
- **SlideIn** (from a run, 0.2 s) and **SlideInDash** (from a dash, 0.17 s, sharper and lower): the drop from the run's or the dash's pose into it.
- **SlideUp** (letting go, 0.27 s): the push up into the run.
- **SlideStand** (slowed to a walk with the key held, 0.33 s): up into the crouch.
- **SlideJump** (0.17 s) and **SlideBonk** (0.5 s): her own versions of the stand-ins.
- **CrouchIdle** and **CrouchWalk**: the crouch is built, so these too, the walk with its feet planted at 2.2 u/s.
- QA: the trailing hand reaches the ground, and no part of her goes through it.

### Strafe: `StrafeL`, `StrafeR`, `WalkBack`, and their run versions

- Walk speed (7.4) and run speed (the sprint, 12) loops, left and right, plus a back-pedal for each: in the combat hold she moves backwards as often as sideways.
- Played at speed / stride, feet planted (the movement lane's `strides`).
- Which plays: the same 45 / 135 degree sectors as the dash, on her travel against her drawn facing, with a little hysteresis so a diagonal does not flicker.

- How they are made: from the gait clips themselves, so they follow the movement lane's run and walk redo. Each frame of Walk or Run is posed, its feet's ground path is turned 90 degrees about her torso (sideways), the hips turn 60 degrees into the travel and the chest and head turn back to face forward; the legs are re-solved to the turned feet, so the planted foot still holds. The back-pedal is the gait played backwards in time (a planted foot then moves forward under her), the chest brought up from the run's lean to upright, the legs re-solved. Turning and reversing keep the foot's path length, so each plays at speed / the same stride as its gait.

### When she strafes: the strafe lock (coordinator, 2026-11-28)

A shift-lock style mode, general movement anywhere:
- **On:** her facing follows the camera's yaw; W/A/S/D already move relative to the camera; she strafes, back-pedals and dashes left, right and back.
- **Toggle key:** Y, a new movement action "Strafe lock" in `keys.ts`, remappable in Settings like the rest. Every left-hand key is taken (W A S D Q E R F G C Z X V T, Shift, Tab, Ctrl, 1 to 5); Y is the nearest free one to the left hand.
- **Automatic:** also on during combat's aim hold (0.6 s after an attack or ability), facing the aim.
- **Touch:** a "Lock" toggle button beside Slide, Dash and Jump.
- **The sim:** `MoveInput.face` (a yaw): when set, her facing eases to it instead of to her travel, and a dash keeps it.
- **For David on the page:** confirm the key, and pick: a toggle (built), hold to lock, or automatic whenever a weapon is out.

### The strafe camera (numbers to confirm on the page)

While the strafe lock is on (by the key, or combat's hold):
- the auto-follow holds: the camera never swings round her;
- the focus's lead along her velocity becomes a lag on its sideways part: the focus trails her by 0.12 s of her sideways speed, at most 1.0 u, damped at 5/s, so at a walk she slides about 0.9 u across the frame the way she moves and re-centres in about 0.5 s when she stops; the forward part keeps today's lead;
- the camera stays behind her shoulder line: its yaw is the player's (mouse-look in the ruins), unchanged.

## 4. Build and QA

- Authored in `HerTech.luau` with HerIK, like HerLoco; exported locally (`art/roblox/kit/local/export.sh`), synced to Studio (`ReplicatedStorage.MovementTech`, `RBX_ANIMSAVES.MovementTech`) only at the end, after asking for tethos-kit.
- Wiring on her body only: the clip names in `clips.ts`, the direction pick in ClipRig, the strides in ModelBody, the travel heading in the motion (PlayerAvatar), the camera lag (PlayerAvatar focus, `autoFollow`).
- Self-QA every clip frame by frame (`her-pops.mjs`, `her-fk.mjs`, planted feet), side-by-sides against the references at 30 fps, stills, in-game clips (the dash four ways, sprint into slide, strafe both ways with the camera), then a review page.
