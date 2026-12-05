// Character run (lane character-run): David's body models (?body=girl|boy, ?body=old for today's character) in the
// real member island on the dev server. Stills (png) and clips (CDP screencast frames, joined to mp4 by clip.sh).
//   PORT=3491 node specs/evidence/character-run/shoot.mjs <out-dir> <session>...   (through run.sh, under the browser lock)
// A session is one page load (a body and a spot) and a list of steps; see SESSIONS below.
import { createRequire } from "node:module";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
const require = createRequire("/opt/homebrew/lib/node_modules/");
const { chromium } = require("playwright");
const [OUT, ...want] = process.argv.slice(2), PORT = process.env.PORT ?? 3491;
mkdirSync(OUT, { recursive: true });

const PI = Math.PI;
// Front: square to the heading (the face is flat on the front of the head and the ears sit far back, so 45 deg already reads as near profile).
const FRONT = 0;
const BASE = "time=day&weather=clear&season=summer";
// Head heights to frame (m above the feet) and the close-up distance, per body.
const HEAD = { girl: [1.8, 1.25], boy: [1.8, 1.25], old: [0.95, 1.4] };
// Doors and features: the point, the outward normal (toward where the camera stands), the side tangent.
const norm = (x, z) => { const l = Math.hypot(x, z); return [x / l, z / l]; };
const door = (name, cx, cz, dx, dz, out = 0.6) => { const n = norm(dx - cx, dz - cz); return { name, x: dx + n[0] * out, z: dz + n[1] * out, n, fx: dx, fz: dz }; };
const beside = (name, fx, fz, nx, nz, s = 0.9) => { const n = norm(nx, nz), t = [n[1], -n[0]]; return { name, x: fx + n[0] * 0.6 + t[0] * s, z: fz + n[1] * 0.6 + t[1] * s, n, fx, fz }; };
const SPOTS = [
  door("hq", 12.5, 50, 16.52, 50.24),
  door("shop", 33, 66, 32.71, 63.11),
  door("cafe", 33, 33.8, 32.71, 37.48),
  door("museum", 4, 70.5, 7.11, 68.05, 0.2),
  beside("house", -0.24 + 3.6, 50, 1, 0, 1.6),
  beside("lamp", 24.6, 50, 0, -1),
  beside("tree", 15.08, 66.83, 0, -1, 1.4),
  beside("fence", 43.46, 54.67, -13.46, -4.67, 0.0),
  beside("bench", 20.29, 44.84, 0.5, -0.87, 0.9),
  beside("wharf-jetty", 92.5, 46, 0, -1, 0.0),
  beside("fish-market", 65.59, 26.09, -0.7, 0.72, 1.0),
];
const spot = name => SPOTS.find(s => s.name === name);

// Steps (run in order): teleport, cam (free camera relative to the player, or null for the game's follow camera),
// orbit (the follow camera's angles), hud, wait, shot, keys, clip (start/stop), eval.
const faceSteps = body => {
  const [h, d] = HEAD[body];
  return [
    { teleport: [27, 59, PI] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: d, off: FRONT, h, look: h, head: 0.17 } }, { wait: 900 }, { shot: `face-${body}-front` },
    { cam: { rel: true, dist: d, off: FRONT + PI / 4, h, look: h, head: 0.17 } }, { wait: 900 }, { shot: `face-${body}-3q` },
    { cam: { rel: true, dist: d, off: FRONT + PI / 2, h, look: h, head: 0.17 } }, { wait: 900 }, { shot: `face-${body}-side` },
    { cam: { rel: true, dist: d * 2.6, off: PI / 5, h: h * 0.7, look: h * 0.55 } }, { wait: 900 }, { shot: `face-${body}-full` },
    { cam: null }, { hud: true }, { orbit: { yaw: 0, zoom: 1 } }, { keys: [["s", 160]] }, { wait: 1800 }, { shot: `face-${body}-play` },
    { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 1500 }, { shot: `face-${body}-play-near` },
  ];
};
const spotSteps = (s, body) => {
  const yaw = Math.atan2(-s.n[0], -s.n[1]), t = [s.n[1], -s.n[0]];
  return [
    { teleport: [s.x, s.z, Math.atan2(s.n[0], s.n[1])] }, { cam: null }, { orbit: { yaw, zoom: 1 } }, { wait: 2200 },
    { shot: `h-${s.name}-${body}-follow` },
    { hud: false }, { cam: { abs: true, from: [s.fx + s.n[0] * 4 + t[0] * 3.5, 0.9, s.fz + s.n[1] * 4 + t[1] * 3.5], to: [(s.x + s.fx) / 2, 1.5, (s.z + s.fz) / 2] } },
    { wait: 900 }, { shot: `h-${s.name}-${body}-low` }, { hud: true },
  ];
};
// The lineup and the before/after stand at the shop door (its facade runs along x, square to the default camera).
const SHOP = spot("shop");
const shopCams = tag => [
  { teleport: [SHOP.x, SHOP.z + 0.3, PI] }, { cam: null }, { orbit: { yaw: 0, zoom: 1 } }, { keys: [["s", 140]] }, { wait: 2500 }, { shot: `${tag}-follow` },
  { hud: false }, { cam: { abs: true, from: [SHOP.x - 1.2, 1.0, SHOP.z - 6.5], to: [SHOP.x - 1.2, 1.4, SHOP.z + 0.4] } }, { wait: 900 }, { shot: `${tag}-low` },
  { cam: { abs: true, from: [SHOP.x - 4.2, 1.1, SHOP.z - 4.6], to: [SHOP.x + 1.0, 1.3, SHOP.z + 0.2] } }, { wait: 900 }, { shot: `${tag}-low2` }, { hud: true },
];

// Square-on to a door, level, from 7 m: the head against the lintel with little parallax.
const doorSquare = body => ["hq", "shop", "cafe"].flatMap(n => { const d = spot(n), x = d.fx + d.n[0] * 0.35, z = d.fz + d.n[1] * 0.35; return [
  { teleport: [x, z, Math.atan2(d.n[0], d.n[1])] }, { hud: false }, { cam: { abs: true, from: [d.fx + d.n[0] * 7, 1.0, d.fz + d.n[1] * 7], to: [d.fx, 1.0, d.fz] } }, { wait: 2200 }, { shot: `door-${n}-${body}` }]; });
// Round 2: ?world= and ?cam= (lib/game/devWorldScale.ts). Every shot is the game's own follow camera, HUD hidden; spots in
// the world's own numbers (the dev switch shrinks her and the camera instead of growing the world).
const LOW = 0.35;   // orbitCamera PITCH_MIN: the lowest tilt a player can pick
const r2Steps = (tag, only = null) => {
  // Up on the shop's porch at its double doors (the door point is the foot of the porch steps; the doors stand ~1.3 m back).
  const d = spot("shop"), dx = d.fx - d.n[0] * 1.3, dz = d.fz - d.n[1] * 1.3, yawShop = Math.atan2(-d.n[0], -d.n[1]);
  const shot = (name, tp, orbit, wait = 2200) => [{ teleport: tp }, { cam: null }, { orbit: { zoom: 1, ...orbit } }, { wait }, { shot: `r2-${name}-${tag}` }];
  const all = [{ hud: false },
    ...shot("shop", [dx, dz, Math.atan2(d.n[0], d.n[1])], { yaw: yawShop, pitch: LOW }),
    ...shot("chalet", [3.6, 50, PI / 2], { yaw: -PI / 2 + 0.55, pitch: LOW }),
    ...shot("cliff", [60, 13.2, -0.6], { yaw: PI - 0.6, pitch: LOW }),
    { npcNear: [16, 52] }, { wait: 1800 }, { shot: `r2-residents-${tag}` },
    ...shot("plaza", [24, 47, PI / 2], { yaw: -PI / 2, pitch: 0.6 }),
    { teleport: [92.5, 46, PI / 2] }, { orbit: { yaw: 0, pitch: 0.6, zoom: 1 } }, { wait: 2000 }, { tripGo: ["village", "home"] }, { wait: 1000 }, { shot: `r2-boat-${tag}` },
  ];
  if (!only) return all;
  // Only the shop and the residents (a reshoot): the steps up to and including those shots.
  const cut = all.findIndex(s => s.shot === `r2-residents-${tag}`);
  return [all[0], ...all.slice(1, 6), ...all.slice(cut - 2, cut + 1)];
};
const R2 = [["w1-c1", "body=girl"], ["w1.5-c1", "body=girl&world=1.5"], ["w1.75-c1", "body=girl&world=1.75"], ["w2-c1", "body=girl&world=2"],
  ["old-w1", "body=old"], ["w1.5-c0.7", "body=girl&world=1.5&cam=0.7"], ["w1.75-c0.7", "body=girl&world=1.75&cam=0.7"], ["w2-c0.7", "body=girl&world=2&cam=0.7"]];
// Round 3: girth 0/20/40 x world 1.75/2.0 x the 1/4 and 1/6 screen cameras, at 1440x900 (the cam factors measured there).
const CAM4 = 0.65, CAM6 = 0.93;
const r3Steps = (tag, world) => {
  const d = spot("shop"), dx = d.fx - d.n[0] * 1.3, dz = d.fz - d.n[1] * 1.3, yawShop = Math.atan2(-d.n[0], -d.n[1]);
  const shot = (name, tp, orbit) => [{ teleport: tp }, { cam: null }, { orbit: { zoom: 1, ...orbit } }, { wait: 2200 }, { shot: `r3-${name}-${tag}` }];
  return [{ hud: false },
    { teleport: [27, 59, PI] }, { orbit: { yaw: 0, pitch: DEFAULT_PITCH, zoom: 1 } }, { wait: 2000 }, { measure: world },
    ...shot("shop", [dx, dz, Math.atan2(d.n[0], d.n[1])], { yaw: yawShop, pitch: LOW }),
    { npcNear: [16, 52] }, { wait: 1800 }, { shot: `r3-residents-${tag}` },
    ...shot("plaza", [24, 47, PI / 2], { yaw: -PI / 2, pitch: 0.6 }),
    { teleport: [92.5, 46, PI / 2] }, { orbit: { yaw: 0, pitch: 0.6, zoom: 1 } }, { wait: 2000 }, { tripGo: ["village", "home"] }, { wait: 1000 }, { shot: `r3-boat-${tag}` },
  ];
};
const DEFAULT_PITCH = Math.atan2(7.4, 10.8);
const R3 = [0, 20, 40].flatMap(g => [1.75, 2].flatMap(w => [["c4", CAM4], ["c6", CAM6]].map(([cn, c]) => [`g${g}-w${w}-${cn}`, `body=girl&girth=${g}&world=${w}&cam=${c}`, w])));
// The three girths side by side in game light (the dev ?r15 row), front and side; the player steps out of the frame.
const turnaround = (tag, turn) => ({ vp: [1440, 900], q: `body=girl&at=27,59&r15=idle&r15set=dl&r15b=girl,girl_g20,girl_g40&r15gap=1.1&r15side=1&r15yaw=${Math.PI}&r15turn=${turn}`, steps: [
  { wait: 4000 }, { hud: false }, { teleport: [24.8, 49.5, 0] }, { wait: 1500 },
  { cam: { abs: true, from: [27 - 2.2, 1.0, 59 - 5.6], to: [27 - 2.2, 1.0, 59] } }, { wait: 1200 }, { shot: `r3-turn-${tag}` }] });
