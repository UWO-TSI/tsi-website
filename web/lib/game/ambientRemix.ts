/**
 * The member island's ambient remix, the pure part (specs/audio/ambient-remix.md): the environment field from the
 * world's painted areas, water and trees, the layer tables, the hour and season curves, the weather mix and the frame
 * of gains the audio manager applies. No DOM, no React, no Web Audio.
 */
import type { IslandWeather } from "./islandWeather";
import type { Season } from "./season";
import { JETTY, dockToWorld } from "./wharf";

export type OutdoorEnv = "beach" | "sea" | "wharf" | "plaza" | "meadow" | "forest" | "mountain" | "ruins";
export type InteriorEnv = "house" | "cafe" | "museum" | "library";
export type Env = OutdoorEnv | InteriorEnv;
export const OUTDOOR_ENVS: readonly OutdoorEnv[] = ["beach", "sea", "wharf", "plaza", "meadow", "forest", "mountain", "ruins"];
export const INTERIOR_ENVS: readonly InteriorEnv[] = ["house", "cafe", "museum", "library"];
export type Inside = "hq" | "house" | "museum" | "oracle" | "cafe" | "shop" | null;

/**
 * The room each inside plays (David, 2026-12-04: "museum has a museum ambient sound effect, hq has library sound
 * effect"): the HQ is the library, and the shop takes the library too (the closest: a quiet wooden room with a few
 * people browsing). The Oracle temple is a stone hall like the museum. The house stays a quiet room tone.
 */
export function interiorOf(inside: Inside): InteriorEnv | null {
  switch (inside) {
    case "house": return "house";
    case "hq": case "shop": return "library";
    case "cafe": return "cafe";
    case "museum": case "oracle": return "museum";
    default: return null;
  }
}

const BEACH = 1, MEADOW = 2, MOUNTAIN = 3, RUINS = 4, PLAZA = 5, WHARF = 6;

/** The painted area name's environment category (0: not named, so unpainted land). */
function areaCategory(name: string): number {
  if (name === "Beach" || name === "Lighthouse islet" || name.startsWith("Islands biome")) return BEACH;
  if (name === "Wharf") return WHARF;
  if (name === "Village (re-plan)" || /^House \d+$/.test(name) || name.startsWith("Lot:")) return PLAZA;
  if (name === "Meadow" || name === "River" || name === "North island") return MEADOW;
  if (name === "Mountain" || name.startsWith("Oracle Temple") || name === "Falls" || name === "Cave mouth" || name.startsWith("Pond")) return MOUNTAIN;
  if (name === "Ruins in forest") return RUINS;
  return 0;
}

export interface EnvFieldDoc {
  width: number;
  depth: number;
  originX: number;
  originZ: number;
  annotations?: readonly { name: string; cells: readonly (readonly number[])[] }[];
  objects?: readonly { kind: string; model?: string; x: number; z: number; yaw?: number }[];
}

export interface EnvField {
  weightsAt(x: number, z: number): Record<OutdoorEnv, number>;
  waterAt(x: number, z: number): number;
  shoreAt(x: number, z: number): number;
}

const COARSE_M = 8, LATTICE_M = 4, SAMPLE_RADIUS_M = 20, MARGIN_M = 64;
const TREE_BIN_M = 4, TREE_RADIUS_M = 12, TREE_MIN = 3;
const DECK_REACH_M = 5;
const ENV_COUNT = OUTDOOR_ENVS.length;

/**
 * The environment field: from the world's areas, water and trees. Built once, lazily, on the first query (a coarse
 * 8 m grid over the map plus a 64 m sea margin, each cell the env and water shares of a 4 m lattice within 20 m of its
 * centre), then blended bilinearly at a point.
 */
