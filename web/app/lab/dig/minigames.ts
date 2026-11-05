/**
 * The dig minigames pitched in specs/treasure.md section 14 (treasure lane, round 5), pure so the lab page and the
 * tests share them. Nothing here ships: if David picks one, it moves to lib/game/ with the dig overlay.
 *   the dig bar   every dig: click (tap, Space) as fast as you can to fill it; it drains all the time.
 *   pitch 1       after the bar, by the find's rarity: brushing (loop A) for common and uncommon finds, careful cuts
 *                 (loop C) for rare and up. A purse comes straight up.
 *   pitch 2       after the bar, every find: a Minesweeper-like grid, the find lies in pieces under it.
 * The roll is the server's, as today; these only decide how the find comes out and its condition.
 */

export type Kind = "purse" | "common" | "uncommon" | "rare" | "epic" | "legendary";
export type Condition = "pristine" | "fine" | "chipped";
export const KINDS: readonly Kind[] = ["purse", "common", "uncommon", "rare", "epic", "legendary"];
export const CONDITION: Record<Condition, string> = { pristine: "Pristine", fine: "Fine", chipped: "Chipped" };
/** One step of condition lost; a find never breaks. */
export const chip = (c: Condition): Condition => (c === "pristine" ? "fine" : "chipped");

/** The five shovels (section 6), tier 0 to 4. */
export const SHOVELS = [
  { key: "shovel-basic", name: "Rusted Shovel", rarity: "common" },
  { key: "shovel-mid", name: "Sturdy Shovel", rarity: "uncommon" },
  { key: "shovel-sturdy", name: "Tidecutter", rarity: "rare" },
  { key: "shovel-crystal", name: "Veilpiercer", rarity: "epic" },
  { key: "shovel-gold", name: "Spade of the Deep", rarity: "legendary" },
] as const;
export type Tier = 0 | 1 | 2 | 3 | 4;

/** How deep it lies (round 4): a purse 1, a common 2, an uncommon or a rare 3, an epic and up 4. */
export const depthOf = (k: Kind) => (k === "purse" ? 1 : k === "common" ? 2 : k === "uncommon" || k === "rare" ? 3 : 4);

/* ── The dig bar ──────────────────────────────────────────────────────────────────────────────────────────────── */

/** How much a better shovel moves per click (and the brush's width in pitch 1). */
export const POWER = [1, 1.15, 1.3, 1.45, 1.6] as const;
/** Clicks to fill with no drain, and the drain per second: about 3 s for a common at 7 clicks a second. */
export const BAR = { clicks: (depth: number) => 12 + 2 * depth, drain: 0.15 } as const;
export const barHit = (fill: number, k: Kind, tier: Tier) => Math.min(1, fill + POWER[tier] / BAR.clicks(depthOf(k)));
export const barDrain = (fill: number, dt: number) => Math.max(0, fill - BAR.drain * dt);

/* ── Pitch 1: brushing for the less rare, careful cuts for the rarer ──────────────────────────────────────────── */

export type Stage = "card" | "brush" | "cuts";
export const splitStage = (k: Kind): Stage => (k === "purse" ? "card" : k === "common" || k === "uncommon" ? "brush" : "cuts");

/** Loop A's square: an n by n of soil cells, each with the layers left on it; the find a disc in the middle layer. */
export const BRUSH_N = 24;
export type Brush = { depth: Float32Array; find: { x: number; y: number; r: number }; layers: number; lastChip: number };
export function brushSquare(k: Kind, seed: number): Brush {
  const layers = k === "common" ? 2 : 3, r = k === "common" ? 3.6 : 4.4, j = (seed % 5) - 2;
  return { depth: new Float32Array(BRUSH_N * BRUSH_N).fill(layers), find: { x: BRUSH_N / 2 + j, y: BRUSH_N / 2 - j / 2, r }, layers, lastChip: -Infinity };
}
const inFind = (b: Brush, x: number, y: number) => Math.hypot(x + 0.5 - b.find.x, y + 0.5 - b.find.y) <= b.find.r;
/** How much of the find is uncovered (0..1); at BRUSH_DONE it comes loose. */
export const BRUSH_DONE = 0.85;
export function uncovered(b: Brush) {
  let n = 0, open = 0;
  for (let y = 0; y < BRUSH_N; y++) for (let x = 0; x < BRUSH_N; x++) if (inFind(b, x, y)) { n++; if (b.depth[y * BRUSH_N + x] <= 0) open++; }
  return n ? open / n : 1;
}
/** The fastest the brush may cross the uncovered find before it chips (cells a second), by shovel. */
export const chipSpeed = (tier: Tier) => 42 * POWER[tier];
/** Layers a cell loses per cell the brush travels over it, and the brush's radius in cells. */
export const BRUSH_R = 2.4;
const SWEEP = 0.14;
/**
 * One brush stroke from (x0, y0) to (x1, y1), in cells, at `speed` cells a second, `t` seconds in. Soil under the
 * brush thins with the distance moved; crossing the uncovered find faster than chipSpeed chips it (once a stroke,
 * at most every 0.8 s). Returns whether it chipped.
 */
