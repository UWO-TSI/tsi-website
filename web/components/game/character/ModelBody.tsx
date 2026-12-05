"use client";
/**
 * David's own body model (2026-11-15, art/characters/r15/build_models.py) drawn as the player in place of today's
 * character, behind the switch in lib/game/character/herBody.ts (HER_BODY_DEFAULT, off; dev ?body=): girth 15 with the 1.15 head (ledger row 346), 2.07 m on the R15 rig. It plays
 * today's whole clip set through the same state machine (ClipRig: poses, one-shots, holds, the upper body) and holds
 * what today's body holds in its sockets (retarget-r15.mjs carries them over). Its clips are today's retargeted
 * (stand-ins) with the Studio-authored ones laid over them by name (roblox-anim.mjs). Its GLB comes through the dev-only
 * /api/lab/r15 route in dev and from web/public in production (herBody.ts bodyUrl). Dressed from the look by HerDress (lib/game/character/herDress.ts: skin, the painted
 * face and the hair so far; outfits to come, lane face-hair).
 */
import { useGLTF } from "@react-three/drei";
import { useFrame, useLoader } from "@react-three/fiber";
import { useDeferredValue, useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { SEAT_CLIPS, type CharacterMotion, type ClipName } from "@/lib/game/character/clips";
import { bodyBag, bodyLengths } from "@/lib/game/actTiming";
import { palm } from "@/lib/game/forageLift";
import { toolByKey } from "@/lib/game/tools";
import { bodyUrl, playerBody, remoteBody } from "@/lib/game/character/herBody";
import { BASE_URL, FACE_ATLAS_URLS, FACE_ATLAS2_URLS, usesFacePage2, type CharacterLook } from "@/lib/game/character/look";
import { gltfsOf } from "@/lib/game/gltfsOf";
import { loadFacePage, prepareFaceAtlas } from "@/lib/game/character/faceMaterial";
import { HerDress, herHeadParts, todaysHead } from "@/lib/game/character/herDress";
import { BODY_MATERIAL, CHARACTER_HEIGHT, CHARACTER_SCALE, ClipRig, COLOUR, HAIR, HeldGear, type HeldView, type WeaponView } from "./Character";
import { LimbSmear } from "./limbSmear";
import { leanEase, moveLean, strafeSector } from "@/lib/game/movement/strafe";

export const MODEL_BODY_HEIGHT = 2.07;
/** Her collision column (audit a10: hips about 0.48 m wide, shoulders and arms 0.64), for the movement sim's `radius`. */
export const MODEL_BODY_RADIUS = 0.26;
/**
 * Her gait speeds (lane movement page 3; David: "walk slowed and normal strides", "raiden run slowed down should be
 * jog"): Raiden's walk at an ordinary walk (1.8 m/s, rate 1.23 of its own 1.46) and his run as the Shift jog. Page 3
 * mark (2026-12-04, jog-3: "should still slow down a bit more"): the jog 6.5 to 5.3 m/s, rate 0.71 of its own 7.5 (3 steps
 * a second, the feet planted). Today's walk is 7.4 and Shift 12. The sneak keeps today's 0.3 of a walk. Her body only.
 * Page 4 mark (game-3: "make the actual speed of walking a bit faster and same with jog slightly faster"): the walk 1.8
 * to 1.92 m/s (rate 1.23 to 1.32), the jog 5.3 to 5.65 (rate 0.71 to 0.75); the clips' rates follow the speed (STRIDES).
 */
export const MODEL_BODY_GAIT = { walkSpeed: 1.92, sneakSpeed: 0.58, sprintSpeed: 5.65 } as const;
/**
 * Her jump (lane movement page 2; David's page 3 mark: "longer airtime and hover in air longer before landing"): higher,
 * slower to the top, a longer float at the apex while the button is held, a gentler fall. Page 2 marks (2026-11-29):
 * "no double jump yet" (airJumps 0; the double jump stays in the sim behind the flag), "roll only if falling from higher
 * level" (rollBelow: 1 m under where she left the ground, half the smallest step between the world's levels, the deck
 * at 1 and the village at 3; a running jump on level ground lands on her feet). Laid over the movement tuning for her
 * body only (PlayerAvatar), as her collision column is.
 *
 * Page 3 marks (2026-12-04, jump-3: "allow jump to jump higher and float in the air air time more ... jump while running is
 * buggy"): with Space held the apex 1.78 to 2.55 m, the airtime 1.2 to 2.0 s and the float (rising or falling under
 * apexHangSpeed, gravity at apexHangGravity) 0.72 to 1.42 s; a tap still cuts it short. Her Shift jog is the sim's sprint,
 * so every jog jump was a long jump (0.5 m, 0.37 s in the air, the arms-up AirFast): her long jump now starts at 0.92 of
 * the round 2 sprint (16 m/s, longJumpAt 0.92 * 16 over her jog) and goes as high as her jump. roll-3 ("needs to be completely
 * remade"): her roll 0.85 s (HerLoco Roll 0.9 s, the time her body takes to roll the distance her landing speed
 * carries her; the last of it is the rise into the run).
 *
 * Page 4 mark (2026-12-04, jump-4: "ok air time too long now, also height also too tall, shorter jump and shorter float.
 * have it short and quick for beginning we will do character trait upgrades that change that later"): Space held, the
 * apex 2.53 to 1.34 m, the airtime 1.97 to 0.79 s, the float 1.41 to 0.33 s. Her base jump: a trait upgrade raises
 * these two (the jump's height and its rise time; the float at the top while Space is held).
 */
export const BASE_JUMP_HEIGHT = { jumpHeight: 1.25, jumpApexTime: 0.32 } as const;
export const BASE_JUMP_HANG = { apexHangSpeed: 2, apexHangGravity: 0.45 } as const;
export const MODEL_BODY_JUMP = {
  ...BASE_JUMP_HEIGHT, ...BASE_JUMP_HANG, fallGravity: 1.2,
  longJumpAt: 0.92 * 16 / MODEL_BODY_GAIT.sprintSpeed, longJumpHeight: BASE_JUMP_HEIGHT.jumpHeight, longJumpApexTime: BASE_JUMP_HEIGHT.jumpApexTime,
  airJumps: 0, rollBelow: 1, rollTime: 0.85,
} as const;
/**
 * What she holds against today's size in the world (lane body-2m phase 3, audit item 4: 1.3 to 1.5x; David 2026-11-28:
 * "the fishing rod and tools need to be bigger in the avatars hand"; pages 2 and 3: "even bigger by 10%" twice, so 1.7): the rod (with its own ROD_SCALE), net, shovel,
 * pickaxe, weapon and leaf through her sockets, and the bobber with them. Dev ?bodygrow=<k> tries another size.
 */
const HELD_GROW = (process.env.NODE_ENV === "development" && typeof location !== "undefined" && Number(new URLSearchParams(location.search).get("bodygrow"))) || 1.7;
const SOCKET_SCALE = CHARACTER_SCALE * HELD_GROW;
/** The leaf stays at the size page 2 approved (1.4x); only the tools grew. */
const LEAF_SCALE = CHARACTER_SCALE * 1.4;
/** Her glider leaf (David 2026-11-28: "the leaf needs to be bigger and remodeled"; reference sheet B,
 * art/props-enemies/build_leaf_glider_b.py), held overhead in the Glide clip. */
const LEAF_B_URL = "/assets/game/props/leaf-glider-b.glb";

/** The player's body (lib/game/character/herBody.ts: the switch, and the dev ?body= override); null for today's Puppet. */
export const DEV_BODY = playerBody();
/** The body other players are drawn on (herBody.ts remoteBody; RemoteAvatar), and their height for the plates over them. */
export const REMOTE_BODY = remoteBody();
export const REMOTE_HEIGHT = REMOTE_BODY ? MODEL_BODY_HEIGHT : CHARACTER_HEIGHT;
// Her kneeling pickups run longer than today's (page 5: "go on your knees ... give it a little pause"): their contacts follow.
if (DEV_BODY) Object.assign(bodyLengths, { Pickup: 2.8, Forage: 2.8, Dig: 2.6, Strike: 1.9, Net: 1.8, NetDown: 1.8 });
// She holds what she picked up palm up and looks at it (page 6 round 2: "look at it palm up"); it goes into her bag at 2.25 s.
if (DEV_BODY) Object.assign(bodyBag, { Pickup: 2.25, Forage: 2.25 });
/**
 * Dev evidence hooks (lane body-2m): ?bodyheld=<tool key> puts that tool in her hand and ?bodyleaf=1 gives her the leaf
 * (?bodyleafold=1: today's leaf, scaled up, to compare);
 * window.__body is her motion (set `play` for a one-shot), window.__bodyClip the clip she shows, and window.__bodyForce
 * is laid over it every frame (a pose, a move, the leaf's size); window.__bodyRoot is her rig (to recolour her for shots).
 */
const DEV_HELD = (() => {
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search) : null, t = toolByKey(q?.get("bodyheld"));
  return { held: t ? { url: t.model, hold: t.kind } as HeldView : null, leaf: q?.get("bodyleaf") === "1", oldLeaf: q?.get("bodyleafold") === "1" };
})();
type DevWindow = { __body?: CharacterMotion; __bodyForce?: Partial<CharacterMotion>; __bodyClip?: string | null; __bodyRoot?: THREE.Object3D; __smearLog?: { stage: string; f30: number; t: number }[] };

