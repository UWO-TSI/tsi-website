import { describe, expect, it } from "vitest";
import { PIT, TWITCH_S, digPit, digRays, digScuff, digTwitch, pitDepth, pitWidth } from "./digMark";

const radius = (g: ReturnType<typeof digScuff>) => { g.computeBoundingSphere(); return g.boundingSphere!.radius; };
const flatFinite = (g: ReturnType<typeof digScuff>) => {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) { expect(Number.isFinite(p.getX(i)) && Number.isFinite(p.getZ(i))).toBe(true); expect(p.getY(i)).toBe(0); }
  return p.count;
};

// David 2026-10-28: "way more subtle and small", "hard to find usually"; the sand's "similar to the dirt".
describe("a dig spot's mark", () => {
  it("is a small flat scuff with two crumbs, its own per seed", () => {
    for (const seed of [3, 10, 17]) {
      const g = digScuff(seed);
      expect(flatFinite(g)).toBe((9 + 5 + 5) * 3);
      expect(radius(g)).toBeLessThan(0.35);
    }
    expect(digScuff(3).getAttribute("position").array).not.toEqual(digScuff(10).getAttribute("position").array);
  });
});

// Treasure round 7, David: "the hole should also look like a organic hole and not a perfect circle", "needs to feel depth".
describe("a dig's pit", () => {
  const radii = (g: ReturnType<typeof digPit>["lid"]) => {
    const p = g.getAttribute("position"), r: number[] = [];
    for (let i = 1; i < p.count; i++) r.push(Math.hypot(p.getX(i), p.getZ(i)));
    return r;
  };
  it("opens in an organic outline, its own per seed, with a flat lid over the opening", () => {
    const a = digPit(5), r = radii(a.lid);
    expect(Math.max(...r) / Math.min(...r)).toBeGreaterThan(1.2);
    for (let i = 0; i < a.lid.getAttribute("position").count; i++) expect(a.lid.getAttribute("position").getY(i)).toBe(0);
    expect(a.lid.getAttribute("position").array).not.toEqual(digPit(12).lid.getAttribute("position").array);
  });
  it("goes down a unit, narrowing, and darkens from the rim to the floor", () => {
    const { bowl } = digPit(5), p = bowl.getAttribute("position"), c = bowl.getAttribute("color");
    bowl.computeBoundingBox();
    expect(bowl.boundingBox!.max.y).toBe(0);
    expect(bowl.boundingBox!.min.y).toBeLessThan(-1);
    const top = Math.hypot(p.getX(0), p.getZ(0)), floor = p.count - 1;
    expect(Math.hypot(p.getX(floor - 1), p.getZ(floor - 1))).toBeLessThan(top * 0.6);
    expect(c.getX(floor)).toBeLessThan(c.getX(0) * 0.35);
  });
  it("has a raised rim of turned earth that covers the opening's edge", () => {
    const { rim, lid } = digPit(5);
    rim.computeBoundingBox();
    expect(rim.boundingBox!.max.y).toBeGreaterThan(0.04);
    expect(Math.min(...radii(rim))).toBeLessThan(Math.min(...radii(lid)));
    expect(Math.max(...radii(rim))).toBeGreaterThan(Math.max(...radii(lid)) * 1.3);
  });
});

// Round 8: a common's dig done is round 7's approved pit; a rarer one opens wider and deeper past it.
describe("a pit's size as it's dug", () => {
  it("starts small, is round 7's pit when a common is done, and keeps growing", () => {
    expect(pitWidth(0)).toBeLessThan(0.5);
    expect(pitWidth(1)).toBeCloseTo(1);
    expect(pitDepth(1)).toBeCloseTo(PIT.depth);
    expect(pitWidth(1.7)).toBeGreaterThan(1.3);
    expect(pitDepth(1.7)).toBeGreaterThan(PIT.depth * 1.5);
  });
});

describe("the light out of a dig", () => {
  it("is n shafts fanning up and out, bright at the base and gone at the top", () => {
    const g = digRays(7), p = g.getAttribute("position"), c = g.getAttribute("color");
    expect(p.count).toBe(7 * 4);
    expect(c.itemSize).toBe(4);
    for (let i = 0; i < p.count; i++) {
      const top = p.getY(i) > 0.5;
      expect(c.getW(i)).toBe(top ? 0 : 1);
      if (top) expect(Math.hypot(p.getX(i), p.getZ(i))).toBeGreaterThan(0.3);
    }
  });
});

describe("the pit faces the camera above it", () => {
  const up = (g: ReturnType<typeof digPit>["lid"]) => {
    const p = g.getAttribute("position"), i = g.getIndex()!, v = (k: number) => [p.getX(k), p.getY(k), p.getZ(k)];
    for (let t = 0; t < i.count; t += 3) {
      const [a, b, c] = [v(i.getX(t)), v(i.getX(t + 1)), v(i.getX(t + 2))];
      const ux = b[0] - a[0], uz = b[2] - a[2], wx = c[0] - a[0], wz = c[2] - a[2];
      expect(uz * wx - ux * wz).toBeGreaterThan(0); // the face normal's y
    }
  };
  it("lid and rim wind counter-clockwise from above (front faces, not culled)", () => { const g = digPit(5); up(g.lid); up(g.rim); });
});

// r3, the sand's mark: "make it move or twitch a lil bit".
describe("a dig spot's twitch", () => {
  const sample = (seed: number) => Array.from({ length: 1200 }, (_, i) => digTwitch(i / 60, seed));
  it("rests most of the time and twitches a little every few seconds, its own rhythm per spot", () => {
    for (const seed of [3, 10.5, 77]) {
      const s = sample(seed), moving = s.filter(x => x.scale !== 1 || x.turn !== 0).length / s.length;
      expect(moving).toBeGreaterThan(0.03);
      expect(moving).toBeLessThan(0.2);
      for (const x of s) { expect(Math.abs(x.scale - 1)).toBeLessThan(0.25); expect(Math.abs(x.turn)).toBeLessThan(0.23); }
    }
    expect(sample(3)).not.toEqual(sample(77));
  });
  it("settles back to rest as each twitch ends", () => {
    const at = sample(3).findIndex(x => x.scale !== 1);
    const end = digTwitch(at / 60 + TWITCH_S - 0.01, 3);
    expect(Math.abs(end.scale - 1)).toBeLessThan(0.01);
    expect(Math.abs(end.turn)).toBeLessThan(0.01);
  });
});
