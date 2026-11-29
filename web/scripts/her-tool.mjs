// her-tool.mjs (cd web; node scripts/her-tool.mjs <clip> <tool glb> <grip x,y,z> [--fps 30] [--dump file.json]): a held
// tool's clearance from her body through a clip of her clip file, frame by frame. Her parts are skinned to one bone each;
// each is fitted with an ellipsoid in its bone's frame, and every vertex of the tool (at the hand socket, the socket's
// scale 1.3 x 1.7, the grip as three.js Euler XYZ: Character.tsx HELD_GRIPS) is tested against them. Prints each frame
// where the tool comes within `--near` (studs, default 0.05) of a part or inside it, then the closest per part.
// --dump writes her and the tool as triangles per frame (Roblox axes, studs) for a render.
import fs from "fs"; import * as THREE from "three";
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const fps = +(opt("--fps") ?? 30), dump = opt("--dump"), near = +(opt("--near") ?? 0.05), file = opt("--glb") ?? "../art/characters/r15/out/r15_dl_girl_g15_h115_clips.glb";
const [clip, toolUrl, gripS] = args;
const STUD = 0.33693, SOCKET = 1.3 * 1.7;
const glb = f => { const b = fs.readFileSync(f), len = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + len).toString()), bin = 20 + len + 8;
  const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], o = b.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0);
    const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType], e = T.BYTES_PER_ELEMENT;
    const stride = v.byteStride ?? n * e, d = new T(a.count * n);
    for (let k = 0; k < a.count; k++) d.set(new T(b.buffer.slice(o + k * stride, o + k * stride + n * e)), k * n);
    return { n, d }; };
  return { j, acc }; };
const H = glb(file), j = H.j;
const an = j.animations.find(a => a.name === clip);
if (!an) throw new Error(`no clip ${clip}`);
const tr = {};
let len = 0;
for (const ch of an.channels) { const s = an.samplers[ch.sampler], T = H.acc(s.input).d; len = Math.max(len, T[T.length - 1]); (tr[ch.target.node] ??= {})[ch.target.path] = { T, O: H.acc(s.output) }; }
const sample = (x, t, n) => { let k = 0; while (k < x.T.length - 1 && x.T[k + 1] <= t) k++;
  const k2 = Math.min(k + 1, x.T.length - 1), u = k2 === k ? 0 : Math.min(1, Math.max(0, (t - x.T[k]) / (x.T[k2] - x.T[k])));
  if (n === 4) return new THREE.Quaternion().fromArray(x.O.d, k * 4).slerp(new THREE.Quaternion().fromArray(x.O.d, k2 * 4), u);
  return new THREE.Vector3().fromArray(x.O.d, k * 3).lerp(new THREE.Vector3().fromArray(x.O.d, k2 * 3), u); };
