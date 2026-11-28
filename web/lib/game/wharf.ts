/**
 * The wharf and the home island's pier (specs/polish/arrival-wharf.md): the pier model's frame (art/wharf/build_wharf.py
 * prints these), the boat, where it moors and where you step aboard and ashore. Everything here is in a dock's own
 * frame, the wharf landmark's before its yaw: x across (+x the boat's side), z along the pier (−z out to sea, the tip
 * at −3.5), y up with the deck's top at 0 (the walk height on WHARF_DECK_LOCAL) and the sea a hand lower.
 */
import { WATER_DROP } from "./grid";
import { waterWaveAt, type WaveState } from "./waves";
import { waterFieldAt } from "./waterField";
import { hash01 } from "./worldFx";

/** Where a dock stands in the world: the pier's origin, its turn about +y (radians, three's rotation.y) and its deck's height (0 by default). */
export interface Dock { x: number; z: number; yaw: number; y?: number }

export const PIER_URL = "/assets/game/wharf/pier.glb";
/** The sea's surface in a dock's frame (level 0's water). */
export const SEA_Y = -WATER_DROP;
/** The pier as built: its ends, the standing piles (x, then each z on both sides), the gap on +x where you step aboard, the cleat the bow line is made fast to and the tip pile the stern line goes round. */
export const PIER = {
  tip: -3.5, land: 1.12, postX: 1.06, postR: 0.085, railZ: [-3.42, -1.62, -0.28, 1.0], gap: [-3.42, -1.62],
  /** The piles under the deck that stop short of it (x either side, each z). */
  underX: 0.84, underZ: [-2.5, -0.95, 0.35],
  bowCleat: [0.8, 0.066, -1.98], sternPost: [1.06, 0.3, -3.42],
} as const;

/** A boat model and the points on it the game uses, in its own frame: the bow along +z, x across (+x port). */
export interface BoatSpec {
  url: string; scale: number;
  /** How far of the model's origin sits under the water (it floats with the waterline there). */
  draft: number;
  /** The floor inside, the bench's top, the gunwale. */
  floor: number; seat: number; gunwale: number;
  /** The bench you sit on, facing the bow (x, z). */
  seatAt: readonly [number, number];
  /** Where you kneel on the floor at the starboard gunwale to look over the side (x, z: the reflection creator). */
  kneel: readonly [number, number];
  /** The hull: its stem and transom along z, half its beam, the propeller's z, the motor's top. */
  bow: number; stern: number; beam: number; prop: number; motor: readonly [number, number, number];
  /** Where its lines are made fast on the starboard gunwale (the side against the pier): bow, stern. */
  bowLine: readonly [number, number, number]; sternLine: readonly [number, number, number];
  /** The bow lantern's glass (it is lit at night). */
  lantern: readonly [number, number, number];
  /** The flag: its own node with its origin on the pole (`node`), or a material of the model's (`material`); where its
   *  pole stands and how far the cloth runs aft from it, in the flag's vertex space (Boat.tsx's flutter). */
  flag: { node?: string; material?: string; pole: readonly [number, number, number]; run: number };
  /** The lantern's lit part: its node, or its material (with an emissive map). */
  lanternGlass: { node?: string; material?: string };
}

/**
 * ACNH's little motor boat (props/boat.glb) at the dump's scale. Its own frame: the bow along +z, the origin at the
 * propeller's foot. Heights are over that origin; it floats with `draft` of it under the water (the red paint's top).
 */
const SMALL_BOAT: BoatSpec = {
  url: "/assets/acnh/props/boat.glb",
  scale: 0.1,
  draft: 0.47,
  floor: 0.645, seat: 0.81, gunwale: 0.93,
  seatAt: [0, 0.58],
  kneel: [-0.6, 0.15],
  bow: 1.9, stern: -1.1, beam: 1.0, prop: -1.42, motor: [0, 1.25, -1.32],
  bowLine: [-0.72, 0.93, 1.3], sternLine: [-0.9, 0.93, -0.9],
  lantern: [-0.6, 0.98, 1.52],
  flag: { material: "StrcKppShip_mat1", pole: [-5.46, 0, -11.52], run: 7.81 },
  lanternGlass: { material: "StrcKppShip_mat0" },
};
/**
 * Bram's boat made bigger for the 2 m body (lane creator-v2; David approved sheet A and its blueprint, 2026-11-28):
 * our own model (art/props/boat/build_boat.py, art/pipeline/concepts/a/bigger-boat/), 4.3 m long and 2.2 m across, at
 * scale 1 with its origin on the waterline. Its points are the GLB's sockets (Seat, Kneel, BowLine, SternLine,
 * FX_Lantern, MotorTop) and its moving parts are nodes (Pennant, Propeller).
 */
