/**
 * Dressing her 2 m R15 body (lane creator-v2; coordinator 2026-11-28: the creator's face, hair and tops on her body, for
 * real): today's look parts are modelled on today's body, so they are carried onto hers here.
 *
 * - The face: her head gets face-canvas UVs laid out from David's face markers in her model, so the face material draws
 *   on her own head (facedHead).
 * - Tops (and whatever else is skinned to the body): each vertex is carried from today's body to hers part by part. On
 *   each body part (the torso from the hips to the neck, each upper arm, each forearm) a vertex is placed by how far up
 *   the part it is, which way round, and how far out from the skin; it lands at the same place on her part, the same
 *   distance out from her skin (scaled to her size, never under a few millimetres). Her parts are rigid, so each vertex
 *   rides one of her bones (refitGarment).
 *
 * Pure three.js geometry: no React, no loading.
 */
import * as THREE from "three";

// ── The face ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** face_v7.json anchors used here (face canvas: U right across the face, W down). */
export interface FaceAnchors { eye: readonly number[]; eye_left: readonly number[]; eye_pair: readonly number[]; mouth: readonly number[] }
/** Her face markers (bind space, m): the centres of Face_Eye_R (her right, -x), Face_Eye_L and Face_Mouth. */
export interface FaceMarkers { eyeR: THREE.Vector3; eyeL: THREE.Vector3; mouth: THREE.Vector3 }

/**
 * Face-canvas UVs for her head: today's eye anchors land on her eye markers and the mouth anchor on her mouth marker.
 * Vertices on the back half of the head (behind the eyes by `depth`) are pushed far off the canvas sideways, so a
 * triangle round the side never sweeps a cell across the head.
 */
export function faceUvs(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, m: FaceMarkers, A: FaceAnchors, depth = 0.2) {
  const uv = new Float32Array(pos.count * 2);
  const eyeY = (m.eyeR.y + m.eyeL.y) / 2, midX = (m.eyeR.x + m.eyeL.x) / 2, back = (m.eyeR.z + m.eyeL.z) / 2 - depth;
  const ku = (A.eye_left[0] - A.eye[0]) / (m.eyeL.x - m.eyeR.x), kw = (A.mouth[1] - A.eye[1]) / (m.mouth.y - eyeY);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), u = A.eye_pair[0] + (x - midX) * ku;
    uv[i * 2] = pos.getZ(i) < back ? u + Math.sign(x - midX || 1) * 5 : u;
    uv[i * 2 + 1] = A.eye[1] + (pos.getY(i) - eyeY) * kw;
  }
  return uv;
}

// ── Garments ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** A body part as a cylinder: its axis from `from` to `to` (bind space), and how far out its skin is all round. */
export interface Segment { from: THREE.Vector3; to: THREE.Vector3; radius: RadiusGrid }
/** The skin's distance from the axis, sampled up the part (H rows over 0..1) and round it (T columns). */
export interface RadiusGrid { h: number; t: number; r: Float32Array }

const _z = new THREE.Vector3(0, 0, 1), _x = new THREE.Vector3(1, 0, 0);
/** The part's own frame: up its axis (d), and two directions round it (e1 toward the front, e2 = d x e1). */
export function frame(from: THREE.Vector3, to: THREE.Vector3) {
  const d = to.clone().sub(from), len = d.length();
  d.divideScalar(len || 1);
  const ref = Math.abs(d.dot(_z)) > 0.9 ? _x : _z;
  const e1 = ref.clone().addScaledVector(d, -ref.dot(d)).normalize(), e2 = new THREE.Vector3().crossVectors(d, e1);
  return { d, e1, e2, len };
}
type Frame = ReturnType<typeof frame>;
const _v = new THREE.Vector3();
/** A point as (h: how far up the axis, 0 at `from`, 1 at `to`; a: the angle round it; r: the distance out). */
export function toCyl(p: THREE.Vector3, from: THREE.Vector3, f: Frame) {
  _v.subVectors(p, from);
  const along = _v.dot(f.d), x = _v.dot(f.e1), y = _v.dot(f.e2);
  return { h: along / f.len, a: Math.atan2(y, x), r: Math.hypot(x, y) };
}
export function fromCyl(h: number, a: number, r: number, from: THREE.Vector3, f: Frame, out = new THREE.Vector3()) {
  return out.copy(from).addScaledVector(f.d, h * f.len).addScaledVector(f.e1, Math.cos(a) * r).addScaledVector(f.e2, Math.sin(a) * r);
}

