/**
 * Roblox Studio animations -> our R15 clips (ledger row 338; specs/characters/roblox-animation.md).
 *
 *   node scripts/roblox-anim.mjs [<file.rbxmx | folder>] [--rig <body.glb>] [--out <clips.glb>] [--fps 30] [--hip <studs>]
 *
 * Reads every KeyframeSequence in an .rbxmx (Studio's "Save to File", XML) and writes each as a glTF animation on the
 * rig's bones, by part name (R15: our bones are named as Roblox's parts). A Pose.CFrame is the joint's Motor6D.Transform:
 *   Part1 = Part0 * C0 * Transform * C1^-1
 * so the joint frame's world rotation is Part0 * C0 * Transform, and our bone's is that, relative to the joint frame's at
 * rest, on the bone's rest rotation. If the file holds the rig too (right-click the model, Save to File), its Motor6Ds'
 * C0 and C1 are used; otherwise the joints are taken as Roblox's R15 has them, unrotated.
 * Roblox is Y up, the character facing -Z; glTF faces +Z: a half turn about Y. Positions (the Root joint's move) scale
 * by the body's metres a stud (its .json), or by our hip height over --hip studs for another rig. Easing is sampled to
 * keyframes at --fps.
 * Not read: .rbxm (binary: save as .rbxmx instead) and curve animations (CurveAnimation: an error says so).
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Matrix4, Quaternion, Vector3 } from "three";

// ---------------------------------------------------------------------------------------------- the XML
/** A small XML reader for Roblox's model format: elements with attributes, text and CDATA. */
export function parseXml(text) {
  const root = { tag: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(text))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.text += m[1];
    else if (m[6] !== undefined) top.text += decode(m[6]);
    else if (m[3]) {
      if (m[2]) { if (stack.length > 1) stack.pop(); continue; }
      const attrs = {};
      for (const a of m[4].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3]);
      const el = { tag: m[3], attrs, children: [], text: "" };
      top.children.push(el);
      if (!m[5]) stack.push(el);
    }
  }
  return root;
}
const decode = s => s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[\da-f]+);/gi, (_, e) => ({ lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" })[e.toLowerCase()]
  ?? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)));

/** A CFrame: position p and a row-major 3x3 r. */
function cframe(el) {
  const v = n => Number(el.children.find(c => c.tag === n)?.text ?? (n[1] === n[2] && n[0] === "R" ? 1 : 0));
  return { p: [v("X"), v("Y"), v("Z")], r: ["R00", "R01", "R02", "R10", "R11", "R12", "R20", "R21", "R22"].map(v) };
}

/** Roblox instances: { className, referent, props, children }. Properties are typed by their element. */
export function instances(text) {
  if (text.startsWith("<roblox!")) throw new Error("This is a binary .rbxm. In Studio, Save to File again and pick the XML type (.rbxmx).");
  const doc = parseXml(text);
  const roblox = doc.children.find(c => c.tag === "roblox");
  if (!roblox) throw new Error("Not a Roblox model file (no <roblox> element)");
  const item = el => {
    const props = {};
    for (const p of el.children.find(c => c.tag === "Properties")?.children ?? []) {
      const name = p.attrs.name;
      if (p.tag === "CoordinateFrame" || p.tag === "CFrame") props[name] = cframe(p);
      else if (["float", "double", "int", "int64", "token"].includes(p.tag)) props[name] = Number(p.text);
      else if (p.tag === "bool") props[name] = p.text.trim() === "true";
      else props[name] = p.text;
    }
    return { className: el.attrs.class, referent: el.attrs.referent, props, children: el.children.filter(c => c.tag === "Item").map(item) };
  };
  return roblox.children.filter(c => c.tag === "Item").map(item);
}
const walk = function* (list) { for (const i of list) { yield i; yield* walk(i.children); } };

// ---------------------------------------------------------------------------------------------- easing
export const STYLES = ["Linear", "Constant", "Elastic", "Cubic", "Bounce", "CubicV2"];
export const DIRECTIONS = ["In", "Out", "InOut"];
const bounceOut = t => t < 1 / 2.75 ? 7.5625 * t * t : t < 2 / 2.75 ? 7.5625 * (t -= 1.5 / 2.75) * t + 0.75
  : t < 2.5 / 2.75 ? 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375 : 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
