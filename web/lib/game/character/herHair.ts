/**
 * Hair (and anything else fitted to the skull) carried onto her 2 m R15 head (lane face-hair; David 2026-11-28: "redo
 * face placements and hair placements"). Today's hairstyles are fitted to one skull, today's head (V8_Head in the base
 * GLB, its centre the skull's, skull.json), and skinned 100% to its Head bone. Here each vertex keeps its direction
 * from the head's centre and its height over the head's surface along that direction, and lands at the same direction
 * on her head, that height over her surface, the height scaled with her head (`k`). Both surfaces are measured the same
 * way (herFace.ts headSurface: rays from the centre, the outermost hit), so the hair follows her head's own shape: no
 * scalp showing through, no shell floating off it.
 *
 * Her eyes sit higher on her head than today's do (latitude -7.5 degrees on her, -14.1 on today's, from their face
 * canvases), so a fringe cut to clear today's eyes would fall over hers: latitudes are remapped piecewise, today's eye
 * line onto hers, the crown and the base staying put, and every fringe and hairline rides up with them.
 *
 * Written as: p' = c' + d'(lat', lon) (k |p - c| + r'(lat', lon) - k r(lat, lon)). Below the head (the neck, where
 * neither head has a surface) the surfaces' difference is held at LOW's latitude, so long hair hangs as a whole
 * instead of following the open neck. Pure three.js geometry.
 */
import * as THREE from "three";
import { latLon, radiusAt, type HeadSurface } from "./herFace";

/** Below this latitude (radians, about -35 degrees) the heads' difference is held as it is there. */
const LOW = -0.6;

/** Today's head and hers, the scale between them and each one's eye line (latitude, radians). */
export interface HeadTransfer { src: HeadSurface; dst: HeadSurface; k: number; srcEye: number; dstEye: number }

const H = Math.PI / 2;
/** A latitude of today's head on hers: today's eye line onto hers, the poles fixed, linear between. */
export const remapLat = (t: Pick<HeadTransfer, "srcEye" | "dstEye">, lat: number) => lat >= t.srcEye
  ? t.dstEye + ((lat - t.srcEye) * (H - t.dstEye)) / (H - t.srcEye)
  : t.dstEye + ((lat - t.srcEye) * (H + t.dstEye)) / (H + t.srcEye);

/** The scale from today's head to hers: their mean radius over the upper head and face (where hair sits), compared where the remap puts each latitude. */
export function headTransfer(src: HeadSurface, dst: HeadSurface, srcEye: number, dstEye: number): HeadTransfer {
  const t = { src, dst, k: 1, srcEye, dstEye };
  let a = 0, b = 0;
  for (let i = 0; i < src.rows; i++) {
    const lat = -H + (Math.PI * i) / (src.rows - 1);
    if (lat < LOW) continue;
    for (let j = 0; j < src.cols; j++) {
      const lon = -Math.PI + (2 * Math.PI * j) / src.cols;
      a += radiusAt(src, lat, lon); b += radiusAt(dst, remapLat(t, lat), lon);
    }
  }
  t.k = b / a;
  return t;
}

/** A carried point with her fit laid over it (in place; `centre`: her head's, the pivot of `tilt`). */
export function fitPoint(p: THREE.Vector3, fit: HairFit, chin: number, centre?: THREE.Vector3) {
  if (fit.tilt && centre) {
    const dy = p.y - centre.y, dz = p.z - centre.z, c = Math.cos(fit.tilt), s = Math.sin(fit.tilt);
    p.y = centre.y + dy * c - dz * s;
    p.z = centre.z + dz * c + dy * s;
  }
  const s = THREE.MathUtils.smoothstep(chin - p.y, 0, FLARE);
  p.x += (fit.x ?? 0) + Math.sign(p.x) * (fit.out ?? 0) * s * Math.min(1, Math.abs(p.x) / 0.15);
  p.y += fit.y ?? 0;
  p.z += (fit.z ?? 0) - (fit.back ?? 0) * s;
  return p;
}

