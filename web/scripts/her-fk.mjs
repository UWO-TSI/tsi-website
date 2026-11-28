// her-fk.mjs (cd web; node scripts/her-fk.mjs <clip> <t,t,...> [glb]): where her hand sockets (the fists' grip points)
// and feet are at those times of a clip in her clip file, in her root's frame in Roblox's axes and studs (as
// art/roblox/kit/HerIK.luau's fk works): to check a solve landed where it was meant to.
import fs from "fs"; import * as THREE from "three";
const [clip, ts, file = "../art/characters/r15/out/r15_dl_girl_g15_h115_clips.glb"] = process.argv.slice(2);
const STUD = 0.33693;
const b = fs.readFileSync(file); const len = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + len).toString());
const bin = 20 + len + 8;
const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], o = b.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0);
  return { n, d: new Float32Array(b.buffer.slice(o, o + a.count * n * 4)) }; };
const an = j.animations.find(a => a.name === clip);
const tr = {};
for (const ch of an.channels) { const s = an.samplers[ch.sampler]; (tr[ch.target.node] ??= {})[ch.target.path] = { T: acc(s.input).d, O: acc(s.output) }; }
const sample = (x, t, n) => { let k = 0; while (k < x.T.length - 1 && x.T[k + 1] <= t) k++;
  const k2 = Math.min(k + 1, x.T.length - 1), u = k2 === k ? 0 : Math.min(1, (t - x.T[k]) / (x.T[k2] - x.T[k]));
  if (n === 4) return new THREE.Quaternion().fromArray(x.O.d, k * 4).slerp(new THREE.Quaternion().fromArray(x.O.d, k2 * 4), u);
  return new THREE.Vector3().fromArray(x.O.d, k * 3).lerp(new THREE.Vector3().fromArray(x.O.d, k2 * 3), u); };
const parent = {}; j.nodes.forEach((n, i) => (n.children ?? []).forEach(c => (parent[c] = i)));
const idx = name => j.nodes.findIndex(n => n.name === name);
const root = idx("LowerTorso");
function world(i, t) {
  const n = j.nodes[i], q = tr[i]?.rotation ? sample(tr[i].rotation, t, 4) : new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1]));
  const p = tr[i]?.translation ? sample(tr[i].translation, t, 3) : new THREE.Vector3(...(n.translation ?? [0, 0, 0]));
  const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1));
  if (i === root || parent[i] === undefined) return i === root ? new THREE.Matrix4().compose(p.clone().sub(new THREE.Vector3(...(n.translation ?? [0, 0, 0]))), q, new THREE.Vector3(1, 1, 1)) : m;
  return world(parent[i], t).multiply(m);
}
for (const t of ts.split(",").map(Number)) {
  const out = [];
  for (const n of ["Socket_R_Hand", "Socket_L_Hand", "RightFoot", "LeftFoot"]) {
    const v = new THREE.Vector3().setFromMatrixPosition(world(idx(n), t));
    out.push(`${n.replace("Socket_", "").replace("_Hand", "")} ${[-v.x / STUD, v.y / STUD, -v.z / STUD].map(x => x.toFixed(2)).join(",")}`);
  }
  // The tool's working end (shovel and pickaxe: -Y of the model) under a grip (three.js Euler XYZ), per GRIP env.
  if (process.env.GRIP) {
    const [gx, gy, gz, sgn] = process.env.GRIP.split(",").map(Number);
    const m = world(idx("Socket_R_Hand"), t), q = new THREE.Quaternion(); m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    const v = new THREE.Vector3(0, sgn, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(gx, gy, gz, "XYZ"))).applyQuaternion(q);
    out.push(`tool ${[-v.x, v.y, -v.z].map(x => x.toFixed(2)).join(",")}`);
  }
  console.log(clip, t, out.join("  "));
}