const elasticOut = t => t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
/** TweenService's In curves (slow start); Out and InOut are built from them. */
const IN = { Linear: t => t, Cubic: t => t ** 3, CubicV2: t => t ** 3, Elastic: t => 1 - elasticOut(1 - t), Bounce: t => 1 - bounceOut(1 - t) };
/**
 * The eased fraction between a pose and the next of the same joint, by the earlier pose's style and direction.
 * Roblox's pose directions are "backwards from ... TweenService" (PoseEasingDirection docs): a pose's Out is
 * TweenService's In (slow start), its In is TweenService's Out. Cubic and CubicV2 both follow the docs (the Animation
 * Editor's preview); the engine's legacy Cubic reverses that at run time (a Roblox bug: re-key as CubicV2).
 * Constant holds the earlier pose (Out), jumps to the later at once (In), or switches half way (InOut).
 */
export function ease(alpha, style = 0, direction = 0) {
  const s = STYLES[style] ?? "Linear", d = DIRECTIONS[direction] ?? "In";
  if (s === "Constant") return d === "Out" ? 0 : d === "In" ? (alpha > 0 ? 1 : 0) : alpha < 0.5 ? 0 : 1;
  const f = IN[s];
  if (d === "Out") return f(alpha);
  if (d === "In") return 1 - f(1 - alpha);
  return alpha < 0.5 ? f(alpha * 2) / 2 : 1 - f((1 - alpha) * 2) / 2;
}

// ---------------------------------------------------------------------------------------------- keyframes
/**
 * A KeyframeSequence's keys per joint: { name, loop, duration, joints: { part: [{ t, p, q, style, dir }] }, parent }.
 * Poses with Weight 0 are the Animation Editor's placeholders (it nests every part's Pose under its parent's, keyed or
 * not) and are skipped. q is Roblox's rotation as a quaternion [x, y, z, w], p its position (studs).
 */
export function readSequence(seq) {
  /** @type {Record<string, { t: number, p: number[], q: number[], style: number, dir: number }[]>} */
  const joints = {};
  /** @type {Record<string, string>} */
  const parent = {};
  let duration = 0;
  for (const kf of seq.children.filter(c => c.className === "Keyframe")) {
    const t = kf.props.Time ?? 0;
    duration = Math.max(duration, t);
    const visit = (pose, up) => {
      const name = pose.props.Name;
      if (up) parent[name] = up;
      if ((pose.props.Weight ?? 1) > 0 && pose.props.CFrame) {
        const { p, r } = pose.props.CFrame;
        const m = new Matrix4().set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1);
        const q = new Quaternion().setFromRotationMatrix(m);
        (joints[name] ??= []).push({ t, p, q: [q.x, q.y, q.z, q.w], style: pose.props.EasingStyle ?? 0, dir: pose.props.EasingDirection ?? 0 });
      }
      for (const c of pose.children.filter(c => c.className === "Pose")) visit(c, name);
    };
    for (const pose of kf.children.filter(c => c.className === "Pose")) visit(pose, null);
  }
  for (const k of Object.values(joints)) k.sort((a, b) => a.t - b.t);
  return { name: seq.props.Name || "Animation", loop: !!seq.props.Loop, duration, joints, parent };
}

/** One joint's Transform at time t (Roblox space): { p: Vector3, q: Quaternion }. */
export function sample(keys, t) {
  if (!keys?.length) return { p: new Vector3(), q: new Quaternion() };
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1];
  const qa = new Quaternion(...a.q), pa = new Vector3(...a.p);
  if (!b || t <= a.t) return { p: pa, q: qa };
  const w = ease((t - a.t) / (b.t - a.t), a.style, a.dir);
  const qb = new Quaternion(...b.q);
  if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
  return { p: pa.lerp(new Vector3(...b.p), w), q: slerpUnclamped(qa, qb, w) };
}
/** Slerp that also extrapolates (an elastic ease overshoots past 1). */
function slerpUnclamped(a, b, w) {
  if (w >= 0 && w <= 1) return a.clone().slerp(b, w);
  const d = a.clone().invert().multiply(b);           // a^-1 b, raised to w
  const angle = 2 * Math.acos(Math.min(1, Math.abs(d.w)));
  if (angle < 1e-8) return a.clone();
  const axis = new Vector3(d.x, d.y, d.z).normalize().multiplyScalar(Math.sign(d.w) || 1);
  return a.clone().multiply(new Quaternion().setFromAxisAngle(axis, angle * w));
}

