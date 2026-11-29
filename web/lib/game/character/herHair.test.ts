import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { headSurface } from "./herFace";
import { carryGeometry, carryPoint, fitPoint, hatShell, headTransfer, remapLat, tuckUnderHat } from "./herHair";

/** Two heads: spheres of radius 0.2 at (0, 0.78, 0) (today's) and 0.25 at (0, 1.8, 0) (hers). */
const sphere = (r: number, y: number) => headSurface(new THREE.SphereGeometry(r, 48, 32).translate(0, y, 0), new THREE.Vector3(0, y, 0), 31, 60);
const src = sphere(0.2, 0.78), dst = sphere(0.25, 1.8);

describe("hair carried onto her head", () => {
  it("scales by the heads' size and keeps a strand's height over the scalp", () => {
    const t = headTransfer(src, dst, -0.25, -0.13);
    expect(t.k).toBeCloseTo(1.25, 2);
    // straight up: on today's scalp, then 2 cm over it
    expect(carryPoint(t, new THREE.Vector3(0, 0.98, 0)).y).toBeCloseTo(2.05, 2);
    expect(carryPoint(t, new THREE.Vector3(0, 1.0, 0)).y).toBeCloseTo(2.05 + 0.02 * 1.25, 2);
  });
  it("puts today's eye line on hers and keeps the crown and the base", () => {
    const t = { srcEye: -0.25, dstEye: -0.13 };
    expect(remapLat(t, -0.25)).toBeCloseTo(-0.13, 6);
    expect(remapLat(t, Math.PI / 2)).toBeCloseTo(Math.PI / 2, 6);
    expect(remapLat(t, -Math.PI / 2)).toBeCloseTo(-Math.PI / 2, 6);
    expect(remapLat(t, 0)).toBeGreaterThan(0);
  });
  it("eases long hair back and out only below the chin", () => {
    const fit = { back: 0.1, out: 0.06 };
    expect(fitPoint(new THREE.Vector3(0.2, 1.6, -0.1), fit, 1.53).toArray()).toEqual([0.2, 1.6, -0.1]);
    const low = fitPoint(new THREE.Vector3(0.2, 1.0, -0.1), fit, 1.53);
    expect(low.z).toBeCloseTo(-0.2, 6);
    expect(low.x).toBeCloseTo(0.26, 6);
  });
  it("tilts a piece back-up about the head's centre (glasses' arms over her ears)", () => {
    const c = new THREE.Vector3(0, 1.8, 0), fit = { tilt: 0.1 };
    const front = fitPoint(new THREE.Vector3(0, 1.8, 0.17), fit, 1.53, c), back = fitPoint(new THREE.Vector3(0, 1.8, -0.1), fit, 1.53, c);
    expect(front.y).toBeCloseTo(1.8 - 0.17 * Math.sin(0.1), 6);
    expect(back.y).toBeCloseTo(1.8 + 0.1 * Math.sin(0.1), 6);
    expect(front.distanceTo(c)).toBeCloseTo(0.17, 6);
    expect(fitPoint(new THREE.Vector3(0, 1.8, 0.17), fit, 1.53).toArray()).toEqual([0, 1.8, 0.17]);
  });
  it("hugs a piece onto her head and keeps it clear of it", () => {
    const t = headTransfer(src, dst, -0.25, -0.13);
    // 2 cm over today's scalp, straight ahead: half of its (scaled) height with hug 0.5
    expect(carryPoint(t, new THREE.Vector3(0, 0.78, 0.22), undefined, 0.5).z).toBeCloseTo(0.25 + 0.5 * 0.02 * 1.25, 2);
    // a point inside her head is pushed out to `clear` over it
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0.78, 0.19], 3));
    const out = carryGeometry(g, t, { z: -0.05, clear: 0.004 });
    expect(new THREE.Vector3().fromBufferAttribute(out.getAttribute("position"), 0).distanceTo(dst.centre)).toBeCloseTo(0.254, 2);
  });
  it("tucks hair beyond a hat's inner surface under it, and leaves hair where no hat is", () => {
    const c = new THREE.Vector3(0, 1.8, 0);
    // a cap: the upper half of a 0.27 m sphere
    const shell = hatShell(new THREE.SphereGeometry(0.27, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.8, 0), c, 31, 60);
    const hair = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 2.1, 0, 0, 1.6, 0.3], 3));
    tuckUnderHat(hair, shell);
    const p = hair.getAttribute("position");
    expect(new THREE.Vector3().fromBufferAttribute(p, 0).distanceTo(c)).toBeCloseTo(0.266, 2);
    expect(p.getY(1)).toBeCloseTo(1.6, 6);
  });
});
