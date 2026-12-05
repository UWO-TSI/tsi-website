"use client";

/**
 * Shared island atmosphere: the applicant-island lighting profile, real-time
 * phase, season and weather layers, and the follow camera. Used by the
 * village (DefaultIslandWorld) and the personal home island so both run on
 * the same light, time, season and weather systems (specs/homes.md §1).
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import ContactShadows from "./ContactShadows";
import Puddles from "./Puddles";
import SkyDome from "./SkyDome";
import { FX_BENCH, useFxBench } from "@/lib/game/perf/fxBench";
import { setPuddles } from "@/lib/game/puddles";
import { CloudShadows, GoldenMotes, MistBanks, TreeLeaves, WindMarks } from "./AmbienceFX";
import { Fireflies } from "./AmbientLife";
import RainFX from "./RainFX";
import { applyEnvironment, disposeEnvironment } from "@/lib/game/envLight";
import { fireflyNight, type IslandLight } from "@/lib/game/islandLighting";
import { RIM_POSITION, fillForHeading, shadowHalfHeight } from "@/lib/game/lookPreset";
import { shadowCentre } from "@/lib/game/shadows";
import { SEASON_TREES, type SeasonLook } from "@/lib/game/seasonalLook";
import type { IslandWeather } from "@/lib/game/islandWeather";
import type { IslandPhase } from "@/lib/game/islandTime";
import { setLeafTint, TREE_FRONT, TREE_LEAN, TREE_WIND, WORLD_SNOW } from "@/lib/game/modelMaterials";
import { TERRAIN_SNOW } from "./grid/GridTerrain";
import { WORLD_BEND } from "@/lib/game/curvedWorld";
import { DEV_AIM, DEV_CAM_SCALE } from "@/lib/game/devWorldScale";
import { worldTime } from "@/lib/game/worldClock";
import { sheddingTrees, windSpots, worldWind } from "@/lib/game/worldFx";
import { WIND, WIND_STRENGTH, frontPhase, swellAt } from "@/lib/game/wind";
import { juiceShake } from "@/lib/game/cameraJuice";
import { bossCam } from "@/lib/game/bossCam";
import { treeParts } from "./NatureModels";
import AmbientFauna, { type FaunaProps } from "./AmbientFauna";
import WeatherGround from "./WeatherGround";
import { autoFollow, capture, DEFAULT_PITCH, orbit, ORBIT_DISTANCE, orbitOffset, seated, stepOrbit, turnOffset, wrapAngle } from "@/lib/game/orbitCamera";
import { strafeLock } from "@/lib/game/movement/strafe";
import { SEAT_TILT_DOWN } from "@/lib/game/sushiBar";
import { CROWN_REACH, CUT_FLOOR, CUT_RADIUS, CUTOUT, CUTOUT_CROWN, CUTOUT_VIEW, canopyAround, groundBlocks, lineBlocked, type Occluder } from "@/lib/game/occluders";
import { bendViewPoint } from "@/lib/game/worldProjection";
import { orbitKeys, useOrbitInput } from "./useOrbitInput";
import SkyLab from "./SkyLab";
import { SKY_LAB, skyLabOn, useSkyLab } from "@/lib/game/skyLab";

/** Screen-space vertical sky gradient (a plain 2D background texture): `top` at the top, `horizon` from mid-screen down. */
export function SkyGradient({ top, horizon }: { top: string; horizon: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1; canvas.height = 64;
    const ctx = canvas.getContext("2d")!, gradient = ctx.createLinearGradient(0, 0, 0, 64);
    gradient.addColorStop(0, top); gradient.addColorStop(0.55, horizon); gradient.addColorStop(1, horizon);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1, 64);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [top, horizon]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <primitive attach="background" object={texture} />;
}

/** Drives the shared tree sway uniform; eases between calm, breezy and off (Light). */
/**
 * The one wind (lib/game/wind.ts) for this weather, eased in: its strength and slow swell for the grass, the marks and
 * the motes, and the trees' sway and lean into the gust fronts. Module scope writes (the react compiler forbids
 * writing through hook values).
 */
