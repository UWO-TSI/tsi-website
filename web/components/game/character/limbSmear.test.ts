import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BASE_TOP_SPEED, LimbSmear, PRE_LIFT, SMEAR, SMEAR_FULL_SPEED, SMEAR_LEAD, SWAP_PEAKS } from "./limbSmear";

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
  /** An arm whipped once (a swap), then `seconds` more of whipping, at her ground speed `speed`. */
  const whip = (smear: LimbSmear, upper: THREE.Object3D, speed: number, seconds: number, top = speed) => {
    smear.update(1 / 60, 1, speed, top);
    for (let t = 0; t < seconds; t += 1 / 60) { upper.rotation.x += 0.4; smear.update(1 / 60, 1, speed, top); }
  };
  const armWithTorso = () => {
    const r = armRoot();
    const limb = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); limb.name = "LeftUpperArm_Geo";
    const torso = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); torso.name = "UpperTorso_Geo";
    r.root.add(limb, torso);
    return { ...r, limb, torso };
  };
  it("at her base top speed a swap shows the pre-frame and the fringes, never the full smear frame (the 4th blur)", () => {
    expect(SMEAR_FULL_SPEED).toBeGreaterThan(BASE_TOP_SPEED);
    const { root, upper, flip, alphas, limb, torso } = armWithTorso();
    const own = torso.material;
    const smear = new LimbSmear(root);
    smear.update(1 / 60, 1, BASE_TOP_SPEED);
    upper.rotation.x += 0.4; smear.update(1 / 60, 1, BASE_TOP_SPEED);
    expect(alphas(flip()).max).toBeGreaterThan(0.9); // the pre-frame: the fringe in full, the limb drawn
    for (let t = 0; t < 3 * SMEAR.hold; t += 1 / 60) {
      upper.rotation.x += 0.4; smear.update(1 / 60, 1, BASE_TOP_SPEED + 4); // downhill past the cap: still locked
      expect(limb.visible).toBe(true);
      expect(torso.material).toBe(own);
    }
  });
  it("with her top speed raised, at that speed a swap shows the pre-frame, then one smear frame, then back", () => {
    const { root, upper, flip, alphas, limb, torso } = armWithTorso();
    const own = torso.material;
    const smear = new LimbSmear(root);
    const top = SMEAR_FULL_SPEED + 3;
    smear.update(1 / 60, 1, SMEAR_FULL_SPEED, top);
    upper.rotation.x += 0.4; smear.update(1 / 60, 1, SMEAR_FULL_SPEED, top);
    expect(limb.visible).toBe(true); // the pre-frame first
    for (let t = 1 / 60; t < SMEAR.hold + 1 / 60; t += 1 / 60) { upper.rotation.x += 0.4; smear.update(1 / 60, 1, SMEAR_FULL_SPEED, top); }
    expect(limb.visible).toBe(false); // the smear frame
    expect(alphas(flip()).max).toBeGreaterThan(0.5);
    whip(smear, upper, SMEAR_FULL_SPEED, SMEAR.hold, top);
    expect(limb.visible).toBe(true); // still whipping: a fringe, not a second smear frame
    expect(torso.material).toBe(own);
  });
  it("on the sprint clip's frames, leads each whip's peak: the pre-frame, then the full frame from SMEAR_LEAD before it (page 6)", () => {
    const stages = (top: number) => {
      const { root } = armRoot();
      const smear = new LimbSmear(root), out: Record<string, string> = {};
      for (let f = 0; f < 20; f += 0.05) { smear.update(1 / 600, 1, SMEAR_FULL_SPEED, top, f / 20); out[f.toFixed(2)] = smear.stage; }
      return out;
    };
    const win = SMEAR.hold * 30;
    for (const pk of SWAP_PEAKS) {
      const at = (d: number) => ((((pk - SMEAR_LEAD + d) % 20) + 20) % 20).toFixed(2);
      const raised = stages(SMEAR_FULL_SPEED), base = stages(BASE_TOP_SPEED);
      expect(raised[at(-win + 0.1)]).toBe("pre");
      expect(raised[at(0.1)]).toBe("full"); // the full frame covers the peak
      expect(raised[at(SMEAR_LEAD)]).toBe("full");
      expect(raised[at(win + 0.1)]).toBe("");
      expect(raised[at(-win - 0.1)]).toBe("");
      expect(base[at(-win + 0.1)]).toBe("pre");
      expect(base[at(0.1)]).toBe(""); // no full frame at her base top speed
    }
  });
  it("draws each piece in the limb's own colours: its upper part's and its lower part's (a skin tone, a sleeve)", () => {
    const { root, upper, flip } = armRoot();
    const sleeve = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x3355aa })); sleeve.name = "LeftUpperArm_Geo";
    const skin = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x5a3a28 })); skin.name = "LeftLowerArm_Geo";
    root.add(sleeve, skin);
    const smear = new LimbSmear(root);
    (skin.material as THREE.MeshBasicMaterial).color.set(0x2b1a12); // a later look's darker skin
    smear.update(1 / 60, 1);
    upper.rotation.x += 0.4; smear.update(1 / 60, 1);
    const g = flip().geometry, a = g.getAttribute("color") as THREE.BufferAttribute, b = g.getAttribute("colB") as THREE.BufferAttribute;
    const lit = [...Array(a.count).keys()].find(i => a.getW(i) > 0.5)!;
    expect(b.version).toBeGreaterThan(0); // sent to the GPU each frame, as the colour is
    const want = (hex: number) => new THREE.Color(hex).lerp(new THREE.Color(1, 1, 1), PRE_LIFT); // the pre-frame's, lifted
    expect([a.getX(lit), a.getY(lit), a.getZ(lit)]).toEqual([want(0x3355aa).r, want(0x3355aa).g, want(0x3355aa).b].map(v => expect.closeTo(v, 5)));
    expect([b.getX(lit), b.getY(lit), b.getZ(lit)]).toEqual([want(0x2b1a12).r, want(0x2b1a12).g, want(0x2b1a12).b].map(v => expect.closeTo(v, 5)));
  });
  it("keeps her torso, head and hair solid in their own materials through the smear frame (page 5)", () => {
    const { root, upper } = armRoot();
    const skin = new THREE.MeshBasicMaterial({ color: 0x884422 }), hairMat = new THREE.MeshBasicMaterial();
    const torso = new THREE.Mesh(new THREE.BufferGeometry(), skin); torso.name = "UpperTorso_Geo";
    const head = new THREE.Mesh(new THREE.BufferGeometry(), skin); head.name = "Head_Geo";
    const bone = new THREE.Bone(); bone.name = "Head";
    const hair = new THREE.Mesh(new THREE.BufferGeometry(), hairMat); bone.add(hair);
    root.add(torso, head, bone);
    const smear = new LimbSmear(root);
    whip(smear, upper, SMEAR_FULL_SPEED, SMEAR.hold + 1 / 60); // past the pre-frame, into the smear frame
    expect(torso.material).toBe(skin); expect(head.material).toBe(skin); expect(hair.material).toBe(hairMat);
    expect(torso.visible && head.visible && hair.visible).toBe(true);
  });
});
