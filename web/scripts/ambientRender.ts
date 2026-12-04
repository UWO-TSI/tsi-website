/**
 * Evidence automation for the ambient remix (specs/audio/ambient-remix.md 6): steps each scene's clock at 4 Hz exactly
 * as useAmbientRemix does, then writes one automation JSON per scene for art/audio/render_remix.py.
 *
 *   cd web && npx vite-node -c vitest.config.ts scripts/ambientRender.ts <scenes.json> <outdir>
 *
 * The scene list is a JSON array of { id, label, seconds, season, weather, hour, inside, path, speed, piano?,
 * startInside? }. It writes <outdir>/<id>.json plus the four impulse-response channels the piano's reverb reads.
 * Nothing plays: no browser, no speaker.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import worldDoc from "../data/world/world.json";
import {
  AIR_IR, BEDS, BED_CAP, DETAILS, PIANO_FADE_IN_S, PIANO_FADE_OUT_S, PIANO_LEVEL, ROOM_IR,
  buildEnvField, capBeds, detailBus, impulseSamples, interiorOf, mulberry32, nextDetailDelay, remixFrame, weatherMix,
  type Inside, type InteriorEnv, type OutdoorEnv, type WeatherMix,
} from "../lib/game/ambientRemix";
import { pickVariant, pitchJitter } from "../lib/game/audio";
import type { IslandWeather } from "../lib/game/islandWeather";
import type { Season } from "../lib/game/season";
import { loadWorldFromDisk } from "../lib/game/world/disk";
import { isLand } from "../lib/game/world/terrain";
import { villageOfWorld } from "../lib/game/world/village";

const DT = 0.25;
const STEP = DT / 1.5;

interface Span { from: number; to: number; inside: Inside }
interface Scene {
  id: string;
  label: string;
  seconds: number;
  season: Season;
  weather: IslandWeather | WeatherMix;
  hour: number;
  inside?: Inside | [number, number, Inside][];
  path: [number, number][];
  speed: number;
  piano?: { src: string; start: number };
  startInside?: boolean;
  crowd?: number;
}

interface Frame {
  t: number;
  beds: Record<string, number>;
  outdoorGain: number;
  outdoorLowpass: number;
  interiorGain: number;
  piano: { cutoff: number; highShelfDb: number; lowShelfDb: number; airWet: number; roomWet: number };
  weights: Record<OutdoorEnv, number>;
  interior: InteriorEnv | null;
  label: string;
}

interface DetailEvent { t: number; src: string; gain: number; pan: number; rate: number; bus: "outdoor" | "interior" }

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(here, "..");
const scenesPath = process.argv[2], outdir = process.argv[3];
if (!scenesPath || !outdir) throw new Error("usage: ambientRender.ts <scenes.json> <outdir>");

const scenes = JSON.parse(readFileSync(scenesPath, "utf8")) as Scene[];

// The member island, loaded as defaultIsland.test.ts does.
const terrain = villageOfWorld(loadWorldFromDisk(join(webRoot, "data/world"))).terrain!;
const field = buildEnvField(worldDoc, (x, z) => !isLand(terrain, x, z));
field.weightsAt(0, 0); // build the coarse field once, before the clock runs

const weatherOf = (w: IslandWeather | WeatherMix): WeatherMix => (typeof w === "string" ? weatherMix(w) : w);
const spansOf = (inside: Scene["inside"]): Span[] => {
  if (inside === undefined || inside === null) return [];
  if (typeof inside === "string") return [{ from: 0, to: Infinity, inside }];
  return inside.map(([from, to, value]) => ({ from, to, inside: value }));
};
const insideAt = (spans: Span[], t: number): Inside => spans.find(s => t >= s.from && t < s.to)?.inside ?? null;

/** The player's point along the path: a standing spell at the first point, then the polyline at `speed`. */
interface Walk { at(t: number): [number, number] }
function walkOf(path: [number, number][], speed: number, hold: number): Walk {
  if (path.length < 2) return { at: () => path[0] };
  const legs = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  const total = legs.reduce((a, b) => a + b, 0);
  return {
    at(t: number) {
      let d = Math.max(0, Math.min(total, speed * (t - hold)));
      for (let i = 0; i < legs.length; i++) {
        if (d <= legs[i] || i === legs.length - 1) {
          const f = legs[i] > 0 ? Math.min(1, d / legs[i]) : 0;
          return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f];
        }
        d -= legs[i];
      }
      return path[path.length - 1];
    },
  };
}

const largest = (w: Record<OutdoorEnv, number>): OutdoorEnv =>
  (Object.keys(w) as OutdoorEnv[]).reduce((a, b) => (w[b] > w[a] ? b : a));