const BIG_BOAT: BoatSpec = {
  url: "/assets/game/props/boat.glb",
  scale: 1,
  draft: 0,
  floor: 0, seat: 0.45, gunwale: 0.6,
  seatAt: [0, 0.1],
  kneel: [-0.75, 0.55],
  bow: 2.14, stern: -2.14, beam: 1.1, prop: -2.52, motor: [0, 1.18, -2.35],
  bowLine: [-0.95, 0.721, 1.4], sternLine: [-1.0, 0.639, -1.5],
  lantern: [0.3, 0.89, 1.75],
  flag: { node: "Pennant", pole: [0, 0, 0], run: 0.6 },
  lanternGlass: { node: "Lantern_Glass" },
};
/** Dev only, with her 2 m body (ModelBody's ?body= switch: on unless ?body=old): the bigger boat. */
const BIG = process.env.NODE_ENV === "development" && typeof location !== "undefined" && new URLSearchParams(location.search).get("body") !== "old";
export const BOAT: BoatSpec = BIG ? BIG_BOAT : SMALL_BOAT;

/** The boat moored alongside the tip on +x, its bow toward land, its fenders against the pier's. */
export const MOORED = { x: BIG ? 2.42 : 2.32, z: -2.92, yaw: 0 } as const;
/** Where you stand on the pier to step aboard (and land when you step ashore): beside the bench, in the rail's gap. */
export const STEP_AT = { x: 0.62, z: -2.34 } as const;
/** Where you arrive: the pier's land end (LANDMARK_INFO.wharf's exit), facing inland. */
export const ASHORE = { x: 0, z: 1.1 } as const;
/** The prompt to take the boat: LANDMARK_INFO.wharf's door, by the gap. */
export const BOARDING = { x: 0, z: -2.5, range: 1.6 } as const;

/** Two buoys flanking the boat's lane off the tip (the channel in and out), in the dock's frame. */
export const BUOYS: readonly (readonly [number, number])[] = [[1.4, -8.6], [9.6, -10.2]];

/** Where a boat lies, in a dock's frame (lib/game/boatTrip.ts moves it on a trip). */
export interface BoatPose {
  /** Its origin and heading (bow along (sin yaw, cos yaw)). */
  x: number; z: number; yaw: number;
  /** Speed through the water (u/s), and the motor: −1 astern, 0 idle, 1 ahead. */
  speed: number; throttle: number;
  /** Its lines on the pier: 1 made fast, 0 aboard. */
  lines: number;
  /** Seconds since someone stepped aboard or ashore (it dips under them), and since its hull met the fenders; −1: none lately. */
  dip: number; bump: number;
}
export const newBoatPose = (): BoatPose => ({ x: MOORED.x, z: MOORED.z, yaw: MOORED.yaw, speed: 0, throttle: 0, lines: 1, dip: -1, bump: -1 });
/** The boat as it lies moored between trips. */
export function mooredPose(out: BoatPose): BoatPose {
  out.x = MOORED.x; out.z = MOORED.z; out.yaw = MOORED.yaw;
  out.speed = 0; out.throttle = 0; out.lines = 1; out.dip = -1; out.bump = -1;
  return out;
}

/** The sea's waves as the water draws them this frame (lib/game/waves.ts liveWaves; a test's waveState). */
export type Swell = WaveState;
/** How something sits on the water: the surface's height under it (world y; the model subtracts its own waterline), its pitch (rotation.x, bow up negative) and roll (rotation.z, port up positive), and a sway off the pier (the dock's +x). */
export interface Float { y: number; pitch: number; roll: number; sway: number }
export const newFloat = (): Float => ({ y: 0, pitch: 0, roll: 0, sway: 0 });

/**
 * A hull's ride on the waves: where it is and how fast it moves toward the plane the water under it makes. It follows
 * that plane on a spring a touch under critical damping, so it rocks with the waves, lags them by a fraction of a
 * second and settles instead of snapping to each sample (`RIDE`). Per boat, carried frame to frame.
 */
