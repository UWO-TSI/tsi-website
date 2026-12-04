// Everything the solver scores, for her as posed now (placed at the kneel point), in the boat's frame.
import * as THREE from "three"; import { MeshBVH } from "three-mesh-bvh"; import { hits } from "./boat.mjs"; import { verts, depth, railTop, wall } from "./her.mjs";
const LEGS = ["LeftUpperLeg", "LeftLowerLeg", "LeftFoot", "RightUpperLeg", "RightLowerLeg", "RightFoot"];
const REST = ["UpperTorso", "LowerTorso", "LeftUpperArm", "LeftLowerArm", "RightUpperArm", "RightLowerArm", "Head"];
// The hand's palm normal and finger direction on its bone (her rest A-pose, bones unrotated: the palm faces in and a little down).
const PALM = { Left: new THREE.Vector3(-0.865, -0.503, 0), Right: new THREE.Vector3(0.865, -0.503, 0) };
const FING = { Left: new THREE.Vector3(0.503, -0.865, 0), Right: new THREE.Vector3(-0.503, -0.865, 0) };
export const OVER = { aim: 0.2, dist: 4.0, azimuth: 3.7, elevation: 1.14 };
const W = (o, v = new THREE.Vector3()) => o.getWorldPosition(v);
/** herView's camera: the eye above the sea, and the mirror camera's eye (below it) looking at her real body. */
export function camera(her, view = OVER) {
  const head = her.bones.Head, chest = her.bones.Chest;
  const face = head.localToWorld(new THREE.Vector3(0, 0.2, 0.14));
  const aim = W(chest).lerp(face, 1 - view.aim); // real (unmirrored)
  const aimM = aim.clone().setY(-aim.y), ce = Math.cos(view.elevation);
  const eye = new THREE.Vector3(aimM.x + view.dist * ce * Math.cos(view.azimuth), aimM.y + view.dist * Math.sin(view.elevation), aimM.z + view.dist * ce * Math.sin(view.azimuth));
  return { eye, eyeM: eye.clone().setY(-eye.y), aim, aimM, face };
}
const r = new THREE.Vector3();
export function measure(boat, her, step = 1, view = OVER) {
  const m = { legPen: -1, legPenAt: null, restPen: 0, restPenAt: null, handPen: 0, kneeLow: 9, footLow: 9, legZmin: 9, legXmin: 9 };
  for (const part of LEGS) for (const p of verts(her, part, 1)) {
    const d = Math.max(wall(boat, p), p.y < 0 ? -0.02 : -1); if (d > m.legPen) { m.legPen = d; m.legPenAt = [part, ...p.toArray().map(x => +x.toFixed(3))]; }
    if (part.includes("LowerLeg")) m.kneeLow = Math.min(m.kneeLow, p.y); if (part.includes("Foot")) m.footLow = Math.min(m.footLow, p.y);
    m.legZmin = Math.min(m.legZmin, p.z); m.legXmin = Math.min(m.legXmin, p.x);
  }
  for (const part of REST) for (const p of verts(her, part, step)) { const d = depth(boat, p, false); if (d > m.restPen) { m.restPen = d; m.restPenAt = [part, ...p.toArray().map(x => +x.toFixed(3))]; } }
  const q = new THREE.Quaternion();
  for (const side of ["Left", "Right"]) {
    const hv = verts(her, side + "Hand", 1); let gap = 9, over = 0, pen = 0; const c = new THREE.Vector3();
    for (const p of hv) { c.add(p); pen = Math.max(pen, depth(boat, p, false)); const top = Math.abs(p.x) > 0.99 && Math.abs(p.x) < 1.11 ? railTop(boat, p.x, p.z) : null; if (top !== null) { over++; gap = Math.min(gap, p.y - top); } }
    c.divideScalar(hv.length);
    her.bones[side + "Hand"].getWorldQuaternion(q);
    m[side] = { gap, over: over / hv.length, pen, c: c.toArray(), palm: PALM[side].clone().applyQuaternion(q).toArray(), fing: FING[side].clone().applyQuaternion(q).toArray(),
      elbow: W(her.bones[side + "LowerArm"]).toArray(), shoulder: W(her.bones[side + "UpperArm"]).toArray() };
    m.handPen = Math.max(m.handPen, pen);
  }
  // From the mirror camera: how much of her torso the boat leaves in sight (by vertex), and where the face points.
  const cam = camera(her, view);
  // Her own head, arms and hands hide her chest too: a BVH of them as posed now.
  const occ = [];
  for (const part of ["Head", "LeftUpperArm", "LeftLowerArm", "LeftHand", "RightUpperArm", "RightLowerArm", "RightHand"]) {
    const o = her.meshes[part], vs = verts(her, part, 1), ix = o.geometry.index;
    for (let i = 0; i < ix.count; i++) occ.push(...vs[ix.getX(i)].toArray());
  }
  const og = new THREE.BufferGeometry(); og.setAttribute("position", new THREE.Float32BufferAttribute(occ, 3)); const obvh = new MeshBVH(og);
  const ray = new THREE.Ray();
  let seen = 0, n = 0; const hip = W(her.bones.LowerTorso), neck = W(her.bones.Head), ax = neck.clone().sub(hip); const len = ax.length(); ax.normalize();
  let lowestSeen = 1;
  for (const part of ["UpperTorso", "LowerTorso"]) for (const p of verts(her, part, step)) {
    // Only her torso's side toward the camera counts (its normal: out from the spine).
    const rel = p.clone().sub(hip), nrm = rel.clone().sub(ax.clone().multiplyScalar(rel.dot(ax))).normalize();
    const dir = r.subVectors(cam.eyeM, p); const dist = dir.length(); dir.normalize();
    if (nrm.dot(dir) <= 0) continue; n++;
    ray.origin.copy(p).addScaledVector(dir, 0.01); ray.direction.copy(dir);
    if (obvh.raycastFirst(ray, THREE.DoubleSide)) continue;
    const h = hits(boat, p.clone().addScaledVector(dir, 0.01), dir); if (!h.length || h[0].d > dist) { seen++; lowestSeen = Math.min(lowestSeen, rel.dot(ax) / len); }
  }
  m.torsoSeen = seen / n; m.torsoFrom = lowestSeen;
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(her.bones.Head.getWorldQuaternion(q));
  m.faceAngle = Math.acos(Math.min(1, fwd.dot(cam.eyeM.clone().sub(cam.face).normalize()))) * 180 / Math.PI;
  m.cam = { eye: cam.eye.toArray(), aim: cam.aimM.toArray() };
  m.hip = hip.toArray(); m.neck = neck.toArray(); m.head = cam.face.toArray();
  return m;
}
