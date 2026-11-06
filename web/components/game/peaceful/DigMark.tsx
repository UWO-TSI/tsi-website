"use client";

import { useEffect, useMemo, useRef, type Ref } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { MousePointerClick, Pointer } from "lucide-react";
import * as THREE from "three";
import { StatusChip } from "@/components/gui/flat/reel";
import { digPit, digRays, pitDepth, pitWidth } from "@/lib/game/digMark";
import { digGrowth, type Digging } from "@/lib/game/digBar";
import { hash01 } from "@/lib/game/worldFx";
import { useCoarsePointer } from "@/lib/game/useMediaQuery";
import { RARITY_RANK } from "@/lib/rarity";

/**
 * A pit (treasure round 7, David: "the hole needs to actually look like a hole", "organic", "needs to feel depth"):
 * lib/game/digMark.ts's seeded bowl, lid and rim, one of 8 shapes by where it is. The ground is a heightfield, so the
 * pit is drawn first and its lid (depth only, just over the ground) keeps the ground from covering it; a find in it is
 * drawn between the two (LIFT_ORDER). Shared materials per soil, so pits cost the same few.
 */
const PITS = Array.from({ length: 8 }, (_, i) => digPit(i * 7 + 5));
const pitOf = (x: number, z: number) => PITS[Math.floor(hash01(Math.round(x * 7 + z * 13), 9) * 8) % 8];
/** Draw order: the pit, then a find lying in it, then the lid, then everything else (0). */
export const LIFT_ORDER = -2;
const LID = new THREE.MeshBasicMaterial({ name: "DigLid", colorWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const pitLooks = new Map<boolean, { wall: THREE.MeshStandardMaterial; rim: THREE.MeshStandardMaterial }>();
const pitLook = (soil: boolean) => {
  let m = pitLooks.get(soil);
  if (!m) pitLooks.set(soil, m = {
    wall: new THREE.MeshStandardMaterial({ name: "DigPit", color: soil ? "#6b4c33" : "#a8814f", vertexColors: true, roughness: 1, metalness: 0, flatShading: true, side: THREE.DoubleSide }),
    rim: new THREE.MeshStandardMaterial({ name: "DigRim", color: soil ? "#6e5236" : "#b8915a", vertexColors: true, roughness: 1, metalness: 0, flatShading: true }),
  });
  return m;
};
/** The pit `s` of its full width and `depth` world units deep (a hidden group draws nothing). */
export function posePit(g: THREE.Group | null, s: number, depth: number) {
  if (!g) return;
  g.visible = s > 0.01;
  const [bowl, lid, rim] = g.children;
  bowl.scale.set(s, depth, s); lid.scale.set(s, 1, s); rim.scale.setScalar(s);
}
export function Pit({ ref, at, soil }: { ref: Ref<THREE.Group>; at: { x: number; y: number; z: number }; soil: boolean }) {
  const p = pitOf(at.x, at.z), m = pitLook(soil);
  return <group ref={ref} position={[at.x, at.y + 0.03, at.z]} visible={false}>
    <mesh geometry={p.bowl} material={m.wall} renderOrder={LIFT_ORDER - 1} receiveShadow />
    <mesh geometry={p.lid} material={LID} renderOrder={LIFT_ORDER + 1} />
    <mesh geometry={p.rim} material={m.rim} receiveShadow />
  </group>;
}

/**
 * A dig under way at its spot (round 7): the pit coming down as you click (David's pick, "the ring and the hole both"),
 * wider and deeper the longer the find takes (round 8: you feel the rarity in the size of the hole), with the dirt thrown
 * beside it, the ring filling round it, a chip that says to click fast (David: "it will tell you
 * with icon to spam click") while you're slow, and near the end light coming up out of it (David: "you see glowing rays
 * of light coming out"), more the rarer the find. Never a card.
 */
const PILE = new THREE.SphereGeometry(0.32, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const pileLooks = new Map<boolean, THREE.MeshStandardMaterial>();
const pileLook = (soil: boolean) => {
  let m = pileLooks.get(soil);
  if (!m) pileLooks.set(soil, m = new THREE.MeshStandardMaterial({ name: "DigPile", color: soil ? "#6e5236" : "#b8915a", roughness: 1, metalness: 0, flatShading: true }));
  return m;
};
const RING_STEPS = 40, RING_IN = 0.68, RING_OUT = 0.78;
const RING_BACK = new THREE.RingGeometry(RING_IN, RING_OUT, 40).rotateX(-Math.PI / 2);
const RINGS: THREE.RingGeometry[] = [];
/** The ring filled `k` steps of RING_STEPS, from twelve o'clock clockwise (seen from above); made once each. */
const ringAt = (k: number) => RINGS[k] ??= new THREE.RingGeometry(RING_IN, RING_OUT, Math.max(1, k), 1, Math.PI / 2, (-2 * Math.PI * k) / RING_STEPS).rotateX(-Math.PI / 2);
const RING_TRACK = new THREE.MeshBasicMaterial({ name: "DigTrack", color: "#2c2117", transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
const RING_FILL = new THREE.MeshBasicMaterial({ name: "DigFill", color: "#ffe7a8", transparent: true, depthWrite: false, side: THREE.DoubleSide });
const RAYS = digRays(9);
/** The light comes up from this much of the dig, full by the end. */
const RAYS_FROM = 0.45;
/** The chip shows while the dig is this shallow, or after this long with no click. */
const CHIP = { below: 0.3, idleMs: 700 };

interface Parts { pit: THREE.Group | null; round: THREE.Group | null; pile: THREE.Mesh | null; ring: THREE.Mesh | null; rays: THREE.Mesh | null; chip: HTMLDivElement | null }
/** Module scope (the react compiler forbids writing through hook values): each frame's eased fill and the parts posed from it. */
function poseDig(p: Parts, rays: THREE.MeshBasicMaterial, dig: Digging, shown: { v: number; pile: number; rays: number }, dt: number, now: number) {
  const f = (shown.v += (dig.fill - shown.v) * Math.min(1, dt * 12)), grown = digGrowth(f, dig.kind);
  posePit(p.pit, pitWidth(grown), pitDepth(grown));
  // The ring, the pile and the light open out with a pit grown past a common's.
  p.round?.scale.setScalar(Math.max(1, pitWidth(grown)));
  // Done: the pile goes back in (the hole fills back in on the clock: VillageLife's HoleDecal).
  shown.pile += ((dig.done ? 0 : f) - shown.pile) * Math.min(1, dt * (dig.done ? 4 : 12));
  if (p.pile) { p.pile.visible = shown.pile > 0.02; p.pile.scale.set(0.35 + 0.65 * shown.pile, 0.15 + 0.85 * shown.pile, 0.35 + 0.65 * shown.pile); }
  if (p.ring) p.ring.geometry = ringAt(Math.round(f * RING_STEPS));
  const u = Math.min(1, Math.max(0, (f - RAYS_FROM) / (1 - RAYS_FROM)));
  shown.rays += ((dig.done ? 0 : u) - shown.rays) * Math.min(1, dt * (dig.done ? 1.5 : 8));
  if (p.rays) {
    p.rays.visible = shown.rays > 0.01;
    p.rays.rotation.y += dt * 0.5;
    p.rays.scale.set(1, (0.6 + 0.4 * shown.rays) * (1 + 0.06 * Math.sin(now * 0.011)), 1);
    rays.opacity = shown.rays * (0.85 + 0.1 * (dig.kind === "purse" ? 0 : RARITY_RANK[dig.kind]));
  }
  if (p.chip) p.chip.hidden = dig.done || (f >= CHIP.below && now - dig.lastTap < CHIP.idleMs);
}

export default function DigMark({ dig, at, away, soil }: {
  dig: Digging; at: { x: number; y: number; z: number };
  /** The way from the digger to the spot (a unit x, z): the dirt is thrown that way. */
  away: [number, number]; soil: boolean;
}) {
  const touch = useCoarsePointer();
  const rays = useMemo(() => new THREE.MeshBasicMaterial({ name: "DigRays", color: "#fff1c2", vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), []);
  useEffect(() => () => rays.dispose(), [rays]);
  const pit = useRef<THREE.Group>(null), round = useRef<THREE.Group>(null), pile = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null), ray = useRef<THREE.Mesh>(null);
  const chip = useRef<HTMLDivElement>(null);
  const shown = useRef({ v: 0, pile: 0, rays: 0 });
  useFrame((_, dt) => poseDig({ pit: pit.current, round: round.current, pile: pile.current, ring: ring.current, rays: ray.current, chip: chip.current }, rays, dig, shown.current, dt, performance.now()));
  return <>
    <Pit ref={pit} at={at} soil={soil} />
    <group ref={round} position={[at.x, at.y, at.z]}>
      <mesh ref={pile} geometry={PILE} material={pileLook(soil)} position={[away[0] * 1.15, -0.02, away[1] * 1.15]} visible={false} castShadow receiveShadow />
      <mesh geometry={RING_BACK} material={RING_TRACK} position-y={0.04} renderOrder={3} />
      <mesh ref={ring} geometry={ringAt(0)} material={RING_FILL} position-y={0.04} renderOrder={4} />
      <mesh ref={ray} geometry={RAYS} material={rays} position-y={-0.2} visible={false} renderOrder={5} />
    </group>
    <Html position={[at.x, at.y + 1.1, at.z]} center zIndexRange={[20, 0]} pointerEvents="none">
      <div ref={chip} hidden><StatusChip tone="tap" icon={touch ? <Pointer /> : <MousePointerClick />}>{touch ? "Tap fast" : "Click fast"}</StatusChip></div>
    </Html>
  </>;
}
