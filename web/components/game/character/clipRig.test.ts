import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { crossfade, type CharacterMotion } from "@/lib/game/character/clips";
import { ClipRig } from "./Character";

/** A one-bone rig whose clips each hold the bone at their own x: the bone's x is the blend's weights. */
function rig() {
  const root = new THREE.Object3D(), bone = new THREE.Bone(), sock = new THREE.Object3D();
  bone.name = "Chest";
  root.add(bone);
  const clip = (name: string, x: number) => new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack("Chest.position[x]", [0, 1], [x, x])]);
  return { r: new ClipRig(root, [clip("Idle", 0), clip("Sit", 1), clip("Study", 3)], [bone], { R: sock, L: sock, Back: sock }), bone };
}
const smooth = (t: number) => t * t * (3 - 2 * t);
const still = (): CharacterMotion => ({ speed: 0, yaw: 0, lift: 0, pose: null });

describe("ClipRig eased fades (her body, lane body-2m: transitions that feed smooth)", () => {
  it("eases into the next clip on a smoothstep over its crossfade times fadeK", () => {
    const { r, bone } = rig(), m = still();
    r.fadeK = 2;
    r.animate(0.1, m, 2);
    expect(bone.position.x).toBeCloseTo(0);
    m.pose = "Sit";
    const d = crossfade("Idle", "Sit") * 2;
    r.animate(d / 4, m, 2);
    expect(bone.position.x).toBeCloseTo(smooth(0.25));
    r.animate(d / 4, m, 2);
    expect(bone.position.x).toBeCloseTo(0.5);
    r.animate(d, m, 2);
    expect(bone.position.x).toBeCloseTo(1);
  });
  it("blends on from where it was when the clip changes mid-fade (no pop), its weights summing to one", () => {
    const { r, bone } = rig(), m = still();
    r.fadeK = 2;
    r.animate(0.1, m, 2);
    m.pose = "Sit";
    r.animate(crossfade("Idle", "Sit"), m, 2); // half way: x 0.5
    const was = bone.position.x;
    m.pose = "Study";
    r.animate(1e-4, m, 2);
    expect(bone.position.x).toBeCloseTo(was, 2);
    r.animate(5, m, 2);
    expect(bone.position.x).toBeCloseTo(3);
  });
  it("leaves today's body on three's linear crossfade", () => {
    const { r, bone } = rig(), m = still();
    r.animate(0.1, m, 2);
    m.pose = "Sit";
    r.animate(crossfade("Idle", "Sit") / 4, m, 2);
    expect(bone.position.x).toBeCloseTo(0.25, 1);
  });
});

describe("ClipRig chains (her body, page 6: \"make sure stringing the animation looks good\")", () => {
  const q = (deg: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (deg * Math.PI) / 180);
  const arm = (name: string, len: number, degs: number[]) => new THREE.AnimationClip(name, len, [new THREE.QuaternionKeyframeTrack("RightUpperArm.quaternion",
    degs.map((_, i) => (i * len) / (degs.length - 1)), degs.flatMap(d => q(d).toArray()))]);
  /** The arm hangs at 0 in Idle; the shoulder carry holds it at 90; the dig leaves the carry, swings to 30 and comes back. */
  function rig() {
    const root = new THREE.Object3D(), bone = new THREE.Bone(), sock = new THREE.Object3D();
    bone.name = "RightUpperArm";
    root.add(bone);
    const r = new ClipRig(root, [arm("Idle", 1, [0, 0]), arm("HoldShoulder", 2, [90, 90]), arm("Dig", 2.6, [90, 90, 30, 90, 90])], [bone], { R: sock, L: sock, Back: sock });
    r.fadeK = 1.6;
    return { r, bone, m: { speed: 0, yaw: 0, lift: 0, pose: null, hold: "HoldShoulder" } as CharacterMotion };
  }
  const deg = (b: THREE.Bone) => (b.quaternion.angleTo(q(0)) * 180) / Math.PI;
  it("hands the carry into a one-shot and out of it with no dip toward the idle's arm", () => {
    const { r, bone, m } = rig();
    for (let i = 0; i < 30; i++) r.animate(1 / 60, m, 2);
    expect(deg(bone)).toBeCloseTo(90, 0);
    m.play = "Dig";
    let low = 90;
    for (let i = 0; i < 30; i++) { r.animate(1 / 60, m, 2); low = Math.min(low, deg(bone)); }
    expect(low).toBeGreaterThan(85); // the dig's first half second is the carry
    for (let i = 0; i < 160; i++) r.animate(1 / 60, m, 2); // to its end, and out into the idle with the carry
    low = 90;
    for (let i = 0; i < 40; i++) { r.animate(1 / 60, m, 2); low = Math.min(low, deg(bone)); }
    expect(low).toBeGreaterThan(85);
  });
  it("eases a one-shot asked for again mid-play into a fresh copy instead of jumping to its first frame", () => {
    const { r, bone, m } = rig();
    m.play = "Dig";
    for (let i = 0; i < 78; i++) r.animate(1 / 60, m, 2); // 1.3 s: the arm at 30
    const was = deg(bone);
    expect(was).toBeLessThan(40);
    m.play = "Dig";
    r.animate(1 / 60, m, 2);
    expect(Math.abs(deg(bone) - was)).toBeLessThan(3);
    for (let i = 0; i < 30; i++) r.animate(1 / 60, m, 2);
    expect(deg(bone)).toBeCloseTo(90, 0); // the new dig's opening carry
  });
});