/**
 * The skin's distance from a part's axis, by rays out from the axis to `skin` (meshes in the same space, their raw
 * geometry): H rows up the part, T round it. A ray that meets nothing keeps the nearest row's value (a part's ends).
 * `outer`: take the ray's last hit, not its first, where parts overlap (her rigid pelvis reaches up round her chest's
 * foot; a garment laid on the chest there would sit inside the pelvis). Only for skins that are just the part itself.
 */
export function radiusGrid(from: THREE.Vector3, to: THREE.Vector3, skin: THREE.Mesh[], outer = false, H = 28, T = 36): RadiusGrid {
  const f = frame(from, to), r = new Float32Array(H * T).fill(-1), ray = new THREE.Raycaster(), o = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < H; i++) for (let j = 0; j < T; j++) {
    const h = (i + 0.5) / H, a = (j / T) * Math.PI * 2;
    o.copy(from).addScaledVector(f.d, h * f.len);
    dir.copy(f.e1).multiplyScalar(Math.cos(a)).addScaledVector(f.e2, Math.sin(a));
    ray.set(o, dir);
    const hits = ray.intersectObjects(skin, false), hit = outer ? hits[hits.length - 1] : hits[0];
    if (hit) r[i * T + j] = hit.distance;
  }
  // Fill misses from the nearest row that hit, then any left from the part's mean.
  let sum = 0, n = 0;
  for (const v of r) if (v > 0) { sum += v; n++; }
  const mean = n ? sum / n : 0.05;
  for (let j = 0; j < T; j++) for (let i = 0; i < H; i++) if (r[i * T + j] < 0) {
    let best = -1;
    for (let k = 1; k < H && best < 0; k++) best = Math.max(i - k >= 0 ? r[(i - k) * T + j] : -1, i + k < H ? r[(i + k) * T + j] : -1);
    r[i * T + j] = best > 0 ? best : mean;
  }
  // Each sample the most of its neighbours: between two rays a flat facet sits further out than the line between them,
  // so a garment laid on the bare samples dips into the skin.
  const out = new Float32Array(H * T);
  for (let i = 0; i < H; i++) for (let j = 0; j < T; j++) {
    let m = 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const ii = i + di;
      if (ii >= 0 && ii < H) m = Math.max(m, r[ii * T + ((j + dj + T) % T)]);
    }
    out[i * T + j] = m;
  }
  return { h: H, t: T, r: out };
}
/** The skin's distance at (h, a), bilinear, h clamped to the part, a wrapping round. */
export function radiusAt(g: RadiusGrid, h: number, a: number) {
  const y = Math.min(g.h - 1, Math.max(0, h * g.h - 0.5)), x = (((a / (Math.PI * 2)) % 1) + 1) % 1 * g.t;
  const i0 = Math.floor(y), i1 = Math.min(g.h - 1, i0 + 1), fy = y - i0;
  const j0 = Math.floor(x) % g.t, j1 = (j0 + 1) % g.t, fx = x - Math.floor(x);
  const R = (i: number, j: number) => g.r[i * g.t + j];
  return (R(i0, j0) * (1 - fx) + R(i0, j1) * fx) * (1 - fy) + (R(i1, j0) * (1 - fx) + R(i1, j1) * fx) * fy;
}
/** The skin's mean distance from the axis (a part's thickness). */
const MEAN = new WeakMap<RadiusGrid, number>();
const meanRadius = (g: RadiusGrid) => MEAN.get(g) ?? (MEAN.set(g, g.r.reduce((s, v) => s + v, 0) / g.r.length), MEAN.get(g)!);

/** The least a garment sits off her skin (m). */
export const CLEAR = 0.012;
/**
 * One point carried from a part of today's body to the same part of hers: as far up it, the same way round, as far out
 * from the skin (scaled by how much thicker her part is), never under CLEAR.
 */
export function carry(p: THREE.Vector3, src: Segment, dst: Segment, out = new THREE.Vector3(), fs = frame(src.from, src.to), fd = frame(dst.from, dst.to)) {
  const c = toCyl(p, src.from, fs);
  const off = (c.r - radiusAt(src.radius, c.h, c.a)) * (meanRadius(dst.radius) / Math.max(1e-4, meanRadius(src.radius)));
  return fromCyl(c.h, c.a, radiusAt(dst.radius, c.h, c.a) + Math.max(CLEAR, off), dst.from, fd, out);
}

