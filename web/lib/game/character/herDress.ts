/**
 * Dressing her 2 m R15 body (lane face-hair): a look in, her rig dressed. One per drawn body, over a SkeletonUtils clone
 * of her GLB (`r15_dl_<build>_g15_h115*.glb`). Used by ModelBody (the player), the creator and, later, the residents.
 *
 * - Skin: every body part and the head take the look's skin colour, matte (the face material's own light response).
 * - Face: today's painted face (face.ts, faceMaterial.ts) drawn on her own Head_Geo through the face canvas chart
 *   (herFace.ts), so there is no shell and no seam; David's placed face meshes (Face_*) are hidden. It blinks and
 *   talks; it never swaps to another face (HER_FACE).
 * - Head pieces (the hair, and whatever else is fitted to today's skull): merged as today's body merges them (rig.ts
 *   mergeLook: tints, the mapped hair, David's fit), carried onto her head (herHair.ts), each with her own fit
 *   (HER_HAIR), and hung rigid on her Head bone, drawn with today's shared character material (its hair atlas).
 *
 * No React and no loading: the caller hands in the face atlas (and the second page once it arrives), and the head
 * pieces' loaded scenes with today's head (the skull they are fitted to).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FACE, faceLift, PALETTE, PART_BY_ID, resolveParts, type CatalogPart, type CharacterLook, type ResolvedPart } from "./look";
import { FaceAnimator, faceSlots, poseKey, type FaceOverride, type HeadFaceFit } from "./face";
import { createFaceMaterial, MATTE, type FaceMaterial } from "./faceMaterial";
import { facedHead, headSurface, latLon, radiusAt, type HeadSurface } from "./herFace";
import { carryGeometry, tuckUnderHat, hatShell, headTransfer, type HairFit, type HatShell, type HeadTransfer } from "./herHair";
import { mergeLook, skinnedPrimitives } from "./rig";

/** Her head geometry with the face canvas and her head's surface, one per source head geometry (every clone of a build shares it). */
const FACED = new WeakMap<THREE.BufferGeometry, { geometry: THREE.BufferGeometry; surface: HeadSurface; eyeLat: number }>();
function faced(head: THREE.SkinnedMesh, root: THREE.Object3D) {
  let g = FACED.get(head.geometry);
  if (g) return g;
  const centre = (name: string) => {
    const m = root.getObjectByName(name) as THREE.Mesh;
    m.geometry.computeBoundingBox();
    return m.geometry.boundingBox!.getCenter(new THREE.Vector3());
  };
  const f = facedHead(head.geometry, { eyeR: centre("Face_Eye_R"), eyeL: centre("Face_Eye_L"), mouth: centre("Face_Mouth") }, FACE.anchors);
  FACED.set(head.geometry, g = { geometry: f.geometry, surface: f.surface, eyeLat: f.fit.eyeLat });
  return g;
}

/** A part fitted to today's skull and worn on the head: the hair, hats, glasses (catalogue `skull`). */
export const onHead = (id: string) => { const c = PART_BY_ID.get(id) as (CatalogPart & { skull?: string }) | undefined; return !!c?.skull && (c.slot === "back" || c.slot === "bangs" || c.group === "head" || c.group === "face"); };
/**
 * Her own fit per head piece, over the carry (herHair.ts HairFit). Fit data per style, so a new head refits them. The
 * long styles that hung into her back or upper arms in her rest pose (counted on both builds: carried vertices inside
 * her torso and arm parts) ease back or out below the chin by the least that clears them; the boy build's curly
 * pigtails still rest about 1 cm into the tops of his shoulders (22 of 3,794 vertices).
 */
