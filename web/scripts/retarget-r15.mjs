/**
 * Today's clips (the 22-bone Mixamo rig, art/characters/base) onto the R15 rig (ledger row 336, lane body-r15 step 5).
 *
 *   node scripts/retarget-r15.mjs [--src ../art/characters/base/v8_clips.glb] [--rig ../art/characters/r15/out/r15_between.glb]
 *                                 [--out ../art/characters/r15/out/r15_clips.glb] [--only Idle,Walk,Run] [--report <file.json>]
 *
 * Each R15 bone takes its source bone's change in world rotation from the source's rest (the T-pose), on the R15 bone's
 * rest turned into that T-pose first (the arms hang at rest on R15: a quarter turn out to the side), so the timing and
 * every key stay as authored. Advanced R15 (David, round 2: the optional collarbones and toes) has a bone for every
 * Mixamo one but the neck: Spine, Spine1 and Spine2 go to UpperTorso, Spine and Chest, the shoulders to the clavicles,
 * the toes to ToeBase, Neck and Head into Head. The hips' move scales by the hip heights. FIX holds the hand fixes.
 * The source's sockets (Socket_R_Hand, Socket_L_Hand, Socket_Back) are added to the R15 rig (`sockets`), so what today's
 * body holds sits the same way in the R15 hand.
 */
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Quaternion, Vector3 } from "three";
import { addClips, rigOf } from "./roblox-anim.mjs";

const M = "mixamorig:";
/** R15 bone <- Mixamo bone whose world rotation it takes. */
export const MAP = {
  LowerTorso: "Hips", UpperTorso: "Spine", Spine: "Spine1", Chest: "Spine2", Head: "Head",
  LeftClavicle: "LeftShoulder", RightClavicle: "RightShoulder", LeftToeBase: "LeftToeBase", RightToeBase: "RightToeBase",
  LeftUpperArm: "LeftArm", LeftLowerArm: "LeftForeArm", LeftHand: "LeftHand",
  RightUpperArm: "RightArm", RightLowerArm: "RightForeArm", RightHand: "RightHand",
  LeftUpperLeg: "LeftUpLeg", LeftLowerLeg: "LeftLeg", LeftFoot: "LeftFoot",
  RightUpperLeg: "RightUpLeg", RightLowerLeg: "RightLeg", RightFoot: "RightFoot",
};
/** The bone whose rest direction decides the T-pose turn (the arm chain turns as one). */
const ALIGN = { LeftUpperArm: ["LeftArm", "LeftForeArm", "LeftUpperArm", "LeftLowerArm"], RightUpperArm: ["RightArm", "RightForeArm", "RightUpperArm", "RightLowerArm"] };
/**
 * Hand fixes, by clip: `bend` keeps that share of a bone's turn from rest (our rest is unrotated), `rootY` that share of
 * the hips' rise and fall. Run: the toy run's deep knees and hip drop read as a crouch on the long Rthro legs.
 */
export const FIX = { Run: { bend: { LeftLowerLeg: 0.72, RightLowerLeg: 0.72, LeftUpperLeg: 0.88, RightUpperLeg: 0.88 }, rootY: 0.45 } };
/**
 * The arms' hang (round 2b): today's toy body holds its arms 23 degrees out from its sides at rest (Idle, measured), to
 * clear its round middle; on the long Rthro bodies that reads as stiff, arms held out. An arm near its hang is turned
 * in about the forward axis toward HANG.to (its sideways angle scaled 6/23), the turn fading out as the arm rises, so a
 * reach, a wave or a raise keeps its pose.
 */
export const HANG = { from: 23.1, to: 6, until: 90 };
function hangTurn(side, sa, sb) {
  const d = sb.clone().sub(sa).normalize();
  const a = Math.atan2(Math.abs(d.x), Math.max(1e-6, -d.y)) * 180 / Math.PI;   // out to the side from straight down
  const k = (HANG.from - HANG.to) / HANG.from;
  const t = Math.min(1, Math.max(0, (a - HANG.from) / (HANG.until - HANG.from))), fade = 1 - t * t * (3 - 2 * t);
  const c = a <= HANG.from ? a * k : (HANG.from - HANG.to) * fade;
  return new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (side === "Left" ? -1 : 1) * c * Math.PI / 180);
}
const ALIGN_OF = { LeftLowerArm: "LeftUpperArm", LeftHand: "LeftUpperArm", RightLowerArm: "RightUpperArm", RightHand: "RightUpperArm", LeftUpperArm: "LeftUpperArm", RightUpperArm: "RightUpperArm" };

