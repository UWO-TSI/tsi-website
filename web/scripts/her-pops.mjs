// her-pops.mjs (cd web; node scripts/her-pops.mjs [clip...]): the pop check for her clip file. Each clip sampled at
// 120 fps; for every bone the fastest turn (degrees in 1/60 s, through the whole chain) and where; a hand or foot
// that spins or jumps between frames shows here before it shows on a page.
import fs from "fs"; import * as THREE from "three";
const file = "../art/characters/r15/out/r15_dl_girl_g15_h115_clips.glb";
const b = fs.readFileSync(file); const len = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + len).toString());
const bin = 20 + len + 8;
const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], o = b.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0);
  return { n, d: new Float32Array(b.buffer.slice(o, o + a.count * n * 4)) }; };
const parent = {}; j.nodes.forEach((n, i) => (n.children ?? []).forEach(c => (parent[c] = i)));
const BONES = ["UpperTorso", "Head", "RightUpperArm", "RightLowerArm", "RightHand", "LeftUpperArm", "LeftLowerArm", "LeftHand", "RightLowerLeg", "RightFoot", "LeftLowerLeg", "LeftFoot"];
const want = process.argv.slice(2);
for (const an of j.animations) {
  if (want.length && !want.includes(an.name)) continue;
  const tr = {}; let end = 0;
  for (const ch of an.channels) { const s = an.samplers[ch.sampler], T = acc(s.input).d; end = Math.max(end, T[T.length - 1]); if (ch.target.path === "rotation") tr[ch.target.node] = { T, O: acc(s.output).d }; }
  const rot = (i, t) => { const x = tr[i]; const n = j.nodes[i];
    if (!x) return new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1]));
    let k = 0; while (k < x.T.length - 1 && x.T[k + 1] <= t) k++;
    const k2 = Math.min(k + 1, x.T.length - 1), u = k2 === k ? 0 : Math.min(1, (t - x.T[k]) / (x.T[k2] - x.T[k]));
    return new THREE.Quaternion().fromArray(x.O, k * 4).slerp(new THREE.Quaternion().fromArray(x.O, k2 * 4), u); };
  const world = (i, t) => parent[i] === undefined ? rot(i, t) : world(parent[i], t).multiply(rot(i, t));
  let worst = { a: 0 };
  for (const name of BONES) {
    const i = j.nodes.findIndex(n => n.name === name); if (i < 0) continue;
    let prev = world(i, 0);
    for (let t = 1 / 120; t <= end + 1e-6; t += 1 / 120) {
      const q = world(i, t), a = 2 * Math.acos(Math.min(1, Math.abs(prev.dot(q)))) * 180 / Math.PI * 2; // per 1/60 s
      if (a > worst.a) worst = { a, name, t };
      prev = q;
    }
  }
  console.log(`${an.name.padEnd(14)} ${end.toFixed(2)} s  fastest ${worst.a.toFixed(0).padStart(4)} deg/frame ${worst.name ?? ""} at ${worst.t?.toFixed(3) ?? ""}`);
}