export function buildEnvField(doc: EnvFieldDoc, isWater: (x: number, z: number) => boolean): EnvField {
  const { width, depth, originX, originZ } = doc;
  const areaAt = new Uint8Array(width * depth);
  const areas = [...(doc.annotations ?? [])]
    .map(a => ({ cat: areaCategory(a.name), cells: a.cells }))
    .filter(a => a.cat !== 0)
    .sort((a, b) => b.cells.length - a.cells.length);
  for (const a of areas) for (const cell of a.cells) {
    const cx = cell[0], cz = cell[1];
    if (cx >= 0 && cz >= 0 && cx < width && cz < depth) areaAt[cz * width + cx] = a.cat;
  }

  // Trees in 4 m bins over the map, for the meadow/forest rule.
  const binW = Math.ceil(width / TREE_BIN_M), binD = Math.ceil(depth / TREE_BIN_M);
  const trees = new Int16Array(binW * binD);
  for (const o of doc.objects ?? []) {
    if (!o.model || !(o.model.startsWith("forest-tree-") || o.model.startsWith("river-tree-"))) continue;
    const bx = Math.floor((o.x - (originX - 0.5)) / TREE_BIN_M), bz = Math.floor((o.z - (originZ - 0.5)) / TREE_BIN_M);
    if (bx >= 0 && bz >= 0 && bx < binW && bz < binD) trees[bz * binW + bx]++;
  }
  const treeBins = (x: number, z: number): number => {
    const reach = Math.ceil(TREE_RADIUS_M / TREE_BIN_M);
    const cx = Math.floor((x - (originX - 0.5)) / TREE_BIN_M), cz = Math.floor((z - (originZ - 0.5)) / TREE_BIN_M);
    let n = 0;
    for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
      const bx = cx + dx, bz = cz + dz;
      if (bx < 0 || bz < 0 || bx >= binW || bz >= binD) continue;
      // The bin's rectangle nearest corner to the point; only bins touching the circle count.
      const nx = Math.max(originX - 0.5 + bx * TREE_BIN_M, Math.min(x, originX - 0.5 + (bx + 1) * TREE_BIN_M));
      const nz = Math.max(originZ - 0.5 + bz * TREE_BIN_M, Math.min(z, originZ - 0.5 + (bz + 1) * TREE_BIN_M));
      if ((nx - x) ** 2 + (nz - z) ** 2 <= TREE_RADIUS_M * TREE_RADIUS_M) n += trees[bz * binW + bx];
      if (n >= TREE_MIN) return n;
    }
    return n;
  };

  // Decks in 4 m bins: every deck square, and the jetty's own deck rectangles. Anything within DECK_REACH_M of one
  // reads as wharf, land or water.
  const decks = new Uint8Array(binW * binD);
  const markDeck = (x0: number, x1: number, z0: number, z1: number) => {
    const bx0 = Math.floor((x0 - (originX - 0.5)) / TREE_BIN_M), bx1 = Math.floor((x1 - (originX - 0.5)) / TREE_BIN_M);
    const bz0 = Math.floor((z0 - (originZ - 0.5)) / TREE_BIN_M), bz1 = Math.floor((z1 - (originZ - 0.5)) / TREE_BIN_M);
    for (let bz = Math.max(0, bz0); bz <= Math.min(binD - 1, bz1); bz++) for (let bx = Math.max(0, bx0); bx <= Math.min(binW - 1, bx1); bx++) decks[bz * binW + bx] = 1;
  };
  for (const o of doc.objects ?? []) {
    if (o.kind === "deck") { markDeck(o.x - 2, o.x + 2, o.z - 2, o.z + 2); continue; }
    if (o.model !== "jetty") continue;
    // The jetty is one landmark whose deck rectangles live in its own frame (lib/game/wharf.ts, JETTY.decks).
    const dock = { x: o.x, z: o.z, yaw: o.yaw ?? 0 };
    for (const r of JETTY.decks) {
      const corners = [[r.x0, r.z0], [r.x0, r.z1], [r.x1, r.z0], [r.x1, r.z1]].map(([lx, lz]) => dockToWorld(dock, lx, lz, { x: 0, z: 0 }));
      markDeck(Math.min(...corners.map(c => c.x)), Math.max(...corners.map(c => c.x)), Math.min(...corners.map(c => c.z)), Math.max(...corners.map(c => c.z)));
    }
  }
  const nearDeck = (x: number, z: number): boolean => {
    const reach = Math.ceil(DECK_REACH_M / TREE_BIN_M);
    const cx = Math.floor((x - (originX - 0.5)) / TREE_BIN_M), cz = Math.floor((z - (originZ - 0.5)) / TREE_BIN_M);
    for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
      const bx = cx + dx, bz = cz + dz;
      if (bx < 0 || bz < 0 || bx >= binW || bz >= binD || !decks[bz * binW + bx]) continue;
      const nx = Math.max(originX - 0.5 + bx * TREE_BIN_M, Math.min(x, originX - 0.5 + (bx + 1) * TREE_BIN_M));
      const nz = Math.max(originZ - 0.5 + bz * TREE_BIN_M, Math.min(z, originZ - 0.5 + (bz + 1) * TREE_BIN_M));
      if ((nx - x) ** 2 + (nz - z) ** 2 <= DECK_REACH_M * DECK_REACH_M) return true;
    }
    return false;
  };

  const classify = (x: number, z: number): { env: OutdoorEnv; water: boolean } => {
    const cx = Math.round(x - originX), cz = Math.round(z - originZ);
    const inMap = cx >= 0 && cz >= 0 && cx < width && cz < depth;
    if (!inMap) return { env: "sea", water: true };
    const water = isWater(x, z), area = areaAt[cz * width + cx];
    if (nearDeck(x, z)) return { env: "wharf", water };
    if (water) return { env: area === WHARF ? "wharf" : "sea", water: true };
    switch (area) {
      case BEACH: return { env: "beach", water };
      case WHARF: return { env: "wharf", water };
      case PLAZA: return { env: "plaza", water };
      case MOUNTAIN: return { env: "mountain", water };
      case RUINS: return { env: "ruins", water };
      default: return { env: treeBins(x, z) >= TREE_MIN ? "forest" : "meadow", water };
    }
  };

  const x0 = originX - 0.5 - MARGIN_M, z0 = originZ - 0.5 - MARGIN_M;
  const x1 = originX + width - 0.5 + MARGIN_M, z1 = originZ + depth - 0.5 + MARGIN_M;
  const nX = Math.ceil((x1 - x0) / COARSE_M), nZ = Math.ceil((z1 - z0) / COARSE_M);

  type Built = { env: Float32Array; water: Float32Array };
  let built: Built | null = null;
  const build = () => {
    const env = new Float32Array(nX * nZ * ENV_COUNT), water = new Float32Array(nX * nZ);
    const counts = new Float32Array(ENV_COUNT);
    const index = (envName: OutdoorEnv) => OUTDOOR_ENVS.indexOf(envName);
    const r2 = SAMPLE_RADIUS_M * SAMPLE_RADIUS_M;
    for (let j = 0; j < nZ; j++) {
      const cz = z0 + (j + 0.5) * COARSE_M;
      for (let i = 0; i < nX; i++) {
        const cx = x0 + (i + 0.5) * COARSE_M;
        counts.fill(0);
        let wet = 0, total = 0;
        const qx0 = Math.ceil((cx - SAMPLE_RADIUS_M) / LATTICE_M) * LATTICE_M;
        const qz0 = Math.ceil((cz - SAMPLE_RADIUS_M) / LATTICE_M) * LATTICE_M;
        for (let qx = qx0; qx <= cx + SAMPLE_RADIUS_M; qx += LATTICE_M) for (let qz = qz0; qz <= cz + SAMPLE_RADIUS_M; qz += LATTICE_M) {
          if ((qx - cx) ** 2 + (qz - cz) ** 2 > r2) continue;
          total++;
          const c = classify(qx, qz);
          if (c.water) wet++;
          counts[index(c.env)]++;
        }
        const k = j * nX + i;
        water[k] = total ? wet / total : 1;
        for (let e = 0; e < ENV_COUNT; e++) env[k * ENV_COUNT + e] = total ? counts[e] / total : 0;
      }
    }
    built = { env, water };
  };

  interface Sample { i: number; j: number; fx: number; fz: number }
  const cell = (x: number, z: number): Sample => {
    const u = (x - x0) / COARSE_M - 0.5, v = (z - z0) / COARSE_M - 0.5;
    let i = Math.floor(u), fx = u - i, j = Math.floor(v), fz = v - j;
    if (i < 0) { i = 0; fx = 0; } else if (i > nX - 2) { i = Math.max(0, nX - 2); fx = 1; }
    if (j < 0) { j = 0; fz = 0; } else if (j > nZ - 2) { j = Math.max(0, nZ - 2); fz = 1; }
    return { i, j, fx, fz };
  };
  const blend = (data: Float32Array, count: number, s: Sample, e: number): number => {
    const at = (i: number, j: number) => data[(j * nX + i) * count + e];
    const a = at(s.i, s.j) * (1 - s.fx) + at(s.i + 1, s.j) * s.fx;
    const b = at(s.i, s.j + 1) * (1 - s.fx) + at(s.i + 1, s.j + 1) * s.fx;
    return a * (1 - s.fz) + b * s.fz;
  };

  const ensure = (): Built => { if (!built) build(); return built as Built; };
  const waterAt = (x: number, z: number) => blend(ensure().water, 1, cell(x, z), 0);
  return {
    weightsAt(x, z) {
      const b = ensure(), s = cell(x, z);
      const out = {} as Record<OutdoorEnv, number>;
      for (let e = 0; e < ENV_COUNT; e++) out[OUTDOOR_ENVS[e]] = blend(b.env, ENV_COUNT, s, e);
      return out;
    },
    waterAt,
    shoreAt(x, z) {
      const water = waterAt(x, z);
      return 4 * water * (1 - water);
    },
  };
}