/**
 * Where each seat clip puts her seat above her feet (m): the lowest point of her hips and thighs (her back, lying) in
 * the clip's first frame, measured on her own body once it loads. seatY - floor - this lifts her onto the furniture.
 */
const SEAT = new Map<string, number>();
export const modelSeatHeight = (clip: ClipName) => SEAT.get(clip) ?? 0;
const SEAT_PARTS = /^(LowerTorso|UpperTorso|LeftUpperLeg|RightUpperLeg)_Geo$/;
function measureSeats(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const s = clone(scene), m = new THREE.AnimationMixer(s), box = new THREE.Box3(), part = new THREE.Box3();
  const parts: THREE.Object3D[] = [];
  s.traverse(o => { if (SEAT_PARTS.test(o.name)) parts.push(o); });
  for (const c of clips) {
    if (!SEAT_CLIPS.has(c.name)) continue;
    m.stopAllAction();
    m.clipAction(c).reset().play();
    m.update(0);
    s.updateMatrixWorld(true);
    box.makeEmpty();
    for (const o of parts) box.union(part.setFromObject(o, true));
    SEAT.set(c.name, box.min.y);
  }
  m.stopAllAction();
}

/**
 * Her gaits' ground speed at rate 1 (m/s, art/roblox/kit/HerLoco.luau `L.stride`; feet planted): Walk and Jog are
 * Raiden's walk and run (HerRaiden), Run the round 2 sprint (specs/movement/raiden-and-jump.md, page 3).
 * The strafe gaits are their gait turned or reversed (art/roblox/kit/HerTech.luau): the same stride (the jog
 * strafes a side-shuffle at 0.58 of it: HerTech `HANG.jog.reach`). CrouchWalk is
 * still the round 2 clip (the round 2 walk's steps, 4.9416, at 0.6; approved on page 2).
 */
