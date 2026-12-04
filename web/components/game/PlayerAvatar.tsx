"use client";

import { Suspense, useRef, useState, useEffect, useCallback, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { liveIslandWeather } from "@/lib/game/islandWeather";
import { AudioManager, type SFXName } from "@/lib/game/audio";
import { WORLD_SNOW } from "@/lib/game/modelMaterials";
import { cameraRelative, getCameraForwardXZ } from "@/lib/game/cameraBasis";
import { bindGameKeys } from "@/lib/game/keyboardInput";
import { WATER_DROP } from "@/lib/game/grid";
import { calculateCurvedHtmlPosition, pickCurvedSurface } from "@/lib/game/worldProjection";
import MoveTargetIndicator from "./MoveTargetIndicator";
import { newMoveMark, placeMark, settleMark } from "@/lib/game/moveMark";
import Character, { CHARACTER_HEIGHT, CHARACTER_SCALE, LEAF_URL, type CharacterMotion, type ClipName, type HeldView } from "./character/Character";
import ModelBody, { DEV_BODY, MODEL_BODY_GAIT, MODEL_BODY_HEIGHT, MODEL_BODY_JUMP, MODEL_BODY_RADIUS, modelSeatHeight } from "./character/ModelBody";
import { DEV_BODY_SCALE } from "@/lib/game/devWorldScale";
import { toolByKey } from "@/lib/game/tools";
import { itemModel } from "@/lib/game/itemModels";
import { timeScale as worldSpeed } from "@/lib/game/slowMotion";
import type { WheelItem } from "@/lib/game/toolWheel";
import type { CharacterLook } from "@/lib/game/character/look";
import { useMyLook } from "@/lib/game/character/lookStore";
import { airPhase, combatClip, gripFor, GRIP_HAND, SEAT_CLIPS, seatLift, VERBS, verbClip, verbInfo, type CombatView, type Verb } from "@/lib/game/character/clips";
import type { SeatDrive } from "@/lib/game/emotePlay";
import { useWorldClips } from "./character/useWorldClips";
import { useLocalAvatarTap } from "@/lib/net/localAvatar";
import { combat, useCombatValue } from "@/lib/game/combat/runtime";
import { combatFacing, combatPush, combatTuning, dashDodge } from "@/lib/game/combat/actions";
import { classMove } from "@/lib/game/combat/classRuntime";
import { signaturePaint, surfJump } from "@/lib/game/combat/primitives";
import { applyKick } from "@/lib/game/combat/moveHooks";
import { fadeOf, rooted } from "@/lib/game/combat/field";
import { weaponTrail } from "@/lib/game/fx/trail";
import { useClassTag, useShowClass } from "@/lib/game/hudPrefs";
import { WEAPONS as SYSTEM_WEAPONS } from "@/lib/combat/weapons";
import { WEAPONS } from "@/lib/game/combat/data";
import { shakeCamera } from "@/lib/game/cameraJuice";
import { STUCK_TIME, advanceMove, clearSpot, createMoveSim, createMoveState, interpolated, topSpeed, towards, MOVE_TUNING, NO_INPUT, type MoveEvent, type MoveInput, type MoveSim, type MoveState, type MoveTuning, type MoveWorld } from "@/lib/game/movement/sim";
import { crouchKey, useKeyboardLocked, useMoveKeys } from "@/lib/game/movement/keys";
import { strafeLock, strafeFocus, toggleStrafeLock, LAG_RATE } from "@/lib/game/movement/strafe";
import { easeFacing } from "@/lib/game/locomotion";
import { stepBack } from "@/lib/game/residentTalk";
import { routePilot, type RouteStep } from "@/lib/game/movement/course";
import type { AvatarRide } from "@/lib/game/movement/ride";
import { hudLive } from "@/lib/game/hudStore";
import { BASE_FOV, EVENT_CLIP, SEAT_FOV, MOVE_JUICE, TAKEOFF, applyFov, liveWind, momentumOf, screenOf, touchStick, useMoveParticles, type MoveJuice, type MoveTelemetry } from "./movement/moveFx";
import { LAND, SPLASH, cooldownWisp, dashBurst, dashReady as dashBack, footprint, footstep, glideFurl, glideOpen, glideRibbon, glideSetDown, groundUnder, landKind, landing, leanStep, mantleGrab, mantleStep, puffRing, rollTumble, scuff, settle, skidKick, skidPush, slideBurst, slidePop, slideTrail, splash, springStep, streak, takeoff, trail, type GroundKind } from "@/lib/game/movement/juice";

/**
 * The player on the movement kit (specs/movement.md): keys, the touch stick or
 * a tap, camera-relative, stepped through lib/game/movement/sim at a fixed
 * 120 Hz on the scene's `world` and drawn between steps as the shared 3D
 * character (row 105). Each step's events and each foot contact become juice
 * on this avatar (look spec §7.1, specs/movement-feel.md): clips, squash and
 * stretch, our painted particles by the ground underfoot (lib/game/movement/
 * juice.ts), sounds, a dash's streaks and afterimages, and the wind at the
 * heels while the dash recharges. It writes the follow camera's focus
 * (`camTarget`: a lead along the velocity, at the level it stands on) and
 * widens the FOV with speed.
 *
 * World interactions become clip requests: sit/study/sleep seats (tsi:sit),
 * fishing (tsi:fish-cast / tsi:fish-end), forage and net (tsi:peaceful-act,
 * tsi:flower-pick, tsi:critter-catch), emotes (tsi:emote {clip}), and the encounter state when `combat` is set: there Q's dash is the
 * dodge (its i-frames), knockback and ability dashes push through the sim, and
 * a cast roots you until a dodge breaks it.
 *
 * `glider` (the leaf glider is owned and this scene allows it, specs/glider.md)
 * turns the sim's glide on and puts the leaf in the right hand while gliding: it
 * pops open, the avatar banks into turns and sways under it, faint wind lines
 * at speed, a soft puff on landing, and the camera eases down with it.
 */

interface PlayerAvatarProps {
  spawnPosition: [number, number, number];
  /** Written when the avatar moves: where the player stands (the scene's shared position). */
  player?: React.RefObject<THREE.Vector3>;
  /** What the kit walks on: `top` and `wet` (lib/game/movement/sim). */
  world: MoveWorld;
  groundHeight: (x: number, z: number) => number;
  groundSurface?: (x: number, z: number) => number;
  /** Written every frame: where the follow camera looks (IslandAtmosphere useFollowCamera). */
  camTarget?: React.RefObject<THREE.Vector3>;
  playerName?: string;
  /** Your own name over your head: off by default (v1 name tags, specs/v1-drop.md §3: your own name is hidden). */
  showNameplate?: boolean;
  /** The member's level (combat progression); the nameplate leaves it out until known. */
  playerLevel?: number;
  /** TSI member (row 223): subtle blue dot + glow on the nameplate. */
  member?: boolean;
  /** Encounter: the ruins' kit (Q dodges); clips and facing follow the combat runtime; the weapon is in hand. */
  combat?: boolean;
  /** A change puts you back at the spawn (the ruins' defeat wakes you at the gate without remounting the scene). */
  respawn?: number;
  /** The leaf glider: owned, and this area allows it (the village and the home island; never the ruins). */
  glider?: boolean;
  frozen?: boolean;
  /** Another clip file for this avatar (a volleyball match's vb_clips.glb, loaded only while you play). */
  clips?: string;
  desktopClickToMove?: boolean;
  /** /lab/move: live tuning and juice, slow motion, the HUD's readout and the Walk clip's pace. */
  tuning?: MoveTuning;
  juice?: MoveJuice;
  timeScale?: number;
  telemetry?: React.RefObject<MoveTelemetry>;
  walkSpeed?: number;
  /** Walk only (the café, cafe-polish §4): no running, jumping or dashing. */
  walkOnly?: boolean;
  /** What this player holds from the tool wheel (specs/game-ui.md): drawn in the hand. In an encounter the weapon is the runtime's. */
  held?: WheelItem | null;
  /** A scripted ride (the boat trip, arrival-wharf.md): while active it places and poses the avatar and the walker waits. */
  ride?: AvatarRide;
}

const playSFX = (name: SFXName, rate = 1, gain = 1, variant?: number) => AudioManager.playSFX(name, { rate, gain, variant });
/** The ground under a point, for the effect, tint and sound of every move there (module scope: see turnTo). */
function groundAt(surface: ((x: number, z: number) => number) | undefined, world: MoveWorld, x: number, z: number): GroundKind {
  return groundUnder(surface?.(x, z), WORLD_SNOW.value, world.wet, x, z);
}
/** The jump's anticipation: the body stays crouched on the ground this long (seconds) while the sim already rises, then springs after it. */
const ANTIC = DEV_BODY ? 0.1 : 0.06; // her body's deeper wind-up holds a beat longer (page 2 jump)
/** Her double jump's camera drop (FlameMagicMoveset: CameraOffset 3 studs down, tweened back over 0.5 s, Sine Out). */
const AIR_JUMP_DIP = 1.0, AIR_JUMP_DIP_T = 0.5;
/** Her big-fall shake (booderman529's day4 gravthrust: CameraShaker ShakeOnce(2.85, 25, 0, 0.45)), on a roll or a stagger only (David, page 2: "no ground shake when jumping"): world units at a heavy landing, and its decay a second (gone in about 0.45 s). */
const LAND_SHAKE = 0.15, LAND_SHAKE_DECAY = 8.7;
/**
 * Her running take-off (page 4; David's jump-3 mark: "jump while running is buggy"): faster than this over the ground, a
 * jump or hop leaves straight from the stride into Air's take-off stretch, with no wind-up crouch (the Jump clip) and no
 * anticipation hold (the drawn body sat on the ground while the sim rose, then popped up), as from standing.
 */
const RUN_TAKEOFF = MODEL_BODY_GAIT.walkSpeed * 1.5;
/** Streaks through a dash, a step apart (s); fainter ones at top speed. */
const STREAK_EVERY = 0.05, FAST_STREAK_EVERY = 0.12;

/** Face a point (module scope: the react compiler freezes values reached through hooks inside component code). */
function turnTo(s: MoveState | undefined, x: number, z: number) { if (s) s.facing = Math.atan2(x - s.x, z - s.z); }
/** Turn toward a point over a moment, standing (`tsi:face`: a resident you talk to). */
function easeTurn(s: MoveState, goal: { x: number; z: number }, dt: number) {
  if (s.mode !== "ground" || Math.hypot(s.vx, s.vz) > 0.2 || Math.hypot(goal.x - s.x, goal.z - s.z) < 0.05) return;
  s.facing = easeFacing(s.facing, Math.atan2(goal.x - s.x, goal.z - s.z), 9, dt);
}

/**
 * Bank the body about a pivot `pivotY` above the anchor (a glider's grip overhead, a slide's seat on the ground): `roll`
 * about the way it faces (into a turn), `pitch` about its side (a slide lies back deeper with speed). Module scope, see turnTo.
 */
const bankAxis = new THREE.Vector3(), bankPivot = new THREE.Vector3(), pitchQ = new THREE.Quaternion();
function bankAbout(group: THREE.Group, yaw: number, roll: number, pivotY: number, pitch = 0) {
  if (Math.abs(roll) < 1e-4 && Math.abs(pitch) < 1e-4) { group.quaternion.identity(); group.position.set(0, 0, 0); return; }
  group.quaternion.setFromAxisAngle(bankAxis.set(Math.sin(yaw), 0, Math.cos(yaw)), roll);
  group.quaternion.multiply(pitchQ.setFromAxisAngle(bankAxis.set(Math.cos(yaw), 0, -Math.sin(yaw)), pitch));
  bankPivot.set(0, pivotY, 0);
  group.position.copy(bankPivot).sub(bankPivot.applyQuaternion(group.quaternion));
}
/** The grip's height above the feet in the Glide clip (build_clips.py GLIDE_GRIP, rig units × the character's scale). */
const GRIP_Y = 0.58 * CHARACTER_SCALE;

/** The body's pivot when tilting with a boat: the hips on the bench, about knee height standing. */
const RIDE_PIVOT = { seated: 0.3, standing: 0.45 };
/**
 * A frame of a scripted ride (module scope, see turnTo): the avatar where the ride puts it, posed as it says, the body
 * tilting with the boat, footsteps on the boards from the feet; the camera's focus is the ride's.
 */
function rideFrame(r: AvatarRide, g: THREE.Group, bd: THREE.Group, hd: THREE.Group, m: CharacterMotion, f: { steps: number; sq: number; sqv: number; focus: THREE.Vector3; level: number; lead: THREE.Vector2; pan: THREE.Vector2; rise: THREE.Vector2 },
  pool: ReturnType<typeof useMoveParticles>["pool"], amount: number) {
  g.position.set(r.x, r.y, r.z);
  f.sq = f.sqv = 0;
  f.rise.set(0, 0);
  bd.scale.setScalar(DEV_BODY_SCALE); // 1 in production (dev ?world=, lib/game/devWorldScale.ts)
  bankAbout(bd, r.yaw, r.roll, r.seated ? RIDE_PIVOT.seated : RIDE_PIVOT.standing, r.pitch);
  hd.position.set(r.x, r.y, r.z);
  Object.assign(m, { yaw: r.yaw, speed: r.seated ? 0 : r.speed, lift: r.seated ? r.lift : 0, pose: r.seated ? "Sit" : null, move: r.move ?? null, air: r.air, rate: 1 });
  if (r.hop) { m.play = "Jump"; r.hop = false; }
  if (r.play) { m.play = r.play; r.play = null; }
  if (r.upper) { m.upper = r.upper; r.upper = null; }
  if (r.playRate) { m.playRate = r.playRate; r.playRate = undefined; }
  if (r.land) { m.stop = true; r.land = false; }
  // Footsteps from the feet on the boards: the sound, and what the boards throw (nothing but the sound, as on any wood).
  if (m.steps !== undefined && m.steps !== f.steps) {
    f.steps = m.steps;
    if (r.ground && !r.seated && r.speed > 0.6) {
      const side = m.foot === 0 ? 0.1 : -0.1, px = r.x + Math.cos(r.yaw) * side, pz = r.z - Math.sin(r.yaw) * side;
      const sound = footstep(pool, r.ground, px, r.y, pz, Math.sin(r.yaw) * r.speed, Math.cos(r.yaw) * r.speed, false, amount);
      playSFX(sound.name, sound.rate, sound.gain, sound.name === "footstep-grass" ? m.foot : undefined);
    }
  }
  f.focus.set(r.focus.x, r.focus.y, r.focus.z);
  f.level = r.focus.y;
  f.lead.set(0, 0);
  f.pan.set(0, 0);
}

/** Space let go within this long in the air is a tap (an air-jump class's Air Step); held longer, the glider. */
const AIR_TAP = 0.18;
/**
 * Where you sit (or lie, or dance round the campfire): `ground` is a spot on the ground rather than furniture (getting
 * up leaves you standing there); `drive` moves it each frame (the campfire's stomp ring carries you round the fire).
 */
/** `hide`: seen first person, your own avatar unseen (the sushi bar's stools); `exit`: where getting up puts you, facing `yaw`. */
type SeatExit = { x: number; z: number; yaw: number };
type Seat = { x: number; z: number; clip: ClipName; lift: number; yaw: number; ground?: boolean; drive?: SeatDrive; hide?: boolean; exit?: SeatExit };


export default function PlayerAvatar({ spawnPosition, player, world, groundHeight, groundSurface, camTarget, playerName = "Player", showNameplate = false, playerLevel, member = false, combat: inCombat = false, respawn = 0, glider = false, frozen = false, clips, desktopClickToMove = false, tuning, juice, timeScale, telemetry, walkSpeed = MOVE_TUNING.walkSpeed, walkOnly = false, held = null, ride }: PlayerAvatarProps) {
  const anchor = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null);
  const motion = useRef<CharacterMotion>({ speed: 0, yaw: 0, lift: 0, pose: null, play: null, move: null, afterimages: true });
  const { look } = useMyLook();
  const { camera, gl } = useThree();
  const bindings = useMoveKeys(), locked = useKeyboardLocked();
  // Crouch/slide: Ctrl on macOS, C elsewhere (Ctrl there only in fullscreen with the keyboard locked).
  const crouch = crouchKey(bindings, locked);
  const [x0, , z0] = spawnPosition;
  const sim = useRef<MoveSim | null>(null), simAt = useRef<[number, number, number] | null>(null);
  useLocalAvatarTap(motion, held, sim);
  const keys = useRef<Record<string, boolean>>({});
  const presses = useRef({ jump: false, dash: false });
  const target = useRef<{ x: number; z: number } | null>(null);
  /** A point to turn and face while standing still (`tsi:face`, null lets go): the resident you're talking to. */
  const faceGoal = useRef<{ x: number; z: number } | null>(null);
  /** Where a talk opened in someone's face steps you back to (and when it gives up), facing them all the while. */
  const backOff = useRef<{ x: number; z: number; until: number } | null>(null);
  const seat = useRef<Seat | null>(null);
  const reported = useRef<THREE.Vector3 | null>(null);
  const fx = useRef({ sq: 0, sqv: 0, steps: 0, trail: 0, stuck: 0, level: 0, punch: 0, leaf: 0, leafV: 0, bank: 0, pitch: 0, lean: 0, leanV: 0, lastSpeed: 0, sprint: false, sliding: false, slideT: 0, slideBeat: 0, drop: 0, heading: 0,
    mode: "ground", tumbled: false, ribbonT: 0, ribbonK: 0, lead: new THREE.Vector2(), pan: new THREE.Vector2(), rise: new THREE.Vector2(), focus: new THREE.Vector3(x0, 0, z0),
    // Juice timers (specs/movement-feel.md): anticipation, the Air pose, the camera dip, streaks, afterimages, the cooldown wind.
    ajDip: 0, dust: null as null | { t: number; x: number; y: number; z: number; vx: number; vz: number }, antic: 0, anticY: 0, jumped: false, vy0: 6, fallT: 0, dip: 0, dipV: 0, streakT: 0, streakK: 0, ghostT: 0, dashT: 0, cdT: 0, wispT: 0, ready: true, sinceDash: 99, grow: 1, fadeGhost: 0, shoreT: 0, shoreOn: false,
    /** An air press waiting to be a tap (Air Step) or a hold (the glider): seconds held, or null. */
    airHeld: null as number | null });
  // The glider is a flag on the sim (never in an encounter); the lab's tuning can carry it too.
  // Her body (dev ?body=) is a wider column (audit a10), jumps her own way (MODEL_BODY_JUMP) and walks and jogs at her own speeds (MODEL_BODY_GAIT).
  const kit = useMemo(() => {
    const t = tuning ?? MOVE_TUNING, body = DEV_BODY ? { ...t, radius: MODEL_BODY_RADIUS, ...MODEL_BODY_JUMP, ...MODEL_BODY_GAIT } : t;
    return glider ? { ...body, glider: 1 } : body;
  }, [tuning, glider]);
  const leafOwned = !inCombat && kit.glider > 0;
  const particles = useMoveParticles();
  const combatPrev = useRef<CombatView | null>(null);
  // Classes v2 (§1.9): the class icon and mastery title under the name, the mastery or shop frame round the plate.
  const classTag = useClassTag(), showClass = useShowClass(), tag = showClass ? classTag : null;
  /** Where a tap is walking you (the move target, arrival-wharf.md §4): placed on a tap, settled when the walk ends. */
  const moveMark = useRef(newMoveMark());
  // Micro-anim loop iter 1 (2026-07-24): cozy sit beat, a settle puff and a brief contented ♪ over the head.
  const [sitNote, setSitNote] = useState(false);
  const sitNoteTimer = useRef<number | null>(null);
  /** The ride had the avatar last frame (arrival-wharf.md): letting go hands it back to the walker there. */
  const riding = useRef(false);
  /** The nameplate: tucked away while a ride has the avatar (the boat trip is a scene, not a walk). */
  const plate = useRef<HTMLDivElement>(null);
  /** Dev (evidence): a scripted pilot, and pause / run-for-a-moment to shoot frames. */
  const dev = useRef<{ pilot: ReturnType<typeof routePilot> | null; paused: boolean; budget: number }>({ pilot: null, paused: false, budget: 0 });

  // Keys (remappable, lib/game/movement/keys); held keys are read each frame, presses wait for the sim.
  useEffect(() => {
    if (frozen) return;
    const b = bindings, walk = [b.forward, b.left, b.back, b.right];
    return bindGameKeys({ keys: keys.current, accepted: [...Object.values(b).filter(k => k !== b.crouch), crouch].filter(Boolean),
      onReset: () => { target.current = null; },
      onPress: (e) => {
        const k = e.key.toLowerCase();
        // Ctrl with a game key is play (crouch/slide): no browser shortcut, where a page can stop one.
        if (k === b.jump || k === b.dash || e.ctrlKey) e.preventDefault();
        if (e.repeat) return;
        if (k === b.jump) presses.current.jump = true;
        if (k === b.dash) presses.current.dash = true;
        if (DEV_BODY && k === b.lock) toggleStrafeLock(); // the strafe lock is her body's (movement-tech: today's body unchanged)
        if (walk.includes(k)) target.current = null;
      },
    });
  }, [bindings, crouch, frozen]);

  // Tap-to-walk: touch only (refinement 2026-07-22: on fine pointers WASD is the verb and misclicks kept sending you walking).
  const raycaster = useRef(new THREE.Raycaster());
  const handleClick = useCallback((e: MouseEvent) => {
    if (frozen || e.defaultPrevented) return;
    if (!desktopClickToMove && window.matchMedia("(pointer: fine)").matches) return;
    const rect = gl.domElement.getBoundingClientRect();
    raycaster.current.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
    // Against the visually curved heightfield, not a flat plane (2026-07-08 sync fix).
    const hit = pickCurvedSurface(raycaster.current.ray, camera, groundHeight);
    if (!hit) return;
    target.current = { x: hit.x, z: hit.z };
    fx.current.stuck = 0;
    playSFX("click");
    placeMark(moveMark.current, hit.x, hit.z, groundHeight);
  }, [camera, gl, groundHeight, frozen, desktopClickToMove]);
  useEffect(() => {
    gl.domElement.addEventListener("click", handleClick);
    return () => gl.domElement.removeEventListener("click", handleClick);
  }, [gl, handleClick]);

  // Getting up puts you in the open beside the seat, its front first; the avatar eases over from the seat.
  const leaveSeat = useCallback(() => {
    const s = seat.current;
    if (!s) return;
    seat.current = null;
    motion.current.pose = null;
    // Off the ground (a sit on the sand, the campfire's rings) you get up where you are; off furniture, beside it; from a
    // seat with its own way out, there (no easing over: you're seen again only once you're out).
    const [x, z] = s.exit ? [s.exit.x, s.exit.z] : s.ground ? [s.x, s.z] : clearSpot(world, s.x, s.z, groundHeight(s.x, s.z), s.yaw);
    sim.current = createMoveSim(createMoveState(x, z, world, s.exit?.yaw ?? s.yaw));
    if (!s.exit) fx.current.rise.set(s.x - x, s.z - z);
    fx.current.sqv += 3;
    setSitNote(false);
  }, [world, groundHeight]);

  // G3 seats: the same seat without a clip stands you up; a different or first seat sits you there. The same seat WITH
  // a clip re-poses you (study: Study in focus, Stretch on breaks). detail.clip picks Sit/Study/Stretch/Sleep; detail.seatY
  // is the furniture's seat (or bed) top in world y, the clip's authored seat height taken off it (ruling 18); detail.yaw
  // faces the seat's front (default: the camera).
  useEffect(() => {
    const onSit = (e: Event) => {
      const { x, z, clip, seatY, yaw = Math.PI, ground, drive, hide, exit } = (e as CustomEvent<{ x: number; z: number; clip?: ClipName; seatY?: number; yaw?: number; ground?: boolean; drive?: SeatDrive; hide?: boolean; exit?: SeatExit }>).detail;
      const cur = seat.current, same = !!cur && cur.x === x && cur.z === z;
      // Over water the avatar is drawn at the water's line, WATER_DROP under the ground there (here and on others' screens, drive.ts floorUnder): the lift is from it.
      const floor = groundHeight(x, z) - (world.wet(x, z) ? WATER_DROP : 0);
      const at = (c: ClipName): Seat => ({ x, z, clip: c, yaw, lift: seatY === undefined ? 0 : DEV_BODY ? seatY - floor - modelSeatHeight(c) : seatLift(c, seatY - floor, CHARACTER_SCALE), ground, drive, hide, exit });
      if (same && clip) { seat.current = at(clip); return; }
      if (same) { leaveSeat(); return; }
      seat.current = at(clip ?? "Sit");
      motion.current.pose = seat.current.clip;
      target.current = null;
      // Hidden (first person on a stool): no puff and no note over an avatar nobody here sees.
      if (hide) return;
      puffRing(particles.pool, groundAt(groundSurface, world, x, z), x, groundHeight(x, z), z);
      setSitNote(true);
      if (sitNoteTimer.current) window.clearTimeout(sitNoteTimer.current);
      sitNoteTimer.current = window.setTimeout(() => setSitNote(false), 1700);
    };
    // The emote wheel (lib/game/emotePlay.ts): sit or lie down on the ground where you stand (the same again gets you
    // up), or get up before a dance.
    const onHere = (e: Event) => {
      const clip = (e as CustomEvent<{ clip?: ClipName }>).detail?.clip, st = sim.current?.state;
      if (!clip || !st) return;
      if (seat.current?.clip === clip) { leaveSeat(); return; }
      if (seat.current) leaveSeat();
      const s = sim.current!.state;
      seat.current = { x: s.x, z: s.z, clip, yaw: s.facing, lift: 0, ground: true };
      motion.current.pose = clip;
      target.current = null;
      puffRing(particles.pool, groundAt(groundSurface, world, s.x, s.z), s.x, groundHeight(s.x, s.z), s.z);
    };
    const onStand = () => leaveSeat();
    window.addEventListener("tsi:sit", onSit);
    window.addEventListener("tsi:sit-here", onHere);
    window.addEventListener("tsi:stand", onStand);
    return () => {
      window.removeEventListener("tsi:sit", onSit);
      window.removeEventListener("tsi:sit-here", onHere);
      window.removeEventListener("tsi:stand", onStand);
      if (sitNoteTimer.current) window.clearTimeout(sitNoteTimer.current);
    };
  }, [groundHeight, groundSurface, world, leaveSeat, particles]);

  // Talking to a resident: turn to face them while you talk (a turn, not a snap), until they let you go. In their face,
  // you take a short step back first (onto ground at your level), still facing them.
  useEffect(() => {
    const on = (e: Event) => {
      const goal = (e as CustomEvent<{ x: number; z: number } | null>).detail ?? null, s = sim.current?.state;
      faceGoal.current = goal;
      const to = goal && s && s.mode === "ground" ? stepBack(s, goal, (x, z) => Math.abs(groundHeight(x, z) - s.y) < 0.35) : null;
      backOff.current = to && { ...to, until: performance.now() + 700 };
    };
    window.addEventListener("tsi:face", on);
    return () => window.removeEventListener("tsi:face", on);
  }, [groundHeight]);

  // World interactions → clips (fish, forage, net, emotes).
  const faceToward = useCallback((x: number, z: number) => turnTo(sim.current?.state, x, z), []);
  useWorldClips(motion, faceToward);

  useEffect(() => {
    // Dev (evidence scripts): read the sim, teleport, drive a route, step the sim a moment at a time.
    if (process.env.NODE_ENV === "production") return;
    Object.assign(window, { __move: {
      sim,
      teleport: (x: number, z: number, facing = 0) => { seat.current = null; sim.current = createMoveSim(createMoveState(x, z, world, facing)); },
      autopilot: (route?: RouteStep[]) => { dev.current.pilot = routePilot(route); },
      /** Walk to a world point as a tap would, with its marker (the move target's evidence). */
      tapTo: (x: number, z: number) => { target.current = { x, z }; fx.current.stuck = 0; placeMark(moveMark.current, x, z, groundHeight); },
      pause: () => { dev.current.paused = true; dev.current.budget = 0; },
      run: (seconds: number) => { dev.current.paused = true; dev.current.budget += seconds; },
      resume: () => { dev.current.paused = false; },
      /** Where the avatar is on the page (evidence crops), and the camera (evidence: no lag, no bob). */
      screen: () => (sim.current ? screenOf(interpolated(sim.current), camera, gl.domElement) : null),
      camera: () => camera.position.toArray(),
      /** Particles alive in the scene's movement system, and the ground under the avatar (evidence labels). */
      particles: () => particles.pool.alive,
      prints: () => particles.prints.alive,
      ground: () => { const s = sim.current?.state; return s ? groundAt(groundSurface, world, s.x, s.z) : null; },
    } });
  }, [world, camera, gl, particles, groundSurface, groundHeight]);

  useEffect(() => { hudLive.camera = camera; return () => { if (hudLive.camera === camera) hudLive.camera = null; }; }, [camera]);
  useFrame((_state, rawDelta) => {
    const g = anchor.current, bd = body.current, hd = head.current;
    if (!g || !bd || !hd) return;
    // A scripted ride (the boat trip): it has the avatar; when it lets go, the walker starts again where it left you,
    // and the camera pans across from the ride's focus.
    if (ride?.active) {
      const f = fx.current;
      rideFrame(ride, g, bd, hd, motion.current, f, particles.pool, (juice ?? MOVE_JUICE).footsteps);
      if (!riding.current && plate.current) plate.current.style.visibility = "hidden";
      riding.current = true;
      seat.current = null;
      target.current = null;
      particles.tick(_state.clock.elapsedTime, Math.min(rawDelta, 0.1), camera, liveWind());
      camTarget?.current.copy(f.focus);
      applyFov(camera, BASE_FOV, Math.min(rawDelta, 0.1));
      player?.current.set(ride.x, ride.y, ride.z);
      (reported.current ??= new THREE.Vector3()).set(ride.x, ride.y, ride.z);
      return;
    }
    if (riding.current && ride) {
      riding.current = false;
      if (plate.current) plate.current.style.visibility = "";
      sim.current = createMoveSim(createMoveState(ride.x, ride.z, world, ride.yaw));
      simAt.current = [x0, z0, respawn];
      const f = fx.current;
      f.level = ride.y;
      f.pan.set(f.focus.x - ride.x, f.focus.z - ride.z);
      bankAbout(bd, 0, 0, 0);
    }
    const p = combat.rt.player, d = dev.current, f = fx.current, m = motion.current, j = juice ?? MOVE_JUICE, st = touchStick, k = keys.current, b = bindings;
    // The ruins: the combat kit; an air-jump class (the Elementalist's Air Step) keeps the leaf glider on Space held (when owned).
    const t = inCombat ? combatTuning(p.speed, kit.glider > 0 && combat.rt.v2?.kit.movement?.on === "airJump") : kit;
    if (!sim.current || simAt.current?.[0] !== x0 || simAt.current[1] !== z0 || simAt.current[2] !== respawn) {
      sim.current = createMoveSim(createMoveState(x0, z0, world));
      simAt.current = [x0, z0, respawn];
    }
    // Spawned or built into something (an exit painted inside a prop, furniture placed where you stand): step out to the nearest open spot.
    const at = sim.current.state;
    if (at.mode === "ground" && !seat.current && (!(at.y < Infinity) || world.wet(at.x, at.z) || world.top(at.x, at.z) > at.y + t.stepUp)) {
      const [x, z] = clearSpot(world, at.x, at.z, groundHeight(at.x, at.z), at.facing, t);
      sim.current = createMoveSim(createMoveState(x, z, world, at.facing));
    }
    if (!reported.current) f.level = sim.current.state.y;
    // The tool wheel's slow motion (specs/game-ui.md §1) and /lab/move's.
    let dt = Math.min(rawDelta, 0.1) * (timeScale ?? 1) * worldSpeed();
    if (d.paused) { dt = Math.min(dt, d.budget); d.budget -= dt; }
    if (inCombat && combat.hitstop > 0) dt = 0; // a beat of hitstop: the swing's pose holds too (m.rate)

    // Intent: keys give a unit direction, the stick keeps its tilt; either drops a tap target, and any move gets you up from a seat.
    let ix = (k[b.right] ? 1 : 0) - (k[b.left] ? 1 : 0), iz = (k[b.forward] ? 1 : 0) - (k[b.back] ? 1 : 0);
    const keyed = Math.hypot(ix, iz), tilt = Math.hypot(st.x, st.z);
    if (keyed) { ix /= keyed; iz /= keyed; } else { ix = st.x; iz = st.z; }
    const jumpPressed = !walkOnly && (presses.current.jump || st.jumpPressed), dashPressed = !walkOnly && (presses.current.dash || st.dashPressed);
    presses.current.jump = presses.current.dash = false;
    st.jumpPressed = st.dashPressed = false;
    if (frozen || keyed || tilt > 0.05) target.current = null;
    if (seat.current && !frozen && (keyed || tilt > 0.2 || target.current || jumpPressed || dashPressed)) leaveSeat();

    const s = sim.current!, sitting = seat.current, push = inCombat ? combatPush(p) : undefined;
    // First person on a seat (the sushi bar's stools): your own avatar unseen.
    if (body.current && !inCombat) body.current.visible = !sitting?.hide;
    // A seat that moves (the campfire's stomp ring) places you before you're drawn.
    sitting?.drive?.(sitting);
    let events: MoveEvent[] = [];
    if (!sitting) {
      if (m.pose && SEAT_CLIPS.has(m.pose)) m.pose = null;
      const { fx: fwdX, fz: fwdZ } = getCameraForwardXZ(camera);
      const goal = target.current && towards(s.state, target.current.x, target.current.z, t);
      if (!goal) target.current = null;
      // In the ruins defeat stops you and a cast roots you (a v2 drawn shape doesn't: WASD keeps moving you); the dodge still goes, and breaks the cast (row C3).
      // Rooted (the World Tree) you stay put and can't dash out; rooted too while a channelled ult charges (Cataclysm).
      const down = inCombat && !p.alive, root = inCombat && rooted(combat.rt), live = !frozen && !down && !root && !(inCombat && combat.rt.casting && !combat.rt.casting.free) && !(inCombat && combat.rt.v2?.channel);
      // Classes v2 movement hooks: an air jump is the movement passive's (Air Step), never a buffered jump; what abilities asked moves the sim now.
      // An air-jump class taps or holds Space in the air: let go within AIR_TAP s and it's the Air Step; held, the press reaches the
      // sim once you fall (the glider, when owned and allowed).
      const aloftNow = s.state.mode === "air" || s.state.mode === "glide", tapKit = inCombat && combat.rt.v2?.kit.movement?.on === "airJump";
      let airJump = false, airPress = false;
      // Her body's double jump (out of combat): a tap of Space in the air jumps again; with the leaf owned, a hold past AIR_TAP
      // still reaches the glider once falling.
      const tapJump = !inCombat && t.airJumps > 0 && aloftNow;
      let herAirJump = false;
      if (tapJump && t.glider > 0) {
        if (jumpPressed) f.airHeld = 0;
        if (f.airHeld !== null) {
          if (!(k[b.jump] || st.jump)) { if (f.airHeld < AIR_TAP) herAirJump = true; f.airHeld = null; }
          else if ((f.airHeld += dt) >= AIR_TAP && s.state.vy <= 0) { airPress = true; f.airHeld = null; }
        }
      } else if (tapJump && jumpPressed) herAirJump = true;
      if (!inCombat && !aloftNow) f.airHeld = null;
      if (inCombat && combat.rt.v2) {
        if (tapKit) {
          if (jumpPressed && aloftNow) f.airHeld = 0;
          if (f.airHeld !== null) {
            if (!(k[b.jump] || st.jump)) { if (f.airHeld < AIR_TAP && aloftNow) airJump = classMove(combat.rt, { x: s.state.x, z: s.state.z }, "airJump"); f.airHeld = null; }
            else if ((f.airHeld += dt) >= AIR_TAP && s.state.vy <= 0) { airPress = true; f.airHeld = null; }
            if (!aloftNow) f.airHeld = null;
          }
        } else if (jumpPressed && aloftNow && classMove(combat.rt, { x: s.state.x, z: s.state.z }, "airJump")) airJump = true;
        // A blink lands only on ground near your level (never inside a cliff or up a wall); the rest of the kick still applies.
        if (p.kick?.blink && p.kick.to && Math.abs(world.top(p.kick.to.x, p.kick.to.z) - s.state.y) > 1.2) p.kick.to = undefined;
        if (p.kick) {
          const to = p.kick.to;
          applyKick(s.state, p.kick, t);
          // A teleport keeps speed and arc; on the ground it lands on the ground there; nothing streaks between the two places.
          if (to) { if (s.state.mode !== "air" && s.state.mode !== "glide") s.state.y = groundHeight(to.x, to.z); else s.state.y = Math.max(s.state.y, groundHeight(to.x, to.z)); s.prev = { ...s.state }; }
          p.kick = null;
        }
      }
      const press = (tapKit || (tapJump && t.glider > 0)) && aloftNow ? airPress : jumpPressed;
      const piloted = d.pilot && dt > 0 ? d.pilot(s.state, dt) : null;
      if (d.pilot && dt > 0 && !piloted) d.pilot = null;
      const steer = goal ?? cameraRelative(ix, iz, fwdX, fwdZ);
      // The step back out of someone's face as a talk opens: it walks you even while the talk holds you still.
      const back = backOff.current && performance.now() < backOff.current.until ? towards(s.state, backOff.current.x, backOff.current.z, t) : null;
      if (!back) backOff.current = null;
      const lockOn = !!DEV_BODY && (strafeLock.on || (inCombat && p.aimHold > 0));
      const faceYaw = inCombat && p.aimHold > 0 ? p.facing : Math.atan2(fwdX, fwdZ);
      const input: MoveInput = piloted ?? (back ? { ...NO_INPUT, x: back.x, z: back.z } : live ? {
        x: steer.x, z: steer.z,
        sprint: !walkOnly && (!!k[b.sprint] || (!keyed && tilt > 0.92)), sneak: (!!crouch && !!k[crouch]) || st.crouch,
        jump: !walkOnly && (!!k[b.jump] || st.jump) && !airJump, jumpPressed: press && !airJump, dashPressed, airJump: herAirJump,
      } : { ...NO_INPUT, dashPressed: !frozen && !down && !root && dashPressed });
      if (inCombat) { input.push = push; if (p.aimHold > 0 || Math.hypot(s.state.vx, s.state.vz) < 0.6) s.state.facing = p.facing; } // attacking or standing: the kit turns from your facing (a dash with no stick goes that way)
      // A slide and the glider face the way they go (the slide's legs lead), the lock or not.
      if (lockOn && live && s.state.mode !== "slide" && s.state.mode !== "glide") input.face = faceYaw;
      strafeLock.active = lockOn && live;
      events = advanceMove(s, input, dt, world, t);
      f.sprint = input.sprint && !s.state.winded && (input.x !== 0 || input.z !== 0);
      hudLive.stamina = s.state.stamina; hudLive.winded = s.state.winded;
      if (faceGoal.current && frozen) easeTurn(s.state, faceGoal.current, dt);
      if (back && faceGoal.current) turnTo(s.state, faceGoal.current.x, faceGoal.current.z);
      if (target.current) {
        f.stuck = Math.hypot(s.state.vx, s.state.vz) < 0.3 ? f.stuck + dt : 0;
        if (f.stuck > STUCK_TIME) target.current = null;
      }
      // A dash, for whoever is teaching it (the arrival's dock, lib/game/arrival/tutorial.ts).
      if (!inCombat && events.some(e => e.kind === "dash")) window.dispatchEvent(new Event("tsi:dash"));
      if (inCombat && events.some(e => e.kind === "dash")) dashDodge(combat.rt, { x: s.state.dashX, z: s.state.dashZ }, s.state.airDashes > 0); // an air dash: no i-frames
      if (inCombat && combat.rt.v2) for (const e of events) {
        const on = e.kind === "dash" ? "dash" : e.kind === "slide" || e.kind === "dashslide" || e.kind === "landslide" ? "slide" : e.kind === "land" ? "land" : null;
        if (on) classMove(combat.rt, { x: s.state.x, z: s.state.z }, on);
        if (e.kind === "slidejump" && surfJump(combat.rt)) { applyKick(s.state, p.kick!, t); p.kick = null; } // off a bone surf: the slide-jump carries more
      }
    }
    const state = s.state, speed = sitting ? 0 : Math.hypot(state.vx, state.vz);
    const [x, y, z] = sitting ? [sitting.x, groundHeight(sitting.x, sitting.z), sitting.z] : interpolated(s);
    // The walk to a tapped spot is over: the marker presses down if you got there, or shrinks away.
    const mk = moveMark.current;
    if (!target.current && (mk.phase === "appear" || mk.phase === "hold")) settleMark(mk, Math.hypot(x - mk.x, z - mk.z) < 0.45);
    const wet = world.wet(x, z), floor = wet ? world.top(x, z) - WATER_DROP : world.top(x, z), groundY = Math.min(y, floor);
    const aloft = state.mode === "air" || state.mode === "glide", grounded = !!sitting || (!aloft && state.mode !== "mantle" && state.mode !== "splash");

    // ── Events → clips, particles from our pack by the ground underfoot, sounds, squash (specs/movement-feel.md) ──
    const pool = particles.pool, rain = liveIslandWeather() === "rain";
    // Her take-off dust waits for the body to leave the ground (day3's jump particle goes off with the launch, after the wind-up).
    if (f.dust && (f.dust.t -= dt) <= 0) { const d = f.dust; takeoff(pool, groundAt(groundSurface, world, d.x, d.z), d.x, d.y, d.z, d.vx, d.vz, j.takeoff); f.dust = null; }
    for (let i = 0; i < events.length; i++) {
      const e = events[i], clip = EVENT_CLIP[e.kind];
      if (clip && !(e.kind === "dash" && state.mode === "glide")) m.play = clip; // the gust keeps the Glide pose: the leaf stays overhead
      switch (e.kind) {
        case "hop":
          // Touch down and straight back up: a quick squash that springs into the stretch, a light chained puff.
          if (DEV_BODY) m.play = null; // her chained hop goes on in Air's stretch, not back into the wind-up crouch
          f.sq = Math.min(f.sq, -0.12 * j.squash); f.sqv = 6 * j.squash;
          takeoff(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, state.vx, state.vz, j.takeoff, true);
          f.jumped = true; f.vy0 = Math.max(2, state.vy); f.fallT = 0; playSFX("jump"); break;
        case "slidejump":
          // Out of the slide: its own gather (SlideJump), no anticipation hold; a pop of dust where it left the ground.
          f.sqv += 4 * j.squash;
          slidePop(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, state.vx, state.vz, j.slideBurst);
          f.jumped = true; f.vy0 = Math.max(2, state.vy); f.fallT = 0; playSFX("jump", 0.92); break;
        case "slide": case "dashslide": case "landslide": {
          // Into the slide: the FOV punches out and the camera drops with you. Her body (movement-tech): the camera dips, the
          // body squashes, a puff of dust on every slide (more out of a dash), the whoosh and scrape; today's body as on main.
          const g = groundAt(groundSurface, world, e.x, e.z);
          if (e.kind === "dashslide") playSFX("blip4", 0.8, 0.6);
          if (DEV_BODY) {
            f.punch = Math.max(f.punch, 2 * j.slideKick * (e.kind === "slide" ? 1 : 1.3)); f.sqv -= 3.5 * j.squash; f.dipV -= 1.1 * j.camDip; f.slideT = 0;
            slideBurst(pool, g, e.x, e.y, e.z, state.vx, state.vz, j.slideBurst * (e.kind === "dashslide" ? 1 : e.kind === "landslide" ? 0.7 : 0.6), true);
            playSFX("vb-dive", 1.15, 0.55); playSFX("slide-scrape", 1, 0.5); playSFX("footstep", 0.6, 0.6); break;
          }
          f.punch = Math.max(f.punch, j.slideKick * (e.kind === "slide" ? 1 : 1.3)); f.sqv -= 2 * j.squash; f.slideT = 0;
          if (e.kind !== "slide") slideBurst(pool, g, e.x, e.y, e.z, state.vx, state.vz, j.slideBurst * (e.kind === "landslide" ? 0.7 : 1));
          playSFX("footstep", 0.6, 0.85); break;
        }
        case "stand": if (!m.play) m.play = state.crouch ? "SlideStand" : "SlideUp"; playSFX("footstep", 1.1, 0.55); break;
        case "jump": case "long": case "dashjump": {
          // Anticipation, visual only: the body holds a crouch on the ground for a few frames while the sim rises, then springs.
          // Her body at a run leaves from the stride (RUN_TAKEOFF).
          const runOff = DEV_BODY && Math.hypot(state.vx, state.vz) > RUN_TAKEOFF;
          if (runOff) { m.play = null; f.sqv += 4.5 * j.squash; takeoff(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, state.vx, state.vz, j.takeoff); f.jumped = true; f.vy0 = Math.max(2, state.vy); f.fallT = 0; playSFX("jump"); break; }
          if (j.anticipation > 0) { f.antic = ANTIC; f.anticY = e.y; f.sq = -0.14 * j.squash * j.anticipation; f.sqv = 0; } else f.sqv += 4.5 * j.squash;
          if (DEV_BODY && j.anticipation > 0) f.dust = { t: ANTIC, x: e.x, y: e.y, z: e.z, vx: state.vx, vz: state.vz };
          else takeoff(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, state.vx, state.vz, j.takeoff);
          f.jumped = true; f.vy0 = Math.max(2, state.vy); f.fallT = 0; playSFX("jump"); break;
        }
        case "airjump":
          // Her double jump: the flip (EVENT_CLIP), a light puff under her feet, the camera dropping and easing back up.
          takeoff(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, state.vx, state.vz, 0.6 * j.takeoff, true);
          f.jumped = true; f.vy0 = Math.max(2, state.vy); f.fallT = 0; f.ajDip = AIR_JUMP_DIP_T; playSFX("jump", 1.15); break;
        case "glide": m.stop = true; f.leafV += 9; glideOpen(pool, e.x, e.y + GRIP_Y + 0.95, e.z, groundY, j.glide); playSFX("blip2"); break;
        case "furl": {
          // Let go in the air: a couple of leaf bits as it folds (a landing, a ledge or the water has its own).
          const next = events[i + 1]?.kind;
          if (next !== "land" && next !== "splash" && next !== "mantle") glideFurl(pool, e.x, e.y + GRIP_Y + 0.9, e.z, groundY, j.glide);
          break;
        }
        case "land": {
          f.jumped = false;
          // A landing that launches the next hop (same step) leaves its thump to the hop; any other ends a short hop's Jump clip (no sliding feet).
          if (events[i + 1] && TAKEOFF.has(events[i + 1].kind)) break;
          m.stop = true;
          const g = groundAt(groundSurface, world, e.x, e.z);
          if (events[i - 1]?.kind === "furl") { glideSetDown(pool, g, e.x, e.y, e.z, j.glide); playSFX("footstep", 1.05, 0.7); break; } // the leaf sets you down softly
          if (e.drop < 0.15) break; // a lip too small to feel: no landing at all
          const kind = landKind(e.drop);
          landing(pool, g, kind, e.x, e.y, e.z, state.vx, state.vz, j.landing);
          if (kind === "tap") { f.sqv -= 1.5 * j.squash; playSFX("footstep", 1.2, 0.5); break; }
          f.sqv -= Math.min(9, 2.5 + e.drop * 2.4) * j.squash;
          if (kind === "heavy") {
            // A big drop: the bigger burst, a little dip of the camera, and the long landing pose when not rolling on.
            f.dipV -= 1.7 * j.camDip;
            playSFX("footstep", 0.7); playSFX("exit", 1.5, DEV_BODY ? 0.8 : 0.45);
            if (e.speed < 3 && !m.play) m.play = "LandHeavy";
          } else {
            playSFX("footstep", 0.95);
            if (e.speed < 3 && e.drop > 0.6 && !m.play) m.play = "Land";
          }
          break;
        }
        case "roll":
          // The land before it threw the ring; the back meets the ground (and again halfway, below), trailing dust.
          rollTumble(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, state.vx, state.vz, j.roll); f.tumbled = false;
          if (DEV_BODY) shakeCamera(LAND_SHAKE * Math.min(1, e.drop / LAND.heavy), LAND_SHAKE_DECAY);
          playSFX("footstep", 0.8, 0.6); break;
        case "recover": if (DEV_BODY) shakeCamera(LAND_SHAKE * Math.min(1, e.drop / LAND.heavy), LAND_SHAKE_DECAY); break;
        case "dash": {
          f.sqv -= 2 * j.squash; f.punch = j.dashKick;
          const g = groundAt(groundSurface, world, e.x, e.z);
          dashBurst(pool, g, aloft, e.x, e.y, e.z, groundY, state.dashX, state.dashZ, j.dashBurst);
          // Faint afterimages: the pose you left, and one more a moment in.
          if (j.afterimage > 0) { m.ghost = true; f.ghostT = 0.07; }
          for (let k = 0; k < 2; k++) streak(pool, e.x, e.y, e.z, groundY, state.dashX, state.dashZ, state.dashSpeed, f.streakK++, j.streaks);
          f.streakT = STREAK_EVERY; f.cdT = 0;
          playSFX("blip4", aloft ? 1.2 : 1); break;
        }
        case "skid":
          // Digging in: a kick of dust on the way it was going, the ground's grains, the first scuff, a scrape.
          skidKick(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, state.vx, state.vz, j.skid);
          f.sqv -= 2 * j.squash; playSFX("footstep", 0.7); playSFX("footstep", 1.15, 0.45); break;
        case "mantle": {
          // Hands on the lip: a puff under each, grains knocked off its face, the slap of the hands.
          const [tx, ty, tz] = state.to;
          mantleGrab(pool, groundAt(groundSurface, world, tx, tz), (e.x + tx) / 2, ty, (e.z + tz) / 2, tx - e.x, tz - e.z, j.mantle);
          playSFX("blip1"); playSFX("footstep", 1.3, 0.45); break;
        }
        case "bonk":
          f.sqv -= 3 * j.squash; playSFX("footstep");
          // A slide into something: the stumble, a thud and a puff.
          if (f.sliding) { m.play = "SlideBonk"; f.dipV -= 1.2 * j.camDip; playSFX("exit", 1.4, 0.45); puffRing(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z, j.slideBurst); }
          break;
        case "splash": splash(pool, e.x, e.y + 0.02, e.z, j.splash, e.drop); playSFX("blip5", e.drop >= SPLASH.big ? 0.8 : e.drop < SPLASH.small ? 1.25 : 1); break;
        case "respawn": puffRing(pool, groundAt(groundSurface, world, e.x, e.z), e.x, e.y, e.z); playSFX("blip3"); f.pan.set(f.focus.x - x - f.lead.x, f.focus.z - z - f.lead.y); break;
      }
    }
    // Footsteps from the feet: each contact the Walk or Run clip passes (Character counts them) throws the ground's
    // flecks, grains or puff from that foot and plays its sound; boards and stone only sound. On rain days, ripples too.
    if (m.steps !== undefined && m.steps !== f.steps) {
      f.steps = m.steps;
      if (!sitting && state.mode === "ground" && speed > 0.6 && state.dashT <= 0) {
        const side = m.foot === 0 ? 0.1 : -0.1, a = state.facing, px = x + Math.cos(a) * side + Math.sin(a) * 0.05, pz = z - Math.sin(a) * side + Math.cos(a) * 0.05;
        // Crouch-walking tiptoes: half the dust and a softer step. Sand, wet sand and snow keep a print of the foot.
        const g = groundAt(groundSurface, world, px, pz), soft = state.crouch ? 0.5 : 1, sound = footstep(pool, g, px, groundY, pz, state.vx, state.vz, rain, j.footsteps * soft);
        footprint(particles.prints, g, px, groundY, pz, state.facing, j.prints);
        playSFX(sound.name, sound.rate, sound.gain * soft, sound.name === "footstep-grass" ? m.foot : undefined);
        if (inCombat && f.grow > 1.5) { shakeCamera(0.06 * f.grow); puffRing(pool, g, px, groundY, pz, 0.6 * f.grow); } // Titan: every step shakes the ground
      }
    }
    // Dust along the ground while skidding (and its scuff), rolling or dashing.
    const trailing = !sitting && grounded && (state.mode === "skid" || state.mode === "roll" || state.dashT > 0);
    f.trail -= dt;
    if (trailing && f.trail <= 0) {
      f.trail = 0.045;
      const g = groundAt(groundSurface, world, x, z);
      trail(pool, g, x - state.vx * 0.02, groundY, z - state.vz * 0.02, state.vx, state.vz, state.mode === "skid" ? j.skid : state.mode === "roll" ? j.roll : j.footsteps);
      if (state.mode === "skid") scuff(pool, g, x, groundY, z, state.vx, state.vz, j.skid);
    }
    // The ends of the moves: the skid's push-off, the mantle's step up onto the top, the roll's second tumble and its pop-up.
    if (!sitting && state.mode === "roll" && !f.tumbled && state.modeT >= t.rollTime * 0.55) {
      f.tumbled = true;
      rollTumble(pool, groundAt(groundSurface, world, x, z), x, groundY, z, state.vx, state.vz, j.roll * 0.8);
      playSFX("footstep", 0.9, 0.4);
    }
    if (!sitting && f.mode !== state.mode) {
      const g = groundAt(groundSurface, world, x, z);
      if (f.mode === "skid" && state.mode === "ground" && speed > 0.3) { skidPush(pool, g, x, groundY, z, state.vx, state.vz, j.skid); playSFX("footstep", 1.05, 0.5); }
      if (f.mode === "mantle" && state.mode === "ground") { mantleStep(pool, g, x, groundY, z, j.mantle); playSFX("footstep", 1, 0.6); }
      if (f.mode === "roll" && state.mode === "ground") settle(pool, g, x, groundY, z, j.roll);
      f.mode = state.mode;
    }
    // The slide's trail: a beat every 0.5u of travel, dust off the heels, the ground's spray from the lead heel (ahead of the seat), a scuff every third beat.
    if (!sitting && state.mode === "slide") {
      f.slideT -= speed * dt;
      if (f.slideT <= 0) {
        f.slideT = 0.5;
        const g = groundAt(groundSurface, world, x, z), fx0 = Math.sin(state.facing), fz0 = Math.cos(state.facing);
        slideTrail(pool, g, x - state.vx * 0.015, groundY, z - state.vz * 0.015, x + fx0 * 0.36, z + fz0 * 0.36, state.vx, state.vz, f.slideBeat++ % 3 === 0, j.slideTrail, !!DEV_BODY);
      }
    }
    // Streaks through a dash, and faintly at top speed; the second afterimage; the settle as a ground dash ends.
    const gliding = !sitting && state.mode === "glide", sprinting = speed > t.walkSpeed * 1.35;
    f.streakT -= dt;
    if (!sitting && f.streakT <= 0 && speed > 0.5) {
      const dashing = state.dashT > 0, faint = sprinting && !gliding ? 0.3 : 0;
      if (dashing || faint > 0) {
        f.streakT = dashing ? STREAK_EVERY : FAST_STREAK_EVERY;
        streak(pool, x, y, z, groundY, state.vx / speed, state.vz / speed, speed, f.streakK++, (dashing ? 0.85 : faint) * j.streaks);
      }
    }
    // Gliding fast: thin wind ribbons off the leaf's two tips, stronger with speed.
    f.ribbonT -= dt;
    if (gliding && speed > 5 && f.ribbonT <= 0) { f.ribbonT = 0.07; glideRibbon(pool, x, y + GRIP_Y + 0.9, z, groundY, state.vx, state.vz, speed, f.ribbonK++, Math.min(1, (speed - 5) / 4) * j.glide); }
    if (f.ghostT > 0 && (f.ghostT -= dt) <= 0 && state.dashT > 0) m.ghost = true;
    if (f.dashT > 0 && state.dashT <= 0 && grounded && !sitting && state.mode !== "slide") settle(pool, groundAt(groundSurface, world, x, z), x, groundY, z, j.dashBurst); // into a slide: its own spray
    f.dashT = state.dashT;
    // The dash cooldown as wind at the heels: a wisp circling the feet that gathers as it fills, lifting away with a glint when it's back.
    const spent = !sitting && aloft && state.airDashes >= t.airDashes, dashReady = !!sitting || (state.dashCd <= 0 && !spent && state.mode !== "recover");
    // Not through a slide (round 5, David: "remove the circle effect thing in the very beginning"): no wisp, and the dash comes back quietly.
    const sliding = !!DEV_BODY && state.mode === "slide";
    if (!dashReady && !spent && state.dashT <= 0) {
      f.cdT += dt; f.wispT -= dt;
      if (f.wispT <= 0 && !sliding) { f.wispT = 0.06; cooldownWisp(pool, x, y, z, 1 - state.dashCd / Math.max(0.01, t.dashCooldown), f.cdT, j.cooldown); }
    }
    if (dashReady && !f.ready && !sitting && !sliding) dashBack(pool, x, y, z, j.cooldown);
    f.ready = dashReady;
    // Pushing into the sea (world audit item 21): water stays a wall, so a little splash at the toes as you meet it,
    // a ripple there every so often while you keep pushing, and the body leans back (below).
    const bracing = !sitting && state.shore > 0, met = bracing && !f.shoreOn;
    f.shoreOn = bracing;
    if (met || (bracing && (f.shoreT -= dt) <= 0)) {
      const tx = x + Math.sin(state.facing) * 0.35, tz = z + Math.cos(state.facing) * 0.35;
      if (world.wet(tx, tz)) splash(pool, tx, world.top(tx, tz) + 0.02, tz, j.splash * (met ? 0.8 : 0.45), 0);
      if (met) { f.sqv -= 1.2 * j.squash; playSFX("blip5", 1.35, 0.35); }
      f.shoreT = 0.75;
    }
    particles.tick(_state.clock.elapsedTime, dt, camera, liveWind());

    // Squash and stretch: a spring, stretched by vertical speed in the air, held in the anticipation crouch, which then
    // springs into the stretch. The drawn body trails the sim's rise through the crouch and catches up. Getting up eases over from the seat.
    const antic = f.antic;
    f.antic = Math.max(0, f.antic - dt);
    if (antic > 0 && f.antic === 0) f.sqv += 5 * j.squash;
    const hold = f.antic / ANTIC, drawnY = y - Math.max(0, y - f.anticY) * hold * hold;
    const want = f.antic > 0 ? -0.14 * j.squash * j.anticipation : !sitting && state.mode === "air" ? THREE.MathUtils.clamp(state.vy * 0.012, -0.07, 0.12) * j.squash : 0;
    const sq = springStep(f.sq, f.sqv, want, 260, 16, dt);
    f.sqv = sq.v; f.sq = THREE.MathUtils.clamp(sq.x, -0.3, 0.3);
    f.rise.multiplyScalar(Math.exp(-18 * dt));
    const sy = 1 + f.sq, sxz = 1 / Math.sqrt(sy), rx = x + f.rise.x, rz = z + f.rise.y;
    g.position.set(rx, groundY, rz);
    // Classes v2 size (Titan): the body grows to it over a moment and shrinks back the same way.
    f.grow = THREE.MathUtils.damp(f.grow, inCombat ? 1 + combat.rt.buffs.reduce((n, b) => n + (b.stat === "size" && b.t > 0 ? b.value : 0), 0) : 1, 6, rawDelta);
    const gs = f.grow * DEV_BODY_SCALE; // DEV_BODY_SCALE: 1 in production (dev ?world=)
    bd.scale.set(sxz * gs, sy * gs, sxz * gs);
    hd.position.set(rx, sitting ? groundY : y + Math.min(1, f.leaf) * 0.45, rz); // the nameplate clears an open leaf
    hudLive.at.x = rx; hudLive.at.y = sitting ? groundY : y; hudLive.at.z = rz; // the HUD's stamina arc stands beside it

    // Character: yaw, lift above the ground under it, the movement state clip; a seat holds its clip.
    if (sitting) { strafeLock.active = false; Object.assign(m, { speed: 0, yaw: sitting.yaw, lift: sitting.lift, pose: sitting.clip, move: null, sprint: false, strafe: false }); }
    else {
      m.yaw = state.facing;
      m.strafe = strafeLock.active; m.heading = speed > 0.3 ? Math.atan2(state.vx, state.vz) : state.facing;
      m.lift = (drawnY - groundY) / sy;
      m.speed = state.mode === "ground" ? Math.hypot(state.vx + (push?.x ?? 0), state.vz + (push?.z ?? 0)) : 0;
      m.sprint = f.sprint && state.mode === "ground";
      // In the air the Air pose follows vertical speed (rise, apex tuck, fall, reaching for the ground); a long fall bicycles.
      f.fallT = state.mode === "air" && state.vy < 0 ? f.fallT + dt : 0;
      m.air = airPhase(state.vy, f.vy0, f.jumped);
      m.move = gliding ? "Glide" : state.mode === "splash" || (state.mode === "air" && f.fallT > 0.6) ? "Fall" : state.mode === "air" ? (DEV_BODY && state.long ? "AirFast" : "Air") : state.mode === "skid" ? "Skid"
        : state.mode === "slide" ? "Slide" : state.crouch ? (speed > 0.3 ? "CrouchWalk" : "CrouchIdle") : null;
    }
    f.sliding = !sitting && state.mode === "slide";
    // The leaf springs open past full size (the pop) and folds away; gliding banks into turns and sways about the grip.
    const leaf = springStep(f.leaf, f.leafV, gliding ? 1 : 0, 220, 15, dt);
    f.leafV = leaf.v; f.leaf = THREE.MathUtils.clamp(leaf.x, 0, 1.3);
    m.leaf = f.leaf;
    const heading = Math.atan2(state.vx, state.vz), turn = speed > 1 && dt > 0 ? Math.atan2(Math.sin(heading - f.heading), Math.cos(heading - f.heading)) / dt : 0;
    f.heading = heading;
    // Gliding banks into turns and sways about the grip; sliding leans into the steer and lies back deeper the faster it goes (about the seat on the ground).
    const deep = f.sliding ? THREE.MathUtils.clamp((speed - t.walkSpeed * t.slideEnterAt) / Math.max(1, t.momentumCeiling - t.walkSpeed * t.slideEnterAt), 0, 1) : 0;
    f.bank = THREE.MathUtils.damp(f.bank, gliding ? THREE.MathUtils.clamp(-turn * 0.12, -0.3, 0.3) + 0.035 * Math.sin(state.modeT * Math.PI) : f.sliding ? THREE.MathUtils.clamp(-turn * 0.09, -0.24, 0.24) : 0, 6, dt);
    f.pitch = THREE.MathUtils.damp(f.pitch, -0.12 * deep - (bracing ? 0.09 : 0), bracing ? 9 : 5, dt);
    // Starts and stops have weight (juice leanStep): on the ground the body tips into a start, and on a stop runs on over the feet and rocks back.
    const accel = !sitting && state.mode === "ground" && dt > 0 ? (speed - f.lastSpeed) / dt : 0;
    f.lastSpeed = speed;
    const lean = leanStep(f.lean, f.leanV, m.authored ? 0 : accel, dt, j.lean); // her sprint start and stop carry their own (ModelBody)
    f.lean = lean.x; f.leanV = lean.v;
    bankAbout(bd, state.facing, f.bank, gliding ? y - groundY + GRIP_Y : 0.05, f.pitch + f.lean);
    m.rate = rawDelta > 0 ? dt / Math.min(rawDelta, 0.1) : 1;
    if (inCombat) {
      // Classes v2: in a form your body is the form's (ClassRender), and unseen you're only a shimmer.
      bd.visible = !(combat.rt.field.stealth > 0 || combat.rt.v2?.form);
      weaponTrail.model = m.weaponModel ?? null; // the ribbon trail samples the weapon in hand (CombatFx)
      // Escape Rabbits (classes v2): translucent, trailing afterimages while it lasts.
      m.fade = fadeOf(combat.rt);
      if (m.fade < 1 && (f.fadeGhost -= dt) <= 0) { m.ghost = true; f.fadeGhost = 0.09; }
      // Movement hooks: what the sim is doing, for riders and the movement passive (moveHooks.ts).
      f.sinceDash = state.dashT > 0 ? 0 : f.sinceDash + dt;
      p.move.mode = sitting ? "ground" : state.mode; p.move.speed = speed; p.move.sinceDash = f.sinceDash; p.move.vx = state.vx; p.move.vz = state.vz; p.move.height = Math.max(0, y - floor);
      // Classes v2: an ability's verb on the held weapon's grip (over locomotion when the verb allows), at its timing scale.
      let verbAsked = false;
      if (p.clip) {
        const grip = gripFor(SYSTEM_WEAPONS.find(w => w.key === p.weapon)?.type ?? "sword");
        // A verb on the held weapon's grip, or a subclass's own clip by name (build_clips.py @unique: Ult_*, Unique_*).
        const clip = (VERBS as readonly string[]).includes(p.clip.verb) ? verbClip(p.clip.verb as Verb, grip) : verbInfo(p.clip.verb) ? p.clip.verb as ClipName : null;
        if (clip) {
          if (p.clip.upper && verbInfo(clip)?.upper) m.upper = clip; else m.play = clip;
          m.playRate = p.clip.scale; verbAsked = true;
        } else if (verbInfo(p.clip.verb)) { // a subclass's own clip (Ult_*, Unique_*: build_clips.py @unique), on its own grip
          const clip = p.clip.verb as ClipName;
          if (p.clip.upper && verbInfo(clip)?.upper) m.upper = clip; else m.play = clip;
          m.playRate = p.clip.scale; verbAsked = true;
        }
        p.clip = null;
      }
      // Encounter: face the way you move, the aim when standing or attacking (combatFacing); attacks, dodges, hits, casting and defeat drive the clips.
      const view: CombatView = { alive: p.alive, dodgeAge: p.dodgeAge, hurt: p.hurt, attackCd: p.attackCd };
      const next = combatClip(view, combatPrev.current ?? view, !!combat.rt.casting, WEAPONS[p.weapon].kind);
      combatPrev.current = view;
      // A slide faces the way it goes like a run (its legs lead), not the aim.
      if (p.alive && dt > 0) p.facing = combatFacing(p, { x, z }, state.facing, state.mode === "ground" || state.mode === "slide" ? (strafeLock.active ? Math.max(speed, 1) : speed) : 0, dt);
      m.yaw = p.facing;
      m.pose = combat.rt.casting?.free ? null : next.pose; // a v2 shape is traced on the move (no Trace pose)
      if (next.play && !(verbAsked && next.play.startsWith("Attack"))) m.play = next.play; // the verb is the cast's clip, not the weapon's attack
    }

    // Camera focus: the avatar, a lead along its velocity, and the level it stands on. A hop never lifts the level;
    // landing on a new one, a mantle (to its top) or falling below it reframes. A respawn pans rather than cuts.
    // Gliding, it eases down with you (no further than 1.5u below, so you stay in frame) toward the ground under you.
    f.level = gliding ? THREE.MathUtils.damp(f.level, Math.min(f.level, Math.max(groundY, y - 1.5)), 3, dt)
      : THREE.MathUtils.damp(f.level, !sitting && state.mode === "mantle" ? state.to[1] : grounded ? y : Math.min(f.level, y), 8, dt);
    const lead = Math.min(1.5, speed * j.camLead), dir = speed > 0.1 ? lead / speed : 0;
    // The strafe lock: her sideways move lags in the frame (she slides across it and re-centres), her forward move leads as usual.
    const [lx, lz] = strafeLock.active ? strafeFocus(state.vx, state.vz, state.facing, lead) : [state.vx * dir, state.vz * dir];
    const leadRate = strafeLock.active ? LAG_RATE : 3;
    f.lead.x = THREE.MathUtils.damp(f.lead.x, lx, leadRate, dt);
    f.lead.y = THREE.MathUtils.damp(f.lead.y, lz, leadRate, dt);
    f.pan.multiplyScalar(Math.exp(-5 * dt));
    // A heavy landing dips the camera a touch and springs it back.
    const dip = springStep(f.dip, f.dipV, 0, 180, 18, dt);
    f.dip = dip.x; f.dipV = dip.v;
    // Sliding, the camera's focus drops a little with you.
    f.drop = THREE.MathUtils.damp(f.drop, f.sliding ? j.slideDrop : 0, 8, dt);
    f.ajDip = Math.max(0, f.ajDip - dt);
    const ajDip = f.ajDip > 0 ? -AIR_JUMP_DIP * j.camDip * (1 - Math.sin((Math.PI / 2) * (1 - f.ajDip / AIR_JUMP_DIP_T))) : 0;
    f.focus.set(x + f.lead.x + f.pan.x, f.level + f.dip - f.drop + ajDip, z + f.lead.y + f.pan.y);
    camTarget?.current.copy(f.focus);
    f.punch *= Math.exp(-6 * dt);
    const fast = THREE.MathUtils.clamp((speed - t.walkSpeed) / Math.max(0.1, topSpeed(t) - t.walkSpeed), 0, 1);
    // First person on a seat (the sushi bar's stools) sees wider; the camera eases to it with the glide in.
    applyFov(camera, sitting?.hide ? SEAT_FOV : BASE_FOV + j.fovKick * fast + f.punch, Math.min(rawDelta, 0.1));

    if (telemetry) Object.assign(telemetry.current, { x, y, z, speed, mode: state.mode, hops: state.hops, dashReady, long: state.long, momentum: momentumOf(state, speed, t.walkSpeed, t.sprintSpeed), slideJump: state.slideJump });
    // Every frame, standing still too: a spawn writes the ref at height 0 (villageSpawn), and the occluder cut, the water
    // and the critters read your feet from it.
    (reported.current ??= new THREE.Vector3()).set(x, y, z);
    player?.current.set(x, y, z);
    // Where you are and which way you face, for a ride that starts from here (the boat trip's walk to the boat).
    if (ride) { ride.x = x; ride.y = y; ride.z = z; ride.yaw = sitting ? sitting.yaw : state.facing; }
  }, -4);

  return (
    <>
      {/* Tap-to-walk's target: one painted marker on the ground (arrival-wharf.md §4). */}
      <MoveTargetIndicator mark={moveMark} />
      <group ref={anchor} position={spawnPosition}>
        {/* Named: a volleyball dig's blink finds your body by it (VolleyMatch, fxBus.body). */}
        <group ref={body} name="player-body"><PlayerCharacter look={look} motion={motion} inCombat={inCombat} walkSpeed={walkSpeed} leaf={leafOwned} held={held} clips={clips} /></group>
      </group>
      <group ref={head} position={spawnPosition}>
        {showNameplate && <Html calculatePosition={calculateCurvedHtmlPosition} zIndexRange={[40, 0]}
          position={[0, (DEV_BODY ? MODEL_BODY_HEIGHT : CHARACTER_HEIGHT) + 0.28, 0]}
          center
          style={{ pointerEvents: "none" }}
        >
          {/* The nameplate in the GUI sheet (row 285): a paper tag (it was a dark chip with a blue glow), a Tethos-blue dot
              for a TSI member, the mastery frame as a ring, the level as a small sage tab. */}
          <div
            ref={plate}
            className="whitespace-nowrap text-center"
            style={{
              width: "max-content", // the Html anchor is 0 px wide, so the plate shrank to min-content and a long class title spilled out
              background: "rgb(255 251 231 / 0.95)",
              padding: "3px 11px 4px",
              borderRadius: "999px",
              color: "var(--gui-ink-strong)",
              fontFamily: "var(--gui-font)",
              zoom: "var(--tsi-text-scale, 1)",
              boxShadow: [tag?.frame ? `0 0 0 2.5px ${FRAME_COLOR[tag.frame]}` : "", "0 2px 0 rgb(114 92 78 / 0.18)"].filter(Boolean).join(", "),
            }}
            data-frame={tag?.frame ?? undefined}
            data-member={member || undefined}
          >
            <div style={{ fontSize: "13px", fontWeight: 800, lineHeight: 1.2, display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
              {member && <span aria-label="TSI member" title="TSI member" style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--gui-tethos-blue)", boxShadow: "0 0 0 2px var(--ui-card)", flex: "none" }} />}
              {playerName}
              {playerLevel !== undefined && <span style={{ marginLeft: 2, padding: "0 6px", borderRadius: 999, background: "var(--gui-sage)", color: "var(--gui-paper)", fontSize: "12px", fontWeight: 800 }}>Lv {playerLevel}</span>}
            </div>
            {tag && <div data-testid="nameplate-class" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 2, fontSize: "12px", fontWeight: 700, color: "var(--gui-ink-2)", lineHeight: 1.2 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a 24 px class emblem */}
              <img src={tag.icon} alt="" width={22} height={22} style={{ width: 22, height: 22, borderRadius: "50%", background: "var(--gui-paper-hi)", boxShadow: `0 0 0 1.5px ${tag.color}` }} />
              {tag.title}
            </div>}
          </div>
        </Html>}

        {/* Cozy sit beat: a brief contented note over the head. */}
        {sitNote && (
          <Html calculatePosition={calculateCurvedHtmlPosition} position={[0, 2.1, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
            <div style={{ fontSize: 20, animation: "tsi-sit-note 1.7s ease-out forwards" }}>♪</div>
            <style>{`
              @keyframes tsi-sit-note {
                0% { opacity: 0; transform: translateY(6px) rotate(-8deg); }
                20% { opacity: 0.9; transform: translateY(0) rotate(4deg); }
                100% { opacity: 0; transform: translateY(-14px) rotate(-4deg); }
              }
            `}</style>
          </Html>
        )}
      </group>
    </>
  );
}

/** Mastery frames round the nameplate (§1.4: bronze at 5, silver at 15, gold at 20). */
const FRAME_COLOR = { bronze: "#c08a4a", silver: "#c9d3da", gold: "#f0c24a" } as const;

/** What a wheel item looks like in the hand (weapons aside: they are the character's `weapon`). */
export function heldView(item: WheelItem | null): HeldView | null {
  if (!item) return null;
  if (item.kind === "glider") return { url: LEAF_URL, hold: "glider" };
  if (item.kind === "pin") { const m = itemModel(item.key); return m && { url: m.url, hold: "front", fit: m.fit }; }
  const tool = item.kind === "rod" || item.kind === "net" || item.kind === "shovel" || item.kind === "pickaxe" ? toolByKey(item.key) : null;
  return tool && { url: item.model ?? tool.model, hold: tool.kind };
}

/**
 * The player's character with what they hold (specs/game-ui.md §2): the wheel's tool, leaf or snack in the hand, or
 * a weapon in hand (an encounter's is the runtime's); otherwise the default weapon across the back once the ruins
 * gate is open (row 140).
 */
function PlayerCharacter({ look, motion, inCombat, walkSpeed, leaf, held, clips }: { look: CharacterLook; motion: React.RefObject<CharacterMotion>; inCombat: boolean; walkSpeed: number; leaf: boolean; held: WheelItem | null; clips?: string }) {
  // Only the weapon, and whether it shows, re-render the character (the runtime publishes ~10×/s).
  const key = useCombatValue(() => combat.rt.player.weapon), shown = useCombatValue(() => (inCombat ? combat.rt.player.alive : combat.rt.player.armed));
  const heldWeapon = !inCombat && held?.kind === "weapon" ? held.key : null;
  const v2 = useCombatValue(() => !!combat.rt.v2);
  const weapon = useMemo(() => {
    const w = WEAPONS[heldWeapon ?? key];
    // Classes v2: the verb library's grip decides the hand (the Book grip holds the tome in the left).
    const hand = v2 && inCombat ? GRIP_HAND[gripFor(SYSTEM_WEAPONS.find(x => x.key === (heldWeapon ?? key))?.type ?? "sword")] : undefined;
    return w?.model && (shown || heldWeapon) ? { kind: w.kind, model: w.model, modelScale: w.modelScale, inHand: inCombat || !!heldWeapon, grip: w.grip, hand, pulse: w.pulse, paint: v2 && inCombat ? signaturePaint : undefined } : null;
  }, [key, heldWeapon, shown, inCombat, v2]);
  const item = useMemo(() => (inCombat ? null : heldView(held)), [inCombat, held]);
  // Dev ?body=: her model body (ModelBody.tsx), holding the same things; the verb library and scene clip files are today's body's.
  if (DEV_BODY) return <Suspense fallback={null}><ModelBody build={DEV_BODY} look={look} motion={motion} weapon={weapon} held={item} leaf={leaf} /></Suspense>;
  return <Character look={look} motion={motion} walkSpeed={walkSpeed} weapon={weapon} held={item} leaf={leaf} verbs={inCombat && v2} keepFace clips={clips} />;
}
