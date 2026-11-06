/**
 * The dig (treasure round 6, specs/treasure.md section 15): David's round 4 note, "clicking as fast as you can to fill a
 * dig bar, and the bar slowly decreases if not fasted enough", played in the world with no overlay (round 5's note,
 * "i want the character to just dig it and maybe something small visually to show digging progress"). Every click or
 * tap with the shovel at a dig spot fills it; it drains all the time; full, the find comes up. Round 8's numbers: the shovel and the find set them.
 * Pure: VillageLife digs with it, /lab/dig's bar shares it.
 */
import { RARITY_RANK, type Rarity } from "@/lib/rarity";

/** What lies down there: a purse of coins or a gem (lib/collections/digLoot.ts), or a find of its rarity. */
export type DigKind = "purse" | Rarity;

/**
 * The shovel sets the dig (round 8, David: "the difficulting of digging, how long they have to dig, how fast the whole
 * fills up, depends on the shovel"): by tier (lib/game/tools.ts tier 1 to 5 is index 0 to 4), how far a click moves it
 * and how fast the hole fills back in (a share a second) when you slow down. Better shovels dig faster and hold on longer.
 */
export const POWER = [1, 1.2, 1.4, 1.65, 1.9] as const;
/** Clicks to fill with no drain by depth, and the drain by tier: about 3 s for a common at 7 clicks a second with the starter. */
export const BAR = { clicks: (depth: number) => 9 + 3 * depth, drain: [0.15, 0.12, 0.1, 0.08, 0.06] } as const;
/** How deep it lies, so how long it takes (round 8: "you can kinda feel the rarity"): a purse 1, a common 2, one more each step up. */
export const depthOf = (k: DigKind) => (k === "purse" ? 1 : RARITY_RANK[k] + 2);
export const barHit = (fill: number, k: DigKind, tier: number) => Math.min(1, fill + POWER[tier] / BAR.clicks(depthOf(k)));
export const barDrain = (fill: number, dt: number, tier: number) => Math.max(0, fill - BAR.drain[tier] * dt);
/**
 * How far the pit has opened at `fill` (round 8, David: "longer the digging ring, the deepmer visually the hole get and you
 * can kinda feel the rarity based on how big the hole"): by the clicks dug, not the share, so every dig opens alike and a
 * rare one keeps opening past where a common one stops. 1 is a common's, done (lib/game/digMark.ts pitWidth and pitDepth).
 */
export const digGrowth = (fill: number, k: DigKind) => (fill * BAR.clicks(depthOf(k))) / BAR.clicks(2);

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
