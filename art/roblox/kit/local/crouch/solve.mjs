// Solve CreatorCrouch's kneel against her rig and the boat (David, page 3: no leg through the hull, hands palm down on
// the rail's edge, about 25% of her upper body past the rail in the reflection).
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { loadBoat } from "./boat.mjs"; import { loadHer, setPose, place } from "./her.mjs"; import { measure } from "./measure.mjs";
const build = process.argv[2] ?? "girl", KX = -0.58, KZ = 0.55;
const boat = await loadBoat();
const hers = build === "both" ? [await loadHer("girl_base.glb", "cur.rbxmx"), await loadHer("boy_base.glb", "cur.rbxmx")] : [await loadHer(`${build}_base.glb`, "cur.rbxmx")];
let her = hers[0];
export const KEYS = ["lt", "drop", "fz", "th", "sh", "ft", "spread", "thL", "shL", "ftL", "ut", "hd", "uap", "uay", "uar", "lap", "lay", "hap", "hay", "har", "el", "az"];
export function table(p) {
  return {
    LowerTorso: [p.lt, 0, 0, 0, p.drop, p.fz],
    RightUpperLeg: [p.th, 0, p.spread], RightLowerLeg: [p.sh, 0, 0], RightFoot: [p.ft, 0, 0],
    LeftUpperLeg: [p.th + p.thL, 0, -p.spread], LeftLowerLeg: [p.sh + p.shL, 0, 0], LeftFoot: [p.ft + p.ftL, 0, 0],
    UpperTorso: [p.ut, 0, 0], Head: [p.hd, 0, 0],
    RightUpperArm: [p.uap, p.uay, p.uar], LeftUpperArm: [p.uap, -p.uay, -p.uar],
    RightLowerArm: [p.lap, p.lay, 0], LeftLowerArm: [p.lap, -p.lay, 0],
    RightHand: [p.hap, p.hay, p.har], LeftHand: [p.hap, -p.hay, -p.har],
  };
}
const LIM = { lt: [-75, 10], ut: [-45, 15], hd: [-55, 25], th: [-10, 60], sh: [-140, -60], ft: [20, 95], spread: [-12, 12], thL: [-8, 8], shL: [-8, 8], ftL: [-10, 10],
  uap: [-60, 170], uay: [-70, 70], uar: [-40, 90], lap: [0, 140], lay: [-70, 70], hap: [-85, 70], hay: [-35, 35], har: [-35, 35], el: [0.85, 1.2], az: [3.45, 3.95] };
