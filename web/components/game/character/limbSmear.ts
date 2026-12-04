/**
 * The reference's 2D VFX smear on her sprint (lane movement page 4; David's sprint-3 mark: "i dont want you to recreate
 * the blur at this point i want you to take the blurred white effect, isolate it and connect it to our model"). The
 * target's own white smear (hovark_'s "First 2D VFX Test", the RoVFX handoff, ledger row 348: reuse with credit) was
 * keyed out of its frames (the background and the block rig removed) into a flipbook, `SHEET`
 * (/assets/game/fx/sprint-smear.png, credits beside it): the smear frames 10 and 19, each cut into the arms' arcs round
 * the shoulder and the legs' arcs round the hip, and the ragged fringes on a leg's trailing edge of frames 9, 11 and 18.
 *
 * Played as the target plays them: when her limbs' fastest tip crosses `SMEAR.fast` (the swap's whip), for `SMEAR.hold`
 * s (one frame of the target's 30) her moving limbs are hidden (her torso and head stay, page 5), and the smear frame's two pieces are
 * drawn on her, the legs' piece pinned at her hips and the arms' at her shoulders, sized so the target's limb length is
 * hers and turned to her heading (frames 10 and 19 alternate swap by swap). Any other frame a limb faster than
 * `SMEAR.slow` carries a fringe on its trailing edge, along the limb. Each piece is a quad laid along her heading (or
 * the limb) and turned about it to face the camera, so it reads full from the side and narrows from behind.
 *
 * Page 5 (David's sprint-4 mark: "in the reference they have a small preframe the fram before the blue where theres a
 * little but of the blur on the legs and arms, have that, also our blur should be the characters color"; game-3: "when
 * ur max speed goes up, you can unlock the 4th blur animation at top speed"): a swap now plays two frames, as the
 * target's 9 then 10 (18 then 19). First the pre-frame for `SMEAR.hold`: her limbs stay drawn and each moving one
 * carries a fringe of the target's teeth along its trailing edge (frames 9 and 18). Then the full smear frame above for
 * `SMEAR.hold`, but only once her top speed (`update`'s `topSpeed`, today `BASE_TOP_SPEED`) and her ground speed both reach
 * `SMEAR_FULL_SPEED`: base play shows the pre-frame and the fringes. Every piece takes her colours: a limb's pieces the
 * colour of the mesh on its upper part (thigh, upper arm) nearer the hip or shoulder and of its lower part (shin,
 * forearm) further out, read from their materials each frame, so a skin tone or clothes carry into the smear.
 *
 * Two ways in: `update(dt, weight, speed)` every frame, gated by `weight` (her body passes the sprint clip's blend weight); and
 * `trigger(duration, dir, speed)` for a move that should streak whatever its limbs do (a dash): for `duration` s every
 * limb trails the procedural white crescents of page 3, fading out, back along `dir` (world, any length) as if the body
 * moved that way at `speed` m/s. Neither changes for callers (lane movement-tech's dash calls `trigger`; the dash keeps
 * the procedural streak).
 */
import * as THREE from "three";
import { MOVE_TUNING } from "@/lib/game/movement/sim";

/**
 * span: seconds a dash's crescents cover; samples: points along each crescent;
 * slow/fast: a limb tip's speed (m/s) where a fringe starts and where the smear frame fires; hold: how long the smear
 * frame shows (one frame of the target's 30); stretch: how much longer than the path it swept a crescent trails; bow:
 * how far a crescent bows out from the limb's root joint, over its chord; reach: the longest a crescent runs (m).
 */
export const SMEAR = { span: 0.07, samples: 10, slow: 5, fast: 10, hold: 0.04, stretch: 1.1, bow: 0.3, reach: 0.8 } as const;
/** Her top speed today: the sim's flat-ground ceiling. A future agility stat raises her top speed (`update`'s `topSpeed`) past it. */
export const BASE_TOP_SPEED = MOVE_TUNING.momentumCeiling;
/**
 * The full smear frame (the 4th blur) needs her top speed and her ground speed at this (m/s), above `BASE_TOP_SPEED`, so
 * base play never shows it. Set it to 0 to show it in base play again.
 */