// Round 4: 2 m (world 1) and 4 m (world 0.5), girth 15 with the 1.15 head, at 1/3 and 1/4 of the screen height, the camera
// tilted to 0.80 rad (45.8 deg; today 0.60, 34.4 deg). Cam factors measured at 1440x900 and this tilt (cal4-*).
const TILT = 0.80, CAM3 = 0.45, CAM4B = 0.56;
const r4Steps = (tag, only) => {
  const d = spot("shop"), dx = d.fx - d.n[0] * 1.3, dz = d.fz - d.n[1] * 1.3, yawShop = Math.atan2(-d.n[0], -d.n[1]);
  const shot = (name, tp, yaw, extra = []) => [{ teleport: tp }, { cam: null }, { orbit: { zoom: 1, yaw, pitch: TILT } }, { wait: 2200 }, ...extra, { shot: `r4-${name}-${tag}` }];
  const all = [{ hud: false },
    ...shot("shop", [dx, dz, Math.atan2(d.n[0], d.n[1])], yawShop, [{ height: true }]),
    { npcNear: [16, 52] }, { orbit: { pitch: TILT } }, { wait: 1800 }, { shot: `r4-residents-${tag}` },
    ...shot("plaza", [24, 47, PI / 2], -PI / 2),
    ...shot("treeline", [60, 13.2, -0.6], PI - 0.6, [{ probe: [["fir 1.24", 56.88, -6.84], ["fir 0.86", 58.67, -6.25], ["old fir", 67.67, -6.89]] }]),
    ...shot("lamp", [21.2, 42.6, PI], 0),
    { teleport: [92.5, 46, PI / 2] }, { orbit: { yaw: 0, pitch: TILT, zoom: 1 } }, { wait: 2000 }, { tripGo: ["village", "home"] }, { wait: 1000 }, { shot: `r4-boat-${tag}` },
  ];
  return only ? all.slice(0, 7) : all;
};
const R4 = [["h2-c3", "world=1", CAM3], ["h2-c4", "world=1", CAM4B], ["h4-c3", "world=0.5", CAM3], ["h4-c4", "world=0.5", CAM4B]];
// Round 5: the higher camera in motion. Pitch 0.70 / 0.80 / 0.90 rad, each at the cam factor that makes her 1/4 and 1/5 of
// the screen height at 1440x900 (cal5-* sessions).
const R5 = [["0.7", "0.62", "0.75"], ["0.8", "0.56", "0.68"], ["0.9", "0.5", "0.6"]].flatMap(([p, c4, c5]) => [[`p${p}-s4`, p, c4], [`p${p}-s5`, p, c5]]);
const r5Steps = tag => [{ hud: false },
  { teleport: [36, 38, 0] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { height: true }, { view: true }, { shot: `r5-still-${tag}` },
  { clip: `r5-plaza-${tag}` }, { wait: 800 }, { keys: [["w", 2600]] }, { keys: [["a", 1400]] }, { keys: [["Shift+w", 1600]] }, { wait: 900 }, { clip: null },
  { teleport: [74, 46, PI / 2] }, { orbit: { yaw: PI / 2, zoom: 1 } }, { wait: 2200 },
  { clip: `r5-wharf-${tag}` }, { wait: 800 }, { keys: [["w", 3000]] }, { keys: [["a", 1200]] }, { keys: [["Shift+w", 1400]] }, { wait: 900 }, { clip: null },
];
const SESSIONS = {
  "cal5-today": { vp: [1440, 900], q: "body=girl&girth=15&head=1.15&at=27,59", steps: [{ teleport: [27, 59, PI] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { height: true }, { view: true }] },
  // Round 5 audit stills: her (girth 15, head 1.15, 2.07 m) against what was sized for the 1.36 m character.
  "a5-day": { vp: [1440, 900], q: "body=girl&girth=15&head=1.15&at=30,44", steps: [{ hud: false },
    { npcNear: [30, 50] }, { wait: 1500 }, { npcCam: true }, { wait: 900 }, { shot: "a5-residents" }, { cam: null },
    { teleport: [21.0, 45.7, 2.6] }, { wait: 1500 }, { keys: [["e", 120]] }, { wait: 1800 }, { cam: { abs: true, from: [24.6, 1.0, 42.2], to: [20.4, 0.7, 45.0] } }, { wait: 900 }, { shot: "a5-bench" }, { cam: null }, { keys: [["s", 300]] },
    { teleport: [85.8, 46, -PI / 2] }, { wait: 1500 }, { cam: { abs: true, from: [85.8, 1.1, 41.8], to: [85.8, 0.9, 46] } }, { wait: 900 }, { shot: "a5-stairs" }, { cam: null },
    { teleport: [60.5, 55.4, PI / 2] }, { wait: 1500 }, { cam: { abs: true, from: [57.2, 1.0, 55.6], to: [60.6, 0.8, 55.0] } }, { wait: 900 }, { shot: "a5-fence" }, { cam: null },
    { teleport: [94, 46, PI / 2] }, { wait: 1500 }, { cam: { rel: true, dist: 4.2, off: 2.3, h: 1.6, look: 1.0 } }, { wait: 900 }, { shot: "a5-fishing" }, { cam: null },
    { teleport: [17.4, 48.0, -PI / 2] }, { orbit: { yaw: -PI / 2, zoom: 1 } }, { wait: 1500 }, { keys: [["w", 1200]] }, { cam: { abs: true, from: [17.6, 1.0, 43.6], to: [16.6, 1.0, 48.0] } }, { wait: 900 }, { shot: "a5-wall" }, { cam: null },
    { hud: true }, { teleport: [36, 36, 0] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 1500 }, { sprintShot: 2200, name: "a5-stamina" }, { hud: false },
    { teleport: [92.5, 46, PI / 2] }, { wait: 2000 }, { tripGo: ["village", "home"] }, { wait: 1700 }, { cam: { rel: true, dist: 3.2, off: 0.9, h: 1.7, look: 1.0 } }, { wait: 300 }, { shot: "a5-boat" },
  ] },
  "a5-night": { vp: [1440, 900], q: "body=girl&girth=15&head=1.15&time=night&at=14,100.6", steps: [{ hud: false }, { teleport: [14, 101.9, PI] }, { wait: 2500 },
    { cam: { abs: true, from: [14.4, 1.2, 96.6], to: [14.0, 0.8, 103.2] } }, { wait: 900 }, { shot: "a5-campfire" }] },
  "a5-cafe": { loose: true, vp: [1440, 900], q: "body=girl&girth=15&head=1.15&cafe=inside", steps: [{ wait: 3000 }, { keys: [["w", 900]] }, { wait: 1200 }, { shot: "a5-cafe" }] },
  "a5-hq": { loose: true, vp: [1440, 900], q: "body=girl&girth=15&head=1.15&hq=inside", steps: [{ wait: 3000 }, { shot: "a5-hq" }] },
  ...Object.fromEntries(R5.map(([tag, p, c]) => [`r5-${tag}`, { vp: [1440, 900], q: `body=girl&girth=15&head=1.15&pitch=${p}&cam=${c}&at=36,38`, steps: r5Steps(tag) }])),
  ...Object.fromEntries(["0.7", "0.8", "0.9"].flatMap(pt => ["0.55", "0.7"].map(c => [`cal5-p${pt}-c${c}`, { vp: [1440, 900], q: `body=girl&girth=15&head=1.15&cam=${c}&pitch=${pt}&at=27,59`, steps: [
    { teleport: [27, 59, PI] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { height: true }, { view: true }] }]))),
  ...Object.fromEntries(R4.map(([tag, w, c]) => [`r4-${tag}`, { vp: [1440, 900], q: `body=girl&girth=15&head=1.15&${w}&cam=${c}&at=30,44`, steps: r4Steps(tag) }])),
  "r4-old-c3": { vp: [1440, 900], q: `body=old&cam=${CAM3}&at=30,44`, steps: r4Steps("old-c3", true) },
  ...Object.fromEntries(["0.45", "0.6", "0.75"].map(c => [`cal4-c${c}`, { vp: [1440, 900], q: `body=girl&girth=15&head=1.15&cam=${c}&at=27,59`, steps: [
    { teleport: [27, 59, PI] }, { orbit: { yaw: 0, pitch: 0.80, zoom: 1 } }, { wait: 2500 }, { height: true }, { orbit: { yaw: 0, pitch: Math.atan2(7.4, 10.8), zoom: 1 } }, { wait: 1500 }, { height: true },
    ...(c === "0.6" ? [{ probe: [["fruit tree", 15.08, 66.83], ["forest fir 1.24", 56.88, -6.84], ["forest fir 0.97", 60.52, -8.91], ["bench-0", 20.29, 44.84], ["bench-0 +0.2", 20.29 + 0.1, 44.84 + 0.17], ["lamp", 24.6, 50], ["ground plaza", 27, 56]] }] : [])] }])),
  "cal4-old": { vp: [1440, 900], q: "body=old&at=27,59", steps: [{ teleport: [27, 59, PI] }, { wait: 2500 }, { height: true }] },
  ...Object.fromEntries(R3.map(([tag, q, w]) => [`r3-${tag}`, { vp: [1440, 900], q: `${q}&at=30,44`, steps: r3Steps(tag, w) }])),
  "r3-turndiag": { ...turnaround("diag", 0), steps: [{ wait: 4000 }, { thighs: true }] },
  "r3-turn-front": turnaround("front", 0), "r3-turn-side": turnaround("side", 1.5708),
  ...Object.fromEntries(["1", "0.9", "0.6"].map(c => [`measure-c${c}`, { vp: [1440, 900], q: `body=girl&world=1.75&cam=${c}&at=27,59`, steps: [
    { teleport: [27, 59, PI] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { measure: 1.75 }, { shot: `measure-c${c}` }] }])),
  "doordiag": { q: "body=girl&at=30,44", steps: [{ doors: [["hq", 16.52, 50.24], ["shop", 32.71, 63.11], ["cafe", 32.71, 37.48], ["chalet-8", 2.9, 50], ["museum", 7.11, 68.05]] }] },
  "posdiag": { q: "body=girl&at=30,44", steps: ["hq", "shop", "cafe"].flatMap(n => { const d = spot(n); return [0.35, -1.3].flatMap(o => [
    { teleport: [d.fx + d.n[0] * o, d.fz + d.n[1] * o, 0] }, { wait: 1200 }, { pos: `${n} door ${d.fx.toFixed(2)},${d.fz.toFixed(2)} asked +${o}` }]); }) },
  ...Object.fromEntries(R2.map(([tag, q]) => [`r2-${tag}`, { q: `${q}&at=30,44`, steps: r2Steps(tag) }])),
  ...Object.fromEntries(R2.map(([tag, q]) => [`r2b-${tag}`, { q: `${q}&at=30,44`, steps: r2Steps(tag, true) }])),
  "doors-girl": { q: "body=girl&at=16.5,50.2", steps: doorSquare("girl") },
  "doors-old": { q: "body=old&at=16.5,50.2", steps: doorSquare("old") },
  "face-girl": { q: "body=girl&at=27,59", steps: faceSteps("girl") },
  "face-boy": { q: "body=boy&at=27,59", steps: faceSteps("boy") },
  "face-old": { q: "body=old&at=27,59", steps: faceSteps("old") },
  "height-girl": { q: "body=girl&at=16.5,50.2", steps: SPOTS.flatMap(s => spotSteps(s, "girl")) },
  "npc-girl": { q: "body=girl&at=30,47", steps: [{ npc: true }, { wait: 2000 }, { shot: "h-npc-girl-follow" }, { npcLow: true }, { wait: 900 }, { shot: "h-npc-girl-low" }] },
  "lineup": { q: `body=old&at=${SHOP.x},${SHOP.z}&r15=idle&r15set=dl&r15gap=1.05&r15side=1`, steps: [{ wait: 4000 }, ...shopCams("lineup")] },
  "before-old": { q: `body=old&at=${SHOP.x},${SHOP.z}`, steps: shopCams("ba-old") },
  "after-girl": { q: `body=girl&at=${SHOP.x},${SHOP.z}`, steps: shopCams("ba-girl") },
  "walk-girl": { q: "body=girl&at=30,40", steps: [
    { teleport: [30, 40, 0] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { clip: "walk-girl" }, { wait: 1500 },
    { keys: [["w", 3000]] }, { keys: [["a", 1200]] }, { wait: 1200 }, { keys: [["Shift+w", 3500]] }, { keys: [["Shift+d", 1500]] }, { keys: [["s", 2000]] }, { wait: 1500 }, { clip: null },
  ] },
  "walk-hq": { q: "body=girl&at=20,46", steps: [
    { teleport: [21, 45.5, -PI / 2] }, { orbit: { yaw: -PI / 2 - 0.35, zoom: 1 } }, { wait: 2500 }, { clip: "walk-hq-girl" },
    { keys: [["a", 4200]] }, { wait: 600 }, { keys: [["w", 1500]] }, { wait: 1200 }, { clip: null },
  ] },
  "boat-girl": { q: "body=girl&at=92.5,46", steps: [{ teleport: [92.5, 46, PI / 2] }, { wait: 2500 }, { trip: ["village", "home"], clipName: "boat-out-girl" }, { wait: 2500 }, { trip: ["home", "village"], clipName: "boat-back-girl" }] },
  "boat-close": { q: "body=girl&at=92.5,46", steps: [{ teleport: [92.5, 46, PI / 2] }, { wait: 2500 }, { tripGo: ["village", "home"] }, { wait: 1200 },
    { hud: false }, { cam: { rel: true, dist: 3.2, off: 0.9, h: 1.7, look: 1.0 } }, { wait: 300 }, { shot: "boat-close-girl-board" }, { wait: 1800 }, { shot: "boat-close-girl-castoff" },
    { cam: { rel: true, dist: 3.4, off: 2.2, h: 1.5, look: 0.9 } }, { wait: 2500 }, { shot: "boat-close-girl-sail" }, { cam: { rel: true, dist: 2.6, off: -1.4, h: 0.9, look: 0.8 } }, { wait: 300 }, { shot: "boat-close-girl-sail-low" }] },
  "boat-old": { q: "body=old&at=92.5,46", steps: [{ teleport: [92.5, 46, PI / 2] }, { wait: 2500 }, { trip: ["village", "home"], clipName: "boat-out-old", stills: false }] },
};

// Lane body-2m phase 1: her body runtime. `force` lays fields over her motion every frame (window.__bodyForce, ModelBody's
// dev hook), `play` starts a one-shot, `event` dispatches a game event (tsi:sit-here, tsi:stand).
const BENCH = spot("bench"), benchAt = [BENCH.fx + BENCH.n[0] * 0.55, BENCH.fz + BENCH.n[1] * 0.55, Math.atan2(-BENCH.n[0], -BENCH.n[1])];
const near = (name, off = 0.5, dist = 3.4, h = 1.7, look = 1.0) => [{ cam: { rel: true, dist, off, h, look } }, { wait: 700 }, { shot: name }];
const ground = clip => [{ event: ["tsi:stand", {}] }, { wait: 500 }, { event: ["tsi:sit-here", { clip }] }, { wait: 1800 }];
const oneShot = (clip, at) => [{ play: clip }, { wait: at }, { shot: `p1-once-${clip}` }, { wait: 1500 }];
const P1 = "body=girl&at=20.6,44.3";
const p1Poses = [
  { teleport: benchAt }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
  ...near("p1-stand-idle", 0.5, 4.2, 1.8, 1.1),
  { keys: [["e", 120]] }, { wait: 2200 }, ...near("p1-pose-Sit", 0.5), ...near("p1-pose-Sit-side", 1.5),
  { force: { pose: "Study" } }, { wait: 1500 }, ...near("p1-pose-Study", 0.6), ...near("p1-pose-Study-side", 1.5),
  { force: { pose: "Stretch" } }, { wait: 1300 }, ...near("p1-pose-Stretch", 0.5), { force: null },
  { event: ["tsi:stand", {}] }, { wait: 600 }, { teleport: [23.5, 48.5, PI / 2] }, { wait: 1500 },
  ...ground("SitWarm"), ...near("p1-pose-SitWarm", 0.6, 3.4, 1.4, 0.6), ...near("p1-pose-SitWarm-side", 1.5, 3.4, 1.4, 0.6),
  ...ground("SitGround"), ...near("p1-pose-SitGround", 0.6, 3.4, 1.4, 0.6),
  ...ground("Sleep"), ...near("p1-pose-Sleep", 1.4, 3.6, 2.4, 0.3), ...near("p1-pose-Sleep-top", 0.9, 1.6, 3.6, 0.2),
  ...ground("DanceStomp"), ...near("p1-pose-DanceStomp", 0.4, 4.2, 1.8, 1.1), { wait: 260 }, { shot: "p1-pose-DanceStomp-b" },
  { event: ["tsi:stand", {}] }, { wait: 1200 },
  { force: { move: "Glide", leaf: 1 } }, { wait: 1500 }, ...near("p1-glide", 0.6, 4.6, 2.2, 1.5), ...near("p1-glide-back", 2.6, 4.6, 2.2, 1.5), { force: null }, { wait: 800 },
  ...near("p1-once-cam", 0.4, 4.2, 1.8, 1.1),
  ...oneShot("Wave", 600), ...oneShot("Cheer", 500), ...oneShot("Clap", 500), ...oneShot("Bow", 700), ...oneShot("Laugh", 600),
  ...oneShot("Shrug", 500), ...oneShot("Pickup", 600), ...oneShot("Sad", 900), ...oneShot("Eat", 700), ...oneShot("Shake", 600),
];
const p1Motion = [
  { teleport: benchAt }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false }, { cam: { rel: true, dist: 4.4, off: 0.5, h: 1.9, look: 1.0 } }, { wait: 800 },
  { clip: "p1-motion" },
  { keys: [["e", 120]] }, { wait: 2600 }, { force: { pose: "Study" } }, { wait: 2500 }, { force: null }, { event: ["tsi:stand", {}] }, { wait: 1300 },
  { event: ["tsi:sit-here", { clip: "DanceStomp" }] }, { wait: 3000 }, { event: ["tsi:stand", {}] }, { wait: 800 },
  { play: "Wave" }, { wait: 1900 }, { play: "Cheer" }, { wait: 1700 },
  { force: { move: "Glide", leaf: 1 } }, { wait: 2500 }, { force: null }, { wait: 800 },
  { clip: null },
];
const p1Tool = (key, shots) => ({ q: `${P1}&bodyheld=${key}`, steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  ...near(`p1-hand-${key}`, 0.6, 3.0, 1.6, 1.1), ...near(`p1-hand-${key}-close`, 0.9, 1.5, 1.4, 1.0), ...near(`p1-hand-${key}-side`, 1.6, 3.0, 1.6, 1.1),
  ...shots.flatMap(([clip, at]) => [{ cam: { rel: true, dist: 3.4, off: 0.7, h: 1.7, look: 1.1 } }, { play: clip }, { wait: at }, { shot: `p1-hand-${key}-${clip}` }, { wait: 1500 }]),
] });
Object.assign(SESSIONS, {
  "p1-poses": { q: `${P1}&bodyleaf=1`, steps: p1Poses },
  "p1-motion": { q: `${P1}&bodyleaf=1`, steps: p1Motion },
  "p1-rod": p1Tool("rod_flimsy", [["CastSwing", 450], ["Reel", 500]]),
  "p1-rod-walk": { q: `${P1}&bodyheld=rod_flimsy`, steps: [
    { teleport: [30, 40, 0] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false }, { cam: { rel: true, dist: 4.4, off: 0.6, h: 2.0, look: 1.0 } }, { clip: "p1-rod-walk" },
    { wait: 800 }, { keys: [["w", 2500]] }, { keys: [["d", 1500]] }, { wait: 1000 }, { play: "CastSwing" }, { wait: 1500 }, { play: "Dig" }, { wait: 1500 }, { clip: null }] },
  "p1-net": p1Tool("net-basic", [["Net", 500]]),
  "p1-shovel": p1Tool("shovel-basic", [["Dig", 600], ["Strike", 500]]),
  ...Object.fromEntries([["hq", "hq=inside"], ["shop", "shop=inside"], ["museum", "museum=inside"], ["temple", "temple=inside"], ["home", "home=inside"], ["cafe", "cafe=inside"]]
    .map(([n, q]) => [`p1-in-${n}`, { q: `body=girl&${q}`, loose: true, steps: [{ wait: 5000 }, { shot: `p1-in-${n}` }, { keys: [["s", 900]] }, { wait: 1200 }, { shot: `p1-in-${n}-walk` }] }])),
  "p1-in-wharf": { path: "/lab/interior", q: "room=wharf&body=girl", loose: true, steps: [{ wait: 6000 }, { drag: [0, 260] }, { keys: [["w", 1400]] }, { wait: 1200 }, { shot: "p1-in-wharf" }, { keys: [["d", 900]] }, { wait: 1200 }, { shot: "p1-in-wharf-walk" }] },
});

// Lane body-2m phase 3: tools in her hand. Same frames before and after (run into before/ and after/). `G` (env) adds
// &bodygrow=<k> to compare sizes. The pier: the rod in hand from storage, the server's catch routed (`catch`), a real
// cast from the use button (`fish`: charge, the bite hooked, a bot on the reel, stills at each beat).
const G = process.env.G ? `&bodygrow=${process.env.G}` : "";
const p3Tool = (key, clip, at) => ({ jpg: true, q: `${P1}&bodyheld=${key}${G}`, steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  ...near(`p3-${key}`, 0.6, 3.4, 1.7, 1.1), ...near(`p3-${key}-side`, 1.6, 3.4, 1.7, 1.1),
  { cam: { rel: true, dist: 3.6, off: 0.7, h: 1.7, look: 1.1 } }, { play: clip }, { wait: at }, { shot: `p3-${key}-${clip}` }, { wait: 1500 },
] });
const PIER = [94, 46, PI / 2];
const HELD_ROD = { "tsi.welcomed.v1": "1", "tsi.held.v1": JSON.stringify({ held: "rod:rod_flimsy", last: null, pins: [], chosen: {} }) };
Object.assign(SESSIONS, {
  "p3-rod": p3Tool("rod_flimsy", "CastSwing", 450),
  "p3-tide": p3Tool("rod_tidewarden", "CastSwing", 450),
  "p3-net": p3Tool("net-basic", "Net", 500),
  "p3-shovel": p3Tool("shovel-basic", "Dig", 600),
  "p3-pickaxe": p3Tool("pickaxe-basic", "Strike", 500),
  "p3-pier": { jpg: true, q: `body=girl&at=94,46${G}`, init: HELD_ROD, catch: "fish_dace", steps: [
    { teleport: PIER }, { orbit: { yaw: PI / 2 + 0.5, zoom: 1 } }, { wait: 4000 }, { shot: "p3-pier-play" },
    { hud: false }, ...near("p3-pier-stand", 2.2, 4.0, 1.9, 1.2), { cam: null }, { hud: true }, { wait: 600 },
    { clip: "p3-pier-cast" },
    { fish: { hold: 900, shots: { waiting: ["p3-pier-wait", 900], bite: ["p3-pier-bite", 120], reeling: ["p3-pier-reel", 1500], revealing: ["p3-pier-catch", 1800] } } },
    { clip: null },
    { hud: false }, { cam: { rel: true, dist: 3.6, off: 2.0, h: 1.9, look: 1.3 } }, { wait: 500 }, { shot: "p3-pier-catch-close" },
  ] },
});

// Lane body-2m page 2: motion (the page 1 clip's steps again, on the eased fades, the seat easing and follow-through),
// the redone Glide with leaf B (and today's leaf scaled up: `bodyleafold`), walking stops and turns, and the numbers.
const glideShots = tag => [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  { force: { move: "Glide", leaf: 1 } }, { wait: 1800 },
  ...near(`p2-glide${tag}`, 0.6, 5.2, 2.4, 1.6), ...near(`p2-glide${tag}-back`, 2.6, 5.2, 2.4, 1.6), ...near(`p2-glide${tag}-side`, 1.57, 5.2, 2.0, 1.6),
];
Object.assign(SESSIONS, {
  "p2-motion": { jpg: true, q: `${P1}&bodyleaf=1`, steps: p1Motion.map(st => st.clip ? { clip: "p2-motion" } : st) },
  "p2-glide": { jpg: true, q: `${P1}&bodyleaf=1`, steps: [...glideShots(""), { cam: { rel: true, dist: 5.2, off: 0.9, h: 2.2, look: 1.6 } }, { clip: "p2-glide" }, { wait: 8200 }, { clip: null }] },
  "p2-glide-old": { jpg: true, q: `${P1}&bodyleaf=1&bodyleafold=1`, steps: glideShots("-oldleaf") },
  "p2-walk": { jpg: true, q: P1, steps: [
    { teleport: [30, 40, 0] }, { orbit: { yaw: 0, zoom: 0.8 } }, { wait: 2500 }, { hud: false }, { cam: null }, { clip: "p2-walk" },
    { wait: 600 }, { keys: [["w", 1600]] }, { wait: 900 }, { keys: [["w+Shift", 1400]] }, { wait: 900 }, { keys: [["w", 700], ["a", 900], ["d", 900]] }, { wait: 1200 }, { clip: null }] },
  "p2-numbers": { jpg: true, q: `body=girl&at=36,36`, steps: [
    { hud: true }, { teleport: [36, 36, 0] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { stamina: 0.26 }, { sprintShot: 1200, name: "p2-stamina" },
    { hud: false }, { teleport: [17.4, 48.0, -PI / 2] }, { orbit: { yaw: -PI / 2, zoom: 1 } }, { wait: 1500 }, { keys: [["w", 1200]] },
    { cam: { abs: true, from: [17.6, 1.0, 43.6], to: [16.6, 1.0, 48.0] } }, { wait: 900 }, { shot: "p2-wall" }] },
});

// Lane body-2m page 3: her locomotion authored in Studio on her own body (idle, walk, run, jump, air, land, the turn's
// lean). The follow camera stays put while she walks across it (d, a: camera-relative), so the walk and run read side on.
Object.assign(SESSIONS, {
  // The cycles side on and three-quarter on, in place (her motion's speed forced: the clips play at the game's tempo,
  // she stays put), then the real thing on the follow camera: walk, run, stop, jumps, turns.
  "pg3-loco": { jpg: true, q: P1, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.4, off: PI / 2, h: 1.4, look: 1.0 } }, { wait: 800 }, { clip: "pg3-cycle-side" },
    { wait: 1400 }, { force: { speed: 4 } }, { wait: 2600 }, { force: { speed: 7.4 } }, { wait: 2600 }, { force: { speed: 12 } }, { wait: 2400 },
    { force: null }, { wait: 1800 }, { clip: null },
    { cam: { rel: true, dist: 4.0, off: 0.6, h: 1.5, look: 1.0 } }, { wait: 800 }, { clip: "pg3-cycle-front" },
    { wait: 1000 }, { force: { speed: 7.4 } }, { wait: 2600 }, { force: { speed: 12 } }, { wait: 2000 }, { force: null }, { wait: 1600 }, { clip: null },
    { teleport: [30, 40, 0] }, { cam: null }, { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 1500 }, { clip: "pg3-play" },
    { wait: 1200 }, { keys: [["w", 1800]] }, { wait: 900 }, { keys: [["Space", 250]] }, { wait: 1400 }, { keys: [["w+Shift", 1400]] }, { wait: 1100 },
    { keys: [["w", 500], ["w+Space", 250], ["w", 700]] }, { wait: 1000 }, { keys: [["w", 700], ["w+a", 900], ["a", 600], ["a+s", 700], ["s", 600]] }, { wait: 1400 }, { clip: null },
    { teleport: [23.5, 48.5, PI / 2] }, { wait: 1500 }, ...near("pg3-idle", 0.5, 3.6, 1.6, 1.0), ...near("pg3-idle-side", 1.57, 3.6, 1.6, 1.0)] },
});