/**
 * One point of today's head space carried to hers (`out`); `hug` scales its height over the head (1 keeps it). `hold`
 * false: the heads' surfaces are read where the point is even below LOW (a piece worn on the face, the jaw included,
 * not hair hanging below it).
 */
export function carryPoint(t: HeadTransfer, p: THREE.Vector3, out = new THREE.Vector3(), hug = 1, hold = true) {
  const { src, dst, k } = t, len = p.distanceTo(src.centre);
  const { lat, lon } = latLon(src, p), lat2 = remapLat(t, lat), lo = hold ? LOW : -H;
  const r = radiusAt(dst, Math.max(lat2, remapLat(t, lo)), lon) + hug * k * (len - radiusAt(src, Math.max(lat, lo), lon));
  return out.set(Math.cos(lat2) * Math.sin(lon), Math.sin(lat2), Math.cos(lat2) * Math.cos(lon)).multiplyScalar(r).add(dst.centre);
}

/**
 * Her own fit for one piece, over the carry (metres, her head's space: x her left, y up, z forward): a move, and for hair
 * that hangs below her chin, `back` and `out`: how far it eases back and away from her middle by the time it is
 * FLARE (0.18 m: her shoulders start just under her chin) below the chin (none at the chin, smoothly more below it), so long hair falls clear of her back and upper arms
 * (her body is broader under the head than today's: today's hair hung straight through it).
 */
export interface HairFit { x?: number; y?: number; z?: number; back?: number; out?: number;
  /** Radians the piece pitches back-up about her head's centre, before the move: glasses' arms rise over her ears. */
  tilt?: number;
  /** Glasses: the front's size (across and up) about its middle, easing back from the hinges to none at her head's centre plane, so
   * the lenses shrink while the arms still reach her ears. A piece worn on her skin (`hug`) shrinks evenly, drawing its
   * strips in toward her face's middle. */
  scale?: number;
  /** A piece worn on her skin (a bandage): how much of its height over today's head it keeps over hers (1 all, 0 none),
   * read on her real surface (herDress.ts lays it onto her head mesh, ray by ray). */
  hug?: number;
  /** A band wrapped round her head (the blindfold): with `hug`, every layer of it (a connected sheet) is laid this far
   * (metres) over her skin, the next layer out LAYER over the one under it, so it is snug and as thick all the way round
   * (herDress.ts conform). */
  band?: number;
  /** A band's layers each widened up and down about its own middle by this much (1 none), closing the gaps between them. */
  widen?: number;
  /** A band's solid backing under its strips: from the first to the second (radians over her eye line), herDress.ts backing. */
  backing?: [number, number];
  /** The least it stands off her head's surface (metres), after the fit: anything nearer is pushed straight out. */
  clear?: number }
const FLARE = 0.18;

/**
 * A head piece's geometry (today's head space) carried onto her head: positions moved, then her `fit` laid over them
 * (`chin`: the height of her head's lowest point, her head's space). Normals stay as they are: the move is a uniform
 * scale plus a gentle radial bend, and recomputing them would show the pieces' split vertices as seams (a `tilt` turns them with it).
 */
