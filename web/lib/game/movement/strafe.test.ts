import { describe, expect, it } from "vitest";
import { strafeClip, strafeFocus, strafeLock, strafeSector, toggleStrafeLock, moveLean, leanEase } from "./strafe";

const deg = (d: number) => (d * Math.PI) / 180;

describe("the strafe lock's sectors (lane movement-tech)", () => {
  it("reads her travel against her facing: forward, left, right, back", () => {
    expect(strafeSector(0, 0)).toBe("F");
    expect(strafeSector(Math.PI / 2, 0)).toBe("L");
    expect(strafeSector(-Math.PI / 2, 0)).toBe("R");
    expect(strafeSector(Math.PI, 0)).toBe("B");
  });
  it("keeps a diagonal from flickering with 10 degrees of hysteresis", () => {
    expect(strafeSector(deg(50), 0, "F")).toBe("F");
    expect(strafeSector(deg(60), 0, "F")).toBe("L");
    expect(strafeSector(deg(40), 0, "L")).toBe("L");
    expect(strafeSector(deg(30), 0, "L")).toBe("F");
  });
});

describe("the strafe lock's clips", () => {
  it("names the gait or dash for the sector, forward keeping its own, and falls back where there is none", () => {
    expect(strafeClip("Run", "L")).toBe("StrafeRunL");
    expect(strafeClip("Dash", "B")).toBe("DashB");
    expect(strafeClip("Idle", "L")).toBe("Idle");
    expect(strafeClip("Walk", "F")).toBe("Walk");
  });
});

describe("the strafe lock's camera focus", () => {
  it("trails her sideways move, leads her forward one, and never lags past 1 u", () => {
    const [x, z] = strafeFocus(-7.4, 0, 0, 1.5);
    expect(x).toBeCloseTo(0.888, 3);
    expect(z).toBeCloseTo(0, 6);
    expect(strafeFocus(0, 12, 0, 1.5)).toEqual([0, 1.44]);
    expect(strafeFocus(20, 0, 0, 1.5)[0]).toBe(-1);
  });
});

describe("the strafe lock's toggle", () => {
  it("switches on and off", () => {
    expect(strafeLock.on).toBe(false);
    toggleStrafeLock();
    expect(strafeLock.on).toBe(true);
    toggleStrafeLock();
    expect(strafeLock.on).toBe(false);
  });
});

describe("moveLean (FlameMagic's Leaning)", () => {
  it("leans 10 degrees toward a sideways move, none forward unless locked", () => {
    const [p, r] = moveLean(-Math.PI / 2, 0, 5, false); // moving right, facing +z
    expect(p).toBeCloseTo(0, 6); expect(r).toBeCloseTo(10, 6);
    const [p2, r2] = moveLean(Math.PI / 2, 0, 5, true); // left, locked
    expect(p2).toBeCloseTo(0, 6); expect(r2).toBeCloseTo(-10, 6);
  });
  it("pitches forward 10 moving forward under the lock, back moving back, nothing standing", () => {
    expect(moveLean(0, 0, 5, true)[0]).toBeCloseTo(10, 6);
    expect(moveLean(Math.PI, 0, 5, true)[0]).toBeCloseTo(-10, 6);
    expect(moveLean(0, 0, 0.3, true)).toEqual([0, 0]);
  });
  it("eases 0.2 of the way a 60 Hz frame", () => {
    expect(leanEase(1 / 60)).toBeCloseTo(0.2, 6);
    expect(leanEase(1 / 30)).toBeCloseTo(0.36, 6);
  });
});