export interface Ride { y: number; vy: number; pitch: number; vp: number; roll: number; vr: number; on: boolean }
export const newRide = (): Ride => ({ y: 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0, on: false });
/** The spring: heave and tilt rates (rad/s; a boat heaves quicker than it tips) and the damping ratio. */
export const RIDE = { heave: 5, tilt: 3.6, damping: 0.72 } as const;
const STEP = 1 / 120;
/** One frame of a ride toward the plane `to` (dt seconds, sub-stepped so a long frame stays stable). */
export function followPlane(r: Ride, to: { y: number; pitch: number; roll: number }, dt: number): Ride {
  if (!r.on || dt <= 0 || dt > 1) {
    // First frame, or back from a long pause: on the water where it is, at rest.
    r.y = to.y; r.pitch = to.pitch; r.roll = to.roll; r.vy = r.vp = r.vr = 0; r.on = true;
    return r;
  }
  for (let left = dt; left > 1e-6; left -= STEP) {
    const h = Math.min(STEP, left), hw = RIDE.heave, tw = RIDE.tilt, z = RIDE.damping;
    r.vy += (hw * hw * (to.y - r.y) - 2 * z * hw * r.vy) * h; r.y += r.vy * h;
    r.vp += (tw * tw * (to.pitch - r.pitch) - 2 * z * tw * r.vp) * h; r.pitch += r.vp * h;
    r.vr += (tw * tw * (to.roll - r.roll) - 2 * z * tw * r.vr) * h; r.roll += r.vr * h;
  }
  return r;
}

/** Least-squares plane h = a + b·u + c·v through `n` points (u along across, v along the length), into `out`. */
export function fitPlane(u: ArrayLike<number>, v: ArrayLike<number>, h: ArrayLike<number>, n: number, out: { a: number; b: number; c: number }) {
  let su = 0, sv = 0, sh = 0, suu = 0, svv = 0, suv = 0, suh = 0, svh = 0;
  for (let i = 0; i < n; i++) {
    su += u[i]; sv += v[i]; sh += h[i]; suu += u[i] * u[i]; svv += v[i] * v[i]; suv += u[i] * v[i]; suh += u[i] * h[i]; svh += v[i] * h[i];
  }
  // Centred, the a term drops out of the 2 × 2 for the slopes.
  const mu = su / n, mv = sv / n, mh = sh / n;
  const cuu = suu - n * mu * mu, cvv = svv - n * mv * mv, cuv = suv - n * mu * mv, cuh = suh - n * mu * mh, cvh = svh - n * mv * mh;
  const det = cuu * cvv - cuv * cuv;
  out.b = Math.abs(det) > 1e-12 ? (cuh * cvv - cvh * cuv) / det : 0;
  out.c = Math.abs(det) > 1e-12 ? (cvh * cuu - cuh * cuv) / det : 0;
  out.a = mh - out.b * mu - out.c * mv;
  return out;
}

/** Where the hull meets the water, in the boat's frame (x across, + port; z along, + the bow): bow, stern, port, starboard. */
const HULL = { mid: 0.4, bow: 1.5, stern: -0.7, side: 0.9 };
const HULL_U = [0, 0, HULL.side, -HULL.side], HULL_V = [HULL.bow, HULL.stern, HULL.mid, HULL.mid];
const _h = new Float64Array(4), _plane = { a: 0, b: 0, c: 0 }, _to = { y: 0, pitch: 0, roll: 0 }, at = { x: 0, z: 0 }, _g = { x: 0, z: 0 };
/**
 * The plane the water makes under a hull at (x, z, yaw) in a dock's frame: the waves' height (lib/game/waves.ts
 * waterWaveAt, on the field the shader reads) at each of its points (u across, v along), fitted by least squares; its
 * height at the hull's origin, its pitch and roll, into `_to`.
 */
function planeUnder(d: Dock, x: number, z: number, yaw: number, u: readonly number[], v: readonly number[], w: Swell) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i < u.length; i++) {
    dockToWorld(d, x + u[i] * c + v[i] * s, z - u[i] * s + v[i] * c, at);
    _h[i] = waterWaveAt(at.x, at.z, w, _g, waterFieldAt);
  }
  fitPlane(u, v, _h, u.length, _plane);
  _to.y = SEA_Y + _plane.a;
  _to.pitch = -Math.atan(_plane.c);
  _to.roll = Math.atan(_plane.b);
  return _to;
}