export const HER_HAIR: Record<string, HairFit> = {
  hair_long_scruffy: { back: 0.04, out: 0.06 },
  hair_curly_pigtails: { back: 0.1, out: 0.06 },
  hair_braided_pigtails: { back: 0.04 },
  hair_buns_braid: { out: 0.06 },
  // Glasses and face pieces (face-hair page 3). Carried, the glasses sat 4 to 5 cm under her eyes: `y` lifts each until
  // its lenses frame her eyes (a half rim's under them, the shades over them, the droopy kitty pair low, as drawn), and
  // those whose arms ran through her ears pitch back-up (`tilt`) until the arms rest on top of them. Round 2 (David:
  // "glasses too big, some are going through the face"): each front shrinks (`scale`) and every frame and arm stands at
  // least `clear` off her head; the bandages are laid onto her head mesh (`hug`, HerDress.conform: the bandaids'
  // strips drawn in onto her cheeks, every vertex within 3.5 mm of her skin), the stalk sits in her mouth. Round 3 (David:
  // "square shades lower", "kitty glasses bigger and centered, bandage make it wrap the head properly"): the shades come
  // down over her eyes, the kitty pair grows to 0.6 and moves across until its bridge is midway between her eyes (the
  // frame is drawn off centre), and the blindfold is a band (`band`): its wraps, scraps and pin each laid 3 mm over her
  // skin plus 0.8 mm per layer under it (the big wraps innermost), so it lies snug all the way round; each wrap is widened
  // a little and the band raised to close the torn gaps over her eyes.
  acc_thin_glasses: { y: 0.077, tilt: 0.16, scale: 0.75, clear: 0.006 },
  acc_half_rim_glasses: { y: 0.052, tilt: 0.1, scale: 0.85, clear: 0.005 },
  acc_half_rim_glasses_silver: { y: 0.052, tilt: 0.1, scale: 0.85, clear: 0.005 },
  acc_gold_rimless_shades: { y: 0.052, tilt: 0.1, scale: 0.85, clear: 0.005 },
  acc_square_shades: { y: 0.022, scale: 0.78, clear: 0.007 },
  acc_kitty_bow_glasses: { x: 0.008, y: 0.045, scale: 0.6, clear: 0.005 },
  acc_gold_monocle: { x: 0.012, y: 0.01, hug: 0.5, clear: 0.003 },
  acc_bandage_blindfold: { y: 0.01, hug: 0.45, band: 0.003, widen: 1.3, backing: [0.36, -0.3] },
  acc_face_bandaids: { hug: 0.3, clear: 0.003, scale: 0.7 },
  acc_wheat_stalk: { y: 0.045 },
};
/** A hat that closes over the hair (catalogue hatCut) or used to hide it (hidesBackHair: the bear hood). */
const covers = (c: CatalogPart | undefined) => !!c && (c.hatCut !== undefined || c.hidesBackHair);
/** A carried hat's inner surface, once per transfer and hat (its id and fits). */
const SHELLS = new WeakMap<HeadTransfer, Map<string, HatShell>>();
function shellOf(t: HeadTransfer, key: string, g: THREE.BufferGeometry) {
  let m = SHELLS.get(t);
  if (!m) SHELLS.set(t, m = new Map());
  let s = m.get(key);
  if (!s) m.set(key, s = hatShell(g, t.dst.centre, 61, 120));
  return s;
}
/** How far each layer of a band (HairFit.band) lies over the one under it, and its backing under the first (metres). */
const LAYER = 0.0008, BACKING = 0.0005;
/**
 * Each vertex's layer in a piece: its connected sheets (vertices joined by position), the biggest (most triangles; then
 * the higher) 0, so a band's main wraps lie under its scraps and pin whatever the fit.
 */
