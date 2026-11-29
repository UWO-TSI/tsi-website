// The loop's keys (breath, a head turn either way): her chest moves, so each arm is re-solved per key to keep its hand
// exactly where the base pose put it (centroid and orientation), then every frame is checked by check.mjs on the clip.
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { loadBoat } from "./boat.mjs"; import { loadHer, setPose, place, verts } from "./her.mjs";
const build = process.argv[2] ?? "girl", KX = -0.58, KZ = 0.55;
const her = await loadHer(`${build}_base.glb`, "cur.rbxmx");
const p = JSON.parse(readFileSync(process.argv[3] ?? `best_${build}.json`, "utf8"));
const ARM = ["uap", "uay", "uar", "lap", "lay", "hap", "hay", "har"];
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
function table(p, d = {}, arms = null) {
  const a = arms ?? { R: ARM.map(k => p[k]), L: ARM.map(k => p[k]) }, sg = [1, -1, -1, 1, -1, 1, -1, -1];
  const L = a.L.map((v, i) => v * sg[i]); const ut = d.ut ?? [0, 0, 0], hd = d.hd ?? [0, 0, 0];
  return {
    LowerTorso: [r1(p.lt), 0, 0, 0, r2(p.drop), r2(p.fz)],
    RightUpperLeg: [r1(p.th), 0, r1(p.spread)], RightLowerLeg: [r1(p.sh), 0, 0], RightFoot: [r1(p.ft), 0, 0],
    LeftUpperLeg: [r1(p.th + p.thL), 0, r1(-p.spread)], LeftLowerLeg: [r1(p.sh + p.shL), 0, 0], LeftFoot: [r1(p.ft + p.ftL), 0, 0],
    UpperTorso: [r1(p.ut + ut[0]), r1(ut[1]), r1(ut[2])], Head: [r1(p.hd + hd[0]), r1(hd[1]), r1(hd[2])],
    RightUpperArm: a.R.slice(0, 3).map(r1), LeftUpperArm: L.slice(0, 3).map(r1),
    RightLowerArm: [r1(a.R[3]), r1(a.R[4]), 0], LeftLowerArm: [r1(L[3]), r1(L[4]), 0],
    RightHand: a.R.slice(5).map(r1), LeftHand: L.slice(5).map(r1),
  };
}
const handState = side => { const vs = verts(her, side + "Hand", 4); return vs; };
const pose = t => { setPose(her, t); place(her, KX, KZ); };
pose(table(p)); const target = { L: handState("Left"), R: handState("Right") };
function nm(f, x0, step, iters) {
  const n = x0.length; let S = [x0.slice()]; for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += step; S.push(x); } let F = S.map(f);
  for (let it = 0; it < iters; it++) {
    const o = F.map((v, i) => i).sort((a, b) => F[a] - F[b]); S = o.map(i => S[i]); F = o.map(i => F[i]);
    const c = Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += S[i][j] / n;
    const pt = k => c.map((v, j) => v + k * (S[n][j] - v)); const xr = pt(-1), fr = f(xr);
    if (fr < F[0]) { const xe = pt(-2), fe = f(xe); if (fe < fr) { S[n] = xe; F[n] = fe; } else { S[n] = xr; F[n] = fr; } }
    else if (fr < F[n - 1]) { S[n] = xr; F[n] = fr; }
    else { const xc = pt(fr < F[n] ? -0.5 : 0.5), fc = f(xc); if (fc < Math.min(fr, F[n])) { S[n] = xc; F[n] = fc; } else for (let i = 1; i <= n; i++) { S[i] = S[i].map((v, j) => S[0][j] + 0.5 * (v - S[0][j])); F[i] = f(S[i]); } }
  }
  const i = F.indexOf(Math.min(...F)); return { x: S[i], f: F[i] };
}
// The keys: [time, chest delta (pitch, yaw, roll), head delta (pitch, yaw, roll)].
const KEYS = [[1.5, [0.8, 0, 0.8], [-1, 4, 2.5]], [3.0, [0.4, 0, 0], [2, 0, 0]], [4.5, [0.8, 0, -0.8], [-1, -4, -2.5]]];
const out = { base: table(p), keys: [] };
for (const [t, ut, hd] of KEYS) {
  const arms = { R: ARM.map(k => p[k]), L: ARM.map(k => p[k]) };
  for (const s of ["R", "L"]) {
    const side = s === "R" ? "Right" : "Left";
    const f = x => { const a = { ...arms, [s]: x }; pose(table(p, { ut, hd }, a)); const vs = handState(side); let e = 0; vs.forEach((v, i) => e += v.distanceToSquared(target[s][i])); return e / vs.length; };
    const r = nm(f, arms[s], 2, 600); arms[s] = r.x;
    console.log(t, side, "rms mm", (Math.sqrt(r.f) * 1000).toFixed(2));
  }
  out.keys.push([t, table(p, { ut, hd }, arms)]);
}
writeFileSync(`keys_${build}.json`, JSON.stringify(out));