const STRIDES = { Walk: 1.46, Jog: 7.5, Run: 16, StrafeL: 1.46, StrafeR: 1.46, WalkBack: 1.46,
  StrafeJogL: 7.5 * 0.58, StrafeJogR: 7.5 * 0.58, JogBack: 7.5, CrouchWalk: 4.9416 * 0.6 } as const;
/** Her crossfades: each clips.ts crossfade this many times as long, eased (ClipRig.fadeK): a 2 m body moves with weight. */
const FADE_K = 1.6;
/** After she sits or stands, her root eases onto the seat or off it (s, and its rate a second) instead of snapping there. */
const SETTLE = 0.6, SETTLE_RATE = 8;
/** Follow-through springs (stiffness, damping: a little under critical, so they overshoot once and settle). */
const SPRING_K = 90, SPRING_C = 11;
/** Her root as drawn, eased, and the follow-through springs: the chest's lean and bank, the head's look into a turn. */
type Spring = { x: number; v: number };
interface Ease {
  ready: boolean; seated: boolean; settle: number; lift: number; yaw: number; ox: number; oz: number; px: number; pz: number;
  yawPrev: number; speedPrev: number; lean: Spring; bank: Spring; tilt: Spring; look: Spring; chest: THREE.Quaternion; head: THREE.Quaternion; bones: THREE.Object3D[] | null;
  /** The move lean (degrees, eased) and the hips and thighs as the clip left them, put back before the next frame. */
  tipP: number; tipR: number; hips: THREE.Object3D[] | null; hipsQ: THREE.Quaternion[] | null;
}
const newEase = (): Ease => ({ ready: false, seated: false, settle: 0, lift: 0, yaw: 0, ox: 0, oz: 0, px: 0, pz: 0, yawPrev: 0, speedPrev: 0,
  lean: { x: 0, v: 0 }, bank: { x: 0, v: 0 }, tilt: { x: 0, v: 0 }, look: { x: 0, v: 0 }, chest: new THREE.Quaternion(), head: new THREE.Quaternion(), bones: null, tipP: 0, tipR: 0, hips: null, hipsQ: null });
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const at = new THREE.Vector3();
const dashDir = new THREE.Vector3();
/**
 * Module scope (the react compiler forbids writing through hook values). The game puts her on a seat (and off it) in
 * one frame, its lift and facing with her; she is drawn from where she was, easing there over SETTLE.
 */