const TAU = Math.PI * 2;
/**
 * A boat on the waves (the ones the water draws, lib/game/waves.ts) at the waves' time: the plane the water makes under
 * its bow, stern and sides sets its height, pitch and roll, followed on a spring (`ride`, carried frame to frame, `dt`
 * the frame; none: on the plane exactly). On top, the reactions, each a damped swing that starts from rest: a dip toward
 * the pier as someone steps aboard or ashore, a roll and push off the fenders as it comes alongside; going, it noses up
 * and skips over the chop, backing out its stern squats. The waves and the pose are the world clock's, so every client
 * floats it the same.
 */
export function floatBoat(d: Dock, pose: BoatPose, w: Swell, out: Float, ride?: Ride, dt = 0): Float {
  const t = w.t;
  const to = planeUnder(d, pose.x, pose.z, pose.yaw, HULL_U, HULL_V, w);
  if (ride) followPlane(ride, to, dt);
  const r = ride ?? to;
  out.y = r.y; out.pitch = r.pitch; out.roll = r.roll;
  out.sway = 0;
  if (pose.dip >= 0) {
    const e = Math.exp(-2.6 * pose.dip);
    out.y -= 0.09 * e * Math.sin(TAU * 1.1 * pose.dip);
    out.roll -= 0.07 * Math.exp(-2.4 * pose.dip) * Math.sin(TAU * 1.0 * pose.dip);
  }
  if (pose.bump >= 0) {
    const e = Math.exp(-3 * pose.bump);
    out.sway += 0.035 * e * Math.sin(TAU * 0.9 * pose.bump);
    out.roll += 0.045 * e * Math.sin(TAU * 1.2 * pose.bump);
  }
  const going = Math.min(1, pose.speed / 7);
  if (pose.throttle > 0) {
    out.pitch -= 0.045 * going * pose.throttle;
    out.pitch += 0.014 * going * Math.sin(t * 8.3);
    out.y += 0.012 * going * Math.sin(t * 10.7 + 1);
  } else if (pose.throttle < 0) out.pitch += 0.015 * Math.min(1, pose.speed / 0.8);
  return out;
}

/** A buoy's float: three points round it (a small float rides the water hard: its lean is the plane's, doubled). */
const BUOY_R = 0.2, BUOY_U = [0, BUOY_R * 0.866, -BUOY_R * 0.866], BUOY_V = [BUOY_R, -BUOY_R * 0.5, -BUOY_R * 0.5], BUOY_LEAN = 2.2;
/**
 * A buoy at (x, z) in a dock's frame, turned `yaw` about its stem: on the plane the water makes under it, leaning with
 * it (pitch and roll in its own frame), and wobbling lazily.
 */
export function floatBuoy(d: Dock, x: number, z: number, w: Swell, out: Float, ride?: Ride, dt = 0, yaw = 0): Float {
  const t = w.t;
  const to = planeUnder(d, x, z, yaw, BUOY_U, BUOY_V, w);
  to.pitch *= BUOY_LEAN; to.roll *= BUOY_LEAN;
  if (ride) followPlane(ride, to, dt);
  const r = ride ?? to;
  const phase = x * 0.37 + z * 0.61;
  out.y = r.y;
  out.roll = r.roll + 0.05 * Math.sin(t * 1.3 + phase);
  out.pitch = r.pitch + 0.04 * Math.sin(t * 1.1 + phase * 1.7);
  out.sway = 0;
  return out;
}

/** A point in a dock's frame to the world (x, z), into `out`. */
export function dockToWorld(d: Dock, x: number, z: number, out: { x: number; z: number }) {
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
  out.x = d.x + x * c + z * s;
  out.z = d.z - x * s + z * c;
  return out;
}
/** A world point (x, z) into a dock's frame, into `out`. */
export function worldToDock(d: Dock, x: number, z: number, out: { x: number; z: number }) {
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw), dx = x - d.x, dz = z - d.z;
  out.x = dx * c - dz * s;
  out.z = dx * s + dz * c;
  return out;
}

/**
 * The berth, in the dock's frame: the water the jetty's tip, the finger pier, the moored boat and the rowboats need,
 * kept `depth` deep, its edge `edge` wide. The smooth world digs it into its heights (lib/game/world/convert.ts
 * wharfQuay); the village's seabed keeps it out of the sea's wide shallows (lib/game/seabed.ts setShoal).
 */
