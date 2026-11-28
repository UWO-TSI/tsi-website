/**
 * The face on her 2 m R15 head (lane face-hair; David 2026-11-28: "redo face placements"). Today's painted face (face.ts,
 * faceMaterial.ts) draws its atlas cells on a face canvas laid over the head by UVs. On the v7 head that canvas is an
 * arc-length chart (art/characters/base/head_shape.py face_chart): U is the arc along a parallel from the centre line,
 * W the arc along a meridian from the eye line, both in the same metres, so a painted feature keeps its size and shape
 * wherever it sits on the curve. Here the same chart is laid over her own Head_Geo, measured on the mesh itself:
 *
 * - the head's surface as a radius grid round its centre (rays out from the centre, the outermost hit);
 * - U, W per vertex by integrating that surface's arc along its parallel and its meridian;
 * - one scale for both (no stretch), set so today's eye anchors land on David's eye markers, the eye line at theirs.
 *
 * Round 2 (creator-v2) was a flat front projection with separate across and down scales, and swept the canvas across
 * the back: features stretched toward the sides and the two scales squashed them. Triangles that wrap round the back
 * (their longitudes more than half a turn apart) take an off-canvas UV, so nothing is drawn there.
 *
 * Pure three.js geometry: no React, no loading.
 */
import * as THREE from "three";

/** The face canvas anchors used to place the chart (face_v7.json `anchors`: U right across the face, W down). */
export interface CanvasAnchors { eye: readonly number[]; eye_left: readonly number[]; mouth: readonly number[] }
/** David's face markers in her model (bind space, m): the centres of Face_Eye_R (her right, -x), Face_Eye_L, Face_Mouth. */
export interface FaceMarkers { eyeR: THREE.Vector3; eyeL: THREE.Vector3; mouth: THREE.Vector3 }

/** Her head's surface round `centre`: the distance out along each direction, on a latitude by longitude grid. */
export interface HeadSurface { centre: THREE.Vector3; rows: number; cols: number; r: Float32Array }

const dir = (lat: number, lon: number, out = new THREE.Vector3()) => out.set(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));

/**
 * The head's surface as a radius grid: `rows` latitudes from -90 to 90 degrees, `cols` longitudes all round (0 is +z,
 * the face), each the outermost hit of a ray from `centre`. A ray that meets nothing (the open neck) keeps the
 * nearest row's value in its column.
 */
export function headSurface(geometry: THREE.BufferGeometry, centre: THREE.Vector3, rows = 61, cols = 120): HeadSurface {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster(), d = new THREE.Vector3(), r = new Float32Array(rows * cols).fill(-1);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    ray.set(centre, dir(-Math.PI / 2 + (Math.PI * i) / (rows - 1), -Math.PI + (2 * Math.PI * j) / cols, d));
    const hits = ray.intersectObject(mesh, false);
    if (hits.length) r[i * cols + j] = hits[hits.length - 1].distance;
  }
  for (let j = 0; j < cols; j++) for (let i = 0; i < rows; i++) if (r[i * cols + j] < 0) {
    let best = -1;
    for (let k = 1; k < rows && best < 0; k++) best = Math.max(i - k >= 0 ? r[(i - k) * cols + j] : -1, i + k < rows ? r[(i + k) * cols + j] : -1);
    r[i * cols + j] = Math.max(best, 0.01);
  }
  return { centre: centre.clone(), rows, cols, r };
}

