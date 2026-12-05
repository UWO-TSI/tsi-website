import { Document } from "@gltf-transform/core";
import { Euler, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { addClips, bake, ease, instances, readJoints, rigOf, sample, sequencesIn } from "./roblox-anim.mjs";

// Hand-written Studio files: a KeyframeSequence as "Save to File" writes it (.rbxmx).
type P = { name: string; cf?: number[]; style?: number; dir?: number; weight?: number; kids?: P[] };
const I = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
const N = ["X", "Y", "Z", "R00", "R01", "R02", "R10", "R11", "R12", "R20", "R21", "R22"];
const pose = (p: P): string => `<Item class="Pose" referent="RBX${Math.random().toString(36).slice(2)}"><Properties>
  <CoordinateFrame name="CFrame">${(p.cf ?? I).map((v, i) => `<${N[i]}>${v}</${N[i]}>`).join("")}</CoordinateFrame>
  <token name="EasingDirection">${p.dir ?? 0}</token><token name="EasingStyle">${p.style ?? 0}</token>
  <string name="Name">${p.name}</string><float name="Weight">${p.weight ?? 1}</float></Properties>${(p.kids ?? []).map(pose).join("")}</Item>`;
const file = (keys: { t: number; poses: P[] }[], name = "Test", loop = false) => `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" version="4">
<External>null</External><External>nil</External>
<Item class="KeyframeSequence" referent="RBX0"><Properties><bool name="Loop">${loop}</bool><string name="Name">${name}</string><token name="Priority">2</token></Properties>
${keys.map(k => `<Item class="Keyframe" referent="RBXk${k.t}"><Properties><string name="Name">Keyframe</string><float name="Time">${k.t}</float></Properties>${k.poses.map(pose).join("")}</Item>`).join("\n")}
</Item></roblox>`;
/** The Animation Editor's tree: every part nested under its parent's Pose, unkeyed ones at Weight 0. */
const tree = (leaf: Record<string, Partial<P>>) => {
  const n = (name: string, kids: P[] = []): P => ({ name, weight: leaf[name] ? 1 : 0, ...leaf[name], kids });
  return [n("HumanoidRootPart", [n("LowerTorso", [
    n("UpperTorso", [n("Head"), n("LeftUpperArm", [n("LeftLowerArm", [n("LeftHand")])]), n("RightUpperArm", [n("RightLowerArm", [n("RightHand")])])]),
    n("LeftUpperLeg", [n("LeftLowerLeg", [n("LeftFoot")])]), n("RightUpperLeg", [n("RightLowerLeg", [n("RightFoot")])])])])];
};
const rot = (x: number, y: number, z: number, order: "XYZ" | "YXZ" = "XYZ") => {   // a CFrame's row-major 3x3 from Euler degrees
  const e = new Euler(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180, order);
  const q = new Quaternion().setFromEuler(e);
  const { x: a, y: b, z: c, w: d } = q;
  return [1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d), 2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d),
    2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)];
};
const cf = (p: number[], r: number[]) => [...p, ...r];

// Our R15 rig as the GLB has it: unrotated joints, hips 0.7167 m up (2 studs at 0.35833 m a stud).
const PARENT: Record<string, string | null> = { Root: null, HumanoidRootNode: "Root", LowerTorso: "HumanoidRootNode", UpperTorso: "LowerTorso", Head: "UpperTorso",
  LeftUpperArm: "UpperTorso", LeftLowerArm: "LeftUpperArm", LeftHand: "LeftLowerArm", RightUpperArm: "UpperTorso", RightLowerArm: "RightUpperArm", RightHand: "RightLowerArm",
  LeftUpperLeg: "LowerTorso", LeftLowerLeg: "LeftUpperLeg", LeftFoot: "LeftLowerLeg", RightUpperLeg: "LowerTorso", RightLowerLeg: "RightUpperLeg", RightFoot: "RightLowerLeg" };
const HIP = 0.71667;
const RIG = { hip: HIP, bones: Object.fromEntries(Object.entries(PARENT).map(([n, parent]) => [n, { parent, t: n === "Root" ? [0, HIP, 0] : [0, 0.1, 0], q: [0, 0, 0, 1] }])) };
const qOf = (tr: { q: number[] }, i: number) => new Quaternion(...tr.q.slice(i * 4, i * 4 + 4));
const deg = (a: Quaternion, b: Quaternion) => a.angleTo(b) * 180 / Math.PI;