describe("ClipRig tool chains (her body, page 6 round 3: \"if youre shoveling you should continue to shovel\")", () => {
  const q = (deg: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (deg * Math.PI) / 180);
  const arm = (name: string, len: number, degs: number[]) => new THREE.AnimationClip(name, len, [new THREE.QuaternionKeyframeTrack("RightUpperArm.quaternion",
    degs.map((_, i) => (i * len) / (degs.length - 1)), degs.flatMap(d => q(d).toArray()))]);
  const deg = (b: THREE.Bone) => (b.quaternion.angleTo(q(0)) * 180) / Math.PI;
  /** The carry holds the arm at 90; a dig leaves it and ends in the stance at 30; DigAgain works from 30 to 30; DigEnd goes from 30 back up to 90. */
  function rig(chains = true) {
    const root = new THREE.Object3D(), bone = new THREE.Bone(), sock = new THREE.Object3D();
    bone.name = "RightUpperArm";
    root.add(bone);
    const clips = [arm("Idle", 1, [0, 0]), arm("HoldShoulder", 2, [90, 90]), arm("Dig", 2.6, [90, 60, 30])];
    if (chains) clips.push(arm("DigAgain", 2.6, [30, 10, 30]), arm("DigEnd", 0.8, [30, 90]));
    const r = new ClipRig(root, clips, [bone], { R: sock, L: sock, Back: sock });
    if (chains) r.fadeK = 1.6;
    return { r, bone, m: { speed: 0, yaw: 0, lift: 0, pose: null, hold: "HoldShoulder" } as CharacterMotion };
  }
  const run = (r: ClipRig, m: CharacterMotion, s: number, each?: () => void) => { for (let i = 0; i < Math.round(s * 60); i++) { r.animate(1 / 60, m, 2); each?.(); } };
  it("goes from one dig straight into the next from her stance, never back up to the shoulder between", () => {
    const { r, bone, m } = rig();
    m.play = "Dig";
    run(r, m, 2.4);
    m.play = "Dig"; // asked for mid-dig: queued for the stance
    run(r, m, 0.2);
    let high = 0;
    run(r, m, 2.0, () => { high = Math.max(high, deg(bone)); });
    expect(r.current).toBe("DigAgain");
    expect(high).toBeLessThan(40);
  });
  it("puts the tool back on her shoulder once no other dig is asked for", () => {
    const { r, bone, m } = rig();
    m.play = "Dig";
    run(r, m, 2.7);
    expect(r.current).toBe("DigEnd");
    run(r, m, 1.2);
    expect(r.current).toBe("Idle");
    expect(deg(bone)).toBeCloseTo(90, 0);
  });
  it("goes on from the stance when the next dig comes just as the put-away begins", () => {
    const { r, m } = rig();
    m.play = "Dig";
    run(r, m, 2.7);
    expect(r.current).toBe("DigEnd");
    m.play = "Dig";
    run(r, m, 1 / 60);
    expect(r.current).toBe("DigAgain");
  });
  it("leaves a rig without the chain's clips (today's body) playing each dig whole", () => {
    const { r, m } = rig(false);
    m.play = "Dig";
    run(r, m, 2.8);
    expect(r.current).toBe("Idle");
  });
});