// Lane movement page 1: the run 1:1 to David's reference and the jog, played by the game at speed / stride (ModelBody
// STRIDES): in place at 7.4 and 12 u/s on a side camera, then walked and sprinted on the follow camera.
Object.assign(SESSIONS, {
  "mv1-loco": { jpg: true, q: P1, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.6, off: PI / 2, h: 1.2, look: 0.9 } }, { wait: 800 }, { clip: "mv1-cycles-side" },
    { wait: 1000 }, { force: { speed: 7.4 } }, { wait: 2600 }, { force: { speed: 12 } }, { wait: 2600 }, { force: null }, { wait: 1500 }, { clip: null },
    { teleport: [30, 40, 0] }, { cam: null }, { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 1500 }, { clip: "mv1-play" },
    { wait: 1000 }, { keys: [["w", 2200]] }, { wait: 500 }, { keys: [["w+Shift", 2600]] }, { wait: 1200 }, { clip: null },
  ] },
});

// Lane movement page 2: her sprint start and stop and the skid, played by the game (ClipRig transition), on a side
// camera at a fixed angle that follows her, on 20 m of open ground: a sprint from standing and let go, a walk into a
// sprint and let go, a sprint turned back. Each run is traced (speed, S sprint held, A her start or stop playing).
Object.assign(SESSIONS, {
  "mv2-startstop": { jpg: true, q: P1, steps: [
    { teleport: [23.5, 48.5, PI] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, world: true, dist: 4.2, off: -PI / 2, h: 1.0, look: 0.9 } }, { wait: 1200 }, { clip: "mv2-start-stop" },
    { wait: 800 }, { traceOn: true }, { keys: [["a+Shift", 1500]] }, { wait: 1500 }, { traceOff: true }, { clip: null },
    { teleport: [23.5, 48.5, PI] }, { wait: 1500 }, { clip: "mv2-walk-sprint-stop" },
    { wait: 600 }, { traceOn: true }, { keys: [["a", 600], ["a+Shift", 1100]] }, { wait: 1500 }, { traceOff: true }, { clip: null },
    { teleport: [23.5, 48.5, PI] }, { wait: 1500 }, { clip: "mv2-skid" },
    { wait: 600 }, { traceOn: true }, { keys: [["a+Shift", 1000], ["d+Shift", 700]] }, { wait: 1200 }, { traceOff: true }, { clip: null },
  ] },
});

// Lane movement-tech: her dash set, slide and strafes, played by the game on the clear 20 m stretch from (23.5, 48.5)
// toward -z, on the follow camera zoomed in (as you play). One clip a page load (the video drops frames under load, so
// a clip is cut close to the video's end). `lock`: the strafe lock toggled with Y first (her facing follows the camera).
const mtRun = (tag, at, keys, lock = false) => ({ jpg: true, vp: [960, 600], q: P1, steps: [
  { teleport: at }, { orbit: { yaw: at[2], zoom: 0.5 } }, { wait: 2500 }, { hud: false }, ...(lock ? [{ keys: [["y", 60]] }] : []),
  { wait: 1200 }, { clip: `mt-${tag}` }, { wait: 500 }, { traceOn: true }, { keys }, { wait: 1300 }, { traceOff: true }, { clip: null }] });