describe("roblox-anim: a single elbow bend", () => {
  const text = file([{ t: 0, poses: tree({ LeftLowerArm: {} }) }, { t: 1, poses: tree({ LeftLowerArm: { name: "LeftLowerArm", cf: cf([0, 0, 0], rot(90, 0, 0)) } }) }], "Elbow");
  const { sequences } = sequencesIn(text);
  const clip = bake(sequences[0], RIG);
  it("keys only the elbow, over the sequence's length", () => {
    expect(Object.keys(clip.tracks)).toEqual(["LeftLowerArm"]);
    expect(clip.duration).toBe(1);
    expect(clip.times.length).toBe(31);
  });
  it("bends 90 degrees about X, the half turn to glTF flipping the axis (Roblox faces -Z, we face +Z)", () => {
    const end = qOf(clip.tracks.LeftLowerArm, 30);
    expect(deg(end, new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)))).toBeLessThan(0.01);
    expect(deg(qOf(clip.tracks.LeftLowerArm, 15), new Quaternion().setFromEuler(new Euler(-Math.PI / 4, 0, 0)))).toBeLessThan(0.01);
  });
});

describe("roblox-anim: a nested pose tree", () => {
  const text = file([{ t: 0, poses: tree({ UpperTorso: { name: "UpperTorso", cf: cf([0, 0, 0], rot(0, 30, 0)) }, RightUpperArm: { name: "RightUpperArm", cf: cf([0, 0, 0], rot(0, 0, 80)) },
    RightHand: { name: "RightHand", cf: cf([0, 0, 0], rot(20, 0, 0)) } }) }]);
  const seq = sequencesIn(text).sequences[0];
  it("finds every keyed pose at its depth and skips the Weight 0 placeholders", () => {
    expect(Object.keys(seq.joints).sort()).toEqual(["RightHand", "RightUpperArm", "UpperTorso"]);
    expect(seq.parent.RightHand).toBe("RightLowerArm");
    expect(seq.parent.LowerTorso).toBe("HumanoidRootPart");
  });
  it("gives each bone its own pose locally (the parent's turn is inherited, not added)", () => {
    const clip = bake(seq, RIG);
    const g = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(-x * Math.PI / 180, y * Math.PI / 180, -z * Math.PI / 180));
    expect(deg(qOf(clip.tracks.UpperTorso, 0), g(0, 30, 0))).toBeLessThan(0.01);
    expect(deg(qOf(clip.tracks.RightUpperArm, 0), g(0, 0, 80))).toBeLessThan(0.01);
    expect(deg(qOf(clip.tracks.RightHand, 0), g(20, 0, 0))).toBeLessThan(0.01);
  });
  it("reads a rig saved with the animation: a rotated C0 turns the joint's frame", () => {
    const j = { RightUpperArm: { part0: "UpperTorso", c0: new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)), c1: new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)), c0p: [0, 0, 0] } };
    const clip = bake(seq, RIG, { joints: j });
    // Transform about Z in a frame turned 90 degrees about Y is a turn about the part's X; the half turn to glTF flips it.
    const want = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -80 * Math.PI / 180);
    expect(deg(qOf(clip.tracks.RightUpperArm, 0), want)).toBeLessThan(0.01);
  });
});

// Our bodies (Advanced R15, the kit README): the arms and head hang off Chest through Spine and the clavicle bones, so
// the Animation Editor's pose tree runs HumanoidRootPart/LowerTorso/UpperTorso/Spine/Chest/RightClavicle/RightUpperArm.
const ADV_PARENT: Record<string, string | null> = { ...PARENT, Spine: "UpperTorso", Chest: "Spine", Head: "Chest", LeftClavicle: "Chest", RightClavicle: "Chest",
  LeftUpperArm: "LeftClavicle", RightUpperArm: "RightClavicle" };
const ADV_RIG = { hip: HIP, bones: Object.fromEntries(Object.entries(ADV_PARENT).map(([n, parent]) => [n, { parent, t: n === "Root" ? [0, HIP, 0] : [0, 0.1, 0], q: [0, 0, 0, 1] }])) };
const advTree = (leaf: Record<string, Partial<P>>) => {
  const n = (name: string, kids: P[] = []): P => ({ name, weight: leaf[name] ? 1 : 0, ...leaf[name], kids });
  return [n("HumanoidRootPart", [n("LowerTorso", [
    n("UpperTorso", [n("Spine", [n("Chest", [n("Head"), n("LeftClavicle", [n("LeftUpperArm", [n("LeftLowerArm", [n("LeftHand")])])]),
      n("RightClavicle", [n("RightUpperArm", [n("RightLowerArm", [n("RightHand")])])])])])]),
    n("LeftUpperLeg", [n("LeftLowerLeg", [n("LeftFoot")])]), n("RightUpperLeg", [n("RightLowerLeg", [n("RightFoot")])])])])];
};
const g = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(-x * Math.PI / 180, y * Math.PI / 180, -z * Math.PI / 180));

