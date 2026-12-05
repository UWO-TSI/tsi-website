"use client";
/**
 * Dev-only (lane body-r15): the R15 bodies (round 3: the girl at 1.5 m and the boy at 1.55 m) stood in the real world beside you (today's 1.0 m
 * character), for David to judge them against doors, benches, the dock and residents. Not the game's character runtime
 * (that is step 6, after he picks): each body is its GLB (art/characters/r15/out/r15_<build>_walk.glb, via
 * /api/lab/r15) with its retargeted Idle or Walk, in a row to your right as the camera sees it, facing the camera.
 *   /student/dashboard?r15=idle|walk[&r15side=-1][&r15gap=0.9][&r15set=dl]   (dl: David's body models, lane character-run)
 */
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

const BUILDS = ["girl", "boy"];
const WALK_SPEED = 1.1, WALK_SPAN = 2.4;   // m/s, metres before turning back

export default function R15Preview({ ground, player }: { ground: (x: number, z: number) => number; player: RefObject<THREE.Vector3> }) {
  const q = new URLSearchParams(location.search);
  const walk = q.get("r15") === "walk", side = Number(q.get("r15side")) || 1, gap = Number(q.get("r15gap")) || 0.9;
  // &r15turn=<rad> (lane character-run): turn the row from facing the camera (a side view is 1.5708).
  const turn = Number(q.get("r15turn")) || 0;
  // &r15yaw=<rad>: every body faces this world heading instead (a straight row for a turnaround).
  const yaw = q.get("r15yaw") === null ? null : Number(q.get("r15yaw"));
  // &r15b=girl,girl_g20,girl_g40 (lane character-run): which builds stand in the row.
  const builds = q.get("r15b")?.split(",").filter(b => /^[a-z0-9_]+$/.test(b)) ?? BUILDS;
  return <>{builds.map((b, i) => <Body key={b} build={b} slot={i} walk={walk} side={side} gap={gap} turn={turn} yaw={yaw} ground={ground} player={player} />)}</>;
}

function Body({ build, slot, walk, side, gap, turn, yaw: fixed, ground, player }: { build: string; slot: number; walk: boolean; side: number; gap: number; turn: number; yaw: number | null;
  ground: (x: number, z: number) => number; player: RefObject<THREE.Vector3> }) {
  const gltf = useGLTF(`/api/lab/r15/r15_${new URLSearchParams(location.search).get("r15set") === "dl" ? "dl_" : ""}${build}_walk.glb`);
  const { scene, mixer } = useMemo(() => {
    const s = clone(gltf.scene);
    s.traverse(o => { o.castShadow = true; o.frustumCulled = false; });
    const m = new THREE.AnimationMixer(s);
    const clip = gltf.animations.find(a => a.name === (walk ? "Walk" : "Idle"));
    if (clip) m.clipAction(clip).play();
    return { scene: s, mixer: m };
  }, [gltf, walk]);
  const camera = useThree(s => s.camera);
  const row = useRef<{ base: THREE.Vector3; right: THREE.Vector3; face: number; t0: number } | null>(null);
  const group = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    mixer.update(Math.min(dt, 0.1));
    const t = state.clock.elapsedTime, g = group.current;
    if (!g) return;
    if (!row.current) {
      g.visible = false;
      if (t < 3 || !player.current) return;   // let the follow camera settle on the spawn first
      const p = player.current;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize().multiplyScalar(side);
      const toCam = camera.position.clone().sub(p).setY(0).normalize();
      row.current = { base: p.clone().addScaledVector(right, gap * (slot + 1)), right, face: (fixed ?? Math.atan2(toCam.x, toCam.z)) + turn, t0: t };
      g.visible = true;
    }
    const r = row.current;
    let x = r.base.x, z = r.base.z, yaw = r.face;
    if (walk) {   // all three walk along the row, out and back
      const s = ((t - r.t0) * WALK_SPEED) % (2 * WALK_SPAN), out = s < WALK_SPAN, d = out ? s : 2 * WALK_SPAN - s;
      x += r.right.x * d; z += r.right.z * d;
      yaw = Math.atan2(r.right.x * (out ? 1 : -1), r.right.z * (out ? 1 : -1));
    }
    g.position.set(x, ground(x, z), z);
    g.rotation.y = yaw;
  });
  return <group ref={group} visible={false}><primitive object={scene} /></group>;
}
