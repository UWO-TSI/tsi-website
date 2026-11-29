// hand-aim.mjs (cd web; node scripts/hand-aim.mjs ...) <clips.glb> <clip> <t,t,...>: the right hand's (and left's) rotation relative to the root, through the
// whole chain, as a Roblox-frame rotation matrix (the glTF half-turn about Y conjugated away), per time.
import fs from "fs"; import * as THREE from "three";
const [file, clip, ts] = process.argv.slice(2);
const b = fs.readFileSync(file); const len = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + len).toString());
const bin = 20 + len + 8;
const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], o = b.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0);
  return { n, d: new Float32Array(b.buffer.slice(o, o + a.count * n * 4)) }; };
const an = j.animations.find(a => a.name === clip);
const tracks = {};
for (const ch of an.channels) if (ch.target.path === "rotation") { const s = an.samplers[ch.sampler]; tracks[j.nodes[ch.target.node].name] = { T: acc(s.input).d, O: acc(s.output).d }; }
const at = (name, t) => { const tr = tracks[name]; if (!tr) return new THREE.Quaternion();
  let k = 0; while (k < tr.T.length - 1 && tr.T[k + 1] <= t) k++;
  const k2 = Math.min(k + 1, tr.T.length - 1), u = k2 === k ? 0 : Math.min(1, (t - tr.T[k]) / (tr.T[k2] - tr.T[k]));
  const q1 = new THREE.Quaternion().fromArray(tr.O, k * 4), q2 = new THREE.Quaternion().fromArray(tr.O, k2 * 4); return q1.slerp(q2, u); };
const C = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const chain = s => ["LowerTorso", "UpperTorso", "Spine", "Chest", s + "Clavicle", s + "UpperArm", s + "LowerArm", s + "Hand"];
for (const t of ts.split(",").map(Number)) {
  const out = [];
  for (const s of ["Right", "Left"]) {
    const q = new THREE.Quaternion(); for (const n of chain(s)) q.multiply(at(n, t));
    const r = C.clone().multiply(q).multiply(C.clone().invert());
    const m = new THREE.Matrix4().makeRotationFromQuaternion(r).elements; // column-major
    out.push(s[0] + " {" + [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]].map(x => x.toFixed(4)).join(", ") + "}");
  }
  console.log(clip, t, out.join("  "));
}
