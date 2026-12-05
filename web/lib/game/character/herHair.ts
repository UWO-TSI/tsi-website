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
  /** A hood: how fast the hair in its opening is pressed toward her skin past the rim (herHair.ts hatShell). */
  snug?: number;
  /** A volume hairstyle hidden, not squashed, under a covering hat (herHair.ts tuckUnderHat). */
  hatHides?: boolean;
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
 * A covering hat's inner surface over her head (`head`, its centre the rays' origin), as two smooth fields on a `rows` x
 * `cols` grid of rays: `r`, how far out hair may reach, and `w`, how much the hat holds it (1 under the hat, easing to 0
 * FADE past its edge).
 *
 * Along each ray, the nearest hit outside her skin (a crown sunk into her forehead is hidden there, so the hair comes out
 * where the hat's edge shows). `r` is then the least, over every ray that hits, of its radius plus SLOPE times the arc
 * between them: a cone under the hat, so the limit never steps (a crown's base onto its brim) or stops (a hood's opening,
 * a brim's edge) from one ray to the next, and hair is drawn in smoothly instead of cut along the rays (David, page 3
 * round 3: "bear hood isnt smoothly cut / strawhat still buggy around the bangs coming out"). Read bilinear (shellAt).
 *
 * A hood (`snug`, HairFit.snug: its rim lies close round her face) also presses the hair in its opening toward her skin:
 * past the rim the limit drops `snug` metres per metre of arc, to SNUG over her skin, and the hold eases off over
 * SNUG_FADE, so a big style's front tufts lie flat under the rim instead of standing out of it. Not for a brim: the
 * hair hanging below one would be pressed in.
 */
export interface HatShell { centre: THREE.Vector3; rows: number; cols: number; r: Float32Array; w: Float32Array; up: Float32Array; wide: Float32Array; snug: number }
const SLOPE = 0.8, FADE = 0.03, SNUG = 0.004, SNUG_FADE = 0.08, HIDE_FADE = 0.3;
export function hatShell(g: THREE.BufferGeometry, head: HeadSurface, snug = 0, rows = 91, cols = 180): HatShell {
  const c = head.centre, n = rows * cols, r = new Float32Array(n).fill(Infinity), d = new Float32Array(n).fill(Infinity);
  const latOf = (i: number) => -Math.PI / 2 + (Math.PI * i) / (rows - 1), lonOf = (j: number) => -Math.PI + (2 * Math.PI * j) / cols;
  const dLat = Math.PI / (rows - 1), dLon = (2 * Math.PI) / cols, dir = new Float32Array(n * 3), skin = new Float32Array(n), gp = new Float32Array(n), src = new Float32Array(n);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const k = i * cols + j, lat = latOf(i), lon = lonOf(j);
    dir[3 * k] = Math.cos(lat) * Math.sin(lon); dir[3 * k + 1] = Math.sin(lat); dir[3 * k + 2] = Math.cos(lat) * Math.cos(lon);
    skin[k] = radiusAt(head, lat, lon);
  }
  // Each triangle against the rays round its own latitudes and longitudes only (a ray-triangle test, both sides)
  const P = g.getAttribute("position"), I = g.index, tris = (I ? I.count : P.count) / 3, v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let t = 0; t < tris; t++) {
    const lats = [0, 0, 0], lons = [0, 0, 0];
    for (let q = 0; q < 3; q++) {
      const m = I ? I.getX(3 * t + q) : 3 * t + q, x = P.getX(m) - c.x, y = P.getY(m) - c.y, z = P.getZ(m) - c.z;
      v[3 * q] = x; v[3 * q + 1] = y; v[3 * q + 2] = z;
      lats[q] = Math.atan2(y, Math.hypot(x, z)); lons[q] = Math.atan2(x, z);
    }
    let lo = Math.min(...lons), hi = Math.max(...lons), top = Math.max(...lats), bot = Math.min(...lats), cs: number[] | null = null;
    if (hi - lo > Math.PI) {
      const l2 = lons.map(l => l < 0 ? l + 2 * Math.PI : l);
      lo = Math.min(...l2); hi = Math.max(...l2);
      // round a pole: every longitude, up (or down) to it
      if (hi - lo > Math.PI) { cs = []; if (top > 0) top = Math.PI / 2; else bot = -Math.PI / 2; }
    }
    const i0 = Math.max(0, Math.floor((bot + Math.PI / 2) / dLat) - 1), i1 = Math.min(rows - 1, Math.ceil((top + Math.PI / 2) / dLat) + 1);
    const j0 = cs ? 0 : Math.floor((lo + Math.PI) / dLon) - 1, j1 = cs ? cols - 1 : Math.ceil((hi + Math.PI) / dLon) + 1;
    const e1x = v[3] - v[0], e1y = v[4] - v[1], e1z = v[5] - v[2], e2x = v[6] - v[0], e2y = v[7] - v[1], e2z = v[8] - v[2];
    for (let i = i0; i <= i1; i++) for (let jj = j0; jj <= j1; jj++) {
      const k = i * cols + ((jj % cols) + cols) % cols, dx = dir[3 * k], dy = dir[3 * k + 1], dz = dir[3 * k + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const tx = -v[0], ty = -v[1], tz = -v[2], u = (tx * px + ty * py + tz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (dx * qx + dy * qy + dz * qz) / det;
      if (w < 0 || u + w > 1) continue;
      const dist = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (dist > skin[k] && dist < r[k]) { r[k] = dist; d[k] = 0; gp[k] = dist - skin[k]; src[k] = i; }
    }
  }
  // the arc between neighbouring rays at the hat's typical radius (its median hit)
  const hits = Array.from(r).filter(Number.isFinite).sort((a, b) => a - b), ref = hits[hits.length >> 1] ?? 0;
  // the cone and the arc to the nearest hit, by alternating sweeps over the 8 neighbours (longitude wraps) until settled
  for (let pass = 0, changed = true; changed && pass < 40; pass++) {
    changed = false;
    for (let q = 0; q < n; q++) {
      const k = pass % 2 ? n - 1 - q : q, i = Math.floor(k / cols), j = k % cols;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const ii = i + a;
        if ((!a && !b) || ii < 0 || ii >= rows) continue;
        const m = ii * cols + ((j + b + cols) % cols), arc = ref * Math.hypot(a * dLat, b * dLon * Math.cos(latOf(i + a / 2)));
        if (r[m] + SLOPE * arc < r[k] - 1e-6) { r[k] = r[m] + SLOPE * arc; changed = true; }
        if (d[m] + arc < d[k] - 1e-6) { d[k] = d[m] + arc; gp[k] = gp[m]; src[k] = src[m]; changed = true; }
      }
    }
  }
  // `up`: 1 where the nearest ray that hits is level or above (hair below a brim, between a woven hat's slats), 0 below (a visor's open top)
  // `wide`: a volume style's reach below a hat's edge (HIDE_FADE)
  const w = new Float32Array(n), up = new Float32Array(n), wide = new Float32Array(n);
  for (let k = 0; k < n; k++) { up[k] = +(d[k] === 0 || src[k] >= Math.floor(k / cols)); wide[k] = 1 - THREE.MathUtils.smoothstep(d[k], 0, HIDE_FADE); }
  // a hood (`snug`): past its opening's edge the limit drops toward her skin (to SNUG over it), and holds the hair longer
  if (snug) for (let k = 0; k < n; k++) if (d[k] > 0) r[k] = Math.min(r[k], skin[k] + Math.max(SNUG, gp[k] - snug * d[k]));
  for (let k = 0; k < n; k++) { w[k] = 1 - THREE.MathUtils.smoothstep(d[k], 0, snug ? SNUG_FADE : FADE); if (!Number.isFinite(r[k])) r[k] = 1e3; }
  return { centre: c.clone(), rows, cols, r, w, up, wide, snug };
}
/** A shell field (`f`: its r or w) along a point's ray, bilinear, longitude wrapping. */
export function shellAt(s: HatShell, p: THREE.Vector3, f: Float32Array = s.r) {
  const x = p.x - s.centre.x, y = p.y - s.centre.y, z = p.z - s.centre.z;
  return radiusAt({ ...s, r: f }, Math.atan2(y, Math.hypot(x, z)), Math.atan2(x, z));
}
/** Hair heights squashed into a gap of 1: as they are up to KNEE, then easing toward 1 (smooth, never past it). */
/** How far under her skin a hidden vertex goes (metres). */
const SINK = 0.003;
const KNEE = 0.6, soft = (x: number) => x <= KNEE ? x : KNEE + (1 - KNEE) * (1 - Math.exp(-(x - KNEE) / (1 - KNEE)));
/**
 * The hair a covering hat wins over (David, page 3: "the hat with the hair style, it can overlap ... so the top doesnt pop
 * out but the bangs still show"): each vertex's height over her scalp (`head`) is squashed into the gap between her scalp
 * and just inside the hat (`margin`), smoothly (`soft`), so the layers keep their order and nothing pokes through the
 * crown; past the hat's edge the squash eases off over FADE (the shell's `w`), so the bangs and any length below a brim
 * or out of a hood come out whole, with no step where the hat ends. Vertices are moved, never cut (a low-poly style's big
 * triangles would leave shards).
 *
 * A volume style (`hide`, HairFit.hatHides: the freeform afro, whose spiky tufts only flatten into dark flakes) is hidden
 * instead: under the hat, in a hood's opening and up to HIDE_FADE (30 cm: an afro's lowest tufts too) below a hat's edge,
 * its vertices go SINK under her skin and the triangles wholly under it are dropped (eased out instead, the tufts only
 * shortened into stubs), so the hood's opening and the skin under a brim show a clean edge (coordinator, page 3 round 4).
 * Through a visor's open top it still squashes. In place.
 */
