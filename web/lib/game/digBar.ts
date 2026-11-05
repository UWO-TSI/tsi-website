/**
 * The dig (treasure round 6, specs/treasure.md section 15): David's round 4 note, "clicking as fast as you can to fill a
 * dig bar, and the bar slowly decreases if not fasted enough", played in the world with no overlay (round 5's note,
 * "i want the character to just dig it and maybe something small visually to show digging progress"). Every click or
 * tap with the shovel at a dig spot fills it; it drains all the time; full, the find comes up. Round 5's numbers.
 * Pure: VillageLife digs with it, /lab/dig's bar shares it.
 */
import type { Rarity } from "@/lib/rarity";

/** What lies down there: a purse of coins or a gem (lib/collections/digLoot.ts), or a find of its rarity. */
export type DigKind = "purse" | Rarity;

/** How much a better shovel moves per click, by tier (lib/game/tools.ts tier 1 to 5 is index 0 to 4). */
export const POWER = [1, 1.15, 1.3, 1.45, 1.6] as const;
/** Clicks to fill with no drain, and the drain per second: about 3 s for a common at 7 clicks a second. */
export const BAR = { clicks: (depth: number) => 12 + 2 * depth, drain: 0.15 } as const;
/** How deep it lies (round 4): a purse 1, a common 2, an uncommon or a rare 3, an epic and up 4. */
export const depthOf = (k: DigKind) => (k === "purse" ? 1 : k === "common" ? 2 : k === "uncommon" || k === "rare" ? 3 : 4);
export const barHit = (fill: number, k: DigKind, tier: number) => Math.min(1, fill + POWER[tier] / BAR.clicks(depthOf(k)));
export const barDrain = (fill: number, dt: number) => Math.max(0, fill - BAR.drain * dt);

/**
 * How fast the character swings the spade for how fast you click (clicks a second, smoothed): the Dig clip's own pace
 * at a slow click, about twice it flat out. A stroke plays through; the next starts while you keep clicking.
 */
export const strokeRate = (pace: number) => Math.min(2.2, Math.max(1, 0.7 + pace * 0.2));
/** The clicks-a-second estimate after a click `dt` seconds after the last: a short running average. */
export const nextPace = (pace: number, dt: number) => pace + (Math.min(12, 1 / Math.max(dt, 1 / 12)) - pace) * 0.35;
/** A dig with no click for this long has stopped: the spade rests (the bar keeps draining). */
export const IDLE_MS = 450;

/** One dig under way: how full, what's down there (the node's roll, then the server's), the shovel, the click pace. */
export interface Digging { fill: number; kind: DigKind; tier: number; pace: number; lastTap: number; strokeEnd: number; done: boolean }
/** How a dig shows its progress at the spot (round 6 pitch): the hole growing with dirt piling up beside it (the pick),
 * a ring filling on the ground round the spot, or a small bar over it. */
export type DigMarkKind = "hole" | "ring" | "bar";