/**
 * Every triangle split in four at its edges' midpoints (attributes averaged; integer ones such as skinIndex taken from
 * the edge's first end), so a garment carried onto her rounder body follows it between today's few vertices instead of
 * cutting across it. Indexed in, indexed out; shared edges share their midpoint.
 */
export function subdivide(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const index = src.index ? Array.from(src.index.array as ArrayLike<number>) : Array.from({ length: src.getAttribute("position").count }, (_, i) => i);
  const names = Object.keys(src.attributes), n0 = src.getAttribute("position").count;
  const data = names.map(k => { const a = src.getAttribute(k); return { k, size: a.itemSize, int: a.array instanceof Uint8Array || a.array instanceof Uint16Array || a.array instanceof Uint32Array, out: Array.from({ length: n0 * a.itemSize }, (_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize)) }; });
  const mid = new Map<string, number>();
  let n = n0;
  const at = (a: number, b: number) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    let m = mid.get(key);
    if (m === undefined) {
      m = n++;
      for (const d of data) for (let c = 0; c < d.size; c++) d.out.push(d.int ? d.out[a * d.size + c] : (d.out[a * d.size + c] + d.out[b * d.size + c]) / 2);
      mid.set(key, m);
    }
    return m;
  };
  const out: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]], ab = at(a, b), bc = at(b, c), ca = at(c, a);
    out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const g = new THREE.BufferGeometry();
  for (const d of data) {
    const proto = src.getAttribute(d.k).array as ArrayLike<number> & { constructor: new (n: number) => Float32Array };
    const arr = new proto.constructor(d.out.length) as unknown as Float32Array;
    arr.set(d.out);
    g.setAttribute(d.k, new THREE.BufferAttribute(arr, d.size, src.getAttribute(d.k).normalized));
  }
  g.setIndex(out);
  return g;
}

/** A part map entry: today's bones that ride this part, and her bone for a carried vertex (by its height on her, m). */
export interface PartMap { src: Segment; dst: Segment; bones: readonly string[]; her: (y: number) => string }
/**
 * A garment's geometry (today's body space, skinIndex into `srcBones`) carried onto her body: positions and normals
 * moved part by part, each vertex skinned whole to one of her bones (`dstBones`). Vertices on a bone no part names
 * (the head: a hood) go through `rigid` with `rigidBone`.
 */
export function refitGarment(src: THREE.BufferGeometry, srcBones: readonly string[], parts: readonly PartMap[], dstBones: readonly string[],
  rigid: { matrix: THREE.Matrix4; bone: string }): THREE.BufferGeometry {
  const g = subdivide(subdivide(src));
  const pos = g.getAttribute("position"), nor = g.getAttribute("normal"), si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight");
  const n = pos.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  const byBone = new Map<string, PartMap>();
  for (const m of parts) for (const b of m.bones) byBone.set(b, m);
  const frames = new Map(parts.map(m => [m, { s: frame(m.src.from, m.src.to), d: frame(m.dst.from, m.dst.to) }]));
  const dstIndex = new Map(dstBones.map((b, i) => [b, i]));
  const rigidN = new THREE.Matrix3().getNormalMatrix(rigid.matrix);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw ? sw.getComponent(i, k) : k === 0 ? 1 : 0; if (w > bw) { bw = w; best = si ? si.getComponent(i, k) : 0; } }
    const m = byBone.get(srcBones[best]);
    p.fromBufferAttribute(pos, i);
    v.fromBufferAttribute(nor, i);
    let bone: string;
    if (m) {
      const f = frames.get(m)!;
      carry(p, m.src, m.dst, q, f.s, f.d);
      // The normal turned from today's part frame to hers.
      const a = v.dot(f.s.e1), b = v.dot(f.s.e2), c = v.dot(f.s.d);
      v.copy(f.d.e1).multiplyScalar(a).addScaledVector(f.d.e2, b).addScaledVector(f.d.d, c).normalize();
      bone = m.her(q.y);
    } else {
      q.copy(p).applyMatrix4(rigid.matrix);
      v.applyMatrix3(rigidN).normalize();
      bone = rigid.bone;
    }
    P.set([q.x, q.y, q.z], i * 3);
    N.set([v.x, v.y, v.z], i * 3);
    I[i * 4] = dstIndex.get(bone) ?? 0;
    W[i * 4] = 1;
  }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(I, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(W, 4));
  g.computeBoundingSphere();
  return g;
}