const mtSide = (tag, keys, cam = {}) => ({ jpg: true, vp: [960, 600], q: P1, steps: [
  { teleport: [22.5, 43, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
  { cam: { rel: true, world: true, dist: 4.4, off: PI, h: 1.1, look: 0.45, ...cam } }, { wait: 1500 }, { clip: `mt-${tag}` },
  { wait: 500 }, { traceOn: true }, { keys }, { wait: 1000 }, { traceOff: true }, { clip: null }] });
Object.assign(SESSIONS, {
  "mt-dash": mtRun("dash", [23.5, 47, PI], [["q", 60], ["w", 500], ["s+q", 120], ["w", 600], ["a+q", 120], ["w", 600], ["d+q", 120]], true),
    // The slides on the plaza's paving (no grass over her legs): along +x at z 43 (paved from x 22 to 39), the camera
  // side-on from the open grass to the south (a fixed world angle that follows her; A runs her toward +x on it).
  "mt-slide": mtSide("slide", [["a+Shift", 1100], ["a+Shift+Control", 800], ["a+Shift", 350]]),
  "mt-dashslide": mtSide("dashslide", [["a+Shift", 250], ["a+q", 80], ["a+Control", 550], ["a+Shift", 350]]),
  // A sprint into a slide since Shift is the 5.3 jog (round 3): a dash, the sprint it carries held, then the slide.
  "mt-sprintslide": mtSide("sprintslide", [["a+Shift", 250], ["a+q", 80], ["a+Shift", 650], ["a+Shift+Control", 900], ["a+Shift", 300]]),
  // Pulled back and raised over the grass so her whole body and the trail show; the slide starts early, on the wide paving.
  "mt-sprintslide-s": mtSide("sprintslide-s", [["a+Shift", 250], ["a+q", 80], ["a+Shift", 200], ["a+Shift+Control", 550], ["a+Shift", 200]], { dist: 5.2, h: 3, look: 0.7 }),
  "mt-strafe": mtRun("strafe", [23.5, 47, -PI / 2], [["d", 1400], ["a", 1400], ["d+Shift", 1000]], true),
  "mt-diag": { q: P1, steps: [{ teleport: [23.5, 47, -PI / 2] }, { orbit: { yaw: -PI / 2, zoom: 0.5 } }, { wait: 3000 }, { keys: [["y", 60]] },
    { wait: 800 }, { traceOn: true }, { wait: 300 }, { keys: [["d", 900]] }, { wait: 600 }, { traceOff: true }] },
  "mt-back": mtRun("back", [23.5, 47, 0], [["s", 1300], ["s+Shift", 900]], true),
});

// Lane movement page 1 round 2: her three gaits by speed (clips.ts locomotion): in place on a side camera at the walk
// (7.4), Shift's jog (12) and a dash's sprint (16, with the smear), then played on 20 m of open ground: a walk, a Shift
// jog let go, a jog into two chained dashes (the sprint) let go into the stop. Each run is traced.
const MV3_RUN = [{ teleport: [23.5, 48.5, PI] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false }];
const mv3Run = (clip, keys, dist = 4.2) => ({ jpg: true, vp: [960, 600], q: P1, steps: [...MV3_RUN,
  { cam: { rel: true, world: true, dist, off: -PI / 2, h: 1.0, look: 0.9 } }, { wait: 1500 }, { clip },
  { wait: 600 }, { traceOn: true }, { keys }, { wait: 1500 }, { traceOff: true }, { clip: null }] });
Object.assign(SESSIONS, {
  "mv3-cycles": { jpg: true, vp: [960, 600], q: P1, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.6, off: PI / 2, h: 1.2, look: 0.9 } }, { wait: 1500 }, { clip: "mv3-cycles-side" },
    { wait: 800 }, { force: { speed: 7.4 } }, { wait: 2200 }, { force: { speed: 12 } }, { wait: 2200 }, { force: { speed: 16 } }, { wait: 2200 },
    { force: null }, { wait: 1200 }, { clip: null },
  ] },
  // One clip a page load: the context's video drops frames under load, so a clip is cut close to the video's end.
  "mv3-walk": mv3Run("mv3-walk", [["a", 2200]]),
  "mv3-jog": mv3Run("mv3-jog", [["a+Shift", 1600]]),
  "mv3-dash": mv3Run("mv3-dash-sprint-stop", [["a+Shift", 200], ["a+Shift+q", 80], ["a+Shift", 420], ["a+Shift+q", 80]], 3.4),
});

// Lane movement page 2: Raiden's retargeted gaits played by the game (?bodybase=raiden: RaidenWalk as her Walk,
// RaidenRun as her Jog and Run, at their own ground speeds), and her jump set (the wind-up, the double jump's flip, the
// sprint's hands-up leap, the landing), each one clip a page load on the side camera that follows her, the double jump
// also on the follow camera (its camera drop and the landing shake are the follow camera's).
const mv4 = (clip, keys, q = P1, dist = 4.2, h = 1.0, look = 0.9, off = -PI / 2) => ({ jpg: true, vp: [960, 600], q, steps: [...MV3_RUN,
  { cam: { rel: true, world: true, dist, off, h, look } }, { wait: 1500 }, { clip },
  { wait: 600 }, { traceOn: true }, { keys }, { wait: 1600 }, { traceOff: true }, { clip: null }] });
const RAIDEN = `${P1}&bodybase=raiden`;
Object.assign(SESSIONS, {
  "mv4-raiden-cycles": { jpg: true, vp: [960, 600], q: RAIDEN, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.6, off: PI / 2, h: 1.2, look: 0.9 } }, { wait: 1500 }, { clip: "mv4-raiden-cycles-side" },
    { wait: 800 }, { force: { speed: 7.4 } }, { wait: 2200 }, { force: { speed: 12 } }, { wait: 2200 }, { force: { speed: 16 } }, { wait: 2200 },
    { force: null }, { wait: 1200 }, { clip: null },
  ] },
  "mv4-raiden-walk": mv4("mv4-raiden-walk", [["a", 2200]], RAIDEN),
  "mv4-raiden-jog": mv4("mv4-raiden-jog", [["a+Shift", 1600]], RAIDEN),
  "mv4-raiden-sprint": mv4("mv4-raiden-sprint", [["a+Shift", 200], ["a+Shift+q", 80], ["a+Shift", 420], ["a+Shift+q", 80]], RAIDEN, 3.4),
  "mv4-jump": mv4("mv4-jump", [["Space", 250], ["", 1500], ["a", 400], ["a+Space", 250], ["a", 700]], P1, 6.0, 2.2, 1.9, PI / 2),
  "mv4-double": mv4("mv4-double", [["Space", 320], ["", 30], ["Space", 90], ["", 1800], ["a", 300], ["a+Space", 320], ["a", 30], ["a+Space", 90], ["a", 700]], P1, 6.0, 2.4, 2.1, PI / 2),
  "mv4-sprint-jump": mv4("mv4-sprint-jump", [["a+Shift", 300], ["a+Shift+q", 80], ["a+Shift", 120], ["a+Shift+Space", 250], ["a+Shift", 700]], P1, 6.0, 2.2, 1.8, PI / 2),
  "mv4-double-follow": { jpg: true, vp: [960, 600], q: P1, steps: [...MV3_RUN, { cam: null }, { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 1500 },
    { clip: "mv4-double-follow" }, { wait: 600 }, { traceOn: true },
    { keys: [["Space", 320], ["", 30], ["Space", 90], ["", 2000], ["a", 300], ["a+Space", 320], ["a", 30], ["a+Space", 90], ["a", 900]] },
    { wait: 1500 }, { traceOff: true }, { clip: null }] },
});

// Lane movement page 3: her gaits (Raiden's walk at 1.8 and run as Shift's jog at 6.5, the round 2 sprint at 16 with the
// smear) in place on the side camera, then on 20 m of open ground: a walk, a Shift jog from standing let go (the start
// and the stop), a jog into chained dashes let go (the sprint's stop), a running jump that lands on her feet, and a jog
// off the move lab's 1.5 m cliff (its drop-roll spot; the member world's level changes are slopes here) into the roll. One clip a page load, each traced.
const mv5 = (clip, keys, at = [23.5, 48.5, PI], dist = 4.2, h = 1.0, look = 0.9, off = -PI / 2) => ({ jpg: true, vp: [960, 600], q: P1, steps: [
  { teleport: at }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
  { cam: { rel: true, world: true, dist, off, h, look } }, { wait: 1500 }, { clip },
  { wait: 600 }, { traceOn: true }, { keys }, { wait: 1800 }, { traceOff: true }, { clip: null }] });
Object.assign(SESSIONS, {
  "mv5-sprint": mv5("mv5-dash-sprint-stop", [["d+Shift", 700], ["d+Shift+q", 80], ["d+Shift", 450]], [8, 43, PI / 2], 4.0, 1.1, 0.9, PI),
  "mv5-sprint-a": mv5("mv5-dash-sprint-stop-a", [["a+Shift", 700], ["a+Shift+q", 80], ["a+Shift", 450]], [8, 43, PI / 2], 4.0, 1.1, 0.9, PI),
  "mv5-roll": { ...mv5("mv5-ledge-roll", [["a+Shift", 2000]], [5, -21, -PI / 2], 6.5, 1.4, 0.6, PI), path: "/lab/move", q: "body=girl" },
  "mv5-cycles": { jpg: true, vp: [960, 600], q: P1, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.6, off: PI / 2, h: 1.2, look: 0.9 } }, { wait: 1500 }, { clip: "mv5-cycles-side" },
    { wait: 800 }, { force: { speed: 1.8 } }, { wait: 2400 }, { force: { speed: 6.5 } }, { wait: 2200 }, { force: { speed: 16 } }, { wait: 2200 },
    { force: null }, { wait: 1200 }, { clip: null },
  ] },
  "mv5-walk": mv5("mv5-walk", [["a", 2600]]),
  "mv5-jog": mv5("mv5-jog-start-stop", [["a+Shift", 2200]]),
  "mv5-jump": mv5("mv5-running-jump", [["a+Shift", 1300], ["a+Shift+Space", 250], ["a+Shift", 1000]], [23.5, 48.5, PI], 5.2, 1.6, 1.3),
});

// Lane movement page 4: the running jump traced every frame (the clip she shows, the sim's mode, the long-jump flag, y
// and vy): Shift and a held throughout; a tap of Space at the jog, Space held through the landing, two presses in a row.
const mv6 = (clip, steps, at = [23.5, 48.5, PI], cam = { dist: 5.2, off: -PI / 2, h: 1.6, look: 1.3 }, more = {}) => ({ jpg: true, vp: [960, 600], q: P1, ...more, steps: [
  { teleport: at }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
  { cam: { rel: true, world: true, ...cam } }, { wait: 1500 }, { clip }, { wait: 600 }, { eval: "window.__traceMs = 16" }, { traceOn: true },
  ...steps, { traceOff: true }, { clip: null }] });
Object.assign(SESSIONS, {
  "mv6-jumptrace": mv6("mv6-jumptrace", [{ down: "a+Shift" }, { wait: 2000 }, { keys: [["Space", 120]] }, { wait: 1300 }, { keys: [["Space", 700]] }, { wait: 1300 },
    { keys: [["Space", 100], ["", 250], ["Space", 100]] }, { wait: 1300 }, { up: "Shift+a" }, { wait: 1000 }]),
  "mv6-jog": mv5("mv6-jog", [["a+Shift", 2600]]),
  "mv6-runjump": mv6("mv6-runjump", [{ down: "a+Shift" }, { wait: 1800 }, { keys: [["Space", 160]] }, { wait: 1600 }, { up: "Shift+a" }, { wait: 800 }]),
  "mv6-highjump": mv6("mv6-highjump", [{ wait: 1000 }, { keys: [["Space", 1100]] }, { wait: 1800 }], [23.5, 48.5, PI], { dist: 7.5, off: -PI / 2, h: 2.4, look: 2.0 }),
  "mv6-roll": { ...mv5("mv6-roll", [["a+Shift", 2600]], [5, -21, -PI / 2], 6.5, 1.4, 0.6, PI), path: "/lab/move", q: "body=girl" },
  "mv6-sprint": mv5("mv6-sprint", [["d+Shift", 700], ["d+Shift+q", 80], ["d+Shift", 450]], [8, 43, PI / 2], 4.0, 1.1, 0.9, PI),
  // her sprint in place on the side camera with her body's time at a quarter (the force's rate: the mixer and the smear
  // run on it), so a 0.04 s swap lasts 0.16 s and every one is recorded; sped back up 4x it is the real-time version
  "mv6-smearvid": { jpg: true, vp: [960, 600], q: P1, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.2, off: PI / 2, h: 1.1, look: 0.9 } }, { wait: 1500 }, { force: { speed: 16, rate: 0.25 } }, { wait: 1500 },
    { clip: "mv6-smearvid" }, { wait: 8000 }, { clip: null }, { force: null }] },
  // her sprint in place on the side camera, screenshots as fast as they come: some land on the smear frames
  "mv6-smear": { jpg: true, vp: [960, 600], q: P1, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.2, off: PI / 2, h: 1.1, look: 0.9 } }, { wait: 1500 }, { force: { speed: 16 } }, { wait: 1500 },
    { burst: ["mv6-smear", 40] }, { force: null }] },
});

// Lane movement page 5: her looks for the smear (window.__bodyRoot: the shared skin, or a short-sleeved top and trousers
// as their own materials), her sprint in place at a quarter time at her base top speed (the pre-frame and the fringes)
// and with it raised (window.__smearTop: the pre-frame, then the full smear frame), and the walk, jog and jump.
const LOOK = {
  beige: "", // the GLB's skin
  dark: "window.__bodyRoot.getObjectByName('Head_Geo').material.color.setHex(0x5a3825)",
  clothed: `(() => { const r = window.__bodyRoot, dye = (names, hex) => names.forEach(n => { const o = r.getObjectByName(n); o.material = o.material.clone(); o.material.color.setHex(hex); });
    dye(['UpperTorso_Geo', 'LowerTorso_Geo', 'LeftUpperArm_Geo', 'RightUpperArm_Geo'], 0xd9534f);
    dye(['LeftUpperLeg_Geo', 'RightUpperLeg_Geo', 'LeftLowerLeg_Geo', 'RightLowerLeg_Geo'], 0x2c3e66); })()`,
};
const mv7smear = (tag, look, top, speed) => ({ jpg: true, vp: [960, 600], q: P1, steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
  ...(LOOK[look] ? [{ eval: LOOK[look] }] : []), { eval: `window.__smearTop = ${top}` },
  { cam: { rel: true, dist: 4.2, off: PI / 2, h: 1.1, look: 0.9 } }, { wait: 1500 }, { force: { speed, rate: 0.25 } }, { wait: 1500 },
  { clip: `mv7-${tag}` }, { wait: 8000 }, { clip: null }, { burst: [`mv7-${tag}`, 40] }, { force: null }] });