/** The surface's distance out at (lat, lon), bilinear, longitude wrapping. */
export function radiusAt(s: HeadSurface, lat: number, lon: number) {
  const y = THREE.MathUtils.clamp(((lat + Math.PI / 2) / Math.PI) * (s.rows - 1), 0, s.rows - 1);
  const x = ((((lon + Math.PI) / (2 * Math.PI)) * s.cols) % s.cols + s.cols) % s.cols;
  const i0 = Math.floor(y), i1 = Math.min(s.rows - 1, i0 + 1), fy = y - i0, j0 = Math.floor(x) % s.cols, j1 = (j0 + 1) % s.cols, fx = x - Math.floor(x);
  const R = (i: number, j: number) => s.r[i * s.cols + j];
  return (R(i0, j0) * (1 - fx) + R(i0, j1) * fx) * (1 - fy) + (R(i1, j0) * (1 - fx) + R(i1, j1) * fx) * fy;
}
/** The surface point at (lat, lon). */
export const surfacePoint = (s: HeadSurface, lat: number, lon: number, out = new THREE.Vector3()) => dir(lat, lon, out).multiplyScalar(radiusAt(s, lat, lon)).add(s.centre);

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Signed arc length over the surface along a parallel (lat fixed) from lon a to b, or a meridian (lon fixed). */
function arc(s: HeadSurface, along: "lon" | "lat", fixed: number, a: number, b: number, n = 32) {
  if (a === b) return 0;
  let len = 0;
  const at = (t: number, out: THREE.Vector3) => along === "lon" ? surfacePoint(s, fixed, t, out) : surfacePoint(s, t, fixed, out);
  at(a, _a);
  for (let k = 1; k <= n; k++) { at(a + ((b - a) * k) / n, _b); len += _a.distanceTo(_b); _a.copy(_b); }
  return Math.sign(b - a) * len;
}
/** A point's latitude and longitude round the surface's centre. */
export function latLon(s: HeadSurface, p: THREE.Vector3) {
  const x = p.x - s.centre.x, y = p.y - s.centre.y, z = p.z - s.centre.z;
  return { lat: Math.atan2(y, Math.hypot(x, z)), lon: Math.atan2(x, z) };
}

/**
 * The chart's placement on her head: the eye line's latitude (W = the eye anchor's there) and metres of arc per canvas
 * unit (one scale across and down). From David's markers: the arc between his two eye markers along the eye line is
 * the canvas's eye spacing (eye_left - eye), times `size` (1: today's eye anchors exactly on his markers).
 */
export interface FaceChartFit { eyeLat: number; metres: number; eyeW: number }
export function fitChart(s: HeadSurface, m: FaceMarkers, A: CanvasAnchors, size = 1): FaceChartFit {
  const r = latLon(s, m.eyeR), l = latLon(s, m.eyeL), eyeLat = (r.lat + l.lat) / 2;
  const spacing = Math.abs(arc(s, "lon", eyeLat, r.lon, l.lon)) / (A.eye_left[0] - A.eye[0]);
  return { eyeLat, metres: spacing / size, eyeW: A.eye[1] };
}

/**
 * A position's face canvas coordinates. Her right (-x, the viewer's left from the front) is the canvas's left (the eye
 * anchor, U < 0.5), so U grows toward her +x.
 */
export function chartUv(s: HeadSurface, fit: FaceChartFit, p: THREE.Vector3) {
  const { lat, lon } = latLon(s, p);
  const u = 0.5 + arc(s, "lon", lat, 0, lon) / fit.metres;
  const w = fit.eyeW - arc(s, "lat", lon, fit.eyeLat, lat) / fit.metres;
  return [u, w] as const;
}

/** Longitudes further apart than this round the back (a triangle wrapping behind the head) draw no face. */
const WRAP = Math.PI;
/** UV for a triangle that draws no face: far off the canvas. */
const OFF = -8;

/**
 * Her head geometry with the face canvas as its `uv` (non-indexed, so a triangle round the back can take its own
 * off-canvas UV; skin attributes kept). `geometry` is in the same space as the markers (her bind space).
 */
export function facedHead(geometry: THREE.BufferGeometry, m: FaceMarkers, A: CanvasAnchors, size = 1) {
  geometry.computeBoundingBox();
  const centre = geometry.boundingBox!.getCenter(new THREE.Vector3());
  const s = headSurface(geometry, centre), fit = fitChart(s, m, A, size);
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const pos = g.getAttribute("position"), uv = new Float32Array(pos.count * 2), p = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    const lons: number[] = [];
    for (let k = 0; k < 3; k++) {
      p.fromBufferAttribute(pos, t + k);
      lons.push(latLon(s, p).lon);
      const [u, w] = chartUv(s, fit, p);
      uv.set([u, w], (t + k) * 2);
    }
    if (Math.max(...lons) - Math.min(...lons) > WRAP) uv.fill(OFF, t * 2, t * 2 + 6);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return { geometry: g, surface: s, fit };
}