/** A node tree's rest: { name: { parent, t, q } } for every node under the skin's joints. */
function restOf(doc) {
  const joints = doc.getRoot().listSkins()[0].listJoints(), set = new Set(joints), out = {};
  for (const j of joints) {
    const parent = doc.getRoot().listNodes().find(n => n.listChildren().includes(j));
    out[j.getName()] = { parent: parent && set.has(parent) ? parent.getName() : null, t: j.getTranslation(), q: j.getRotation() };
  }
  return out;
}

/** World transforms from local ones (parents first). Returns { name: { q: Quaternion, p: Vector3 } }. */
function world(bones, local) {
  const W = {};
  const go = n => {
    if (W[n]) return W[n];
    const b = bones[n], l = local[n] ?? { t: b.t, q: b.q };
    const lq = new Quaternion(...l.q), lp = new Vector3(...l.t);
    if (!b.parent) return (W[n] = { q: lq, p: lp });
    const P = go(b.parent);
    return (W[n] = { q: P.q.clone().multiply(lq), p: lp.applyQuaternion(P.q).add(P.p) });
  };
  Object.keys(bones).forEach(go);
  return W;
}

/** A channel's value at time t (LINEAR or STEP), as an array. */
function at(ch, t) {
  const { times, values, size, step } = ch;
  let i = 0, j = times.length - 1;
  if (t <= times[0]) return values.slice(0, size);
  if (t >= times[j]) return values.slice(j * size, j * size + size);
  while (j - i > 1) { const k = (i + j) >> 1; if (times[k] <= t) i = k; else j = k; }
  const a = values.slice(i * size, i * size + size);
  if (step) return a;
  const b = values.slice(j * size, j * size + size), w = (t - times[i]) / (times[j] - times[i]);
  if (size === 4) { const qa = new Quaternion(...a), qb = new Quaternion(...b); return qa.slerp(qb, w).toArray(); }
  return a.map((v, k) => v + (b[k] - v) * w);
}

/** Every animation in a document as { name, times (union), channels: { node: { rotation?, translation? } } }. */
function clipsOf(doc) {
  return doc.getRoot().listAnimations().map(anim => {
    const channels = {}, times = new Set();
    for (const c of anim.listChannels()) {
      const s = c.getSampler(), path = c.getTargetPath();
      if (path !== "rotation" && path !== "translation") continue;
      const tm = Array.from(s.getInput().getArray());
      tm.forEach(x => times.add(Math.round(x * 1e5) / 1e5));
      (channels[c.getTargetNode().getName()] ??= {})[path] = { times: tm, values: Array.from(s.getOutput().getArray()), size: path === "rotation" ? 4 : 3, step: s.getInterpolation() === "STEP" };
    }
    return { name: anim.getName(), times: [...times].sort((a, b) => a - b), channels };
  });
}

const angle = (q, r) => q.angleTo(r) * 180 / Math.PI;

