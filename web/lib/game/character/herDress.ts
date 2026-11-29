/**
 * Dressing her 2 m R15 body (lane face-hair): a look in, her rig dressed. One per drawn body, over a SkeletonUtils clone
 * of her GLB (`r15_dl_<build>_g15_h115*.glb`). Used by ModelBody (the player), the creator and, later, the residents.
 *
 * - Skin: every body part and the head take the look's skin colour, matte (the face material's own light response).
 * - Face: today's painted face (face.ts, faceMaterial.ts) drawn on her own Head_Geo through the face canvas chart
 *   (herFace.ts), so there is no shell and no seam; David's placed face meshes (Face_*) are hidden. It blinks and
 *   talks; it never swaps to another face (HER_FACE).
 *
 * No React and no loading: the caller hands in the face atlas (and the second page once it arrives).
 */
import * as THREE from "three";
import { FACE, faceLift, PALETTE, type CharacterLook } from "./look";
import { FaceAnimator, faceSlots, poseKey, type FaceOverride, type HeadFaceFit } from "./face";
import { createFaceMaterial, MATTE, type FaceMaterial } from "./faceMaterial";
import { facedHead } from "./herFace";

/** Her head geometry with the face canvas, one per source head geometry (every clone of a build shares it). */
const FACED = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function faced(head: THREE.SkinnedMesh, root: THREE.Object3D) {
  let g = FACED.get(head.geometry);
  if (g) return g;
  const centre = (name: string) => {
    const m = root.getObjectByName(name) as THREE.Mesh;
    m.geometry.computeBoundingBox();
    return m.geometry.boundingBox!.getCenter(new THREE.Vector3());
  };
  g = facedHead(head.geometry, { eyeR: centre("Face_Eye_R"), eyeL: centre("Face_Eye_L"), mouth: centre("Face_Mouth") }, FACE.anchors).geometry;
  FACED.set(head.geometry, g);
  return g;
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
  eyeApart: { stare: 0.04 } as Record<string, number>,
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
  private look: CharacterLook | null = null;
  private lookKey = "";
  private shown = "";

  constructor(readonly root: THREE.Object3D, atlas: THREE.Texture) {
    this.head = root.getObjectByName("Head_Geo") as THREE.SkinnedMesh;
    this.face = createFaceMaterial(atlas);
    this.head.geometry = faced(this.head, root);
    this.head.material = this.face.material;
    root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m === this.head) return;
      if (m.name.startsWith("Face_")) m.visible = false;
      else m.material = this.skin;
    });
  }

  setAtlas2(tex: THREE.Texture) { this.face.setAtlas2(tex); }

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
    const fit = herFaceFit(this.look, pose), key = `${this.lookKey}|${poseKey(pose)}|${fit.eyesSize},${fit.mouthSize},${fit.extrasSize},${fit.mouthUp}`;
    if (key === this.shown) return;
    this.shown = key;
    this.face.set(PALETTE.skin[this.look.skin], faceSlots(this.look, pose, fit));
  }

  dispose() { this.face.dispose(); this.skin.dispose(); }
}
