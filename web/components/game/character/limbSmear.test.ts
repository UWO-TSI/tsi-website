import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LimbSmear, SMEAR } from "./limbSmear";

/** A root with one arm chain (LeftUpperArm, LeftLowerArm, LeftHand parented in a line, 0.3 apart on -y) and nothing else. */
function armRoot() {
  const root = new THREE.Object3D();
  const upper = new THREE.Bone(); upper.name = "LeftUpperArm";
  const lower = new THREE.Bone(); lower.name = "LeftLowerArm"; lower.position.set(0, -0.3, 0);
  const hand = new THREE.Bone(); hand.name = "LeftHand"; hand.position.set(0, -0.3, 0);
  upper.add(lower); lower.add(hand); root.add(upper);
  // the dash's crescents (`trigger`), and the sprint's flipbook (the target's smear on her: fringes and the smear frame)
  const by = (attr: string) => root.children.find(c => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).geometry.getAttribute(attr)) as THREE.Mesh;
  const mesh = () => by("side"), flip = () => by("corner");
  const alphas = (m: THREE.Mesh) => {
    const a = m.geometry.getAttribute("color") as THREE.BufferAttribute;
    let max = 0;
    for (let i = 0; i < a.count; i++) max = Math.max(max, a.getW(i));
    return { max, all: () => { for (let i = 0; i < a.count; i++) if (a.getW(i) !== 0) return false; return true; } };
  };
  return { root, upper, mesh, flip, alphas };
}

describe("LimbSmear (her sprint's smear frame, lane movement)", () => {
  it("skips missing limbs and gives a whipping arm the flipbook's fringe (the crescents stay the dash's)", () => {
    const { root, upper, mesh, flip, alphas } = armRoot();
    const smear = new LimbSmear(root);
    const m = flip();
    expect(mesh().visible).toBe(false);
    expect(m).toBeTruthy();
    for (let i = 0; i < 10; i++) { upper.rotation.x += 0.4; smear.update(1 / 60, 1); }
    expect(m.visible).toBe(true);
    expect(alphas(m).max).toBeGreaterThan(0.5);
  });
  it("fades to nothing once the arm holds still", () => {
    const { root, upper, flip, alphas } = armRoot();
    const smear = new LimbSmear(root);
    const m = flip();
    for (let i = 0; i < 10; i++) { upper.rotation.x += 0.4; smear.update(1 / 60, 1); }
    for (let i = 0; i < 10; i++) smear.update(1 / 60, 1);
    expect(alphas(m).all()).toBe(true);
    expect(m.visible).toBe(false);
  });
  it("is never visible at weight 0", () => {
    const { root, upper, mesh, flip } = armRoot();
    const smear = new LimbSmear(root);
    for (let i = 0; i < 10; i++) { upper.rotation.x += 0.4; smear.update(1 / 60, 0); }
    expect(mesh().visible).toBe(false);
    expect(flip().visible).toBe(false);
  });
  it("comes back after a dispose (React's dev double mount keeps the instance)", () => {
    const { root, upper, flip } = armRoot();
    const smear = new LimbSmear(root);
    const m = flip();
    smear.dispose();
    for (let i = 0; i < 10; i++) { upper.rotation.x += 0.4; smear.update(1 / 60, 1); }
    expect(m.parent).toBe(root);
    expect(m.visible).toBe(true);
  });
  it("streaks every limb on a trigger, trailing back along its direction, then fades", () => {
    const { root, mesh, alphas } = armRoot();
    const smear = new LimbSmear(root);
    const m = mesh();
    smear.update(1 / 60, 0);
    smear.trigger(0.2, new THREE.Vector3(0, 0, -1), 18);
    for (let i = 0; i < 4; i++) smear.update(1 / 60, 0);
    expect(m.visible).toBe(true);
    expect(alphas(m).max).toBeGreaterThan(0.5);
    const z = m.geometry.getAttribute("position") as THREE.BufferAttribute;
    let maxZ = -Infinity;
    for (let i = 0; i < z.count; i++) maxZ = Math.max(maxZ, z.getZ(i));
    expect(maxZ).toBeGreaterThan(0.3); // the oldest samples trail behind (+z) a dash toward -z
    for (let i = 0; i < 30; i++) smear.update(1 / 60, 0);
    expect(m.visible).toBe(false);
  });
  it("on the whip shows one smear frame: the moving limb hidden and the torso ghosted for `hold`, then back", () => {
    const { root, upper, flip, alphas } = armRoot();
    const limb = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); limb.name = "LeftUpperArm_Geo";
    const torso = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); torso.name = "UpperTorso_Geo";
    root.add(limb, torso);
    const own = torso.material;
    const smear = new LimbSmear(root);
    smear.update(1 / 60, 1);
    upper.rotation.x += 0.4; smear.update(1 / 60, 1);
    expect(limb.visible).toBe(false);
    expect((torso.material as THREE.Material).transparent).toBe(true);
    expect(alphas(flip()).max).toBeGreaterThan(0.5); // the target's smear frame drawn on her
    for (let t = 0; t < SMEAR.hold + 1 / 60; t += 1 / 60) { upper.rotation.x += 0.4; smear.update(1 / 60, 1); }
    expect(limb.visible).toBe(true); // still whipping: a fringe, not a second smear frame
    expect(torso.material).toBe(own);
  });
});
