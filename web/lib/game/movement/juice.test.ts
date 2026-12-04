import { describe, expect, it } from "vitest";
import { ParticlePool } from "@/lib/game/fx/particles";
import { PACK, PACK_COLS } from "@/lib/game/fx/pack";
import { Surface } from "@/lib/game/grid";
import { LAND, SPLASH, dashBurst, leanStep, springStep, footprint, footstep, glideFurl, glideOpen, glideRibbon, glideSetDown, groundUnder, landKind, landing, mantleGrab, mantleStep, rollTumble, skidKick, skidPush, slideBurst, slidePop, slideTrail, splash, takeoff } from "./juice";

const dry = () => false;
/** Sprite names written to the pool, sorted (what a move threw). */
function thrown(p: ParticlePool) {
  p.write(0, 8, -10, 0, -0.5, 0.85);
  const byRow = Object.fromEntries(Object.entries(PACK).map(([name, { row }]) => [row, name]));
  return Array.from({ length: p.count }, (_, o) => byRow[Math.floor(p.b[o * 4 + 3] / PACK_COLS)]).sort();
}

describe("the ground under the feet", () => {
  it("names every surface, wet sand by the waterline, snow over all but the boards", () => {
    expect(groundUnder(Surface.Grass, 0, dry, 0, 0)).toBe("grass");
    expect(groundUnder(Surface.Ramp, 0, dry, 0, 0)).toBe("grass");
    expect(groundUnder(Surface.Soil, 0, dry, 0, 0)).toBe("soil");
    expect(groundUnder(Surface.Stone, 0, dry, 0, 0)).toBe("stone");
    expect(groundUnder(Surface.Brick, 0, dry, 0, 0)).toBe("stone");
    expect(groundUnder(Surface.Wood, 0, dry, 0, 0)).toBe("wood");
    expect(groundUnder(Surface.River, 0, () => true, 0, 0)).toBe("water");
    expect(groundUnder(Surface.River, 0, dry, 0, 0)).toBe("wood"); // a deck over the water
    expect(groundUnder(Surface.Sand, 0, dry, 0, 0)).toBe("sand");
    // The sea a little over half a tile to the east: wet sand; two tiles away: dry.
    const sea = (x: number) => x > 0.6;
    expect(groundUnder(Surface.Sand, 0, sea, 0, 0)).toBe("wetSand");
    expect(groundUnder(Surface.Sand, 0, sea, -1.5, 0)).toBe("sand");
    expect(groundUnder(Surface.Grass, 0.8, dry, 0, 0)).toBe("snow");
    expect(groundUnder(Surface.Wood, 0.8, dry, 0, 0)).toBe("wood");
    expect(groundUnder(undefined, 0, dry, 0, 0)).toBe("soil");
  });
});