describe("roblox-anim: our bodies' pose tree (Spine, Chest and the clavicles)", () => {
  const seq = sequencesIn(file([{ t: 0, poses: advTree({ UpperTorso: { name: "UpperTorso", cf: cf([0, 0, 0], rot(0, 30, 0)) },
    RightUpperArm: { name: "RightUpperArm", cf: cf([0, 0, 0], rot(0, 0, 80)) }, Head: { name: "Head", cf: cf([0, 0, 0], rot(-15, 0, 0)) } }) }])).sequences[0];
  it("reads the arm and head under the placeholder bones", () => {
    expect(Object.keys(seq.joints).sort()).toEqual(["Head", "RightUpperArm", "UpperTorso"]);
    expect([seq.parent.RightUpperArm, seq.parent.Head, seq.parent.Chest]).toEqual(["RightClavicle", "Chest", "Spine"]);
  });
  it("on our rig, the arm and head carry their own turns, the torso's inherited through the unkeyed bones", () => {
    const clip = bake(seq, ADV_RIG);
    expect(Object.keys(clip.tracks).sort()).toEqual(["Head", "RightUpperArm", "UpperTorso"]);
    expect(deg(qOf(clip.tracks.RightUpperArm, 0), g(0, 0, 80))).toBeLessThan(0.01);
    expect(deg(qOf(clip.tracks.Head, 0), g(-15, 0, 0))).toBeLessThan(0.01);
  });
  it("on a plain R15 rig without those bones, the arm still hangs off the torso (not off the world)", () => {
    const clip = bake(seq, RIG);
    expect(deg(qOf(clip.tracks.RightUpperArm, 0), g(0, 0, 80))).toBeLessThan(0.01);
    expect(deg(qOf(clip.tracks.Head, 0), g(-15, 0, 0))).toBeLessThan(0.01);
  });
});

describe("roblox-anim: an imported body's AnimationConstraint rig", () => {
  // The rig saved to file: the shoulder's Attachment0 on the RightClavicle bone under UpperTorso/Spine/Chest, its
  // Attachment1 on the arm, both turned 90 degrees about Y, and the bones' own frames.
  const R = (y: number) => rot(0, y, 0);
  const item = (cls: string, ref: string, name: string, extra = "", kids = "") => `<Item class="${cls}" referent="${ref}"><Properties><string name="Name">${name}</string>${extra}</Properties>${kids}</Item>`;
  const frame = (r: number[]) => `<CoordinateFrame name="CFrame">${[0, 0, 0, ...r].map((v, i) => `<${N[i]}>${v}</${N[i]}>`).join("")}</CoordinateFrame>`;
  const text = `<roblox version="4">${item("Model", "M", "Her", "",
    item("MeshPart", "UT", "UpperTorso", "", item("Bone", "SP", "Spine", frame(R(0)), item("Bone", "CH", "Chest", frame(R(0)), item("Bone", "RC", "RightClavicle", frame(R(20)),
      item("Attachment", "A0", "RightShoulderRigAttachment", frame(R(90)))))))
    + item("MeshPart", "RA", "RightUpperArm", "", item("Attachment", "A1", "RightShoulderRigAttachment", frame(R(90)))
      + item("AnimationConstraint", "AC", "RightShoulder", `<Ref name="Attachment0">A0</Ref><Ref name="Attachment1">A1</Ref>`)))}</roblox>`;
  const joints = readJoints(instances(text)) as Record<string, { part0: string; c0: Quaternion; c1: Quaternion; c0p: number[] }>;
  it("reads the constraint (off the clavicle bone) and each bone as joints", () => {
    expect(joints.RightUpperArm.part0).toBe("RightClavicle");
    expect([joints.Spine.part0, joints.Chest.part0, joints.RightClavicle.part0]).toEqual(["UpperTorso", "Spine", "Chest"]);
    expect(deg(joints.RightUpperArm.c0, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2))).toBeLessThan(0.01);
  });
  it("turns the arm's Transform by the attachment's and the bones' frames, as a Motor6D's C0 would", () => {
    const seq = sequencesIn(file([{ t: 0, poses: advTree({ RightUpperArm: { name: "RightUpperArm", cf: cf([0, 0, 0], rot(0, 0, 80)) } }) }])).sequences[0];
    const clip = bake(seq, ADV_RIG, { joints });
    // About Z in a frame turned 90 + 20 degrees about Y (the attachment on the clavicle bone), in glTF's half turn.
    const a = 110 * Math.PI / 180, want = new Quaternion().setFromAxisAngle(new Vector3(-Math.sin(a), 0, -Math.cos(a)), 80 * Math.PI / 180);
    expect(deg(qOf(clip.tracks.RightUpperArm, 0), want)).toBeLessThan(0.01);
  });
});

