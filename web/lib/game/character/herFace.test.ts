import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { chartUv, facedHead, fitChart, headSurface, radiusAt } from "./herFace";
import { herFaceFit, HER_FACE } from "./herDress";
import { DEFAULT_LOOK, FACE, faceLift } from "./look";
import { FaceAnimator } from "./face";

/** A head: a sphere of radius 0.25 about (0, 1.8, 0), its eyes 0.09 either side and a mouth below. */
const R = 0.25, C = new THREE.Vector3(0, 1.8, 0);
const head = new THREE.SphereGeometry(R, 48, 32).translate(C.x, C.y, C.z);
const onSphere = (lat: number, lon: number) => new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)).multiplyScalar(R).add(C);
const eyeLat = -0.1, eyeLon = 0.4;
const markers = { eyeR: onSphere(eyeLat, -eyeLon), eyeL: onSphere(eyeLat, eyeLon), mouth: onSphere(-0.55, 0) };

describe("her face canvas chart", () => {
  const s = headSurface(head, C, 31, 60), fit = fitChart(s, markers, FACE.anchors);

  it("measures the head's surface all round", () => {
    for (const [lat, lon] of [[0, 0], [0.5, 2], [-0.4, -2.5]]) expect(radiusAt(s, lat, lon)).toBeCloseTo(R, 2);
  });

  it("puts today's eye anchors on the eye markers", () => {
    const [ur, wr] = chartUv(s, fit, markers.eyeR), [ul, wl] = chartUv(s, fit, markers.eyeL);
    expect(ur).toBeCloseTo(FACE.anchors.eye[0], 3);
    expect(ul).toBeCloseTo(FACE.anchors.eye_left[0], 3);
    expect(wr).toBeCloseTo(FACE.anchors.eye[1], 3);
    expect(wl).toBeCloseTo(FACE.anchors.eye[1], 3);
  });

  it("uses one scale across and down (arc lengths: no stretch)", () => {
    // On a sphere, a step along the meridian from the eye line and the same arc along the equator cover the same canvas.
    const step = 0.2, [, w0] = chartUv(s, fit, onSphere(0, 0)), [, w1] = chartUv(s, fit, onSphere(-step, 0));
    const [u0] = chartUv(s, fit, onSphere(0, 0)), [u1] = chartUv(s, fit, onSphere(0, step));
    expect(w1 - w0).toBeCloseTo(u1 - u0, 2);
    expect(u1 - u0).toBeCloseTo((step * R) / fit.metres, 2);
  });

  it("draws nothing on triangles that wrap round the back", () => {
    const { geometry } = facedHead(head, markers, FACE.anchors);
    const uv = geometry.getAttribute("uv"), pos = geometry.getAttribute("position");
    let back = 0;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), w = uv.getY(i), z = pos.getZ(i) - C.z;
      if (z < -0.05) { back++; expect(u < 0 || u > 1 || w < 0 || w > 1).toBe(true); }
    }
    expect(back).toBeGreaterThan(100);
    expect(geometry.getAttribute("position").count).toBe(uv.count);
  });
});

describe("her face fit", () => {
  it("grows a small eye style up to the cap", () => {
    expect(herFaceFit({ ...DEFAULT_LOOK, eyes: "F1.1" }).eyesSize).toBe(HER_FACE.eyes);
    expect(herFaceFit({ ...DEFAULT_LOOK, eyes: "dot" }).eyesSize).toBe(HER_FACE.eyes);
  });
  it("keeps a big eye style as it is, never shrinking one", () => {
    for (const eyes of ["teary", "swirl", "doll_lash", "focused"]) {
      const look = { ...DEFAULT_LOOK, eyes }, k = herFaceFit(look).eyesSize, [, , w, h] = FACE.layers.eyes.items[eyes].open;
      expect(k).toBeGreaterThanOrEqual(1);
      expect(k === 1 || (Math.max(w, h) / FACE.density) * faceLift(look).eyesSize * k <= HER_FACE.eyeMax + 1e-9).toBe(true);
    }
  });
  it("drops a mouth drawn high over its anchor, and sizes by the cells shown", () => {
    expect(herFaceFit({ ...DEFAULT_LOOK, mouth: "buck_tooth" }).mouthUp).toBeLessThan(0);
    expect(herFaceFit(DEFAULT_LOOK).mouthUp).toBe(0);
    expect(herFaceFit(DEFAULT_LOOK, { eyes: "swirl", mouth: "pill" })).toMatchObject({ eyesSize: 1, mouthUp: -HER_FACE.mouthDown.pill });
  });
  it("caps a pair drawn as one cell by its height", () => {
    const look = { ...DEFAULT_LOOK, eyes: "nervous" }, k = herFaceFit(look).eyesSize, [, , , h] = FACE.layers.eyes.items.nervous.open;
    expect(k).toBeCloseTo(Math.min(HER_FACE.eyes, Math.max(1, HER_FACE.eyeMax / ((h / FACE.density) * faceLift(look).eyesSize))), 6);
  });
  it("moves the eye styles David marked (page 1): close dots down, stare apart, the low ones up", () => {
    expect(herFaceFit({ ...DEFAULT_LOOK, eyes: "close_dots" }).eyesUp).toBeLessThan(0);
    expect(herFaceFit({ ...DEFAULT_LOOK, eyes: "stare" }).eyesApart).toBeGreaterThan(0);
    for (const eyes of ["mochi", "doll_lash", "offset", "tiny_dots"]) expect(herFaceFit({ ...DEFAULT_LOOK, eyes }).eyesUp).toBeGreaterThan(0);
    expect(herFaceFit(DEFAULT_LOOK)).toMatchObject({ eyesUp: 0, eyesApart: 0 });
    for (const v of Object.values(HER_FACE.eyeUp)) expect(Math.abs(v)).toBeLessThanOrEqual(0.15);
  });
});

describe("her face in motion (page 1: never another face)", () => {
  it("talks between the look's own mouth and hers, and keeps the look's face through any clip", () => {
    let r = 0;
    const anim = Object.assign(new FaceAnimator(() => (r = (r + 0.37) % 1)), { keep: true, talkCells: HER_FACE.talk });
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(anim.update(0.05, DEFAULT_LOOK, "Laugh", true).mouth);
    expect([...seen].sort()).toEqual([DEFAULT_LOOK.mouth, ...HER_FACE.talk].sort());
    const still = anim.update(0.05, DEFAULT_LOOK, "Sleep", false);
    expect([still.eyes, still.mouth]).toEqual([DEFAULT_LOOK.eyes, DEFAULT_LOOK.mouth]);
  });
});