const sq = x => x * x, out = (x, lo, hi) => x < lo ? lo - x : x > hi ? hi - x : 0;
export function score(m, p, verbose = false) {
  const t = {
    leg: 4e4 * sq(Math.max(0, m.legPen + 0.015)),
    knee: 4e5 * sq(out(m.kneeLow, -0.002, 0.012)), foot: 4e5 * sq(out(m.footLow, -0.002, 0.02)),
    bench: 4e4 * sq(Math.max(0, 0.325 - m.legZmin)),
    rest: 4e4 * sq(m.restPen),
    face: 0.002 * sq(Math.max(0, m.faceAngle - 22)),
    seen: 300 * sq(out(m.torsoSeen, 0.27, 0.34)),
    lim: Object.entries(LIM).reduce((a, [k, [lo, hi]]) => a + (k === 'el' || k === 'az' ? 1e3 : 1e-3) * sq(out(p[k], lo, hi)), 0),
  };
  for (const s of ["Left", "Right"]) { const h = m[s];
    t[s + "palm"] = 40 * sq(Math.max(0, 0.82 + h.palm[1]));                       // palm down
    t[s + "fing"] = 20 * sq(Math.max(0, h.fing[0] + 0.6)) + 20 * sq(out(h.fing[1], -0.7, -0.35)); // fingers outboard, level or a little down
    t[s + "gap"] = 4e4 * sq(out(h.gap, -0.002, 0.003)) + 50 * sq(Math.max(0, 0.3 - h.over));
    t[s + "pen"] = 4e4 * sq(Math.max(0, h.pen - 0.004));
    t[s + "x"] = 200 * sq(out(h.c[0], -1.11, -1.05));
    t[s + "z"] = 200 * sq(out(Math.abs(h.c[2] - KZ), 0.2, 0.3));
    t[s + "elb"] = 200 * sq(Math.max(0, 0.18 - Math.abs(h.elbow[2] - KZ)));
  }
  const total = Object.values(t).reduce((a, b) => a + b, 0);
  if (verbose) console.log(Object.fromEntries(Object.entries(t).filter(([, v]) => v > 1e-5).map(([k, v]) => [k, +v.toFixed(5)])));
  return total;
}
export function evalP(p, step = 2, h = hers[0]) { her = h; setPose(her, table(p)); place(her, KX, KZ); return measure(boat, her, step, { aim: 0.2, dist: 4.0, azimuth: p.az ?? 3.7, elevation: p.el ?? 1.14 }); }
function nm(f, x0, steps, iters) {
  const n = x0.length; let S = [x0.slice()]; for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += steps[i]; S.push(x); }
  let F = S.map(f);
  for (let it = 0; it < iters; it++) {
    const o = F.map((v, i) => i).sort((a, b) => F[a] - F[b]); S = o.map(i => S[i]); F = o.map(i => F[i]);
    const c = Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += S[i][j] / n;
    const pt = k => c.map((v, j) => v + k * (S[n][j] - v));
    const xr = pt(-1), fr = f(xr);
    if (fr < F[0]) { const xe = pt(-2), fe = f(xe); if (fe < fr) { S[n] = xe; F[n] = fe; } else { S[n] = xr; F[n] = fr; } }
    else if (fr < F[n - 1]) { S[n] = xr; F[n] = fr; }
    else { const xc = pt(fr < F[n] ? -0.5 : 0.5), fc = f(xc);
      if (fc < Math.min(fr, F[n])) { S[n] = xc; F[n] = fc; }
      else { for (let i = 1; i <= n; i++) { S[i] = S[i].map((v, j) => S[0][j] + 0.5 * (v - S[0][j])); F[i] = f(S[i]); } } }
  }
  const i = F.indexOf(Math.min(...F)); return { x: S[i], f: F[i] };
}
if (process.argv[1].endsWith("solve.mjs")) {
  const start0 = existsSync(`best_${build}.json`) || existsSync("best_girl.json") ? { thL: 3, shL: -2, ftL: 0, ...JSON.parse(readFileSync(existsSync(`best_${build}.json`) ? `best_${build}.json` : "best_girl.json", "utf8")) } :
    { lt: -15, drop: -1.25, fz: 0, th: 21.6, sh: -108, ft: 74.6, spread: 5, thL: 3, shL: -2, ftL: 0, ut: -31.3, hd: -28, uap: 11.6, uay: 35.5, uar: 0, lap: 118.8, lay: 17, hap: -39.5, hay: 0, har: 0 };
  const start = { el: 1.14, az: 3.7, ...start0 };
  const steps = { lt: 8, drop: 0.15, fz: 0.2, th: 8, sh: 8, ft: 10, spread: 3, thL: 3, shL: 3, ftL: 5, ut: 8, hd: 8, uap: 20, uay: 20, uar: 15, lap: 20, lay: 20, hap: 20, hay: 12, har: 12, el: 0.08, az: 0.1 };
  const f = x => { const p = Object.fromEntries(KEYS.map((k, i) => [k, x[i]])); return hers.reduce((a, h) => a + score(evalP(p, 2, h), p), 0); };
  let best = { x: KEYS.map(k => start[k]), f: Infinity }; best.f = f(best.x);
  console.log("start", best.f.toFixed(4));
  const rounds = +(process.argv[3] ?? 6), iters = +(process.argv[4] ?? 1500);
  for (let r = 0; r < rounds; r++) {
    const sc = 1.5 / (1 + r * 0.3);
    const kick = best.x.map((v, i) => v + (Math.random() - 0.5) * steps[KEYS[i]] * sc);
    const res = nm(f, kick, KEYS.map(k => steps[k] * sc * (1 + Math.random())), iters);
    if (res.f < best.f) best = res;
    console.log("round", r, best.f.toFixed(5), JSON.stringify(Object.fromEntries(KEYS.map((k, i) => [k, +best.x[i].toFixed(2)]))));
  }
  const p = Object.fromEntries(KEYS.map((k, i) => [k, best.x[i]]));
  writeFileSync(`best_${build}.json`, JSON.stringify(p));
  for (const h of hers) { const m = evalP(p, 1, h); score(m, p, true);
  console.log(JSON.stringify(m, (k, v) => typeof v === "number" ? +v.toFixed(3) : v)); }
}