export type Curve = readonly (readonly [number, number])[];

/** Hour curves, linear between keys and wrapping at 24 (spec section 2). */
export const CURVES = {
  DAWN: [[0, 0], [4.5, 0], [5.5, 0.7], [6.5, 1], [8.5, 0.8], [10, 0.5], [17, 0.45], [19, 0.25], [20.5, 0], [24, 0]],
  AFTERNOON: [[0, 0], [10, 0], [12, 0.6], [14, 1], [17, 0.8], [19, 0.2], [20, 0], [24, 0]],
  NIGHT: [[0, 1], [4, 0.8], [5.5, 0.1], [6.5, 0], [18, 0], [19.5, 0.4], [21, 1], [24, 1]],
  ACTIVITY: [[0, 0.08], [6, 0.1], [8, 0.7], [11, 1], [18, 1], [21, 0.4], [23, 0.1], [24, 0.08]],
} as const satisfies Record<string, Curve>;

export function curveAt(curve: Curve, hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < curve.length; i++) {
    const [h1, v1] = curve[i];
    if (h <= h1) {
      const [h0, v0] = curve[i - 1];
      return h0 === h1 ? v1 : v0 + (v1 - v0) * (h - h0) / (h1 - h0);
    }
  }
  return curve[curve.length - 1][1];
}

