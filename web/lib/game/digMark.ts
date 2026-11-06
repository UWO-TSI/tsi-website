/**
 * A dig spot's mark (m3), as plain geometry lying flat on the ground (components/game/peaceful/VillageLife.tsx DigSpot).
 * David 2026-10-28: "should be way more subtle and small and lower opacity", "should look natural and hard to find
 * usually"; r3, of the sand's: "make it similar to the dirt"). On sand and on dirt alike, a scuff of turned ground with a
 * crumb or two beside it, the kind of patch you walk past. Seeded, so each spot has its own.
 */
import * as THREE from "three";
import { hash01 } from "./worldFx";

const flat = (pts: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  // Wound either way round: drawn from both sides, lit as if facing up.
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pts.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
};

/** A lumpy scuff of turned ground (a seeded wobbling disc) and two crumbs beside it, on sand and dirt alike. */
export function digScuff(seed: number): THREE.BufferGeometry {
  const pts: number[] = [];
  const blob = (cx: number, cz: number, r: number, n: number, salt: number) => {
    const at = (k: number) => {
      const a = (k / n) * Math.PI * 2, rr = r * (0.7 + hash01(seed, salt + (k % n)) * 0.5);
      return [cx + Math.cos(a) * rr * 1.25, cz + Math.sin(a) * rr] as const;
    };
    for (let k = 0; k < n; k++) {
      const [x0, z0] = at(k), [x1, z1] = at(k + 1);
      pts.push(cx, 0, cz, x0, 0, z0, x1, 0, z1);
    }
  };
  blob(0, 0, 0.13, 9, 0);
  for (let c = 0; c < 2; c++) {
    const a = hash01(seed, 40 + c) * Math.PI * 2, d = 0.22 + hash01(seed, 50 + c) * 0.08;
    blob(Math.cos(a) * d, Math.sin(a) * d, 0.025 + hash01(seed, 60 + c) * 0.015, 5, 70 + c * 10);
  }
  return flat(pts);
}

/**
 * A dig's pit (treasure round 7, David: "the hole needs to actually look like a hole and not a bron circle, needs to
 * feel depth", "should also look like a organic hole and not a perfect circle"). Seeded and unit sized: the opening
 * about PIT.radius across at y 0, the walls going down and in to a floor at y -1 (scaled by the depth dug), shaded
 * light at the rim to dark at the bottom (vertex colour, a multiplier on its soil's colour); a flat lid over the opening
 * (drawn depth only, it keeps the ground from covering the pit: components/game/peaceful/DigMark.tsx); and a raised rim of
 * turned earth round it that hides the seam.
 */
