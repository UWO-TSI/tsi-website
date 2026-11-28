"use client";
/**
 * The creator's body (lane creator-v2): her 2 m model body (ModelBody.tsx) wearing a look. Look in, dressed body out,
 * so the real refit (lane body-2m phase 7: hair, face and outfits fitted to her R15 body) slots in here later.
 *
 * STAND-IN until then (coordinator, 2026-11-28; the review page says so): today's hair and head accessories ride her
 * Head bone rigidly, fitted from today's head to hers; today's painted face shell is pressed onto the front of her head
 * (each vertex pushed along the view axis onto her skin), wearing the face material a hidden today's-body Character keeps
 * animated (blinks) and the shared body material its hair atlas lives in; her own plain face is hidden; her skin takes
 * the look's skin colour, and the clothes are her body parts tinted in the garment's colour (no cloth shapes).
 */
import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import Character, { type CharacterMotion } from "@/components/game/character/Character";
import ModelBody from "@/components/game/character/ModelBody";
import { BASE_URL, PALETTE, PART_BY_ID, resolveParts, type CharacterLook, type ResolvedPart } from "@/lib/game/character/look";
import { MATTE } from "@/lib/game/character/faceMaterial";
import { materialName, mergeLook, skinnedPrimitives } from "@/lib/game/character/rig";

export type BodyBuild = "girl" | "boy";
/** Her body part meshes each garment slot paints (rigid R15 parts), short and long. */
const PAINT: Record<string, { short: string[]; long: string[] }> = {
  top: { short: ["UpperTorso", "LeftUpperArm", "RightUpperArm"], long: ["LeftLowerArm", "RightLowerArm"] },
  bottom: { short: ["LowerTorso", "LeftUpperLeg", "RightUpperLeg"], long: ["LeftLowerLeg", "RightLowerLeg"] },
  onepiece: { short: ["UpperTorso", "LowerTorso", "LeftUpperArm", "RightUpperArm", "LeftUpperLeg", "RightUpperLeg"], long: [] },
  shoes: { short: ["LeftFoot", "RightFoot"], long: [] },
};
const LONG = /hoodie|_ls|sweat|jacket|coat|trouser|jogger|jeans|pants|long|robe|dress/;
const onHead = (p: ResolvedPart) => { const c = PART_BY_ID.get(p.id); return c?.slot === "back" || c?.slot === "bangs" || (c?.slot === "accessory" && (c.group === "face" || c.group === "head")); };
/** A garment's colour: its first tint, else its first material's own colour. */
function garmentHex(p: ResolvedPart, scene: THREE.Object3D) {
  const t = Object.values(p.tints)[0];
  if (t) return t;
  const m = skinnedPrimitives(scene)[0]?.material as THREE.MeshStandardMaterial | undefined;
  return m?.color ? `#${m.color.getHexString()}` : "#cccccc";
}

/** Dev tuning (window.__creatorFit): today's head to hers, laid over the measured fit (m, her bind space; a scale factor). */
const FIT = { dx: 0, dy: 0, dz: 0, scale: 1, faceOut: 0.003 };
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") (window as unknown as { __creatorFit?: typeof FIT }).__creatorFit = FIT;

interface Dressed { key: string; parts: THREE.Object3D[]; mats: THREE.Material[] }
/**
 * Dress one instance of her body, module scope (the react compiler forbids writing through hook values): tint her parts,
 * hide her plain face, and hang the fitted hair and face under her Head bone. Returns what it made, to undo.
 */
function dress(root: THREE.Object3D, look: CharacterLook, parts: ResolvedPart[], scenes: THREE.Object3D[], base: THREE.Object3D,
  lent: { body: THREE.Material; face: THREE.Material }): Dressed | null {
  let headMesh: THREE.SkinnedMesh | null = null;
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) { meshes.push(o as THREE.SkinnedMesh); if (o.name === "Head_Geo") headMesh = o as THREE.SkinnedMesh; } });
  if (!headMesh) return null;
  const head = headMesh as THREE.SkinnedMesh;
  const mats: THREE.Material[] = [];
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
    const mat = new THREE.MeshPhysicalMaterial({ ...MATTE, color: paint.get(m.name) ?? skin });
    mats.push(mat);
    m.material = mat;
  }
  // Today's head (its skin primitive) to hers, both in their own bind space: centred, scaled by width.
  const v7 = skinnedPrimitives(base).find(m => materialName(m) === "M_Skin" && /V8_Head/.test(m.name + (m.parent?.name ?? "")));
  const shell = skinnedPrimitives(base).find(m => materialName(m) === "M_Face");
  if (!v7 || !shell) return null;
  const a = (v7.geometry.boundingBox ?? (v7.geometry.computeBoundingBox(), v7.geometry.boundingBox!)).clone();
  const b = (head.geometry.boundingBox ?? (head.geometry.computeBoundingBox(), head.geometry.boundingBox!)).clone();
  const ca = a.getCenter(new THREE.Vector3()), cb = b.getCenter(new THREE.Vector3());
  const s = ((b.max.x - b.min.x) / (a.max.x - a.min.x)) * FIT.scale;
  const fit = new THREE.Matrix4().makeTranslation(cb.x + FIT.dx, cb.y + FIT.dy, cb.z + FIT.dz).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-ca.x, -ca.y, -ca.z));
  // Under her Head bone: its inverse bind and the mesh's bind, so the fitted pieces move with her head.
  const bi = head.skeleton.bones.findIndex(x => x.name === "Head");
  const bone = head.skeleton.bones[bi];
  const local = head.skeleton.boneInverses[bi].clone().multiply(head.bindMatrix).multiply(fit);
  const made: THREE.Object3D[] = [];
  const hang = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(local);
    mesh.frustumCulled = false;
    bone.add(mesh);
    made.push(mesh);
  };
  const hair = parts.map((p, i) => ({ p, i })).filter(({ p }) => onHead(p));
  if (hair.length) {
    const bones: THREE.Bone[] = [];
    base.traverse(o => { if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone); });
    hang(mergeLook(hair.map(({ p, i }) => ({ root: scenes[i], tints: p.tints, map: p.map, fit: p.fit })), bones), lent.body);
  }
  // The painted face: today's shell, fitted, each vertex pressed onto her head along +z (her face looks down +z).
  const g = shell.geometry.clone(), pos = g.getAttribute("position") as THREE.BufferAttribute;
  // Her head's own normals under the face, so it is lit exactly like the skin round it (no seam).
  const nor = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(inv0(fit));
  const hit = new THREE.Mesh(head.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster(), p = new THREE.Vector3(), inv = new THREE.Matrix4().copy(fit).invert();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(fit);
    ray.set(new THREE.Vector3(p.x, p.y, b.max.z + 0.2), new THREE.Vector3(0, 0, -1));
    const h = ray.intersectObject(hit, false)[0];
    if (h) p.set(p.x, p.y, h.point.z + FIT.faceOut);
    n.copy(h?.normal ?? n.set(0, 0, 1)).applyMatrix3(nm).normalize();
    p.applyMatrix4(inv);
    pos.setXYZ(i, p.x, p.y, p.z);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  g.deleteAttribute("skinIndex"); g.deleteAttribute("skinWeight");
  g.setAttribute("normal", nor);
  hang(g, lent.face);
  return { key: "", parts: made, mats };
}
const inv0 = (m: THREE.Matrix4) => m.clone().invert();
function undress(d: Dressed | null) {
  if (!d) return;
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

export default function CreatorBody({ look, motion, build = "girl" }: { look: CharacterLook; motion: React.RefObject<CharacterMotion>; build?: BodyBuild }) {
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