const durations = new Map<string, number>();
function durationOf(src: string): number {
  const known = durations.get(src);
  if (known !== undefined) return known;
  const file = join(webRoot, "public", src.replace(/^\//, ""));
  const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const seconds = Number.parseFloat(out.trim());
  durations.set(src, seconds);
  return seconds;
}

mkdirSync(outdir, { recursive: true });

for (const scene of scenes) {
  const spans = spansOf(scene.inside);
  const weather = weatherOf(scene.weather);
  // The walk-through stands in the cafe until its inside span ends, then walks the polyline.
  const hold = Math.max(0, ...spans.filter(s => Number.isFinite(s.to)).map(s => s.to));
  const walk = walkOf(scene.path, scene.speed, hold);
  let lastOutdoor = { x: scene.path[0][0], z: scene.path[0][1] };
  let lastInterior: InteriorEnv | null = null;
  let interiorness = scene.startInside ? 1 : 0;
  const frames: Frame[] = [];
  const strengths: Record<string, number>[] = [];
  const ticks = Math.round(scene.seconds / DT);

  for (let k = 0; k < ticks; k++) {
    const t = k * DT;
    const [x, z] = walk.at(t);
    const inside = insideAt(spans, t);
    if (inside === null) lastOutdoor = { x, z };
    const room = interiorOf(inside);
    if (room) lastInterior = room;
    const target = inside !== null ? 1 : 0;
    interiorness += Math.max(-STEP, Math.min(STEP, target - interiorness));
    // Leaving a room keeps its tone while the interior bus fades.
    const interior = inside !== null ? interiorOf(inside) : (interiorness > 0 ? lastInterior : null);
    const frame = remixFrame({
      x: lastOutdoor.x, z: lastOutdoor.z, hour: scene.hour, season: scene.season, weather,
      interior, interiorness, field,
      t, crowd: scene.crowd ?? 0,
    });
    const weights = field.weightsAt(lastOutdoor.x, lastOutdoor.z);
    strengths.push(frame.details);
    frames.push({
      t,
      beds: capBeds(frame.beds, BED_CAP),
      outdoorGain: frame.outdoorGain,
      outdoorLowpass: frame.outdoorLowpass,
      interiorGain: frame.interiorGain,
      piano: frame.piano,
      weights,
      interior,
      label: interior ?? largest(weights),
    });
  }

  // Details: the same clocks as setRemix, with mulberry32(7) standing in for Math.random so a render repeats.
  const rand = mulberry32(7);
  const nextAt = new Map<string, number>();
  const lastTake = new Map<string, number>();
  let voices: number[] = [];
  const details: DetailEvent[] = [];
  for (let f = 0; f < frames.length; f++) {
    const frame = frames[f];
    const now = frame.t;
    voices = voices.filter(end => end > now);
    for (const detail of DETAILS) {
      const s = strengths[f][detail.id] ?? 0;
      if (s <= 0) continue;
      const next = nextAt.get(detail.id);
      if (next === undefined) {
        nextAt.set(detail.id, now + nextDetailDelay(detail.every, s, rand));
        continue;
      }
      if (now < next || voices.length >= 2) continue;
      const index = pickVariant(detail.srcs, undefined, lastTake.get(detail.id), rand);
      const src = detail.srcs[index];
      lastTake.set(detail.id, index);
      const rate = pitchJitter(rand);
      const pan = -0.6 + 1.2 * rand();
      details.push({ t: now, src, gain: Math.min(1, detail.gain * s), pan, rate, bus: detailBus(detail, frame.interior) });
      voices.push(now + durationOf(src) / rate);
      nextAt.set(detail.id, now + nextDetailDelay(detail.every, s, rand));
    }
  }

  const automation = {
    id: scene.id, label: scene.label, seconds: scene.seconds, season: scene.season, hour: scene.hour,
    weather: scene.weather, piano: scene.piano ?? null,
    constants: { pianoLevel: PIANO_LEVEL, pianoFadeIn: PIANO_FADE_IN_S, pianoFadeOut: PIANO_FADE_OUT_S },
    beds: BEDS.map(b => ({ id: b.id, src: b.src, bus: b.bus })),
    frames, details,
  };
  writeFileSync(join(outdir, `${scene.id}.json`), JSON.stringify(automation));
  console.log(`${scene.id}: ${frames.length} frames, ${details.length} details`);
}

const writeChannel = (name: string, data: Float32Array) => writeFileSync(join(outdir, name), Buffer.from(data.buffer, data.byteOffset, data.byteLength));
writeChannel("ir-air-L.f32", impulseSamples(48000, AIR_IR.seconds, AIR_IR.preDelayS, AIR_IR.dampHz, 1));
writeChannel("ir-air-R.f32", impulseSamples(48000, AIR_IR.seconds, AIR_IR.preDelayS, AIR_IR.dampHz, 2));
writeChannel("ir-room-L.f32", impulseSamples(48000, ROOM_IR.seconds, ROOM_IR.preDelayS, ROOM_IR.dampHz, 1));
writeChannel("ir-room-R.f32", impulseSamples(48000, ROOM_IR.seconds, ROOM_IR.preDelayS, ROOM_IR.dampHz, 2));