// ---------------------------------------------------------------------------------------------- the rig
/** Roblox -> glTF: a half turn about Y ((x, y, z) -> (-x, y, -z)). */
export const toGltfQ = q => new Quaternion(-q.x, q.y, -q.z, q.w);
export const toGltfV = v => new Vector3(-v.x, v.y, -v.z);

/**
 * The joints in a file (the rig saved with its animations): { part1Name: { part0, c0, c1 } } as rotations. A Motor6D
 * joins Part0 to Part1 by C0 and C1. An imported body's joints are AnimationConstraints (the kit README): Attachment0
 * hangs off Part0 or off a Bone under it (our bodies chain the arms and head through the Spine, Chest and clavicle
 * bones), Attachment1 off Part1, and each Bone is a joint of its own on its parent, by its CFrame.
 */
export function readJoints(list) {
  const byRef = new Map([...walk(list)].map(i => [i.referent, i]));
  const parent = new Map();
  const link = (l, up) => l.forEach(i => { parent.set(i, up); link(i.children, i); });
  link(list, null);
  const rot = c => new Quaternion().setFromRotationMatrix(new Matrix4().set(c.r[0], c.r[1], c.r[2], 0, c.r[3], c.r[4], c.r[5], 0, c.r[6], c.r[7], c.r[8], 0, 0, 0, 0, 1));
  const out = {};
  for (const i of walk(list)) {
    if (i.className === "Motor6D") {
      const p1 = byRef.get(i.props.Part1), p0 = byRef.get(i.props.Part0);
      if (p1 && p0) out[p1.props.Name] = { part0: p0.props.Name, c0: rot(i.props.C0), c1: rot(i.props.C1), c0p: i.props.C0.p };
    } else if (i.className === "AnimationConstraint") {
      const a0 = byRef.get(i.props.Attachment0), a1 = byRef.get(i.props.Attachment1);
      const p0 = a0 && parent.get(a0), p1 = a1 && parent.get(a1);
      if (p0 && p1) out[p1.props.Name] = { part0: p0.props.Name, c0: rot(a0.props.CFrame), c1: rot(a1.props.CFrame), c0p: a0.props.CFrame.p };
    } else if (i.className === "Bone" && parent.get(i)) {
      out[i.props.Name] = { part0: parent.get(i).props.Name, c0: rot(i.props.CFrame), c1: new Quaternion(), c0p: i.props.CFrame.p };
    }
  }
  return out;
}

/**
 * The clip on our rig: per bone, sampled local { t: times, q: [x,y,z,w...], p: [x,y,z...] | null }.
 * rig: { bones: { name: { parent, t: [x,y,z] rest translation, q: [x,y,z,w] rest rotation } }, hip: metres }
 * joints: readJoints output, or {} for R15's unrotated joints.
 */
