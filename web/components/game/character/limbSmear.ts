/**
 * The reference's 2D VFX smear frame, drawn in 3D (lane movement page 3; David: "the blur is not matched properly, look
 * at it frame from frame, find the best way to show the blur"). Read frame by frame (the target's swaps, frames 10 and
 * 19), the smear is one frame per step: the limbs are not drawn at all, and in their place hang thin white crescents,
 * several per limb, one for each point along it, each the arc that point swept through the swap, ragged at its trailing
 * end; the torso shows through faintly and the head stays solid. On the frame before and after (9 and 11, 18 and 20)
 * only the fast limb carries a short ragged fringe on its trailing edge.
 *
 * So here: when her limbs' fastest tip crosses `SMEAR.fast` (the swap's whip), for `SMEAR.hold` s the moving limbs are
 * hidden, the torso ghosted, and each limb drawn as `STRANDS` crescents over the last `SMEAR.span` s (`stretch` times
 * the path). Any other frame a limb moving faster than `SMEAR.slow` trails a short fringe (`SMEAR.fringe` s). The
 * crescents face the camera (billboarded in the vertex shader), so they read from the side and from behind.
 *
 * Two ways in: `update(dt, weight)` every frame, gated by `weight` (her body passes the sprint clip's blend weight); and
 * `trigger(duration, dir, speed)` for a move that should streak whatever its limbs do (a dash): for `duration` s every
 * limb streaks, fading out, trailing back along `dir` (world, any length) as if the body moved that way at `speed` m/s.
 * Neither changes for callers (lane movement-tech's dash calls `trigger`).
 */
import * as THREE from "three";

/**
 * span: seconds a smear frame's crescents cover; fringe: seconds a fringe covers; samples: points along each crescent;
 * slow/fast: a limb tip's speed (m/s) where a fringe starts and where the smear frame fires; hold: how long the smear
 * frame shows (one frame of the target's 30); stretch: how much longer than the path it swept a crescent trails; bow:
 * how far a crescent bows out from the limb's root joint, over its chord; reach: the longest a crescent runs (m).
 */
export const SMEAR = { span: 0.07, fringe: 0.04, samples: 10, slow: 5, fast: 10, hold: 0.04, stretch: 1.1, bow: 0.3, reach: 0.8 } as const;
/** Crescents per limb: at these points along its chain (0 its root joint, 1 the middle, 2 the end, 3 the tip). */
const STRANDS = [0.6, 1.25, 1.9, 2.7] as const;
/** A crescent's half-width (m) at its thickest, legs and arms; it tapers to a point at both ends. */
const HALF = { leg: 0.085, arm: 0.06 } as const;
/** Ghosted torso's opacity on a smear frame (the reference's torso shows through, streaked). */
const GHOST = 0.45;

/** The streak's alpha at `u` along it (0 its trailing end, 1 its head) and `v` across it: ragged where it trails. */
export function brushAlpha(u: number, v: number): number {
  const r = Math.floor(v * 31.999);
  const h = ((): number => { const x = Math.sin(r * 12.9898) * 43758.5453; return x - Math.floor(x); })();
  const s = 0.15 + 0.6 * h;
  return THREE.MathUtils.smoothstep(u, s - 0.08, s);
}

/** A limb tip's speed through `smearIntensity`: 0 below `SMEAR.slow`, 1 at `SMEAR.fast` and above. */
export const smearIntensity = (speed: number): number => THREE.MathUtils.smoothstep(speed, SMEAR.slow, SMEAR.fast);

/** A crescent's thickness along it (0 trailing end, 1 head): thin at both ends, fullest a little behind the head. */
const taper = (u: number) => Math.pow(Math.sin(Math.PI * THREE.MathUtils.clamp(0.06 + 0.9 * u, 0, 1)), 0.6);

/** A limb: its three chain bones (root, middle, end), the bone carrying its tip (legs only), its meshes to hide. */
const LIMBS: ReadonlyArray<{ chain: readonly [string, string, string]; toe?: string; half: number }> = [
  { chain: ["LeftUpperLeg", "LeftLowerLeg", "LeftFoot"], toe: "LeftToeBase", half: HALF.leg },
  { chain: ["RightUpperLeg", "RightLowerLeg", "RightFoot"], toe: "RightToeBase", half: HALF.leg },
  { chain: ["LeftUpperArm", "LeftLowerArm", "LeftHand"], half: HALF.arm },
  { chain: ["RightUpperArm", "RightLowerArm", "RightHand"], half: HALF.arm },
];
const TORSO = ["LowerTorso_Geo", "UpperTorso_Geo"];
const N = STRANDS.length, S = SMEAR.samples;

type Sample = { t: number; p: THREE.Vector3[] };
type Found = { chain: THREE.Object3D[]; toe: THREE.Object3D | null; half: number; meshes: THREE.Object3D[]; history: Sample[]; speed: number };

