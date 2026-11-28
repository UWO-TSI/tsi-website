"use client";

/**
 * The arrival's boat scenes (specs/v1-drop.md §1.2-1.3), in the reflection creator's own canvas while the island's is
 * paused under it: aboard Bram's boat out at sea, the world heavily blurred and washed out (your memories are gone);
 * then you lean over the side and your reflection in the water is the character creator. A change sends a small wave
 * with a foam cap rolling past, and the new look sweeps across your reflection with its crest (ahead of the crest the
 * water still shows the old one, the seam under the foam); each choice
 * sharpens the reflection and the world a little; "That's me" clears it. The sea under it never quite settles.
 *
 * Built from the game's own parts: the wharf's boat (BOAT), Bram in the roster's look, you on the shared rig. The water
 * is a planar mirror: a render target drawn from the camera mirrored in the sea, only while this canvas exists (it is
 * disposed with it). The frame is drawn into a second target with its mip chain, and one composite pass blurs and washes
 * it by how clear you are, keeping the reflection readable (the "focus" round your face's reflection blurs least).
 * Matte throughout (row 264).
 */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import Character, { CHARACTER_SCALE, type CharacterMotion } from "@/components/game/character/Character";
import { ThumbBaker } from "@/components/game/character/CreatorStage";
import { disposeModelMaterials, prepareModel } from "@/lib/game/modelMaterials";
import { BOAT } from "@/lib/game/wharf";
import { parseLook, type CharacterLook } from "@/lib/game/character/look";
import { RESIDENT_LOOKS } from "@/lib/content/residentRoster";
import { arrivalRun } from "@/lib/game/arrival/arrivalStore";
import { ARRIVAL_TIMES, clarityAt } from "@/lib/game/arrival/sequence";
import { mirrorCamera, renderReflection } from "@/lib/game/arrival/reflectionPasses";
import { WATER_CHOP } from "@/lib/game/waterShader";
import type { Framing } from "@/lib/game/character/creatorCategories";
import type { ClipName } from "@/lib/game/character/clips";
import { DEV_BODY } from "@/components/game/character/ModelBody";
import CreatorBody from "./CreatorBody";

useGLTF.preload(BOAT.url);

/** How high your face is up your body from the hips' pivot (the creator's framing aims its reflection there). */
const FACE_UP = CHARACTER_SCALE * 0.82;
/** Rolling waves on the water at once, at most (a new change sets one off behind the last; the oldest gives way). */
export const WAVE_MAX = 3;
/**
 * A wave's beats (s from setting off): until `ride` its crest has not reached your reflection yet, so a change still
 * rides it; by `done` the crest has crossed all of you and the old look is gone.
 */
export const waveBeats = () => ({ ride: (SET.wave.lead - SET.wave.ahead) / SET.wave.speed, done: (SET.wave.lead + SET.wave.behind) / SET.wave.speed });

/**
 * The set, in the boat's frame (bow +z, the sea at y 0): where you kneel and lean out over the starboard side, where
 * Bram stands, the two camera framings. Tuned by eye against David's sketch (dev: window.__reflect).
 */
export const SET = {
  /**
   * Your feet by the gunwale, facing out (-x), and how far you lean over it (radians). Upright, not crouched: the
   * crouch bows the head, and the water then sees the face from the forehead side, where David's fringes cover the
   * eyes (checked on all 21 hairstyles, specs/evidence/v1-opening/07-hairstyles-reflection.webp). Leaning past 45
   * degrees the camera sees the back of your head, not your face, and your chest is out over the water: its
   * reflection (your shirt) shows under your face's.
   */
  you: { x: -0.6, y: BOAT.floor - BOAT.draft, z: 0.15, lean: 1.0, crouch: false },
  /** Bram at the stern by the motor, facing you. */
  bram: { x: 0.28, y: BOAT.floor - BOAT.draft, z: -0.62, yaw: -0.9 },
  /** Aboard, looking up at Bram from where you were laid down (your eyes). */
  aboard: { pos: [-0.62, 0.62, 0.55] as const, look: [0.28, 1.25, -0.62] as const, fov: 46, roll: -0.08 },
  /**
   * Leaning over (playtest round 1: the reflection reads upright, the shirt in frame): the camera orbits a point on your
   * reflection, `aim` of the way from its face (0) down to its chest (1), at `dist`, `azimuth` round from inboard (+x)
   * toward the bow (+z) and `elevation` above the sea. Its up is the reflection's own up, so the face in the water is
   * always upright on screen; `roll` turns the frame from there. Out over the water off the stern quarter: the back of
   * your head bottom left, the gunwale on a diagonal under it, your reflection face and shirt in the middle (the sketch).
   */
  creator: { aim: 0.8, dist: 5.5, azimuth: 4.0, elevation: 0.98, fov: 24, roll: 0 },
  /**
   * The rolling wave a change sends past (David, 2026-10-26: "a wave with foam that rolls past instead of ripple"):
   * its heading on the sea (radians from +x toward +z), its speed (m/s), how far before your face's reflection it sets
   * off and how far past it it runs (m), and its height (the reflection's wobble at the crest). `ahead`, `behind`: how
   * far your reflection reaches before and after your face along the wave's way (m), so it knows when it is crossing you.
   */
  wave: { heading: 0.4, speed: 1.5, lead: 1.1, exit: 1.5, height: 0.009, ahead: 0.35, behind: 0.65 },
};
/**
 * Her 2 m body (lane creator-v2, mock directions for David): where she is in the boat and how the camera frames her
 * reflection for each kind of category (creatorCategories `framing`). The camera orbits the reflection of a point on
 * her (`at`: the face, the head, the chest, the hips), `dist` away, `azimuth` round from inboard (+x) toward the bow
 * (+z), `elevation` above the sea, with its up the reflection's own up, so she always reads upright in the water.
 * The boat's numbers come from BOAT, so a bigger boat (lane body-2m phase 5) moves her with it.
 */