export function bake(seq, rig, { joints = {}, fps = 30, hipStuds = 2.0, studM = 0 } = {}) {
  const scale = studM || rig.hip / hipStuds;   // metres a stud: our Studio rig's own, or by the hip heights (Studio's dummy)
  const n = Math.max(2, Math.round(seq.duration * fps) + 1);
  const times = Array.from({ length: n }, (_, i) => Math.min(seq.duration, i / fps));
  const names = Object.keys(rig.bones);
  const order = [];   // parents before children
  const add = b => { if (order.includes(b)) return; const p = rig.bones[b].parent; if (p && rig.bones[p]) add(p); order.push(b); };
  names.forEach(add);
  // Rest world rotations: ours, and the Roblox joint frames' (Part0 * C0 at rest).
  const restW = {}, jointRestW = {};
  const partR = (part, worldJ) => worldJ[part] ? worldJ[part].clone().multiply(joints[part]?.c1.clone().invert() ?? new Quaternion()) : new Quaternion();
  // The part a joint hangs off, on our rig: up the pose tree (or the saved joints) past any part or bone our rig lacks
  // (a plain 15-bone R15 under a clip keyed through Spine, Chest and the clavicles), so the parent's turn is never lost.
  const part0Of = b => {
    let p = joints[b]?.part0 ?? seq.parent[b];
    while (p && !rig.bones[p]) p = joints[p]?.part0 ?? seq.parent[p];
    return p ?? rig.bones[b].parent;
  };
  for (const b of order) {
    const pr = rig.bones[b].parent;
    restW[b] = (pr && restW[pr] ? restW[pr].clone() : new Quaternion()).multiply(new Quaternion(...rig.bones[b].q));
  }
  const robloxWorld = at => {   // each joint frame's world rotation (Roblox space), HumanoidRootPart fixed
    const J = {};
    for (const b of order) {
      const jt = joints[b], part0 = part0Of(b);
      const p0 = part0 && J[part0] ? partR(part0, J) : new Quaternion();
      J[b] = p0.multiply(jt ? jt.c0.clone() : new Quaternion()).multiply(at(b));
    }
    return J;
  };
  const rest = robloxWorld(() => new Quaternion());
  for (const b of order) jointRestW[b] = rest[b];
  const keyed = names.filter(b => seq.joints[b]);
  /** @type {Record<string, { q: number[], p: number[] | null }>} */
  const out = {};
  for (const b of keyed) out[b] = { q: [], p: seq.joints[b].some(k => k.p.some(x => Math.abs(x) > 1e-6)) ? [] : null };
  for (const t of times) {
    const s = Object.fromEntries(keyed.map(b => [b, sample(seq.joints[b], t)]));
    const J = robloxWorld(b => s[b]?.q.clone() ?? new Quaternion());
    const W = {};
    for (const b of order) {
      // our bone's world rotation: the joint frame's change from rest (in glTF), on the bone's rest rotation
      W[b] = toGltfQ(J[b].clone().multiply(jointRestW[b].clone().invert())).multiply(restW[b]);
    }
    for (const b of keyed) {
      const pr = rig.bones[b].parent;
      const local = (pr && W[pr] ? W[pr].clone().invert() : new Quaternion()).multiply(W[b]).normalize();
      out[b].q.push(local.x, local.y, local.z, local.w);
      if (out[b].p) {
        // the joint's move (Transform.p, in the C0 frame) in the world, then in the parent bone's frame, in metres
        const jt = joints[b], part0 = part0Of(b);
        const frame = (part0 && J[part0] ? partR(part0, J) : new Quaternion()).multiply(jt ? jt.c0.clone() : new Quaternion());
        const world = toGltfV(s[b].p.clone().applyQuaternion(frame)).multiplyScalar(scale);
        const local = world.applyQuaternion(pr && W[pr] ? W[pr].clone().invert() : new Quaternion());
        const r = rig.bones[b].t;
        out[b].p.push(r[0] + local.x, r[1] + local.y, r[2] + local.z);
      }
    }
  }
  return { name: seq.name, loop: seq.loop, duration: seq.duration, times, tracks: out };
}

/** Every KeyframeSequence in a file's text; a CurveAnimation is an error that says what to do. */
export function sequencesIn(text) {
  const list = instances(text);
  const all = [...walk(list)];
  const curves = all.filter(i => i.className === "CurveAnimation");
  const seqs = all.filter(i => i.className === "KeyframeSequence").map(readSequence);
  if (curves.length && !seqs.length) throw new Error(`Curve animation (${curves.map(c => c.props.Name).join(", ")}): the converter reads keyframes only. In the Animation Editor, use the "..." menu to convert the curves to keyframes, then Save to File again.`);
  if (!seqs.length) throw new Error("No KeyframeSequence in this file");
  return { sequences: seqs, joints: readJoints(list), curves: curves.map(c => c.props.Name) };
}

// ---------------------------------------------------------------------------------------------- the GLB
/** The rig from a GLB document: its joints' rest locals and the hip (Root bone) height. */
export function rigOf(doc) {
  const skin = doc.getRoot().listSkins()[0];
  if (!skin) throw new Error("The rig GLB has no skin");
  const joints = skin.listJoints();
  const set = new Set(joints);
  const bones = {};
  for (const j of joints) {
    const parent = doc.getRoot().listNodes().find(n => n.listChildren().includes(j));
    bones[j.getName()] = { parent: parent && set.has(parent) ? parent.getName() : null, t: j.getTranslation(), q: j.getRotation() };
  }
  const lower = joints.find(j => j.getName() === "LowerTorso");
  if (!lower) throw new Error("The rig is not R15 (no LowerTorso bone)");
  return { bones, hip: lower.getWorldTranslation()[1] };
}

