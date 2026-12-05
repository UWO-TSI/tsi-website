import { describe, expect, it } from "vitest";
import { BAR, POWER, barDrain, barHit, depthOf, digGrowth, nextPace, strokeRate } from "./digBar";

const time = (k: Parameters<typeof barHit>[1], cps: number, tier = 0) => {
  let fill = 0, t = 0;
  while (fill < 1 && t < 60) { t += 1 / cps; fill = barHit(barDrain(fill, 1 / cps, tier), k, tier); }
  return t;
};
const LADDER = ["purse", "common", "uncommon", "rare", "epic", "legendary", "divine"] as const;

describe("the dig in the world", () => {
  // Round 8, David: "longer the digging ring, the deepmer visually the hole get and you can kinda feel the rarity".
  it("lies deeper and takes longer the rarer it is, every step of the ladder", () => {
    for (let i = 1; i < LADDER.length; i++) {
      expect(depthOf(LADDER[i])).toBeGreaterThan(depthOf(LADDER[i - 1]));
      expect(time(LADDER[i], 7, 2)).toBeGreaterThan(time(LADDER[i - 1], 7, 2));
    }
  });
  it("is about 3 s for a common at 7 clicks a second with the starter shovel, about twice that for an epic", () => {
    expect(time("common", 7)).toBeGreaterThan(2.5);
    expect(time("common", 7)).toBeLessThan(4.5);
    expect(time("epic", 7)).toBeGreaterThan(time("common", 7) * 1.5);
  });
  // Round 8, David: "the difficulting of digging, how long they have to dig, how fast the whole fills up, depends on the shovel".
  it("digs in fewer clicks and fills back in slower with every better shovel", () => {
    for (let t = 1; t < POWER.length; t++) {
      expect(barHit(0, "rare", t)).toBeGreaterThan(barHit(0, "rare", t - 1));
      expect(BAR.drain[t]).toBeLessThan(BAR.drain[t - 1]);
      expect(time("rare", 7, t)).toBeLessThan(time("rare", 7, t - 1));
    }
    expect(time("legendary", 7, 4)).toBeLessThan(time("common", 7, 0));
  });
  it("drains when you slow down; a slow click never gets there with the starter, a better shovel holds on", () => {
    expect(barDrain(0.5, 1, 0)).toBeCloseTo(0.5 - BAR.drain[0]);
    expect(barDrain(0.05, 1, 0)).toBe(0);
    expect(time("common", 2)).toBeGreaterThanOrEqual(60);
    expect(time("common", 2, 4)).toBeLessThan(60);
  });
  it("opens the pit with the clicks dug, not the share: a rare one keeps growing past where a common stops", () => {
    const after = (k: Parameters<typeof barHit>[1], n: number) => { let f = 0; for (let i = 0; i < n; i++) f = barHit(f, k, 0); return digGrowth(f, k); };
    expect(digGrowth(0, "rare")).toBe(0);
    expect(digGrowth(1, "common")).toBeCloseTo(1);
    expect(after("rare", 10)).toBeCloseTo(after("common", 10));
    for (let i = 1; i < LADDER.length; i++) expect(digGrowth(1, LADDER[i])).toBeGreaterThan(digGrowth(1, LADDER[i - 1]));
    expect(digGrowth(1, "legendary")).toBeGreaterThan(1.6);
    expect(digGrowth(1, "divine")).toBeLessThan(2.2);
  });
  it("swings the spade faster the faster you click, within the clip's range", () => {
    expect(strokeRate(0)).toBe(1);
    expect(strokeRate(7)).toBeGreaterThan(strokeRate(3));
    expect(strokeRate(50)).toBe(2.2);
  });
  it("reads the click pace from the gaps between clicks", () => {
    let pace = 0;
    for (let i = 0; i < 12; i++) pace = nextPace(pace, 1 / 7);
    expect(pace).toBeGreaterThan(6.5);
    expect(nextPace(7, 2)).toBeLessThan(7);
  });
});
