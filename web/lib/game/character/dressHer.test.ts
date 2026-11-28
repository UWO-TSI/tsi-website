import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { carry, CLEAR, faceUvs, fromCyl, frame, radiusAt, radiusGrid, toCyl } from "./dressHer";

const tube = (r: number, h: number) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 8, true), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  m.position.y = h / 2;
  m.updateMatrixWorld(true);
  return m;
};

describe("dressHer", () => {
  it("round-trips a point through a part's cylinder", () => {
    const from = new THREE.Vector3(0.1, 0.2, 0.3), to = new THREE.Vector3(0.4, 1.1, 0.2), f = frame(from, to);
    const p = new THREE.Vector3(0.5, 0.6, 0.1), c = toCyl(p, from, f);
    expect(fromCyl(c.h, c.a, c.r, from, f).distanceTo(p)).toBeLessThan(1e-9);
  });

  it("measures a tube's skin all round", () => {
    const g = radiusGrid(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), [tube(0.1, 1)]);
    expect(radiusAt(g, 0.5, 1)).toBeCloseTo(0.1, 2);
    expect(radiusAt(g, 0.02, 5)).toBeCloseTo(0.1, 2);
  });

  it("carries a point the same way round and up, as far off her (thicker) skin, scaled", () => {
    const a = { from: new THREE.Vector3(0, 0, 0), to: new THREE.Vector3(0, 0.5, 0) }, b = { from: new THREE.Vector3(0, 0, 0), to: new THREE.Vector3(0, 1, 0) };
    const src = { ...a, radius: radiusGrid(a.from, a.to, [tube(0.1, 0.5)]) }, dst = { ...b, radius: radiusGrid(b.from, b.to, [tube(0.2, 1)]) };
    const q = carry(new THREE.Vector3(0.11, 0.25, 0), src, dst);
    expect(q.y).toBeCloseTo(0.5, 3);
    expect(q.x).toBeCloseTo(0.22, 2);
    expect(Math.abs(q.z)).toBeLessThan(1e-6);
    // inside today's skin still lands outside hers
    expect(Math.hypot(carry(new THREE.Vector3(0.05, 0.25, 0), src, dst).x, 0)).toBeCloseTo(0.2 + CLEAR, 3);
  });

  it("lays the face canvas on her markers and sends the back of the head off it", () => {
    const A = { eye: [0.25, 0.6], eye_left: [0.75, 0.6], eye_pair: [0.5, 0.6], mouth: [0.5, 0.9] };
    const m = { eyeR: new THREE.Vector3(-0.1, 1.8, 0.2), eyeL: new THREE.Vector3(0.1, 1.8, 0.2), mouth: new THREE.Vector3(0, 1.7, 0.21) };
    const pos = new THREE.BufferAttribute(new Float32Array([-0.1, 1.8, 0.2, 0, 1.7, 0.21, 0.02, 1.8, -0.2]), 3);
    const uv = faceUvs(pos, m, A);
    expect([uv[0], uv[1]]).toEqual([expect.closeTo(0.25, 6), expect.closeTo(0.6, 6)]);
    expect([uv[2], uv[3]]).toEqual([expect.closeTo(0.5, 6), expect.closeTo(0.9, 6)]);
    expect(uv[4]).toBeGreaterThan(5);
  });
});

describe("subdivide", () => {
  it("splits each triangle in four, sharing edge midpoints, averaging positions and keeping integer attributes", async () => {
    const { subdivide } = await import("./dressHer");
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0, 2, 2, 0]), 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array([1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0]), 4));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    const s = subdivide(g);
    expect(s.index!.count).toBe(24);
    expect(s.getAttribute("position").count).toBe(4 + 5);
    expect([s.getAttribute("position").getX(4), s.getAttribute("position").getY(4)]).toEqual([1, 0]);
    expect(s.getAttribute("skinIndex").getX(4)).toBe(1);
  });
});
