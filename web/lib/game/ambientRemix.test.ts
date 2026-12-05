import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import worldDoc from "@/data/world/world.json";
import { setVillage, village } from "./villageMap";
import { loadWorldFromDisk } from "./world/disk";
import { villageOfWorld } from "./world/village";
import { isLand } from "./world/terrain";
import {
  BED_CAP, BEDS, CHORUS_WINDOW_S, CURVES, DEMO_SPOTS, DETAILS, OUTDOOR_ENVS, PIANO_PRESETS, buildEnvField, capBeds, chorusGate, crowdMix, curveAt, detailBus, interiorOf, nextDetailDelay, remixFrame, weatherMix,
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
    t: 0, crowd: 0,
    ...over,
  });

  it("brings the birds by day and the soft insects at night, by season", () => {
    const day = remixFrame(input({}));
    expect(day.beds["birds-morning"]).toBeGreaterThan(0);
    expect(day.beds["insects-night"]).toBe(0);
    const night = remixFrame(input({ hour: 23 }));
    expect(night.beds["insects-night"]).toBeGreaterThan(0);
    expect(night.beds["birds-morning"]).toBe(0);
    expect(remixFrame(input({ hour: 23, season: "winter" })).beds["insects-night"]).toBe(0);
    expect(BEDS.some(b => b.id === "crickets" || b.src.includes("amb-crickets"))).toBe(false);
  });

  it("rains over the birds", () => {
    const clear = remixFrame(input({}));
    const rain = remixFrame(input({ weather: weatherMix("rain") }));
    expect(rain.beds["rain-light"]).toBeGreaterThan(0);
    expect(rain.beds["birds-morning"]).toBeLessThan(clear.beds["birds-morning"]);
    const heavy = remixFrame(input({ weather: { rain: 1, snow: 0, fog: 0, wind: 0 } }));
    expect(heavy.beds["rain-heavy"]).toBeGreaterThan(heavy.beds["rain-light"]);
    const plaza = remixFrame(input({ ...DEMO_SPOTS.plaza, weather: weatherMix("rain") }));
    expect(plaza.beds["rain-light"]).toBeGreaterThan(rain.beds["rain-light"]);
    const inside = remixFrame(input({ weather: weatherMix("rain"), interior: "house", interiorness: 1 }));
    expect(inside.beds["rain-light"]).toBeCloseTo(rain.beds["rain-light"], 6);
  });

  it("falls the fountain off with distance, to silence at 30 m", () => {
    const at = (d: number) => remixFrame(input({ x: 30 + d, z: 50 })).beds.fountain;
    expect(at(2)).toBeGreaterThan(at(15));
    expect(at(15)).toBeGreaterThan(at(31));
    expect(at(31)).toBe(0);
    expect(at(0)).toBeCloseTo(0.25, 6); // round 5, David: "water is still too loud, half what we have"
    // Full beside the basin, about 10 dB down at the plaza's edge (15 m), gone by 30 m.
    expect(at(2)).toBeCloseTo(remixFrame(input({ x: 30, z: 50 })).beds.fountain, 6);
    const edgeDb = 20 * Math.log10(at(15) / at(2));
    expect(edgeDb).toBeLessThan(-9);
    expect(edgeDb).toBeGreaterThan(-13);
  });

  it("moves indoors: no bed in the house, only the muffled rain, and the piano close and warm", () => {
    const inside = remixFrame(input({ x: 30, z: 50, interior: "house", interiorness: 1 }));
    for (const bed of BEDS) expect(inside.beds[bed.id] ?? 0, bed.id).toBe(0);
    for (const id of Object.keys(inside.details)) expect(inside.details[id], id).toBe(0);
    expect(remixFrame(input({ interior: "cafe", interiorness: 1 })).beds["cafe-few"]).toBeGreaterThan(0);
    expect(inside.interiorGain).toBe(1);
    for (const bed of BEDS) if (bed.bus === "outdoor" && !bed.heardIndoors) expect(inside.beds[bed.id]).toBe(0);
    const rainyInside = remixFrame(input({ x: 30, z: 50, interior: "house", interiorness: 1, weather: weatherMix("rain") }));
    expect(rainyInside.beds["rain-light"]).toBeGreaterThan(0);
    expect(rainyInside.outdoorGain).toBeCloseTo(0.5, 6);
    expect(remixFrame(input({ ...DEMO_SPOTS.beach, interior: "house", interiorness: 1 })).details["gull-beach"]).toBe(0);
    expect(Math.abs(inside.outdoorLowpass - 1200)).toBeLessThanOrEqual(1);
    expect(interiorOf("oracle")).toBe("museum");
    expect(interiorOf("shop")).toBe("library");
    expect(interiorOf("hq")).toBe("library");
    expect(interiorOf("house")).toBe("house");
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
    expect(detailBus(woodCreak, "house")).toBe("outdoor"); // round 5: nothing plays in the house
    expect(detailBus({ ...woodCreak, envs: { cafe: 1 } }, "cafe")).toBe("interior");
    expect(detailBus(woodCreak, null)).toBe("outdoor");
  });

  it("caps the beds and wraps the night curve", () => {
    expect(Object.values(capBeds({ a: 0.9, b: 0.8, c: 0.7, d: 0.6, e: 0.5, f: 0.4, g: 0.3, h: 0 }, BED_CAP)).filter(v => v > 0)).toHaveLength(BED_CAP);
    expect(curveAt(CURVES.NIGHT, 25)).toBe(curveAt(CURVES.NIGHT, 1));
    expect(nextDetailDelay([10, 20], 0.1, () => 0)).toBe(40);
  });

  it("crossfades each room's crowd beds by the other players in it", () => {
    const alone = remixFrame(input({ interior: "cafe", interiorness: 1, crowd: 0 })).beds;
    expect(alone["cafe-few"]).toBeGreaterThan(0);
    expect(alone["cafe-busy"]).toBe(0);
    expect(alone["museum-few"]).toBe(0);
    const busy = remixFrame(input({ interior: "cafe", interiorness: 1, crowd: 8 })).beds;
    expect(busy["cafe-busy"]).toBeGreaterThan(0);
    expect(busy["cafe-few"]).toBeCloseTo(0, 6);
    const library = remixFrame(input({ interior: "library", interiorness: 1, crowd: 3 })).beds;
    expect(library["library-few"]).toBeGreaterThan(0);
    expect(library["library-busy"]).toBeGreaterThan(0);
    for (let n = 0; n <= 10; n += 0.5) {
      const m = crowdMix(n);
      expect(m.few ** 2 + m.busy ** 2).toBeCloseTo(1, 6);
    }
    expect(crowdMix(3).busy).toBeGreaterThan(crowdMix(2).busy);
  });

  it("pauses the night chorus now and then, smoothly", () => {
    let pauses = 0, inPause = false, prev = chorusGate(0);
    for (let t = 0; t < 40 * CHORUS_WINDOW_S; t += 0.25) {
      const g = chorusGate(t);
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThanOrEqual(1);
      expect(Math.abs(g - prev)).toBeLessThanOrEqual(0.3);
      if (g === 0 && !inPause) pauses++;
      inPause = g === 0;
      prev = g;
    }
    expect(pauses).toBeGreaterThan(15);
    expect(pauses).toBeLessThan(40);
    const night = (t: number) => remixFrame(input({ hour: 23, t })).beds["insects-night"];
    let silent = false;
    for (let t = 0; t < 200; t += 0.25) if (night(t) === 0) silent = true;
    expect(silent).toBe(true);
  });

  it("places the recorded birds: songbirds in the meadow and forest, finches in the plaza, far birds in the ruins, shorebirds on the beach", () => {
    const at = (spot: { x: number; z: number }) => remixFrame(input({ ...spot, hour: 9 })).details;
    expect(at(DEMO_SPOTS.meadow).songbird).toBeGreaterThan(0);
    expect(at(DEMO_SPOTS.forest).songbird).toBeGreaterThan(0);
    expect(at(DEMO_SPOTS.plaza).finch).toBeGreaterThan(0);
    expect(at(DEMO_SPOTS.plaza).songbird).toBe(0);
    expect(at(DEMO_SPOTS.ruins).farbird).toBeGreaterThan(0);
    expect(at(DEMO_SPOTS.ruins).songbird).toBeLessThan(at(DEMO_SPOTS.ruins).farbird);
    expect(at(DEMO_SPOTS.beach).shorebird).toBeGreaterThan(0);
    expect(at(DEMO_SPOTS.beach)["gull-beach"]).toBeGreaterThan(0);
    for (const d of DETAILS) for (const s of d.srcs) expect(existsSync(join(__dirname, "../../public", s))).toBe(true);
  });
});