export class LimbSmear {
  private readonly mesh: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly brush: THREE.DataTexture;
  private readonly limbs: Found[] = [];
  /** The torso's meshes and, for each, its own material and a see-through copy for the smear frame. */
  private readonly torso: { mesh: THREE.Mesh; own: THREE.Material; ghost: THREE.Material }[] = [];
  private time = 0;
  /** The smear frame: seconds left; armed again once every limb has slowed under `slow`. */
  private full = 0;
  private armed = true;
  private shown = false;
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
      const meshes = spec.chain.map(n => root.getObjectByName(`${n}_Geo`)).filter((o): o is THREE.Object3D => !!o);
      this.limbs.push({ chain, toe: toe ?? null, half: spec.half, meshes, history: [], speed: 0 });
    }
    for (const name of TORSO) {
      const m = root.getObjectByName(name) as THREE.Mesh | undefined;
      if (!m?.isMesh || Array.isArray(m.material)) continue;
      const ghost = m.material.clone();
      Object.assign(ghost, { transparent: true, opacity: GHOST, depthWrite: false });
      this.torso.push({ mesh: m, own: m.material, ghost });
    }
    // Per vertex: the crescent's centre line (position), its direction there (dir) and the signed half-width (side).
    const count = this.limbs.length * N * S * 2;
    const index: number[] = [];
    for (let k = 0; k < this.limbs.length * N; k++) for (let i = 0; i < S - 1; i++) {
      const a = (k * S + i) * 2, c = a + 2;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setIndex(index);
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.geo.setAttribute("dir", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.geo.setAttribute("side", new THREE.BufferAttribute(new Float32Array(count), 1));
    this.geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 4), 4));
    this.geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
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
    // Billboard: each vertex steps `side` metres off the centre line, square to it and to the view.
    this.mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 dir;\nattribute float side;")
        .replace("#include <project_vertex>", `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
vec3 tv = normalize((modelViewMatrix * vec4(dir, 0.0)).xyz + vec3(1e-6));
mvPosition.xyz += normalize(cross(tv, normalize(-mvPosition.xyz)) + vec3(0.0, 1e-6, 0.0)) * side;
gl_Position = projectionMatrix * mvPosition;`);
    };
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    root.add(this.mesh);
  }

  /** Streak every limb for `duration` s, trailing back along `dir` (world) as if moving that way at `speed` m/s. */
  trigger(duration: number, dir?: THREE.Vector3, speed = 0) {
    this.burst = this.burstLen = Math.max(0, duration);
    this.root.updateWorldMatrix(true, false);
    const k = this.root.getWorldScale(this.tmp[5]).x || 1;
    if (dir && dir.lengthSq() > 0 && speed > 0) this.burstV.copy(dir).transformDirection(this.root.matrixWorld.clone().invert()).multiplyScalar(speed / k);
    else this.burstV.set(0, 0, 0);
  }

  /** Sample the limbs now and redraw; `weight` gates the smear frame and the fringes (the sprint clip's blend weight). */
  update(dt: number, weight: number) {
    // React's dev double mount disposes it once and keeps the same instance: three uploads its buffers again on the next draw.
    if (!this.mesh.parent) this.root.add(this.mesh);
    this.time += dt;
    this.burst = Math.max(0, this.burst - dt);
    this.full = Math.max(0, this.full - dt);
    const boost = this.burstLen > 0 ? THREE.MathUtils.smoothstep(this.burst / this.burstLen, 0, 0.5) : 0;
    this.root.updateWorldMatrix(true, true);
    const k = this.root.getWorldScale(this.tmp[4]).x || 1;
    const [w0, w1, w2, wt] = this.tmp;
    let fastest = 0;
    for (const limb of this.limbs) {
      limb.chain[0].getWorldPosition(w0); limb.chain[1].getWorldPosition(w1); limb.chain[2].getWorldPosition(w2);
      if (limb.toe) { limb.toe.getWorldPosition(wt); wt.sub(w2).multiplyScalar(1.6).add(w2); }
      else wt.copy(w2).sub(w1).multiplyScalar(0.6).add(w2);
      const chain = [w0, w1, w2, wt].map(v => this.root.worldToLocal(v.clone()));
      const p = [...STRANDS.map(a => { const i = Math.min(2, Math.floor(a)); return chain[i].clone().lerp(chain[i + 1], a - i); }), chain[0]]; // and the root joint
      const h = limb.history, last = h[h.length - 1];
      limb.speed = last && this.time > last.t ? (last.p[N - 1].distanceTo(p[N - 1]) * k) / (this.time - last.t) : 0;
      h.push({ t: this.time, p });
      while (h.length > 2 && h[1].t < this.time - SMEAR.span * 1.5) h.shift();
      fastest = Math.max(fastest, limb.speed);
    }
    // The smear frame fires once a swap's whip crosses `fast`, and again only after every limb has slowed.
    if (fastest < SMEAR.slow) this.armed = true;
    if (this.armed && weight > 0.5 && fastest >= SMEAR.fast) { this.full = SMEAR.hold; this.armed = false; }
    const full = this.full > 0;
    this.show(full);
    const pos = this.geo.getAttribute("position") as THREE.BufferAttribute, dirA = this.geo.getAttribute("dir") as THREE.BufferAttribute;
    const sideA = this.geo.getAttribute("side") as THREE.BufferAttribute, col = this.geo.getAttribute("color") as THREE.BufferAttribute;
    const uv = this.geo.getAttribute("uv") as THREE.BufferAttribute;
    const line = Array.from({ length: S }, () => new THREE.Vector3()), d = new THREE.Vector3(), mid = new THREE.Vector3(), out = new THREE.Vector3();
    let maxAlpha = 0;
    this.limbs.forEach((limb, l) => {
      const moving = limb.speed >= SMEAR.slow;
      const alpha = Math.max(full && moving ? weight : moving ? smearIntensity(limb.speed) * weight : 0, boost);
      const span = full || boost > 0 ? SMEAR.span : SMEAR.fringe;
      const now = limb.history[limb.history.length - 1].p;
      for (let s = 0; s < N; s++) {
        // The crescent's centre line: where this point was over the span, stretched back from where it is now.
        for (let i = 0; i < S; i++) {
          const t = this.time - span * (1 - i / (S - 1)), c = line[i];
          this.at(limb.history, t, s, c);
          c.sub(now[s]).multiplyScalar(SMEAR.stretch).add(now[s]);
          if (boost > 0) c.addScaledVector(this.burstV, -(this.time - t) * SMEAR.stretch);
        }
        // No longer than `reach` (m) back from its head: the reference's arcs hug the body (its limbs are short).
        let run = 0;
        for (let i = S - 2; i >= 0; i--) {
          const seg = line[i].distanceTo(line[i + 1]) * k;
          if (run + seg > SMEAR.reach) { line[i].sub(line[i + 1]).multiplyScalar(Math.max(0, SMEAR.reach - run) / seg).add(line[i + 1]); run = SMEAR.reach; }
          else run += seg;
        }
        // Bowed into a crescent round the limb's root joint (the reference's arcs are concentric round the hip and the
        // shoulder): each point pushed out from the joint by `bow` of the chord, most in the middle.
        mid.addVectors(line[0], line[S - 1]).multiplyScalar(0.5);
        out.subVectors(mid, now[N]).normalize();
        const chord = line[0].distanceTo(line[S - 1]);
        for (let i = 0; i < S; i++) line[i].addScaledVector(out, SMEAR.bow * chord * Math.sin((Math.PI * i) / (S - 1)));
        for (let i = 0; i < S; i++) {
          const u = i / (S - 1), c = line[i];
          d.subVectors(line[Math.min(S - 1, i + 1)], line[Math.max(0, i - 1)]);
          const half = alpha > 0 ? limb.half * taper(u) : 0;
          for (let e = 0; e < 2; e++) {
            const v = ((l * N + s) * S + i) * 2 + e;
            pos.setXYZ(v, c.x, c.y, c.z);
            dirA.setXYZ(v, d.x, d.y, d.z);
            sideA.setX(v, e ? half : -half);
            col.setXYZW(v, 1, 1, 1, alpha);
            uv.setXY(v, u, e);
          }
        }
      }
      if (alpha > maxAlpha) maxAlpha = alpha;
    });
    pos.needsUpdate = dirA.needsUpdate = sideA.needsUpdate = col.needsUpdate = uv.needsUpdate = true;
    this.mesh.visible = maxAlpha > 0.01;
  }

  /** Strand `s`'s point at time t, between the two samples round it (the oldest if t is before them). */
  private at(h: Sample[], t: number, s: number, out: THREE.Vector3) {
    if (t <= h[0].t) return out.copy(h[0].p[s]);
    for (let i = h.length - 1; i > 0; i--) {
      if (h[i - 1].t <= t) {
        const a = h[i - 1], b = h[i];
        return out.copy(a.p[s]).lerp(b.p[s], b.t > a.t ? (t - a.t) / (b.t - a.t) : 1);
      }
    }
    return out.copy(h[h.length - 1].p[s]);
  }

  /** The smear frame: the moving limbs hidden and the torso ghosted, or everything back as it was. */
  private show(full: boolean) {
    if (full === this.shown) return;
    this.shown = full;
    for (const limb of this.limbs) for (const m of limb.meshes) m.visible = !full || limb.speed < SMEAR.slow;
    for (const t of this.torso) t.mesh.material = full ? t.ghost : t.own;
  }

  dispose() {
    this.show(false);
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
    this.brush.dispose();
    for (const t of this.torso) t.ghost.dispose();
  }
}
