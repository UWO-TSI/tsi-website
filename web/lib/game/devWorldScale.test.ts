import { describe, expect, it } from "vitest";
import { CAM_PRESET, CAM_PRESETS } from "./devWorldScale";

describe("her camera (lane body-push, David's pick: A a little closer and flatter)", () => {
  it("is today's camera 5% closer and 2 to 3 deg flatter, its zoom band the same multiple of the distance", () => {
    const { a, her } = CAM_PRESETS;
    expect(her.cam / a.cam).toBeCloseTo(0.95);
    expect(((a.pitch - her.pitch) * 180) / Math.PI).toBeGreaterThanOrEqual(2);
    expect(((a.pitch - her.pitch) * 180) / Math.PI).toBeLessThanOrEqual(3);
    expect(her.zoom).toEqual(a.zoom);
    expect(her.aim).toBe(a.aim);
  });
  it("is off without her body (no page, the switch off): today's camera", () => {
    expect(CAM_PRESET).toBeNull();
  });
});