export function carryGeometry(g: THREE.BufferGeometry, t: HeadTransfer, fit: HairFit = {}, chin = -Infinity) {
  const out = g.clone(), pos = out.getAttribute("position") as THREE.BufferAttribute, p = new THREE.Vector3();
  const c = t.dst.centre;
  for (let i = 0; i < pos.count; i++) {
    carryPoint(t, p.fromBufferAttribute(pos, i), p, fit.hug ?? 1, fit.hug === undefined);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  if (fit.scale && fit.scale !== 1) {
    // about the front's middle (centred across, its height's middle): full over the front and the hinges, none at the centre plane
    out.computeBoundingBox();
    const b = out.boundingBox!, my = (b.min.y + b.max.y) / 2, front = b.max.z, k = fit.scale;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const w = fit.hug !== undefined ? k : 1 + (k - 1) * THREE.MathUtils.smoothstep(p.z, c.z, Math.min(front - 0.03, c.z + 0.07));
      pos.setXYZ(i, c.x + (p.x - c.x) * w, my + (p.y - my) * w, p.z);
    }
  }
  for (let i = 0; i < pos.count; i++) {
    fitPoint(p.fromBufferAttribute(pos, i), fit, chin, c);
    if (fit.clear !== undefined) {
      const { lat, lon } = latLon(t.dst, p), min = radiusAt(t.dst, lat, lon) + fit.clear, len = p.distanceTo(c);
      if (len < min) p.sub(c).multiplyScalar(min / len).add(c);
    }
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  const n = out.getAttribute("normal");
  if (fit.tilt && n) out.setAttribute("normal", n.clone().applyNormalMatrix(new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationX(fit.tilt))));
  out.computeBoundingSphere();
  return out;
}

/**
 * A covering hat's inner surface round her head's centre (`c`): along each ray the nearest hit, Infinity where the ray
 * misses the hat (under a brim's edge, through a visor's open top, the face opening of a hood). `rows` x `cols` rays.
 */
export interface HatShell { centre: THREE.Vector3; rows: number; cols: number; r: Float32Array }
export function hatShell(g: THREE.BufferGeometry, c: THREE.Vector3, rows = 91, cols = 180): HatShell {
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster(), d = new THREE.Vector3(), r = new Float32Array(rows * cols).fill(Infinity);
  g.computeBoundingSphere();
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const lat = -Math.PI / 2 + (Math.PI * i) / (rows - 1), lon = -Math.PI + (2 * Math.PI * j) / cols;
    ray.set(c, d.set(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)));
    const hit = ray.intersectObject(mesh, false)[0];
    if (hit) r[i * cols + j] = hit.distance;
  }
  // one ray of grace round every edge (a brim's, a hood's opening): a strand just past the edge, out beyond the hat, is cut too
  const out = new Float32Array(r);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const ii = i + a;
    if (ii >= 0 && ii < rows) out[i * cols + j] = Math.min(out[i * cols + j], r[ii * cols + ((j + b + cols) % cols)]);
  }
  return { centre: c.clone(), rows, cols, r: out };
}
/** The shell's radius along a point's ray (the nearest ray of the grid). */
export function shellAt(s: HatShell, p: THREE.Vector3) {
  const x = p.x - s.centre.x, y = p.y - s.centre.y, z = p.z - s.centre.z;
  const lat = Math.atan2(y, Math.hypot(x, z)), lon = Math.atan2(x, z);
  const i = Math.round(((lat + Math.PI / 2) / Math.PI) * (s.rows - 1)), j = ((Math.round(((lon + Math.PI) / (2 * Math.PI)) * s.cols) % s.cols) + s.cols) % s.cols;
  return s.r[i * s.cols + j];
}
/**
 * The hair a covering hat wins over (David, page 3: "the hat with the hair style, it can overlap ... so the top doesnt pop
 * out but the bangs still show"): every vertex at or beyond the hat's inner surface along its ray is drawn in to just
 * inside it (`margin`), so nothing pokes through the crown and no strand is cut through (a low-poly style's big
 * triangles would leave shards); hair under a brim, below the band or out of a hood's face opening has no hat on its
 * ray, or the hat far beyond it, and stays where it is. In place.
 */
export function tuckUnderHat(hair: THREE.BufferGeometry, shell: HatShell, margin = 0.004) {
  const pos = hair.getAttribute("position") as THREE.BufferAttribute, p = new THREE.Vector3(), c = shell.centre;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const len = p.distanceTo(c), max = shellAt(shell, p) - margin;
    if (len > max) { p.sub(c).multiplyScalar(Math.max(max, 0) / len).add(c); pos.setXYZ(i, p.x, p.y, p.z); }
  }
  pos.needsUpdate = true;
  hair.computeBoundingSphere();
  return hair;
}
