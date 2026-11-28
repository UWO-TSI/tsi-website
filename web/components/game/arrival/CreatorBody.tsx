"use client";
/**
 * The creator's body (lane creator-v2): her 2 m model body (ModelBody.tsx) wearing a look. Look in, dressed body out.
 * The coordinator gave this lane the player's dressing for the creator (2026-11-28): face, hair and tops on her body.
 *
 * - Face: drawn on her own head with the face material (lib/game/character/dressHer.ts faceUvs), her plain face hidden.
 * - Hair, hats and glasses: today's meshes on her Head bone, fitted from today's head to hers (hair is rigid on a head).
 * - Tops and one-pieces: today's garments carried onto her body part by part (dressHer.ts refitGarment), skinned to her
 *   bones, with their colours and prints.
 * - Skin in the look's skin colour. Bottoms and shoes are still her parts tinted in the garment's colour (they wait:
 *   the creator frames her head to shirt).
 *
 * The materials come from a hidden today's-body Character wearing the same look: its face material (kept blinking, the
 * look's eyes, mouth and accents) and the shared body material (vertex colours, the hair atlas, the design atlas).
 */
import { Suspense, useDeferredValue, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import Character, { type CharacterMotion } from "@/components/game/character/Character";
import ModelBody from "@/components/game/character/ModelBody";
import { BASE_URL, DESIGNS, designUse, FACE, PALETTE, PART_BY_ID, resolveParts, type CharacterLook, type ResolvedPart } from "@/lib/game/character/look";
import { MATTE } from "@/lib/game/character/faceMaterial";
import { materialName, mergeLook, skinnedPrimitives } from "@/lib/game/character/rig";
import { faceUvs, radiusGrid, refitGarment, type PartMap } from "@/lib/game/character/dressHer";

export type BodyBuild = "girl" | "boy";
/** What still only tints her parts (the creator frames head to shirt): bottoms and shoes, short and long. */
const PAINT: Record<string, { short: string[]; long: string[] }> = {
  bottom: { short: ["LowerTorso", "LeftUpperLeg", "RightUpperLeg"], long: ["LeftLowerLeg", "RightLowerLeg"] },
  shoes: { short: ["LeftFoot", "RightFoot"], long: [] },
};
const LONG = /trouser|jogger|jeans|pants|long/;
const onHead = (p: ResolvedPart) => { const c = PART_BY_ID.get(p.id); return c?.slot === "back" || c?.slot === "bangs" || (c?.slot === "accessory" && (c.group === "face" || c.group === "head")); };
const worn = (p: ResolvedPart) => { const c = PART_BY_ID.get(p.id); return c?.slot === "top" || c?.slot === "onepiece" || (c?.slot === "accessory" && !onHead(p)); };
/** A garment's colour: its first tint, else its first material's own colour. */
function garmentHex(p: ResolvedPart, scene: THREE.Object3D) {
  const t = Object.values(p.tints)[0];
  if (t) return t;
  const m = skinnedPrimitives(scene)[0]?.material as THREE.MeshStandardMaterial | undefined;
  return m?.color ? `#${m.color.getHexString()}` : "#cccccc";
}

/** Dev tuning (window.__creatorFit): today's head to hers, laid over the measured fit (m, her bind space; a scale factor). */
// dy: today's hair sits 5 cm higher on her head than the heads' centres put it, so the fringe clears her eyes (David's
// face markers set them a little lower on her head than today's head has its eyes).
const FIT = { dx: 0, dy: 0.05, dz: 0, scale: 1 };
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") (window as unknown as { __creatorFit?: typeof FIT }).__creatorFit = FIT;

const bare = (name: string) => name.replace(/^mixamorig:?/, "");
/** A skeleton's joints where they sit in its bind space (by bare name). */
function joints(mesh: THREE.SkinnedMesh) {
  const out = new Map<string, THREE.Vector3>(), m = new THREE.Matrix4();
  mesh.skeleton.bones.forEach((b, i) => out.set(bare(b.name), new THREE.Vector3().setFromMatrixPosition(m.copy(mesh.bindMatrixInverse).multiply(m.clone().copy(mesh.skeleton.boneInverses[i]).invert()))));
  return out;
}
const rayMesh = (g: THREE.BufferGeometry) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

/**
 * The parts a garment is carried across (today's body to hers): the torso from the hips to the neck, the upper arms,
 * the forearms, the thighs and the shins. Measured once per pair of bodies.
 */
const PARTS = new WeakMap<THREE.BufferGeometry, PartMap[]>();
function partMaps(base: THREE.Object3D, herMeshes: THREE.SkinnedMesh[], head: THREE.SkinnedMesh) {
  const done = PARTS.get(head.geometry);
  if (done) return done;
  const v7Body = skinnedPrimitives(base).find(m => materialName(m) === "M_Skin" && !/V8_Head/.test(m.name + (m.parent?.name ?? "")))!;
  const J = joints(v7Body), H = joints(head), skin7 = [rayMesh(v7Body.geometry)];
  const her = (...names: string[]) => names.map(n => herMeshes.find(m => m.name === `${n}_Geo`)).filter((m): m is THREE.SkinnedMesh => !!m).map(m => rayMesh(m.geometry));
  // Her pelvis is rigid and reaches up the back of her chest: everything up to its top rides it, so bending at the
  // waist never pushes it out through the garment.
  const pelvis = herMeshes.find(m => m.name === "LowerTorso_Geo")!.geometry;
  if (!pelvis.boundingBox) pelvis.computeBoundingBox();
  const upperY = pelvis.boundingBox!.max.y;
  // The torso runs from between the leg sockets (not the hip pivot: her pelvis is long where today's is stubby, and a
  // hem belongs just above the legs on both) up to the neck.
  const mid = (M: Map<string, THREE.Vector3>, a: string, b: string) => M.get(a)!.clone().add(M.get(b)!).multiplyScalar(0.5);
  J.set("Pelvis", mid(J, "LeftUpLeg", "RightUpLeg"));
  H.set("Pelvis", mid(H, "LeftUpperLeg", "RightUpperLeg"));
  const part = (s: [string, string], d: [string, string], dSkin: THREE.Mesh[], bones: string[], bone: string | ((y: number) => string)): PartMap => ({
    src: { from: J.get(s[0])!, to: J.get(s[1])!, radius: radiusGrid(J.get(s[0])!, J.get(s[1])!, skin7) },
    dst: { from: H.get(d[0])!, to: H.get(d[1])!, radius: radiusGrid(H.get(d[0])!, H.get(d[1])!, dSkin, true) },
    bones, her: typeof bone === "string" ? () => bone : bone,
  });
  const maps: PartMap[] = [part(["Pelvis", "Head"], ["Pelvis", "Head"], her("LowerTorso", "UpperTorso"), ["Hips", "Spine", "Spine1", "Spine2", "Neck", "LeftShoulder", "RightShoulder"], y => (y < upperY ? "LowerTorso" : "UpperTorso"))];
  for (const side of ["Left", "Right"]) maps.push(
    part([`${side}Arm`, `${side}ForeArm`], [`${side}UpperArm`, `${side}LowerArm`], her(`${side}UpperArm`), [`${side}Arm`], `${side}UpperArm`),
    part([`${side}ForeArm`, `${side}Hand`], [`${side}LowerArm`, `${side}Hand`], her(`${side}LowerArm`), [`${side}ForeArm`, `${side}Hand`], `${side}LowerArm`),
    part([`${side}UpLeg`, `${side}Leg`], [`${side}UpperLeg`, `${side}LowerLeg`], her(`${side}UpperLeg`), [`${side}UpLeg`], `${side}UpperLeg`),
    part([`${side}Leg`, `${side}Foot`], [`${side}LowerLeg`, `${side}Foot`], her(`${side}LowerLeg`), [`${side}Leg`, `${side}Foot`, `${side}ToeBase`], `${side}LowerLeg`),
  );
  PARTS.set(head.geometry, maps);
  return maps;
}
/** Her head with face-canvas UVs from David's face markers (dressHer.ts faceUvs), one per head geometry. */
const FACED = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function facedHead(src: THREE.BufferGeometry, meshes: THREE.SkinnedMesh[]) {
  const done = FACED.get(src);
  if (done) return done;
  const centre = (name: string) => { const g = meshes.find(m => m.name === name)!.geometry; g.computeBoundingBox(); return g.boundingBox!.getCenter(new THREE.Vector3()); };
  const g = src.clone();
  g.setAttribute("uv", new THREE.BufferAttribute(faceUvs(g.getAttribute("position"), { eyeR: centre("Face_Eye_R"), eyeL: centre("Face_Eye_L"), mouth: centre("Face_Mouth") }, FACE.anchors), 2));
  FACED.set(src, g);
  return g;
}

interface Dressed { parts: THREE.Object3D[]; mats: THREE.Material[]; head: { mesh: THREE.SkinnedMesh; geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] } }
/**
 * Dress one instance of her body, module scope (the react compiler forbids writing through hook values). Returns what it
 * made, to undo.
 */