const parent = {}; j.nodes.forEach((n, i) => (n.children ?? []).forEach(c => (parent[c] = i)));
const idx = name => j.nodes.findIndex(n => n.name === name);
function world(i, t, memo) {
  if (memo[i]) return memo[i];
  const n = j.nodes[i], q = tr[i]?.rotation ? sample(tr[i].rotation, t, 4) : new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1]));
  const p = tr[i]?.translation ? sample(tr[i].translation, t, 3) : new THREE.Vector3(...(n.translation ?? [0, 0, 0]));
  const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
  return (memo[i] = parent[i] === undefined ? m : world(parent[i], t, memo).clone().multiply(m));
}
// Her parts: each mesh's vertices with its bone (the joint of the largest weight), in bind space.
const skin = j.skins[0], ibm = H.acc(skin.inverseBindMatrices).d;
const IBM = skin.joints.map((_, k) => new THREE.Matrix4().fromArray(ibm, k * 16));
const parts = [];
for (const node of j.nodes) {
  if (node.mesh === undefined || !node.name.endsWith("_Geo")) continue;
  const pr = j.meshes[node.mesh].primitives[0], P = H.acc(pr.attributes.POSITION).d, J = H.acc(pr.attributes.JOINTS_0).d, W = H.acc(pr.attributes.WEIGHTS_0).d;
  let best = 0; for (let k = 1; k < 4; k++) if (W[k] > W[best]) best = k;
  const jk = J[best], bone = skin.joints[jk];
  const loc = []; for (let v = 0; v < P.length; v += 3) loc.push(new THREE.Vector3(P[v], P[v + 1], P[v + 2]).applyMatrix4(IBM[jk]));
  const box = new THREE.Box3().setFromPoints(loc), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  parts.push({ name: node.name.replace("_Geo", ""), bone, loc, c, r, idx: Array.from(H.acc(pr.indices).d) });
}
// The tool.
const Tl = glb(toolUrl), tool = [];
for (const node of Tl.j.nodes) {
  if (node.mesh === undefined) continue;
  for (const pr of Tl.j.meshes[node.mesh].primitives) {
    const P = Tl.acc(pr.attributes.POSITION).d, mat = Tl.j.materials?.[pr.material]?.name ?? "";
    const pts = []; for (let v = 0; v < P.length; v += 3) pts.push(new THREE.Vector3(P[v], P[v + 1], P[v + 2]));
    tool.push({ mat, pts, idx: pr.indices !== undefined ? Array.from(Tl.acc(pr.indices).d) : pts.map((_, k) => k) });
  }
}
const grip = new THREE.Quaternion().setFromEuler(new THREE.Euler(...gripS.split(",").map(Number), "XYZ"));
const sock = idx("Socket_R_Hand"), root = idx("LowerTorso");
const rb = v => [-v.x / STUD, v.y / STUD, -v.z / STUD];
const worst = {}, frames = [];
const n = Math.round(len * fps);
for (let f = 0; f <= n; f++) {
  const t = Math.min(len, f / fps), memo = {};
  const S = world(sock, t, memo).clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(), grip, new THREE.Vector3(SOCKET, SOCKET, SOCKET)));
  const tw = tool.map(p => p.pts.map(v => v.clone().applyMatrix4(S)));
  const hits = [];
  for (const pt of parts) {
    if (pt.name.includes("Hand")) continue; // the fists hold it
    const inv = world(pt.bone, t, memo).clone().invert();
    let m = Infinity;
    for (const ps of tw) for (const v of ps) {
      const l = v.clone().applyMatrix4(inv).sub(pt.c);
      const s = Math.sqrt((l.x / pt.r.x) ** 2 + (l.y / pt.r.y) ** 2 + (l.z / pt.r.z) ** 2);
      // Approximate distance outside (studs): the normalised radius over the ellipsoid's size along that way.
      const d = (s - 1) * l.length() / Math.max(s, 1e-6) / STUD;
      if (d < m) m = d;
    }
    if (!worst[pt.name] || m < worst[pt.name][0]) worst[pt.name] = [m, t];
    if (m < near) hits.push(`${pt.name} ${m < 0 ? "IN" : "near"} ${m.toFixed(2)}`);
  }
  const lo = Math.min(...tw.flat().map(v => v.y)) / STUD;
  if (hits.length) console.log(`${t.toFixed(3)}  ${hits.join("  ")}`);
  if (dump) {
    const body = parts.map(pt => { const W = world(pt.bone, t, memo); return { name: pt.name, v: pt.loc.map(v => rb(v.clone().applyMatrix4(W))), i: pt.idx }; });
    frames.push({ t, body, tool: tool.map((p, k) => ({ mat: p.mat, v: tw[k].map(rb), i: p.idx })), lo });
  }
}
console.log(`${clip} ${len.toFixed(2)} s, closest (studs; < 0 is inside):`, Object.entries(worst).sort((a, b) => a[1][0] - b[1][0]).slice(0, 6).map(([k, [d, t]]) => `${k} ${d.toFixed(2)}@${t.toFixed(2)}`).join("  "));
if (dump) fs.writeFileSync(dump, JSON.stringify(frames));