export const BERTH = { x0: -5.3, x1: 3.8, z0: -5.2, z1: -0.8, edge: 0.6, depth: 1.4 } as const;
const inDock = { x: 0, z: 0 };
/** How much of a dock's berth covers a world point: 1 inside, falling to 0 over `edge`. */
export function berthWeight(dock: { x: number; z: number; yaw?: number }, x: number, z: number, edge: number = BERTH.edge): number {
  const { x: lx, z: lz } = worldToDock({ x: dock.x, z: dock.z, yaw: dock.yaw ?? 0 }, x, z, inDock);
  const out = Math.hypot(Math.max(0, BERTH.x0 - lx, lx - BERTH.x1), Math.max(0, BERTH.z0 - lz, lz - BERTH.z1));
  if (out >= edge) return 0;
  const t = out / edge;
  return 1 - t * t * (3 - 2 * t);
}

/**
 * The new world's jetty (terrain v3, art/wharf/build_jetty.py; the wharf landmark's model "jetty"), in the dock's frame:
 * a wide platform at the wharf's deck height with three gangways to the deck boards, and three piers out from it, spread
 * out and each its own length, each stepping down by stairs to a low level a hand over the water (`low`), where a
 * walkway across joins them and runs on past the outer two; past it their ends reach on as fingers, the boat moored off
 * the middle one's +x side (as the pier's tip). `decks`: where it is walked, each at its height (`rise`: stairs
 * climbing that much from z0 to z1). `land`: where the gangways meet the deck boards (z). `piles`: where its piles meet
 * the water.
 */
const PIERS = [[0, -3.5], [-10.5, -9.5], [11, -6.5]] as const, GANGWAYS = [-6, 0, 6];
const WALK = [0.6, 3.4] as const, STAIR = [3.4, 6.6] as const, PLAT = [9, 13.5] as const, WALK_X = [-14, 14.5] as const, EDGE = 12.5;
/** A pier's low piles from its tip, every 2.6 short of the walkway. */
const lowPiles = (tip: number) => Array.from({ length: Math.ceil((WALK[0] - 0.3 - tip - 0.08) / 2.6) }, (_, i) => +(tip + 0.08 + 2.6 * i).toFixed(2));
export const JETTY = {
  url: "/assets/game/wharf/jetty.glb",
  top: 1,
  low: 0.3,
  land: 16,
  decks: [
    ...PIERS.flatMap(([x, tip]) => [
      { x0: x - 1, x1: x + 1, z0: tip, z1: WALK[0], y: 0.3 },
      { x0: x - 1, x1: x + 1, z0: STAIR[0], z1: STAIR[1], y: 0.3, rise: 0.7 },
      { x0: x - 1, x1: x + 1, z0: STAIR[1], z1: PLAT[0], y: 1 },
    ]),
    { x0: WALK_X[0], x1: WALK_X[1], z0: WALK[0], z1: WALK[1], y: 0.3 },
    { x0: -EDGE, x1: EDGE, z0: PLAT[0], z1: PLAT[1], y: 1 },
    // The gangways' walk runs on past the boards' edge: the coast drops to 0.5 right at the shoreline.
    ...GANGWAYS.map(x => ({ x0: x - 0.8, x1: x + 0.8, z0: PLAT[1], z1: 17.3, y: 1 })),
  ],
  piles: [
    ...PIERS.flatMap(([x, tip]) => [-1.15, 1.15].flatMap(sx => [...lowPiles(tip).map(z => [x + sx, z]), [x + sx, 7.8]])),
    ...[WALK_X[0] + 0.15, -5.3, 5.5, WALK_X[1] - 0.15].flatMap(x => [[x, WALK[0] + 0.15], [x, WALK[1] - 0.15]]),
    ...[-1, 1].flatMap(sx => [[sx * (EDGE + 0.15), 9.6], [sx * (EDGE + 0.15), 13.3]]), [-5.3, 8.85], [5.5, 8.85],
  ] as [number, number][],
} as const;

/** The new world's quick-sell stall outside the fish market (a prop by this id; art/wharf/build_sell_stall.py): E there opens the sell sheet. */
export const SELL_BARREL = "sell-barrel";
/** The three fish on top of the stall's heap, each its own part so they can flop (art/wharf/build_sell_stall.py FLOPPERS). */
export const SELL_FISH_URL = "/assets/game/wharf/sell-fish.glb";

