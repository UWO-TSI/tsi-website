import { describe, expect, it } from "vitest";
import { locomotion, matchPhase } from "@/lib/game/character/clips";
import { SMEAR, brushAlpha, smearIntensity } from "@/components/game/character/limbSmear";

const WALK = 7.4;

describe("locomotion (her three gaits, lane movement)", () => {
  it("keeps today's body on Idle, Walk and Run without a Jog clip", () => {
    expect(locomotion(0, WALK)).toBe("Idle");
    expect(locomotion(7.4, WALK)).toBe("Walk");
    expect(locomotion(9.3, WALK)).toBe("Run");
    expect(locomotion(8.6, WALK, "Run")).toBe("Run");
    expect(locomotion(8.4, WALK, "Run")).toBe("Walk");
  });
  it("walks, jogs and sprints by ground speed with her gaits", () => {
    const HER = { walk: 1.8, jog: 5.3, sprint: 16 };
    // Jog above sqrt(1.8 * 5.3) = 3.09 (back to Walk under 0.9 of it, 2.78); Run above sqrt(5.3 * 16) = 9.21 (back under 8.47).
    expect(locomotion(1.8, 1.8, null, HER)).toBe("Walk");
    expect(locomotion(3.2, 1.8, null, HER)).toBe("Jog");
    expect(locomotion(2.9, 1.8, "Jog", HER)).toBe("Jog");
    expect(locomotion(2.7, 1.8, "Jog", HER)).toBe("Walk");
    expect(locomotion(5.3, 1.8, "Jog", HER)).toBe("Jog");
    expect(locomotion(9.3, 1.8, "Jog", HER)).toBe("Run");
    expect(locomotion(8.6, 1.8, "Run", HER)).toBe("Run");
    expect(locomotion(8.4, 1.8, "Run", HER)).toBe("Jog");
    expect(locomotion(10.3, 1.8, null, null)).toBe("Run");
  });
  it("matches Walk's phase onto Jog's contacts", () => {
    expect(matchPhase("Walk", 0.25, "Jog")).toBeCloseTo(((0 + 0.25 - 0.9926) % 1 + 1) % 1);
  });
});

describe("limb smear constants", () => {
  it("ramps intensity from slow to fast", () => {
    expect(smearIntensity(0)).toBe(0);
    expect(smearIntensity(SMEAR.slow)).toBeCloseTo(0);
    expect(smearIntensity(SMEAR.fast)).toBeCloseTo(1);
    expect(smearIntensity(SMEAR.fast * 2)).toBe(1);
    let prev = 0;
    for (let v = SMEAR.slow; v <= SMEAR.fast; v += 0.25) {
      const a = smearIntensity(v);
      expect(a).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = a;
    }
  });
  it("has a solid newest edge and a ragged, brushy mean", () => {
    for (let y = 0; y <= 31; y++) expect(brushAlpha(1, y / 31)).toBe(1);
    let sum = 0;
    for (let x = 0; x < 64; x++) for (let y = 0; y < 32; y++) sum += brushAlpha(x / 63, y / 31);
    const mean = sum / (64 * 32);
    expect(mean).toBeGreaterThan(0.35);
    expect(mean).toBeLessThan(0.8);
  });
});