function layers(g: THREE.BufferGeometry) {
  const pos = g.getAttribute("position"), idx = g.index, ids = new Map<string, number>(), up: number[] = [], v: number[] = [];
  const root = (a: number): number => up[a] === a ? a : (up[a] = root(up[a]));
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    if (!ids.has(k)) { ids.set(k, up.length); up.push(up.length); }
    v.push(ids.get(k)!);
  }
  const n = idx ? idx.count : pos.count, at = (j: number) => v[idx ? idx.getX(j) : j];
  for (let t = 0; t < n; t += 3) { const a = root(at(t)); up[root(at(t + 1))] = a; up[root(at(t + 2))] = a; }
  const size = new Map<number, [number, number]>();
  for (let t = 0; t < n; t += 3) { const r = root(at(t)), s = size.get(r) ?? [0, 0]; s[0]++; s[1] += pos.getY(idx ? idx.getX(t) : t); size.set(r, s); }
  const rank = new Map([...size].sort((a, b) => b[1][0] - a[1][0] || b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([r], i) => [r, i]));
  return v.map(x => rank.get(root(x))!);
}
/**
 * The head pieces her body wears for a look (pass these to setHead, and load their GLBs): a hat or hood over the chosen
 * hairstyle instead of in place of it (look.ts wornParts hatsOverHair), and never a retired part (the round and square
 * glasses, David page 3).
 */
export const herHeadParts = (look: CharacterLook) => resolveParts(look, true).filter(p => onHead(p.id) && !PART_BY_ID.get(p.id)?.retired);
/** A piece's fit; dev: window.__herHair ({ [part id]: HairFit }) lays over it, read when the look's head pieces are set. */
const hairFit = (id: string): HairFit | undefined => process.env.NODE_ENV === "development" && typeof window !== "undefined"
  ? { ...HER_HAIR[id], ...(window as { __herHair?: Record<string, HairFit> }).__herHair?.[id] } : HER_HAIR[id];
/**
 * Today's head (the skull every head piece is fitted to): the V8_Head primitives of the base GLB's scene (skin and face
 * shell) measured round the skull's centre, and its eye line (the latitude of its face canvas's eye anchor). Once per
 * scene.
 */
/** The shared skull's centre (art/characters/skull, v10): the point every head piece's fit is measured round. */
const SKULL_CENTRE = [0, 0.7755, 0] as const;
export interface TodaysHead { surface: HeadSurface; eyeLat: number }
const TODAY = new WeakMap<THREE.Object3D, TodaysHead>();
export function todaysHead(base: THREE.Object3D): TodaysHead {
  let t = TODAY.get(base);
  if (t) return t;
  const parts: THREE.BufferGeometry[] = [], centre = new THREE.Vector3(...SKULL_CENTRE), eye = new THREE.Vector3();
  let best = Infinity;
  base.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !/V8_Head/.test(m.name + (m.parent?.name ?? ""))) return;
    parts.push(new THREE.BufferGeometry().setAttribute("position", m.geometry.getAttribute("position")).setIndex(m.geometry.index));
    const uv = m.geometry.getAttribute("uv"), pos = m.geometry.getAttribute("position");
    if ((Array.isArray(m.material) ? m.material[0] : m.material).name !== "M_Face" || !uv) return;
    for (let i = 0; i < uv.count; i++) {
      const d = (uv.getX(i) - FACE.anchors.eye[0]) ** 2 + (uv.getY(i) - FACE.anchors.eye[1]) ** 2;
      if (d < best) { best = d; eye.fromBufferAttribute(pos, i); }
    }
  });
  const surface = headSurface(mergeGeometries(parts, false)!, centre);
  TODAY.set(base, t = { surface, eyeLat: latLon(surface, eye).lat });
  return t;
}
/** Today's head to hers, once per pair. */
const TRANSFER = new WeakMap<TodaysHead, WeakMap<HeadSurface, HeadTransfer>>();
function transfer(today: TodaysHead, dst: HeadSurface, dstEye: number) {
  let m = TRANSFER.get(today);
  if (!m) TRANSFER.set(today, m = new WeakMap());
  let t = m.get(dst);
  if (!t) m.set(dst, t = headTransfer(today.surface, dst, today.eyeLat, dstEye));
  return t;
}