/**
 * The fish market's two boards (David, 2026-10-28: the catch board "should be near the fish shop"; the fishing tasks "on
 * a sperate board"): boards out front, in the market's frame (propModels.ts "fish-market": the
 * front faces +z; the quick-sell stall stands front right, about (3, 7.2), barrels and a cart front left), so they move with the market wherever David
 * paints it. E beside one reads it.
 */
export const FISH_MARKET = "fish-market";
/**
 * The boards' model (art/props/build_fishing_signs.py; round 5, David: "remodel this board so its better more eye
 * catching") and their sizes: the slate's width and height and how high its foot stands, the catch board's the model's
 * own (round 4, David: "remodle the catch board and make it bigger"), the task board the same model at 0.625.
 */
export const FISH_BOARD_URL = "/assets/game/props/fish-board.glb";
export const BOARD = { catch: { w: 1.6, h: 1.05, foot: 0.85 }, tasks: { w: 1.0, h: 0.65625, foot: 0.53125 } } as const;
export type BoardSize = (typeof BOARD)[keyof typeof BOARD];
/**
 * Each turns its face by `turn` from the market's. The catch board stands right of the carts and left of the market,
 * facing the deck (round 5, David: "place it to the right side of the stands, to left side of the fish shot and faced
 * towards the deck area"; of round 4's spots "c is the closest"): between spot C and the market's front, clear of the sell
 * stall and the walk past it. Round 6 (David: "should be angled outwards towards the wharf rotate 90 degrees"): its face
 * turned a quarter from round 5's, out toward the wharf and the jetty. Round 7 (David: "direction is good, move to where
 * the barrels are rn"): the same facing, 2.6 m to the left where three barrels stood; they took its old place.
 */
export const MARKET_BOARDS = { catch: { x: -2.9, z: 5.35, turn: 2.173 - Math.PI / 2 }, tasks: { x: -8.2, z: 6.5, turn: Math.PI + 0.55 } } as const;
export interface BoardSpot { x: number; z: number; yaw: number; lift?: number }
/**
 * Where the market's boards stand by default and which way they face, from the market (the generator lays the `board`
 * objects here: lib/game/world/generate.ts); null on a world without the market. The game reads the objects (boardsOf).
 */
export function marketBoardsOf(props: readonly { model?: string; x: number; z: number; yaw?: number }[]): { catch: BoardSpot; tasks: BoardSpot } | null {
  const m = props.find(o => o.model === FISH_MARKET);
  if (!m) return null;
  const d = { x: m.x, z: m.z, yaw: m.yaw ?? 0 }, at = (b: { x: number; z: number; turn: number }) => ({ ...dockToWorld(d, b.x, b.z, { x: 0, z: 0 }), yaw: d.yaw + b.turn });
  return { catch: at(MARKET_BOARDS.catch), tasks: at(MARKET_BOARDS.tasks) };
}
/** The boards as the world places them (its `board` objects, by id; moved in the world editor like any prop); null without both. */
export function boardsOf(boards: readonly { id: string; x: number; z: number; yaw?: number; lift?: number }[]): { catch: BoardSpot; tasks: BoardSpot } | null {
  const spot = (id: string) => { const b = boards.find(o => o.id === id); return b && { x: b.x, z: b.z, yaw: b.yaw ?? 0, ...(b.lift ? { lift: b.lift } : {}) }; };
  const c = spot("catch"), t = spot("tasks");
  return c && t ? { catch: c, tasks: t } : null;
}
/**
 * The tackle shop's counter (David: "the tackle shop should be like a gatcha roll"): its door on the porch, in the shop's
 * frame (propModels.ts "tackle-shop": the porch runs z 1.15 to 2.45). E there opens the rolls.
 */
export const TACKLE_SHOP = "tackle-shop";
export const TACKLE_COUNTER = { x: 0, z: 2.3 } as const;
export function tackleCounterOf(props: readonly { model?: string; x: number; z: number; yaw?: number }[]): { x: number; z: number } | null {
  const s = props.find(o => o.model === TACKLE_SHOP);
  return s ? dockToWorld({ x: s.x, z: s.z, yaw: s.yaw ?? 0 }, TACKLE_COUNTER.x, TACKLE_COUNTER.z, { x: 0, z: 0 }) : null;
}

