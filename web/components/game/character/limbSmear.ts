/**
 * The reference's 2D VFX smear frame, drawn in 3D: a white streak swept over each limb on the frames it whips through
 * (her sprint's swap). For each limb the sheet its chain of joints swept over the last few hundredths of a second,
 * opaque where the limb moved fast, with a ragged, brushy trailing edge. Rides with her body (added to its root).
 *
 * Two ways in: `update(dt, weight)` every frame, the streak gated by `weight` (her body passes the sprint clip's blend
 * weight, so it shows on the run's swaps); and `trigger(duration, dir, speed)` for a move that should streak whatever its
 * limbs do (a dash): for `duration` s every limb streaks, fading out, trailing back along `dir` (world, any length) as if
 * the body moved that way at `speed` m/s.
 */
import * as THREE from "three";

/**
 * span: seconds of history; samples: history length; slow/fast: a limb's tip speed (m/s) where the streak starts and is
 * full; stretch: how much longer than the path it swept the streak trails (a smear frame exaggerates the whip).
 */
export const SMEAR = { span: 0.09, samples: 7, slow: 5, fast: 10, stretch: 1.6 } as const;

/** The streak's alpha at `u` along it (0 oldest, 1 newest) and `v` along the limb (0 its root, 1 its tip). */
export function brushAlpha(u: number, v: number): number {
  const r = Math.floor(v * 31.999);
  const h = ((): number => { const x = Math.sin(r * 12.9898) * 43758.5453; return x - Math.floor(x); })();
  const s = 0.15 + 0.6 * h;
  return THREE.MathUtils.smoothstep(u, s - 0.08, s);
}

/** A limb tip's speed through `smearIntensity`: 0 below `SMEAR.slow`, 1 at `SMEAR.fast` and above. */
export const smearIntensity = (speed: number): number => THREE.MathUtils.smoothstep(speed, SMEAR.slow, SMEAR.fast);

/** A limb spec: its three chain bones (root, middle, end), and the bone that carries its tip (legs only; arms tip off the hand). */
const LIMBS: ReadonlyArray<{ chain: readonly [string, string, string]; toe?: string }> = [
  { chain: ["LeftUpperLeg", "LeftLowerLeg", "LeftFoot"], toe: "LeftToeBase" },
  { chain: ["RightUpperLeg", "RightLowerLeg", "RightFoot"], toe: "RightToeBase" },
  { chain: ["LeftUpperArm", "LeftLowerArm", "LeftHand"] },
  { chain: ["RightUpperArm", "RightLowerArm", "RightHand"] },
];
const J = 4; // chain points per sample: three joints and the tip

type Sample = { t: number; p: THREE.Vector3[] };
type Found = { chain: THREE.Object3D[]; toe: THREE.Object3D | null; history: Sample[] };