Object.assign(SESSIONS, {
  "mv7-smear-base": mv7smear("smear-base", "beige", 18, 16),
  "mv7-smear-full": mv7smear("smear-full", "beige", 22, 20),
  "mv7-smear-dark": mv7smear("smear-dark", "dark", 22, 20),
  "mv7-smear-clothed": mv7smear("smear-clothed", "clothed", 22, 20),
  // what the ghosted torso and head wear on a smear frame (polls her body until the torso is see-through)
  "mv7-ghostdbg": { ...mv7smear("ghostdbg", "dark", 22, 20), steps: [...mv7smear("ghostdbg", "dark", 22, 20).steps.slice(0, 10), { eval: `new Promise(res => { const r = window.__bodyRoot, t0 = performance.now(); const tick = () => {
    const m = r.getObjectByName('UpperTorso_Geo').material, h = r.getObjectByName('Head_Geo').material;
    if (m.transparent || performance.now() - t0 > 15000) { const d = x => ({ type: x.type, color: x.color && x.color.getHexString(), opacity: x.opacity, transparent: x.transparent, blending: x.blending, toneMapped: x.toneMapped, premult: x.premultipliedAlpha, depthWrite: x.depthWrite, emissive: x.emissive && x.emissive.getHexString(), envMap: !!x.envMap, envMapIntensity: x.envMapIntensity, roughness: x.roughness, metalness: x.metalness, side: x.side, map: !!x.map, vc: x.vertexColors, alphaHash: x.alphaHash, hook: String(x.onBeforeCompile).slice(0, 80) }); res({ torso: d(m), head: d(h), scene: { env: !!r.parent && (() => { let s = r; while (s.parent) s = s.parent; return { env: !!s.environment, envInt: s.environmentIntensity, bg: s.background && s.background.isColor ? s.background.getHexString() : typeof s.background }; })() } }); }
    else requestAnimationFrame(tick); }; tick(); })` }, { force: null }] },
  // page 6: the same in place at a quarter time, logging each swap stage with the sprint clip's 30 fps frame
  "mv8-smear-base": { ...mv7smear("smear-base", "beige", 18, 16), steps: mv7smear("smear-base", "beige", 18, 16).steps.flatMap(st => st.clip ? [{ eval: "window.__smearLog = []" }, { clip: "mv8-smear-base" }] : st.burst ? [{ eval: "window.__smearLog.slice(0, 24)" }] : [st]) },
  "mv8-smear-full": { ...mv7smear("smear-full", "beige", 22, 20), steps: mv7smear("smear-full", "beige", 22, 20).steps.flatMap(st => st.clip ? [{ eval: "window.__smearLog = []" }, { clip: "mv8-smear-full" }] : st.burst ? [{ eval: "window.__smearLog.slice(0, 24)" }] : [st]) },
  // a jog into a dash and the sprint after it (real time), logging the swaps the same way
  "mv8-dash": { ...mv5("mv8-dash", [["d+Shift", 700], ["d+Shift+q", 80], ["d+Shift", 900]], [8, 43, PI / 2], 4.0, 1.1, 0.9, PI),
    steps: [{ eval: "window.__smearTop = 22" }, ...mv5("mv8-dash", [["d+Shift", 700], ["d+Shift+q", 80], ["d+Shift", 900]], [8, 43, PI / 2], 4.0, 1.1, 0.9, PI).steps.flatMap(st => st.keys ? [{ eval: "window.__smearLog = []" }, st, { eval: "window.__smearLog" }] : [st])] },
  "mv7-cycles": { jpg: true, vp: [960, 600], q: P1, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
    { cam: { rel: true, dist: 4.6, off: PI / 2, h: 1.2, look: 0.9 } }, { wait: 1500 }, { clip: "mv7-cycles" },
    { wait: 800 }, { force: { speed: 1.92 } }, { wait: 2400 }, { force: { speed: 5.65 } }, { wait: 2200 }, { force: null }, { wait: 1200 }, { clip: null },
  ] },
  "mv7-jog": mv5("mv7-jog", [["a+Shift", 2600]]),
  "mv7-walk": mv5("mv7-walk", [["a", 2600]]),
  "mv7-runjump": mv6("mv7-runjump", [{ down: "a+Shift" }, { wait: 1800 }, { keys: [["Space", 160]] }, { wait: 1600 }, { up: "Shift+a" }, { wait: 800 }]),
  "mv7-highjump": mv6("mv7-highjump", [{ wait: 1000 }, { keys: [["Space", 1100]] }, { wait: 1800 }], [23.5, 48.5, PI], { dist: 7.5, off: -PI / 2, h: 2.4, look: 2.0 }),
  // the same from the other side (the sun behind the camera at that hour): d runs her toward -z there
  "mv7-highjump-lit": mv6("mv7-highjump-lit", [{ wait: 1000 }, { keys: [["Space", 1100]] }, { wait: 1800 }], [23.5, 46, PI], { dist: 6, off: 0, h: 2.0, look: 1.5 }),
  "mv7-highjump-lit2": mv6("mv7-highjump-lit2", [{ wait: 1000 }, { keys: [["Space", 1100]] }, { wait: 1800 }], [23.5, 46, PI], { dist: 6, off: PI, h: 2.0, look: 1.5 }),
  "mv7-runjump-held": mv6("mv7-runjump-held", [{ down: "d+Shift" }, { wait: 1800 }, { keys: [["Space", 700]] }, { wait: 1000 }, { up: "Shift+d" }, { wait: 800 }], [23.5, 48.5, PI], { dist: 5.2, off: PI / 2, h: 1.6, look: 1.3 }),
  "mv7-runjump-lit": mv6("mv7-runjump-lit", [{ down: "d+Shift" }, { wait: 1800 }, { keys: [["Space", 400]] }, { wait: 1600 }, { up: "Shift+d" }, { wait: 800 }], [23.5, 48.5, PI], { dist: 5.2, off: PI / 2, h: 1.6, look: 1.3 }),
});

// Lane body-2m page 4: her fishing authored in Studio. A whole cast close on her side (the wind-up, the throw, the
// wait, the yank, the reel, the catch held up), then an epic catch (the trophy: both arms up, the fish floating over
// her head, the tag above it) on the follow camera.
const pg4 = (tag, fish, cam) => ({ jpg: true, q: `body=girl&at=94,46`, init: HELD_ROD, catch: fish, steps: [
  { teleport: PIER }, { orbit: { yaw: PI / 2 + 0.5, zoom: 1 } }, { wait: 4000 }, { cam }, { wait: 800 },
  { clip: `pg4-${tag}` },
  { fish: { hold: 1100, shots: { waiting: [`pg4-${tag}-wait`, 900], bite: [`pg4-${tag}-bite`, 120], reeling: [`pg4-${tag}-reel`, 1500], revealing: [`pg4-${tag}-catch`, 2200] } } },
  { wait: 2500 }, { clip: null },
  { hud: false }, { cam: { rel: true, dist: 3.8, off: 0.4, h: 2.2, look: 1.9 } }, { wait: 500 }, { shot: `pg4-${tag}-close` },
  { cam: { rel: true, dist: 4.4, off: 1.5, h: 2.0, look: 1.8 } }, { wait: 500 }, { shot: `pg4-${tag}-close-side` },
] });
Object.assign(SESSIONS, {
  "pg4-cast": pg4("cast", "fish_dace", { rel: true, dist: 4.8, off: 2.0, h: 1.9, look: 1.3 }),
  "pg4-epic": pg4("epic", "fish_king_salmon", null),
});

// Lane body-2m page 5: holds and tools authored in Studio. Each tool's clips on a three-quarter camera (a still on its
// hit), the bare-handed ones (pickup, forage, shake, the bench's hammering, eating) side on, and walking with the rod.
const pg5 = (tag, held, clips, off = 0.7) => ({ jpg: true, q: `${P1}${held ? `&bodyheld=${held}` : ""}`, steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  { cam: { rel: true, dist: 3.8, off, h: 1.7, look: 1.0 } }, { wait: 800 }, { clip: `pg5-${tag}` }, { wait: 900 },
  ...clips.flatMap(([clip, hit, len]) => [{ play: clip }, { wait: hit }, { shot: `pg5-${tag}-${clip}` }, { wait: len - hit + 900 }]),
  { clip: null },
] });
Object.assign(SESSIONS, {
  "pg5-shovel": pg5("shovel", "shovel-basic", [["Dig", 560, 1300], ["Strike", 530, 1133]]),
  "pg5-net": pg5("net", "net-basic", [["Net", 540, 1100]]),
  "pg5-pickaxe": pg5("pickaxe", "pickaxe-basic", [["Strike", 530, 1133]]),
  "pg5-hands": pg5("hands", null, [["Pickup", 470, 1100], ["Forage", 600, 1300], ["Shake", 690, 1500], ["Craft", 640, 2600], ["Eat", 380, 1600]], 1.2),
  "pg5-rod": { jpg: true, q: `${P1}&bodyheld=rod_flimsy`, steps: [
    { teleport: [30, 40, 0] }, { cam: null }, { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 2500 }, { hud: false }, { clip: "pg5-rod" },
    { wait: 1000 }, { keys: [["w", 1800], ["w+a", 900], ["a", 700]] }, { wait: 1000 }, { keys: [["w+Shift", 1200]] }, { wait: 1200 }, { clip: null },
    ...near("pg5-rod-idle", 0.6, 3.6, 1.7, 1.1)] },
});

// Lane body-2m page 6: the redone movement (her gaits matched to her ground speed, the deeper jump with its float,
// the sprint jump), her tools and hands, and the catch. `track` cameras follow her side on at a fixed angle.
const TRACK = (off, dist = 6.5, h = 1.4, look = 1.0) => ({ track: true, off, dist, h, look });
// An open run of grass, west to east (world.json: no objects within 5 u of z -58 for x -40 to 0).
const LANE = [-40, -58, PI / 2];
const pg6 = (tag, held, clips, off = 0.7) => ({ ...pg5(tag, held, clips, off), q: `${P1}${held ? `&bodyheld=${held}` : ""}` });
Object.assign(SESSIONS, {
  "pg6-cast": pg4("cast6", "fish_dace", { rel: true, dist: 4.8, off: 2.0, h: 1.9, look: 1.3 }),
  "pg6-epic": pg4("epic6", "fish_king_salmon", null),
  "pg6-shovel": pg6("shovel", "shovel-basic", [["Dig", 560, 1300], ["Strike", 530, 1133]], 1.1),
  "pg6-pickaxe": pg6("pickaxe", "pickaxe-basic", [["Strike", 530, 1133]], 1.1),
  "pg6-net": pg6("net", "net-basic", [["Net", 540, 1100]], 1.1),
  "pg6-hands": pg6("hands", null, [["Pickup", 780, 1900], ["Forage", 960, 2100], ["Shake", 690, 1500], ["Cheer", 450, 1300], ["Sad", 1100, 2000], ["Craft", 640, 2600], ["Eat", 380, 1600]], 1.3),
  "pg6-carry": { jpg: true, q: `${P1}&bodyheld=shovel-basic`, steps: [
    { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3500 }, { hud: false }, ...near("pg6-carry-shovel", 0.7, 3.6, 1.7, 1.1), ...near("pg6-carry-shovel-side", 1.7, 3.6, 1.7, 1.1),
    { teleport: [30, 40, 0] }, { cam: null }, { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 1500 }, { clip: "pg6-carry" }, { wait: 600 }, { keys: [["w", 1500], ["w+a", 800]] }, { wait: 900 }, { clip: null }] },
});

// Page 6 round 2: the redone tools on her body's lengths (ModelBody bodyLengths: Dig 2.6, Strike 1.9, Net 1.8,
// Pickup and Forage 2.8), each from a side and a three-quarter camera; a cast where the reel bot lets the fish run for a
// second (`lose`: ReelLose, leaning in, then back to Reel), and the epic catch raised as its card reveals.
const tools62 = (tag, held, clips, offs) => ({ jpg: true, q: `${P1}${held ? `&bodyheld=${held}` : ""}`, steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  ...offs.flatMap((off, k) => [{ cam: { rel: true, dist: 4.4, off, h: 1.8, look: 1.0 } }, { wait: 800 }, { clip: `pg62-${tag}-${k}` }, { wait: 900 },
    ...clips.flatMap(([clip, hit, len]) => [{ play: clip }, { wait: hit }, ...(k ? [] : [{ shot: `pg62-${tag}-${clip}` }]), { wait: len - hit + 1000 }]), { wait: 1500 }, { clip: null }]),
] });
const fish62 = (tag, fish, cam, lose) => {
  const s = pg4(tag, fish, cam);
  s.steps = s.steps.map(st => st.clip ? { clip: st.clip.replace("pg4-", "pg62-") } : st.fish ? { fish: { ...st.fish, lose, shots: Object.fromEntries(Object.entries(st.fish.shots).map(([k, [n, ms]]) => [k, [n.replace("pg4-", "pg62-"), ms]])) } } : st.shot ? { shot: st.shot.replace("pg4-", "pg62-") } : st);
  return s;
};
Object.assign(SESSIONS, {
  "pg62-shovel": tools62("shovel", "shovel-basic", [["Dig", 1092, 2600], ["Strike", 874, 1900]], [PI / 2, 0.8]),
  "pg62-pickaxe": tools62("pickaxe", "pickaxe-basic", [["Strike", 874, 1900]], [PI / 2, 0.8]),
  "pg62-net": tools62("net", "net-basic", [["Net", 864, 1800]], [0.5, -0.6]),
  "pg62-hands": tools62("hands", null, [["Pickup", 1700, 2800], ["Forage", 1850, 2800]], [PI / 2, 1.1]),
  "pg62-cast": fish62("cast", "fish_dace", { rel: true, dist: 5.6, off: 1.35, h: 2.0, look: 1.4 }, [500, 1300]),
  "pg62-epic": fish62("epic", "fish_king_salmon", null, null),
});