/** The wharf's shops on the deck's water edge (wharf-art4's, in the old ship houses' frame: their backs over the sea on piles, facing in). */
export const EDGE_SHOPS: readonly string[] = ["tackle-shop", "shipwright-ship"];
/** How near a deck square's middle a shop leaves its water edge bare. */
const SHED_CLEAR = 4.2;
/**
 * Along the edge (its frame's x) the shipwright's ship runs from bowsprit to stern (art-r2f, propModels.ts), a square's
 * half more each way: no kit on the edge there, clear of its bollards and their lines.
 */
const SHIP_SPAN = [-7.1 - 2, 10.6 + 2] as const;
/** Whether a shop keeps the edge square at (x, z) bare. */
function shedClears(s: { x: number; z: number; yaw?: number; model?: string }, x: number, z: number): boolean {
  if (s.model !== "shipwright-ship") return Math.hypot(x - s.x, z - s.z) < SHED_CLEAR;
  const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), along = (x - s.x) * c - (z - s.z) * n;
  return along > SHIP_SPAN[0] && along < SHIP_SPAN[1] && Math.abs((x - s.x) * n + (z - s.z) * c) < 6;
}
/** The hand lantern on an edge pile (propModels.ts SCENERY_URLS: the hand lantern's model), on its top 0.9 over the deck. */
export const PILE_LANTERN = { model: "pile-lantern", lift: 0.9 } as const;
/** A wharf kit model placed on the deck (art/wharf/build_wharf_kit.py, lib/game/propModels.ts SCENERY_URLS): world x, y, z and its turn. */
export interface KitPiece { model: string; x: number; y: number; z: number; yaw: number }
/**
 * The wharf kit on the `deck` squares (each 4 u, local +z inland, level at the ground under its middle): a deck tile on
 * each; on each square at the water's edge two rope-lashed piles just outside it (David: "wood pillars on the side with
 * rope attached"), a hand lantern on one of the two (round 10, David: "have landers on the dock wood stumps"), and on
 * some a ladder down with a life ring by it, a rope net with floats, or rope fencing along it, never within `clear` of
 * `keep` (the jetty's gangways land there); none at all on the edge within SHED_CLEAR of what stands there (`sheds`: the
 * shops, the quick-sell stall). Everything but the tiles sits a little off and turned its own way, the ladders at uneven
 * gaps (David, R2d: "make it organic").
 */
export function deckPieces(decks: readonly { x: number; z: number; yaw?: number }[], ground: (x: number, z: number) => number, keep?: { x: number; z: number }, clear = 9,
  sheds: readonly { x: number; z: number; yaw?: number; model?: string }[] = []): KitPiece[] {
  const out: KitPiece[] = [], at = { x: 0, z: 0 };
  let edge = 0, ladder = -9;
  for (const o of decks) {
    const d = { x: o.x, z: o.z, yaw: o.yaw ?? 0 }, y = ground(o.x, o.z);
    let k = 0;
    const put = (model: string, lx: number, lz: number, loose = 1) => {
      const h = hash01(edge * 16 + k++, 9) - 0.5;
      dockToWorld(d, lx + 0.3 * loose * h, lz + 0.12 * loose * h, at);
      out.push({ model, x: at.x, y, z: at.z, yaw: d.yaw + 0.16 * loose * h });
    };
    put("deck-tile", 0, 0, 0);
    dockToWorld(d, 0, -2.6, at);
    if (ground(at.x, at.z) > 0 || sheds.some(s => shedClears(s, o.x, o.z))) continue;
    const i = edge++, open = !keep || Math.hypot(o.x - keep.x, o.z - keep.z) > clear;
    for (const lx of [-1, 1]) put("dock-pile-rope", lx, -2.2, 0.5);
    const pile = out[out.length - (hash01(i, 11) < 0.5 ? 2 : 1)];
    out.push({ ...pile, model: PILE_LANTERN.model, y: pile.y + PILE_LANTERN.lift });
    if (open && i - ladder > 2 && hash01(i, 8) < 0.4) {
      ladder = i;
      const side = hash01(i, 10) < 0.5 ? 1 : -1;
      put("wharf-ladder", 0.6 * side, -2);
      put("life-ring", -1.2 * side, -1.75);
    }
    else if (open && hash01(i, 7) < 0.25) put("rope-net", 0, -1.8);
    else if (open && hash01(i, 7) < 0.55) {
      for (const lx of [-2, 0, 2]) put("rope-post", lx, -1.8, 0.4);
      for (const lx of [-1, 1]) put("rope-span", lx, -1.8, 0.2);
    }
  }
  return out;
}