/**
 * Her head's fit for every face (face.ts HeadFaceFit). The chart puts today's eye and mouth anchors on David's markers
 * at today's proportions, but his own eyes on this head (Face_Eye_*) are larger than today's cells. So each eye style
 * grows toward them, up to `eyes`, and never past `eyeMax` of the canvas across or down (its cell at David's own fit),
 * so a style that is already big (big_shiny, teary, swirl) stays as it is and keeps clear of the other eye and the
 * mouth. A pair drawn as one cell (daze, nervous) is capped by its height alone. `mouthDown`: per mouth, canvas units it
 * sits lower on her head: the two cells drawn high over their anchor that would touch the grown eyes, and drool (drawn
 * wholly under its anchor) up off her short chin. Sized by the
 * cells shown (`shown`: the frame's eyes and mouth, a talking mouth), David's own fit by the look's.
 *
 * Per eye style (David, face-hair page 1 eyes card: "close dots need to be lower, stare needs to be further apart, dot
 * lash slightly higher, mochi slightly higher, raise all lower eyes slightly higher"): `eyeUp` canvas units up. Each
 * style whose drawing's middle (its ink's bounding box, at its size on her head, David's own fit included) sits more than
 * 0.05 below the default eye's is raised by 0.6 of how far it sits below 0.02, at most 0.08 (teary closed is left: its
 * tears hang below an eye line that is right). Close dots, drawn at brow height, comes down to the line (-0.14, by eye); `eyeApart`:
 * stare spreads. Fit data per style, so a new head refits them.
 *
 * Her face never turns into another face (David, page 1 motion card: "dont use any of these faces"): no expression or
 * emote swaps their eyes or mouth (every clip shows the look's own face, as a player's always has), and a talking mouth
 * steps between the look's own and `talk` (David's small open mouth, from his Dizzy face) instead of today's talk cells.
 * Dev: window.__herFaceFit lays over it.
 */
export const HER_FACE = {
  eyes: 1.3, eyeMax: 0.36, mouth: 1.1, extras: 1.1,
  mouthDown: { buck_tooth: 0.14, pill: 0.09, drool: -0.07 } as Record<string, number>,
  eyeUp: {
    offset: 0.08, tiny_dots: 0.08, big_shiny: 0.075, square_dots: 0.063, mochi: 0.059, doll_lash: 0.056, bean: 0.052,
    weird_eyes: 0.051, spiral: 0.049, retro_wink: 0.048, tired_lines: 0.038, cat_wide: 0.035, relieved: 0.029,
    squint_blush: 0.026, squint: 0.024, scribble: 0.022, yellow_eyes: 0.02, close_dots: -0.14,
  } as Record<string, number>,
  eyeApart: { stare: 0.04, close_dots: 0.12 } as Record<string, number>,
  talk: ["small_open"] as readonly string[],
};
export function herFaceFit(look: Pick<CharacterLook, "eyes" | "mouth">, shown: Pick<CharacterLook, "eyes" | "mouth"> = look): HeadFaceFit {
  const items = FACE.layers.eyes.items, e = items[shown.eyes] ?? items[FACE.layers.eyes.default], [, , w, h] = e.open;
  const own = faceLift(look).eyesSize, across = e.left === null ? 0 : (w / FACE.density) * own, down = (h / FACE.density) * own;
  const eyesSize = THREE.MathUtils.clamp(HER_FACE.eyeMax / Math.max(across, down), 1, HER_FACE.eyes);
  const fit = { eyesSize, mouthSize: HER_FACE.mouth, extrasSize: HER_FACE.extras, mouthUp: 0 - (HER_FACE.mouthDown[shown.mouth] ?? 0),
    eyesUp: HER_FACE.eyeUp[shown.eyes] ?? 0, eyesApart: HER_FACE.eyeApart[shown.eyes] ?? 0 };
  return process.env.NODE_ENV === "development" && typeof window !== "undefined"
    ? { ...fit, ...(window as { __herFaceFit?: Partial<HeadFaceFit> }).__herFaceFit } : fit;
}

