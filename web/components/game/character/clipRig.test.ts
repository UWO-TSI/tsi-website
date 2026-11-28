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

describe("ClipRig strides (her body, lane movement: the planted foot holds the ground)", () => {
  /** A Run clip whose bone x is its own playhead (0 to 1 over its 1 s). */
  function runRig() {
    const root = new THREE.Object3D(), bone = new THREE.Bone(), sock = new THREE.Object3D();
    bone.name = "Chest";
    root.add(bone);
    const run = new THREE.AnimationClip("Run", 1, [new THREE.NumberKeyframeTrack("Chest.position[x]", [0, 1], [0, 1])]);
    return { r: new ClipRig(root, [run], [bone], { R: sock, L: sock, Back: sock }), bone };
  }
  it("plays a gait at ground speed / its stride", () => {
    const { r, bone } = runRig();
    r.strides = { Run: 12 };
    r.animate(0.1, { speed: 6, yaw: 0, lift: 0, pose: null }, 2);
    expect(bone.position.x).toBeCloseTo(0.05, 3);
    r.animate(0.1, { speed: 12, yaw: 0, lift: 0, pose: null }, 2);
    expect(bone.position.x).toBeCloseTo(0.15, 3);
  });
  it("leaves today's body on clips.ts tempo", () => {
    const { r, bone } = runRig();
    r.animate(0.1, { speed: 6, yaw: 0, lift: 0, pose: null }, 2);
    expect(bone.position.x).toBeCloseTo(0.14, 3);
  });
});