describe("what each move throws", () => {
  it("footsteps: flecks on grass, a sand kick, a snow puff, a puff on soil; nothing on boards or stone but the sound", () => {
    const step = (g: Parameters<typeof footstep>[1], rain = false) => { const p = new ParticlePool(64); const sound = footstep(p, g, 1, 0, 2, 0, 7, rain); return { sound, sprites: thrown(p) }; };
    expect(step("grass").sprites).toContain("grass");
    expect(step("sand").sprites).toEqual(["dust", "sand"]);
    expect(step("snow").sprites[0]).toBe("snow");
    expect(step("soil").sprites).toEqual(["dust"]);
    expect(step("wood")).toEqual({ sound: { name: "footstep-wood", rate: 1, gain: 1 }, sprites: [] });
    expect(step("stone").sprites).toEqual([]);
    expect(step("stone").sound.name).toBe("footstep-stone");
    // A rain day: a ripple and a drop with every step, but not on the boards.
    expect(step("stone", true).sprites).toEqual(["droplets", "ripple"]);
    expect(step("wood", true).sprites).toEqual([]);
    // Off in the lab's Juice panel: the sound stays.
    const p = new ParticlePool(8);
    expect(footstep(p, "grass", 0, 0, 0, 0, 7, false, 0).name).toBe("footstep-grass");
    expect(p.alive).toBe(0);
  });

  it("landings by drop height: motes for a tap, a ring for a normal drop, a bigger ring and a plume for a heavy one", () => {
    expect([0.2, LAND.tap, 0.95, LAND.heavy, 3].map(landKind)).toEqual(["tap", "normal", "normal", "heavy", "heavy"]);
    const land = (drop: number) => { const p = new ParticlePool(128); landing(p, "soil", landKind(drop), 0, 0, 0, 0, 0); return thrown(p); };
    const tap = land(0.3), normal = land(0.95), heavy = land(2.5);
    expect(new Set(tap)).toEqual(new Set(["dust"]));
    expect(tap.length).toBeLessThanOrEqual(3);
    expect(normal.filter(s => s === "dustLow").length).toBeGreaterThanOrEqual(6);
    expect(heavy.filter(s => s === "dustLow").length).toBeGreaterThan(normal.filter(s => s === "dustLow").length);
    expect(heavy).toContain("dust");
    // Grass adds its flecks to the ring.
    const p = new ParticlePool(128);
    landing(p, "grass", "normal", 0, 0, 0, 0, 0);
    expect(thrown(p)).toContain("grass");
  });

  it("take-off kicks dust back from the feet, a ring of motes from a standing jump", () => {
    const p = new ParticlePool(64);
    takeoff(p, "soil", 0, 0, 0, 0, 9);
    p.update(0.1, 0, 0);
    p.write(0, 8, -10, 0, -0.5, 0.85);
    for (let o = 0; o < p.count; o++) expect(p.a[o * 4 + 2]).toBeLessThan(0); // behind a runner going +z
    const still = new ParticlePool(64);
    takeoff(still, "soil", 0, 0, 0, 0, 0);
    expect(thrown(still).every(s => s === "dust")).toBe(true);
  });

  it("the dash: a burst of dust on the ground, a puff of air and a swirl in the air", () => {
    const ground = new ParticlePool(64), air = new ParticlePool(64);
    dashBurst(ground, "grass", false, 0, 0, 0, 0, 0, 1);
    dashBurst(air, "grass", true, 0, 2, 0, 0, 0, 1);
    expect(thrown(ground)).toEqual(expect.arrayContaining(["dust", "dustLow", "grass"]));
    expect(thrown(air)).toContain("swirl");
    expect(thrown(air)).not.toContain("grass");
  });
});

describe("the slide's juice (specs/movement-slide.md)", () => {
  const beat = (g: Parameters<typeof slideTrail>[1], scuffIt = true, amount = 1, her = true) => { const p = new ParticlePool(64); slideTrail(p, g, 0, 0, 0, 0, 0.36, 0, 14, scuffIt, amount, her); return thrown(p); };
  it("trails dust off the heels with the ground's own spray and scuffs: flecks on grass, sand on sand; pale dust at the seat and heel on built ground, a soft smoke behind her on all but water", () => {
    expect(beat("grass")).toEqual(expect.arrayContaining(["dustLow", "grass", "scuff"]));
    expect(beat("sand")).toEqual(expect.arrayContaining(["dustLow", "sand", "scuff"]));
    expect(beat("snow")).toEqual(expect.arrayContaining(["dustLow", "snow"]));
    expect(beat("soil")).toEqual(expect.arrayContaining(["dust", "dustLow"]));
    expect(beat("grass", false)).not.toContain("scuff");
    expect(beat("stone")).toEqual(["dust", "dustLow", "dustLow"]);
    // Today's body keeps main's trail: no smoke, only faint dust on built ground.
    expect(beat("stone", true, 1, false)).toEqual(["dustLow"]);
    expect(beat("soil", true, 1, false)).not.toContain("dust");
    expect(beat("water")).toEqual([]);
    expect(beat("grass", true, 0)).toEqual([]);
    // Seeded from the spot: the same slide throws the same trail on every client.
    expect(beat("grass")).toEqual(beat("grass"));
  });
  it("a slide's drop kicks a small low puff ahead and the ground's grains; the slide-jump pops a ring of dust", () => {
    const p = new ParticlePool(64);
    slideBurst(p, "sand", 0, 0, 0, 0, 16, 1, true);
    expect(thrown(p)).toEqual(expect.arrayContaining(["dustLow", "sand"]));
    expect(thrown(p)).not.toContain("dust");
    const today = new ParticlePool(64);
    slideBurst(today, "sand", 0, 0, 0, 0, 16);
    expect(thrown(today)).toEqual(expect.arrayContaining(["dust", "sand"]));
    const q = new ParticlePool(64);
    slidePop(q, "soil", 0, 0, 0, 0, 14);
    expect(new Set(thrown(q))).toEqual(new Set(["dustLow"]));
  });
});