function placeBody(e: Ease, g: THREE.Group, m: CharacterMotion, dt: number) {
  const seated = !!m.pose && SEAT_CLIPS.has(m.pose);
  g.parent!.getWorldPosition(at);
  if (!e.ready) Object.assign(e, { ready: true, lift: m.lift, yaw: m.yaw });
  else if (seated !== e.seated && Math.hypot(e.px - at.x, e.pz - at.z) < 3) {
    e.ox += e.px - at.x; e.oz += e.pz - at.z; e.settle = SETTLE;
  }
  e.seated = seated; e.px = at.x; e.pz = at.z;
  const k = 1 - Math.exp(-SETTLE_RATE * dt);
  e.settle = Math.max(0, e.settle - dt);
  e.ox -= e.ox * k; e.oz -= e.oz * k;
  if (e.settle > 0) { e.lift += (m.lift - e.lift) * k; e.yaw += wrap(m.yaw - e.yaw) * k; }
  else { e.lift = m.lift; e.yaw = m.yaw; }
  g.position.set(e.ox, e.lift, e.oz);
  g.rotation.y = e.yaw;
}
/**
 * A forward dash on the ground plays her sprint through it (David's page 1 mark: dashing into the long strides); a back
 * or side dash under the strafe lock plays her dash set (lane movement-tech), and so does an air dash.
 */
function groundDash(m: CharacterMotion) {
  if (m.play === "Dash" && !m.move && (!m.strafe || strafeSector(m.heading ?? m.yaw, m.yaw) === "F")) m.play = null;
}
/**
 * FlameMagicMoveset's lean (by RolfSpeaker), reused with credit (lib/game/movement/strafe.ts moveLean): her hips tip into the move, the
 * thighs counter its roll so the legs stay under her. Laid over the clip after the mixer and taken off before the next
 * frame (a clip that keys no hips, a wave, never drifts).
 */
function unLean(e: Ease) {
  if (e.hips && e.hipsQ) e.hips.forEach((o, i) => o.quaternion.copy(e.hipsQ![i]));
}
function moveLeanOn(e: Ease, root: THREE.Object3D, m: CharacterMotion, dt: number) {
  const b = e.hips ??= ["LowerTorso", "LeftUpperLeg", "RightUpperLeg"].map(n => root.getObjectByName(n)!);
  if (b.some(o => !o)) return;
  (e.hipsQ ??= b.map(() => new THREE.Quaternion())).forEach((q, i) => q.copy(b[i].quaternion));
  const [p, r] = e.seated || m.pose ? [0, 0] : moveLean(m.heading ?? m.yaw, m.yaw, m.speed, !!m.strafe), k = leanEase(dt);
  e.tipP += (p - e.tipP) * k; e.tipR += (r - e.tipR) * k;
  const P = THREE.MathUtils.degToRad(e.tipP), R = THREE.MathUtils.degToRad(e.tipR);
  b[0].rotateX(P).rotateZ(R); b[1].rotateZ(-R); b[2].rotateZ(-R);
}
function spring(s: Spring, to: number, dt: number) {
  s.v += (SPRING_K * (to - s.x) - SPRING_C * s.v) * dt;
  s.x += s.v * dt;
  return s.x;
}
/**
 * Follow-through laid over the clip (after the mixer): the chest lags a start and carries on over a stop (not over her
 * sprint start and stop, which carry their own), banks into a
 * turn, and the head looks into it; all spring back as she settles. Turning on the move (page 2 walk note, David
 * 2026-11-28: "slight refinement for turning"), her whole body leans into the curve from the feet as well, the chest a
 * little more, so she rounds it instead of pivoting upright. Off in a seat. The last frame's offsets come off
 * first, so a bone no clip keys never drifts.
 */