// Page 6 round 3: the joins. Each tool walked in side on (a tracking camera), tapped three times in a row the way play
// does it (tsi:emote, as a click on the tool), and walked out; the net tapped four times (the sweep and the swing down
// in turn); a real pickup and a real forage (the find rests in her palm), filmed side on.
const tap = (clip, n, every, shot) => Array.from({ length: n }, (_, k) => [{ event: ["tsi:emote", { clip }] },
  ...(shot ? [{ wait: shot[0] }, { shot: `${shot[1]}-${k + 1}` }, { wait: every - shot[0] }] : [{ wait: every }])]).flat();
const chain63 = (tag, held, clip, n, every, hit) => ({ jpg: true, q: `${P1}&bodyheld=${held}`, steps: [
  { teleport: [20.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 3000 }, { hud: false },
  { cam: { rel: true, dist: 5.2, off: 0.9, h: 1.9, look: 1.05 } }, { wait: 600 },
  { clip: `pg63-${tag}` }, { wait: 400 }, { watch: true }, { tapTo: [4, 0] }, { wait: 1150 },
  ...tap(clip, n, every),
  { tapTo: [5, 0] }, { wait: 1600 }, { watchEnd: true }, { wait: 8000 }, { clip: null },
] });
const gather63 = kind => ({ jpg: true, catch: "evidence", q: P1, steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  { gather: kind }, { wait: 1500 }, { cam: { rel: true, dist: 3.8, off: 0.9, h: 1.2, look: 0.45 } }, { wait: 800 },
  { clip: `pg63-${kind}` }, { wait: 600 }, { act: true }, { wait: 1700 }, { shot: `pg63-${kind}-look` }, { wait: 300 }, { shot: `pg63-${kind}-look2` }, { wait: 3800 }, { clip: null },
] });
Object.assign(SESSIONS, {
  "pg63-dig": chain63("dig", "shovel-basic", "Dig", 3, 2700, 1100),
  "pg63-strike": chain63("strike", "pickaxe-basic", "Strike", 3, 2000, 880),
  "pg63-net": chain63("net", "net-basic", "Net", 4, 1900, 870),
  "pg63-Pickup": gather63("Pickup"),
  "pg63-Forage": gather63("Forage"),
});

// Page 6 round 4: the chains. Three digs (three strikes) tapped just before each reaches her stance, so each goes
// straight on from it, then no more taps: the put-away onto her shoulder, and a walk off. Picking up and foraging with
// her head watched over the look (`head`, `headEnd`: its world turn in degrees a second between two times after the act).
const chain64 = (tag, held, clip, n, every) => ({ jpg: true, q: `${P1}&bodyheld=${held}`, steps: [
  { teleport: [20.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 0.6 } }, { wait: 3000 }, { hud: false },
  { cam: { rel: true, dist: 5.2, off: 0.9, h: 1.9, look: 1.05 } }, { wait: 600 },
  { clip: `pg64-${tag}` }, { wait: 400 }, { watch: true }, { tapTo: [4, 0] }, { wait: 1150 },
  ...tap(clip, n, every),
  { wait: 1800 }, { tapTo: [5, 0] }, { wait: 1600 }, { watchEnd: true }, { wait: 8000 }, { clip: null },
] });
const gather64 = (kind, from, to) => ({ jpg: true, catch: "evidence", q: P1, steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  { gather: kind }, { wait: 1500 }, { cam: { rel: true, dist: 3.8, off: 0.9, h: 1.2, look: 0.45 } }, { wait: 800 },
  { clip: `pg64-${kind}` }, { wait: 600 }, { head: true }, { act: true }, { wait: 1700 }, { shot: `pg64-${kind}-look` }, { wait: 1500 }, { headEnd: [from, to] }, { wait: 2600 }, { clip: null },
] });
Object.assign(SESSIONS, {
  "pg64-dig": chain64("dig", "shovel-basic", "Dig", 3, 2450),
  "pg64-strike": chain64("strike", "pickaxe-basic", "Strike", 3, 1750),
  "pg64-Pickup": gather64("Pickup", 1500, 1900),
  "pg64-Forage": gather64("Forage", 1630, 1960),
});