export function brushStroke(b: Brush, x0: number, y0: number, x1: number, y1: number, speed: number, tier: Tier, t: number) {
  const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(len / 0.5)), r = BRUSH_R * POWER[tier], amount = (SWEEP * len) / steps;
  let overFind = false;
  for (let s = 0; s <= steps; s++) {
    const px = x0 + ((x1 - x0) * s) / steps, py = y0 + ((y1 - y0) * s) / steps;
    for (let y = Math.max(0, Math.floor(py - r)); y <= Math.min(BRUSH_N - 1, Math.ceil(py + r)); y++)
      for (let x = Math.max(0, Math.floor(px - r)); x <= Math.min(BRUSH_N - 1, Math.ceil(px + r)); x++) {
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
        if (d > r) continue;
        const i = y * BRUSH_N + x;
        if (b.depth[i] <= 0 && inFind(b, x, y)) overFind = true;
        b.depth[i] = Math.max(0, b.depth[i] - amount * (1 - (d / r) * 0.6) * 4);
      }
  }
  if (!overFind || speed <= chipSpeed(tier) || t - b.lastChip < 0.8) return false;
  b.lastChip = t;
  return true;
}

/** Loop C (approved in round 4): the cuts before the brush beat, the gold band, the meter's fill time. */
export const cutsFor = (k: Kind, tier: Tier) => Math.max(1, (k === "rare" ? 2 : 3) - (tier >= 3 ? 1 : 0));
export const GOLD = [0.1, 0.13, 0.16, 0.19, 0.22] as const;
export const FILL_S = 0.9;
export type Cut = "clean" | "shallow" | "deep";
/** Letting go at `v` (0..1): in the gold a clean cut, under it half a layer, at the top too deep. */
export const cutAt = (v: number, tier: Tier): Cut => (v >= 1 ? "deep" : v >= 1 - GOLD[tier] ? "clean" : "shallow");
/** The brush beat: a ring closing on the find over RING_S; a tap with the ring within the band of the find's edge counts. */
export const RING_S = 1.1, BEATS = 3;
export const ringAt = (t: number, from: number, to: number) => from - ((t % RING_S) / RING_S) * (from - to * 0.4);
export const onBeat = (ring: number, to: number, tier: Tier) => Math.abs(ring - to) <= to * (0.16 + GOLD[tier]);

/* ── Pitch 2: the sweeper ─────────────────────────────────────────────────────────────────────────────────────── */

/** The grid and the pieces the find lies in, by its rarity: rarer is bigger and in more pieces. */
export const SWEEP_SIZE: Record<Exclude<Kind, "purse">, { n: number; pieces: number }> = {
  common: { n: 5, pieces: 2 }, uncommon: { n: 5, pieces: 3 }, rare: { n: 6, pieces: 4 }, epic: { n: 6, pieces: 5 }, legendary: { n: 7, pieces: 6 },
};
/** Pieces that glint at the start, by shovel (the Veilpiercer feels the find through the soil). */
export const GLINTS = [0, 0, 0, 1, 2] as const;
/** A tile: 0 turf, 1 spaded, 2 brushed. */
export type Sweep = { n: number; piece: Uint8Array; open: Uint8Array; glint: number[] };
const rng = (seed: number) => () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9 | 0; return ((seed >>> 0) % 100000) / 100000; };
/** The layout after the first spade at `first`: pieces placed anywhere but the 3 by 3 round it, so it always opens ground. */
export function sweepGrid(k: Exclude<Kind, "purse">, tier: Tier, first: number, seed: number): Sweep {
  const { n, pieces } = SWEEP_SIZE[k], r = rng(seed), piece = new Uint8Array(n * n), fx = first % n, fy = Math.floor(first / n);
  const free = Array.from({ length: n * n }, (_, i) => i).filter((i) => Math.abs((i % n) - fx) > 1 || Math.abs(Math.floor(i / n) - fy) > 1);
  for (let p = 0; p < pieces; p++) piece[free.splice(Math.floor(r() * free.length), 1)[0]] = 1;
  const glint = Array.from(piece.keys()).filter((i) => piece[i]).slice(0, GLINTS[tier]);
  return { n, piece, open: new Uint8Array(n * n), glint };
}
const around = (n: number, i: number) => {
  const x = i % n, y = Math.floor(i / n), out: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n) out.push((y + dy) * n + x + dx);
  return out;
};
/** Pieces in the eight tiles round `i` (the number a spaded tile shows). */
export const near = (s: Sweep, i: number) => around(s.n, i).reduce((c, j) => c + s.piece[j], 0);
/** Spade a tile: a piece under it chips (it's open now, as if brushed); a 0 opens its neighbours as Minesweeper does. */
export function spade(s: Sweep, i: number): "chip" | "open" | "none" {
  if (s.open[i]) return "none";
  if (s.piece[i]) { s.open[i] = 2; return "chip"; }
  const todo = [i];
  while (todo.length) {
    const j = todo.pop()!;
    if (s.open[j] || s.piece[j]) continue;
    s.open[j] = 1;
    if (!near(s, j)) todo.push(...around(s.n, j));
  }
  return "open";
}
/** Brush a tile: slow (BRUSH_TILE_S) but it never chips; a piece comes up whole. */
export const BRUSH_TILE_S = 0.6;
export const brushTile = (s: Sweep, i: number) => { if (!s.open[i]) s.open[i] = s.piece[i] ? 2 : 1; };
export const piecesLeft = (s: Sweep) => s.piece.reduce((c, p, i) => c + (p && !s.open[i] ? 1 : 0), 0);