/** Retarget one source clip onto the R15 rig. Returns the baked clip and what the R15 rig can't carry. */
export function retarget(clip, src, dst) {
  const srcRestW = world(src.bones, {}), dstRestW = world(dst.bones, {});
  // The T-pose turn per arm: from the R15 arm's rest direction to the source arm's, about the shortest arc.
  const turn = {};
  for (const [key, [sa, sb, da, db]] of Object.entries(ALIGN)) {
    const sd = srcRestW[M + sb].p.clone().sub(srcRestW[M + sa].p).normalize();
    const dd = dstRestW[db].p.clone().sub(dstRestW[da].p).normalize();
    turn[key] = new Quaternion().setFromUnitVectors(dd, sd);
  }
  const hipScale = dstRestW.LowerTorso.p.y / srcRestW[M + "Hips"].p.y;
  const order = Object.keys(dst.bones);
  const tracks = Object.fromEntries(Object.keys(MAP).map(b => [b, { q: [], p: b === "LowerTorso" ? [] : null }]));
  let clavicle = 0, toes = 0;
  const fix = FIX[clip.name] ?? {};
    for (const t of clip.times) {
    const local = {};
    for (const [node, ch] of Object.entries(clip.channels)) {
      const b = src.bones[node]; if (!b) continue;
      local[node] = { t: ch.translation ? at(ch.translation, t) : b.t, q: ch.rotation ? at(ch.rotation, t) : b.q };
    }
    const S = world(src.bones, local);
    const W = {};
    for (const b of order) {
      const s = MAP[b];
      if (!s) { W[b] = dstRestW[b].q.clone(); continue; }
      const delta = S[M + s].q.clone().multiply(srcRestW[M + s].q.clone().invert());
      const posed = ALIGN_OF[b] ? turn[ALIGN_OF[b]].clone().multiply(dstRestW[b].q) : dstRestW[b].q.clone();
      W[b] = delta.multiply(posed);
    }
    for (const side of ["Left", "Right"]) {
      const q = hangTurn(side, S[M + side + "Arm"].p, S[M + side + "ForeArm"].p);
      for (const part of ["UpperArm", "LowerArm", "Hand"]) W[side + part] = q.clone().multiply(W[side + part]);
    }
    for (const b of Object.keys(MAP)) {
      const pr = dst.bones[b].parent;
      let l = W[pr].clone().invert().multiply(W[b]).normalize();
      if (fix.bend?.[b] !== undefined) l = new Quaternion().slerp(l, fix.bend[b]);
      tracks[b].q.push(l.x, l.y, l.z, l.w);
    }
    // the hips' move, scaled to R15's hip height, into LowerTorso's parent's frame
    const move = S[M + "Hips"].p.clone().sub(srcRestW[M + "Hips"].p).multiplyScalar(hipScale).applyQuaternion(W[dst.bones.LowerTorso.parent].clone().invert());
    tracks.LowerTorso.p.push(dst.bones.LowerTorso.t[0] + move.x, dst.bones.LowerTorso.t[1] + move.y * (fix.rootY ?? 1), dst.bones.LowerTorso.t[2] + move.z);
    for (const side of ["Left", "Right"]) {
      const sh = local[M + side + "Shoulder"];
      if (sh) clavicle = Math.max(clavicle, angle(new Quaternion(...sh.q), new Quaternion(...src.bones[M + side + "Shoulder"].q)));
      const toe = local[M + side + "ToeBase"];
      if (toe) toes = Math.max(toes, angle(new Quaternion(...toe.q), new Quaternion(...src.bones[M + side + "ToeBase"].q)));
    }
  }
  const t0 = clip.times[0];
  return { clip: { name: clip.name, times: clip.times.map(x => x - t0), duration: clip.times.at(-1) - t0, tracks }, lost: { clavicleDeg: +clavicle.toFixed(1), toeDeg: +toes.toFixed(1) } };
}

/** A mesh node's vertices at rest (the bodies are rigid parts bound at rest, so their bind space is the world). */
function restVerts(doc, name) {
  const node = doc.getRoot().listNodes().find(n => n.getName() === name);
  const a = node?.getMesh()?.listPrimitives()[0]?.getAttribute("POSITION");
  if (!a) return [];
  return Array.from({ length: a.getCount() }, (_, i) => new Vector3(...a.getElement(i, [])));
}
/**
 * The source's sockets on the R15 rig: a socket's world turn is the same as on the source in every frame. R15's bone
 * takes the source bone's change from rest on its own rest (turned into the T-pose for the arms), so the socket's
 * turn on it is that rest's inverse times the source bone's rest, times the socket's own. The hands' sockets sit at the
 * centre of R15's hand (its grip), the back's just behind the chest.
 */