describe("roblox-anim: easing", () => {
  it("follows Roblox's pose directions, which are TweenService's reversed", () => {
    expect(ease(0.5, 0, 0)).toBeCloseTo(0.5);                 // Linear
    expect(ease(0.5, 5, 1)).toBeCloseTo(0.125);               // CubicV2 Out = TweenService Cubic In: slow start
    expect(ease(0.5, 5, 0)).toBeCloseTo(0.875);               // CubicV2 In = TweenService Out
    expect(ease(0.25, 3, 2)).toBeCloseTo(0.0625);             // Cubic InOut
    expect(ease(0.5, 1, 1)).toBe(0); expect(ease(0.5, 1, 0)).toBe(1);   // Constant
    for (const s of [2, 4]) for (const d of [0, 1, 2]) { expect(ease(0, s, d)).toBeCloseTo(0); expect(ease(1, s, d)).toBeCloseTo(1); }
    expect(Math.max(...[0.1, 0.2, 0.3].map(a => ease(a, 2, 0)))).toBeGreaterThan(1);   // Elastic In overshoots early (TweenService Out)
  });
  it("samples an eased bend to keyframes", () => {
    const text = file([{ t: 0, poses: tree({ Head: { name: "Head", style: 5, dir: 1 } }) }, { t: 2, poses: tree({ Head: { name: "Head", cf: cf([0, 0, 0], rot(0, 90, 0)) } }) }]);
    const seq = sequencesIn(text).sequences[0];
    const mid = sample(seq.joints.Head, 1).q;
    expect(deg(mid, new Quaternion())).toBeCloseTo(90 * 0.125, 3);
    const clip = bake(seq, RIG, { fps: 10 });
    expect(clip.times.length).toBe(21);
    expect(deg(qOf(clip.tracks.Head, 10), new Quaternion())).toBeCloseTo(11.25, 3);
  });
});

describe("roblox-anim: a root move", () => {
  const text = file([{ t: 0, poses: tree({ LowerTorso: {} }) }, { t: 1, poses: tree({ LowerTorso: { name: "LowerTorso", cf: cf([1, -0.5, -2], I) } }) }], "Step", true);
  const clip = bake(sequencesIn(text).sequences[0], RIG);
  const p = clip.tracks.LowerTorso.p!;
  it("moves the hips in metres: studs x our hip height over R15's (2 studs), forward is +Z", () => {
    const end = p.slice(-3);
    expect(end[0]).toBeCloseTo(0 - 1 * HIP / 2, 4);       // Roblox +X is the character's right: our -X
    expect(end[1]).toBeCloseTo(0.1 - 0.5 * HIP / 2, 4);
    expect(end[2]).toBeCloseTo(2 * HIP / 2, 4);
    expect(p.slice(0, 3)).toEqual([0, expect.closeTo(0.1, 5), 0]);
    expect(clip.loop).toBe(true);
  });
});

describe("roblox-anim: what it doesn't read", () => {
  it("names the fix for a binary .rbxm and for a curve animation", () => {
    expect(() => sequencesIn("<roblox!\u0089ÿ")).toThrow(/rbxmx/);
    expect(() => sequencesIn(`<roblox version="4"><Item class="CurveAnimation" referent="R1"><Properties><string name="Name">Wave</string></Properties></Item></roblox>`)).toThrow(/convert the curves to keyframes/);
  });
});

describe("roblox-anim: the glTF clip", () => {
  it("writes rotation and translation channels on the rig's bones", () => {
    const doc = new Document();
    const nodes: Record<string, ReturnType<Document["createNode"]>> = {};
    for (const [n, parent] of Object.entries(PARENT)) {
      nodes[n] = doc.createNode(n).setTranslation(n === "Root" ? [0, HIP, 0] : [0, 0.1, 0]);
      if (parent) nodes[parent].addChild(nodes[n]);
    }
    const skin = doc.createSkin("CharacterRig");
    Object.values(nodes).forEach(n => skin.addJoint(n));
    doc.createScene().addChild(nodes.Root);
    const rig = rigOf(doc);
    expect(rig.hip).toBeCloseTo(HIP + 0.1 + 0.1, 5);
    const text = file([{ t: 0, poses: tree({ LowerTorso: {}, LeftLowerArm: {} }) }, { t: 0.5, poses: tree({ LowerTorso: { name: "LowerTorso", cf: cf([0, 0, -1], I) }, LeftLowerArm: { name: "LeftLowerArm", cf: cf([0, 0, 0], rot(45, 0, 0)) } }) }], "Two");
    addClips(doc, [bake(sequencesIn(text).sequences[0], rig)]);
    const anim = doc.getRoot().listAnimations()[0];
    expect(anim.getName()).toBe("Two");
    expect(anim.listChannels().map(c => `${c.getTargetNode()!.getName()}.${c.getTargetPath()}`).sort()).toEqual(["LeftLowerArm.rotation", "LowerTorso.rotation", "LowerTorso.translation"]);
    expect(anim.listSamplers()[0].getInput()!.getArray()!.length).toBe(16);
  });
});