describe("footprints (movement feel milestone 2)", () => {
  it("press a print into sand and wet sand, toe along the facing, there at once; nothing on other ground (snow is WeatherGround's)", () => {
    for (const g of ["sand", "wetSand"] as const) {
      const p = new ParticlePool(8);
      footprint(p, g, 1, 0, 2, Math.PI / 2);
      p.update(1 / 60, 0, 0); // one frame
      expect(thrown(p), g).toEqual(["sandPrint"]);
      expect(p.c[3], `${g} visible at once`).toBeGreaterThan(0.5); // no fade-in
      expect(p.d[3]).toBe(1); // lies on the ground
      expect(Math.cos(p.b[2])).toBeCloseTo(1, 5); // facing +x: the toe (the sprite's +u) along +x
    }
    for (const g of ["grass", "soil", "stone", "wood", "water", "snow"] as const) {
      const p = new ParticlePool(8);
      footprint(p, g, 1, 0, 2, 0);
      expect(p.alive, g).toBe(0);
    }
  });
  it("last longer in wet sand, then fade; the Juice panel's 0 turns them off", () => {
    const life = (g: "sand" | "wetSand") => { const p = new ParticlePool(8); footprint(p, g, 0, 0, 0, 0); let t = 0; while (p.alive && t < 30) { p.update(0.1, 0, 0); t += 0.1; } return t; };
    expect(life("wetSand")).toBeGreaterThan(life("sand"));
    const off = new ParticlePool(8);
    footprint(off, "sand", 0, 0, 0, 0, 0);
    expect(off.alive).toBe(0);
  });
});

describe("skid, mantle, glide, splash and roll (movement feel milestone 2)", () => {
  const throw_ = (fn: (p: ParticlePool) => void) => { const p = new ParticlePool(96); fn(p); return thrown(p); };
  it("a skid kicks dust on the old way with the ground's grains and a scuff, and pushes off against the new way", () => {
    expect(throw_(p => skidKick(p, "grass", 0, 0, 0, 0, 12))).toEqual(expect.arrayContaining(["dust", "grass", "scuff"]));
    expect(throw_(p => skidKick(p, "sand", 0, 0, 0, 0, 12))).toEqual(expect.arrayContaining(["dust", "sand", "scuff"]));
    expect(throw_(p => skidKick(p, "stone", 0, 0, 0, 0, 12))).toEqual(expect.arrayContaining(["dust"]));
    expect(throw_(p => skidKick(p, "stone", 0, 0, 0, 0, 12))).not.toContain("scuff");
    const push = new ParticlePool(16);
    skidPush(push, "soil", 0, 0, 0, 0, 1);
    push.update(0.1, 0, 0);
    push.write(0, 8, -10, 0, -0.5, 0.85);
    expect(push.a[2]).toBeLessThan(0); // kicked back against the new way (+z)
  });
  it("a mantle puffs under both hands and knocks grains or flecks off the lip; the step up raises motes", () => {
    const grab = new ParticlePool(32);
    mantleGrab(grab, "grass", 0, 1.5, 0, 0, 1);
    const sprites = thrown(grab);
    expect(sprites.filter(k => k === "dust").length).toBeGreaterThanOrEqual(4); // two puffs, one per hand
    expect(sprites).toContain("grass");
    expect(throw_(p => mantleGrab(p, "stone", 0, 1.5, 0, 0, 1))).not.toContain("grass");
    expect(throw_(p => mantleStep(p, "soil", 0, 1.5, 0))).toEqual(expect.arrayContaining(["dust"]));
  });
  it("the glider: leaf bits and an air push on opening, ribbons at speed, leaves on folding and on the set-down", () => {
    expect(throw_(p => glideOpen(p, 0, 3, 0, 0))).toEqual(expect.arrayContaining(["leaf", "dust"]));
    expect(throw_(p => glideRibbon(p, 0, 3, 0, 0, 0, 1, 9, 0))).toEqual(["streak"]);
    expect(throw_(p => glideFurl(p, 0, 3, 0, 0))).toEqual(expect.arrayContaining(["leaf"]));
    expect(throw_(p => glideSetDown(p, "grass", 0, 0, 0))).toEqual(expect.arrayContaining(["dustLow", "leaf"]));
  });
  it("a splash grows with the drop: a few drops and one ripple, then two, then a crown, a wide ring and mist", () => {
    const sizes = [0.3, 1, 3].map(drop => throw_(p => splash(p, 0, 0, 0, 1, drop)));
    expect(sizes[0].filter(k => k === "ripple")).toHaveLength(1);
    expect(sizes[1].filter(k => k === "ripple")).toHaveLength(2);
    expect(sizes[2].filter(k => k === "ripple")).toHaveLength(3);
    expect(sizes[2]).toContain("dust");
    const drops = (k: string[]) => k.filter(x => x === "droplets").length;
    expect(drops(sizes[0])).toBeLessThan(drops(sizes[1]));
    expect(drops(sizes[1])).toBeLessThan(drops(sizes[2]));
    expect(SPLASH.small).toBeLessThan(SPLASH.big);
  });
  it("a roll tumbles a ring of dust with the ground's flecks; built ground only the faint dust", () => {
    expect(throw_(p => rollTumble(p, "grass", 0, 0, 0, 0, 9))).toEqual(expect.arrayContaining(["dustLow", "grass"]));
    expect(new Set(throw_(p => rollTumble(p, "wood", 0, 0, 0, 0, 9)))).toEqual(new Set(["dustLow"]));
  });
});

