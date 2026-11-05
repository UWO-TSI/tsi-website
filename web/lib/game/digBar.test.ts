import { describe, expect, it } from "vitest";
import { BAR, barDrain, barHit, depthOf, nextPace, strokeRate } from "./digBar";

const time = (k: Parameters<typeof barHit>[1], cps: number, tier = 0) => {
  let fill = 0, t = 0;
  while (fill < 1 && t < 60) { t += 1 / cps; fill = barHit(barDrain(fill, 1 / cps), k, tier); }
  return t;
};

describe("the dig in the world", () => {
  it("lies deeper the rarer it is: a purse shallowest, an epic and up deepest", () => {
    expect(depthOf("purse")).toBeLessThan(depthOf("common"));
    expect(depthOf("uncommon")).toBe(depthOf("rare"));
    expect(depthOf("epic")).toBe(depthOf("divine"));
    expect(time("legendary", 7)).toBeGreaterThan(time("common", 7));
  });
  it("is about 3 s for a common at 7 clicks a second, quicker with a better shovel", () => {
    expect(time("common", 7)).toBeGreaterThan(2.5);
    expect(time("common", 7)).toBeLessThan(4.5);
    expect(time("common", 7, 4)).toBeLessThan(time("common", 7));
  });
  it("drains when you slow down, and a slow click never gets there", () => {
    expect(barDrain(0.5, 1)).toBeCloseTo(0.5 - BAR.drain);
    expect(time("common", 2)).toBeGreaterThanOrEqual(60);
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