export const SMEAR_FULL_SPEED = 19;
/** Crescents per limb: at these points along its chain (0 its root joint, 1 the middle, 2 the end, 3 the tip). */
const STRANDS = [0.6, 1.25, 1.9, 2.7] as const;
/** A crescent's half-width (m) at its thickest, legs and arms; it tapers to a point at both ends. */
const HALF = { leg: 0.085, arm: 0.06 } as const;
/** The pre-frame's teeth lifted this far toward white, so they read against the limb of the same colour behind them. */
export const PRE_LIFT = 0.12;
/**
 * The flipbook drawn this far (m) toward the camera from her limbs, so her body never hides it: the streaks cross her
 * torso as the target's cross its torso. Page 5: her torso, head and hair stay solid on the smear frame (they were
 * ghosted; any see-through copy read as the sky's pale blue, not her colour, on every look).
 */
const PULL = 0.35;

/** The flipbook (scratch pack.py): sheet size, and each piece's rect on it and its anchor in the piece (px, y down). */
export const SHEET = {
  url: "/assets/game/fx/sprint-smear.png", size: [1024, 512],
  cells: {
    arms10: { rect: [0, 0, 277, 119], anchor: [72, 3] }, legs10: { rect: [279, 0, 280, 139], anchor: [124, 17] },
    arms19: { rect: [561, 0, 256, 113], anchor: [100, -7] }, legs19: { rect: [0, 141, 316, 121], anchor: [188, 8] },
    fringe09: { rect: [318, 141, 87, 11], anchor: [43.5, 11] }, fringe11: { rect: [407, 141, 83, 19], anchor: [41.5, 19] },
    fringe18: { rect: [492, 141, 79, 32], anchor: [39.5, 32] },
  },
} as const;
type Cell = keyof typeof SHEET.cells;
/** The target's limb, an R6 leg or arm (2 studs), in its frames' pixels: her own limb's length maps onto it. */
const TARGET_LIMB_PX = 144;
const SMEARS: ReadonlyArray<readonly [Cell, Cell]> = [["legs10", "arms10"], ["legs19", "arms19"]];
const FRINGES: readonly Cell[] = ["fringe09", "fringe11", "fringe18"];
/**
 * Page 6 (David's sprint-5 mark: "the placement of the dash blur frame is not timed well, its a little late"): given the
 * sprint clip's phase, a swap plays on the clip's own frames (30 fps, 20 a loop) instead of firing when a limb tip passes
 * `SMEAR.fast`. Her sprint's whips peak at frames 0.75 and 10.75 (`SWAP_PEAKS`: the limbs' fastest turn, about 37,000
 * degrees a second, HerLoco `sprint` sampled at 240 Hz). The full smear frame starts `SMEAR_LEAD` frames before each
 * peak and lasts `SMEAR.hold` (1.2 frames), the pre-frame the 1.2 frames before it. Fired off a tip's speed, the pre-frame
 * started 0.7 frames before the peak and the full frame 0.5 to 0.8 frames after it.
 */
export const SMEAR_LEAD = 1;
export const SWAP_PEAKS = [0.75, 10.75] as const;
/** The pre-frame's fringes (legs, arms), the target's frame 9 before its smear frame 10 and 18 before 19. */
const PRES: ReadonlyArray<readonly [Cell, Cell]> = [["fringe09", "fringe18"], ["fringe18", "fringe09"]];
/** Quads the flipbook draws at most at once (two smear pieces, or a fringe per limb). */
const QUADS = 4;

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
const N = STRANDS.length, S = SMEAR.samples;

