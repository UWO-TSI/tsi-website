"use client";
/**
 * David's own body model (2026-11-15, art/characters/r15/build_models.py) drawn as the player in place of today's
 * character, behind the dev ?body= switch: girth 15 with the 1.15 head (ledger row 346), 2.07 m on the R15 rig. It plays
 * today's whole clip set through the same state machine (ClipRig: poses, one-shots, holds, the upper body) and holds
 * what today's body holds in its sockets (retarget-r15.mjs carries them over). Its clips are today's retargeted
 * (stand-ins) with the Studio-authored ones laid over them by name (roblox-anim.mjs). Dev only (the GLB comes through
 * the dev-only /api/lab/r15 route); no outfits, hair or painted face yet.
 */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { SEAT_CLIPS, type CharacterMotion, type ClipName } from "@/lib/game/character/clips";
import { toolByKey } from "@/lib/game/tools";
import { CHARACTER_SCALE, ClipRig, HeldGear, type HeldView, type WeaponView } from "./Character";

export const MODEL_BODY_HEIGHT = 2.07;
/**
 * What she holds against today's size in the world (lane body-2m phase 3, audit item 4: 1.3 to 1.5x; David 2026-11-28:
 * "the fishing rod and tools need to be bigger in the avatars hand"): the rod (with its own ROD_SCALE), net, shovel,
 * pickaxe, weapon and leaf through her sockets, and the bobber with them. Dev ?bodygrow=<k> tries another size.
 */
const HELD_GROW = (process.env.NODE_ENV === "development" && typeof location !== "undefined" && Number(new URLSearchParams(location.search).get("bodygrow"))) || 1.4;
const SOCKET_SCALE = CHARACTER_SCALE * HELD_GROW;

/** Dev (David, 2026-11-15): the player wears his own body model; ?body=girl for the girl, ?body=old for today's character. */
function devBody(): "boy" | "girl" | null {
  if (process.env.NODE_ENV !== "development" || typeof location === "undefined") return null;
  const q = new URLSearchParams(location.search).get("body");
  return q === "old" ? null : q === "girl" ? "girl" : "boy";
}
export const DEV_BODY = devBody();
/**
 * Dev evidence hooks (lane body-2m): ?bodyheld=<tool key> puts that tool in her hand and ?bodyleaf=1 gives her the leaf;
 * window.__body is her motion (set `play` for a one-shot) and window.__bodyForce is laid over it every frame (a pose,
 * a move, the leaf's size).
 */
const DEV_HELD = (() => {
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search) : null, t = toolByKey(q?.get("bodyheld"));
  return { held: t ? { url: t.model, hold: t.kind } as HeldView : null, leaf: q?.get("bodyleaf") === "1" };
})();
type DevWindow = { __body?: CharacterMotion; __bodyForce?: Partial<CharacterMotion> };

/**
 * Where each seat clip puts her seat above her feet (m): the lowest point of her hips and thighs (her back, lying) in
 * the clip's first frame, measured on her own body once it loads. seatY - floor - this lifts her onto the furniture.
 */
const SEAT = new Map<string, number>();
export const modelSeatHeight = (clip: ClipName) => SEAT.get(clip) ?? 0;
const SEAT_PARTS = /^(LowerTorso|UpperTorso|LeftUpperLeg|RightUpperLeg)_Geo$/;
function measureSeats(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const s = clone(scene), m = new THREE.AnimationMixer(s), box = new THREE.Box3(), part = new THREE.Box3();
  const parts: THREE.Object3D[] = [];
  s.traverse(o => { if (SEAT_PARTS.test(o.name)) parts.push(o); });
  for (const c of clips) {
    if (!SEAT_CLIPS.has(c.name)) continue;
    m.stopAllAction();
    m.clipAction(c).reset().play();
    m.update(0);
    s.updateMatrixWorld(true);
    box.makeEmpty();
    for (const o of parts) box.union(part.setFromObject(o, true));
    SEAT.set(c.name, box.min.y);
  }
  m.stopAllAction();
}

export default function ModelBody({ build, motion, walkSpeed, weapon = null, held = null, leaf = false }: {
  build: "boy" | "girl"; motion: RefObject<CharacterMotion>; walkSpeed: number; weapon?: WeaponView | null; held?: HeldView | null; leaf?: boolean }) {
  const gltf = useGLTF(`/api/lab/r15/r15_dl_${build}_g15_h115_clips.glb`);
  const rig = useMemo(() => {
    const s = clone(gltf.scene), bones: THREE.Bone[] = [];
    s.traverse(o => { o.castShadow = true; o.frustumCulled = false; if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone); });
    const socket = (name: string) => { const o = s.getObjectByName(name)!; o.scale.setScalar(SOCKET_SCALE); return o; };
    if (!SEAT.size) measureSeats(gltf.scene, gltf.animations);
    return new ClipRig(s, gltf.animations, bones, { R: socket("Socket_R_Hand"), L: socket("Socket_L_Hand"), Back: socket("Socket_Back") });
  }, [gltf]);
  useEffect(() => () => rig.stop(), [rig]);
  const group = useRef<THREE.Group>(null);
  // Before the default frame work (-1), as today's body: what reads this frame's pose (the rod's tip) sees it.
  useFrame((_, dt) => {
    const m = motion.current, g = group.current;
    if (!m || !g) return;
    const w = window as DevWindow;
    w.__body = m;
    if (w.__bodyForce) Object.assign(m, w.__bodyForce);
    g.rotation.y = m.yaw;
    g.position.y = m.lift;
    rig.animate(Math.min(dt, 0.1) * (m.rate ?? 1), m, walkSpeed);
  }, -1);
  return <group ref={group}>
    <primitive object={rig.root} />
    <HeldGear rig={rig} motion={motion} weapon={weapon} held={held ?? DEV_HELD.held} leaf={leaf || DEV_HELD.leaf} scale={SOCKET_SCALE} remote={false} body={MODEL_BODY_HEIGHT} gear={HELD_GROW} />
  </group>;
}