const followBones = (e: Ease, root: THREE.Object3D) => e.bones ??= [root.getObjectByName("Chest")!, root.getObjectByName("Head")!];
function unFollow(e: Ease, root: THREE.Object3D) {
  const [chest, head] = followBones(e, root);
  if (!chest || !head) return;
  chest.quaternion.copy(e.chest); head.quaternion.copy(e.head);
}
function followThrough(e: Ease, root: THREE.Object3D, m: CharacterMotion, dt: number, clip: ClipName | null) {
  m.authored = clip === "RunStart" || clip === "RunStopL" || clip === "RunStopR";
  const [chest, head] = followBones(e, root);
  if (!chest || !head) return;
  e.chest.copy(chest.quaternion); e.head.copy(head.quaternion);
  if (dt <= 0) return;
  const turn = wrap(m.yaw - e.yawPrev) / dt, accel = (m.speed - e.speedPrev) / dt, free = !e.seated && !m.pose;
  e.yawPrev = m.yaw; e.speedPrev = m.speed;
  const clamp = THREE.MathUtils.clamp;
  const lean = spring(e.lean, free && !m.authored ? clamp(-accel * 0.008, -0.1, 0.1) : 0, dt);
  const bank = spring(e.bank, free ? clamp(-turn * m.speed * 0.008, -0.07, 0.07) : 0, dt);
  root.rotation.z = spring(e.tilt, free ? clamp(-turn * m.speed * 0.006, -0.07, 0.07) : 0, dt);
  const look = spring(e.look, free ? clamp(turn * 0.07, -0.28, 0.28) : 0, dt);
  chest.rotateX(lean).rotateZ(bank);
  head.rotateY(look);
}

/** How far over her right hand's grip point a thing in her open palm rests (world units). */
const PALM_UP = 0.09;
/** Module scope (the react compiler): her right palm into forageLift's `palm` for a thing she holds up to look at. */
function palmAt(hand: THREE.Object3D) {
  hand.getWorldPosition(at);
  palm.x = at.x; palm.y = at.y + PALM_UP; palm.z = at.z; palm.on = true;
}

/**
 * `remote`: another player (RemoteAvatar), driven by their motion off the wire (net/drive.ts; null on a frame its mixer
 * skips). Everything is this instance's own (the rig, the dress, the smear, the eases); a remote never touches what is
 * yours: the dev window hooks and held tool, the forage palm, the fishing rig (HeldGear `remote`).
 */