function stepWind(weather: IslandWeather, sway: number, delta: number) {
  const t = worldTime();
  WIND.strength = THREE.MathUtils.damp(WIND.strength, WIND_STRENGTH[weather], 0.6, delta);
  WIND.swell = swellAt(t);
  TREE_WIND.value.x = t;
  TREE_WIND.value.y = THREE.MathUtils.damp(TREE_WIND.value.y, sway * WIND.swell, 1.5, delta);
  const lean = sway * 0.45;
  TREE_LEAN.value.set(WIND.x * lean, WIND.z * lean);
  TREE_FRONT.value = frontPhase(t);
}
function WindDriver({ weather, sway }: { weather: IslandWeather; sway: number }) {
  useFrame((_, delta) => stepWind(weather, sway, delta));
  useEffect(() => () => { TREE_WIND.value.y = 0; TREE_LEAN.value.set(0, 0); }, []);
  return null;
}

/**
 * The backlit fill follows the camera (row 253, specs/camera-orbit.md): looking toward the sun the fronts you see are
 * lit by fill alone, so it rises; turned away it settles. Module scope: the react compiler forbids writing through
 * hook values.
 */
function turnFill(light: IslandLight, scene: THREE.Scene, ambient: THREE.AmbientLight | null, hemisphere: THREE.HemisphereLight | null) {
  const k = fillForHeading(light, orbit.view.yaw);
  if (ambient) ambient.intensity = light.ambient * k;
  if (hemisphere) hemisphere.intensity = light.hemisphere * k;
  if (scene.environment) scene.environmentIntensity = light.environment.intensity * k;
}

/** A tree on the map as the scene draws it (NatureTree): its spot and seed. */
export interface TreeSpot { x: number; z: number; seed: number }
const NO_TREES: readonly TreeSpot[] = [];

/** The follow box's step (SHADOW_FOLLOW): the box moves, and the cached static map re-renders, every this many texels. */
const FOLLOW_STEP_TEXELS = 128;
const SHADOW_MAP = 2048;

