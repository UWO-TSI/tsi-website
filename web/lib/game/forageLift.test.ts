import { describe, expect, it } from "vitest";
import { LIFT, handOf, liftMs, liftPose, type Lift } from "./forageLift";

const out = () => ({ x: 0, y: 0, z: 0, scale: 1 });
describe("taking a thing into a hand", () => {
  const lift: Lift = { t0: 1000, from: { x: 1, y: 0, z: 2 }, to: handOf({ x: 0, y: 0, z: 0 }, 0), ms: LIFT.ms };
  it("leaves from where it lay and ends in the picker's hand, shrinking into it", () => {
    const o = out();
    expect(liftPose(lift, 1000, o)).toBe(true);
    expect(o).toMatchObject({ x: 1, y: 0, z: 2 });
    expect(liftPose(lift, 1000 + LIFT.ms, o)).toBe(false);
    expect(o.x).toBeCloseTo(lift.to.x, 6); expect(o.y).toBeCloseTo(lift.to.y, 6); expect(o.z).toBeCloseTo(lift.to.z, 6);
    expect(o.scale).toBeLessThan(0.3);
  });
  it("is the picker's own hand: in front of whoever picked it, at their height", () => {
    const h = handOf({ x: 4, y: 1, z: 4 }, Math.PI / 2);
    expect(h.x).toBeGreaterThan(4); expect(h.z).toBeCloseTo(4, 6); expect(h.y).toBeGreaterThan(1.4);
  });
  it("rises out of its hole first when it was dug up, then goes to the hand", () => {
    const dug: Lift = { ...lift, rise: 250, riseBy: 0.35 }, o = out();
    liftPose(dug, 1000 + 125, o);
    expect(o.x).toBe(1); expect(o.z).toBe(2); expect(o.y).toBeGreaterThan(0.2);
    liftPose(dug, 1000 + 249, o);
    const top = o.y;
    liftPose(dug, 1000 + 251, o);
    expect(Math.abs(o.y - top)).toBeLessThan(0.05);
    expect(liftPose(dug, 1000 + 250 + LIFT.ms, o)).toBe(false);
  });
  it("rests in a palm that moves (her body), then shrinks into the bag", () => {
    const hand = { x: 0, y: 1, z: 0 };
    const held: Lift = { t0: 1000, from: { x: 1, y: 0, z: 2 }, to: hand, follow: hand, ms: 160, rest: 900 }, o = out();
    expect(liftPose(held, 1000 + 160 + 10, o)).toBe(true);
    expect(o).toMatchObject({ x: 0, y: 1, z: 0, scale: 1 });
    hand.y = 1.5; // the palm rises to look at it: the thing goes with it
    liftPose(held, 1000 + 600, o);
    expect(o.y).toBe(1.5); expect(o.scale).toBe(1);
    expect(liftPose(held, 1000 + 160 + 900 + LIFT.shrink / 2, o)).toBe(true);
    expect(o.scale).toBeLessThan(1);
    expect(liftPose(held, 1000 + liftMs(held), o)).toBe(false);
    expect(liftMs(held)).toBe(160 + 900 + LIFT.shrink);
  });
  it("moves smoothly the whole way (no jump between frames)", () => {
    const dug: Lift = { ...lift, rise: 250, riseBy: 0.35 }, a = out(), b = out();
    for (let t = 1000; t < 1000 + 250 + LIFT.ms; t += 16) {
      liftPose(dug, t, a); liftPose(dug, t + 16, b);
      expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)).toBeLessThan(0.25);
    }
  });
  it("floats at the top of its rise for its hold, to be seen, then goes to the hand", () => {
    const dug: Lift = { ...lift, rise: 250, riseBy: 0.85, hold: 600 }, o = out();
    liftPose(dug, 1000 + 550, o);
    expect(o).toMatchObject({ x: 1, z: 2, scale: 1 }); expect(o.y).toBeGreaterThan(0.9); expect(o.y).toBeLessThan(0.95);
    expect(liftPose(dug, 1000 + 250, o)).toBe(true); expect(o.y).toBeCloseTo(0.85, 6);
    expect(liftPose(dug, 1000 + 849.9, o)).toBe(true); expect(o.y).toBeCloseTo(0.85, 3);
    expect(liftPose(dug, 1000 + 850 + LIFT.ms, o)).toBe(false);
  });
});