export class HerDress {
  private readonly head: THREE.SkinnedMesh;
  private readonly skin = new THREE.MeshPhysicalMaterial({ name: "HerSkin", ...MATTE });
  private readonly face: FaceMaterial;
  private readonly anim = Object.assign(new FaceAnimator(), { keep: true, talkCells: HER_FACE.talk });
  private readonly surface: HeadSurface;
  private readonly eyeLat: number;
  /** Her head's lowest point (her bind space): long hair eases clear of her body below it (herHair.ts HairFit). */
  private readonly chin: number;
  /** The head pieces on her Head bone, and their key (part ids, tints, maps, fits). */
  private hair: THREE.Mesh | null = null;
  private hairKey = "";
  private look: CharacterLook | null = null;
  private lookKey = "";
  private shown = "";

  constructor(readonly root: THREE.Object3D, atlas: THREE.Texture) {
    this.head = root.getObjectByName("Head_Geo") as THREE.SkinnedMesh;
    this.face = createFaceMaterial(atlas);
    const f = faced(this.head, root);
    this.head.geometry = f.geometry;
    this.surface = f.surface;
    this.eyeLat = f.eyeLat;
    this.head.geometry.computeBoundingBox();
    this.chin = this.head.geometry.boundingBox!.min.y;
    this.head.material = this.face.material;
    root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m === this.head) return;
      if (m.name.startsWith("Face_")) m.visible = false;
      else m.material = this.skin;
    });
  }

  setAtlas2(tex: THREE.Texture) { this.face.setAtlas2(tex); }

  /**
   * The look's head pieces (`parts` and their loaded `scenes`, as resolveParts and Character load them; the others are
   * skipped), carried from today's head (`today`: todaysHead of the base GLB's scene, the skull they are fitted to) to
   * hers, drawn with `material` (today's shared character material).
   */
  setHead(parts: readonly ResolvedPart[], scenes: readonly THREE.Object3D[], today: TodaysHead, material: THREE.Material) {
    const worn = parts.map((p, i) => ({ p, scene: scenes[i] })).filter(({ p }) => onHead(p.id));
    const key = JSON.stringify(worn.map(({ p }) => [p.id, p.tints, p.map ?? null, p.fit, hairFit(p.id) ?? null]));
    if (key === this.hairKey) return;
    this.hairKey = key;
    if (this.hair) { this.hair.removeFromParent(); this.hair.geometry.dispose(); this.hair = null; }
    if (!worn.length) return;
    const t = transfer(today, this.surface, this.eyeLat);
    // A covering hat (or the hood) is worn over the hairstyle (herHeadParts) without its own tuck of hair, and tucks in
    // the hair at or beyond its inner surface (herHair.ts tuckUnderHat): the crown never pops through, the bangs and the
    // length below the brim show (David, page 3).
    const carried = worn.map(({ p, scene }) => {
      const bones = skinnedPrimitives(scene)[0].skeleton.bones, c = PART_BY_ID.get(p.id);
      const keep = c?.hidesBackHair ? (m: string) => m !== "M_Hair" : undefined;
      const fit = hairFit(p.id), g0 = carryGeometry(mergeLook([{ root: scene, tints: p.tints, map: p.map, fit: p.fit, keep }], bones), t, fit, this.chin);
      const g = fit?.hug !== undefined ? this.conform(g0, fit.clear ?? 0, fit) : g0;
      return { p, c, g };
    });
    const hat = carried.find(({ c }) => covers(c));
    if (hat) {
      const shell = shellOf(t, `${hat.p.id}|${hat.p.fit}|${JSON.stringify(hairFit(hat.p.id) ?? null)}`, hat.g);
      for (const { c, g } of carried) if (c?.full) tuckUnderHat(g, shell);
    }
    if (process.env.NODE_ENV === "development" && typeof window !== "undefined")
      (window as { __herClear?: Record<string, number[]> }).__herClear = Object.fromEntries(carried.filter(({ c }) => c?.group === "face").map(({ p, g }) => [p.id, this.clearance(g)]));
    const pieces = carried.map(({ g }) => g);
    const geometry = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces, false)!;
    const mesh = this.hair = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    // Her head's bind space under the Head bone: the bone's inverse bind (and the head mesh's bind).
    const skeleton = this.head.skeleton, bone = skeleton.bones.findIndex(b => b.name === "Head");
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(skeleton.boneInverses[bone]).multiply(this.head.bindMatrix);
    skeleton.bones[bone].add(mesh);
  }

  /** Her head mesh's surface along the ray from its centre through `p` (the outermost hit), or null. */
  private skinAt(p: THREE.Vector3) {
    const c = this.surface.centre;
    this.ray.set(c, this.dir.copy(p).sub(c).normalize());
    const hits = this.ray.intersectObject(this.headMesh, false);
    return hits.length ? hits[hits.length - 1].distance : null;
  }
  private readonly ray = new THREE.Raycaster();
  private readonly dir = new THREE.Vector3();
  private get headMesh() { return this.headRay ??= new THREE.Mesh(this.head.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); }
  private headRay: THREE.Mesh | null = null;
  /**
   * A piece worn on her skin laid onto her head mesh (David, page 3: "bandage not on face properly"): each vertex keeps its
   * height over the carry's surface and is set that far, at least `clear`, over her real skin along its ray, so no strip
   * stands off her cheek or jaw.
   */
  private conform(g: THREE.BufferGeometry, clear: number, { band, widen = 1, backing }: Pick<HairFit, "band" | "widen" | "backing"> = {}) {
    const pos = g.getAttribute("position") as THREE.BufferAttribute, p = new THREE.Vector3(), c = this.surface.centre;
    const height = (i: number) => { p.fromBufferAttribute(pos, i); const { lat, lon } = latLon(this.surface, p); return p.distanceTo(c) - radiusAt(this.surface, lat, lon); };
    // A band (David, page 3: "bandage make it wrap the head properly"): each layer, innermost first, at one height over her skin.
    const layer = band === undefined ? null : layers(g);
    const n = g.getAttribute("normal") as THREE.BufferAttribute | undefined, mid: number[] = [], count: number[] = [];
    if (layer) for (let i = 0; i < pos.count; i++) { const l = layer[i]; mid[l] = (mid[l] ?? 0) + pos.getY(i); count[l] = (count[l] ?? 0) + 1; }
    for (let i = 0; i < pos.count; i++) {
      const h = height(i);
      // each layer of a band widened up and down about its middle, closing the gaps between them
      if (layer) p.y = mid[layer[i]] / count[layer[i]] + (p.y - mid[layer[i]] / count[layer[i]]) * widen;
      const len = p.distanceTo(c), skin = this.skinAt(p);
      if (skin === null) continue;
      p.sub(c).multiplyScalar((skin + (layer ? band! + LAYER * layer[i] : Math.max(h, clear))) / len).add(c);
      pos.setXYZ(i, p.x, p.y, p.z);
      // a band's normals point straight out from her head: it shades as cloth lying on it, not as the source's loose rolls
      if (layer && n) { p.sub(c).normalize(); n.setXYZ(i, p.x, p.y, p.z); }
    }
    pos.needsUpdate = true;
    if (n) n.needsUpdate = true;
    g.computeBoundingSphere();
    return layer && backing ? mergeGeometries([g, this.backing(g, layer, backing, band! - BACKING)], false)! : g;
  }
  /**
   * A solid band under a band's torn strips, so no skin shows through them (David, page 3: "make it wrap the head
   * properly"): a closed ring round her head from `top` to `bottom` (radians over her eye line), laid `h` over her skin.
   * Every vertex takes the attributes of one of the main wrap's vertices (its uv and colour: the cloth's own).
   */
  private backing(g: THREE.BufferGeometry, layer: number[], [top, bottom]: [number, number], h: number) {
    const c = this.surface.centre, COLS = 240, ROWS = 20, count = COLS * (ROWS + 1);
    // the main wrap's typical texel: its vertex nearest the median of its uvs (an edge vertex can sit on another colour)
    const uv = g.getAttribute("uv"), main = [...layer.keys()].filter(i => layer[i] === 0), mid = (f: (i: number) => number) => main.map(f).sort((x, y) => x - y)[main.length >> 1];
    const mu = mid(i => uv.getX(i)), mv = mid(i => uv.getY(i));
    const src = main.reduce((best, i) => Math.hypot(uv.getX(i) - mu, uv.getY(i) - mv) < Math.hypot(uv.getX(best) - mu, uv.getY(best) - mv) ? i : best, main[0]);
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
      const b = new THREE.BufferAttribute(new (a.array.constructor as new (n: number) => THREE.TypedArray)(count * a.itemSize), a.itemSize, a.normalized);
      for (let i = 0; i < count; i++) for (let k = 0; k < a.itemSize; k++) b.setComponent(i, k, a.getComponent(src, k));
      out.setAttribute(name, b);
    }
    const P = out.getAttribute("position"), N = out.getAttribute("normal"), p = new THREE.Vector3(), d = new THREE.Vector3(), index: number[] = [];
    for (let r = 0; r <= ROWS; r++) for (let j = 0; j < COLS; j++) {
      const lat = this.eyeLat + top + ((bottom - top) * r) / ROWS, lon = -Math.PI + (2 * Math.PI * j) / COLS;
      d.set(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
      const skin = this.skinAt(p.copy(c).add(d)) ?? radiusAt(this.surface, lat, lon);
      p.copy(c).addScaledVector(d, skin + h);
      P.setXYZ(r * COLS + j, p.x, p.y, p.z);
      N?.setXYZ(r * COLS + j, d.x, d.y, d.z);
      if (r < ROWS) { const a = r * COLS + j, b = r * COLS + ((j + 1) % COLS); index.push(a, a + COLS, b, b, a + COLS, b + COLS); }
    }
    out.setIndex(index);
    return g.index ? out : out.toNonIndexed();
  }
  /** Dev: a piece's least and greatest height over her head mesh (metres; negative: inside it), ray by ray from its centre. */
  private clearance(g: THREE.BufferGeometry) {
    const pos = g.getAttribute("position"), p = new THREE.Vector3(), c = this.surface.centre;
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const skin = this.skinAt(p);
      if (skin === null) continue;
      const h = p.distanceTo(c) - skin;
      min = Math.min(min, h); max = Math.max(max, h);
    }
    return [Math.round(min * 10000) / 10000, Math.round(max * 10000) / 10000];
  }

  setLook(look: CharacterLook) {
    this.look = look;
    this.lookKey = JSON.stringify([look.skin, look.eyes, look.mouth, look.extras, look.place ?? null]);
    this.skin.color.set(PALETTE.skin[look.skin]);
    this.shown = "";
  }

  /**
   * Blink, talk and expression for this frame (the clip shown, and `motion`'s talk countdown, which this runs down, and
   * forced face): uniform writes only, and only when the frame changes.
   */
  update(dt: number, clip: string | null, motion: { talk?: number; face?: FaceOverride | null }) {
    if (!this.look) return;
    const talking = (motion.talk ?? 0) > 0;
    if (talking) motion.talk = Math.max(0, motion.talk! - dt);
    // Never another face (HER_FACE): no clip's or a forced expression; a forced eye frame or mouth still shows.
    const pose = this.anim.update(dt, this.look, clip, talking, motion.face && { ...motion.face, expression: undefined });
    const fit = herFaceFit(this.look, pose), key = `${this.lookKey}|${poseKey(pose)}|${fit.eyesSize},${fit.mouthSize},${fit.extrasSize},${fit.mouthUp},${fit.eyesUp},${fit.eyesApart}`;
    if (key === this.shown) return;
    this.shown = key;
    this.face.set(PALETTE.skin[this.look.skin], faceSlots(this.look, pose, fit));
  }

  dispose() { this.face.dispose(); this.skin.dispose(); this.hair?.geometry.dispose(); (this.headRay?.material as THREE.Material | undefined)?.dispose(); }
}