export const PIT = {
  radius: 0.42,
  /** World units deep when a common's dig is done, and how far down a common lies (it shows as the floor comes down to it). */
  depth: 0.62, bury: 0.4,
} as const;
/** The pit's width (a scale) and depth (world units) `grown` far (lib/game/digBar.ts digGrowth: 1 is a common's, done). */
export const pitWidth = (grown: number) => 0.45 + 0.55 * grown;
export const pitDepth = (grown: number) => 0.08 + (PIT.depth - 0.08) * grown;
const N = 18, J = 4;
function outline(seed: number): number[] {
  const p1 = hash01(seed, 1) * Math.PI * 2, p2 = hash01(seed, 2) * Math.PI * 2;
  return Array.from({ length: N }, (_, k) => {
    const a = (k / N) * Math.PI * 2;
    return PIT.radius * (1 + 0.12 * Math.sin(2 * a + p1) + 0.08 * Math.sin(3 * a + p2) + (hash01(seed, 10 + k) - 0.5) * 0.16);
  });
}
const geo = (pos: number[], index: number[], color?: { data: number[]; size: number }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (color) g.setAttribute("color", new THREE.Float32BufferAttribute(color.data, color.size));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
};
/** Ring `a` to ring `b` (N each, starting at those vertex indices), closed round; facing up from an inner `a`. */
const band = (index: number[], a: number, b: number) => {
  for (let k = 0; k < N; k++) { const k1 = (k + 1) % N; index.push(a + k, a + k1, b + k, a + k1, b + k1, b + k); }
};
export function digPit(seed: number): { bowl: THREE.BufferGeometry; lid: THREE.BufferGeometry; rim: THREE.BufferGeometry } {
  const out = outline(seed), at = (k: number, r: number, y: number, da = 0) => {
    const a = (k / N) * Math.PI * 2 + da;
    return [Math.cos(a) * r * 1.1, y, Math.sin(a) * r];
  };
  // The bowl: J rings down from the opening, each narrower and a little rougher, then the floor's middle.
  const pos: number[] = [], shade: number[] = [], index: number[] = [];
  for (let j = 0; j <= J; j++) {
    const t = j / J;
    for (let k = 0; k < N; k++) {
      const rough = j ? 1 + (hash01(seed, 100 + j * N + k) - 0.5) * 0.14 : 1;
      pos.push(...at(k, out[k] * (1 - 0.62 * t ** 1.3) * rough, j ? -t : 0, j ? (hash01(seed, 300 + j * N + k) - 0.5) * 0.15 : 0));
      const s = 1 - 0.82 * t ** 0.55;
      shade.push(s, s, s);
    }
    if (j) band(index, (j - 1) * N, j * N);
  }
  const floor = (J + 1) * N;
  pos.push(0, -1.04, 0); shade.push(0.16, 0.16, 0.16);
  for (let k = 0; k < N; k++) index.push(J * N + k, floor, J * N + ((k + 1) % N));
  const bowl = geo(pos, index, { data: shade, size: 3 });
  // The lid: the opening, flat.
  const lidPos = [0, 0, 0], lidIndex: number[] = [];
  for (let k = 0; k < N; k++) { lidPos.push(...at(k, out[k], 0)); lidIndex.push(0, 1 + ((k + 1) % N), 1 + k); }
  // The rim: inside the opening's edge, up over a lumpy crest, down to the ground outside.
  const rimPos: number[] = [], rimShade: number[] = [], rimIndex: number[] = [];
  const RIM = [[0.92, 0.012, 0.6], [1.16, 0.05, 1], [1.45, -0.03, 0.85]] as const;
  RIM.forEach(([r, y, s], i) => {
    for (let k = 0; k < N; k++) {
      const h = hash01(seed, 500 + i * N + k);
      rimPos.push(...at(k, out[k] * (r + (i ? h * 0.1 : 0)), y + (i === 1 ? h * 0.05 : 0)));
      rimShade.push(s, s, s);
    }
    if (i) band(rimIndex, (i - 1) * N, i * N);
  });
  return { bowl, lid: geo(lidPos, lidIndex), rim: geo(rimPos, rimIndex, { data: rimShade, size: 3 }) };
}

/**
 * The light out of a dig near its end (round 7, David: "you see glowing rays of light coming out"): `n` shafts fanning
 * up and out of the hole, each a slice of a cone, bright at the base and gone at the top (colour alpha, drawn additive).
 */
export function digRays(n: number): THREE.BufferGeometry {
  const pos: number[] = [], color: number[] = [], index: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash01(i, 7) * 0.5, h = 1.2 + hash01(i, 8) * 0.7, rt = 0.45 + hash01(i, 9) * 0.3;
    const wb = 0.35, wt = 0.22 + hash01(i, 10) * 0.12;
    for (const [r, y, w, al] of [[0.1, 0, wb, 1], [rt, h, wt, 0]] as const) for (const side of [-1, 1]) {
      pos.push(Math.cos(a + side * w) * r, y, Math.sin(a + side * w) * r);
      color.push(1, 1, 1, al);
    }
    const b = i * 4;
    index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  return geo(pos, index, { data: color, size: 4 });
}

/** How long a twitch lasts (s), and the quiet between them (s, from its seed). */
export const TWITCH_S = 0.4;
const twitchEvery = (seed: number) => 2.5 + hash01(seed, 90) * 2.5;

/**
 * The scuff twitching a little now and then (David's r3 review of the sand's mark: "make it move or twitch a lil bit"):
 * at `t` seconds, its scale and turn (radians). At rest (1, 0) most of the time; every few seconds (each spot its own
 * rhythm) a short wobble that dies away, as if something under it shifted.
 */
export function digTwitch(t: number, seed: number): { scale: number; turn: number } {
  const every = twitchEvery(seed), k = (t + hash01(seed, 91) * every) % every / TWITCH_S;
  if (k >= 1) return { scale: 1, turn: 0 };
  const fade = 1 - k;
  return { scale: 1 + 0.24 * Math.sin(k * Math.PI * 3) * fade, turn: 0.22 * Math.sin(k * Math.PI * 4) * fade };
}