export function IslandAtmosphere({ phase, light, look, weather, liteMode, castShadows, overview = false, overviewFog = 0, ground, puddles = [], cloudSize, shadowExtent = 26, shadowFollow, fireflyAnchors, trees = NO_TREES, fauna }: {
  phase: IslandPhase; light: IslandLight; look: SeasonLook; weather: IslandWeather; liteMode: boolean; castShadows: boolean; overview?: boolean;
  /** Extra overview fog distance: a bigger island puts the overview camera further out. */
  overviewFog?: number;
  ground: (x: number, z: number) => number;
  puddles?: readonly [number, number][]; cloudSize: [number, number]; shadowExtent?: number;
  /**
   * The smooth world only: the sun's shadow box (±shadowExtent) follows this point, the player, in texel-snapped steps
   * (lib/game/shadows.ts shadowCentre). Without it the box stays on the island's centre, as the village's always has.
   */
  shadowFollow?: React.RefObject<THREE.Vector3>;
  fireflyAnchors: readonly (readonly [number, number])[];
  /** The scene's trees: the ones that shed this season drop leaves or petals. */
  trees?: readonly TreeSpot[];
  /** The island's ambient life (gulls, butterflies, dragonflies, crabs, leaping fish: AmbientFauna) and its ground for the weather (WeatherGround). */
  fauna?: FaunaProps;
}) {
  const { gl, scene } = useThree();
  useEffect(() => { TERRAIN_SNOW.value = look.snow; WORLD_SNOW.value = look.snow; setLeafTint(look.leaf); }, [look.snow, look.leaf]);
  useEffect(() => () => { TERRAIN_SNOW.value = 0; WORLD_SNOW.value = 0; }, []);
  useEffect(() => {
    applyEnvironment(gl, scene, light.environment);
    return () => disposeEnvironment(scene);
  }, [gl, scene, light]);
  const ambient = useRef<THREE.AmbientLight>(null), hemisphere = useRef<THREE.HemisphereLight>(null);
  useFrame(() => turnFill(light, scene, ambient.current, hemisphere.current));
  const { shadow } = light, shadowHalf = shadowHalfHeight(light.sunPosition, shadowExtent);
  const sun = useRef<THREE.DirectionalLight>(null), centre = useMemo<[number, number, number]>(() => [0, 0, 0], []);
  useFrame(() => {
    const key = sun.current;
    if (!shadowFollow || !key) return;
    const step = FOLLOW_STEP_TEXELS / SHADOW_MAP, [sx, sy, sz] = light.sunPosition;
    shadowCentre(light.sunPosition, shadowFollow.current, 2 * shadowExtent * step, 2 * shadowHalf * step, centre);
    key.position.set(centre[0] + sx, centre[1] + sy, centre[2] + sz);
    key.target.position.set(...centre);
    key.target.updateMatrixWorld();
  });
  // One world wind from the shared weather: rain slant, leaves and mist agree.
  const wind = useMemo(() => worldWind(weather), [weather]);
  const leafTrees = useMemo(() => {
    const models = SEASON_TREES[look.season];
    return sheddingTrees(trees.map(t => { const [tree] = treeParts(t.seed, models); return { x: t.x, y: ground(t.x, t.z), z: t.z, model: tree.url, scale: tree.scale }; }), look.season);
  }, [trees, ground, look.season]);
  // Where the wind shows (its marks, on clear and windy days): the trees' crowns, and the shore and open ground across
  // the land (its extent, the cloud shadows' size, centred on the world's origin; else round the trees).
  const blowing = !liteMode && (weather === "wind" || weather === "clear");
  const windSpotsHere = useMemo(() => {
    if (!blowing || (!trees.length && !cloudSize)) return [];
    const xs = trees.map(t => t.x), zs = trees.map(t => t.z), pad = 30;
    const bounds = cloudSize ? { x0: -cloudSize[0] / 2, x1: cloudSize[0] / 2, z0: -cloudSize[1] / 2, z1: cloudSize[1] / 2 }
      : { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad };
    return windSpots(trees.map(t => ({ x: t.x, y: ground(t.x, t.z), z: t.z })), ground, 0, bounds);
  }, [blowing, trees, ground, cloudSize]);
  const groundSite = useMemo(() => fauna && { map: fauna.site.map, ground, surface: fauna.surface, top: fauna.top, player: fauna.player }, [fauna, ground]);
  const puddleBlobs = useMemo(() => puddles.map(([x, z], i) => ({ x, z, y: ground(x, z) + 0.01, rx: 0.5 + (i % 3) * 0.18, rz: 0.32 + (i % 2) * 0.12, yaw: 0 })), [puddles, ground]);
  // Footsteps splash in them while it rains (lib/game/puddles.ts), whoever steps.
  useEffect(() => { setPuddles(weather === "rain" ? puddleBlobs : []); return () => setPuddles([]); }, [weather, puddleBlobs]);
  // Development (the world bench, lib/game/perf/fxBench.ts): the dome off draws the gradient as Light does.
  const fx = useFxBench(), flat = liteMode || (FX_BENCH && fx.off.has("skyDome"));
  // Development only: the sky-ambient pitches (?sky=, ?wind=, ?amb=; lib/game/skyLab.ts).
  const labState = useSkyLab();
  const lab = SKY_LAB && skyLabOn(), labMotes = lab && labState.amb.has("motes");
  return <>
    {/* The full tier flies the tuned dome (sun-phase colours, weather clouds, stars); Light keeps the flat gradient.
        The background colour stays behind both as the backstop past the dome's radius. */}
    {flat
      ? light.skyTop ? <SkyGradient top={light.skyTop} horizon={light.sky} /> : <color attach="background" args={[light.sky]} />
      : <><color attach="background" args={[light.sky]} /><SkyDome weather={weather} /></>}
    <fog attach="fog" args={[light.fogColor, overview ? light.fogNear + 28 + overviewFog : light.fogNear, overview ? light.fogFar + 15 + overviewFog : light.fogFar]} />
    <ambientLight ref={ambient} intensity={light.ambient} color={light.fill} />
    <hemisphereLight ref={hemisphere} args={[light.fill, light.bounce, light.hemisphere]} />
    <directionalLight ref={sun} name="sun" position={shadowFollow ? undefined : light.sunPosition} color={light.sun} intensity={light.sunIntensity} castShadow={castShadows}
      shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]} shadow-camera-left={-shadowExtent} shadow-camera-right={shadowExtent}
      shadow-camera-top={shadowHalf} shadow-camera-bottom={-shadowHalf} shadow-camera-near={1} shadow-camera-far={75 + Math.max(0, shadowExtent - 26) * 2}
      onUpdate={key => key.shadow.camera.updateProjectionMatrix()}
      shadow-radius={shadow.radius} shadow-intensity={shadow.intensity} shadow-normalBias={0.02} shadow-bias={-0.0002} />
    {/* Only when the phase has one (a light always there costs every lit pixel). The warm-up compiles the island both
        with and without it (LoadGate warmHidden, by name), so dawn, dusk and the golden crossing never relink. */}
    {light.rim && <directionalLight name="rim" position={RIM_POSITION} color={light.rim.color} intensity={light.rim.intensity} />}
    {!liteMode && <CloudShadows phase={phase} size={cloudSize} bounded />}
    {(weather === "rain" || weather === "snow") && <RainFX kind={weather} wind={wind} groundHeight={ground} />}
    <ContactShadows tint={shadow.tint} intensity={shadow.intensity} sunMap={castShadows} />
    {weather === "rain" && puddleBlobs.length > 0 && <Puddles spots={puddleBlobs} />}
    {weather === "fog" && <MistBanks color={light.sky} opacity={liteMode ? 0.22 : 0.34} wind={wind} ground={ground} />}
    {!liteMode && weather !== "rain" && weather !== "snow" && (look.season === "spring" || look.season === "autumn") &&
      <TreeLeaves trees={leafTrees} mode={look.season === "spring" ? "petals" : "leaves"} wind={wind} ground={ground} />}
    <WindDriver weather={weather} sway={liteMode ? 0 : weather === "wind" ? 0.14 : 0.035} />
    {windSpotsHere.length > 0 && <WindMarks spots={windSpotsHere} season={look.season} />}
    {blowing && <GoldenMotes ground={ground} always={labMotes} />}
    {fauna && <AmbientFauna {...fauna} season={look.season} weather={weather} liteMode={liteMode} />}
    {fauna && <WeatherGround site={groundSite!} rain={weather === "rain"} snow={look.snow >= 0.5} puddles={puddleBlobs} />}
    {lab && <SkyLab />}
    {fireflyNight(light, weather) && <Fireflies anchors={fireflyAnchors} count={liteMode ? 8 : Math.min(64, fireflyAnchors.length * 2)} groundHeight={ground} />}
  </>;
}