function dress(root: THREE.Object3D, look: CharacterLook, parts: ResolvedPart[], scenes: THREE.Object3D[], base: THREE.Object3D,
  lent: { body: THREE.Material; face: THREE.Material }): Dressed | null {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && !o.userData.dressed) meshes.push(o as THREE.SkinnedMesh); });
  const head = meshes.find(m => m.name === "Head_Geo");
  const v7Head = skinnedPrimitives(base).find(m => materialName(m) === "M_Skin" && /V8_Head/.test(m.name + (m.parent?.name ?? "")));
  if (!head || !v7Head) return null;
  const done: Dressed = { parts: [], mats: [], head: { mesh: head, geometry: head.geometry, material: head.material } };
  // Skin, and the bottoms and shoes still painted on.
  const paint = new Map<string, string>();
  parts.forEach((p, i) => {
    const slot = PART_BY_ID.get(p.id)?.slot, rule = slot && PAINT[slot];
    if (!rule) return;
    const hex = garmentHex(p, scenes[i]);
    for (const n of [...rule.short, ...(LONG.test(p.id) ? rule.long : [])]) paint.set(`${n}_Geo`, hex);
  });
  const skin = PALETTE.skin[look.skin] ?? "#f2c9a8";
  for (const m of meshes) {
    if (m.name.startsWith("Face_")) { m.visible = false; continue; }
    if (m === head) continue;
    if (process.env.NODE_ENV !== "production" && new URLSearchParams(location.search).has("noskin")) m.visible = false;
    const mat = new THREE.MeshPhysicalMaterial({ ...MATTE, color: paint.get(m.name) ?? skin });
    done.mats.push(mat);
    m.material = mat;
  }
  // The face on her own head.
  head.geometry = facedHead(head.geometry, meshes);
  head.material = lent.face;
  // Today's head to hers, both in their own bind space: centred, scaled by width.
  const a = (v7Head.geometry.boundingBox ?? (v7Head.geometry.computeBoundingBox(), v7Head.geometry.boundingBox!)).clone();
  const b = (done.head.geometry.boundingBox ?? (done.head.geometry.computeBoundingBox(), done.head.geometry.boundingBox!)).clone();
  const ca = a.getCenter(new THREE.Vector3()), cb = b.getCenter(new THREE.Vector3());
  const s = ((b.max.x - b.min.x) / (a.max.x - a.min.x)) * FIT.scale;
  const fit = new THREE.Matrix4().makeTranslation(cb.x + FIT.dx, cb.y + FIT.dy, cb.z + FIT.dz).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-ca.x, -ca.y, -ca.z));
  const bones7: THREE.Bone[] = [];
  base.traverse(o => { if ((o as THREE.Bone).isBone) bones7.push(o as THREE.Bone); });
  // As Character's lookPieces: each part's tints, its mapped hair, David's fit, and a garment's printed design.
  const piece = (p: ResolvedPart, i: number) => ({ root: scenes[i], tints: p.tints, map: p.map, fit: p.fit,
    design: p.design === null ? null : { use: designUse(p.design), materials: DESIGNS.materials } });
  // Hair, hats and glasses: rigid under her Head bone (its inverse bind and the mesh's bind, then the fit).
  const hair = parts.map((p, i) => ({ p, i })).filter(({ p }) => onHead(p));
  if (hair.length) {
    const bi = head.skeleton.bones.findIndex(x => x.name === "Head");
    const mesh = new THREE.Mesh(mergeLook(hair.map(({ p, i }) => piece(p, i)), bones7), lent.body);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(head.skeleton.boneInverses[bi]).multiply(head.bindMatrix).multiply(fit);
    mesh.frustumCulled = false;
    head.skeleton.bones[bi].add(mesh);
    done.parts.push(mesh);
  }
  // Tops, one-pieces and body accessories: carried onto her body and skinned to her bones.
  const clothes = parts.map((p, i) => ({ p, i })).filter(({ p }) => worn(p));
  if (clothes.length) {
    const geo = refitGarment(mergeLook(clothes.map(({ p, i }) => piece(p, i)), bones7), bones7.map(x => bare(x.name)), partMaps(base, meshes, head),
      head.skeleton.bones.map(x => x.name), { matrix: fit, bone: "Head" });
    const mesh = new THREE.SkinnedMesh(geo, process.env.NODE_ENV !== "production" && new URLSearchParams(location.search).has("plainmat") ? new THREE.MeshStandardMaterial({ color: "#ff00ff", side: THREE.DoubleSide }) : lent.body);
    mesh.userData.dressed = true;
    mesh.frustumCulled = false;
    head.parent!.add(mesh);
    mesh.bind(head.skeleton, head.bindMatrix);
    done.parts.push(mesh);
  }
  return done;
}
function undress(d: Dressed | null) {
  if (!d) return;
  d.head.mesh.geometry = d.head.geometry;
  d.head.mesh.material = d.head.material;
  for (const o of d.parts) { o.removeFromParent(); (o as THREE.Mesh).geometry.dispose(); }
  for (const m of d.mats) m.dispose();
}