type Sample = { t: number; p: THREE.Vector3[] };
type Found = {
  chain: THREE.Object3D[]; toe: THREE.Object3D | null; half: number; meshes: THREE.Object3D[]; history: Sample[]; speed: number;
  /** Its upper and lower part's meshes (their colours), and its upper part's share of its reach. */
  upper?: THREE.Object3D; lower?: THREE.Object3D; knee: number;
};
const WHITE = new THREE.Color(1, 1, 1);
/** A mesh's own colour now (its material's), white for none. */
const colourOf = (o?: THREE.Object3D) => {
  const m = (o as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined;
  return m && !Array.isArray(m) && m.color ? m.color : WHITE;
};

export class LimbSmear {
  private readonly mesh: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly brush: THREE.DataTexture;
  private readonly limbs: Found[] = [];
  private time = 0;
  /** Armed again once every limb has slowed under `slow`. */
  private armed = true;
  /** What this frame shows of a swap: its pre-frame, its full smear frame, or neither. */
  stage: "pre" | "full" | "" = "";
  /** Inside a swap's two frames last frame. */
  private swapping = false;
  private shown = false;
  /** A triggered streak: seconds left, its length, its trail (root space, units a second). */
  private burst = 0;
  private burstLen = 0;
  private readonly burstV = new THREE.Vector3();
  private readonly tmp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  /** The flipbook: its quads, the sheet, how many smear frames have fired (frames 10 and 19 alternate). */
  private readonly sprite: THREE.Mesh;
  private readonly spriteGeo: THREE.BufferGeometry;
  private readonly spriteMat: THREE.MeshBasicMaterial;
  private readonly sheet: THREE.Texture;
  private swaps = 0;
  private readonly tint = new THREE.Color();
  private readonly tintB = new THREE.Color();
  /** A swap's two frames, seconds left: the pre-frame while over `SMEAR.hold`, then the smear frame. */
  private swap = 0;
  /** Her leg and arm, root to tip (root space): the target's limb length (`TARGET_LIMB_PX`) maps onto these. */
  private readonly reach = { leg: 1, arm: 1 };

  constructor(private readonly root: THREE.Object3D) {
    for (const spec of LIMBS) {
      const chain = spec.chain.map(n => root.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o);
      const toe = spec.toe ? root.getObjectByName(spec.toe) : null;
      if (chain.length !== 3 || (spec.toe && !toe)) continue;
      const parts = spec.chain.map(n => root.getObjectByName(`${n}_Geo`));
      const meshes = parts.filter((o): o is THREE.Object3D => !!o);
      this.limbs.push({ chain, toe: toe ?? null, half: spec.half, meshes, history: [], speed: 0, upper: parts[0], lower: parts[1], knee: 0.5 });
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

    // The flipbook's quads: per vertex its anchor on her (position), the piece's +x (axis: root units a sheet pixel),
    // which way its up should face (hint), the corner (sheet px from the anchor, y up), the sheet uv and the alpha.
    this.spriteGeo = new THREE.BufferGeometry();
    const quads: number[] = [];
    for (let q = 0; q < QUADS; q++) quads.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3);
    this.spriteGeo.setIndex(quads);
    for (const [name, n] of [["position", 3], ["axis", 3], ["hint", 3], ["corner", 2], ["uv", 2], ["color", 4], ["colB", 3], ["ring", 3]] as const)
      this.spriteGeo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(QUADS * 4 * n), n));
    this.sheet = typeof document === "undefined" ? new THREE.Texture() : new THREE.TextureLoader().load(SHEET.url); // no loader outside a page (tests)
    this.sheet.colorSpace = THREE.SRGBColorSpace;
    // Tone mapped as her body is, so her colours read the same in the smear.
    this.spriteMat = new THREE.MeshBasicMaterial({ map: this.sheet, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    // Laid along `axis`, turned about it to face the camera, its up on the side of `hint`. Coloured `color` (the limb's
    // upper part) within `ring.z` sheet px of the limb's root joint (`ring.xy`, in corner px) and `colB` (its lower) past it.
    this.spriteMat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vCorner;\nvarying vec3 vRing;\nvarying vec3 vColB;")
        .replace("#include <color_fragment>", `diffuseColor *= vec4(mix(vColor.rgb, vColB, smoothstep(vRing.z - 6.0, vRing.z + 6.0, length(vCorner - vRing.xy))), vColor.a);`);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 axis;\nattribute vec3 hint;\nattribute vec2 corner;\nattribute vec3 colB;\nattribute vec3 ring;\nvarying vec2 vCorner;\nvarying vec3 vRing;\nvarying vec3 vColB;")
        .replace("#include <project_vertex>", `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
vec3 av = (modelViewMatrix * vec4(axis, 0.0)).xyz;
float px = length(av);
vec3 ax = av / max(px, 1e-9);
vec3 up = normalize(cross(normalize(-mvPosition.xyz), ax) + vec3(0.0, 1e-6, 0.0));
if (dot(up, (modelViewMatrix * vec4(hint, 0.0)).xyz) < 0.0) up = -up;
mvPosition.xyz += (ax * corner.x + up * corner.y) * px;
mvPosition.xyz += normalize(-mvPosition.xyz) * ${PULL.toFixed(2)};
gl_Position = projectionMatrix * mvPosition;
vCorner = corner; vRing = ring; vColB = colB;`);
    };
    this.sprite = new THREE.Mesh(this.spriteGeo, this.spriteMat);
    this.sprite.frustumCulled = false;
    this.sprite.renderOrder = 2;
    this.sprite.visible = false;
    root.add(this.sprite);
    root.updateWorldMatrix(true, true);
    const length = (limb: Found) => {
      const [a, b, c] = limb.chain.map(o => root.worldToLocal(o.getWorldPosition(new THREE.Vector3())));
      return a.distanceTo(b) + b.distanceTo(c);
    };
    const legs = this.limbs.filter(l => l.toe), arms = this.limbs.filter(l => !l.toe);
    // the leg to the sole (its ankle's height again a little), the arm to the fist's end (a hand's length)
    if (legs.length) this.reach.leg = length(legs[0]) * 1.1;
    if (arms.length) this.reach.arm = length(arms[0]) * 1.25;
    for (const l of this.limbs) {
      const [a, b] = l.chain.slice(0, 2).map(o => root.worldToLocal(o.getWorldPosition(new THREE.Vector3())));
      l.knee = a.distanceTo(b) / (l.toe ? this.reach.leg : this.reach.arm);
    }
  }

  /**
   * Quad `q` showing `cell`, its anchor at `at`, its +x along `dir` (unit, root space) at `perPx` root units a pixel, in
   * `limb`'s colours: its upper part's within `ring` px of its root joint (at `rootX` px along the quad's x), its lower's past.
   */
  private quad(q: number, cell: Cell, at: THREE.Vector3, dir: THREE.Vector3, perPx: number, hint: THREE.Vector3, alpha: number, limb?: Found, rootX = 0, lift = 0) {
    const g = this.spriteGeo, { rect: [x, y, w, h], anchor: [ax, ay] } = SHEET.cells[cell], [W, H] = SHEET.size;
    const pos = g.getAttribute("position") as THREE.BufferAttribute, axis = g.getAttribute("axis") as THREE.BufferAttribute;
    const hintA = g.getAttribute("hint") as THREE.BufferAttribute, corner = g.getAttribute("corner") as THREE.BufferAttribute;
    const uv = g.getAttribute("uv") as THREE.BufferAttribute, col = g.getAttribute("color") as THREE.BufferAttribute;
    const colB = g.getAttribute("colB") as THREE.BufferAttribute, ring = g.getAttribute("ring") as THREE.BufferAttribute;
    const ca = this.tint.copy(colourOf(limb?.upper)).lerp(WHITE, lift), cb = this.tintB.copy(colourOf(limb?.lower)).lerp(WHITE, lift);
    const r = limb ? limb.knee * TARGET_LIMB_PX : 0;
    for (let i = 0; i < 4; i++) {
      const px = i & 1 ? w : 0, py = i & 2 ? h : 0, v = q * 4 + i;
      pos.setXYZ(v, at.x, at.y, at.z);
      axis.setXYZ(v, dir.x * perPx, dir.y * perPx, dir.z * perPx);
      hintA.setXYZ(v, hint.x, hint.y, hint.z);
      corner.setXY(v, px - ax, ay - py);
      uv.setXY(v, (x + px) / W, 1 - (y + py) / H);
      col.setXYZW(v, ca.r, ca.g, ca.b, alpha);
      colB.setXYZ(v, cb.r, cb.g, cb.b);
      ring.setXYZ(v, rootX, 0, r);
    }
  }

  /**
   * The flipbook this frame: on a smear frame its two pieces at her hips and shoulders, turned to her heading (the
   * target faces left: its +x is her back); otherwise a fringe on each fast limb, along it from root to tip, its teeth
   * on the trailing side. Empty quads are drawn at no alpha.
   */
  private flipbook(full: boolean, pre: boolean, weight: number) {
    let q = 0, shown = 0;
    const [a, b, c] = this.tmp, hint = new THREE.Vector3(), back = new THREE.Vector3(0, 0, -1), up = new THREE.Vector3(0, 1, 0);
    const mid = (limbs: Found[], at: THREE.Vector3) => {
      at.set(0, 0, 0);
      for (const l of limbs) at.add(this.root.worldToLocal(l.chain[0].getWorldPosition(c)));
      return at.multiplyScalar(1 / Math.max(1, limbs.length));
    };
    if (full && weight > 0.01) {
      const [legs, arms] = SMEARS[this.swaps % 2];
      shown = weight;
      const legL = this.limbs.filter(l => l.toe), armL = this.limbs.filter(l => !l.toe);
      this.quad(q++, legs, mid(legL, a), back, this.reach.leg / TARGET_LIMB_PX, up, weight, legL[0]);
      this.quad(q++, arms, mid(armL, b), back, this.reach.arm / TARGET_LIMB_PX, up, weight, armL[0]);
    } else this.limbs.forEach((limb, l) => {
      // On the pre-frame every moving limb carries its fringe in full; otherwise only a fast one, by its speed.
      const alpha = (pre && limb.speed > 1 ? 1 : limb.speed >= SMEAR.slow ? smearIntensity(limb.speed) : 0) * weight, h = limb.history;
      if (alpha < 0.01 || h.length < 2 || q >= QUADS) return;
      const now = h[h.length - 1].p, was = h[h.length - 2].p;
      hint.subVectors(was[N - 1], now[N - 1]).normalize(); // trailing: back the way the tip came
      a.subVectors(now[2], now[N]); // the limb from its root joint to its end
      const len = a.length();
      a.multiplyScalar(1 / Math.max(1e-6, len));
      b.copy(now[N]).addScaledVector(a, len * 0.55).addScaledVector(hint, limb.half / (this.root.getWorldScale(c).x || 1)); // its teeth from the limb's surface
      shown = Math.max(shown, alpha);
      const perPx = (limb.toe ? this.reach.leg : this.reach.arm) / TARGET_LIMB_PX;
      const cell = pre ? PRES[this.swaps % 2][limb.toe ? 0 : 1] : FRINGES[(this.swaps + l) % FRINGES.length];
      this.quad(q++, cell, b, a, perPx, hint, alpha, limb, -len * 0.55 / perPx, pre ? PRE_LIFT : 0);
    });
    for (; q < QUADS; q++) this.quad(q, "fringe09", a.set(0, 0, 0), back, 0, up, 0);
    for (const n of ["position", "axis", "hint", "corner", "uv", "color", "colB", "ring"]) (this.spriteGeo.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
    this.sprite.visible = shown > 0.01;
  }

  /** Streak every limb for `duration` s, trailing back along `dir` (world) as if moving that way at `speed` m/s. */
  trigger(duration: number, dir?: THREE.Vector3, speed = 0) {
    this.burst = this.burstLen = Math.max(0, duration);
    this.root.updateWorldMatrix(true, false);
    const k = this.root.getWorldScale(this.tmp[5]).x || 1;
    if (dir && dir.lengthSq() > 0 && speed > 0) this.burstV.copy(dir).transformDirection(this.root.matrixWorld.clone().invert()).multiplyScalar(speed / k);
    else this.burstV.set(0, 0, 0);
  }

  /**
   * Sample the limbs now and redraw; `weight` gates the smear and the fringes (the sprint clip's blend weight). `speed` is
   * her ground speed and `topSpeed` her top speed (m/s): the full smear frame shows once both reach `SMEAR_FULL_SPEED`.
   * `phase` is the sprint clip's (0 to 1, -1 for none): with it a swap plays on the clip's frames round `SWAP_PEAKS`,
   * without it (another clip) when a limb tip passes `SMEAR.fast`.
   */
  update(dt: number, weight: number, speed = 0, topSpeed = BASE_TOP_SPEED, phase = -1) {
    // React's dev double mount disposes it once and keeps the same instance: three uploads its buffers again on the next draw.
    if (!this.mesh.parent) this.root.add(this.mesh);
    if (!this.sprite.parent) this.root.add(this.sprite);
    this.time += dt;
    this.burst = Math.max(0, this.burst - dt);
    this.swap = Math.max(0, this.swap - dt);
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
    // A swap: the pre-frame, then the smear frame at her top speed. On the sprint clip's frames when its phase is given;
    // else once a whip crosses `fast`, and again only after every limb has slowed.
    if (fastest < SMEAR.slow) this.armed = true;
    let pre: boolean, swapping: boolean;
    if (phase >= 0) {
      // frames since the nearest pre-frame start behind this point of the loop
      const win = SMEAR.hold * 30, f = phase * 20;
      const into = Math.min(...SWAP_PEAKS.map(pk => (((f - pk + SMEAR_LEAD + win) % 20) + 20) % 20));
      swapping = weight > 0.5 && into < 2 * win;
      pre = swapping && into < win;
      if (swapping && !this.swapping) this.swaps++;
    } else {
      if (this.armed && weight > 0.5 && fastest >= SMEAR.fast) { this.swap = 2 * SMEAR.hold; this.armed = false; this.swaps++; }
      pre = this.swap > SMEAR.hold;
      swapping = this.swap > 0;
    }
    this.swapping = swapping;
    const full = !pre && swapping && Math.min(topSpeed, speed) >= SMEAR_FULL_SPEED;
    this.stage = pre ? "pre" : full ? "full" : "";
    this.show(full);
    const pos = this.geo.getAttribute("position") as THREE.BufferAttribute, dirA = this.geo.getAttribute("dir") as THREE.BufferAttribute;
    const sideA = this.geo.getAttribute("side") as THREE.BufferAttribute, col = this.geo.getAttribute("color") as THREE.BufferAttribute;
    const uv = this.geo.getAttribute("uv") as THREE.BufferAttribute;
    const line = Array.from({ length: S }, () => new THREE.Vector3()), d = new THREE.Vector3(), mid = new THREE.Vector3(), out = new THREE.Vector3();
    let maxAlpha = 0;
    this.limbs.forEach((limb, l) => {
      // The procedural crescents are the dash's (`trigger`) only; the sprint's smear is the flipbook.
      const alpha = boost, span = SMEAR.span;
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
    this.flipbook(full, pre, weight);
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

  /** The smear frame: the moving limbs hidden, or back. */
  private show(full: boolean) {
    if (full === this.shown) return;
    this.shown = full;
    for (const limb of this.limbs) for (const m of limb.meshes) m.visible = !full || limb.speed < SMEAR.slow;
  }

  dispose() {
    this.show(false);
    this.mesh.removeFromParent();
    this.sprite.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
    this.brush.dispose();
    this.spriteGeo.dispose();
    this.spriteMat.dispose();
    this.sheet.dispose();
  }
}
