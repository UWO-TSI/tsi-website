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

/** One point of today's head space carried to hers (`out`). */
export function carryPoint(t: HeadTransfer, p: THREE.Vector3, out = new THREE.Vector3()) {
  const { src, dst, k } = t, len = p.distanceTo(src.centre);
  const { lat, lon } = latLon(src, p), lat2 = remapLat(t, lat);
  const r = k * len + radiusAt(dst, Math.max(lat2, remapLat(t, LOW)), lon) - k * radiusAt(src, Math.max(lat, LOW), lon);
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
  tilt?: number }
const FLARE = 0.18;

/**
 * A head piece's geometry (today's head space) carried onto her head: positions moved, then her `fit` laid over them
 * (`chin`: the height of her head's lowest point, her head's space). Normals stay as they are: the move is a uniform
 * scale plus a gentle radial bend, and recomputing them would show the pieces' split vertices as seams (a `tilt` turns them with it).
 */
export function carryGeometry(g: THREE.BufferGeometry, t: HeadTransfer, fit: HairFit = {}, chin = -Infinity) {
  const out = g.clone(), pos = out.getAttribute("position") as THREE.BufferAttribute, p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    fitPoint(carryPoint(t, p.fromBufferAttribute(pos, i), p), fit, chin, t.dst.centre);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  const n = out.getAttribute("normal");
  if (fit.tilt && n) out.setAttribute("normal", n.clone().applyNormalMatrix(new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationX(fit.tilt))));
  out.computeBoundingSphere();
  return out;
}