export default function ModelBody({ build, look, motion, weapon = null, held = null, leaf = false, remote = false }: {
  build: "boy" | "girl"; look: CharacterLook; motion: RefObject<CharacterMotion>; weapon?: WeaponView | null; held?: HeldView | null; leaf?: boolean; remote?: boolean }) {
  const gltf = useGLTF(bodyUrl(build));
  const atlas = useLoader(THREE.TextureLoader, FACE_ATLAS_URLS.world);
  if (atlas.flipY) prepareFaceAtlas(atlas); // once per (shared) atlas texture
  // Her rig and its dressing together: HerDress re-materials the rig it is given, so each rig gets its own (a second
  // memo would dress the same rig twice under Strict Mode, the kept dress's materials never shown). The player's face
  // stays as they set it through every clip (HerDress: her face never swaps).
  const { rig, dress, smear } = useMemo(() => {
    const s = clone(gltf.scene), bones: THREE.Bone[] = [];
    s.traverse(o => { o.castShadow = true; o.frustumCulled = false; if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone); });
    const socket = (name: string) => { const o = s.getObjectByName(name)!; o.scale.setScalar(SOCKET_SCALE); return o; };
    if (!SEAT.size) measureSeats(gltf.scene, gltf.animations);
    const r = new ClipRig(s, gltf.animations, bones, { R: socket("Socket_R_Hand"), L: socket("Socket_L_Hand"), Back: socket("Socket_Back") });
    r.fadeK = FADE_K;
    r.strides = STRIDES;
    r.gaits = { walk: MODEL_BODY_GAIT.walkSpeed, jog: MODEL_BODY_GAIT.sprintSpeed, sprint: STRIDES.Run };
    // The smear after the dress: it ghosts the materials HerDress put on.
    return { rig: r, dress: new HerDress(s, atlas), smear: new LimbSmear(s) };
  }, [gltf, atlas]);
  useEffect(() => () => dress.dispose(), [dress]);
  // Her hair (head pieces), carried from today's head in the base GLB; while a new style loads, the last look stays.
  const shown = useDeferredValue(look);
  const headParts = useMemo(() => herHeadParts(shown), [shown]);
  const headGlbs = gltfsOf([BASE_URL, ...headParts.map(p => p.url)]);
  useEffect(() => (headParts.some(p => p.map) ? HAIR.wear(false) : undefined), [headParts]);
  useEffect(() => { if (headParts.some(p => p.colour)) COLOUR.ensure(); }, [headParts]);   // a Roblox accessory's own texture
  useEffect(() => dress.setHead(headParts, headGlbs.slice(1).map(g => g.scene), todaysHead(headGlbs[0].scene), BODY_MATERIAL), [dress, headParts, headGlbs]);
  useEffect(() => {
    dress.setLook(look);
    let live = true;
    if (usesFacePage2(look)) loadFacePage(FACE_ATLAS2_URLS.world).then(t => { if (live) dress.setAtlas2(t); }, () => {});
    return () => { live = false; };
  }, [dress, look]);
  const ease = useRef<Ease>(newEase());
  useEffect(() => () => { rig.stop(); smear.dispose(); if (!remote) palm.on = false; }, [rig, smear, remote]);
  const group = useRef<THREE.Group>(null);
  // Before the default frame work (-1), as today's body: what reads this frame's pose (the rod's tip) sees it.
  useFrame((_, dt) => {
    const m = motion.current, g = group.current;
    if (!m || !g) return;
    const w = remote ? null : window as DevWindow;
    if (w) { w.__body = m; w.__bodyRoot = rig.root; if (w.__bodyForce) Object.assign(m, w.__bodyForce); }
    const e = ease.current, step = Math.min(dt, 0.1);
    placeBody(e, g, m, step);
    unFollow(e, rig.root);
    unLean(e);
    groundDash(m);
    const dashed = m.play === "Dash"; // a dash her dash set plays (the back and side dashes under the strafe lock, an air dash)
    const clip = rig.animate(step * (m.rate ?? 1), m, MODEL_BODY_GAIT.walkSpeed);
    if (w) w.__bodyClip = clip;
    if (dashed) smear.trigger(0.2, dashDir.set(Math.sin(m.heading ?? m.yaw), 0, Math.cos(m.heading ?? m.yaw)), 18);
    // The streak on the sprint's swaps only once the sprint carries the pose (not while a jog blends into it).
    smear.update(step * (m.rate ?? 1), THREE.MathUtils.smoothstep(rig.weightOf("Run"), 0.5, 1), rig.phaseOf("Run"));
    // Dev: each swap stage as it starts, where the sprint clip is then (its 30 fps frame) and her clock.
    if (w?.__smearLog && smear.stage !== w.__smearLog.at(-1)?.stage) w.__smearLog.push({ stage: smear.stage, f30: +(rig.phaseOf("Run") * 20).toFixed(2), t: Math.round(performance.now()) });
    moveLeanOn(e, rig.root, m, step);
    followThrough(e, rig.root, m, step, rig.current);
    if (!remote) palmAt(rig.sockets.R);
    dress.update(step, clip, m);
  }, -1);
  return <group ref={group}>
    <primitive object={rig.root} />
    <HeldGear rig={rig} motion={motion} weapon={weapon} held={remote ? held : held ?? DEV_HELD.held} leaf={leaf || (!remote && DEV_HELD.leaf)} scale={SOCKET_SCALE} remote={remote} body={MODEL_BODY_HEIGHT} gear={HELD_GROW} leafUrl={DEV_HELD.oldLeaf ? undefined : LEAF_B_URL} leafScale={LEAF_SCALE} />
  </group>;
}