type Overview = { focus: [number, number, number]; offset: [number, number, number]; far?: number };
/** What the rig knows of the scene: the ground (it keeps above it), the player and what can stand in the way of them. */
export interface FollowScene {
  ground: (x: number, z: number) => number; player: React.RefObject<THREE.Vector3>; occluders: readonly Occluder[];
  /** A weapon is out (the ruins): while mouse-look holds the crosshair, the view looks further ahead so it sits past you. */
  aim?: boolean;
  /** A seat's own view while you sit there (the sushi bar's stools, components/game/SushiBar.tsx): the camera eases to it. */
  seat?: { current: { eye: { x: number; y: number; z: number }; look: { x: number; y: number; z: number } } | null };
}
/** How far ahead of the focus the camera looks: walking, and aiming with the crosshair (the crosshair clears your head and its ground point lands about 3 ahead; further, you would sink behind the combat HUD). */
const LOOK_AHEAD = 1.5, AIM_AHEAD = 2.2;
/** The top of the head over the feet (a character stands 1.36): the cut also follows the line of sight to it. */
const HEAD = 1.3;
/** How long the glide into a seat's own view takes (and back out), in seconds. */
const SEAT_GLIDE = 1.8;
/** How much sooner the glide's height arrives than the rest of it. */
const SEAT_DROP = 1.5;
/**
 * Looking round from a seat (David, sushi bar round 2: "can look around"): the mouse (no click needed seated), the
 * arrows, a finger or two turn the view up to SEAT_YAW either side and tilt it SEAT_TILT times the orbit's tilt from the
 * middle up (about 20 degrees), SEAT_TILT_DOWN times down (to the menu on the counter, round 4); left alone SEAT_SETTLE
 * seconds it eases back to the middle, though a look down stays on the menu.
 */