export type StageId = "lean" | "stand" | "rise";
type View = { at: "face" | "head" | "chest" | "hips"; dist: number; azimuth: number; elevation: number; fov: number; roll: number };
type You = { x: number; y: number; z: number; lean: number; pose: ClipName };
/** `poses`: where she is for a framing, when it is not `you` (she stands up for the clothes). */
interface Stage { you: You; poses?: Partial<Record<Framing, You>>; views: Record<Framing, View> }
const DECK = BOAT.floor - BOAT.draft;
const BASE: Record<Exclude<StageId, "rise">, Stage> = {
  /** A: at the gunwale, leaning out over it (today's lean; a kneel-and-lean clip from Studio later), always close: the camera runs down her reflection to the part being changed. */
  lean: {
    you: { x: -0.6, y: DECK, z: 0.15, lean: 0.95, pose: "Idle" },
    views: {
      face: { at: "face", dist: 3.2, azimuth: 4.0, elevation: 1.05, fov: 24, roll: 0 },
      head: { at: "head", dist: 4.2, azimuth: 4.0, elevation: 1.0, fov: 24, roll: 0 },
      upper: { at: "chest", dist: 4.8, azimuth: 4.0, elevation: 1.0, fov: 24, roll: 0 },
      body: { at: "hips", dist: 5.2, azimuth: 4.0, elevation: 1.0, fov: 24, roll: 0 },
    },
  },
  /** B: standing at the rail, looking down: the water shows all of her, head to toe, at every category. */
  stand: {
    you: { x: -0.6, y: DECK, z: 0.1, lean: 0.32, pose: "Idle" },
    views: {
      face: { at: "face", dist: 3.6, azimuth: 3.7, elevation: 0.62, fov: 24, roll: 0 },
      head: { at: "head", dist: 4.6, azimuth: 3.7, elevation: 0.6, fov: 24, roll: 0 },
      upper: { at: "chest", dist: 7.0, azimuth: 3.7, elevation: 0.55, fov: 24, roll: 0 },
      body: { at: "hips", dist: 9.5, azimuth: 3.7, elevation: 0.5, fov: 24, roll: 0 },
    },
  },
};
/** C: leans over for the face and hair, stands up at the rail for the clothes (the camera follows: a Studio move later). */
export const STAGES: Record<StageId, Stage> = { ...BASE, rise: { you: BASE.lean.you, poses: { upper: BASE.stand.you, body: BASE.stand.you },
  views: { face: BASE.lean.views.face, head: BASE.lean.views.head, upper: BASE.stand.views.upper, body: BASE.stand.views.body } } };
/** Dev: which direction (?stage=lean|stand|rise); her body is the dev ?body= switch (ModelBody). */
const STAGE: StageId = (() => {
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search).get("stage") : null;
  return q === "stand" || q === "rise" ? q : "lean";
})();
const HER = DEV_BODY;
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") (window as unknown as { __stages?: typeof STAGES }).__stages = STAGES;

/**
 * How far the sea's tilt (its swell and chop) and a rolling wave's bend your reflection, against how far they tilt the
 * water's own light and shade (1). Playtest 2026-10-29 (David: "the reflection isnt moving as much"): was 1 and 1.
 */
const REFLECT_BEND = { sea: 0.25, wave: 0.5 };
/** The sea's colours at golden hour (the deep, the shallower tint, the sky the reflection shows round you). */
const SEA = { deep: "#2a6c80", shallow: "#4b9aa6", sky: "#dfe9e4", haze: "#f3e6cf", sun: "#fff1cf" };

