// Her rig posed from a CreatorAnims-style table, through roblox-anim.mjs's own bake (as the clip file would carry it),
// and measured against the boat (boat.mjs). Her root: the boat's Kneel point, facing -x (ModelBody yaw -pi/2).
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { sequencesIn, bake } from "/Users/DavidLiu/Developer/uwotsi/.claude/worktrees/creator-v2/web/scripts/roblox-anim.mjs";
import { hits } from "./boat.mjs";
const D = Math.PI / 180;
export async function loadHer(file, parentFrom) {
  const buf = readFileSync(file);
  const g = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
  const root = g.scene; root.updateMatrixWorld(true);
  const bones = {}; root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const rig = { bones: {}, hip: bones.LowerTorso.getWorldPosition(new THREE.Vector3()).y };
  const rest = {};
  for (const [n, b] of Object.entries(bones)) { rig.bones[n] = { parent: b.parent?.isBone ? b.parent.name : null, t: b.position.toArray(), q: b.quaternion.toArray() }; rest[n] = [b.position.clone(), b.quaternion.clone()]; }
  const parent = sequencesIn(readFileSync(parentFrom, "utf8")).sequences[0].parent;
  const meshes = {}; root.traverse(o => { if (o.isSkinnedMesh && !o.name.startsWith("Face_")) meshes[o.name.replace(/_Geo$/, "")] = o; });
  return { root, bones, rig, rest, parent, meshes, clips: g.animations };
}
/** A table { joint: [pitch, yaw, roll, x, y, z] } (degrees, studs) as one key, baked and set on her bones. */
export function setPose(her, table) {
  const joints = {};
  for (const [j, r] of Object.entries(table)) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * D, r[1] * D, r[2] * D, "XYZ"));
    joints[j] = [{ t: 0, p: [r[3] ?? 0, r[4] ?? 0, r[5] ?? 0], q: [q.x, q.y, q.z, q.w], style: 5, dir: 2 }];
  }
  const clip = bake({ name: "P", loop: false, duration: 0, joints, parent: her.parent }, her.rig, { fps: 30, hipStuds: 2.93 });
  for (const [n, [p, q]] of Object.entries(her.rest)) { her.bones[n].position.copy(p); her.bones[n].quaternion.copy(q); }
  for (const [b, tr] of Object.entries(clip.tracks)) { const o = her.bones[b]; if (!o) continue; o.quaternion.fromArray(tr.q, 0); if (tr.p) o.position.fromArray(tr.p, 0); }
}
/** Her clip (from the file) at time t. */
export function setClip(her, name, t) {
  const c = her.clips.find(a => a.name === name); const m = new THREE.AnimationMixer(her.root);
  for (const [n, [p, q]] of Object.entries(her.rest)) { her.bones[n].position.copy(p); her.bones[n].quaternion.copy(q); }
  m.clipAction(c).play(); m.setTime(t);
}
export function place(her, kx, kz) { her.root.position.set(kx, 0, kz); her.root.rotation.set(0, -Math.PI / 2, 0); her.root.updateMatrixWorld(true); }
const v = new THREE.Vector3();
export function verts(her, part, step = 1) {
  const o = her.meshes[part], p = o.geometry.attributes.position, out = [];
  for (let i = 0; i < p.count; i += step) { o.getVertexPosition(i, v); out.push(v.clone().applyMatrix4(o.matrixWorld)); }
  return out;
}
const X = new THREE.Vector3(-1, 0, 0), DOWN = new THREE.Vector3(0, -1, 0), o3 = new THREE.Vector3();
/** How far p is into the boat (m, 0 if free). cavityOnly: legs must be inside the hull's cavity (a ray from the centreline reaches them). */
/** Legs: signed, how far past the hull's inside wall along the centreline's ray (negative: clear by that much). */
export function wall(boat, p) {
  const ax = Math.abs(p.x), ha = hits(boat, o3.set(0, Math.max(p.y, 0.012), p.z), X.set(Math.sign(p.x) || -1, 0, 0));
  return ha.length ? ax - ha[0].d : -1;
}
export function depth(boat, p, cavityOnly) {
  if (p.y < 0 && Math.abs(p.x) < 0.83) return -p.y;
  const ax = Math.abs(p.x);
  const ha = hits(boat, o3.set(0, Math.max(p.y, 0.012), p.z), X.set(Math.sign(p.x) || -1, 0, 0));
  const da = ha.length && ha[0].d < ax ? ax - ha[0].d : 0;
  const bench = 0;
  if (cavityOnly || da === 0) return Math.max(da, bench);
  const hb = hits(boat, o3.set(p.x, 3, p.z), DOWN);
  const db = hb.length && hb[0].d < 3 - p.y ? hb[0].y - p.y : 0;
  return Math.max(Math.min(da, db), bench);
}
/** The rail's top under (x, z): the first surface down from above, if it is the gunwale (outboard of the cavity). */
export function railTop(boat, x, z) {
  const hb = hits(boat, o3.set(x, 3, z), DOWN);
  return hb.length && hb[0].y > 0.4 ? hb[0].y : null;
}
