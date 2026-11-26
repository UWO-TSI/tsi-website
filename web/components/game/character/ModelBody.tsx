"use client";
/**
 * David's own body models (2026-11-15, art/characters/r15/build_models.py) drawn as the player in place of today's
 * character: 2.0 m tall on the R15 rig, playing the retargeted Idle, Walk and Run by the player's speed. Dev only
 * (the GLBs come through the dev-only /api/lab/r15 route); no outfits, hair or painted face yet.
 */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { locomotion, tempo, type CharacterMotion } from "@/lib/game/character/clips";

export const MODEL_BODY_HEIGHT = 2.0;
const FADE = 0.2;
/**
 * Dev (lane character-run rounds 3 and 4): ?girth=15|20|40 wears the wider builds, &head=1.15 the bigger head
 * (art/characters/r15/build_models.py girth=N head=H: out/r15_dl_<build>_g<N>[_h<H*100>]_walk.glb).
 */
const GIRTH = (() => {
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
  const g = q?.get("girth"), h = Math.round(Number(q?.get("head")) * 100);
  return (g && /^\d{1,2}$/.test(g) && g !== "0" ? `_g${g}` : "") + (h > 0 && h !== 100 ? `_h${h}` : "");
})();
type Loco = "Idle" | "Walk" | "Run";

export default function ModelBody({ build, motion, walkSpeed }: { build: "boy" | "girl"; motion: RefObject<CharacterMotion>; walkSpeed: number }) {
  const gltf = useGLTF(`/api/lab/r15/r15_dl_${build}${GIRTH}_walk.glb`);
  const { scene, mixer, actions } = useMemo(() => {
    const s = clone(gltf.scene);
    s.traverse(o => { o.castShadow = true; o.frustumCulled = false; });
    const m = new THREE.AnimationMixer(s);
    const a: Partial<Record<Loco, THREE.AnimationAction>> = {};
    for (const c of gltf.animations) if (c.name === "Idle" || c.name === "Walk" || c.name === "Run") a[c.name] = m.clipAction(c);
    return { scene: s, mixer: m, actions: a };
  }, [gltf]);
  const current = useRef<Loco | null>(null);
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const m = motion.current, g = group.current;
    if (!m || !g) return;
    const next = locomotion(m.speed, walkSpeed, current.current);
    if (next !== current.current) {
      actions[next]?.reset().fadeIn(FADE).play();
      if (current.current) actions[current.current]?.fadeOut(FADE);
      current.current = next;
    }
    const a = actions[next];
    if (a) a.setEffectiveTimeScale(tempo(next, m.speed, walkSpeed));
    mixer.update(Math.min(dt, 0.1) * (m.rate ?? 1));
    g.rotation.y = m.yaw;
  });
  return <group ref={group}><primitive object={scene} /></group>;
}