export class LimbSmear {
  private readonly mesh: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly brush: THREE.DataTexture;
  private readonly limbs: Found[] = [];
  private time = 0;
  /** A triggered streak: seconds left, its length, its trail (root space, units a second). */
  private burst = 0;
  private burstLen = 0;
  private readonly burstV = new THREE.Vector3();
  private readonly tmp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  constructor(private readonly root: THREE.Object3D) {
    for (const spec of LIMBS) {
      const chain = spec.chain.map(n => root.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o);
      const toe = spec.toe ? root.getObjectByName(spec.toe) : null;
      if (chain.length !== 3 || (spec.toe && !toe)) continue;
      this.limbs.push({ chain, toe: toe ?? null, history: [] });
    }
    const count = this.limbs.length * SMEAR.samples * J;
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 4), uv = new Float32Array(count * 2);
    const index: number[] = [];
    for (let l = 0; l < this.limbs.length; l++) {
      const base = l * SMEAR.samples * J;
      for (let i = 0; i < SMEAR.samples - 1; i++) for (let j = 0; j < J - 1; j++) {
        const a = base + i * J + j, b = a + 1, c = a + J, d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setIndex(index);
    this.geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
    this.geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.brush = new THREE.DataTexture(new Uint8Array(64 * 32 * 4), 64, 32, THREE.RGBAFormat, THREE.UnsignedByteType);
    const data = this.brush.image.data as Uint8Array;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
      const a = Math.round(brushAlpha(x / 63, y / 31) * 255), i = (y * 64 + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = data[i + 3] = a;
    }
    this.brush.minFilter = THREE.LinearFilter;
    this.brush.magFilter = THREE.LinearFilter;
    this.brush.needsUpdate = true;
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false,
      side: THREE.DoubleSide, alphaMap: this.brush, toneMapped: false });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    root.add(this.mesh);
  }

  /** Sample the limb chains now and rewrite the streak; `weight` is the sprint clip's blend weight. */
  /** Streak every limb for `duration` s, trailing back along `dir` (world) as if moving that way at `speed` m/s. */
  trigger(duration: number, dir?: THREE.Vector3, speed = 0) {
    this.burst = this.burstLen = Math.max(0, duration);
    this.root.updateWorldMatrix(true, false);
    const k = this.root.getWorldScale(this.tmp[5]).x || 1;
    if (dir && dir.lengthSq() > 0 && speed > 0) this.burstV.copy(dir).transformDirection(this.root.matrixWorld.clone().invert()).multiplyScalar(speed / k);
    else this.burstV.set(0, 0, 0);
  }

  update(dt: number, weight: number) {
    // React's dev double mount disposes it once and keeps the same instance: three uploads its buffers again on the next draw.
    if (!this.mesh.parent) this.root.add(this.mesh);
    this.time += dt;
    this.burst = Math.max(0, this.burst - dt);
    const boost = this.burstLen > 0 ? THREE.MathUtils.smoothstep(this.burst / this.burstLen, 0, 0.5) : 0, gate = Math.max(weight, boost);
    this.root.updateWorldMatrix(true, true);
    const k = this.root.getWorldScale(this.tmp[4]).x;
    const [w0, w1, w2, wt, , toe] = this.tmp;
    for (const limb of this.limbs) {
      limb.chain[0].getWorldPosition(w0);
      limb.chain[1].getWorldPosition(w1);
      limb.chain[2].getWorldPosition(w2);
      if (limb.toe) { limb.toe.getWorldPosition(toe); wt.copy(toe).sub(w2).multiplyScalar(0.6).add(toe); }
      else wt.copy(w2).sub(w1).multiplyScalar(0.6).add(w2);
      this.root.worldToLocal(w0); this.root.worldToLocal(w1); this.root.worldToLocal(w2); this.root.worldToLocal(wt);
      limb.history.push({ t: this.time, p: [w0.clone(), w1.clone(), w2.clone(), wt.clone()] });
      while (limb.history.length > 2 && limb.history[0].t < this.time - SMEAR.span) limb.history.shift();
      while (limb.history.length > SMEAR.samples) limb.history.shift();
    }
    const pos = this.geo.getAttribute("position") as THREE.BufferAttribute;
    const col = this.geo.getAttribute("color") as THREE.BufferAttribute;
    const uv = this.geo.getAttribute("uv") as THREE.BufferAttribute;
    let maxAlpha = 0;
    for (let l = 0; l < this.limbs.length; l++) {
      const h = this.limbs[l].history, n = h.length, base = l * SMEAR.samples * J;
      const inten = new Array<number>(n).fill(0);
      for (let i = 1; i < n; i++) {
        const d = h[i - 1].p[3].distanceTo(h[i].p[3]), dt = h[i].t - h[i - 1].t;
        inten[i] = smearIntensity(dt > 0 ? (d * k) / dt : 0);
      }
      if (n > 1) inten[0] = inten[1]; // the oldest sample has no speed of its own: it takes its neighbour's
      for (let i = 0; i < SMEAR.samples; i++) {
        const used = i < n, src = used ? h[i].p : h[n - 1].p, now = h[n - 1].p;
        const a = used ? Math.max(inten[i], boost) * gate * (0.5 + (0.5 * (i + 1)) / n) : 0; // older samples fade to half
        const back = used ? (this.time - h[i].t) * SMEAR.stretch : 0; // a trigger's trail: how far back this sample sits
        const u = used && n > 1 ? i / (n - 1) : used ? 1 : 0;
        if (a > maxAlpha) maxAlpha = a;
        for (let j = 0; j < J; j++) {
          const v = base + i * J + j;
          const q = SMEAR.stretch;
          pos.setXYZ(v, now[j].x + (src[j].x - now[j].x) * q - this.burstV.x * back, now[j].y + (src[j].y - now[j].y) * q - this.burstV.y * back,
            now[j].z + (src[j].z - now[j].z) * q - this.burstV.z * back);
          col.setXYZW(v, 1, 1, 1, a);
          uv.setXY(v, u, j / (J - 1));
        }
      }
    }
    pos.needsUpdate = true; col.needsUpdate = true; uv.needsUpdate = true;
    this.mesh.visible = maxAlpha > 0.01;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
    this.brush.dispose();
  }
}