export function sockets(srcDoc, src, dst, dstDoc) {
  const srcRestW = world(src.bones, {}), dstRestW = world(dst.bones, {});
  const parentOf = n => srcDoc.getRoot().listNodes().find(p => p.listChildren().includes(n));
  const out = [];
  for (const [name, bone, align] of [["Socket_R_Hand", "RightHand", "RightUpperArm"], ["Socket_L_Hand", "LeftHand", "LeftUpperArm"], ["Socket_Back", "Chest", null]]) {
    const s = srcDoc.getRoot().listNodes().find(n => n.getName() === name);
    if (!s || !dst.bones[bone]) continue;
    const sb = parentOf(s).getName();
    let turn = new Quaternion();
    if (align) {
      const [sa, sb2, da, db] = ALIGN[align];
      const sd = srcRestW[M + sb2].p.clone().sub(srcRestW[M + sa].p).normalize(), dd = dstRestW[db].p.clone().sub(dstRestW[da].p).normalize();
      turn = new Quaternion().setFromUnitVectors(dd, sd);
    }
    const T = turn.multiply(dstRestW[bone].q);
    const q = T.clone().invert().multiply(srcRestW[sb].q).multiply(new Quaternion(...s.getRotation())).normalize();
    const verts = restVerts(dstDoc, bone === "Chest" ? "UpperTorso_Geo" : `${bone}_Geo`), at = dstRestW[bone].p;
    let p = new Vector3();
    if (bone === "Chest") p.set(0, 0, Math.min(...verts.map(v => v.z)) - at.z - 0.02);
    else if (verts.length) p = verts.reduce((a, v) => a.add(v), new Vector3()).divideScalar(verts.length).sub(at);
    p.applyQuaternion(dstRestW[bone].q.clone().invert());
    out.push({ name, bone, t: p.toArray(), q: q.toArray() });
  }
  return out;
}

async function main(argv) {
  const here = dirname(fileURLToPath(import.meta.url)), art = resolve(here, "../../art/characters");
  const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const { NodeIO } = await import("@gltf-transform/core");
  const { ALL_EXTENSIONS } = await import("@gltf-transform/extensions");
  const { MeshoptDecoder, MeshoptEncoder } = await import("meshoptimizer");
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
  const srcDoc = await io.read(opt("--src", join(art, "base", "v8_clips.glb")));
  const dstDoc = await io.read(opt("--rig", join(art, "r15", "out", "r15_girl_preview.glb")));
  const only = opt("--only", "") ? new Set(opt("--only", "").split(",")) : null;
  const src = { bones: restOf(srcDoc) }, dst = { bones: rigOf(dstDoc).bones };
  const out = [], report = {};
  for (const clip of clipsOf(srcDoc)) {
    if (only && !only.has(clip.name)) continue;
    const { clip: c, lost } = retarget(clip, src, dst);
    out.push(c); report[clip.name] = { seconds: +c.duration.toFixed(3), frames: c.times.length, ...lost };
  }
  addClips(dstDoc, out);
  const nodes = new Map(dstDoc.getRoot().listNodes().map(n => [n.getName(), n]));
  for (const k of sockets(srcDoc, src, dst, dstDoc)) {
    nodes.get(k.name)?.dispose();
    nodes.get(k.bone).addChild(dstDoc.createNode(k.name).setTranslation(k.t).setRotation(k.q));
  }
  const outPath = opt("--out", join(art, "r15", "out", "r15_clips.glb"));
  await io.write(outPath, dstDoc);
  if (opt("--report", "")) writeFileSync(opt("--report", ""), JSON.stringify(report, null, 1));
  const shrugs = Object.entries(report).filter(([, r]) => r.clavicleDeg > 8).map(([n, r]) => `${n} ${r.clavicleDeg}`);
  const toes = Object.entries(report).filter(([, r]) => r.toeDeg > 8).map(([n, r]) => `${n} ${r.toeDeg}`);
  console.log(`retargeted ${out.length} clips to ${outPath}`);
  console.log(`collarbone turns carried by the clavicles (>8 deg): ${shrugs.length ? shrugs.join(", ") : "none"}`);
  console.log(`toe turns carried by ToeBase (>8 deg): ${toes.length ? toes.join(", ") : "none"}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