/** The body material and the face material a hidden today's-body Character keeps (the hair atlas, the blinking face). */
function lentMaterials(o: THREE.Object3D | null) {
  let body: THREE.Material | null = null, face: THREE.Material | null = null;
  o?.traverse(m => {
    const mat = (m as THREE.Mesh).material as THREE.Material | undefined;
    if (!mat || Array.isArray(mat)) return;
    if (mat.name === "CharacterBody") body = mat;
    if (mat.name === "CharacterFace") face = mat;
  });
  return body && face ? { body: body as THREE.Material, face: face as THREE.Material } : null;
}

function step(state: { dressed: Dressed | null; key: string }, wrap: THREE.Object3D | null, lender: THREE.Object3D | null, lookKey: string,
  look: CharacterLook, parts: ResolvedPart[], scenes: THREE.Object3D[], base: THREE.Object3D) {
  const key = lookKey + JSON.stringify(FIT);
  if (state.key === key || !wrap) return;
  const lent = lentMaterials(lender);
  if (!lent) return;
  let found = false;
  wrap.traverse(o => { if (o.name === "Head_Geo") found = true; });
  if (!found) return;
  undress(state.dressed);
  state.dressed = dress(wrap, look, parts, scenes, base, lent);
  state.key = key;
  if (process.env.NODE_ENV !== "production") { const w = window as unknown as { __creatorDressed?: number }; w.__creatorDressed = (w.__creatorDressed ?? 0) + 1; }
}

