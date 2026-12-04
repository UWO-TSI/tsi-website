"use client";

/**
 * The one runtime character (character-in-engine deliverables 1-2): the v6
 * rig and body with the hand-modeled v7 head, the catalogue parts a look
 * wears, the animated painted face (avatar v7: blinks, a talking mouth and
 * expressions as shader uniforms), and the clip state machine. Player, residents, applicants, the creator and the
 * wardrobe all render through this. Visual only: callers own movement and
 * write speed/yaw/pose/one-shots into `motion`.
 */
import { Suspense, useDeferredValue, useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { gltfsOf } from "@/lib/game/gltfsOf";
import type { WeaponPaint } from "@/lib/game/combat/primitives";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { BASE_URL, COLOUR_ATLAS_URL, DESIGN_ATLAS_URL, DESIGNS, designUse, FACE_ATLAS_URLS, FACE_ATLAS2_URLS, PART_BY_ID, LOD_SKIN_URL, PALETTE, CLIP_BY_NAME, VERBS_URL, bodyKey, resolveParts, usesFacePage2, type CharacterLook, type ResolvedPart } from "@/lib/game/character/look";
import { characterLod, createLodState, detailSituation, drawnHeight, mixerStep, type DetailSituation } from "@/lib/game/character/lod";
import { isDetailFocus } from "@/lib/game/character/detailFocus";
import { readPhoto } from "@/lib/game/photoMode";
import { orbit } from "@/lib/game/orbitCamera";
import { beatRate } from "@/lib/game/danceSync";
import { quality } from "@/lib/game/perf/governor";
import { FaceAnimator, faceSlots, poseKey } from "@/lib/game/character/face";
import { createFaceMaterial, loadFacePage, MATTE, prepareFaceAtlas, type FaceMaterial } from "@/lib/game/character/faceMaterial";
import { isVbClip } from "@/lib/game/volleyball/clips";
import { ATTACK_CLIP, WEAPON_HAND, brakeFoot, contactCrossed, contactsOf, crossfade, holdLayer, isLoop, layerTrack, layerWeight, matchPhase, resolveClip, startRate, stopFrom, tempo, verbInfo, type CharacterMotion, type ClipName, type HerGaits, type Layer } from "@/lib/game/character/clips";
import { DESIGN_U, materialName, mergeLook, refCache, skinnedPrimitives, type PieceCut } from "@/lib/game/character/rig";
import type { WeaponGrip, WeaponKind } from "@/lib/game/combat/contract";
import { tagLookClasses } from "@/lib/game/modelMaterials";
import { heldTemplate } from "@/lib/game/character/heldMesh";
import { heldScale } from "@/lib/game/tools";
import { addContact } from "../ContactShadows";
import { addGrassBender } from "@/lib/game/grassBenders";
import { frameStats } from "@/lib/game/perf/frameStats";
import { createHairAtlas } from "@/lib/game/character/hairAtlas";
import { MOVE_TUNING } from "@/lib/game/movement/sim";
import { strafeClip, strafeSector, type Sector } from "@/lib/game/movement/strafe";
import FishingRig from "./FishingRig";
import LanternGlow, { LANTERN_URL } from "./LanternGlow";
import RodAura, { rodFxUrl } from "./RodAura";

export type { CharacterMotion, ClipName } from "@/lib/game/character/clips";
/** v6 is 1.045 m tall; at 1.3 a character stands ~1.36 world units, a little over one tile (ACNH). */
export const CHARACTER_SCALE = 1.3;
export const CHARACTER_HEIGHT = 1.045 * CHARACTER_SCALE;
/** A character's contact shadow: about its shoulders' width, its height for the Light tier's sun shadow. */
const CONTACT = { cx: 0, cz: 0, rx: 0.4, rz: 0.34, height: CHARACTER_HEIGHT, strength: 1 };

type Gltf = { scene: THREE.Object3D; animations: THREE.AnimationClip[] };
// Double-sided: clothes, hoods and capes are open shells whose insides show (hair and hats are closed solids, whose
// tucked undersides stay behind the head). The shadow pass keeps back faces only, as for a front-sided material.
export const BODY_MATERIAL = new THREE.MeshPhysicalMaterial({ name: "CharacterBody", vertexColors: true, ...MATTE, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
/**
 * Mapped hairstyles, round 2 (David, 2026-10-17: "you really messed up the hair"): one shared atlas of every hairstyle's
 * own source texture (art/characters/hair/import_hair.py natural_map), drawn as Roblox draws it: its colours, its strands,
 * matte with a soft gloss. A colour the member picks moves the texture's median onto it in OKLab, lightness too (round 3),
 * each texel keeping its light and dark around it (hairColour.ts; rig.ts `hairA`, `hairB`, `hairL`); the alpha names the texel's channel (1 the hair's colour, 2/3 a
 * two-colour hair's second, 1/3 fixed: a cap or visor). Loaded the first time a mapped style is worn (sRGB: it reads back
 * linear), the world's half-size copy (HAIR_MAPS_URLS) unless a creator-sized face asks for the full one, which goes
 * again with the last such face (lib/game/character/hairAtlas.ts); until then a white texel (the under-cap's tint alone).
 */
export const HAIR = createHairAtlas();
const HAIR_ATLAS = HAIR.uniform;
/**
 * Wardrobe batch 2: the fixed-colour atlas (art/characters/colour_atlas.py). David's Roblox accessories and #22's hat keep
 * their own textures: a vertex whose u is 2 or more takes the texel at (u - 2, v), as drawn, never tinted. Loaded the
 * first time a look wears one (a white texel until then), sRGB, so it reads back linear.
 */
/** An atlas loaded the first time a look needs it (a texel that changes nothing until then), sRGB, so it reads back linear. */
function lazyAtlas(url: string, blank: number[]) {
  const uniform: { value: THREE.Texture } = { value: new THREE.DataTexture(new Uint8Array(blank), 1, 1) };
  uniform.value.needsUpdate = true;
  let loading = false;
  return {
    uniform,
    ensure() {
      if (loading) return;
      loading = true;
      new THREE.TextureLoader().load(url, tex => {
        tex.flipY = false;                       // glTF UVs (top-left origin)
        tex.colorSpace = THREE.SRGBColorSpace;   // colour: decoded to linear on sampling
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        uniform.value = tex;
      });
    },
  };
}
export const COLOUR = lazyAtlas(COLOUR_ATLAS_URL, [255, 255, 255, 255]);
/** clothing-v2: the design atlas (look.ts DESIGNS): a garment vertex whose u is DESIGN_U or more paints the texel at
 * (u - DESIGN_U, v) over its tint by the texel's alpha; until it loads, a clear texel (the tint alone). */
const DESIGN = lazyAtlas(DESIGN_ATLAS_URL, [0, 0, 0, 0]);
/** Row 314: the hair's soft gloss (David: "matte with subtle gloss"): its roughness, F0 and grazing reflectance. Round 3
 * (David: "why does it fade off"): grazing reflectance 0.45 -> 0.2, which had washed a light hair's edge-on strands white. */
const HAIR_GLOSS = { roughness: 0.5, f0: 0.035, f90: 0.2 };
/** Linear sRGB to OKLab and back (hairColour.ts has the same), and a channel's shift: ab' = [p -q; q p] ab + o tent(L). */
const HAIR_SHIFT = /* glsl */ `
vec3 toOklab(vec3 c) {
  vec3 lms = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  lms = pow(max(lms, vec3(0.0)), vec3(1.0 / 3.0));
  return vec3(dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)), dot(lms, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
    dot(lms, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fromOklab(vec3 o) {
  vec3 lms = vec3(dot(o, vec3(1.0, 0.3963377774, 0.2158037573)), dot(o, vec3(1.0, -0.1055613458, -0.0638541728)),
    dot(o, vec3(1.0, -0.0894841775, -1.2914855480)));
  lms = lms * lms * lms;
  return vec3(dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)), dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010)));
}
vec3 shiftHair(vec3 c, vec4 s, float l, vec2 lift) {
  if (s == vec4(1.0, 0.0, 0.0, 0.0) && lift == vec2(1.0, 0.0)) return c;   // the style's own colour: the texel as drawn
  vec3 o = toOklab(c);
  float L = clamp(lift.x * o.x + lift.y, 0.0, 1.0);       // round 3: the picked colour's lightness, the texel's light and dark around it
  float tent = clamp(min(L / l, (1.0 - L) / (1.0 - l)), 0.0, 1.0);
  vec2 ab = vec2(s.x * o.y - s.y * o.z, s.y * o.y + s.x * o.z) + s.zw * tent;
  return clamp(fromOklab(vec3(L, ab)), 0.0, 1.0);
}`;
BODY_MATERIAL.onBeforeCompile = shader => {
  shader.uniforms.uHairAtlas = HAIR_ATLAS;
  shader.uniforms.uColourAtlas = COLOUR.uniform;
  shader.uniforms.uDesignAtlas = DESIGN.uniform;
  shader.vertexShader = shader.vertexShader
    .replace("#include <uv_pars_vertex>", "#include <uv_pars_vertex>\nattribute vec3 hairMap;\nattribute vec4 hairA;\nattribute vec4 hairB;\nvarying vec2 vHairUv;\nvarying vec3 vHairMap;\nvarying vec4 vHairA;\nvarying vec4 vHairB;\nattribute vec4 hairL;\nvarying vec4 vHairL;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvHairUv = uv;\nvHairMap = hairMap;\nvHairA = hairA;\nvHairB = hairB;\nvHairL = hairL;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <uv_pars_fragment>", `#include <uv_pars_fragment>\nuniform sampler2D uHairAtlas;\nuniform sampler2D uColourAtlas;\nuniform sampler2D uDesignAtlas;\nvarying vec2 vHairUv;\nvarying vec3 vHairMap;\nvarying vec4 vHairA;\nvarying vec4 vHairB;\nvarying vec4 vHairL;\n${HAIR_SHIFT}`)
    // in place of the vertex colour's multiply: u < 0, the under-cap (no texture: its COLOR_0 and the tint, the texture's
    // median shifted as the texture is) and every other surface take the vertex colour; a mapped hairstyle takes its texel,
    // each channel shifted on its own (round 2), the fixed one as drawn.
    // wardrobe batch 2: u >= 2 is a texel of the fixed-colour atlas, drawn as it is (a Roblox accessory, #22's hat)
    // clothing-v2: u >= DESIGN_U is a garment's design, painted over the tint (vColor) by its alpha, in the vertex's shade
    .replace("#include <color_fragment>", `#ifdef USE_COLOR
    if (vHairUv.x > ${(DESIGN_U - 0.5).toFixed(1)}) {
      vec4 d = texture2D(uDesignAtlas, vec2(vHairUv.x - ${DESIGN_U.toFixed(1)}, vHairUv.y));
      diffuseColor.rgb *= mix(vColor, d.rgb * vHairMap.y, d.a);
    } else if (vHairUv.x > 1.5) {
      diffuseColor.rgb *= texture2D(uColourAtlas, vec2(vHairUv.x - 2.0, vHairUv.y)).rgb;
    } else if (vHairMap.x > 0.5 && vHairUv.x >= 0.0) {
      vec4 t = texture2D(uHairAtlas, vHairUv);
      float wa = clamp((t.a - 0.6667) * 3.0, 0.0, 1.0), wf = clamp((0.6667 - t.a) * 3.0, 0.0, 1.0), wb = 1.0 - wa - wf;
      vec3 c = t.rgb * wf;
      if (wa > 0.0) c += shiftHair(t.rgb, vHairA, vHairMap.y, vHairL.xy) * wa;
      if (wb > 0.0) c += shiftHair(t.rgb, vHairB, vHairMap.z, vHairL.zw) * wb;
      diffuseColor.rgb *= c;
    } else {
      diffuseColor.rgb *= vColor;
    }
    #endif`)
    // row 314: a soft, subtle gloss on the hair alone (the body stays matte): rougher than skin's would be, a faint F0
    .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
    if (vHairMap.x > 0.5 && vHairUv.x >= 0.0 && vHairUv.x < 1.5) {
      material.roughness = ${HAIR_GLOSS.roughness.toFixed(2)};
      material.specularColor = vec3(${HAIR_GLOSS.f0.toFixed(3)});
      material.specularColorBlended = material.specularColor;
      material.specularF90 = ${HAIR_GLOSS.f90.toFixed(2)};
    }`);
};
BODY_MATERIAL.customProgramCacheKey = () => "character-body-hairmap-v8";
const bodies = refCache<THREE.BufferGeometry>();

/** A dash's afterimage (specs/movement-feel.md): how long it lasts and how strong it starts. Faint, short, matte. */
const GHOST = { life: 0.2, opacity: 0.17, rise: 0.04 };
/**
 * A frozen copy of the pose: the body and face drawn again with the bone matrices of one frame. The skeleton never
 * updates (its matrices are copied in); attached binding cancels the mesh's own transform, so it stays where it was.
 *
 * It never films over the character, even dashing away from the camera with the afterimage between the two: it
 * blends in the opaque pass (custom blending, no depth written) after the world (render order 1) and before the
 * character that leaves it (`GHOST_ORDER` + 1), so the character draws over it wherever they overlap.
 */
const GHOST_ORDER = 1;
const ghostM = new THREE.Matrix4(), toLocal = new THREE.Matrix4();
class Ghost {
  readonly skeleton: THREE.Skeleton;
  readonly meshes: THREE.SkinnedMesh[];
  readonly material = new THREE.MeshLambertMaterial({ color: "#dfe8f1", emissive: "#8ea3b8", emissiveIntensity: 0.18, transparent: false, blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, opacity: 0, depthWrite: false });
  age = GHOST.life;
  /** Frames left to draw it unseen (opacity 0) so its shader compiles before the first dash. */
  private warm = 1;
  constructor(live: THREE.Skeleton, bindMatrix: THREE.Matrix4, parent: THREE.Object3D, geometries: THREE.BufferGeometry[]) {
    this.skeleton = new THREE.Skeleton(live.bones, live.boneInverses);
    this.skeleton.update = () => {};
    this.meshes = geometries.map(geometry => {
      const m = new THREE.SkinnedMesh(geometry, this.material);
      m.bind(this.skeleton, bindMatrix);
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = GHOST_ORDER;
      parent.add(m);
      return m;
    });
  }
  /** `world`: the live body's world matrix (its bone matrices are relative to it, Puppet.uploadPose); the afterimage keeps them in the world. */
  snap(live: THREE.Skeleton, geometries: THREE.BufferGeometry[], world: THREE.Matrix4) {
    if (!live.boneMatrices || !this.skeleton.boneMatrices) return;
    for (let i = 0; i < live.bones.length; i++) ghostM.fromArray(live.boneMatrices, i * 16).premultiply(world).toArray(this.skeleton.boneMatrices, i * 16);
    if (this.skeleton.boneTexture) this.skeleton.boneTexture.needsUpdate = true;
    geometries.forEach((g, i) => { this.meshes[i].geometry = g; });
    this.age = 0;
  }
  update(delta: number) {
    this.age += delta;
    // Eases in while you leave it (so it never films over you), then fades.
    const k = Math.max(0, 1 - this.age / GHOST.life), inn = Math.min(1, this.age / GHOST.rise);
    this.material.opacity = GHOST.opacity * inn * k * k;
    for (const m of this.meshes) m.visible = k > 0 || this.warm > 0;
    if (this.warm > 0) this.warm--;
  }
  dispose() { this.material.dispose(); this.skeleton.boneTexture?.dispose(); for (const m of this.meshes) m.removeFromParent(); }
}

/** A vertex skinned for a raycast, in the mesh's own space (the bones' world pose, less where the mesh is now). */
function localBoneTransform(this: THREE.SkinnedMesh, index: number, target: THREE.Vector3) {
  THREE.SkinnedMesh.prototype.applyBoneTransform.call(this, index, target);
  return target.applyMatrix4(toLocal.copy(this.matrixWorld).invert());
}

/**
 * What a look merges (rig.ts mergeLook): the base's skin in the look's skin colour, then each part but its print. A hat
 * leaves out the hair it wins over (round 2: a covering hat's crown, a visor's band), the hood the head it hides
 * (hidden_cut.py's marks, rig.ts cutIndex), each garment the body skin it covers (clothing-v2, hidden_cut.py bodycut's marks);
 * a garment's design paints its main cloth.
 */
function lookPieces(look: CharacterLook, parts: ResolvedPart[], base: THREE.Object3D, scenes: THREE.Object3D[]) {
  const hat = parts.map(p => PART_BY_ID.get(p.id)).find(p => p?.hatCut !== undefined);
  const hooded = parts.some(p => PART_BY_ID.get(p.id)?.coversHead);
  const skinCuts: PieceCut[] = hooded ? [{ name: "_HOODCUT", bit: 0 }] : [];
  for (const p of parts) { const bit = PART_BY_ID.get(p.id)?.bodyCut; if (bit !== undefined) skinCuts.push({ name: "_BODYCUT", bit }); }
  return [{ root: base, tints: { M_Skin: PALETTE.skin[look.skin] }, keep: (m: string) => m === "M_Skin", cuts: skinCuts },
    ...parts.map((p, i) => ({ root: scenes[i], tints: p.tints, map: p.map, fit: p.fit,
      cuts: hat && PART_BY_ID.get(p.id)?.full ? [{ name: "_HATCUT", bit: hat.hatCut! }] : [],
      design: p.design === null ? null : { use: designUse(p.design), materials: DESIGNS.materials } }))];
}

/** A clip only some bodies have, and what the others play for it (her body's Trophy, shouldered tool and downward net swing; today's holds the catch up, and its tool hold). */
const STAND_IN: Partial<Record<ClipName, ClipName>> = { Trophy: "HoldUp", HoldShoulder: "HoldTool", ReelLose: "Reel", NetDown: "Net" };
/**
 * Her body's tool chains (lane body-2m page 6 round 4; David: "if youre shoveling you should continue to shovel", "should
 * keep striking and not put on shoulder between strike"): each work clip ends in her working stance; a dig or strike asked
 * for again goes on from that stance (`again`, which starts and ends there), and the tool goes back on her shoulder (`end`)
 * only once no other is asked for. Only a rig with the chain's clips (her clip file) chains; today's body plays each whole.
 */
const CHAINS: Partial<Record<ClipName, { again: ClipName; end: ClipName }>> = {
  Dig: { again: "DigAgain", end: "DigEnd" }, DigAgain: { again: "DigAgain", end: "DigEnd" },
  Strike: { again: "StrikeAgain", end: "StrikeEnd" }, StrikeAgain: { again: "StrikeAgain", end: "StrikeEnd" },
};
/** How far into the put-away (s) a dig or strike asked for still goes on from the stance (the put-away has barely left it). */
const CHAIN_CATCH = 0.2;
/**
 * A character's clips and what it holds, shared by today's body (Puppet) and the model body (ModelBody.tsx): the mixer
 * driven by the clip state machine (clips.ts), the arm hold and the upper-body one-shot laid over it, held items in the
 * hand sockets.
 */
export class ClipRig {
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips: Map<string, THREE.AnimationClip>;
  /** What a verb clip plays until the verb library has loaded (the legacy attack clip for the weapon in hand). */
  fallback: ClipName = "AttackMelee";
  /**
   * Eased crossfades (her body, ModelBody; David 2026-11-28: "transition between movements should feed sooth"): each
   * change blends over its crossfade time this many times as long, on a smoothstep, from whatever was showing, the
   * weights summing to one. Null: three's linear crossFadeTo (today's body).
   */
  fadeK: number | null = null;
  /**
   * Her gaits' ground speed at rate 1 (m/s; ModelBody, from HerLoco's `L.stride`): a clip here plays at speed / stride,
   * so a planted foot moves back exactly as fast as she moves on (page 3 mark: "walking speed should match the actual
   * speed"). Null: clips.ts tempo (today's body).
   */
  strides: Partial<Record<ClipName, number>> | null = null;
  /** Her gait speeds (ModelBody): three gaits by speed, the start built to her jog and the stop authored from it. Null: today's two gaits. */
  gaits: HerGaits | null = null;
  /** Her sprint start or stop playing (ModelBody; today's body has neither clip, so it blends as before), and the speed a frame ago. */
  private transit: ClipName | null = null;
  private sector: Sector = "F";
  private lastSpeed = 0;
  /** Eased crossfades: the clips fading out (each from its weight at the change), and the fade's clock and length. */
  private fading: { a: THREE.AnimationAction; w0: number }[] = [];
  private fadeT = 0;
  private fadeD = 0;
  private action: THREE.AnimationAction | null = null;
  private clip: ClipName | null = null;
  /** Her body: the clip each action plays (the hold is laid per clip in the mix), and each clip's twin (`play`). */
  private readonly names = new Map<THREE.AnimationAction, ClipName>();
  private readonly twins = new Map<THREE.AnimationClip, THREE.AnimationClip>();
  private oneShot: ClipName | null = null;
  private oneShotRate = 1;
  /** Her body: the next dig or strike of a chain, asked for while one is still at work (it starts when that one reaches her stance). */
  private queued: ClipName | null = null;
  /** The upper-body one-shot (`motion.upper`): its clip, clock and timing scale; laid over the spine up after the mixer. */
  private upperClip: ClipName | null = null;
  private upperT = 0;
  private upperRate = 1;
  /** The arm hold laid over locomotion (specs/game-ui.md §2): its clip (kept while it eases out) and weight. */
  private holdClip: ClipName | null = null;
  private holdShown: ClipName | null = null;
  private holdW = 0;
  private holdT = 0;
  /** A clip's tracks on one overlay layer's bones, sampled live (the arm holds, the upper-body one-shot). */
  private readonly layerTracks = new Map<string, { bone: THREE.Bone; at: THREE.Interpolant }[]>();
  /** Held items put away: they shrink into the hand before they go (never a pop). */
  private readonly retiring: { model: THREE.Object3D; t: number; from: number }[] = [];

  constructor(readonly root: THREE.Object3D, animations: THREE.AnimationClip[], protected readonly bones: THREE.Bone[], readonly sockets: Record<"R" | "L" | "Back", THREE.Object3D>) {
    this.mixer = new THREE.AnimationMixer(root);
    this.clips = new Map(animations.map(c => [c.name, c]));
  }

  /** The weapon takes its attack grip while an attack clip or a verb plays, on the body or the upper body. */
  get attacking() { return !!this.clip?.startsWith("Attack") || !!(this.clip && verbInfo(this.clip)) || !!this.upperClip; }

  /** The verb library's clips (Character `verbs`), merged in when its GLB arrives. */
  addClips(list: THREE.AnimationClip[]) {
    for (const c of list) this.clips.set(c.name, c);
    // A clip asked for before its file arrived has been showing Idle (or the fallback attack) under its name: play it now.
    if (this.clip && this.action && this.action.getClip().name !== this.clipFor(this.clip)?.name) this.play(this.clip);
  }
  /** A clip, or for a verb not loaded yet the fallback attack clip. */
  private clipFor(name: ClipName) { return this.clips.get(name) ?? (STAND_IN[name] && this.clips.get(STAND_IN[name])) ?? (verbInfo(name) && !name.startsWith("HoldIdle_") ? this.clips.get(this.fallback) : undefined); }
  /** The clip showing now (a held item picks its grip and whether it shows from it). */
  get current() { return this.clip; }
  /** How far through its loop this clip's action is (0 to 1), or -1 when it has no running action. */
  phaseOf(name: ClipName): number {
    const c = this.clipFor(name);
    const a = c && this.mixer.existingAction(c);
    return a && a.isRunning() && c.duration > 0 ? (a.time % c.duration) / c.duration : -1;
  }
  /** How much of this clip is blending in right now (0 when it has no action or is not running). */
  weightOf(name: ClipName): number {
    const c = this.clipFor(name);
    if (!c) return 0;
    const a = this.mixer.existingAction(c);
    return a && a.isRunning() ? a.getEffectiveWeight() : 0;
  }

  /** A clip's tracks on a layer's bones (clips.ts LAYER_BONES), sampled live: a tool's hold the right arm, two-handed holds both, the upper body the spine up. */
  private tracks(clip: THREE.AnimationClip, layer: Layer) {
    const key = `${clip.name}|${layer}`;
    let list = this.layerTracks.get(key);
    if (list) return list;
    list = clip.tracks.filter(t => layerTrack(layer, t.name)).flatMap(t => {
      const bone = this.bones.find(b => b.name === t.name.slice(0, t.name.indexOf(".")));
      return bone ? [{ bone, at: new THREE.QuaternionLinearInterpolant(t.times, t.values, 4, new Float32Array(4)) }] : [];
    });
    this.layerTracks.set(key, list);
    return list;
  }

  /**
   * Lay the hold over the arms (after the mixer): on while walking, running, idling or in the air; off in an action, a
   * seat or a slide. A held tool's hold wins over the one asked for (`motion.hold`, a grip's HoldIdle in the ruins).
   */
  private hold(delta: number, want: ClipName, asked: ClipName | null) {
    // A hold this body lacks plays its stand-in (today's body: HoldShoulder as HoldTool), as clipFor does.
    const ask = this.holdClip ?? asked, name = ask && !this.clips.has(ask) ? STAND_IN[ask] ?? ask : ask;
    if (name && this.clips.has(name)) this.holdShown = name;
    if (this.fadeK !== null) { this.holdMixed(delta, name); return; }
    const on = !!name && HOLD_OVER.has(want) && !this.oneShot && !this.upperClip;
    this.holdW += ((on ? 1 : 0) - this.holdW) * (1 - Math.exp(-14 * delta));
    if (this.holdW < 0.002 || !this.holdShown) return;
    const clip = this.clips.get(this.holdShown);
    if (!clip) return;
    this.holdT = (this.holdT + delta) % clip.duration;
    for (const { bone, at } of this.tracks(clip, holdLayer(this.holdShown))) bone.quaternion.slerp(holdQ.fromArray(at.evaluate(this.holdT)), this.holdW);
  }

  /**
   * Her body (lane body-2m page 6, "make sure stringing the animation looks good"): the hold laid per clip in the mix.
   * Each clip showing lays the hold over its own arm if the hold goes over it (Idle, Walk), keeps its own arm if not (a
   * dig, a seat), each at its crossfade weight. A tool's one-shot starts and ends in the hold (the shovel off the
   * shoulder and back), so walking or idling into it, out of it and into the next one hands over with no dip toward
   * the idle's hanging arm. Taking a tool out or putting it away still eases over.
   */
  private holdMixed(delta: number, name: ClipName | null) {
    this.holdW += ((name && !this.upperClip ? 1 : 0) - this.holdW) * (1 - Math.exp(-14 * delta));
    const hold = this.holdShown && this.clips.get(this.holdShown);
    if (this.holdW < 0.002 || !hold || !this.action) return;
    this.holdT = (this.holdT + delta) % hold.duration;
    const layer = holdLayer(this.holdShown!);
    for (const { bone, at } of this.tracks(hold, layer)) {
      holdQ.fromArray(at.evaluate(this.holdT));
      let sum = this.mixIn(this.action, bone, layer, 0);
      for (const f of this.fading) sum = this.mixIn(f.a, bone, layer, sum);
      if (sum > 0) bone.quaternion.copy(mixQ);
    }
  }
  /** One clip's share of a held bone into `mixQ` (holdMixed; `sum`: the weight so far, returned with this one's added). */
  private mixIn(a: THREE.AnimationAction, bone: THREE.Bone, layer: Layer, sum: number) {
    const w = a.getEffectiveWeight();
    if (w <= 0) return sum;
    const own = this.tracks(a.getClip(), layer).find(t => t.bone === bone);
    ownQ.copy(own ? ownQ.fromArray(own.at.evaluate(a.time)) : bone.quaternion);
    if (HOLD_OVER.has(this.names.get(a)!)) ownQ.slerp(holdQ, this.holdW);
    if (sum === 0) mixQ.copy(ownQ); else mixQ.slerp(ownQ, w / (sum + w));
    return sum + w;
  }

  /** The upper-body one-shot (after the mixer and the hold): the spine up eases into it over 0.05 s and back out over its last 0.1 s. */
  private upper(delta: number) {
    if (!this.upperClip) return;
    const clip = this.clipFor(this.upperClip);
    this.upperT += delta * this.upperRate;
    if (!clip || this.upperT >= clip.duration) { this.upperClip = null; return; }
    const w = layerWeight(this.upperT, clip.duration);
    for (const { bone, at } of this.tracks(clip, "upper")) bone.quaternion.slerp(holdQ.fromArray(at.evaluate(this.upperT)), w);
  }

  /** Take out a held item: its grip's arm hold, until it is put away (`release` with the same clip). */
  takeOut(model: THREE.Object3D, grip: Grip) {
    const leaving = this.retiring.findIndex(r => r.model === model); // Strict Mode's second mount: the same model back
    if (leaving >= 0) this.retiring.splice(leaving, 1);
    model.position.set(...(grip.offset ?? [0, 0, 0]));
    model.rotation.set(...grip.rotation);
    model.scale.setScalar(0);
    this.sockets.R.add(model);
    this.holdClip = grip.clip;
  }
  putAway(model: THREE.Object3D, grip: Grip) {
    if (this.holdClip === grip.clip) this.holdClip = null;
    this.retire(model);
  }
  /** A held item put away: it shrinks into the hand over a moment, then leaves. */
  retire(model: THREE.Object3D) { this.retiring.push({ model, t: 0, from: model.scale.x }); }
  private retireStep(delta: number) {
    for (let i = this.retiring.length - 1; i >= 0; i--) {
      const r = this.retiring[i];
      r.t += delta;
      const k = Math.max(0, 1 - r.t / HELD_OUT);
      r.model.scale.setScalar(r.from * k * k);
      if (k === 0) { r.model.removeFromParent(); this.retiring.splice(i, 1); }
    }
  }

  /**
   * Her body: what a one-shot asked for plays in a tool chain (CHAINS). Asked for while a dig is still at work, the next
   * is queued for the stance (null: nothing new now); in the put-away's first moments, the work again from the stance;
   * otherwise as asked.
   */
  private chain(name: ClipName): ClipName | null {
    const c = this.fadeK !== null ? CHAINS[name] : undefined;
    if (!c || !this.clips.has(c.again) || !this.oneShot || !this.action) return name;
    if (CHAINS[this.oneShot]?.again === c.again) { this.queued = c.again; return null; }
    if (this.oneShot === c.end && this.action.time < CHAIN_CATCH) return c.again;
    return name;
  }

  private play(name: ClipName, at: number | null = null) {
    const clip = this.clipFor(name) ?? this.clips.get("Idle")!;
    let next = this.mixer.clipAction(clip);
    // Her body: a clip asked for again while it still shows (a second dig tapped mid-dig) eases into its twin (the same
    // tracks, its own action) from wherever she is, never a jump back to its first frame.
    if (this.fadeK !== null && (next === this.action || this.fading.some(f => f.a === next))) {
      let twin = this.twins.get(clip);
      if (!twin) this.twins.set(clip, twin = clip.clone());
      const other = this.mixer.clipAction(twin);
      next = other === this.action ? next : other;
    }
    this.names.set(next, name);
    const loop = isLoop(name);
    // Walk, run and crouch-walk hand over in step: the next loop starts with the same foot where this one had it.
    const prev = this.action, phase = prev ? matchPhase(this.clip, prev.time / prev.getClip().duration, name) : null;
    next.reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    if (at !== null) next.time = at; else if (phase !== null) next.time = phase * clip.duration;
    next.clampWhenFinished = !loop;
    next.setEffectiveWeight(1).play();
    if (this.action && this.action !== next) {
      if (this.fadeK === null) this.action.crossFadeTo(next, crossfade(this.clip, name), false);
      else this.easeTo(next, crossfade(this.clip, name) * this.fadeK);
    }
    this.action = next;
    this.clip = name;
  }

  /** Eased crossfades: everything showing fades out from where it is, `next` comes in from nothing. */
  private easeTo(next: THREE.AnimationAction, d: number) {
    const s = this.fadeD > 0 ? THREE.MathUtils.smoothstep(this.fadeT / this.fadeD, 0, 1) : 1;
    const out = [...this.fading.map(f => ({ a: f.a, w0: f.w0 * (1 - s) })), { a: this.action!, w0: s }];
    this.fading = [];
    for (const f of out) {
      if (f.a === next) continue;
      if (f.w0 > 1e-3) this.fading.push(f);
      else f.a.stop();
    }
    this.fadeT = 0; this.fadeD = d;
    next.setEffectiveWeight(0);
  }
  private easeStep(delta: number) {
    if (this.fadeK === null || !this.action) return;
    this.fadeT = Math.min(this.fadeD, this.fadeT + delta);
    const s = this.fadeD > 0 ? THREE.MathUtils.smoothstep(this.fadeT / this.fadeD, 0, 1) : 1;
    this.action.setEffectiveWeight(s);
    for (const f of this.fading) f.a.setEffectiveWeight(f.w0 * (1 - s));
    if (s >= 1) { for (const f of this.fading) f.a.stop(); this.fading.length = 0; }
  }

  /**
   * Her sprint start and stop, over locomotion (lane movement): RunStart when the sprint is held from standing (not a
   * walk), until it ends (its last frame is Jog's first), the sprint is let go or she stops; RunStopL or RunStopR (the
   * foot at its contact brakes) when the run or the jog is let go (not a dash's end with Shift still held), the speed falling faster than any bleed (30 u/s²),
   * until she has stopped or speeds up again. `at`: where a clip starting now starts, or null.
   */
  private transition(want: ClipName, m: CharacterMotion, delta: number): { clip: ClipName; at: number | null } {
    const accel = delta > 0 ? (m.speed - this.lastSpeed) / delta : 0;
    this.lastSpeed = m.speed;
    const loco = want === "Idle" || want === "Walk" || want === "Run" || want === "Jog", a = this.action;
    if (this.transit === "RunStart" && (!loco || !m.sprint || want === "Idle" || (this.clip === "RunStart" && a && a.time >= a.getClip().duration - 1e-3))) this.transit = null;
    if (this.transit && this.transit !== "RunStart" && (!loco || want === "Idle" || accel > 0)) this.transit = null;
    if (loco && !this.transit && a && !m.strafe) {
      const phase = a.time / a.getClip().duration;
      if (m.sprint && want !== "Idle" && this.clip === "Idle" && this.clips.has("RunStart")) {
        this.transit = "RunStart";
        return { clip: "RunStart", at: 0 };
      }
      if ((this.clip === "Run" || this.clip === "Jog") && !m.sprint && accel < -30 && this.clips.has("RunStopL")) {
        this.transit = brakeFoot(phase);
        return { clip: this.transit, at: stopFrom(m.speed, this.gaits?.jog) };
      }
    }
    return { clip: this.transit ?? want, at: null };
  }

  /** The strafe lock's clip for this sector where the body has it (her body); else the clip itself (today's body). */
  private directional(clip: ClipName): ClipName {
    const d = strafeClip(clip, this.sector);
    return d !== clip && this.clips.has(d) ? d : clip;
  }

  /** This frame's clip (one-shot > move > pose > locomotion), the mixer stepped, the hold and the upper body laid over it; returns the clip shown. */
  animate(delta: number, motion: CharacterMotion, walkSpeed: number): ClipName {
    this.sector = motion.strafe ? strafeSector(motion.heading ?? motion.yaw, motion.yaw, this.sector) : "F";
    let restart = false;
    // A looping clip asked for as a one-shot (Dance) holds as a pose; moving ends any pose.
    if (motion.stop) { this.oneShot = null; this.queued = null; motion.stop = false; }
    if (motion.play && isLoop(motion.play)) { motion.pose = motion.play; motion.play = null; }
    if (motion.play) {
      const next = this.chain(this.directional(motion.play));
      if (next) { this.oneShot = next; this.oneShotRate = motion.playRate ?? 1; restart = true; }
      motion.play = null;
    }
    if (motion.upper) { this.upperClip = motion.upper; this.upperT = 0; this.upperRate = motion.playRate ?? 1; motion.upper = null; }
    motion.playRate = undefined;
    if (motion.speed >= 0.08) motion.pose = null;
    if (this.oneShot && this.clip === this.oneShot && !restart && this.action && this.action.time >= this.action.getClip().duration - 1e-3) {
      // A dig or strike at her stance: the next one if asked for, else the put-away (on the move: straight into the walk, the hold laid over it).
      const c = this.fadeK !== null ? CHAINS[this.oneShot] : undefined;
      this.oneShot = c && this.clips.has(c.end) ? this.queued ?? (motion.speed < 0.08 ? c.end : null) : null;
      this.queued = null;
      restart = this.oneShot !== null;
    }
    const next = this.transition(resolveClip({ speed: motion.speed, walkSpeed, pose: motion.pose ?? null, oneShot: this.oneShot, move: motion.move, current: this.clip, gaits: this.clips.has("Jog") ? this.gaits : null }), motion, delta), want = this.directional(next.clip);
    const changed = want !== this.clip || restart;
    if (changed) this.play(want, next.at);
    const action = this.action!, length = action.getClip().duration;
    // A volleyball jump (vb_spike_jump held as the move) is posed by the court's jump, as Air is by the island's.
    const airPosed = want === "Air" || (want === motion.move && isVbClip(want) && !isLoop(want));
    if (CLIP_BY_NAME.get(want)?.scrub || airPosed) {
      // Posed by its phase (Air by vertical speed, CastWindup by the cast's power), not by the clock.
      action.setEffectiveTimeScale(0);
      action.time = Math.min(1, Math.max(0, (airPosed ? motion.air : motion.scrub) ?? 0)) * length * 0.999;
    } else if (motion.freeze !== undefined && want === motion.pose) {
      action.setEffectiveTimeScale(0);                 // the avatar bench: a pose held still at one phase
      action.time = Math.min(1, Math.max(0, motion.freeze)) * length * 0.999;
    } else action.setEffectiveTimeScale(want === this.oneShot ? this.oneShotRate : want === "RunStart" ? startRate(motion.speed, action.time, this.gaits ? { ...MOVE_TUNING, walkSpeed: this.gaits.walk, sprintSpeed: this.gaits.jog } : MOVE_TUNING) : want === motion.pose && motion.poseRate ? motion.poseRate : this.strides?.[want] ? Math.max(0.2, motion.speed / this.strides[want]!) : tempo(want, motion.speed, walkSpeed));
    // Dancing in a group: the loop eases onto the shared beat (each keeping their own move).
    if (motion.beat != null && want === motion.pose && !changed && isLoop(want)) action.setEffectiveTimeScale(beatRate(action.time, motion.beat, length, delta));
    // Walk and Run count each foot's contact as the playhead passes it (footsteps come from the feet, not a timer).
    const contacts = changed ? undefined : contactsOf(want), before = action.time / length;
    this.easeStep(delta);
    this.mixer.update(delta);
    frameStats.mixers++;
    this.hold(delta, want, motion.hold ?? null);
    this.upper(delta);
    this.retireStep(delta);
    const foot = contactCrossed(contacts, before, action.time / length);
    if (foot >= 0) { motion.steps = (motion.steps ?? 0) + 1; motion.foot = foot; }
    return want;
  }

  /** Stop and forget (also a reset: Strict Mode re-runs effects after it). */
  stop() {
    for (const r of this.retiring) r.model.removeFromParent();
    this.retiring.length = 0;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.action = null; this.clip = null; this.oneShot = null; this.queued = null; this.upperClip = null;
    this.fading.length = 0; this.fadeD = 0;
  }
}

/** One character instance: its own bones and mixer, shared geometry/materials. */
class Puppet extends ClipRig {
  private readonly body: THREE.SkinnedMesh;
  private readonly face: THREE.SkinnedMesh;
  private bodyKey = "";
  /** The look's full merged geometry, and its LOD 1 (lod.ts: drawn while the character is small) once its GLBs load. */
  private full: THREE.BufferGeometry | null = null;
  private lodGeometry: THREE.BufferGeometry | null = null;
  private lodKey = "";
  /** LOD 2 (lod.ts: far and small): the whole hairstyle's far mesh, every other part's LOD 1. */
  private lod2Geometry: THREE.BufferGeometry | null = null;
  private lod2Key = "";
  /** Detail by screen size this frame (lod.ts). */
  readonly lod = createLodState();
  private look: CharacterLook | null = null;
  private faceMat: FaceMaterial | null = null;
  /** The face atlas's second page, once a look of this character has needed it (David's 19 faces). */
  private faceAtlas2: THREE.Texture | null = null;
  private readonly faceAnim = new FaceAnimator();
  private faceLookKey = "";
  private shownFace = "";
  private readonly skeleton: THREE.Skeleton;
  /** The GLB's bind matrix, folded into the bone matrices (the meshes bind detached at identity). */
  private readonly bind: THREE.Matrix4;
  /** The bones moved since the pose was last uploaded (Puppet.update ran). */
  private posed = true;
  private readonly ghostParent: THREE.Object3D;
  private readonly ghosts: Ghost[] = [];
  private ghostNext = 0;
  /** While faded (motion.fade < 1): the body's own translucent copy of the shared material, and the material it replaced. */
  private faded: { body: THREE.MeshPhysicalMaterial; was: THREE.Material } | null = null;
  /** Another player (Character `remote`): their afterimages are the body alone, from the LOD 1 mesh once it has loaded. */
  remote = false;
  /** A player's face stays as they set it through every clip (Character `keepFace`; face.ts FaceAnimator.keep). */
  set keepFace(on: boolean) { this.faceAnim.keep = on; }

  constructor(private readonly base: Gltf) {
    const root = cloneSkinned(base.scene);
    const prims = skinnedPrimitives(root);
    const first = prims[0], skeleton = first.skeleton, parent = first.parent!;
    super(root, base.animations, skeleton.bones, { R: root.getObjectByName("Socket_R_Hand")!, L: root.getObjectByName("Socket_L_Hand")!, Back: root.getObjectByName("Socket_Back")! });
    const facePrim = prims.find(m => materialName(m) === "M_Face")!;
    prims.forEach(m => m.removeFromParent());
    const make = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.SkinnedMesh(geometry, material);
      parent.add(mesh);
      mesh.bind(skeleton, first.bindMatrix);
      // Bone matrices relative to the body (uploadPose), so a pose that hasn't changed is never uploaded again, however
      // the character moves: detached, with the bind folded into the bones. Raycasts (a resident's click) still meet
      // the mesh in its own space.
      mesh.bindMode = THREE.DetachedBindMode;
      mesh.bindMatrix.identity(); mesh.bindMatrixInverse.identity();
      mesh.applyBoneTransform = localBoneTransform;
      mesh.receiveShadow = true;
      // Characters are solids that move: they cast the sun shadow every frame (SunShadows).
      mesh.castShadow = true;
      mesh.userData.sunCaster = "dynamic";
      // Lying and rolling clips leave the rest pose; one generous sphere keeps culling cheap and never clips a pose.
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.2);
      return mesh;
    };
    this.body = make(new THREE.BufferGeometry(), BODY_MATERIAL);
    this.face = make(facePrim.geometry, BODY_MATERIAL);
    // The face is not a caster: a shell over the head (art/characters/build_lod.py) whose shadow falls inside the head's
    // (specs/perf/effects-cost.md).
    this.face.castShadow = false; delete this.face.userData.sunCaster;
    this.body.visible = this.face.visible = false; // until dress()
    this.skeleton = skeleton;
    this.bind = first.bindMatrix.clone();
    skeleton.update = () => this.uploadPose();
    // Two afterimages, made when first asked for (only the player dashes).
    this.ghostParent = parent;
  }

  dress(look: CharacterLook, parts: ResolvedPart[], scenes: THREE.Object3D[], atlas: THREE.Texture) {
    const key = bodyKey(look);
    if (key !== this.bodyKey) {
      this.full = bodies.acquire(key, () => mergeLook(lookPieces(look, parts, this.base.scene, scenes), this.bones));
      this.body.geometry = this.full;
      if (this.bodyKey) bodies.release(this.bodyKey);
      this.bodyKey = key;
      this.body.visible = this.face.visible = true;
    }
    // The face is one material per character over the shared atlas; a new look or atlas only re-uploads uniforms.
    if (!this.faceMat) this.faceMat = createFaceMaterial(atlas);
    this.faceMat.setAtlas(atlas);
    if (this.faceAtlas2) this.faceMat.setAtlas2(this.faceAtlas2);
    this.face.material = this.faceMat.material;
    this.look = look;
    this.faceLookKey = JSON.stringify([look.skin, look.eyes, look.mouth, look.extras, look.place ?? null]);
    this.shownFace = "";
  }

  /** The look's LOD 1 (Character's LodMesh, once its GLBs load): the LOD skin and each part's scene. Drawn only while it matches the look shown. */
  setLod(look: CharacterLook, parts: ResolvedPart[], skin: THREE.Object3D, scenes: THREE.Object3D[]) {
    const key = `${bodyKey(look)}|lod1`;
    if (key === this.lodKey) return;
    this.lodGeometry = bodies.acquire(key, () => mergeLook(lookPieces(look, parts, skin, scenes), this.bones));
    if (this.lodKey) bodies.release(this.lodKey);
    this.lodKey = key;
  }

  /** The look's LOD 2 (Character's LodMesh2): as setLod, from each part's far GLB. */
  setLod2(look: CharacterLook, parts: ResolvedPart[], skin: THREE.Object3D, scenes: THREE.Object3D[]) {
    const key = `${bodyKey(look)}|lod2`;
    if (key === this.lod2Key) return;
    this.lod2Geometry = bodies.acquire(key, () => mergeLook(lookPieces(look, parts, skin, scenes), this.bones));
    if (this.lod2Key) bodies.release(this.lod2Key);
    this.lod2Key = key;
  }

  /** A player's id (Character `id`): drawn at Full while their card is open (detailFocus.ts). */
  id: string | undefined;

  /**
   * Where the character is this frame (lod.ts: `d` from the camera, `px` drawn tall, in view or not, in situation
   * `at`): LOD 1 in play, LOD 2 zoomed out or far, Full up close in photo mode or on an open card (for this look
   * only), and no sun shadow when tiny (SunShadows skips a caster marked `shadowCulled`; its contact shadow stays).
   */
  view(d: number, px: number, visible: boolean, at?: DetailSituation) {
    const s = characterLod(this.lod, d, px, visible, at);
    const lod1 = s.lod && this.lodGeometry && this.lodKey === `${this.bodyKey}|lod1` ? this.lodGeometry : null;
    const lod2 = s.lod2 && this.lod2Geometry && this.lod2Key === `${this.bodyKey}|lod2` ? this.lod2Geometry : null;
    const g = lod2 ?? lod1 ?? this.full;
    if (g && this.body.geometry !== g) this.body.geometry = g;
    if (g === this.lodGeometry || g === this.lod2Geometry) frameStats.lodMeshes++;
    if (g === this.lod2Geometry) frameStats.lod2Meshes++;
    else if (g === this.full && visible) frameStats.fullMeshes++;
    if (s.hz !== Infinity) frameStats.throttled++;
    this.body.userData.shadowCulled = this.face.userData.shadowCulled = !s.shadow;
  }

  /** The second face page arrived: a uniform swap on the face, no new material or program. */
  setFaceAtlas2(tex: THREE.Texture) {
    this.faceAtlas2 = tex;
    this.faceMat?.setAtlas2(tex);
  }

  /** Blink, talk and expression for this frame: uniform writes only, and only when the frame changes. */
  private animateFace(delta: number, clip: ClipName, motion: CharacterMotion) {
    if (!this.look || !this.faceMat) return;
    const talking = (motion.talk ?? 0) > 0;
    if (talking) motion.talk = Math.max(0, motion.talk! - delta);
    const pose = this.faceAnim.update(delta, this.look, clip, talking, motion.face);
    const key = `${this.faceLookKey}|${poseKey(pose)}`;
    if (key === this.shownFace) return;
    this.shownFace = key;
    this.faceMat.set(PALETTE.skin[this.look.skin], faceSlots(this.look, pose));
  }


  /**
   * What an afterimage freezes: the body and the face; another player's, the body alone at the lower detail (the LOD 1
   * mesh once loaded: a faint copy for a fifth of a second, specs/perf/effects-cost.md).
   */
  private ghostGeometries() {
    if (!this.remote) return [this.body.geometry, this.face.geometry];
    return [this.lodGeometry && this.lodKey === `${this.bodyKey}|lod1` ? this.lodGeometry : this.body.geometry];
  }

  /** Leave an afterimage of the last drawn pose (the oldest of two is reused). */
  private ghost() {
    this.prepareGhosts();
    const g = this.ghosts[this.ghostNext];
    this.ghostNext = (this.ghostNext + 1) % 2;
    g.snap(this.skeleton, this.ghostGeometries(), this.body.matrixWorld);
  }

  private prepareGhosts() {
    if (this.ghosts.length) return;
    while (this.ghosts.length < 2) this.ghosts.push(new Ghost(this.skeleton, this.body.bindMatrix, this.ghostParent, this.ghostGeometries()));
    // The character that leaves afterimages draws after them (Ghost): over them where they overlap.
    this.body.renderOrder = this.face.renderOrder = GHOST_ORDER + 1;
  }

  /** Translucent while `f` < 1 (classes v2: Escape Rabbits): the body draws from its own copy, the face's own material fades with it. */
  private fade(f: number) {
    const face = this.face.material as THREE.Material;
    if (f >= 0.999) {
      if (!this.faded) return;
      this.body.material = this.faded.was;
      this.faded.body.dispose(); this.faded = null;
      face.transparent = false; face.opacity = 1; face.depthWrite = true; face.needsUpdate = true;
      return;
    }
    if (!this.faded) {
      const glass = <M extends THREE.Material>(m: M) => Object.assign(m.clone(), { transparent: true, depthWrite: false }) as M;
      this.faded = { body: glass(this.body.material as THREE.MeshPhysicalMaterial), was: this.body.material as THREE.Material };
      this.body.material = this.faded.body;
      face.transparent = true; face.depthWrite = false; face.needsUpdate = true;
    }
    this.faded.body.opacity = f; face.opacity = f;
  }

  /**
   * The skeleton's upload (three calls it once a frame for each skinned character drawn): each bone's matrix relative to
   * the body, recomputed only when the pose has changed since the last upload. Moving, turning or lifting the character
   * moves the body with its bones, so it needs none; a character whose mixer steps at 15 Hz uploads 15 times a second.
   */
  private uploadPose() {
    const sk = this.skeleton;
    if (!this.posed || !sk.boneMatrices) return;
    this.posed = false;
    frameStats.skeletons++;
    toLocal.copy(this.body.matrixWorld).invert();
    for (let i = 0; i < sk.bones.length; i++) ghostM.multiplyMatrices(toLocal, sk.bones[i].matrixWorld).multiply(sk.boneInverses[i]).multiply(this.bind).toArray(sk.boneMatrices, i * 16);
    if (sk.boneTexture) sk.boneTexture.needsUpdate = true;
  }

  update(delta: number, motion: CharacterMotion, walkSpeed: number) {
    this.fade(motion.fade ?? 1);
    if (motion.afterimages && this.body.visible) this.prepareGhosts();
    if (motion.ghost) { motion.ghost = false; if (this.body.visible) this.ghost(); }
    for (const g of this.ghosts) g.update(delta);
    const want = this.animate(delta, motion, walkSpeed);
    this.posed = true;
    this.animateFace(delta, want, motion);
  }

  /** Also a reset: Strict Mode re-runs effects after this, so the next dress()/update() starts clean. */
  dispose() {
    for (const g of this.ghosts) g.dispose();
    this.ghosts.length = 0;
    this.stop();
    if (this.bodyKey) bodies.release(this.bodyKey);
    if (this.lodKey) bodies.release(this.lodKey);
    if (this.lod2Key) bodies.release(this.lod2Key);
    this.full = this.lodGeometry = this.lod2Geometry = null; this.lodKey = this.lod2Key = "";
    this.faceMat?.dispose();
    this.faceMat = null;
    // Its bone texture (three makes one per skeleton on first draw): every character that left used to keep one on the GPU.
    this.skeleton.dispose();
    this.bodyKey = ""; this.shownFace = ""; this.posed = true;
  }
}

export interface WeaponView { kind: WeaponKind; model: string; modelScale: number; inHand: boolean; grip?: WeaponGrip;
  /** The hand that holds it, over the kind's (clips.ts GRIP_HAND: the verb library's Book grip holds the tome in the left). */
  hand?: "L" | "R";
  /** Its glow parts breathe (a tier-5 signature weapon). */
  pulse?: boolean;
  /** Classes v2: the weapon's named materials re-coloured each frame (a staff's crystal to your last element, a charm's
   * learned forms lit, a skin or the mastery trim); null leaves the model's own. */
  paint?: () => WeaponPaint | null }
/**
 * Weapon placement per kind in socket space (row 140): in hand in the ruins, across the back elsewhere.
 * Weapons are authored grip-at-origin, tip up +Y. `rest` is the in-hand pose outside attack clips: the
 * staff and bow stand upright (+Y world up, +Z forward, solved from the v6 Idle socket frames) instead
 * of pointing like a lance or lying flat; attack clips use `hand`.
 */
const GRIP: Record<WeaponKind, WeaponGrip> = {
  melee: { hand: [Math.PI / 2, 0, 0], back: [0, 0, 0.5] },
  bow: { hand: [0, Math.PI / 2, 0], back: [0, Math.PI / 2, 0.3], rest: [0.03, 0.24, 1.15] },
  staff: { hand: [Math.PI / 2, 0, 0], back: [0, 0, -0.5], rest: [0.03, -0.24, -1.15] },
  summon: { hand: [Math.PI / 2, 0, 0], back: [0, 0, -0.5] },
};
const gripQ = new THREE.Quaternion(), gripE = new THREE.Euler();

function HeldWeapon({ puppet, motion, weapon: { kind, model: url, modelScale, inHand, grip, hand, pulse, paint }, remote }: { puppet: ClipRig; motion: RefObject<CharacterMotion>; weapon: WeaponView; remote: boolean }) {
  const { scene } = useGLTF(url);
  // One mesh per look class (heldMesh.ts), shared by every copy; a painted weapon (yours, classes v2) keeps its named
  // parts, which the paint recolours one by one.
  const painted = !!paint;
  const model = useMemo(() => tagLookClasses((painted ? scene : heldTemplate(scene, url)).clone(true), url), [scene, url, painted]);
  const casters = useMemo(() => meshesOf(model), [model]);
  // Painted weapons get their own copies of their named materials (the cached model's stay as authored); a tier-5
  // signature weapon's glow parts breathe (its painted copies, when it has them).
  const { paints, glows } = useMemo(() => {
    const own = paint ? new Map<string, THREE.MeshStandardMaterial>() : null;
    if (own) model.traverse(o => {
      const mesh = o as THREE.Mesh, src = mesh.isMesh ? (mesh.material as THREE.MeshStandardMaterial) : null;
      if (!src || !/^M_/.test(src.name)) return;
      if (!own.has(src.name)) own.set(src.name, src.clone());
      mesh.material = own.get(src.name)!;
    });
    return { paints: own, glows: pulse ? glowMaterials(model) : [] };
  }, [model, paint, pulse]);
  useEffect(() => {
    const main = hand ?? WEAPON_HAND[kind];
    placeWeapon(model, { kind, model: url, modelScale, inHand, grip }, inHand ? puppet.sockets[main] : puppet.sockets.Back);
    const shown = showWeapon(motion.current, inHand ? model : null), off = inHand ? holdOffHand(model, puppet.sockets[main === "R" ? "L" : "R"], grip ?? GRIP[kind]) : null;
    return () => { off?.(); model.removeFromParent(); shown(); };
  }, [model, puppet, motion, kind, url, modelScale, inHand, grip, hand]);
  // Upright at rest, the attack grip while an attack clip plays (eased so the swap doesn't pop).
  useFrame(({ clock }, delta) => {
    const g = grip ?? GRIP[kind], p = paints && paint?.();
    if (p) for (const name in p) {
      const m = paints!.get(name), q = p[name];
      if (!m) continue;
      if (q.color) m.color.set(q.color);
      if (q.emissive) m.emissive.set(q.emissive);
      if (q.intensity !== undefined) m.emissiveIntensity = q.intensity;
    }
    breathe(glows, clock.elapsedTime, p);
    castItem(casters, !remote || !!motion.current?.itemShadow);
    if (!inHand || !g.rest) return;
    model.quaternion.slerp(gripQ.setFromEuler(gripE.set(...(puppet.attacking ? g.hand : g.rest))), 1 - Math.exp(-delta * 24));
  });
  return null;
}
/** A held item's meshes (the off hand's too, wherever it is held), for its sun shadow. */
function meshesOf(model: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  model.traverse(o => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); });
  return out;
}
/**
 * Whether what a character holds casts its sun shadow this frame (SunShadows skips a caster marked `shadowCulled`):
 * yours always; another player's only at Full within HELD_SHADOW_RANGE of you (`motion.itemShadow`, net/drive.ts).
 * Every item casts for its first WARM_FRAMES frames whoever holds it, so the shadow pass's shader is compiled when the
 * item comes out, never later when its holder walks up to you (a 75 ms frame in the bench).
 */
const WARM_FRAMES = 3;
function castItem(meshes: THREE.Mesh[], on: boolean) {
  for (const m of meshes) {
    const u = m.userData, cast = on || (u.heldFrames = (u.heldFrames ?? 0) + 1) <= WARM_FRAMES;
    if (u.shadowCulled !== !cast) u.shadowCulled = !cast;
  }
}
/** A weapon's emissive materials, each with its authored intensity kept (they're shared by every copy of the model). */
function glowMaterials(model: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const out = new Set<THREE.MeshStandardMaterial>();
  model.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.emissive && m.emissive.getHex() !== 0) out.add(m); });
  for (const m of out) m.userData.glowBase ??= m.emissiveIntensity;
  return [...out];
}
/** Module scope (hook values are never written in a component): the glow parts breathe, 65–100% of their intensity (a painted one's). */
function breathe(glows: THREE.MeshStandardMaterial[], t: number, paint?: WeaponPaint | null) {
  const k = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(t * 3.2));
  for (const m of glows) m.emissiveIntensity = (paint?.[m.name]?.intensity ?? (m.userData.glowBase as number)) * k;
}
/** Ribbon trails sample the weapon in hand (CharacterMotion.weaponModel); returns the cleanup. Module scope: hook values are never written in a component. */
function showWeapon(m: CharacterMotion | null, model: THREE.Object3D | null) {
  if (m) m.weaponModel = model;
  return () => { if (m && model && m.weaponModel === model) m.weaponModel = null; };
}
/**
 * A weapon in two hands' worth of parts (classes v2: the Guardian's shield, the Assassin's second tanto, the Martial
 * Artist's left wrap): the model's `OffHand` node, authored grip-at-origin like the weapon, goes to the other hand while
 * it's in hand, and back to its place on the model (across the back with the rest) after. Returns the undo.
 */
function holdOffHand(model: THREE.Object3D, socket: THREE.Object3D, g: WeaponGrip): (() => void) | null {
  const off = model.getObjectByName("OffHand");
  if (!off) return null;
  const home = off.parent!, at = off.matrix.clone();
  off.scale.setScalar(model.scale.x);
  off.position.set(0, 0, 0);
  off.rotation.set(...(g.off ?? g.hand));
  socket.add(off);
  return () => { off.removeFromParent(); home.add(off); at.decompose(off.position, off.quaternion, off.scale); };
}
function placeWeapon(model: THREE.Object3D, weapon: WeaponView, socket: THREE.Object3D) {
  const g = weapon.grip ?? GRIP[weapon.kind];
  model.scale.setScalar(weapon.modelScale / CHARACTER_SCALE);
  model.rotation.set(...(weapon.inHand ? g.hand : g.back));
  // Part of the character's silhouette: it casts with them.
  model.traverse(o => { o.castShadow = true; o.userData.sunCaster = "dynamic"; });
  socket.add(model);
}

/** The leaf glider (art/props-enemies/build_leaf_glider.py): authored grip-at-origin for the right hand in the Glide clip. */
export const LEAF_URL = "/assets/game/props/leaf-glider.glb";
const gripAt = new THREE.Vector3();
/**
 * The leaf on the right hand: at the hand socket's position but on the character's own axes (the stem stands up past
 * the head whatever the wrist does), sized by `motion.leaf` from the grip, so it grows out of the hand as it opens and
 * lifts a little as it pops past full size.
 */
function HeldLeaf({ puppet, motion, scale, remote, url = LEAF_URL }: { puppet: ClipRig; motion: RefObject<CharacterMotion>; scale: number; remote: boolean; url?: string }) {
  const { scene } = useGLTF(url);
  // One mesh (heldMesh.ts). Yours casts its sun shadow; another player's casts none (specs/perf/effects-cost.md).
  const model = useMemo(() => tagLookClasses(heldTemplate(scene, url).clone(true), url), [scene, url]);
  useEffect(() => leafCasts(model, !remote), [model, remote]);
  useFrame(() => placeLeaf(model, puppet.sockets.R, motion.current?.leaf ?? 0, scale));
  return <primitive object={model} />;
}
function leafCasts(model: THREE.Object3D, on: boolean) {
  model.traverse(o => { o.castShadow = on; if (on) o.userData.sunCaster = "dynamic"; else delete o.userData.sunCaster; });
}
function placeLeaf(model: THREE.Object3D, hand: THREE.Object3D, open: number, scale: number) {
  model.visible = open > 0.01 && !!model.parent;
  if (!model.visible) return;
  model.parent!.worldToLocal(hand.getWorldPosition(gripAt));
  model.position.copy(gripAt).setY(gripAt.y + Math.max(0, open - 1) * 0.6 * scale);
  model.scale.setScalar(scale * Math.min(open, 1.15));
}

/**
 * Held items (row 279, specs/game-ui.md §2): what the tool wheel put in the right hand. Each hold has a grip in the
 * hand socket and an arm pose laid over walking (build_clips.py HoldRod, HoldTool, HoldFront); rotations and offsets
 * are three.js Euler XYZ in socket space, solved from those poses by art/props-enemies/render_held.py. While the tool's
 * own clip plays (the cast, the swing, the dig) it eases to that clip's grip. It shows in its hold and its use, and
 * hides in a seat, a glide, a slide, a roll or a climb. A new item pops out of the hand; one put away shrinks back in.
 */
type HoldKind = "rod" | "net" | "shovel" | "pickaxe" | "glider" | "front" | "hammer";
export interface HeldView { url: string; hold: HoldKind; /** Something held in front: fitted to this size (rig units) about its centre. */ fit?: number }
type Grip = { clip: ClipName; rotation: [number, number, number]; offset?: [number, number, number]; scale?: number };
const HELD_GRIPS: Record<HoldKind, Grip> = {
  rod: { clip: "HoldRod", rotation: [3.046, 1.018, -1.469] },
  net: { clip: "HoldTool", rotation: [0.134, -1.029, -0.635] },
  // Carried over the shoulder on her body (HoldShoulder; page 5 mark: "idel animation shovel over shoulder"), in the hand
  // on today's (its stand-in, HoldTool).
  shovel: { clip: "HoldShoulder", rotation: [-0.461, 0.175, -1.611] },
  // The pickaxe is built on the shovel's handle axis (art/props-enemies/build_tools.py): held the same way.
  pickaxe: { clip: "HoldShoulder", rotation: [-0.461, 0.175, -1.611] },
  glider: { clip: "HoldTool", rotation: [-0.572, -0.643, -0.883], scale: 0.45 },
  front: { clip: "HoldFront", rotation: [-2.049, -1.105, -2.508], offset: [-0.0306, 0.0195, 0.0249] },
  // The workbench's hammer (art/props-enemies/build_forage.py), held like the net; its grips solved by render_forage_clips.py.
  hammer: { clip: "HoldTool", rotation: [-0.169, -1.074, -1.039] },
};
/**
 * The fist round the rod while fishing (art/props-enemies/render_fishing.py solves it from FishHold: 20 degrees up over
 * the water); the fishing clips' arms and wrists do the rest: back over the shoulder, whipped forward, snapped up.
 */
const ROD_FISHING: [number, number, number] = [2.335, -0.59, 2.157];
/** The grip while a tool's own clip plays (render_held.py: the cast forward, the net's swing out, the blade into the ground). */
const USE_GRIPS: Partial<Record<ClipName, Partial<Record<HoldKind, [number, number, number]>>>> = {
  Fish: { rod: ROD_FISHING }, FishHold: { rod: ROD_FISHING }, CastWindup: { rod: ROD_FISHING }, CastSwing: { rod: ROD_FISHING }, HookYank: { rod: ROD_FISHING },
  Reel: { rod: ROD_FISHING }, ReelLose: { rod: ROD_FISHING }, Cheer: { rod: ROD_FISHING }, Sad: { rod: ROD_FISHING },
  Net: { net: [2.472, -0.623, 2.401] }, NetDown: { net: [2.472, -0.623, 2.401] }, Dig: { shovel: [-1.087, -0.652, -1.79] },
  // A rock struck: the blade swung forward and down onto the rock in front (render_forage_clips.py); the hammer's blows
  // face down onto the bench.
  Strike: { shovel: [-1.458, -0.293, -1.846] }, Craft: { hammer: [1.403, 0.0, 1.691] },
  // The sushi chef's knife held as the hammer is, its blade along his slicing stroke, edge down (render_sushi_staff.py).
  SushiSlice: { hammer: [1.471, 0.529, 1.086] },
};
/** On her model body (HeldItem `body` set) these tools keep their hold's grip through their own clips: her clips place the tool by her hands (art/roblox/kit/HerTools.luau), so a grip change mid-clip would swing it through her. */
const OWN_GRIP = new Set<HoldKind>(["shovel", "pickaxe", "net"]);
/** Clips a hold lays over (the arms carry the item); in any other the item's own clip poses them. */
const HOLD_OVER = new Set<ClipName>(["Idle", "Walk", "Run", "Jog", "RunStart", "RunStopL", "RunStopR", "CrouchIdle", "CrouchWalk", "Jump", "Air", "Fall", "Land", "LandHeavy", "Skid", "Dash", "LookAround"]);
/** Clips the item is put away for: seats, the glide (the leaf takes the hand), slides, rolls and climbs, defeat. */
const HELD_HIDDEN = new Set<ClipName>(["Sit", "Study", "Stretch", "Sleep", "Glide", "Slide", "SlideIn", "SlideInDash", "SlideUp", "SlideJump", "SlideStand", "SlideBonk",
  "Mantle", "Roll", "DodgeRoll", "Defeat", "HoldUp", "Trophy"]);
/** Seconds to pop out (with a little overshoot) and to shrink back into the hand. */
const HELD_IN = 0.22, HELD_OUT = 0.12;
const holdQ = new THREE.Quaternion(), ownQ = new THREE.Quaternion(), mixQ = new THREE.Quaternion(), heldQ = new THREE.Quaternion(), heldE = new THREE.Euler();

/** Fit a model to `size` about its centre (something held in front: a fruit, a shell). */
function fitted(scene: THREE.Object3D, url: string, size: number) {
  const inner = tagLookClasses(heldTemplate(scene, url).clone(true), url), box = new THREE.Box3().setFromObject(inner), dim = new THREE.Vector3(), mid = new THREE.Vector3();
  box.getSize(dim); box.getCenter(mid);
  const k = size / Math.max(dim.x, dim.y, dim.z, 1e-3);
  inner.position.copy(mid).multiplyScalar(-k);
  inner.scale.setScalar(k);
  const outer = new THREE.Group();
  outer.add(inner);
  return outer;
}

function HeldItem({ puppet, motion, view: { url, hold, fit }, remote, body, gear }: { puppet: ClipRig; motion: RefObject<CharacterMotion>; view: HeldView; remote: boolean; body?: number; gear?: number }) {
  const { scene } = useGLTF(url);
  // One mesh per look class (heldMesh.ts): a rod, a net, a shovel is one draw, shared by every copy.
  const model = useMemo(() => {
    const m = hold === "front" ? fitted(scene, url, fit ?? 0.1) : tagLookClasses(heldTemplate(scene, url).clone(true), url);
    m.traverse(o => { o.castShadow = true; o.userData.sunCaster = "dynamic"; });
    return m;
  }, [scene, url, hold, fit]);
  const casters = useMemo(() => meshesOf(model), [model]);
  const fxUrl = hold === "rod" ? rodFxUrl(model) : null;
  // A rod drawn bigger in the hand (rods.ts ROD_SCALE) keeps its grip: the hold's scale times the rod's own.
  const grip = useMemo(() => { const g = HELD_GRIPS[hold], k = heldScale(url); return k === 1 ? g : { ...g, scale: (g.scale ?? 1) * k }; }, [hold, url]);
  const age = useRef(0);
  useEffect(() => {
    age.current = 0;
    puppet.takeOut(model, grip);
    return () => puppet.putAway(model, grip);
  }, [model, puppet, grip]);
  useFrame((_, delta) => {
    age.current += delta;
    poseHeld(model, puppet.current, grip, hold, age.current, delta, body !== undefined);
    castItem(casters, !remote || !!motion.current?.itemShadow);
  });
  // The rod carries its fishing: the bobber, the line and the catch of this avatar's own cast. Not on another player's
  // until remote casts are sent (specs/multiplayer.md follow-up): their rod shows alone, as it always has.
  // The Lighthouse rod is a lantern in anyone's hand (LanternGlow).
  return <>
    {hold === "rod" && !remote && <FishingRig motion={motion} rod={model} hands={puppet.sockets} body={body} gear={gear} />}
    {url === LANTERN_URL && <LanternGlow rod={model} root={puppet.root} clip={puppet} />}
    {/* A rare or epic rod's glow, aura and idle animation (RodAura), named by its own GLB. */}
    {fxUrl && <Suspense fallback={null}><RodAura rod={model} url={fxUrl} /></Suspense>}
  </>;
}
/** Module scope (the react compiler forbids writing through hook values): pop out, hide where put away, ease to the use grip. */
function poseHeld(model: THREE.Object3D, clip: ClipName | null, grip: Grip, hold: HoldKind, age: number, delta: number, own: boolean) {
  const u = Math.min(1, age / HELD_IN), pop = u < 1 ? Math.sin(u * Math.PI * 0.5) * (1 + 0.14 * Math.sin(u * Math.PI)) : 1;
  const target = (grip.scale ?? 1) * pop * (clip && HELD_HIDDEN.has(clip) ? 0 : 1);
  model.scale.setScalar(u < 1 ? target : THREE.MathUtils.damp(model.scale.x, target, 18, delta));
  model.visible = model.scale.x > 1e-3;
  const use = clip && !(own && OWN_GRIP.has(hold)) ? USE_GRIPS[clip]?.[hold] : undefined;
  model.quaternion.slerp(heldQ.setFromEuler(heldE.set(...(use ?? grip.rotation))), 1 - Math.exp(-delta * 20));
}

interface CharacterProps {
  look: CharacterLook;
  motion: RefObject<CharacterMotion>;
  /** Normal walking pace for this controller (Walk plays at 1x there). */
  walkSpeed?: number;
  weapon?: WeaponView | null;
  /** What the tool wheel put in the hand (a tool, the furled leaf, a snack); weapons in hand are `weapon`. */
  held?: HeldView | null;
  /** Owns the leaf glider: the leaf shows while `motion.leaf` is open. */
  leaf?: boolean;
  /** Loads the verb library (the ruins' player): its clips join this character's, never suspending the scene. */
  verbs?: boolean;
  /** Another clip file to load the same way (the sushi bar's staff: look.ts STAFF_URL). */
  clips?: string;
  /** Face atlas density: 512 px per face canvas in the world (sharp at village distance), 1024 in the creator. */
  faceSize?: number;
  scale?: number;
  /** Detail by situation and drawn size (lod.ts); off (Full always) in the creator, the closet and the reflection creator. */
  lod?: boolean;
  /** A player's id: they draw at Full while their card is open (lib/game/character/detailFocus.ts). */
  id?: string;
  /**
   * Another player (RemoteAvatar): their rod mounts no fishing rig (remote casts aren't sent yet), their leaf casts no
   * sun shadow, what else they hold casts one only while `motion.itemShadow` (Full, near you), and their afterimages
   * are the body alone at the lower detail (specs/perf/effects-cost.md).
   */
  remote?: boolean;
  /**
   * A player (you, another player, a seat-mate, your clones): their face stays exactly as they set it through every
   * emote, dance, sit, sleep and attack (David, playtest round 1, 2026-10-14). Residents keep the clip's expression.
   */
  keepFace?: boolean;
}

export default function Character({ look, motion, walkSpeed = MOVE_TUNING.walkSpeed, weapon = null, held = null, leaf = false, verbs = false, clips, faceSize = 512, scale = CHARACTER_SCALE, lod = true, remote = false, keepFace = false, id }: CharacterProps) {
  // While a newly chosen part loads, keep showing the previous look instead of suspending.
  const shown = useDeferredValue(look);
  const parts = useMemo(() => resolveParts(shown), [shown]);
  // a mapped hairstyle loads the shared atlas: the world's copy, or the full one while a creator-sized face wears one
  const mapped = parts.some(p => p.map), creatorSized = faceSize >= 1024;
  useEffect(() => (creatorSized ? HAIR.creatorUp() : undefined), [creatorSized]);
  useEffect(() => (mapped ? HAIR.wear(creatorSized) : undefined), [mapped, creatorSized]);
  useEffect(() => {   // the first textured accessory loads the colour atlas, the first designed garment the design atlas
    if (parts.some(p => p.colour)) COLOUR.ensure();
    if (parts.some(p => p.design !== null)) DESIGN.ensure();
  }, [parts]);
  const loaded = gltfsOf([BASE_URL, ...parts.map(p => p.url)]);
  const atlas = useLoader(THREE.TextureLoader, faceSize >= 1024 ? FACE_ATLAS_URLS.creator : FACE_ATLAS_URLS.world);
  const puppet = useMemo(() => new Puppet(loaded[0]), [loaded]);
  useEffect(() => () => puppet.dispose(), [puppet]);
  // A verb asked for before the library loads plays the weapon's own attack clip.
  useEffect(() => setFallback(puppet, weapon?.kind), [puppet, weapon?.kind]);
  useEffect(() => setRemote(puppet, remote), [puppet, remote]);
  useEffect(() => setKeepFace(puppet, keepFace), [puppet, keepFace]);
  useEffect(() => setId(puppet, id), [puppet, id]);
  useEffect(() => {
    dressPuppet(puppet, shown, parts, loaded.slice(1).map(g => g.scene), atlas);
  }, [puppet, shown, parts, loaded, atlas]);
  // The face atlas's second page loads for a look that wears one of its parts, or while the expressions and emote
  // mouths use its cells (since the wardrobe cut, everyone; usesFacePage2), without suspending: until it arrives those
  // parts are transparent. One shared texture.
  const page2 = usesFacePage2(shown) ? (faceSize >= 1024 ? FACE_ATLAS2_URLS.creator : FACE_ATLAS2_URLS.world) : null;
  useEffect(() => {
    if (!page2) return;
    let live = true;
    loadFacePage(page2).then(tex => { if (live) puppet.setFaceAtlas2(tex); }, () => {});
    return () => { live = false; };
  }, [puppet, page2]);
  const group = useRef<THREE.Group>(null);
  // The contact sits under the caller's anchor (ground level), not the group that lifts for seats and hops.
  const scene = useThree(s => s.scene);
  useEffect(() => {
    const anchor = group.current?.parent;
    return anchor ? addContact(scene, anchor, CONTACT) : undefined;
  }, [scene]);
  // Every character presses the lawn's blades (GrassField), from the lifted group: a hop or a seat leaves it standing.
  useEffect(() => (group.current ? addGrassBender(group.current) : undefined), []);
  // Before the default frame work (-1): what reads this frame's pose (the held rod's tip, step dust) sees it. Detail by
  // situation and drawn size (lod.ts): LOD 1 in play, small characters step their mixer less often; the creator's never change.
  useFrame(({ camera, size, gl, clock }, delta) => {
    const m = motion.current, g = group.current;
    if (!m || !g) return;
    g.rotation.y = m.yaw;
    g.position.y = m.lift;
    if (lod) viewCharacter(puppet, g, camera, size.height * gl.getPixelRatio(), scale, clock.elapsedTime);
    const step = mixerStep(puppet.lod, Math.min(delta, 0.1) * (m.rate ?? 1));
    if (step > 0) puppet.update(step, m, walkSpeed);
  }, -1);
  return <group ref={group}>
    <primitive object={puppet.root} scale={scale} dispose={null} />
    {/* Its own boundary: the LOD 1 GLBs load after the character shows, never suspending it. */}
    {lod && <Suspense fallback={null}><LodMesh puppet={puppet} look={shown} parts={parts} /></Suspense>}
    {lod && <Suspense fallback={null}><LodMesh2 puppet={puppet} look={shown} parts={parts} /></Suspense>}
    {/* Its own boundary: the ruins never wait for the verb library; a verb asked for meanwhile plays the attack clip. */}
    {verbs && <Suspense fallback={null}><MoreClips puppet={puppet} url={VERBS_URL} /></Suspense>}
    {clips && <Suspense fallback={null}><MoreClips puppet={puppet} url={clips} /></Suspense>}
    <HeldGear rig={puppet} motion={motion} weapon={weapon} held={held} leaf={leaf} scale={scale} remote={remote} />
  </group>;
}
/** What a character holds, in its rig's sockets: the weapon, the wheel's tool or snack, the leaf while it glides. */
/**
 * `body` and `gear` (the holder's height, what it holds against today's size) reach the fishing, and `leafUrl` and
 * `leafScale` are the glider leaf's model and size (over `scale`); today's body leaves them out.
 */
export function HeldGear({ rig, motion, weapon, held, leaf, scale, remote, body, gear, leafUrl, leafScale }: {
  rig: ClipRig; motion: RefObject<CharacterMotion>; weapon: WeaponView | null; held: HeldView | null; leaf: boolean; scale: number; remote: boolean; body?: number; gear?: number; leafUrl?: string; leafScale?: number }) {
  return <>
    {weapon && <HeldWeapon puppet={rig} motion={motion} weapon={weapon} remote={remote} />}
    {/* Its own boundary: taking out a tool never suspends the scene while its model loads. */}
    {held && <Suspense fallback={null}><HeldItem key={`${held.hold}:${held.url}`} puppet={rig} motion={motion} view={held} remote={remote} body={body} gear={gear} /></Suspense>}
    {/* Its own boundary: crafting the glider mid-session must not suspend the scene while the leaf loads. */}
    {leaf && <Suspense fallback={null}><HeldLeaf puppet={rig} motion={motion} scale={leafScale ?? scale} remote={remote} url={leafUrl} /></Suspense>}
  </>;
}
/** The look's LOD 1 parts (art/characters/build_lod.py), merged once per look and shared like the full one. */
function LodMesh({ puppet, look, parts }: { puppet: Puppet; look: CharacterLook; parts: ResolvedPart[] }) {
  const loaded = gltfsOf([LOD_SKIN_URL, ...parts.map(p => p.lod)]);
  useEffect(() => puppet.setLod(look, parts, loaded[0].scene, loaded.slice(1).map(g => g.scene)), [puppet, look, parts, loaded]);
  return null;
}
/** The look's LOD 2 (head-roblox: the far hair), loaded after LOD 1 and merged once per look like it. */
function LodMesh2({ puppet, look, parts }: { puppet: Puppet; look: CharacterLook; parts: ResolvedPart[] }) {
  const loaded = gltfsOf([LOD_SKIN_URL, ...parts.map(p => p.lod2)]);
  useEffect(() => puppet.setLod2(look, parts, loaded[0].scene, loaded.slice(1).map(g => g.scene)), [puppet, look, parts, loaded]);
  return null;
}
/** Development (evidence): `?charlod=0` draws every character at Full, `?charlod=1` its LOD 1 mesh, `?charlod=2` its LOD 2, so it can be looked at up close. */
const SHOW_LOD = process.env.NODE_ENV !== "production" && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("charlod") : null;
const seen = new THREE.Vector3(), view = new THREE.Frustum(), viewProj = new THREE.Matrix4(), body = new THREE.Sphere(new THREE.Vector3(), 1);
let viewAt = -1, viewCam: THREE.Camera | null = null;
/**
 * Where `g`'s character is this frame for its detail tier (lod.ts): its distance from the camera, its drawn height in
 * canvas pixels, and whether it is in view (hidden: not, at Infinity). The view's frustum is made once a frame (keyed by
 * the frame clock) and shared by every character. Module scope: hook values are never written in a component.
 */
function viewCharacter(puppet: Puppet, g: THREE.Object3D, camera: THREE.Camera, viewportPx: number, scale: number, now: number) {
  for (let o: THREE.Object3D | null = g; o; o = o.parent) if (!o.visible) return puppet.view(Infinity, 0, false);
  if (SHOW_LOD === "0") return puppet.view(5, 500, true); // up close in photo mode: Full
  if (SHOW_LOD === "1") return puppet.view(30, 50, true); // past `near`, under the mesh line, above the rest: LOD 1 alone
  if (SHOW_LOD === "2") return puppet.view(45, 20, true); // past the far line and under its height: LOD 2
  if (now !== viewAt || camera !== viewCam) {
    viewAt = now; viewCam = camera;
    view.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }
  g.getWorldPosition(seen);
  const height = 1.045 * scale, d = seen.distanceTo(camera.position);
  body.center.copy(seen).setY(seen.y + height / 2);
  body.radius = height * 0.75;
  const fov = (camera as THREE.PerspectiveCamera).isPerspectiveCamera ? (camera as THREE.PerspectiveCamera).getEffectiveFOV() : 30;
  // Adaptive quality (governor.ts) can have small characters reach their lighter tiers sooner (never nearer than `near`).
  // The situation (head-v10): photo mode or this player's open card draws Full up close; play LOD 1, zoomed out LOD 2.
  const at = detailSituation({ photo: readPhoto().open, focused: isDetailFocus(puppet.id), zoom: orbit.view.zoom });
  puppet.view(d, drawnHeight(height, d, fov, viewportPx) / quality.knobs.lodBias, view.intersectsSphere(body), at);
}
/** A clip file's actions (build_clips.py `-- verbs`, `-- staff`): the same rig's tracks, merged into the puppet's clips. */
function MoreClips({ puppet, url }: { puppet: Puppet; url: string }) {
  const { animations } = useGLTF(url) as unknown as Gltf;
  useEffect(() => puppet.addClips(animations), [puppet, animations]);
  return null;
}
function setFallback(puppet: Puppet, kind: WeaponKind | undefined) { puppet.fallback = ATTACK_CLIP[kind ?? "melee"]; }
function setRemote(puppet: Puppet, remote: boolean) { puppet.remote = remote; }
function setKeepFace(puppet: Puppet, keep: boolean) { puppet.keepFace = keep; }
function setId(puppet: Puppet, id: string | undefined) { puppet.id = id; }
function dressPuppet(puppet: Puppet, look: CharacterLook, parts: ResolvedPart[], scenes: THREE.Object3D[], atlas: THREE.Texture) {
  if (atlas.flipY) prepareFaceAtlas(atlas); // once per (shared) atlas texture
  puppet.dress(look, parts, scenes, atlas);
}