/** Add baked clips to a GLB document as animations (replacing any of the same name). */
export function addClips(doc, clips) {
  const root = doc.getRoot(), buffer = root.listBuffers()[0] ?? doc.createBuffer();
  const nodes = new Map(root.listNodes().map(n => [n.getName(), n]));
  for (const clip of clips) {
    for (const a of root.listAnimations()) if (a.getName() === clip.name) a.dispose();
    const anim = doc.createAnimation(clip.name);
    const input = doc.createAccessor().setType("SCALAR").setArray(new Float32Array(clip.times)).setBuffer(buffer);
    for (const [bone, tr] of Object.entries(clip.tracks)) {
      const node = nodes.get(bone);
      if (!node) continue;
      for (const [path, values, type] of [["rotation", tr.q, "VEC4"], ["translation", tr.p, "VEC3"]]) {
        if (!values) continue;
        const out = doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
        const sampler = doc.createAnimationSampler().setInput(input).setOutput(out).setInterpolation("LINEAR");
        anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------- the command
async function main(argv) {
  const here = dirname(fileURLToPath(import.meta.url));
  const art = resolve(here, "../../art/characters/r15");
  const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const input = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--")) ?? join(art, "studio");
  const rigPath = opt("--rig", join(art, "out", "r15_girl_preview.glb"));
  const outPath = opt("--out", join(art, "out", "studio_clips.glb"));
  const fps = Number(opt("--fps", 30)), hipStuds = Number(opt("--hip", 2.0));
  // Animated on our own Studio rig (the body's .fbx), a stud is the body's own (its .json); --hip <studs> is for a rig of
  // another size, Studio's stock R15 dummy (hips 2 studs up).
  const info = rigPath.replace(/(_preview|_hd|_walk|_clips)?\.glb$/, ".json");
  const studM = !argv.includes("--hip") && existsSync(info) ? JSON.parse(readFileSync(info, "utf8")).stud_m : 0;
  const files = statSync(input).isDirectory() ? readdirSync(input).filter(f => /\.rbxmx?$/i.test(f)).map(f => join(input, f)) : [input];
  const { NodeIO } = await import("@gltf-transform/core");
  const { ALL_EXTENSIONS } = await import("@gltf-transform/extensions");
  const { MeshoptDecoder, MeshoptEncoder } = await import("meshoptimizer");
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
  const doc = await io.read(rigPath);
  const rig = rigOf(doc);
  const clips = [];
  // A file that is only the character (no animations) gives its joints to every animation beside it.
  let shared = {};
  for (const f of files.filter(f => extname(f).toLowerCase() === ".rbxmx")) {
    const text = readFileSync(f, "utf8");
    if (!/class="KeyframeSequence"/.test(text) && !/class="CurveAnimation"/.test(text)) shared = { ...shared, ...readJoints(instances(text)) };
  }
  for (const f of files) {
    if (extname(f).toLowerCase() === ".rbxm") { console.error(`${basename(f)}: binary .rbxm is not read. In Studio, Save to File as .rbxmx.`); continue; }
    const text = readFileSync(f, "utf8");
    if (!/class="KeyframeSequence"/.test(text) && !/class="CurveAnimation"/.test(text)) { console.log(`${basename(f)}: the character's joints (${Object.keys(shared).length})`); continue; }
    try {
      const found = sequencesIn(text);
      const { sequences, curves } = found;
      const joints = Object.keys(found.joints).length ? found.joints : shared;
      for (const seq of sequences) {
        const clip = bake(seq, rig, { joints, fps, hipStuds, studM });
        if (sequences.length === 1 && seq.name === "Animation") clip.name = basename(f, extname(f));
        clips.push(clip);
        const unknown = Object.keys(seq.joints).filter(j => !rig.bones[j] && j !== "HumanoidRootPart");
        console.log(`${basename(f)}: ${clip.name} ${clip.duration.toFixed(2)} s, ${Object.keys(clip.tracks).length} joints${seq.loop ? ", loops" : ""}${unknown.length ? `; not on our rig: ${unknown.join(", ")}` : ""}`);
      }
      if (curves.length) console.log(`${basename(f)}: skipped curve animations ${curves.join(", ")} (keyframes only)`);
    } catch (e) { console.error(`${basename(f)}: ${e.message}`); process.exitCode = 1; }
  }
  if (!clips.length) return;
  addClips(doc, clips);
  await io.write(outPath, doc);
  console.log(`wrote ${clips.length} clip(s) to ${outPath}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
