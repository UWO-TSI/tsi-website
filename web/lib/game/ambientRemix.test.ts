import { describe, expect, it } from "vitest";
import { join } from "node:path";
import worldDoc from "@/data/world/world.json";
import { setVillage, village } from "./villageMap";
import { loadWorldFromDisk } from "./world/disk";
import { villageOfWorld } from "./world/village";
import { isLand } from "./world/terrain";
import {
  BED_CAP, CURVES, DEMO_SPOTS, DETAILS, OUTDOOR_ENVS, PIANO_PRESETS, buildEnvField, capBeds, curveAt, detailBus, interiorOf, nextDetailDelay, remixFrame, weatherMix,
  type OutdoorEnv, type RemixInput,
} from "./ambientRemix";
import type { Season } from "./season";

// The member island, loaded as defaultIsland.test.ts does.
setVillage(villageOfWorld(loadWorldFromDisk(join(__dirname, "../../data/world"))));
const terrain = village().terrain!;
const field = buildEnvField(worldDoc, (x, z) => !isLand(terrain, x, z));
const largest = (w: Record<OutdoorEnv, number>) => (Object.keys(w) as OutdoorEnv[]).reduce((a, b) => (w[b] > w[a] ? b : a));

describe("the environment field", () => {
  it("sums to 1 everywhere", () => {
    for (let i = 0; i < 50; i++) {
      const x = worldDoc.originX + Math.random() * worldDoc.width, z = worldDoc.originZ + Math.random() * worldDoc.depth;
      const sum = OUTDOOR_ENVS.reduce((n, env) => n + field.weightsAt(x, z)[env], 0);
      expect(sum).toBeCloseTo(1, 6);
    }
  });

  it("names the places the spec names", () => {
    expect(field.weightsAt(30, 50).plaza).toBeGreaterThan(0.6);
    expect(largest(field.weightsAt(3, 102))).toBe("beach");
    expect(largest(field.weightsAt(59, 49))).toBe("wharf");
    expect(largest(field.weightsAt(1, -47))).toBe("mountain");
    expect(largest(field.weightsAt(45, -32))).toBe("ruins");
    const meadow = field.weightsAt(-39, -16);
    expect(meadow.meadow + meadow.forest).toBeGreaterThan(0.6);
  });

  it("is sea off the map", () => {
    expect(field.weightsAt(400, 400).sea).toBeCloseTo(1, 6);
  });

  it("stands each demo spot in its own environment", () => {
    for (const env of OUTDOOR_ENVS) expect(largest(field.weightsAt(DEMO_SPOTS[env].x, DEMO_SPOTS[env].z)), env).toBe(env);
  });

  it("slides with no hard cut anywhere: 1 m steps never move a weight more than 0.1", () => {
    for (const [x1, z1] of [[91, 46], [3, 102]]) {
      const dist = Math.hypot(x1 - 30, z1 - 50);
      let prev = field.weightsAt(30, 50);
      for (let s = 1; s <= dist; s++) {
        const t = s / dist, x = 30 + (x1 - 30) * t, z = 50 + (z1 - 50) * t;
        const w = field.weightsAt(x, z);
        for (const env of OUTDOOR_ENVS) expect(Math.abs(w[env] - prev[env]), env).toBeLessThanOrEqual(0.1);
        prev = w;
      }
    }
  });
});

describe("remixFrame", () => {
  const input = (over: Partial<RemixInput>): RemixInput => ({
    x: -39, z: -16, hour: 13, season: "summer" as Season, weather: weatherMix("clear"), interior: null, interiorness: 0, field,
    ...over,
  });

  it("brings the birds by day and the crickets at night, by season", () => {
    const day = remixFrame(input({}));
    expect(day.beds["birds-day"]).toBeGreaterThan(0);
    expect(day.beds.crickets).toBe(0);
    const night = remixFrame(input({ hour: 23 }));
    expect(night.beds.crickets).toBeGreaterThan(0);
    expect(night.beds["birds-day"]).toBe(0);
    expect(remixFrame(input({ hour: 23, season: "winter" })).beds.crickets).toBe(0);
  });

  it("rains over the birds", () => {
    const clear = remixFrame(input({}));
    const rain = remixFrame(input({ weather: weatherMix("rain") }));
    expect(rain.beds["rain-light"]).toBeGreaterThan(0);
    expect(rain.beds["birds-day"]).toBeLessThan(clear.beds["birds-day"]);
    const heavy = remixFrame(input({ weather: { rain: 1, snow: 0, fog: 0, wind: 0 } }));
    expect(heavy.beds["rain-heavy"]).toBeGreaterThan(heavy.beds["rain-light"]);
  });

  it("falls the fountain off with distance, to silence at 30 m", () => {
    const at = (d: number) => remixFrame(input({ x: 30 + d, z: 50 })).beds.fountain;
    expect(at(2)).toBeGreaterThan(at(15));
    expect(at(15)).toBeGreaterThan(at(31));
    expect(at(31)).toBe(0);
  });

  it("moves indoors: the room tone, the muffled outside, and the piano close and warm", () => {
    const inside = remixFrame(input({ x: 30, z: 50, interior: "house", interiorness: 1 }));
    expect(inside.beds["room-house"]).toBeGreaterThan(0);
    expect(inside.interiorGain).toBe(1);
    expect(Math.abs(inside.outdoorLowpass - 700)).toBeLessThanOrEqual(1);
    expect(interiorOf("oracle")).toBe("museum");
    expect(interiorOf("shop")).toBe("house");
    expect(interiorOf(null)).toBeNull();
  });

  it("hushes snow at full intensity", () => {
    expect(remixFrame(input({ weather: weatherMix("snow") })).outdoorLowpass).toBeLessThanOrEqual(7000);
  });

  it("blends the piano's room character per environment", () => {
    const inside = remixFrame(input({ x: 30, z: 50, interior: "house", interiorness: 1 })).piano;
    for (const key of ["cutoff", "highShelfDb", "lowShelfDb", "airWet", "roomWet"] as const) expect(inside[key]).toBeCloseTo(PIANO_PRESETS.house[key], 6);
    const forest = remixFrame(input({ ...DEMO_SPOTS.forest, interior: null, interiorness: 0 })).piano;
    const meadow = remixFrame(input({ ...DEMO_SPOTS.meadow, interior: null, interiorness: 0 })).piano;
    expect(forest.airWet).toBeGreaterThan(meadow.airWet);
  });

  it("sends a detail indoors only when it belongs to that room", () => {
    const gull = DETAILS.find(d => d.id === "gull")!, woodCreak = DETAILS.find(d => d.id === "wood-creak")!;
    expect(detailBus(gull, "house")).toBe("outdoor");
    expect(detailBus(woodCreak, "house")).toBe("interior");
    expect(detailBus(woodCreak, null)).toBe("outdoor");
  });

  it("caps the beds and wraps the night curve", () => {
    expect(Object.values(capBeds({ a: 0.9, b: 0.8, c: 0.7, d: 0.6, e: 0.5, f: 0.4, g: 0.3, h: 0 }, BED_CAP)).filter(v => v > 0)).toHaveLength(BED_CAP);
    expect(curveAt(CURVES.NIGHT, 25)).toBe(curveAt(CURVES.NIGHT, 1));
    expect(nextDetailDelay([10, 20], 0.1, () => 0)).toBe(40);
  });
});