// Page 6 round 5: picking up and foraging with the palm lower and her head aimed at it. The look still from the front, her
// right side and three quarters (one gather each: the look lasts about half a second); the clip and the head watch from
// three quarters.
const VIEW65 = { front: [-0.3, 1.75, 0.75], side: [PI / 2, 1.0, 0.55], q: [0.9, 1.2, 0.45] }; // off, h, look
const gather65 = (kind, view, at, from, to) => ({ jpg: true, catch: "evidence", q: P1, clock: "2026-11-29T13:00", steps: [
  { teleport: [23.5, 48.5, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 3000 }, { hud: false },
  ...(kind === "Forage" ? [{ seek: kind }] : []), { gather: kind }, { wait: 1500 }, { cam: { rel: true, dist: 3.8, off: VIEW65[view][0], h: VIEW65[view][1], look: VIEW65[view][2] } }, { wait: 800 },
  ...(view === "q" ? [{ clip: `pg65-${kind}` }, { wait: 600 }, { head: true }] : []),
  { act: true }, { wait: at }, { shot: `pg65-${kind}-look-${view}` },
  ...(view === "q" ? [{ wait: 1500 }, { headEnd: [from, to] }, { wait: 2600 }, { clip: null }] : []),
] });
for (const view of Object.keys(VIEW65)) Object.assign(SESSIONS, {
  [`pg65-Pickup-${view}`]: gather65("Pickup", view, 1700, 1500, 1900),
  [`pg65-Forage-${view}`]: gather65("Forage", view, 1800, 1630, 1960),
});

// Lane body-push: the walkthrough with the switch on (lib/game/character/herBody.ts HER_BODY_DEFAULT true, no ?body=),
// as a player would see it: the movement, tool and fishing sessions above without their body=girl, renamed bp-*.
const flagOn = (s, tag) => ({ ...s, q: s.q.replace(/(^|&)body=girl(?=&|$)/, "").replace(/^&/, ""),
  steps: s.steps.map(st => st.clip ? { clip: `bp-${tag}` } : st.shot ? { shot: `bp-${tag}-${st.shot}` } : st) });
const bpRoom = (tag, q, path) => ({ jpg: true, q, path, loose: true, steps: [{ wait: 6000 }, { shot: `bp-${tag}` }, { clip: `bp-${tag}` },
  { keys: [["s", 900]] }, { wait: 800 }, { keys: [["d", 700]] }, { wait: 1200 }, { shot: `bp-${tag}-walk` }, { clip: null }] });
Object.assign(SESSIONS, {
  "bp-spawn": { jpg: true, q: "", steps: [{ wait: 3000 }, { shot: "bp-spawn" }, { hud: false },
    { cam: { rel: true, dist: 3.4, off: 0.6, h: 1.7, look: 1.1 } }, { wait: 900 }, { shot: "bp-spawn-near" },
    { cam: { rel: true, dist: 3.0, off: 0, h: 1.75, look: 1.6 } }, { wait: 900 }, { shot: "bp-spawn-face" }, { cam: null }, { hud: true },
    { wait: 600 }, { shot: "bp-spawn-follow" }, { clip: "bp-spawn" }, { keys: [["w", 1600]] }, { keys: [["d", 900]] }, { wait: 1000 }, { clip: null }] },
  "bp-walk": flagOn(mv5("walk-jog", [["a", 2200], ["a+Shift", 2400]]), "walk-jog"),
  "bp-sprint": flagOn(SESSIONS["mv5-sprint"], "dash-sprint"),
  "bp-slide": flagOn(SESSIONS["mt-sprintslide-s"], "slide"),
  "bp-strafe": flagOn(SESSIONS["mt-strafe"], "strafe"),
  "bp-jump": flagOn(SESSIONS["mv5-jump"], "jump"),
  "bp-dig": flagOn(SESSIONS["pg64-dig"], "dig"),
  "bp-fish": flagOn(SESSIONS["pg62-cast"], "fish"),
  "bp-creator": bpRoom("creator", "choices=0", "/lab/creator"),
  "bp-cafe": bpRoom("in-cafe", "cafe=inside"),
  "bp-hq": bpRoom("in-hq", "hq=inside"),
  "bp-wharf": bpRoom("in-wharf", "room=wharf", "/lab/interior"),
});

// Lane body-push round 2. Remote players on her body: three loopback bots (?bots=3, lib/net/loopback.ts) drawn by
// RemoteAvatar on her body (?body=girl draws remotes on it too: herBody.ts remoteBody), how many of her bodies the scene
// holds and the remotes' clips, then a close look. The dash into the sprint with the keys held through the press
// (the `keys` step lets go between presses: the Walk seen at the press in round 1), traced every 16 ms.
const bodies = `(() => { const sc = window.__orbit.three().scene, n = []; sc.traverse(o => { if (o.name === "UpperTorso_Geo") n.push(o); });
  return { herBodies: n.length, remotes: window.__net?.remotes().map(r => [r.name, r.tier, r.move, r.speed.toFixed(1)]) }; })()`;
Object.assign(SESSIONS, {
  "r2-bots": { jpg: true, q: "body=girl&bots=3", steps: [{ wait: 6000 }, { log: bodies }, { shot: "r2-bots-follow" },
    { orbit: { yaw: 0, zoom: 1.6 } }, { wait: 2500 }, { shot: "r2-bots-wide" }, { log: bodies }, { clip: "r2-bots" }, { wait: 6000 }, { clip: null }, { log: bodies },
    { hud: false }, { eval: `(() => { const r = window.__net.remotes()[0], y = window.__move.sim.current.state.y, a = r.sid * 1.3;
    window.__cam = { from: [r.x + Math.sin(a) * 3.2, r.y - y + 1.7, r.z + Math.cos(a) * 3.2], to: [r.x, r.y - y + 1.1, r.z] }; })()` }, { wait: 250 }, { shot: "r2-bot-0" }, { hud: false }, { eval: `(() => { const r = window.__net.remotes()[1], y = window.__move.sim.current.state.y, a = r.sid * 1.3;
    window.__cam = { from: [r.x + Math.sin(a) * 3.2, r.y - y + 1.7, r.z + Math.cos(a) * 3.2], to: [r.x, r.y - y + 1.1, r.z] }; })()` }, { wait: 250 }, { shot: "r2-bot-1" }, { hud: false }, { eval: `(() => { const r = window.__net.remotes()[2], y = window.__move.sim.current.state.y, a = r.sid * 1.3;
    window.__cam = { from: [r.x + Math.sin(a) * 3.2, r.y - y + 1.7, r.z + Math.cos(a) * 3.2], to: [r.x, r.y - y + 1.1, r.z] }; })()` }, { wait: 250 }, { shot: "r2-bot-2" }] },
  "r2-dash": mv5("r2-dash-held", [], [8, 43, PI / 2], 4.0, 1.1, 0.9, PI),
});
// Lane body-push round 2, the camera page: the same four scenes on each follow-camera preset (?campreset=a|b|c,
// lib/game/devWorldScale.ts CAM_PRESETS), her body, the game's own camera (no free camera), 1280x800: spawn, a walk
// across the plaza, the pier cast, the cafe. Her share of the screen height at spawn (`measure`, 2.07 m).
const LOOK0 = { "tsi.look.v1": "{}", "tsi.welcomed.v1": "1" }; // the default look on every load (a signed-out load rolls one)
const camSet = k => ({
  [`cam-${k}-spawn`]: { jpg: true, init: LOOK0, q: `body=girl&campreset=${k}`, steps: [{ wait: 3000 }, { measure: 2.0 / 2.07 }, { shot: `cam-${k}-spawn` }] },
  [`cam-${k}-plaza`]: { jpg: true, init: LOOK0, q: `body=girl&campreset=${k}`, steps: [{ teleport: [31, 47, -PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 },
    { down: "w" }, { wait: 1800 }, { shot: `cam-${k}-plaza` }, { wait: 900 }, { up: "w" }, { wait: 300 }] },
  [`cam-${k}-pier`]: { jpg: true, q: `body=girl&campreset=${k}&at=94,46`, init: { ...HELD_ROD, ...LOOK0 }, catch: "fish_dace", steps: [
    { teleport: PIER }, { orbit: { yaw: PI / 2 + 0.5, zoom: 1 } }, { wait: 4000 },
    { fish: { hold: 1100, shots: { waiting: [`cam-${k}-pier`, 900], reeling: [`cam-${k}-pier-reel`, 1500] } } }, { wait: 1500 }] },
  [`cam-${k}-cafe`]: { jpg: true, init: LOOK0, q: `body=girl&campreset=${k}&cafe=inside`, loose: true, steps: [{ wait: 6000 }, { keys: [["w", 700]] }, { wait: 1200 }, { shot: `cam-${k}-cafe` }] },
});
Object.assign(SESSIONS, camSet("a"), camSet("b"), camSet("c"), camSet("her")); // her: David's pick, A tweaked (her body's default)
// The smear in play after the movement merges: movement's dev log of each swap stage (window.__smearLog) over a held
// sprint, and a burst of stills through it.
Object.assign(SESSIONS, { "r3-smear": { jpg: true, vp: [960, 600], q: P1, steps: [{ teleport: [8, 43, PI / 2] }, { orbit: { yaw: 0, zoom: 1 } }, { wait: 2500 }, { hud: false },
  { cam: { rel: true, world: true, dist: 4.0, off: PI, h: 1.1, look: 0.9 } }, { wait: 1200 }, { eval: "window.__smearLog = []" },
  { down: "d+Shift" }, { wait: 600 }, { keys: [["q", 80]] }, { burst: ["r3-smear", 14] }, { up: "d+Shift" }, { wait: 600 },
  { log: "window.__smearLog.map(e => e.stage + '@' + e.f30).join(' ')" }] } });
SESSIONS["r2-dash"].steps.splice(SESSIONS["r2-dash"].steps.findIndex(st => "traceOn" in st), 3,
  { eval: "window.__traceMs = 16" }, { traceOn: true }, { down: "d+Shift" }, { wait: 700 }, { keys: [["q", 80]] }, { wait: 450 }, { up: "d+Shift" }, { wait: 800 });

const browser = await chromium.launch({ channel: "chromium", headless: true, args: ["--mute-audio", "--use-angle=metal", "--ignore-gpu-blocklist"] });
for (const name of want) {
  const S = SESSIONS[name];
  if (!S) { console.log(`no session ${name}`); continue; }
  // Clips: the context's own video (real time), cut to each clip's span afterwards.
  const video = S.steps.some(st => st.clip || st.trip);
  const [VW, VH] = S.vp ?? [1280, 800];
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, ...(video ? { recordVideo: { dir: `${OUT}/video-tmp`, size: { width: VW, height: VH } } } : {}) });
  const page = await ctx.newPage(), t0 = Date.now();
  page.on("pageerror", e => console.log(`[${name}] pageerror ${String(e).slice(0, 200)}`));
  // `clock: "YYYY-MM-DDTHH:MM"`: the page's Date runs from that local time (VillageLife rolls what is out by the real
  // hour and season: no flowers out in December), the game's timers untouched.
  if (S.clock !== undefined) await ctx.addInitScript(off => { const D = Date; window.__dateOff = off; globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + window.__dateOff); } static now() { return D.now() + window.__dateOff; } }; },
    new Date(S.clock).getTime() - Date.now());
  if (S.init) await ctx.addInitScript(kv => { for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); }, S.init);
  if (S.catch) {
    const got = c => ({ status: 200, contentType: "application/json", body: JSON.stringify(c) });
    await page.route("**/api/collections", route => {
      const req = route.request(), body = JSON.parse(req.postData() ?? "{}");
      if (req.method() === "GET") return route.fulfill(got({ collections: [] }));
      if (body.action === "cast") return route.fulfill(got({ ok: true, catch: { item_key: S.catch, size_cm: 31, roll: "evidence" } }));
      if (body.action === "land") return route.fulfill(got({ ok: true, catch: { item_key: S.catch, size_cm: 31, total_collected: 1, new_record: false } }));
      if (body.action === "harvest") return route.fulfill(got({ ok: true, catch: { item_key: "evidence", size_cm: 4, total_collected: 2, new_record: false } }));
      return route.fulfill({ status: 401, body: "{}" });
    });
    await page.route("**/api/collections/bag", route => route.fulfill({ status: 401, body: "{}" }));
  }
  await page.goto(`http://localhost:${PORT}${S.path ?? "/student/dashboard"}?${BASE}&${S.q}`, { timeout: 300000 });
  await page.getByRole("button", { name: "Skip", exact: true }).click({ timeout: 180000 }).catch(() => {});
  await page.waitForFunction(loose => (loose || window.__move && window.__orbit) && document.querySelector("canvas") && ![...document.querySelectorAll("[role=status]")].some(e => /Preparing the island|Tethos Island/.test(e.textContent) && !e.hasAttribute("data-leaving")), !!S.loose, { timeout: 240000, polling: 250 })
    .catch(async () => { await page.screenshot({ path: `${OUT}/${name}-stuck.png` }); console.log(await page.evaluate(() => document.body.innerText.slice(0, 300))); });
  await page.waitForTimeout(4000);
  // The free camera: set just before the game's own camera renders (the pixel pass's own camera is left alone).
  if (!S.loose) await page.evaluate(() => {
    const st = window.__orbit.three(), gl = st.gl, render = gl.render.bind(gl);
    const body = () => st.scene.getObjectByName("player-body");
    gl.render = (scene, cam) => {
      const c = window.__cam, main = window.__orbit.three().camera;
      if (c && cam === main) {
        const s = window.__move.sim.current?.state, b = body();
        const p = new cam.position.constructor(); b ? b.getWorldPosition(p) : p.set(s.x, s.y, s.z);
        if (c.track) {
          // A tracking shot: a fixed world angle (her facing when it was set, plus `off`), following her position, so she
          // crosses the frame side on while the ground slides past (a planted foot reads as planted).
          c.a0 ??= (s?.facing ?? 0) + c.off;
          cam.position.set(p.x + Math.sin(c.a0) * c.dist, p.y + c.h, p.z + Math.cos(c.a0) * c.dist);
          cam.lookAt(p.x, p.y + c.look, p.z);
        } else if (c.rel) {
          // Frame off the body's own heading (the model group ModelBody turns), else the sim's facing.
          const g = b?.children[0]?.children[0], dir = g && new cam.position.constructor();
          if (g) g.getWorldDirection(dir);
          // `world`: a fixed world angle that only follows her position (the input steers by this camera, so a heading-relative
          // one would turn her in circles).
          const a = c.world ? c.off : (g ? Math.atan2(dir.x, dir.z) : (s?.facing ?? 0)) + c.off;
          // Round the head (its bone, when the body has one) for close-ups; round the feet otherwise.
          let hx = p.x, hy = p.y + c.look, hz = p.z;
          if (c.head && b) { let hb = null; b.traverse(o => { if (!hb && /^head$/i.test(o.name)) hb = o; }); if (hb) { const q = new cam.position.constructor(); hb.getWorldPosition(q); hx = q.x; hy = q.y + c.head; hz = q.z; } }
          cam.position.set(hx + Math.sin(a) * c.dist, hy + (c.h - c.look), hz + Math.cos(a) * c.dist);
          cam.lookAt(hx, hy, hz);
        } else {
          cam.position.set(c.from[0], p.y + c.from[1], c.from[2]);
          cam.lookAt(c.to[0], p.y + c.to[1], c.to[2]);
        }
        cam.updateMatrixWorld();
      }
      return render(scene, cam);
    };
    const style = document.createElement("style"); style.id = "__nohud"; style.media = "not all";
    style.textContent = "body *{visibility:hidden!important} canvas{visibility:visible!important}";
    document.head.appendChild(style);
  });

  const clips = []; let clip = null;
  const startClip = async n => { clip = { name: n, from: (Date.now() - t0) / 1000 }; };
  const stopClip = async () => { clip.to = (Date.now() - t0) / 1000; clips.push(clip); console.log(`[${name}] clip ${clip.name} ${clip.from.toFixed(1)}-${clip.to.toFixed(1)} s`); clip = null; };

  for (const st of S.steps) {
    if ("teleport" in st) await page.evaluate(([x, z, f]) => window.__move.teleport(x, z, f), st.teleport);
    else if ("cam" in st) await page.evaluate(c => { window.__cam = c; }, st.cam);
    else if ("orbit" in st) await page.evaluate(o => { const O = window.__orbit.orbit; Object.assign(O.target, o); O.idle = 0; }, st.orbit);
    else if ("hud" in st) await page.evaluate(on => { document.getElementById("__nohud").media = on ? "not all" : "all"; }, st.hud);
    else if ("drag" in st) { await page.mouse.move(640, 400); await page.mouse.down(); await page.mouse.move(640 + st.drag[0], 400 + st.drag[1], { steps: 12 }); await page.mouse.up(); }
    else if ("force" in st) await page.evaluate(f => { window.__bodyForce = f; }, st.force);
    else if ("play" in st) await page.evaluate(c => { window.__body.play = c; }, st.play);
    else if ("event" in st) await page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), st.event);
    else if ("wait" in st) await page.waitForTimeout(st.wait);
    else if ("eval" in st) { const r = await page.evaluate(st.eval); if (r !== undefined) console.log(`[${name}] eval ${JSON.stringify(r)}`); }
    else if ("log" in st) console.log(`[${name}]`, JSON.stringify(await page.evaluate(st.log)));
    else if ("burst" in st) for (let i = 0; i < st.burst[1]; i++) await page.screenshot({ path: `${OUT}/${st.burst[0]}-${String(i).padStart(2, "0")}.jpg`, quality: 82 }); // as fast as it can
    else if ("down" in st) for (const x of st.down.split("+")) await page.keyboard.down(x); // held across steps (keys releases between its presses)
    else if ("up" in st) for (const x of st.up.split("+")) await page.keyboard.up(x);
    else if ("shot" in st) { await page.screenshot({ path: `${OUT}/${st.shot}.${S.jpg ? "jpg" : "png"}`, ...(S.jpg ? { quality: 82 } : {}) }); console.log(`${OUT}/${st.shot}`); }
    else if ("keys" in st) for (const [k, ms] of st.keys) {
      if (!k) { await page.waitForTimeout(ms); continue; } // "" is a pause between presses
      const ks = k.split("+"); for (const x of ks) await page.keyboard.down(x); await page.waitForTimeout(ms); for (const x of ks.reverse()) await page.keyboard.up(x);
    }
    else if ("clip" in st) st.clip ? await startClip(st.clip) : await stopClip();
    else if ("seek" in st) for (let k = 0; k < 12; k++) {
      // Hour by hour (the page's clock, `clock`) until something of this kind is out; VillageLife reads the hour every 30 s.
      const n = await page.evaluate(kind => [...(window.__forage?.values() ?? [])].filter(t => t.clip === kind).length, st.seek);
      console.log(`[${name}] seek ${st.seek}: ${n} out at +${k} h`);
      if (n) break;
      await page.evaluate(() => { window.__dateOff += 3600000; }); await page.waitForTimeout(31000);
    }
    else if ("gather" in st) console.log(`[${name}] gather`, await page.evaluate(kind => {
      // The nearest thing of this kind to gather (VillageLife's dev __forage), stood 1.1 from, facing it.
      const s = window.__move.sim.current.state, list = [...(window.__forage?.values() ?? [])].filter(t => t.clip === kind);
      list.sort((a, b) => Math.hypot(a.at[0] - s.x, a.at[1] - s.z) - Math.hypot(b.at[0] - s.x, b.at[1] - s.z));
      const t = list[0]; if (!t) return "none";
      window.__gather = t.id;
      window.__move.teleport(t.at[0] - 1.1, t.at[1], Math.PI / 2);
      return `${t.id} ${t.label} at ${t.at.map(v => v.toFixed(1))}`;
    }, st.gather));
    else if ("watch" in st) await page.evaluate(() => {
      // Her bones' world turns every rendered frame (the pop check in the game itself): the fastest turn of each, as
      // degrees per 1/60 s (so a slow frame doesn't read as a pop), and when (ms from the start of the watch), until watchEnd.
      const st = window.__orbit.three(), b = st.scene.getObjectByName("player-body"), Q = st.camera.quaternion.constructor;
      const names = ["UpperTorso", "Head", "RightUpperArm", "RightLowerArm", "RightHand", "LeftUpperArm", "LeftLowerArm", "LeftHand", "RightLowerLeg", "LeftLowerLeg"];
      const bones = names.map(n => b.getObjectByName(n)).filter(Boolean), prev = bones.map(() => []), t0 = performance.now();
      const w = window.__watch = { on: true, worst: {}, frames: 0, dts: [] };
      let last = t0;
      const step = now => {
        if (!w.on) return;
        w.frames++; w.dts.push(now - last); last = now;
        // Over the last three frames (a single frame's clock jitters against the game's own delta).
        bones.forEach((bn, i) => {
          const q = bn.getWorldQuaternion(new Q()), h = prev[i], p = h.length === 3 ? h[0] : null;
          h.push({ q, now }); if (h.length > 3) h.shift();
          if (p) { const a = 2 * Math.acos(Math.min(1, Math.abs(p.q.dot(q)))) * 180 / Math.PI * (1000 / 60) / Math.max(1, now - p.now);
            if (!w.worst[bn.name] || a > w.worst[bn.name][0]) w.worst[bn.name] = [a, Math.round(now - t0)]; }
        });
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    else if ("watchEnd" in st) console.log(`[${name}] watch`, await page.evaluate(() => { const w = window.__watch; w.on = false;
      const dt = w.dts.slice(1).sort((a, b) => a - b), med = dt[dt.length >> 1];
      return `${w.frames} frames, median ${med.toFixed(1)} ms; fastest turn (deg per 1/60 s @ ms): ` + Object.entries(w.worst).map(([k, [a, t]]) => `${k} ${a.toFixed(0)}@${t}`).join(", "); }));
    else if ("head" in st) await page.evaluate(() => {
      // Her head's world turn every rendered frame from now (the act), in degrees a second, for headEnd.
      const st = window.__orbit.three(), h = st.scene.getObjectByName("player-body").getObjectByName("Head"), Q = st.camera.quaternion.constructor;
      const w = window.__head = { on: true, t0: performance.now(), log: [] };
      let prev = null;
      const step = now => {
        if (!w.on) return;
        const q = h.getWorldQuaternion(new Q());
        if (prev) w.log.push([now - w.t0, 2 * Math.acos(Math.min(1, Math.abs(prev.q.dot(q)))) * 180 / Math.PI * 1000 / Math.max(1, now - prev.now)]);
        prev = { q, now };
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    else if ("headEnd" in st) console.log(`[${name}] head`, await page.evaluate(([a, b]) => { const w = window.__head; w.on = false;
      const v = w.log.filter(([t]) => t >= a && t <= b).map(([, d]) => d), max = Math.max(...v), mean = v.reduce((s, d) => s + d, 0) / v.length;
      return `${a}-${b} ms after the act: ${v.length} frames, max ${max.toFixed(2)} deg/s, mean ${mean.toFixed(2)} deg/s`; }, st.headEnd));
    else if ("tapTo" in st) await page.evaluate(([dx, dz]) => { const s = window.__move.sim.current.state; window.__move.tapTo(s.x + dx, s.z + dz); }, st.tapTo);
    else if ("act" in st) await page.evaluate(() => window.dispatchEvent(new CustomEvent("tsi:peaceful-act", { detail: { id: window.__gather } })));
    else if ("tripGo" in st) await page.evaluate(([a, b]) => window.__trip.start(a, b), st.tripGo);
    else if ("stamina" in st) await page.evaluate(v => { window.__move.sim.current.state.stamina = v; }, st.stamina);
    // Her motion sampled every 50 ms between traceOn and traceOff (speed, the sprint flag, an authored start or stop, stamina).
    else if ("traceOn" in st) await page.evaluate(() => { const t = window.__trace = []; window.__traceFace = true; window.__traceId = setInterval(() => { const m = window.__body, s = window.__move.sim.current.state; t.push(`${m.speed.toFixed(1)}${m.sprint ? "S" : ""}${m.authored ? "A" : ""}${s.winded ? "W" : ""}${s.long ? "L" : ""}${s.mode === "ground" ? "" : ":" + s.mode}${window.__bodyClip ? "[" + window.__bodyClip + "]" : ""}@${s.x.toFixed(1)},${s.z.toFixed(1)}${s.mode === "ground" ? "" : ",y" + s.y.toFixed(2) + ",vy" + s.vy.toFixed(1)}${window.__traceFace ? ` f${Math.round(s.facing * 57.3)} c${Math.round(window.__orbit.orbit.view.yaw * 57.3)}` : ""}`); }, window.__traceMs ?? 50); });
    else if ("traceOff" in st) console.log(`[${name}] trace`, await page.evaluate(() => { clearInterval(window.__traceId); return window.__trace.join(" "); }));
    else if ("fish" in st) {
      // One real cast (site-island-clip/island-film.mjs): the reel bot holds while the fish is ahead of the window.
      await page.evaluate(() => {
        let held = false, prev = null;
        const send = type => window.dispatchEvent(new PointerEvent(type, { pointerId: 7, button: 0, pointerType: "mouse", bubbles: true, cancelable: true }));
        const tick = () => {
          const track = document.querySelector('[aria-label="Fishing reel"] [data-in]');
          const w = track?.children[0]?.getBoundingClientRect(), f = track?.children[1]?.firstElementChild?.getBoundingClientRect();
          if (w && f) {
            const wx = w.left + w.width / 2, now = performance.now(), vel = prev ? (wx - prev.x) / Math.max(1, now - prev.t) : 0;
            prev = { x: wx, t: now };
            // window.__reelOff: the bot lets the fish run (shoot step fish.lose), the bar pushed the wrong way.
            const want = (f.left + f.width / 2 > wx + vel * 300) !== !!window.__reelOff;
            if (want !== held) { send(want ? "pointerdown" : "pointerup"); held = want; }
          } else if (held) { send("pointerup"); held = false; }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const use = await page.evaluate(() => { const r = document.querySelector("[data-use]")?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; });
      await page.mouse.move(...(use ?? [VW / 2, VH - 60])); await page.mouse.down(); await page.waitForTimeout(st.fish.hold ?? 900); await page.mouse.up();
      const seen = new Set(), t1 = Date.now();
      while (Date.now() - t1 < 60000) {
        // The catch card has no phase of its own: the lane gone after the reel is the reveal.
        const lane = await page.evaluate(() => document.querySelector("[data-member-fishing]")?.getAttribute("data-member-fishing") ?? null);
        const p = lane ?? (seen.has("reeling") ? "revealing" : "idle");
        if (!seen.has(p)) {
          seen.add(p); console.log(`[${name}] fishing ${p} ${((Date.now() - t1) / 1000).toFixed(1)} s`);
          if (p === "reeling" && st.fish.lose) await page.evaluate(([a, b]) => { setTimeout(() => { window.__reelOff = true; }, a); setTimeout(() => { window.__reelOff = false; }, a + b); }, st.fish.lose);
          const s = st.fish.shots?.[p];
          if (s) { await page.waitForTimeout(s[1]); await page.screenshot({ path: `${OUT}/${s[0]}.jpg`, quality: 82 }); console.log(`${OUT}/${s[0]}`); }
          if (p === "bite") { await page.waitForTimeout(60); await page.mouse.move(VW / 2, 300); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); }
          if (p === "revealing") break;
        }
        await page.waitForTimeout(60);
      }
    }
    else if ("doors" in st) for (const [n, x, z] of st.doors) console.log(`[${name}] ${n}`, await page.evaluate(([x, z]) => {
      // Meshes named or dressed like a door within 6 m: their world box, and the ground there.
      const st = window.__orbit.three(), B = st.camera.position.constructor, out = [];
      st.scene.updateMatrixWorld(true);
      st.scene.traverse(o => {
        if (!o.isMesh) return;
        const mats = [].concat(o.material || []).map(m => m.name).join("|"), key = `${o.name}|${o.parent?.name}|${mats}`;
        if (!/door/i.test(key)) return;
        o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone();
        if (o.isInstancedMesh) return;
        b.applyMatrix4(o.matrixWorld);
        const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
        if (Math.hypot(cx - x, cz - z) > 6) return;
        out.push(`${key.slice(0, 60)} y ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)} at ${cx.toFixed(1)},${cz.toFixed(1)} w ${Math.max(b.max.x - b.min.x, b.max.z - b.min.z).toFixed(2)}`);
      });
      return out.join(" || ") || "none";
    }, [x, z]));
    else if ("measure" in st) console.log(`[${name}] screen share`, await page.evaluate(f => {
      // Her feet and the top of her head (2.0 m drawn at 1/world) projected by the game camera: her share of the screen height.
      const st = window.__orbit.three(), cam = st.camera, V = cam.position.constructor, b = st.scene.getObjectByName("player-body");
      const p = b.getWorldPosition(new V()), top = p.clone().add(new V(0, 2.0 / f, 0));
      const a = p.clone().project(cam), t = top.clone().project(cam);
      return { share: +((t.y - a.y) / 2).toFixed(4), fov: cam.fov, aspect: +cam.aspect.toFixed(3), w: innerWidth, h: innerHeight };
    }, st.measure));
    else if ("thighs" in st) console.log(`[${name}] thighs`, await page.evaluate(() => {
      // Each body's thigh mesh: its bind-pose width (0.208 / 0.249 / 0.291 for girth 0 / 20 / 40) and where it stands.
      const st = window.__orbit.three(), V = st.camera.position.constructor, out = [];
      st.scene.traverse(o => { if (o.isMesh && /^LeftUpperLeg/.test(o.name)) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; const p = o.getWorldPosition(new V()); out.push(`w ${(b.max.x - b.min.x).toFixed(3)} at x ${p.x.toFixed(2)}`); } });
      return out.join(" | ");
    }));
    else if ("height" in st) console.log(`[${name}] height`, JSON.stringify(await page.evaluate(() => {
      // Her drawn height (every skinned vertex as posed) and her share of the screen height through the game camera.
      const st = window.__orbit.three(), cam = st.camera, V = cam.position.constructor, b = st.scene.getObjectByName("player-body");
      let lo = Infinity, hi = -Infinity; const v = new V(), c = new V(); let n = 0;
      b.updateMatrixWorld(true);
      b.traverse(o => { if (!o.isMesh || !o.visible) return; const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 3) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); c.add(v); n++; } });
      c.divideScalar(n);
      const a = new V(c.x, lo, c.z).project(cam), t = new V(c.x, hi, c.z).project(cam);
      return { height: +(hi - lo).toFixed(3), share: +((t.y - a.y) / 2).toFixed(4), pitch: +window.__orbit.orbit.view.pitch.toFixed(3) };
    })));
    else if ("view" in st) console.log(`[${name}] view`, await page.evaluate(() => {
      // The ground in view: screen corners cast onto the plane at her feet (rays past the horizon capped at 200 m out).
      const st = window.__orbit.three(), cam = st.camera, V = cam.position.constructor, b = st.scene.getObjectByName("player-body");
      const feet = b.getWorldPosition(new V()), eye = cam.position.clone(), r = n => Math.round(n);
      let capped = false;
      const at = (x, y) => { const d = new V(x, y, 0.5).unproject(cam).sub(eye).normalize(); let t = d.y < -1e-4 ? (feet.y - eye.y) / d.y : Infinity;
        const cap = 200 / Math.hypot(d.x, d.z); if (t > cap) { t = cap; capped = true; } return new V(eye.x + d.x * t, feet.y, eye.z + d.z * t); };
      const bl = at(-1, -1), br = at(1, -1), tl = at(-1, 1), tr = at(1, 1);
      const tri = (a, b, c) => Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
      const ahead = Math.hypot((tl.x + tr.x) / 2 - feet.x, (tl.z + tr.z) / 2 - feet.z), below = Math.hypot((bl.x + br.x) / 2 - feet.x, (bl.z + br.z) / 2 - feet.z);
      return JSON.stringify({ nearWidth: r(bl.distanceTo(br)), farWidth: r(tl.distanceTo(tr)), aheadOfHer: r(ahead), behindHer: r(below), area: r(tri(bl, br, tr) + tri(bl, tr, tl)), skyCapped: capped });
    }));
    else if ("probe" in st) for (const [n, x, z] of st.probe) console.log(`[${name}] probe ${n}`, await page.evaluate(([x, z]) => {
      // Straight down from high above: every surface hit (instanced trees and benches too), and the ground there.
      const st = window.__orbit.three(), V = st.camera.position.constructor, rc = st.raycaster, prev = rc.far;
      rc.set(new V(x, 80, z), new V(0, -1, 0)); rc.far = 200;
      const hits = rc.intersectObjects(st.scene.children, true).filter(h => h.object.visible && !/player-body/.test(h.object.parent?.name ?? ""));
      rc.far = prev;
      return hits.slice(0, 6).map(h => `${h.point.y.toFixed(2)} ${(h.object.name || h.object.type).slice(0, 24)}`).join(" | ");
    }, [x, z]));
    else if ("pos" in st) console.log(`[${name}] ${st.pos} ->`, await page.evaluate(() => { const s = window.__move.sim.current.state; return `${s.x.toFixed(2)},${s.z.toFixed(2)} y ${s.y.toFixed(2)}`; }));
    else if ("diag" in st) for (let i = 0; i < 12; i++) {
      console.log(`[${name}] diag`, await page.evaluate(() => {
        const st = window.__orbit.three(), b = st.scene.getObjectByName("player-body"), s = window.__move.sim.current.state;
        const V = st.camera.position.constructor, d = new V(), r = n => Math.round(n * 100) / 100;
        const g = b.children[0]; let head = null; b.traverse(o => { if (!head && o.name === "Head") head = o; });
        g.children[0].getWorldDirection(d); const hd = head ? head.getWorldDirection(new V()) : null;
        return { facing: r(s.facing), groupYaw: r(g.rotation.y), scene: r(Math.atan2(d.x, d.z)), head: hd && r(Math.atan2(hd.x, hd.z)) };
      }));
      await page.waitForTimeout(400);
    }
    else if ("npc" in st) {
      const r = await page.evaluate(() => { const s = window.__move.sim.current.state; const list = window.__residents().filter(r => !r.hidden); list.sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)); return list[0]; });
      console.log(`[${name}] nearest resident ${JSON.stringify(r)}`);
      await page.evaluate(r => { window.__npc = r; window.__move.teleport(r.x + 1.1, r.z - 0.4, Math.PI); Object.assign(window.__orbit.orbit.target, { yaw: 0, zoom: 0.8 }); }, r);
    }
    else if ("npcNear" in st) {
      // The resident standing nearest the point (a seated one if none stands), her beside them, the follow camera on both.
      const r = await page.evaluate(([px, pz]) => { const all = window.__residents().filter(r => !r.hidden); const up = all.filter(r => !r.seat); const list = up.length ? up : all;
        list.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)); return list[0]; }, st.npcNear);
      console.log(`[${name}] resident ${r?.name} ${r?.x?.toFixed(1)},${r?.z?.toFixed(1)} seat ${r?.seat}`);
      if (r) await page.evaluate(r => { window.__npc = r; window.__move.teleport(r.x + 1.3, r.z + 0.4, 0); window.__cam = null; Object.assign(window.__orbit.orbit.target, { yaw: Math.PI, pitch: 0.35, zoom: 1 }); }, r);
    }
    else if ("sprintShot" in st) {
      // A shot while she sprints (the stamina arc shows only then).
      await page.keyboard.down("Shift"); await page.keyboard.down("w"); await page.waitForTimeout(st.sprintShot);
      await page.screenshot({ path: `${OUT}/${st.name}.${S.jpg ? "jpg" : "png"}`, ...(S.jpg ? { quality: 82 } : {}) }); await page.keyboard.up("w"); await page.keyboard.up("Shift");
    }
    else if ("npcCam" in st) await page.evaluate(() => { const r = window.__npc; window.__cam = { abs: true, from: [r.x + 0.7, 1.0, r.z + 5.2], to: [r.x + 0.7, 1.1, r.z] }; });
    else if ("npcLow" in st) await page.evaluate(() => { const r = window.__npc; window.__cam = { abs: true, from: [r.x + 0.5, 0.9, r.z - 5.5], to: [r.x + 0.5, 1.3, r.z] }; });
    else if ("trip" in st) {
      await startClip(st.clipName);
      await page.evaluate(([a, b]) => window.__trip.start(a, b), st.trip);
      let last = null; const t0 = Date.now();
      while (Date.now() - t0 < 90000) {
        const s = await page.evaluate(() => window.__trip.state());
        const ph = s?.phase ?? "none";
        if (ph !== last) {
          console.log(`[${name}] ${((Date.now() - t0) / 1000).toFixed(1)} s phase ${ph}`);
          if (st.stills !== false && ph !== "none") await page.screenshot({ path: `${OUT}/${st.clipName}-${ph}.png` });
          last = ph;
        }
        if (!s && Date.now() - t0 > 3000) break;
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(2500);
      await stopClip();
    }
  }
  const vid = video ? await page.video().path() : null, tEnd = (Date.now() - t0) / 1000;
  await ctx.close();
  // The video starts with the context, before the page's clock (t0), by a few seconds that grow with the machine's load:
  // it ends at the close, so its length less the page's time is that lead.
  const lead = vid ? Math.max(0, Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", vid]).stdout) - tEnd) : 0;
  for (const c of clips) {
    const r = spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(c.from + lead), "-to", String(c.to + lead), "-i", vid, "-vf", "scale=960:-2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", "-an", "-movflags", "+faststart", `${OUT}/${c.name}.mp4`]);
    console.log(`${OUT}/${c.name}.mp4 ${r.status}`);
  }
  if (vid && !process.env.KEEPVID) rmSync(vid, { force: true });
}
await browser.close();