const SEAT_YAW = Math.PI / 3, SEAT_TILT = 1.4, SEAT_SETTLE = 1.5, UP = new THREE.Vector3(0, 1, 0);
/** The least height the camera keeps over the ground under it (a hill or cliff behind you lifts it, never through). */
const CLEARANCE = 0.8;
/**
 * The follow camera (specs/movement.md, rows 250, 251; specs/camera-orbit.md): the shipped framing, ORBIT_DISTANCE ×
 * zoom from a point 0.7 up and 1.5 ahead of the focus the player's avatar writes (a lead along its velocity, the
 * level it stands on), set rigidly on it so it neither lags at top speed nor bobs on hops, plus any shake
 * (cameraJuice). It turns with the orbit (mouse-look, the arrows, two fingers; useOrbitInput): yaw 0 at the default
 * tilt is today's west-facing view, exactly. The zoom prop (a welcome close-up, ?zoom=) times the orbit's own
 * (wheel, Z), and the overview (`far`: its far plane, for a big island; its eye circles the island with the yaw)
 * ease in and out. `scene` keeps the camera above the terrain behind you and fades what stands between it and the
 * player (lib/game/occluders.ts).
 */
export function useFollowCamera(focus: React.RefObject<THREE.Vector3>, zoom: number, overview: Overview | null, scene?: FollowScene) {
  // The camera alone: the whole store would re-render the world that calls this (IslandScene) on every change to it
  // (a click's event setup, the governor's pixel ratio), 40 ms of React each time (round 7's reel profile).
  const camera = useThree(s => s.camera);
  useOrbitInput(!scene?.aim);
  const rig = useMemo(() => ({ ahead: LOOK_AHEAD, cut: 0, chest: new THREE.Vector3(), head: new THREE.Vector3(), last: new THREE.Vector3(NaN, 0, 0), vx: 0, vz: 0,
    seat: 0, seatEye: new THREE.Vector3(), seatLook: new THREE.Vector3(), from: new THREE.Vector3(), fromLook: new THREE.Vector3(), lastCam: new THREE.Vector3(), lastLook: new THREE.Vector3(),
    sat: false, yaw0: 0, pitchBack: 0, side: new THREE.Vector3() }), []);
  useEffect(() => () => { CUTOUT.value.w = 0; CUTOUT_CROWN.value.x = 0; }, []);
  const baseFar = useRef<number | null>(null);
  const blend = useRef({ zoom, overview: overview ? 1 : 0, last: overview });
  const look = useMemo(() => new THREE.Vector3(), []);
  const far = useMemo(() => ({ at: new THREE.Vector3(), look: new THREE.Vector3() }), []);
  const shake = useMemo(() => ({ x: 0, y: 0 }), []);
  useFrame((_, delta) => {
    const b = blend.current, dt = Math.min(delta, 0.1), f = focus.current;
    b.last = overview ?? b.last;
    b.zoom = THREE.MathUtils.damp(b.zoom, zoom, 5, dt);
    b.overview = THREE.MathUtils.damp(b.overview, overview ? 1 : 0, 5, dt);
    if (!overview && b.overview < 1e-3) b.overview = 0;
    // A big island's overview needs a deeper far plane; walking keeps the canvas's own.
    if (camera instanceof THREE.PerspectiveCamera) {
      baseFar.current ??= camera.far;
      const plane = Math.max(baseFar.current, b.overview > 0 ? b.last?.far ?? 0 : 0);
      if (camera.far !== plane) { camera.far = plane; camera.updateProjectionMatrix(); }
    }
    juiceShake(dt, shake);
    // Gentle auto-follow (row 282): the player's travel, from where they are drawn (a jump of a teleport or a respawn is no run).
    const p = scene?.player.current;
    if (p && dt > 0) {
      const mx = (p.x - rig.last.x) / dt, mz = (p.z - rig.last.z) / dt, ok = Number.isFinite(mx) && Math.hypot(mx, mz) < 40;
      rig.vx = THREE.MathUtils.damp(rig.vx, ok ? mx : 0, 10, dt); rig.vz = THREE.MathUtils.damp(rig.vz, ok ? mz : 0, 10, dt);
      rig.last.copy(p);
    }
    const free = capture.state !== "cursor" && capture.state !== "menu" && !(scene?.aim && capture.state === "captured");
    // The strafe lock holds the yaw: the camera never swings round her.
    autoFollow(dt, rig.vx, rig.vz, free && b.overview === 0 && !strafeLock.active);
    const v = stepOrbit(dt, orbitKeys), sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
    rig.ahead = THREE.MathUtils.damp(rig.ahead, scene?.aim && capture.state === "captured" ? AIM_AHEAD : LOOK_AHEAD, 6, dt);
    // The shake is across the screen and up; at yaw 0 that is world x, as before.
    // DEV_CAM_SCALE: 1 and DEV_AIM 0.7 in production (dev ?world=, ?cam= and ?campreset=, lib/game/devWorldScale.ts).
    const k = DEV_CAM_SCALE;
    look.set(f.x + sy * rig.ahead * k + cy * shake.x, f.y + DEV_AIM + shake.y, f.z + cy * rig.ahead * k - sy * shake.x);
    const [ox, oy, oz] = orbitOffset(v.yaw, v.pitch, ORBIT_DISTANCE * b.zoom * v.zoom * k);
    camera.position.set(look.x + ox, look.y + oy, look.z + oz);
    if (scene) camera.position.y = Math.max(camera.position.y, scene.ground(camera.position.x, camera.position.z) + CLEARANCE);
    // A seat's view (the sushi bar's stools; David: "a camera angle switch transition", never a black screen): a glide
    // over SEAT_GLIDE s, slow out and slow in, as you sit, and back as you get up, from the last one held.
    // Gliding in it starts from the view as it was (sitting moved you to the seat at once); gliding out it ends on the
    // follow view where you got up.
    // Seated, the orbit's turn and tilt look round from the seat (its tilt starts from the middle, the one you had comes
    // back as you get up).
    const sv = scene?.seat?.current, t = orbit.target;
    if (sv) {
      if (rig.seat === 0) { rig.from.copy(rig.lastCam); rig.fromLook.copy(rig.lastLook); }
      if (!rig.sat) { rig.sat = true; rig.yaw0 = t.yaw; rig.pitchBack = t.pitch; t.pitch = DEFAULT_PITCH; }
      t.yaw = rig.yaw0 + THREE.MathUtils.clamp(wrapAngle(t.yaw - rig.yaw0), -SEAT_YAW, SEAT_YAW);
      if (orbit.idle > SEAT_SETTLE) { t.yaw = THREE.MathUtils.damp(t.yaw, rig.yaw0, 2, dt); if (t.pitch < DEFAULT_PITCH) t.pitch = THREE.MathUtils.damp(t.pitch, DEFAULT_PITCH, 2, dt); }
      rig.seatEye.set(sv.eye.x, sv.eye.y, sv.eye.z);
      rig.seatLook.set(sv.look.x, sv.look.y, sv.look.z).sub(rig.seatEye).applyAxisAngle(UP, v.yaw - rig.yaw0);
      rig.seatLook.applyAxisAngle(rig.side.crossVectors(rig.seatLook, UP).normalize(), (DEFAULT_PITCH - v.pitch) * (v.pitch > DEFAULT_PITCH ? SEAT_TILT_DOWN : SEAT_TILT)).add(rig.seatEye);
      camera.position.copy(rig.from); look.copy(rig.fromLook);
    } else if (rig.sat) { rig.sat = false; t.pitch = rig.pitchBack; }
    seated.on = rig.sat;
    rig.seat = THREE.MathUtils.clamp(rig.seat + (sv ? dt : -dt) / SEAT_GLIDE, 0, 1);
    const glide = THREE.MathUtils.smootherstep(rig.seat, 0, 1);
    if (glide > 1e-3) {
      // Down first, then in under the eaves (through the sushi bar's noren, never its roof): the height keeps ahead.
      const y0 = camera.position.y;
      camera.position.lerp(rig.seatEye, glide); look.lerp(rig.seatLook, glide);
      camera.position.y = THREE.MathUtils.lerp(y0, rig.seatEye.y, THREE.MathUtils.smootherstep(Math.min(1, rig.seat * SEAT_DROP), 0, 1));
    }
    // The overview after the seat's view, so zooming out works seated too.
    const o = b.last;
    if (b.overview > 0 && o) {
      const [tx, tz] = turnOffset(o.offset[0], o.offset[2], v.yaw);
      far.at.set(tx + o.focus[0], o.offset[1], tz + o.focus[2]);
      far.look.set(...o.focus);
      far.look.y -= far.at.distanceToSquared(far.look) * WORLD_BEND;
      camera.position.lerp(far.at, b.overview);
      look.lerp(far.look, b.overview);
    }
    // A boss catch's shot (lib/game/bossCam.ts): eased in as it surfaces, out when the fight ends.
    bossCam.w = THREE.MathUtils.damp(bossCam.w, bossCam.want, 2.2, dt);
    if (bossCam.w > 1e-3) {
      const w = THREE.MathUtils.smootherstep(bossCam.w, 0, 1), a = bossCam.at, l = bossCam.look;
      camera.position.lerp(rig.side.set(a.x + cy * shake.x * 3, a.y + shake.y * 3, a.z - sy * shake.x * 3), w);
      look.lerp(rig.head.set(l.x, l.y, l.z), w);
    } else bossCam.w = 0;
    camera.lookAt(look);
    rig.lastCam.copy(camera.position); rig.lastLook.copy(look);
    camera.updateMatrixWorld();
    // A building, tree or cliff on the line of sight to the player's chest or head eases the cut in; the circle sits where they are drawn.
    if (!p || !(camera instanceof THREE.PerspectiveCamera)) return;
    const c = rig.chest.set(p.x, p.y + 1, p.z), h = rig.head.set(p.x, p.y + HEAD, p.z), list = scene!.occluders;
    const crown = b.overview === 0 && canopyAround(h, list);
    const blocked = b.overview === 0 && rig.seat < 0.5 && (crown || lineBlocked(camera.position, c, list) || lineBlocked(camera.position, h, list) || groundBlocks(camera.position, c, scene!.ground));
    rig.cut = THREE.MathUtils.damp(rig.cut, blocked ? 1 : 0, 8, dt);
    c.applyMatrix4(camera.matrixWorldInverse);
    const depth = -c.z;
    bendViewPoint(c).applyMatrix4(camera.projectionMatrix);
    CUTOUT.value.set(c.x, c.y, CUT_RADIUS / (depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))), rig.cut < 0.01 ? 0 : rig.cut);
    CUTOUT_VIEW.value.set(camera.aspect, depth, p.y + CUT_FLOOR);
    // In a tree's crown the leaves round the head are at the player's own depth: cut those too, above the chest.
    CUTOUT_CROWN.value.set(crown ? depth + CROWN_REACH : 0, p.y + 1);
  }, -3);
}