describe("the cosmetic springs at a low frame rate (world audit item 23)", () => {
  /** The squash spring (PlayerAvatar) nudged once, then stepped at a fixed frame time: its value each frame. */
  const run = (frame: number, frames = 30) => {
    let x = 0, v = -1.5; // a landing tap's kick
    const out: number[] = [];
    for (let i = 0; i < frames; i++) { ({ x, v } = springStep(x, v, 0, 260, 16, frame)); out.push(x); }
    return out;
  };
  it("settles the same at 5 FPS (the 0.1 s step cap) as at 60, never flipping sign frame to frame", () => {
    for (const frame of [1 / 60, 1 / 12, 0.1]) {
      const xs = run(frame);
      expect(Math.abs(xs.at(-1)!), `at ${frame}`).toBeLessThan(1e-3);
      expect(Math.max(...xs.map(Math.abs)), `at ${frame}`).toBeLessThan(0.1);
      const flips = xs.slice(1).filter((x, i) => Math.sign(x) !== Math.sign(xs[i]) && Math.abs(x) > 1e-3 && Math.abs(xs[i]) > 1e-3).length;
      expect(flips, `at ${frame}`).toBeLessThanOrEqual(1);
    }
  });
  it("a frame-time step matches the same time in small steps", () => {
    const one = springStep(0.1, 0, 0, 260, 16, 0.05);
    let s = { x: 0.1, v: 0 };
    for (let i = 0; i < 5; i++) s = { ...springStep(s.x, s.v, 0, 260, 16, 0.01) };
    expect(one.x).toBeCloseTo(s.x, 3);
  });
});

describe("the body's lean on starts and stops (vb-anim round 2)", () => {
  /** The lean (radians, + forward) over a run of frames of a walk's speed: the sim's exponential approach to `to`. */
  function lean(from: number, to: number, rate: number, seconds = 1.2, frame = 1 / 60) {
    let x = 0, v = 0, speed = from;
    const out: number[] = [];
    for (let t = 0; t < seconds; t += frame) {
      const next = to + (speed - to) * Math.exp(-rate * frame);
      ({ x, v } = leanStep(x, v, (next - speed) / frame, frame, 1));
      speed = next;
      out.push(x);
    }
    return out;
  }
  it("tips into a start and settles upright at a steady walk", () => {
    const s = lean(0, 7.4, 12);
    expect(Math.max(...s)).toBeGreaterThan(0.04);
    expect(Math.abs(s.at(-1)!)).toBeLessThan(0.005);
  });
  it("runs on over the feet on a stop, rocks back past upright, and settles", () => {
    const s = lean(7.4, 0, 7.5), top = s.indexOf(Math.max(...s));
    expect(s[top]).toBeGreaterThan(0.04);                                         // the body carries on forward
    expect(Math.min(...s.slice(top))).toBeLessThan(-0.008);                       // the overshoot back
    expect(Math.abs(s.at(-1)!)).toBeLessThan(0.005);
  });
  it("stays inside its limit and does nothing turned off", () => {
    let x = 0, v = 0;
    for (let i = 0; i < 120; i++) ({ x, v } = leanStep(x, v, 400, 1 / 60, 1));
    expect(x).toBeLessThanOrEqual(0.17);
    expect(leanStep(0, 0, 90, 1 / 60, 0).x).toBe(0);
  });
});
