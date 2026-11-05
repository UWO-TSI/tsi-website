"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import { NEW_HOLE_TINT } from "@/lib/game/forageFx";
import type { DigMarkKind, Digging } from "@/lib/game/digBar";

/**
 * A dig under way, shown small at its spot (treasure round 6, David: "maybe something small visually to show digging
 * progress"), never a card. Pitched three ways (`?digmark=` in dev): the hole growing with the dirt piling up beside
 * it (the pick: the sand slides back in as the bar drains), a ring filling on the ground round the spot, or a small
 * bar over it. Plain geometry, a material or two each; one mounted per dig in progress.
 */
const HOLE = new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2);
const PILE = new THREE.SphereGeometry(0.32, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const RING_STEPS = 40;
const RING_BACK = new THREE.RingGeometry(0.5, 0.6, 40).rotateX(-Math.PI / 2);
const RINGS: THREE.RingGeometry[] = [];
/** The ring filled `k` steps of RING_STEPS, from twelve o'clock clockwise (seen from above); made once each. */
const ringAt = (k: number) => RINGS[k] ??= new THREE.RingGeometry(0.5, 0.6, Math.max(1, k), 1, Math.PI / 2, (-2 * Math.PI * k) / RING_STEPS).rotateX(-Math.PI / 2);
const BAR_W = 0.62, BAR_H = 0.09;
const PLANE = new THREE.PlaneGeometry(1, 1);

/** Module scope (the react compiler forbids writing through hook values): each frame's eased fill and the meshes posed from it. */
const ease = (shown: { v: number }, to: number, dt: number) => (shown.v += (to - shown.v) * Math.min(1, dt * 12));
function poseHole(hole: THREE.Mesh | null, pile: THREE.Mesh | null, dig: Digging, shown: { v: number; pile: number }, dt: number) {
  const f = ease(shown, dig.fill, dt);
  // Done: the hole that fills back in on the clock (VillageLife's HoleDecal) takes over; the pile goes back in.
  shown.pile += ((dig.done ? 0 : f) - shown.pile) * Math.min(1, dt * (dig.done ? 4 : 12));
  if (hole) { hole.visible = !dig.done; hole.scale.setScalar(0.3 + 0.7 * f); }
  if (pile) { pile.visible = shown.pile > 0.02; pile.scale.set(0.35 + 0.65 * shown.pile, 0.15 + 0.85 * shown.pile, 0.35 + 0.65 * shown.pile); }
}
function poseRing(fill: THREE.Mesh | null, dig: Digging, shown: { v: number }, dt: number) {
  if (fill) fill.geometry = ringAt(Math.round(ease(shown, dig.fill, dt) * RING_STEPS));
}
function poseBar(fill: THREE.Mesh | null, dig: Digging, shown: { v: number }, dt: number) {
  const f = ease(shown, dig.fill, dt);
  if (!fill) return;
  fill.visible = f > 0.01;
  fill.scale.set((BAR_W - 0.03) * f, BAR_H - 0.03, 1);
  fill.position.x = (-(BAR_W - 0.03) + (BAR_W - 0.03) * f) / 2;
}

export default function DigMark({ dig, at, away, soil, kind }: {
  dig: Digging; at: { x: number; y: number; z: number };
  /** The way from the digger to the spot (a unit x, z): the dirt is thrown that way. */
  away: [number, number]; soil: boolean; kind: DigMarkKind;
}) {
  const looks = useMemo(() => ({
    hole: new THREE.MeshStandardMaterial({ name: "DigHole", color: NEW_HOLE_TINT, roughness: 1, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    pile: new THREE.MeshStandardMaterial({ name: "DigPile", color: soil ? "#6e5236" : "#b8915a", roughness: 1, metalness: 0, flatShading: true }),
    back: new THREE.MeshBasicMaterial({ name: "DigTrack", color: "#2c2117", transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }),
    fill: new THREE.MeshBasicMaterial({ name: "DigFill", color: "#ffe7a8", transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  }), [soil]);
  useEffect(() => () => Object.values(looks).forEach(m => m.dispose()), [looks]);
  const a = useRef<THREE.Mesh>(null), b = useRef<THREE.Mesh>(null);
  const shown = useRef({ v: 0, pile: 0 });
  useFrame((_, dt) => {
    if (kind === "hole") poseHole(a.current, b.current, dig, shown.current, dt);
    else if (kind === "ring") poseRing(a.current, dig, shown.current, dt);
    else poseBar(a.current, dig, shown.current, dt);
  });
  if (kind === "hole") return <group position={[at.x, at.y, at.z]}>
    <mesh ref={a} geometry={HOLE} material={looks.hole} position={[0, 0.025, 0]} renderOrder={3} receiveShadow />
    <mesh ref={b} geometry={PILE} material={looks.pile} position={[away[0] * 0.66, -0.02, away[1] * 0.66]} visible={false} castShadow receiveShadow />
  </group>;
  if (kind === "ring") return <group position={[at.x, at.y + 0.04, at.z]}>
    <mesh geometry={RING_BACK} material={looks.back} renderOrder={3} />
    <mesh ref={a} geometry={ringAt(0)} material={looks.fill} renderOrder={4} />
  </group>;
  return <Billboard position={[at.x, at.y + 0.75, at.z]}>
    <mesh geometry={PLANE} material={looks.back} scale={[BAR_W, BAR_H, 1]} renderOrder={5} />
    <mesh ref={a} geometry={PLANE} material={looks.fill} position={[0, 0, 0.001]} visible={false} renderOrder={6} />
  </Billboard>;
}
