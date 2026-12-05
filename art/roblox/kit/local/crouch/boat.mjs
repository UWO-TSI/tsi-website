// The boat (static, its own frame) as one BVH of the parts she can touch, faces DoubleSide so back faces report.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshBVH } from "three-mesh-bvh";
export const BOAT_GLB = "/Users/DavidLiu/Developer/uwotsi/.claude/worktrees/creator-v2/web/public/assets/game/props/boat.glb";
export async function loadBoat(parts = ["Hull", "Rim", "Floor_1", "Bench"]) {
  const buf = readFileSync(BOAT_GLB), l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  const g = await new Promise((res, rej) => l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
  g.scene.updateMatrixWorld(true);
  const geos = [], tags = [];
  g.scene.traverse(o => { if (o.isMesh && parts.includes(o.name)) {
    const ge = o.geometry.clone().toNonIndexed(); for (const k of Object.keys(ge.attributes)) if (k !== "position") ge.deleteAttribute(k);
    ge.applyMatrix4(o.matrixWorld); geos.push(ge); tags.push([o.name, ge.attributes.position.count / 3]);
  } });
  const geo = mergeGeometries(geos); const bvh = new MeshBVH(geo);
  const tagOf = []; for (const [n, c] of tags) for (let i = 0; i < c; i++) tagOf.push(n);
  return { geo, bvh, tagOf };
}
const ray = new THREE.Ray(), tri = new THREE.Triangle(), nrm = new THREE.Vector3();
export function faceNormal(boat, fi, out = nrm) { const p = boat.geo.attributes.position; tri.a.fromBufferAttribute(p, fi * 3); tri.b.fromBufferAttribute(p, fi * 3 + 1); tri.c.fromBufferAttribute(p, fi * 3 + 2); return tri.getNormal(out); }
/** All hits along a ray, nearest first: { d, front (the face looks back at the ray), part }. */
export function hits(boat, o, dir) {
  ray.origin.copy(o); ray.direction.copy(dir).normalize();
  return boat.bvh.raycast(ray, THREE.DoubleSide).sort((a, b) => a.distance - b.distance).map(h => ({ d: h.distance, front: faceNormal(boat, h.faceIndex).dot(ray.direction) < 0, part: boat.tagOf[h.faceIndex], y: h.point.y, x: h.point.x }));
}