const WATER_VERT = /* glsl */ `
uniform mat4 uTex;
varying vec3 vW;
varying vec4 vR;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vR = uTex * w;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const WATER_FRAG = /* glsl */ `
uniform sampler2D tRefl, tReflOld;
uniform float uTime, uBlur, uClarity, uSweepT;
uniform float uWaveT[${WAVE_MAX}];
uniform vec2 uWaveAt, uWaveDir;
uniform vec4 uWaveRun;
uniform vec3 uDeep, uShallow, uSun, uCam;
varying vec3 vW;
varying vec4 vR;
float waterPhase(float x) { return mod(x, 6.2831853); }
${WATER_CHOP}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
// The living sea: a slow swell from two directions and the game's small chop (WATER_CHOP), as a height's slope.
vec2 sea(vec2 p, float t) {
  vec2 g = vec2(0.0);
  g += vec2(0.6, 0.3) * cos(dot(p, vec2(0.6, 0.3)) * 2.1 + t * 0.9) * 0.05;
  g += vec2(-0.25, 0.7) * cos(dot(p, vec2(-0.25, 0.7)) * 3.3 + t * 1.3) * 0.035;
  return g + chopSlope(p, t) * 0.13;
}
// The rolling waves: each a crest across the water, steep in front and long behind, rolling along uWaveDir, a white
// foam cap along its top and foam left lying behind it that breaks up and melts. uWaveRun: speed, lead (how far
// behind your face's reflection it sets off), height, how far past it it runs before it is gone. "swept": how far the
// wave sweeping a new look in (the one that set off at uSweepT) has passed here: 1 behind its crest (the new look's
// reflection), 0 ahead of it (the old one's), the seam along the middle of its foam cap.
vec2 waves(vec2 p, out float foam, out float lift, out float shade, out float swept) {
  vec2 g = vec2(0.0);
  foam = 0.0; lift = 0.0; shade = 0.0; swept = 1.0;
  vec2 d = p - uWaveAt;
  float across = dot(d, vec2(-uWaveDir.y, uWaveDir.x));
  // A gently bowed crest, its middle a little ahead.
  float along = dot(d, uWaveDir) + across * across * 0.1;
  for (int i = 0; i < ${WAVE_MAX}; i++) {
    float t0 = uWaveT[i];
    if (t0 < 0.0) continue;
    float age = uTime - t0, run = age * uWaveRun.x - uWaveRun.y;
    bool sweeping = abs(t0 - uSweepT) < 1e-3;
    if (age < 0.0) { if (sweeping) swept = 0.0; continue; }
    if (run > uWaveRun.w) continue;
    float life = smoothstep(0.0, 0.3, age) * (1.0 - smoothstep(uWaveRun.w - 0.5, uWaveRun.w, run));
    float x = along - run;
    // The cap's scallops, wobbling along the crest.
    float wob = 0.035 * sin(across * 5.0 + t0 * 4.0 + age * 1.2) + 0.022 * sin(across * 13.0 + t0 * 7.0 + age * 2.0) + 0.012 * sin(across * 29.0 - age * 3.0 + t0 * 3.0);
    if (sweeping) swept = 1.0 - smoothstep(-0.08, -0.05, x + wob);
    if (x > 0.4 || x < -1.2) continue;
    float w = x > 0.0 ? 0.08 : 0.3, h = exp(-x * x / (w * w)) * life;
    g += uWaveDir * (-2.0 * x / (w * w)) * h * uWaveRun.z;
    lift = max(lift, h);
    // The cap: a scalloped band on the crest.
    float cap = smoothstep(-0.14, -0.12, x + wob) * (1.0 - smoothstep(0.0, 0.012, x + wob * 0.6));
    // What it leaves behind: blobs of foam lying on the water, fewer and smaller the further back.
    float n = noise(p * 15.0 + t0 * 13.0) * 0.6 + noise(p * 37.0 - t0 * 5.0) * 0.4;
    float lace = smoothstep(0.0, 0.03, n - mix(0.6, 0.9, clamp(-x / 0.7, 0.0, 1.0))) * step(x, -0.1);
    foam = max(foam, max(cap, lace * 0.75) * life);
    // The shade under the lip, just ahead of the crest.
    shade = max(shade, smoothstep(0.0, 0.015, x + wob * 0.6) * (1.0 - smoothstep(0.04, 0.12, x + wob * 0.6)) * life);
  }
  return g;
}
void main() {
  vec2 p = vW.xz;
  float foam, lift, shade, swept;
  vec2 gs = sea(p, uTime), gw = waves(p, foam, lift, shade, swept), g = gs + gw;
  // The reflection moves much less than the water (playtest 2026-10-29: "more chill so its easier to see the character"):
  // the sea bends it a quarter as far as its surface tilts, a wave half; the surface's own light and shade keep all of it.
  vec4 proj = vR;
  proj.xy += (gs * ${REFLECT_BEND.sea.toFixed(2)} + gw * ${REFLECT_BEND.wave.toFixed(2)}) * 0.22 * proj.w;
  vec2 uv = proj.xy / proj.w;
  vec3 refl = texture2D(tRefl, uv, uBlur).rgb;
  // Ahead of a sweeping wave's crest the water still shows the look it is replacing.
  if (swept < 1.0) refl = mix(texture2D(tReflOld, uv, uBlur).rgb, refl, swept);
  vec3 V = normalize(uCam - vW);
  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
  // The water's own colour, a little brighter where the swell faces the light, and soft bands of light and shade
  // where the small waves tilt toward or away from it.
  float face = dot(g, vec2(1.6, 1.0));
  vec3 water = mix(uDeep, uShallow, clamp(0.45 + face * 3.0, 0.0, 1.0));
  vec3 col = mix(water, refl, 0.8 + 0.15 * fres) * (1.0 + clamp(face, -0.12, 0.12));
  // The crest's back catching the sun, the shade under its lip, and sparkles off the chop once the world is clearing
  // (round 3, David: no light lines on the small waves, "it looks like if it were a pool").
  col *= 1.0 - shade * 0.22;
  col += uSun * (lift * 0.1 + smoothstep(0.07, 0.1, length(g)) * 0.25 * uClarity);
  // The foam, soft cream.
  col = mix(col, vec3(0.98, 0.97, 0.93), foam);
  // Alpha marks the waves for the composite, which keeps them clear through the mist.
  gl_FragColor = vec4(col, 1.0 - 0.85 * clamp(max(foam, lift), 0.0, 1.0));
}`;

const POST_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/**
 * The composite: a soft disk blur on the frame's mips (less round your reflection and on the waves, which the water
 * marks in the frame's alpha), washed toward the morning haze. While a wave sweeps a change in, `uDissolve` (0 to 1)
 * cross-fades the frame with the old you over the side into the one with the new you, softly, with no noise and no edge
 * (playtest 2026-10-29: "the back of the head hair to dissolve into new hair"; David 10-29: "do a more chill subtle hair
 * change thats less glitchy").
 */
const COMPOSITE_FRAG = /* glsl */ `
uniform sampler2D tScene, tSceneNew;
uniform vec2 uRes, uFocus, uFocusR;
uniform float uLod, uWash, uFocusOn, uDissolve;
uniform vec3 uHaze;
varying vec2 vUv;
// Explicit mip levels (the frame is drawn 1:1, so the same as a bias).
vec3 blur(sampler2D t, float lod, vec2 k) {
  vec3 c = textureLod(t, vUv, lod).rgb * 2.0;
  c += textureLod(t, vUv + vec2(1.0, 0.0) * k, lod).rgb;
  c += textureLod(t, vUv + vec2(-1.0, 0.0) * k, lod).rgb;
  c += textureLod(t, vUv + vec2(0.0, 1.0) * k, lod).rgb;
  c += textureLod(t, vUv + vec2(0.0, -1.0) * k, lod).rgb;
  c += textureLod(t, vUv + vec2(0.7, 0.7) * k, lod).rgb;
  c += textureLod(t, vUv + vec2(-0.7, 0.7) * k, lod).rgb;
  c += textureLod(t, vUv + vec2(0.7, -0.7) * k, lod).rgb;
  c += textureLod(t, vUv + vec2(-0.7, -0.7) * k, lod).rgb;
  return c / 10.0;
}
void main() {
  vec2 q = (vUv - uFocus) / uFocusR;
  float m = uFocusOn * (1.0 - smoothstep(0.55, 1.0, length(q)));
  float wave = 1.0 - texture2D(tScene, vUv).a;
  float lod = mix(uLod, uLod * 0.2, max(m, wave));
  float r = exp2(lod) * 1.35 / uRes.y;
  vec2 k = vec2(uRes.y / uRes.x, 1.0) * r;
  vec3 c = blur(tScene, lod, k);
  if (uDissolve > 0.0) c = mix(c, blur(tSceneNew, lod, k), uDissolve);
  float wash = uWash * (1.0 - 0.75 * max(m, wave));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, mix(vec3(l), uHaze, 0.5) * 1.06 + 0.04, wash);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop, uHorizon, uSun;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, -0.2, 1.0);
  vec3 c = mix(uHorizon, uTop, smoothstep(0.0, 0.65, h));
  float sun = max(dot(normalize(vDir), normalize(vec3(0.6, 0.18, 0.75))), 0.0);
  c += uSun * (pow(sun, 24.0) * 0.6 + pow(sun, 4.0) * 0.12);
  gl_FragColor = vec4(c, 1.0);
}`;
const SKY_VERT = /* glsl */ `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const BRAM_LOOK = parseLook(RESIDENT_LOOKS["wharf-keeper"]);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LEAN_AT = ARRIVAL_TIMES.aboard - 1.9;