export const SEASONS: Record<"BIRDS" | "INSECTS" | "FROGS", Record<Season, number>> = {
  BIRDS: { spring: 1.15, summer: 1, autumn: 0.8, winter: 0.35 },
  INSECTS: { spring: 0.35, summer: 1, autumn: 0.75, winter: 0 },
  FROGS: { spring: 1, summer: 0.8, autumn: 0.2, winter: 0 },
};

export interface WeatherMix { rain: number; snow: number; fog: number; wind: number }

/** The scene's weather state as intensities (spec section 2, "Weather intensities"). */
export function weatherMix(weather: IslandWeather): WeatherMix {
  return {
    rain: weather === "rain" ? 0.6 : 0,
    snow: weather === "snow" ? 1 : 0,
    fog: weather === "fog" ? 1 : 0,
    wind: weather === "clear" ? 0.2 : weather === "wind" ? 1 : 0,
  };
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * The night chorus stops now and then (David, 2026-12-04: "make it stop once in a while"). Time runs in 40 s windows;
 * in each, with a 0.7 chance, the chorus drops out for 3 to 7 s at a random spot, fading over 1.5 s each side. A pure
 * function of the time in seconds and a seed, so a render repeats.
 */
export const CHORUS_WINDOW_S = 40;
export const CHORUS_FADE_S = 1.5;
export function chorusGate(t: number, seed = 1): number {
  const k = Math.floor(t / CHORUS_WINDOW_S);
  const r = mulberry32((seed * 7919 + k * 104729) >>> 0);
  if (r() > 0.7) return 1;
  const len = 3 + 4 * r();
  const start = k * CHORUS_WINDOW_S + CHORUS_FADE_S + (CHORUS_WINDOW_S - len - 2 * CHORUS_FADE_S) * r();
  return 1 - smoothstep(start - CHORUS_FADE_S, start, t) * (1 - smoothstep(start + len, start + len + CHORUS_FADE_S, t));
}

/**
 * A room's crowd (David, 2026-12-04: "a less ppl and a more ppl sound effect for how many ppl are in it"): the
 * few-people bed alone up to 1 other player, the busy bed alone from 6, an equal-power crossfade between.
 */
export function crowdMix(others: number): { few: number; busy: number } {
  const b = smoothstep(1, 6, others);
  return { few: Math.cos((b * Math.PI) / 2), busy: Math.sin((b * Math.PI) / 2) };
}

type Bus = "outdoor" | "interior";
type Point = { x: number; z: number; r0: number; r1: number; pow?: number };
type Damp = { rain?: number; snow?: number; fog?: number };

export interface BedLayer {
  id: string;
  src: string;
  base: number;
  envs?: Partial<Record<Env, number>>;
  field?: "water" | "shore";
  point?: Point;
  curve?: keyof typeof CURVES;
  season?: keyof typeof SEASONS;
  damp?: Damp;
  weather?: (w: WeatherMix) => number;
  /** The night chorus's pauses: the gain follows chorusGate(t). */
  pauses?: boolean;
  /** An interior crowd layer: the few-people or the busy bed, crossfaded by crowdMix. */
  crowd?: "few" | "busy";
  /** Heard indoors (only the rain, faint through the roof); every other outdoor bed is silent inside. */
  heardIndoors?: boolean;
  bus: Bus;
}

export interface DetailLayer {
  id: string;
  srcs: readonly string[];
  gain: number;
  every: readonly [number, number];
  envs?: Partial<Record<Env, number>>;
  curve?: keyof typeof CURVES;
  season?: keyof typeof SEASONS;
  damp?: Damp;
  weather?: (w: WeatherMix) => number;
  bus: Bus;
}

const src = (file: string) => `/audio/ambient/${file}`;

/** Rain is louder against the plaza's fountain and murmur and the wharf's water, and a touch softer in the quiet forest, so it sits 1 to 4 LU over a clear day everywhere. */
const RAIN_ENVS: Partial<Record<Env, number>> = { beach: 1, sea: 1, wharf: 1.2, plaza: 1.2, meadow: 1, forest: 0.95, mountain: 1, ruins: 1 };

/** The beds (spec section 2, "Beds"). */
export const BEDS: readonly BedLayer[] = [
  { id: "sea-swell", src: src("amb-sea-1.ogg"), base: 0.4, field: "water", bus: "outdoor" },
  { id: "sea-deep", src: src("amb-open-sea.ogg"), base: 0.33, envs: { sea: 1 }, bus: "outdoor" },
  { id: "shore-edge", src: src("amb-shore-1.ogg"), base: 0.6, field: "shore", bus: "outdoor" },
  { id: "shore-beach", src: src("amb-shore-2.ogg"), base: 0.75, envs: { beach: 1 }, bus: "outdoor" },
  { id: "birds-morning", src: src("amb-birds-morning.ogg"), base: 0.52, envs: { meadow: 1, forest: 0.9, ruins: 0.3, mountain: 0.4 }, curve: "DAWN", season: "BIRDS", damp: { rain: 0.25, snow: 0.5, fog: 0.6 }, bus: "outdoor" },
  { id: "birds-afternoon", src: src("amb-birds-afternoon.ogg"), base: 0.4, envs: { meadow: 1, forest: 0.6 }, curve: "AFTERNOON", season: "BIRDS", damp: { rain: 0.25, snow: 0.5 }, bus: "outdoor" },
  { id: "insects-night", src: src("amb-insects-night.ogg"), base: 0.28, envs: { meadow: 1, forest: 1, plaza: 0.6, ruins: 0.7, mountain: 0.4, beach: 0.3 }, curve: "NIGHT", season: "INSECTS", damp: { rain: 0.2, snow: 0 }, pauses: true, bus: "outdoor" },
  { id: "forest-leaves", src: src("amb-forest-leaves.ogg"), base: 0.7, envs: { forest: 1, ruins: 0.5 }, weather: w => Math.min(1, 0.6 + 0.6 * w.wind), bus: "outdoor" },
  { id: "mountain-wind", src: src("amb-mountain-wind.ogg"), base: 0.5, envs: { mountain: 1 }, weather: w => Math.min(1, 0.7 + 0.5 * w.wind), bus: "outdoor" },
  { id: "ruins-air", src: src("amb-ruins-air.ogg"), base: 0.45, envs: { ruins: 1 }, bus: "outdoor" },
  { id: "village-murmur", src: src("amb-village-murmur.ogg"), base: 0.4, envs: { plaza: 1 }, curve: "ACTIVITY", damp: { rain: 0.5 }, bus: "outdoor" },
  { id: "fountain", src: src("amb-fountain.ogg"), base: 0.5, point: { x: 30, z: 50, r0: 5, r1: 30, pow: 2.5 }, bus: "outdoor" },
  { id: "wharf-pilings", src: src("amb-wharf-pilings.ogg"), base: 0.25, envs: { wharf: 1 }, bus: "outdoor" },
  { id: "rain-light", src: src("amb-rain-light.ogg"), base: 0.32, envs: RAIN_ENVS, weather: w => smoothstep(0, 0.3, w.rain) * (1 - 0.5 * smoothstep(0.6, 1, w.rain)), heardIndoors: true, bus: "outdoor" },
  { id: "rain-heavy", src: src("amb-rain-heavy.ogg"), base: 0.65, envs: RAIN_ENVS, weather: w => smoothstep(0.55, 1, w.rain), heardIndoors: true, bus: "outdoor" },
  { id: "wind-gusts", src: src("bed-wind.ogg"), base: 0.6, weather: w => smoothstep(0.4, 1, w.wind), bus: "outdoor" },
  { id: "snow-hush", src: src("amb-snow-hush.ogg"), base: 0.5, weather: w => w.snow, bus: "outdoor" },
  { id: "room-house", src: src("amb-room-house.ogg"), base: 0.5, envs: { house: 1 }, bus: "interior" },
  { id: "cafe-few", src: src("amb-cafe-few.ogg"), base: 0.5, envs: { cafe: 1 }, crowd: "few", bus: "interior" },
  { id: "cafe-busy", src: src("amb-cafe-busy.ogg"), base: 0.8, envs: { cafe: 1 }, crowd: "busy", bus: "interior" },
  { id: "museum-few", src: src("amb-museum-few.ogg"), base: 0.5, envs: { museum: 1 }, crowd: "few", bus: "interior" },
  { id: "museum-busy", src: src("amb-museum-busy.ogg"), base: 0.6, envs: { museum: 1 }, crowd: "busy", bus: "interior" },
  { id: "library-few", src: src("amb-library-few.ogg"), base: 0.4, envs: { library: 1 }, crowd: "few", bus: "interior" },
  { id: "library-busy", src: src("amb-library-busy.ogg"), base: 0.7, envs: { library: 1 }, crowd: "busy", bus: "interior" },
];

/** The details (spec section 2, "Details"): short one-shots on their own random clocks. */
export const DETAILS: readonly DetailLayer[] = [
  { id: "gull", srcs: [1, 2, 3, 4, 5, 6].map(n => src(`det-gull-${n}.ogg`)), gain: 0.35, every: [12, 35], envs: { wharf: 1, sea: 0.6 }, curve: "ACTIVITY", damp: { rain: 0.4 }, bus: "outdoor" },
  // The beach is narrow (its weight peaks near 0.5 on land), so its gulls carry a high gain and a short clock.
  { id: "gull-beach", srcs: [1, 2, 3, 4, 5, 6].map(n => src(`det-gull-${n}.ogg`)), gain: 0.9, every: [2, 6], envs: { beach: 1 }, curve: "ACTIVITY", damp: { rain: 0.4 }, bus: "outdoor" },
  { id: "songbird", srcs: ["thrush-1", "thrush-2", "thrush-3", "robin-1", "robin-2", "robin-3", "wcsparrow-1", "wcsparrow-2", "songsparrow-1", "songsparrow-2", "junco-1", "junco-2", "chickadee-1", "towhee-1", "bellingham-1"].map(b => src(`det-song-${b}.ogg`)), gain: 0.3, every: [8, 24], envs: { meadow: 1, forest: 1 }, curve: "DAWN", season: "BIRDS", damp: { rain: 0.2, snow: 0.5 }, bus: "outdoor" },
  { id: "finch", srcs: ["house-1", "house-2", "house-3", "house-4", "sparrow-1", "sparrow-2", "sparrow-3"].map(b => src(`det-finch-${b}.ogg`)), gain: 0.25, every: [6, 18], envs: { plaza: 1 }, curve: "ACTIVITY", season: "BIRDS", damp: { rain: 0.2, snow: 0.5 }, bus: "outdoor" },
  { id: "farbird", srcs: [1, 2, 3, 4, 5, 6, 7, 8].map(n => src(`det-farbird-${n}.ogg`)), gain: 0.22, every: [16, 45], envs: { ruins: 1 }, curve: "DAWN", season: "BIRDS", damp: { rain: 0.2, snow: 0.5 }, bus: "outdoor" },
  { id: "shorebird", srcs: ["killdeer-1", "killdeer-2", "oyster-1", "oyster-2", "oyster-3"].map(b => src(`det-shore-${b}.ogg`)), gain: 0.25, every: [15, 40], envs: { beach: 1, wharf: 0.3 }, curve: "ACTIVITY", damp: { rain: 0.4 }, bus: "outdoor" },
  { id: "owl", srcs: [src("det-owl-1.ogg"), src("det-owl-2.ogg")], gain: 0.28, every: [30, 80], envs: { forest: 1, ruins: 1, meadow: 0.3 }, curve: "NIGHT", damp: { rain: 0.3 }, bus: "outdoor" },
  { id: "frog", srcs: [src("det-frog-1.ogg"), src("det-frog-2.ogg")], gain: 0.3, every: [14, 40], envs: { meadow: 0.5, forest: 0.4, ruins: 0.3 }, curve: "NIGHT", season: "FROGS", bus: "outdoor" },
  { id: "wood-creak", srcs: [src("det-wood-creak-1.ogg"), src("det-wood-creak-2.ogg")], gain: 0.3, every: [7, 22], envs: { wharf: 1, house: 0.4 }, bus: "outdoor" },
];

const OUTDOOR_SET: ReadonlySet<string> = new Set(OUTDOOR_ENVS);

/** A detail's bus: the interior only when the detail belongs to the room you are in, else outdoors. */
export function detailBus(detail: DetailLayer, interior: InteriorEnv | null): "outdoor" | "interior" {
  return interior && (detail.envs?.[interior] ?? 0) > 0 ? "interior" : "outdoor";
}

function clamp01(v: number): number { return Math.max(0, Math.min(1, v)); }

function dampFactor(damp: Damp | undefined, w: WeatherMix): number {
  if (!damp) return 1;
  let f = 1;
  if (damp.rain !== undefined) f *= 1 + (damp.rain - 1) * w.rain;
  if (damp.snow !== undefined) f *= 1 + (damp.snow - 1) * w.snow;
  if (damp.fog !== undefined) f *= 1 + (damp.fog - 1) * w.fog;
  return f;
}

function pointFalloff(point: Point, x: number, z: number): number {
  const t = clamp01((Math.hypot(x - point.x, z - point.z) - point.r0) / (point.r1 - point.r0));
  return (1 - t) ** (point.pow ?? 2);
}

/** The environment term: outdoor weights, the water or shore field, a point's falloff, or one indoors. */
function envFactor(layer: { envs?: Partial<Record<Env, number>>; field?: "water" | "shore"; point?: Point }, input: RemixInput): number {
  if (layer.point) return pointFalloff(layer.point, input.x, input.z);
  if (layer.field) return layer.field === "water" ? input.field.waterAt(input.x, input.z) : input.field.shoreAt(input.x, input.z);
  if (!layer.envs) return 1;
  const weights: Partial<Record<Env, number>> = input.field.weightsAt(input.x, input.z);
  let sum = 0;
  for (const key of Object.keys(layer.envs) as Env[]) {
    const gain = layer.envs[key] ?? 0;
    if (OUTDOOR_SET.has(key)) sum += gain * (weights[key] ?? 0);
    else if (key === input.interior) sum += gain;
  }
  return sum;
}

function layerStrength(layer: { base?: number; envs?: Partial<Record<Env, number>>; field?: "water" | "shore"; point?: Point; curve?: keyof typeof CURVES; season?: keyof typeof SEASONS; damp?: Damp; weather?: (w: WeatherMix) => number }, input: RemixInput): number {
  let v = envFactor(layer, input);
  if (layer.curve) v *= curveAt(CURVES[layer.curve], input.hour);
  if (layer.season) v *= SEASONS[layer.season][input.season];
  v *= dampFactor(layer.damp, input.weather);
  if (layer.weather) v *= layer.weather(input.weather);
  return v;
}

export interface RemixInput {
  x: number;
  z: number;
  hour: number;
  season: Season;
  weather: WeatherMix;
  interior: InteriorEnv | null;
  interiorness: number;
  field: EnvField;
  /** Seconds on a running clock, for the chorus's pauses. */
  t: number;
  /** Other players in the room you are in (0 outdoors, offline or alone). */
  crowd: number;
}

export interface RemixFrame {
  beds: Record<string, number>;
  details: Record<string, number>;
  outdoorGain: number;
  outdoorLowpass: number;
  interiorGain: number;
  interior: InteriorEnv | null;
  piano: { cutoff: number; highShelfDb: number; lowShelfDb: number; airWet: number; roomWet: number };
}

/** The piano's room character per environment (spec section 4). */
export interface PianoPreset { cutoff: number; highShelfDb: number; lowShelfDb: number; airWet: number; roomWet: number }
export const PIANO_PRESETS: Record<Env, PianoPreset> = {
  beach: { cutoff: 9000, highShelfDb: -2, lowShelfDb: 0, airWet: 0.10, roomWet: 0 },
  sea: { cutoff: 9000, highShelfDb: -2, lowShelfDb: 0, airWet: 0.08, roomWet: 0 },
  wharf: { cutoff: 8500, highShelfDb: -2, lowShelfDb: 0, airWet: 0.10, roomWet: 0.04 },
  plaza: { cutoff: 9000, highShelfDb: -1.5, lowShelfDb: 0, airWet: 0.12, roomWet: 0.06 },
  meadow: { cutoff: 9000, highShelfDb: -2, lowShelfDb: 0, airWet: 0.14, roomWet: 0 },
  forest: { cutoff: 7500, highShelfDb: -3, lowShelfDb: 1, airWet: 0.20, roomWet: 0 },
  mountain: { cutoff: 9500, highShelfDb: -1.5, lowShelfDb: 0, airWet: 0.20, roomWet: 0 },
  ruins: { cutoff: 7000, highShelfDb: -2.5, lowShelfDb: 1, airWet: 0.26, roomWet: 0.08 },
  house: { cutoff: 6000, highShelfDb: 0, lowShelfDb: 2, airWet: 0, roomWet: 0.20 },
  cafe: { cutoff: 6500, highShelfDb: 0, lowShelfDb: 1.5, airWet: 0, roomWet: 0.24 },
  museum: { cutoff: 7000, highShelfDb: -1, lowShelfDb: 1, airWet: 0.22, roomWet: 0.10 },
  library: { cutoff: 6500, highShelfDb: 0, lowShelfDb: 1.5, airWet: 0.04, roomWet: 0.22 },
};

const logLerp = (a: number, b: number, t: number) => a * (b / a) ** t;

/** The outdoor preset at a point: the weighted sum of each environment's preset, its cutoff blended in log. */
function outdoorPiano(weights: Record<OutdoorEnv, number>): PianoPreset {
  let cutLog = 0;
  const out: PianoPreset = { cutoff: 0, highShelfDb: 0, lowShelfDb: 0, airWet: 0, roomWet: 0 };
  for (const env of OUTDOOR_ENVS) {
    const w = weights[env], p = PIANO_PRESETS[env];
    cutLog += w * Math.log(p.cutoff);
    out.highShelfDb += w * p.highShelfDb;
    out.lowShelfDb += w * p.lowShelfDb;
    out.airWet += w * p.airWet;
    out.roomWet += w * p.roomWet;
  }
  out.cutoff = Math.exp(cutLog);
  return out;
}

/** The frame of gains and bus settings at a position and moment. */
export function remixFrame(input: RemixInput): RemixFrame {
  const beds: Record<string, number> = {};
  for (const bed of BEDS) {
    const indoor = bed.bus === "interior";
    // An interior bed's environment rule replaces the outdoor weights: base when you are in its room, else 0.
    let factor = indoor ? envFactor(bed, input) : layerStrength(bed, input);
    if (bed.crowd) factor *= crowdMix(input.crowd)[bed.crowd];
    if (bed.pauses) factor *= chorusGate(input.t);
    // Indoors only the rain comes through (David, round 3: "no outside sound coming in like water, maybe rain sound is fine but very faint").
    if (!indoor && !bed.heardIndoors) factor *= 1 - input.interiorness;
    beds[bed.id] = clamp01(bed.base * factor);
  }
  const details: Record<string, number> = {};
  for (const detail of DETAILS) {
    let s = clamp01(layerStrength(detail, input));
    if (detailBus(detail, input.interior) === "outdoor") s *= 1 - input.interiorness;
    details[detail.id] = s < 0.05 ? 0 : s;
  }
  const i = input.interiorness;
  const open = outdoorPiano(input.field.weightsAt(input.x, input.z));
  const target = input.interior ? PIANO_PRESETS[input.interior] : open;
  const lerp = (a: number, b: number) => a + (b - a) * i;
  return {
    beds,
    details,
    // Indoors only the rain comes through (the other outdoor beds are silent inside): faint and muffled, as through a roof.
    outdoorGain: 1 + (0.5 - 1) * i,
    outdoorLowpass: logLerp(Math.min(logLerp(18000, 9000, input.weather.fog), logLerp(18000, 7000, input.weather.snow)), 1200, i),
    interiorGain: i,
    interior: input.interior,
    piano: {
      cutoff: logLerp(open.cutoff, target.cutoff, i),
      highShelfDb: lerp(open.highShelfDb, target.highShelfDb),
      lowShelfDb: lerp(open.lowShelfDb, target.lowShelfDb),
      airWet: lerp(open.airWet, target.airWet),
      roomWet: lerp(open.roomWet, target.roomWet),
    },
  };
}

/** Keep the `max` largest gains above 0.01; the rest go to 0. */
export function capBeds(beds: Record<string, number>, max: number): Record<string, number> {
  const kept = new Set(Object.entries(beds).filter(([, g]) => g > 0.01).sort((a, b) => b[1] - a[1]).slice(0, max).map(([id]) => id));
  const out: Record<string, number> = {};
  for (const id of Object.keys(beds)) out[id] = kept.has(id) ? beds[id] : 0;
  return out;
}

export function nextDetailDelay(every: readonly [number, number], s: number, rand: () => number = Math.random): number {
  return (every[0] + (every[1] - every[0]) * rand()) / Math.max(s, 0.25);
}

/** The silence between outdoor tracks, seconds; `pianoGap` picks one in [45, 120]. */
export const PIANO_GAP_S: readonly [number, number] = [45, 120];
export const pianoGap = (rand: () => number = Math.random) => PIANO_GAP_S[0] + (PIANO_GAP_S[1] - PIANO_GAP_S[0]) * rand();
export const PIANO_LEVEL = 0.55;
/** A track fades in over this many seconds, and out over its last ones (spec section 4). */
export const PIANO_FADE_IN_S = 3;
export const PIANO_FADE_OUT_S = 5;
/** Where the demo mix stands outdoors (the evidence renders' positions). */
export const DEMO_SPOTS: Record<OutdoorEnv, { x: number; z: number }> = {
  beach: { x: 3, z: 102 },
  sea: { x: 3, z: 130 },
  wharf: { x: 85, z: 46 },
  plaza: { x: 30, z: 61 },
  meadow: { x: -60, z: -48 },
  forest: { x: 36, z: -8 },
  mountain: { x: 1, z: -47 },
  ruins: { x: 45, z: -32 },
};
/** The ambience's dip while the piano plays: 1 dB (x0.89), measured by the piano bus analyser's RMS. */
export const DUCK = 0.89;
export const duckTarget = (rms: number) => (rms > 0.01 ? DUCK : 1);
export const BED_CAP = 6;
export const BED_CAP_LITE = 4;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One impulse-response channel: pre-delay of zeros, then seeded noise under an exponential decay, low-passed and normalised to peak 1. */
export function impulseSamples(sampleRate: number, seconds: number, preDelayS: number, dampHz: number, seed: number): Float32Array {
  const pre = Math.round(preDelayS * sampleRate), n = Math.round(seconds * sampleRate);
  const out = new Float32Array(pre + n);
  const rand = mulberry32(seed);
  const alpha = 1 - Math.exp(-2 * Math.PI * dampHz / sampleRate);
  let last = 0, peak = 0;
  for (let k = 0; k < n; k++) {
    last += alpha * (rand() * 2 - 1 - last);
    const v = last * Math.exp(-6.91 * (k / sampleRate) / seconds);
    out[pre + k] = v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  if (peak > 0) for (let k = pre; k < out.length; k++) out[k] /= peak;
  return out;
}

export const AIR_IR = { seconds: 1.8, preDelayS: 0.025, dampHz: 4000 } as const;
export const ROOM_IR = { seconds: 0.45, preDelayS: 0, dampHz: 6000 } as const;