export default function CreatorBody({ look: asked, motion, build = "girl" }: { look: CharacterLook; motion: React.RefObject<CharacterMotion>; build?: BodyBuild }) {
  // While a newly chosen part loads, keep showing the previous look instead of suspending (as Character does).
  const look = useDeferredValue(asked);
  const parts = useMemo(() => resolveParts(look), [look]);
  const loaded = useGLTF([BASE_URL, ...parts.map(p => p.url)]);
  const scenes = useMemo(() => loaded.slice(1).map(g => g.scene), [loaded]);
  const wrap = useRef<THREE.Group>(null), lender = useRef<THREE.Group>(null);
  const state = useRef<{ dressed: Dressed | null; key: string }>({ dressed: null, key: "" });
  const lenderMotion = useRef<CharacterMotion>({ speed: 0, yaw: 0, lift: 0, pose: "Idle", play: null });
  const key = useMemo(() => JSON.stringify(look), [look]);
  useFrame(() => step(state.current, wrap.current, lender.current, key, look, parts, scenes, loaded[0].scene));
  return <>
    <group ref={wrap}><Suspense fallback={null}><ModelBody build={build} motion={motion} walkSpeed={1} /></Suspense></group>
    {/* Hidden: lends its face material (kept blinking) and the body material with the hair atlas. */}
    <group ref={lender} visible={false}><Character look={look} motion={lenderMotion} lod={false} faceSize={1024} keepFace /></group>
  </>;
}