/** Dev (tuning the set against the sketch): `window.__reflect` holds SET; edit it live. */
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") (window as unknown as { __reflect?: typeof SET }).__reflect = SET;

type Gpu = ReturnType<typeof makeGpu>;
/** The mirror's and the frame's targets, the mirror camera, the water's, the composite's and the sky's materials. */
function makeGpu() {
  const opts = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace } as const;
  const refl = new THREE.WebGLRenderTarget(1024, 1024, { ...opts, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const frame = new THREE.WebGLRenderTarget(4, 4, { ...opts, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
  const mirror = new THREE.PerspectiveCamera();
  const texMatrix = new THREE.Matrix4();
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.002);
  const water = new THREE.ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
    uniforms: {
      tRefl: { value: refl.texture }, tReflOld: { value: refl.texture }, uSweepT: { value: -1 }, uTex: { value: texMatrix }, uTime: { value: 0 }, uBlur: { value: 2 }, uClarity: { value: 0 },
      uWaveT: { value: Array<number>(WAVE_MAX).fill(-1) }, uWaveAt: { value: new THREE.Vector2() }, uWaveDir: { value: new THREE.Vector2(1, 0) },
      uWaveRun: { value: new THREE.Vector4() }, uDeep: { value: new THREE.Color(SEA.deep) }, uShallow: { value: new THREE.Color(SEA.shallow) },
      uSun: { value: new THREE.Color(SEA.sun) }, uCam: { value: new THREE.Vector3() },
    },
  });
  const composite = new THREE.ShaderMaterial({
    vertexShader: POST_VERT, fragmentShader: COMPOSITE_FRAG, depthTest: false, depthWrite: false,
    uniforms: { tScene: { value: frame.texture }, tSceneNew: { value: frame.texture }, uDissolve: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uFocusR: { value: new THREE.Vector2(0.2, 0.2) },
      uLod: { value: 4 }, uWash: { value: 0.6 }, uFocusOn: { value: 0 }, uHaze: { value: new THREE.Color(SEA.haze) } },
  });
  const post = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), composite));
  const sky = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color("#9fc7d6") }, uHorizon: { value: new THREE.Color("#f4d8ae") }, uSun: { value: new THREE.Color(SEA.sun) } } });
  // The old look's mirror and the new look's frame, made the first time a wave sweeps a change in (reflectionPasses.ts).
  const reflOld = null as THREE.WebGLRenderTarget | null, frameNew = null as THREE.WebGLRenderTarget | null;
  return { refl, reflOld, frame, frameNew, mirror, texMatrix, clip, water, composite, post, postCam, sky };
}
/** Everything the creator's canvas made, gone with it (the mirror exists only while the creator does). */
function disposeGpu(gpu: Gpu) {
  gpu.refl.dispose(); gpu.reflOld?.dispose(); gpu.frame.dispose(); gpu.frameNew?.dispose(); gpu.water.dispose(); gpu.composite.dispose(); gpu.sky.dispose();
  gpu.post.traverse(o => (o as THREE.Mesh).geometry?.dispose());
}
function resizeGpu(gpu: Gpu, w: number, h: number) {
  for (const t of [gpu.frame, gpu.frameNew]) t?.setSize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

interface Frame {
  gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; size: { width: number; height: number }; gpu: Gpu;
  tmp: { a: THREE.Vector3; b: THREE.Vector3; up: THREE.Vector3; head: THREE.Vector3; eye: THREE.Vector3; aim: THREE.Vector3; face: THREE.Vector3; qa: THREE.Quaternion; qc: THREE.Quaternion };
  clock: React.RefObject<number>; waves: React.RefObject<number[]>; view: React.RefObject<{ x: number; y: number; w: number; h: number } | null>;
  you: THREE.Group | null; youNow: THREE.Group | null; youOld: THREE.Group | null; sweep: boolean; bram: THREE.Group | null; boat: THREE.Group | null; water: THREE.Mesh | null; youMotion: CharacterMotion; bramMotion: CharacterMotion;
  /** Her body: the category's framing, and the view the camera is easing toward it. */
  framing: Framing; cv: View;
}
/** A character's live bones (its body's skeleton), under `o`. */
function bonesOf(o: THREE.Object3D) {
  let bones: THREE.Bone[] | null = null;
  o.traverse(m => { if (!bones && (m as THREE.SkinnedMesh).isSkinnedMesh) bones = (m as THREE.SkinnedMesh).skeleton.bones; });
  return bones as THREE.Bone[] | null;
}
const Y = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4();
/** A camera at `eye` looking at `at` with `up`, turned `roll` about its view axis, as a quaternion. */
function lookQuat(eye: THREE.Vector3, at: THREE.Vector3, up: THREE.Vector3, roll: number, out: THREE.Quaternion) {
  _m.lookAt(eye, at, up);
  out.setFromRotationMatrix(_m);
  if (roll) out.multiply(_rq.setFromAxisAngle(_z, roll));
  return out;
}
const _rq = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
/**
 * The creator's framing (SET.creator) for your lean now: where the camera is (`eye`), the point on your reflection it
 * looks at (`aim`) and its up (`up`), the reflection's: your head's up mirrored in the sea, so the face reads upright.
 */
export function creatorView(C: typeof SET.creator, out: { eye: THREE.Vector3; aim: THREE.Vector3; up: THREE.Vector3 }) {
  const lean = SET.you.lean, s = Math.sin(lean), c = Math.cos(lean), y0 = SET.you.y;
  // Your face and chest leaning out over the side (the lean turns you about your feet), mirrored in the sea.
  const face = FACE_UP, chest = FACE_UP * 0.58, h = face + (chest - face) * C.aim;
  out.aim.set(SET.you.x - h * s, -(y0 + h * c), SET.you.z);
  out.up.set(-s, -c, 0);
  const ce = Math.cos(C.elevation);
  out.eye.set(out.aim.x + C.dist * ce * Math.cos(C.azimuth), out.aim.y + C.dist * Math.sin(C.elevation), out.aim.z + C.dist * ce * Math.sin(C.azimuth));
  return out;
}

const _p = new THREE.Vector3(), _q = new THREE.Vector3();
/**
 * Her framing (STAGES): the camera eases toward the category's view, then orbits the reflection of that point on her,
 * read off her bones as she is posed now (the face, the head, the chest, the hips); its up is her body's up mirrored.
 * Writes tmp.eye, tmp.aim, tmp.up and tmp.face (her face's reflection, where the waves aim). False until she has loaded.
 */
function herView(f: Frame, target: View, dt: number, tmp: Frame["tmp"]) {
  const root = f.youNow!, head = root.getObjectByName("Head"), chest = root.getObjectByName("Chest"), hips = root.getObjectByName("LowerTorso");
  if (!head || !chest || !hips) return false;
  const e = 1 - Math.exp(-dt * 3);
  for (const k of ["dist", "azimuth", "elevation", "fov", "roll"] as const) f.cv[k] += (target[k] - f.cv[k]) * e;
  f.cv.at = target.at;
  const mirror = (v: THREE.Vector3) => v.set(v.x, -v.y, v.z);
  // Her face: in front of the head bone's pivot (the neck) by her head's middle (her bones point up, roll 0).
  mirror(head.localToWorld(tmp.face.set(0, 0.2, 0.14)));
  const at = f.cv.at;
  if (at === "face") tmp.aim.copy(tmp.face);
  else mirror(at === "head" ? head.localToWorld(tmp.aim.set(0, 0.22, 0)) : (at === "chest" ? chest : hips).getWorldPosition(tmp.aim));
  // The body's up (feet to head), mirrored in the sea.
  head.getWorldPosition(_p); f.you!.getWorldPosition(_q);
  tmp.up.subVectors(_p, _q).normalize();
  mirror(tmp.up);
  const C = f.cv, ce = Math.cos(C.elevation);
  tmp.eye.set(tmp.aim.x + C.dist * ce * Math.cos(C.azimuth), tmp.aim.y + C.dist * Math.sin(C.elevation), tmp.aim.z + C.dist * ce * Math.sin(C.azimuth));
  return true;
}

/**
 * One frame of the boat scene, module scope (the react compiler forbids writing through hook values): the swell, where
 * you and Bram are, the camera's move from aboard to over your shoulder, the mirror camera, the uniforms; then the
 * mirror pass, the frame and the composite.
 */
function drawReflection(f: Frame, dt: number) {
  const { gl, scene, gpu, tmp, size } = f, cam = f.camera, a = arrivalRun.current;
  const t = (f.clock.current += dt), now = performance.now();
  const phase = a?.phase ?? "creator", since = a ? (now - a.at) / 1000 : 10;
  // The lean: aboard you are laid down looking up at Bram; near the end you come up onto your knees and lean out.
  const lean = phase === "aboard" ? smooth(LEAN_AT, ARRIVAL_TIMES.aboard, since) : 1;
  const clarity = a ? clarityAt(a, now) : 1;
  // The boat rides a gentle swell; everything aboard rides with it.
  const bob = Math.sin(t * 0.9) * 0.025, roll = Math.sin(t * 0.7 + 1) * 0.022, pitch = Math.sin(t * 0.55) * 0.015;
  f.boat?.position.set(0, -BOAT.draft + bob, 0);
  f.boat?.rotation.set(pitch, 0, roll);
  const st = HER ? STAGES[STAGE] : null;
  if (f.you) {
    const Y0 = st ? st.poses?.[f.framing] ?? st.you : SET.you;
    f.you.position.set(Y0.x, Y0.y + bob, Y0.z);
    f.you.rotation.set(0, 0, Y0.lean * lean);
    f.you.visible = lean > 0.25;
  }
  f.youMotion.pose = st ? (st.poses?.[f.framing] ?? st.you).pose : SET.you.crouch ? "CrouchIdle" : "Idle";
  f.bram?.position.set(SET.bram.x, SET.bram.y + bob, SET.bram.z);
  // Bram watches you, and looks out at the water with you once you lean over.
  f.bramMotion.yaw = THREE.MathUtils.lerp(SET.bram.yaw, -Math.PI / 2 - 0.2, lean);
  // The camera: aboard, your eyes on him; then up behind you, down at your reflection, turned so it reads upright.
  const A = SET.aboard, C = SET.creator, k = smooth(0, 1, lean);
  const her = st && f.youNow ? herView(f, st.views[f.framing], dt, tmp) : false;
  if (!her) creatorView(C, tmp);
  tmp.a.set(...A.pos).lerp(tmp.eye, k);
  tmp.a.y += bob + Math.sin(t * 0.8) * 0.01;
  cam.position.copy(tmp.a);
  lookQuat(tmp.a, tmp.b.set(...A.look), Y, A.roll, tmp.qa);
  lookQuat(tmp.a, tmp.aim, tmp.up, her ? f.cv.roll : C.roll, tmp.qc);
  cam.quaternion.slerpQuaternions(tmp.qa, tmp.qc, k);
  cam.rotateZ(roll * 0.5);
  cam.fov = THREE.MathUtils.lerp(A.fov, her ? f.cv.fov : C.fov, k);
  // Framed in the scene's part of the canvas as the panels come in (the whole canvas aboard): the lens's frame is that
  // part (its size and shape, a phone's square or a desktop's two-thirds), and the canvas a window round it.
  const v = f.view.current, W = size.width, H = size.height;
  const fw = v ? W + (v.w - W) * k : W, fh = v ? H + (v.h - H) * k : H, ox = v ? -v.x * k : 0, oy = v ? -v.y * k : 0;
  cam.aspect = fw / fh;
  cam.setViewOffset(fw, fh, ox, oy, W, H);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  // The mirror: the camera reflected in the sea (y 0), drawing only what is above it (lib/game/arrival/reflectionPasses.ts).
  mirrorCamera(cam, gpu.mirror, gpu.texMatrix);

  // Uniforms: time, the waves, how clear you are, where your face's reflection is on screen.
  const w = gpu.water.uniforms;
  w.uTime.value = t; w.uClarity.value = clarity; w.uCam.value.copy(cam.position);
  w.uBlur.value = (1 - clarity) * 1.0;
  const starts = w.uWaveT.value as number[], list = f.waves.current, W0 = SET.wave;
  for (let i = 0; i < WAVE_MAX; i++) starts[i] = list[list.length - 1 - i] ?? -1;
  // The waves run past where your face's reflection is on the water: where the camera's ray to it crosses the sea.
  if (her) {
    const cy = cam.position.y, k1 = cy / (cy - tmp.face.y);
    w.uWaveAt.value.set(cam.position.x + (tmp.face.x - cam.position.x) * k1, cam.position.z + (tmp.face.z - cam.position.z) * k1);
  } else {
    const lean1 = SET.you.lean, fy = SET.you.y + FACE_UP * Math.cos(lean1), cy = cam.position.y, k1 = cy / (cy + fy);
    w.uWaveAt.value.set(cam.position.x + (SET.you.x - FACE_UP * Math.sin(lean1) - cam.position.x) * k1, cam.position.z + (SET.you.z - cam.position.z) * k1);
  }
  w.uWaveDir.value.set(Math.cos(W0.heading), Math.sin(W0.heading));
  w.uWaveRun.value.set(W0.speed, W0.lead, W0.height, W0.exit);
  // A change being swept in (the old look still there): the latest wave carries it.
  const sweep = f.sweep && !!f.youOld;
  if (sweep && !gpu.reflOld) {
    const opts = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter } as const;
    gpu.reflOld = new THREE.WebGLRenderTarget(gpu.refl.width, gpu.refl.height, opts);
    gpu.frameNew = new THREE.WebGLRenderTarget(gpu.frame.width, gpu.frame.height, { ...opts, samples: 4 });
    w.tReflOld.value = gpu.reflOld.texture;
    gpu.composite.uniforms.tSceneNew.value = gpu.frameNew.texture;
  }
  const sweptAt = list[list.length - 1] ?? -1;
  w.uSweepT.value = sweep ? sweptAt : -1;
  const c = gpu.composite.uniforms;
  // Over the side, the old you fades into the new one while the wave's crest crosses your reflection.
  const beats = waveBeats();
  c.uDissolve.value = sweep ? Math.max(1e-3, smooth(beats.ride, beats.done, t - sweptAt)) : 0;
  c.uLod.value = (1 - clarity) * 5.2;
  c.uWash.value = (1 - clarity) * 0.8;
  c.uFocusOn.value = lean;
  c.uRes.value.set(gpu.frame.width, gpu.frame.height);
  // Your reflection, face and shirt (the creator's aim), on screen: the blur keeps off it.
  tmp.head.copy(tmp.aim).project(cam);
  c.uFocus.value.set(tmp.head.x * 0.5 + 0.5, tmp.head.y * 0.5 + 0.5);
  c.uFocusR.value.set(0.3 * Math.min(1, H / W), 0.3);

  // The mirror pass and the frame, of the one scene: the you over the side and the you in the water are the same character
  // (and the old look's too while a wave sweeps a change in).
  if (!sweep && f.youOld) f.youOld.visible = false;
  // Both yous hold the one pose (their idles can drift apart), so the fade changes the look and nothing else.
  if (sweep && f.youNow && f.youOld) {
    const from = bonesOf(f.youNow), to = bonesOf(f.youOld);
    if (from && to && from.length === to.length) to.forEach((b, i) => { b.position.copy(from[i].position); b.quaternion.copy(from[i].quaternion); b.scale.copy(from[i].scale); });
  }
  renderReflection(gl, scene, f.water, cam, gpu.mirror, gpu, gpu.clip, { now: f.youNow, old: sweep ? f.youOld : null });
  gl.setRenderTarget(null);
  gl.render(gpu.post, gpu.postCam);
}