export function tuckUnderHat(hair: THREE.BufferGeometry, shell: HatShell, head: HeadSurface, hide = false, margin = 0.004) {
  const pos = hair.getAttribute("position") as THREE.BufferAttribute, p = new THREE.Vector3(), c = shell.centre, hidden = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const w = shellAt(shell, p, shell.w);
    if (w <= 0 && !hide) continue;
    const { lat, lon } = latLon(head, p), len = p.distanceTo(c), skin = radiusAt(head, lat, lon), h = len - skin;
    const gap = shellAt(shell, p) - margin - skin, to = gap > 0 ? Math.min(h, gap * soft(h / gap)) : Math.min(h, 0);
    // a volume style (`hide`) sinks under her skin under the hat, in a hood's opening and below a hat's edge (not through a
    // visor's open top)
    const sink = !hide ? 0 : shell.snug > 0 ? (w > 0 ? 1 : 0) : shellAt(shell, p, shell.up) > 0.5 && shellAt(shell, p, shell.wide) > 0 ? 1 : 0;
    hidden[i] = +(sink > 0.999);
    const out = sink > 0 ? skin + h + sink * (-SINK - h) : skin + h + w * (to - h);
    if (out !== len) { p.sub(c).multiplyScalar(out / len).add(c); pos.setXYZ(i, p.x, p.y, p.z); }
  }
  // and a triangle wholly under it is dropped
  const idx = hair.index;
  if (idx) hair.setIndex(Array.from(idx.array).filter((_, j, a) => { const t = j - (j % 3); return !(hidden[a[t]] && hidden[a[t + 1]] && hidden[a[t + 2]]); }));
  else for (let t = 0; t < pos.count; t += 3) if (hidden[t] && hidden[t + 1] && hidden[t + 2]) for (let q = 1; q < 3; q++) pos.setXYZ(t + q, pos.getX(t), pos.getY(t), pos.getZ(t));
  pos.needsUpdate = true;
  hair.computeBoundingSphere();
  return hair;
}
