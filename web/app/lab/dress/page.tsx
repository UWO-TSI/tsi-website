"use client";

/**
 * /lab/dress: her 2 m body dressed from a look (lane face-hair, lib/game/character/herDress.ts), alone, for close-up
 * stills of every face and hair option. Dev-only via the lab layout.
 *   ?body=girl|boy|today (today's character in the same look, to compare)  ?markers=1 (her model as built)  ?look=<JSON> (its face and head pieces: hair) (parsed like a saved look)  ?events=halloween (wear its event pieces)  ?cam=front|q3r|q3l|sider|sidel|above|below
 * Capture hooks: window.__dressLook(json) swaps the look live, window.__dressCam = { pos, at, fov } frees the camera,
 * window.__dressFace = a face override (face.ts FaceOverride, e.g. { eyeFrame: "closed" }), window.__dressReady is
 * set once she is drawn.
 */
import dynamic from "next/dynamic";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { BASE_URL, FACE_ATLAS_URLS, FACE_ATLAS2_URLS, parseLook, resolveParts, setEventsOpen, usesFacePage2, type CharacterLook } from "@/lib/game/character/look";
import { gltfsOf } from "@/lib/game/gltfsOf";
import Character, { BODY_MATERIAL, COLOUR, HAIR, type CharacterMotion } from "@/components/game/character/Character";
import { loadFacePage, prepareFaceAtlas } from "@/lib/game/character/faceMaterial";
import { HerDress, onHead, todaysHead } from "@/lib/game/character/herDress";
import type { FaceOverride } from "@/lib/game/character/face";

type Cam = { pos: [number, number, number]; at: [number, number, number]; fov: number };
type DressWindow = { __dressLook?: (json: string) => void; __dressCam?: Cam; __dressFace?: FaceOverride | null; __dressReady?: boolean };
/** Her head's centre is about 1.80 m up (girl and boy, g15 h115). */
const H = 1.8;
const CAMS: Record<string, Cam> = {
  front: { pos: [0, H, 1.25], at: [0, H - 0.02, 0], fov: 30 },
  q3r: { pos: [-0.88, H + 0.02, 0.88], at: [0, H - 0.02, 0], fov: 30 },
  q3l: { pos: [0.88, H + 0.02, 0.88], at: [0, H - 0.02, 0], fov: 30 },
  sider: { pos: [-1.25, H, 0], at: [0, H - 0.02, 0], fov: 30 },
  sidel: { pos: [1.25, H, 0], at: [0, H - 0.02, 0], fov: 30 },
  above: { pos: [0, H + 0.75, 1.0], at: [0, H - 0.02, 0], fov: 30 },
  below: { pos: [0, H - 0.75, 1.0], at: [0, H - 0.02, 0], fov: 30 },
  back: { pos: [0, H, -1.25], at: [0, H - 0.02, 0], fov: 30 },
};

function Her({ build, look, face }: { build: string; look: CharacterLook; face: { current: FaceOverride | null } }) {
  const gltf = useGLTF(`/api/lab/r15/r15_dl_${build}_g15_h115.glb`);
  const atlas = useLoader(THREE.TextureLoader, FACE_ATLAS_URLS.creator);
  if (atlas.flipY) prepareFaceAtlas(atlas);
  // ?markers=1: her model as built, David's placed face meshes (the reference for where the face goes).
  const markers = useMemo(() => new URLSearchParams(location.search).get("markers") === "1", []);
  const dress = useMemo(() => markers ? null : new HerDress(clone(gltf.scene), atlas), [gltf, atlas, markers]);
  const raw = useMemo(() => clone(gltf.scene), [gltf]);
  useEffect(() => () => dress?.dispose(), [dress]);
  useEffect(() => {
    if (!dress) return;
    dress.setLook(look);
    if (usesFacePage2(look)) loadFacePage(FACE_ATLAS2_URLS.creator).then(t => dress.setAtlas2(t), () => {});
  }, [dress, look]);
  // The head pieces (hair; today's base GLB for the skull they are fitted to), the hair atlas at the creator's size.
  const parts = useMemo(() => resolveParts(look).filter(p => onHead(p.id)), [look]);
  const loaded = gltfsOf([BASE_URL, ...parts.map(p => p.url)]);
  useEffect(() => HAIR.creatorUp(), []);
  useEffect(() => (parts.some(p => p.map) ? HAIR.wear(true) : undefined), [parts]);
  useEffect(() => { if (parts.some(p => p.colour)) COLOUR.ensure(); }, [parts]);
  useEffect(() => dress?.setHead(parts, loaded.slice(1).map(g => g.scene), todaysHead(loaded[0].scene), BODY_MATERIAL), [dress, parts, loaded]);
  useFrame((_, dt) => {
    dress?.update(dt, null, { face: face.current });
    (window as DressWindow).__dressReady = true;
  });
  return <primitive object={dress ? dress.root : raw} />;
}

/** Module scope (the react compiler forbids writing through hook values). */
function aim(p: THREE.PerspectiveCamera, c: Cam) {
  p.position.set(...c.pos);
  p.lookAt(...c.at);
  if (p.fov !== c.fov) { p.fov = c.fov; p.updateProjectionMatrix(); }
}
function Camera({ cam }: { cam: string }) {
  const { camera } = useThree();
  useFrame(() => aim(camera as THREE.PerspectiveCamera, (window as DressWindow).__dressCam ?? CAMS[cam] ?? CAMS.front));
  return null;
}

/** Today's character in the same look (?body=today): its own runtime, standing still, the creator's face size. */
function Today({ look }: { look: CharacterLook }) {
  const motion = useRef<CharacterMotion>({ speed: 0, yaw: 0, lift: 0, pose: null, play: null });
  useFrame(() => { (window as DressWindow).__dressReady = true; });
  return <Character look={look} motion={motion} faceSize={1024} lod={false} keepFace />;
}

function DressLab() {
  const q = useMemo(() => new URLSearchParams(location.search), []);
  const [look, setLook] = useState(() => { setEventsOpen(new Set(q.get("events")?.split(",") ?? [])); try { return parseLook(JSON.parse(q.get("look") ?? "{}")); } catch { return parseLook({}); } });
  const face = useRef<FaceOverride | null>(null);
  useEffect(() => {
    const w = window as DressWindow;
    w.__dressLook = json => { w.__dressReady = false; setLook(parseLook(JSON.parse(json))); };
    Object.defineProperty(w, "__dressFace", { configurable: true, get: () => face.current, set: v => { face.current = v; } });
  }, []);
  return <div style={{ position: "fixed", inset: 0, zIndex: 50, background: "#cfe3ea" }}>
    <Canvas shadows dpr={1} gl={{ antialias: true }} camera={{ fov: 30, near: 0.05, far: 50 }}>
      <color attach="background" args={["#cfe3ea"]} />
      <hemisphereLight args={["#92c2f6", "#b5a77a", 0.58 * Math.PI]} />
      <ambientLight intensity={0.05 * Math.PI} />
      <directionalLight position={[2.0, 4.4, 3.2]} intensity={3.8} color="#ffe0b4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-1} shadow-camera-right={1} shadow-camera-top={3} shadow-camera-bottom={-1} />
      <Camera cam={q.get("cam") ?? "front"} />
      <Suspense fallback={null}>{q.get("body") === "today" ? <Today look={look} /> : <Her build={q.get("body") === "boy" ? "boy" : "girl"} look={look} face={face} />}</Suspense>
    </Canvas>
  </div>;
}
export default dynamic(() => Promise.resolve(DressLab), { ssr: false });