export default function ReflectionScene({ look, before, waves, clock, view, framing = "upper" }: {
  /** How the category being changed frames you (her body: STAGES). */
  framing?: Framing;
  /** The look the water shows behind the latest wave's crest. */
  look: CharacterLook;
  /** While a wave sweeps `look` in: the look it replaces, still shown ahead of the crest and over the side. */
  before: CharacterLook | null;
  /** When each rolling wave set off (s, `clock`), oldest first. */
  waves: React.RefObject<number[]>;
  /** This canvas's clock (s), shared with the waves' start times. */
  clock: React.RefObject<number>;
  /**
   * The part of the canvas the scene shows in once the panels are in (px, from the top left): the creator's framing is
   * centred there (the panel covers the rest), aboard the whole canvas. Null: the whole canvas.
   */
  view: React.RefObject<{ x: number; y: number; w: number; h: number } | null>;
}) {
  const { gl, scene, camera, size } = useThree();
  const { scene: boatGltf } = useGLTF(BOAT.url);
  const boat = useMemo(() => prepareModel(boatGltf, BOAT.url, undefined, "solid"), [boatGltf]);
  useEffect(() => () => disposeModelMaterials(boat), [boat]);
  const you = useRef<THREE.Group>(null), youNow = useRef<THREE.Group>(null), youOld = useRef<THREE.Group>(null), bram = useRef<THREE.Group>(null), boatGroup = useRef<THREE.Group>(null);
  const youMotion = useRef<CharacterMotion>({ speed: 0, yaw: -Math.PI / 2, lift: 0, pose: "CrouchIdle", play: null });
  const bramMotion = useRef<CharacterMotion>({ speed: 0, yaw: SET.bram.yaw, lift: 0, pose: "Idle", play: null });

  // The two targets: the mirror (its own camera's view of the world above the sea) and the frame (with mips, for the blur).
  const gpu = useMemo(() => makeGpu(), []);
  useEffect(() => () => disposeGpu(gpu), [gpu]);
  useEffect(() => resizeGpu(gpu, size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio()), [gpu, size, gl]);
  const waterMesh = useRef<THREE.Mesh>(null);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(), head: new THREE.Vector3(), eye: new THREE.Vector3(),
    aim: new THREE.Vector3(), face: new THREE.Vector3(), qa: new THREE.Quaternion(), qc: new THREE.Quaternion() }), []);
  const cv = useRef<View>({ ...STAGES[STAGE].views[framing] });
  // Takes over the canvas's rendering (priority 1): the mirror, the frame, the composite. The thumbnail baker (priority 0) reads back before it.
  useFrame((_, raw) => drawReflection({ gl, scene, camera: camera as THREE.PerspectiveCamera, size, gpu, tmp, clock, waves, view, you: you.current, youNow: youNow.current, youOld: youOld.current, sweep: !!before, bram: bram.current,
    boat: boatGroup.current, water: waterMesh.current, youMotion: youMotion.current, bramMotion: bramMotion.current, framing, cv: cv.current }, Math.min(raw, 0.1)), 1);

  return <>
    <hemisphereLight args={["#fff2dc", "#7f9c9a", 1.05]} />
    <directionalLight position={[6, 4.5, 7]} intensity={2.3} color="#ffe6bf" />
    <directionalLight position={[-5, 3, -4]} intensity={0.5} color="#cfe0ee" />
    {/* The light off the water onto a face leaning over it: what lets the reflection read. */}
    <directionalLight position={[-1.5, -4, 0.5]} intensity={1.6} color="#f3ead8" />
    <mesh material={gpu.sky} renderOrder={-10}><sphereGeometry args={[80, 32, 16]} /></mesh>
    <mesh ref={waterMesh} material={gpu.water} rotation-x={-Math.PI / 2}><planeGeometry args={[160, 160, 1, 1]} /></mesh>
    <group ref={boatGroup}><primitive object={boat} scale={BOAT.scale} /></group>
    <group ref={bram}><Suspense fallback={null}><Character look={BRAM_LOOK} motion={bramMotion} lod={false} faceSize={1024} /></Suspense></group>
    <group ref={you}>
      {/* The old look's you is always there (hidden but between waves), so it is dressed and its idle in step with the new
          one's the moment a wave sweeps a change in: both mount together, one boundary. */}
      <Suspense fallback={null}>
        {HER ? <>
          <group ref={youNow}><CreatorBody look={look} motion={youMotion} build={HER} /></group>
          <group ref={youOld} visible={false}><CreatorBody look={before ?? look} motion={youMotion} build={HER} /></group>
        </> : <>
          <group ref={youNow}><Character look={look} motion={youMotion} lod={false} faceSize={1024} /></group>
          <group ref={youOld} visible={false}><Character look={before ?? look} motion={youMotion} lod={false} faceSize={1024} /></group>
        </>}
      </Suspense>
    </group>
    <ThumbBaker />
  </>;
}
