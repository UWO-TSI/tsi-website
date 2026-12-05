"use client";

/**
 * Foraging nodes and bugs on an island (specs/peaceful-loop.md §3–4; specs/polish/forage-craft-museum.md).
 * Every node rolls a roster species per member and real hour (random rarity, hourly personal respawn, row 83: each
 * player's own instance; lib/game/peaceful.ts). Rare rolls give a diegetic tell: a sparkle (stronger on High) and a
 * soft chime when you come near. Bugs use the ACNH critter models (Critters.SPECIES) and sneak-and-swing: rush in and
 * they fly off; crouch (Ctrl, or C) to tiptoe, then the net. The server rolls and records each harvest (the node's own
 * roll when signed out, kept in this browser).
 *
 * Every act lands on its clip's contact frame (lib/game/actTiming.ts), never on the key press: shaking a tree wobbles
 * it on the first push (the shake belongs to the tree, on the world clock: lib/game/treeShake.ts), leaf bits fall out
 * of its crown and the fruit hanging nearest you (or a branch) lets go, bounces and rolls to rest at your feet
 * (lib/game/forageWorld.ts); picking something up takes it at the grab, and only once the server has said it's yours,
 * lifting it into the picker's hand (lib/game/forageLift.ts) for the Bag's fly-in and the reward card. A full bag
 * leaves it where it is, with the note over it.
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { GLBProp, NatureMushroom } from "../NatureModels";
import { ModelFlock, addToFlock, endFlock, showOwn, startFlock, type Flock } from "../InstancedNature";
import { SPECIES as CRITTERS } from "../Critters";
import { worldModel } from "@/lib/game/world/active";
import { useMoveParticles } from "../movement/moveFx";
import { useGlowParticles } from "../GlowFx";
import { AudioManager } from "@/lib/game/audio";
import { collect, harvestNode, localCollections, localRecord } from "@/lib/game/collections";
import { refreshHudWallet } from "@/lib/game/hudStore";
import { bagRoom } from "@/lib/game/bagStore";
import { MINING, ROSTER, toolOf } from "@/lib/collections/roster";
import { isBuried } from "@/lib/progression/facts";
import { forageSize } from "@/lib/collections/rolls";
import { bugReaction, fleeRadius, hasClue, hourKey, nodeAvailable, rollNode } from "@/lib/game/peaceful";
import { setPeacefulTarget, type PeacefulTarget } from "@/lib/game/peacefulNear";
import type { Biome, Species } from "@/lib/collections/roster";
import type { WorldMoment } from "@/lib/collections/logic";
import type { ClipName } from "@/lib/game/character/clips";
import { worldTime } from "@/lib/game/worldClock";
import { FLEE_TIME, WARY_HOP, carryBugs, fleeAt, waryHop, type FleePose } from "@/lib/game/bugFlee";
import { FRUIT_MODEL, fruitTree, hangAt, nearestHang, type Point, type TreeSpot } from "@/lib/game/treeFruit";
import { flowerUrl } from "@/lib/game/natureParts";
import { SHAKE, WORLD_SHAKES, fallAt, restPoint, type Fall } from "@/lib/game/treeShake";
import { bodyBag, contactDelay, hitDelays, landAt } from "@/lib/game/actTiming";
import { addDrop, addHole, dropsFor, dropsVersion, fallenOf, holeFrame, holeOpacity, holesNow, pruneHoles, removeDrop, setFallen, subscribeDrops, type Drop, type Hole } from "@/lib/game/forageWorld";
import { LIFT, handOf, liftMs, liftPose, palm, type Lift } from "@/lib/game/forageLift";
import { shakeCamera } from "@/lib/game/cameraJuice";
import { FACE, seedAt, type Recipe } from "@/lib/game/fx/particles";
import { CHIPS, CHIP_TINT, DIG_RISE, FLOWER_TINT, GLINT, GLINT_EVERY, GLINT_TINT, LIFT_PUFF, PETALS, ROCK_DUST, SAND_BURST, SAND_GRAINS, SAND_TINT, STRIKE_PUFF } from "@/lib/game/forageFx";
import { hash01 } from "@/lib/game/worldFx";
import { PIT, digScuff, digTwitch, pitDepth, pitWidth } from "@/lib/game/digMark";
import { IDLE_MS, barDrain, barHit, digGrowth, nextPace, strokeRate, type Digging } from "@/lib/game/digBar";
import { toolByKey } from "@/lib/game/tools";
import { RARITY_RANK } from "@/lib/rarity";
import { CLIP_BY_NAME } from "@/lib/game/character/look";
import DigMark, { LIFT_ORDER, Pit, posePit } from "./DigMark";
import { TREE_WIND, WORLD_SNOW, leafTintHex, prepareModel } from "@/lib/game/modelMaterials";
import TreeFruit, { FRUIT_REST_RADIUS, type HangingFruit } from "./TreeFruit";

export interface NodeSpec { id: string; x: number; z: number; biomes: Biome[]; categories: Species["category"][]; /** Tree canopy (fruit hangs up here). */ canopy?: boolean; /** Always this species (a tree's branch) instead of a roster roll. */ drop?: Species; /** Only these species (keys) can roll here (the new world's rocks: stone or iron). */ only?: readonly string[]; /** The tree a canopy node belongs to: its fruit hangs in this tree's crown. */ tree?: TreeSpot }

const HARVEST_KEY = "tsi.forage.harvested.v1";
function readHarvested(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(HARVEST_KEY) ?? "{}") as Record<string, string>; } catch { return {}; }
}
/** Each bug as the world draws it: in the new world our cheap model (worldModel; David, 2026-10-27: small in the world,
 * the old one in every close-up, so the trophy case and the icons keep Critters' own). */
const MODEL_OF = new Map(CRITTERS.map(c => [c.key, { ...c, model: worldModel(c.model) }]));
/** A bug model at its scale: the bugs that draw together (ModelFlock). */
const FLOCK_OF = new Map([...MODEL_OF.values()].map(c => [c.key, `${c.model}|${c.scale}`]));
/** How near you stand to pick by hand, to shake a tree (its trunk blocks at 0.65), and to pick up what fell. */
const REACH = 1.7, TREE_REACH = 1.25, DROP_REACH = 1.35;
const BRANCH_URL = "/assets/game/props/branch.glb";
/** The branch is authored at the character rig's scale (CHARACTER_SCALE, like the workbench's). */
const BRANCH_SCALE = 1.3, BRANCH_RADIUS = 0.05;

/** The rock outcrops a shovel strikes (art/props-enemies/build_forage.py): one per material, and the bare one it leaves. */
/** Mining's rocks (the cave update, MINING) are build_mining.py's (stone, iron, spent); until then build_forage.py's outcrops. */
const NEW_ROCKS: Readonly<Record<string, string>> = { rock_stone: "rock-stone", rock_iron_nugget: "rock-iron" };
const OUTCROP = (key: string) => `/assets/game/forage/${MINING && NEW_ROCKS[key] ? NEW_ROCKS[key] : `outcrop-${key}`}.glb`;
const SPENT_OUTCROP = MINING ? "/assets/game/forage/rock-spent.glb" : "/assets/game/forage/outcrop-spent.glb";
/** Their face is authored toward Blender's -Y (glTF +Z): turned to face the way you come at them (the node stands in front of its boulder, -z). */
const OUTCROP_YAW = Math.PI;
/** What a struck rock is doing: performance.now() of its last hit (the flinch) and whether its material has come out. */
interface Struck { hit: number; taken: boolean }
const STRUCK_MS = 200;
/** Module scope (the react compiler forbids writing through hook values): the rock flinches at the hit and settles back; once its material is out it shows the bare rock. */
function strikeRock(g: THREE.Group | null, ore: THREE.Group | null, bare: THREE.Group | null, s: Struck | undefined, spent: boolean, now: number) {
  if (!g) return;
  const k = s ? (now - s.hit) / STRUCK_MS : 1;
  const j = k >= 0 && k < 1 ? Math.sin(k * Math.PI) * (1 - k) : 0;
  g.scale.set(1.3 * (1 + 0.05 * j), 1.3 * (1 - 0.1 * j), 1.3 * (1 + 0.05 * j));
  if (ore) ore.visible = !s?.taken;
  if (bare) bare.visible = spent || !!s?.taken;
}
/** A rock node: its outcrop with the material showing (or the bare rock, spent for the hour), flinching when struck. */
function Outcrop({ sp, at, nodeId, struck, spent = false }: { sp: Species; at: [number, number, number]; nodeId: string; struck: ReadonlyMap<string, Struck>; spent?: boolean }) {
  const group = useRef<THREE.Group>(null), ore = useRef<THREE.Group>(null), bare = useRef<THREE.Group>(null);
  useFrame(() => strikeRock(group.current, ore.current, bare.current, struck.get(nodeId), spent, performance.now()));
  return <group ref={group} position={at} rotation={[0, OUTCROP_YAW, 0]} scale={1.3}>
    {!spent && <group ref={ore}><GLBProp url={OUTCROP(sp.key)} /></group>}
    <group ref={bare} visible={spent}><GLBProp url={SPENT_OUTCROP} /></group>
  </group>;
}

/**
 * A dig spot (a buried find, m3), lib/game/digMark.ts: on sand and on dirt a scuff of turned ground (David 2026-10-28:
 * "way more subtle and small and lower opacity", "should look natural and hard to find usually"; r3, the sand's "make
 * it similar to the dirt") Faint and see-through, a shade darker than the ground, twitching a little now and then ("make
 * it move or twitch a lil bit"). Shared, so the spots cost one material each.
 */
const crackLooks = new Map<boolean, THREE.MeshStandardMaterial>();
const crackLook = (soil: boolean) => {
  let m = crackLooks.get(soil);
  if (!m) crackLooks.set(soil, m = new THREE.MeshStandardMaterial({ name: "DigSpot", color: soil ? "#3d2c1d" : "#7a5c3b", roughness: 1, metalness: 0, side: THREE.DoubleSide,
    transparent: true, opacity: soil ? 0.28 : 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  return m;
};
const SCUFFS = Array.from({ length: 8 }, (_, f) => digScuff(f * 7 + 3));
const stillDig = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** The scuff twitches a little now and then (digTwitch; not under reduced motion). */
function twitchSpot(mesh: THREE.Mesh | null, seed: number) {
  if (!mesh || stillDig) return;
  const { scale, turn } = digTwitch(performance.now() / 1000, seed);
  mesh.scale.setScalar(scale);
  mesh.rotation.y = seed * 1.3 + turn;
}
function DigSpot({ at, seed, soil }: { at: [number, number, number]; seed: number; soil: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => twitchSpot(mesh.current, seed));
  return <mesh ref={mesh} geometry={SCUFFS[Math.floor(hash01(seed, 7) * 8) % 8]} material={crackLook(soil)} position={[at[0], at[1] + 0.02, at[2]]} rotation={[0, seed * 1.3, 0]} renderOrder={2} receiveShadow />;
}

/**
 * A dug hole, filling back in on the world clock (lib/game/forageWorld.ts): its pit (DigMark's, round 7) getting
 * shallower through its stages (holeFrame) and closing over its last share (holeOpacity).
 */
function fillHole(g: THREE.Group | null, hole: Hole) {
  const age = worldTime() - hole.t0, f = holeFrame(age);
  if (f < 0) { if (g) g.visible = false; return; }
  const grown = hole.grown ?? 1;
  posePit(g, holeOpacity(age) * pitWidth(grown), pitDepth(grown) * (1 - f / 9));
}
function HoleDecal({ hole }: { hole: Hole }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => fillHole(g.current, hole));
  return <Pit ref={g} at={hole} soil={!!hole.soil} />;
}
/** Every hole still filling; the filled ones are let go from a timer, never the frame loop. */
function Holes() {
  const v = useSyncExternalStore(subscribeDrops, dropsVersion, () => 0);
  const list = useMemo(() => [...holesNow()], [v]); // eslint-disable-line react-hooks/exhaustive-deps -- v is the store's version
  useEffect(() => { const t = window.setInterval(() => pruneHoles(worldTime()), 5000); return () => window.clearInterval(t); }, []);
  return <>{list.map(h => <HoleDecal key={`${h.id}:${h.t0}`} hole={h} />)}</>;
}

/** Something leaving the world for a hand that isn't its node's own model (a rock's material, a dug-up shell). */
/** `buried`: where a dig's find lies in its hole until it comes up (round 7: "it should show in the hole as you dig"). */
interface Piece { key: string; url: string; scale: number; buried?: Point }
const _pieceOut = { x: 0, y: 0, z: 0, scale: 1 };
function placePiece(g: THREE.Group | null, lift: Lift | undefined, piece: Piece, now: number) {
  if (!g) return;
  const { scale, buried: b } = piece;
  if (!lift && b) { g.visible = true; g.position.set(b.x, b.y, b.z); g.scale.setScalar(scale); return; }
  if (!lift || !liftPose(lift, now, _pieceOut)) { g.visible = false; return; }
  g.visible = true;
  g.position.set(_pieceOut.x, _pieceOut.y, _pieceOut.z);
  g.scale.setScalar(scale * _pieceOut.scale);
  g.rotation.y = (now - lift.t0) * 0.006;
}
function LiftedPiece({ piece, lifts }: { piece: Piece; lifts: ReadonlyMap<string, Lift> }) {
  const { scene } = useGLTF(piece.url);
  const buried = !!piece.buried;
  const model = useMemo(() => {
    const m = prepareModel(scene, piece.url, undefined, "none");
    // In its pit it is drawn under the pit's lid (DigMark), so the ground never covers it.
    if (buried) m.traverse(o => { o.renderOrder = LIFT_ORDER; });
    return m;
  }, [scene, piece.url, buried]);
  const group = useRef<THREE.Group>(null);
  useFrame(() => placePiece(group.current, lifts.get(piece.key), piece, performance.now()));
  return <group ref={group} visible={false}><primitive object={model} /></group>;
}

const buried = isBuried;
/** Just over a tree's crown (where a rare tree's sparkle shows): its highest fruit, sized with the tree. */
function crownTop(n: NodeSpec, models?: readonly string[]): number {
  const tree = n.tree && fruitTree(n.tree, 0, models);
  return tree ? Math.max(...tree.hang.map(h => h[1])) * tree.scale + 0.5 : 2.6;
}

/** A node's model where it lies, at its group's origin (the group lifts it into a hand when it's taken). */
function NodeVisual({ sp, canopy }: { sp: Species; canopy?: boolean }) {
  if (sp.category === "fruit") {
    // Up in a crown it is TreeFruit's; on the ground (a coconut on the sand) it lies there, a little tipped over.
    // Fruit with no model (the berries) grows on no node yet.
    const url = FRUIT_MODEL[sp.key];
    return canopy || !url ? null : <GLBProp url={url} position={[0, -0.02, 0]} rotation={[0.35, sp.position * 2.1, 0.2]} scale={0.55} />;
  }
  if (sp.sub === "wood") return null; // still up in the tree until it's shaken
  if (sp.sub === "mushroom") return <NatureMushroom position={[0, 0, 0]} species={sp.key} seed={sp.position} />;
  // Rocks are their Outcrop and a buried find its DigSpot: neither goes into the hand itself.
  if (buried(sp) || sp.category === "mineral") return null;
  if (sp.model) return <GLBProp url={sp.model} position={[0, 0.02, 0]} scale={1} />;
  // A flower to pick: one bloom of its own kind (the cluster's ACNH models), a little smaller than a cluster's.
  if (sp.sub === "flower") return <GLBProp url={flowerUrl(sp.key)} position={[0, 0, 0]} rotation={[0, sp.position * 1.7, 0]} scale={0.42} />;
  return null;
}

const _fall: Fall = { x: 0, y: 0, z: 0, spin: 0 }, _liftOut = { x: 0, y: 0, z: 0, scale: 1 };
/** Module scope (the react compiler forbids writing through hook values): a fallen branch where its fall has it. */
function placeBranch(g: THREE.Group | null, d: Drop, lift: Lift | undefined, now: number) {
  if (!g) return;
  const t = worldTime() - d.t0;
  if (t < 0) { g.visible = false; return; }
  const phase = fallAt(d.from, d.rest, d.groundY, BRANCH_RADIUS, t, _fall);
  g.visible = true;
  g.position.set(_fall.x, _fall.y - BRANCH_RADIUS, _fall.z);
  // Tumbling end over end on the way down, then lying along its rest heading, rolling about its own length.
  g.rotation.set(phase === "falling" ? _fall.spin * 1.4 : _fall.spin * 0.6, d.yaw, phase === "falling" ? Math.sin(_fall.spin) * 0.6 : 0, "YXZ");
  let s = BRANCH_SCALE;
  if (lift && !liftPose(lift, now, _liftOut)) { g.visible = false; return; }
  if (lift) { g.position.set(_liftOut.x, _liftOut.y, _liftOut.z); s *= _liftOut.scale; }
  g.scale.setScalar(s);
}

function FallenBranch({ drop, lifts }: { drop: Drop; lifts: ReadonlyMap<string, Lift> }) {
  const { scene } = useGLTF(BRANCH_URL);
  const model = useMemo(() => prepareModel(scene, BRANCH_URL), [scene]);
  const group = useRef<THREE.Group>(null);
  useFrame(() => placeBranch(group.current, drop, lifts.get(drop.nodeId), performance.now()));
  return <group ref={group} visible={false}><primitive object={model} /></group>;
}

/** Module scope (the react compiler forbids writing through hook values): each bug into its flock (ModelFlock), or drawn alone while it flees (fading), is lifted into a hand or is hidden. */
function fillFlocks(bugs: readonly LiveBug[], live: ReadonlyMap<string, LiveBug>, groups: ReadonlyMap<string, THREE.Group>, lifts: ReadonlyMap<string, Lift>, flocks: Map<string, Flock>) {
  flocks.forEach(startFlock);
  for (let i = 0; i < bugs.length; i++) {
    const bug = live.get(bugs[i].id), g = groups.get(bugs[i].id);
    if (!g) continue;
    const flock = flocks.get(FLOCK_OF.get(bugs[i].sp.key)!);
    const flocked = !!flock && !!bug && g.visible && !bug.fled && !bug.faded && !lifts.has(bug.id) && addToFlock(flock, g);
    showOwn(g, !flocked);
  }
  flocks.forEach(endFlock);
}

interface LiveBug {
  id: string; sp: Species; x: number; z: number; baseY: number; fled: boolean; fleeT: number;
  /** The escape: where it took off, which way (away from you) and which way it curves. */
  fx: number; fy: number; fz: number; dir: number; side: number;
  /** The wary tell: seconds into its hop (-1 none), and whether it's wary now (the hop fires on the edge). */
  hopT: number; wary: boolean;
  /** Its materials were faded (an escape): restore them when the slot respawns. */
  faded: boolean;
  /** Its "net it" prompt, reused every frame. */
  target: PeacefulTarget;
}
const CRAWL = new Set(["crawl"]);
const _flee: FleePose = { x: 0, y: 0, z: 0, yaw: 0, opacity: 1 };

/**
 * Module scope (the react compiler forbids writing through hook values): fade a bug's own materials. Its rare
 * sparkle is not faded but dropped the moment it flees: a glow trailing off with the bug read as a lit orb flying away.
 */
function fade(group: THREE.Group, opacity: number, sparkle = opacity >= 1) {
  // Every frame of an escape: one traverse callback and no material arrays (no allocation in the frame loop).
  _fadeTo.opacity = opacity; _fadeTo.sparkle = sparkle;
  group.traverse(fadeOne);
  group.visible = opacity > 0.01;
}
const _fadeTo = { opacity: 1, sparkle: true };
function fadeOne(o: THREE.Object3D) {
  if ((o as THREE.Sprite).isSprite) { o.visible = _fadeTo.sparkle; return; }
  const mesh = o as THREE.Mesh;
  if (!mesh.isMesh) return;
  const m = mesh.material;
  if (Array.isArray(m)) for (let i = 0; i < m.length; i++) fadeMaterial(m[i], _fadeTo.opacity);
  else fadeMaterial(m, _fadeTo.opacity);
}
function fadeMaterial(m: THREE.Material, opacity: number) {
  // The critter models are opaque: blend only while fading.
  const blend = opacity < 1;
  if (m.transparent !== blend) { m.transparent = blend; m.depthWrite = !blend; m.needsUpdate = true; }
  m.opacity = opacity;
}
/** Module scope (the react compiler forbids writing through hook values): start and end a thing's lift into a hand. */
const setLift = (lifts: Map<string, Lift>, id: string, lift: Lift) => { lifts.set(id, lift); };
const setStruck = (struck: Map<string, Struck>, id: string, at: number) => { const s = struck.get(id); if (s) s.hit = at; else struck.set(id, { hit: at, taken: false }); };
const takeOre = (struck: Map<string, Struck>, id: string) => { const s = struck.get(id); if (s) s.taken = true; else struck.set(id, { hit: -1e9, taken: true }); };
const endLift = (lifts: Map<string, Lift>, id: string) => { lifts.delete(id); };
/** Module scope: a node (or a netted bug) on its way into the hand; false once it's gone in. */
function liftGroup(g: THREE.Group, lift: Lift, now: number, base: number): boolean {
  const on = liftPose(lift, now, _liftOut);
  g.position.set(_liftOut.x, _liftOut.y, _liftOut.z);
  g.scale.setScalar(base * _liftOut.scale);
  g.visible = on;
  return on;
}
/** Module scope: every lift's group posed, through Map.forEach and one callback (no iterator or entry arrays a frame). */
const _lifting = { nodes: null as ReadonlyMap<string, THREE.Group> | null, bugs: null as ReadonlyMap<string, THREE.Group> | null, now: 0 };
function liftOne(lift: Lift, id: string) {
  const g = _lifting.nodes!.get(id) ?? _lifting.bugs!.get(id);
  if (g) liftGroup(g, lift, _lifting.now, g.userData.base ?? 1);
}
function liftAll(lifts: ReadonlyMap<string, Lift>, nodes: ReadonlyMap<string, THREE.Group>, bugs: ReadonlyMap<string, THREE.Group>, now: number) {
  _lifting.nodes = nodes; _lifting.bugs = bugs; _lifting.now = now;
  lifts.forEach(liftOne);
}

/** The Dig clip's length (ms at rate 1): one spade stroke. */
const STROKE_MS = (CLIP_BY_NAME.get("Dig")?.length ?? 1.3) * 1000;
/** Module scope (the react compiler forbids writing through hook values): every dig under way drains a frame's worth. */
const _drain = { dt: 0 };
function drainDig(act: Act) { if (act.dig && !act.dig.done) act.dig.fill = barDrain(act.dig.fill, _drain.dt, act.dig.tier); }
/** How far down a dig's find lies: a common PIT.bury, deeper the longer it takes (round 8). */
const buryOf = (d: Digging) => PIT.bury * digGrowth(1, d.kind);
/** The way from where the digger first stood to the spot (the dirt is thrown that way). */
function awayOf(act: Act): [number, number] {
  const dx = act.at.x - act.actor.x, dz = act.at.z - act.actor.z, l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

/** What a gathering act is: shake a tree, pick up what's lying there, pick by hand, strike a rock, dig, net a bug. */
type ActKind = "shake" | "pickup" | "pick" | "strike" | "dig" | "net";
/** One act in flight (written by events and timers, read by the frame loop). */
interface Act {
  kind: ActKind; nodeId: string; clip: ClipName; sp: Species;
  /** performance.now() of the contact frame, and the server's answer when it has come. */
  contactAt: number; answer: { ok: boolean; at: number } | null; landed: boolean;
  /** The one acting: where they stood and which way they faced (the hand the thing goes to is theirs). */
  actor: Point & { yaw: number };
  /** Where the thing lies (its lift starts here). */
  at: Point;
  /** A dig (treasure round 6): clicked on until it's full, in the world; the find comes up at the end. `soil`: in dirt. */
  dig?: Digging; soil?: boolean;
  /** What the server said it was (or this browser's roll, signed out), once it has answered yes. */
  result?: { got: Species; size: number | null; isNew: boolean; recipe: { id: string; name: string } | null;
    /** A dig that turned up coins or a gem (lib/collections/digLoot.ts): it goes to the wallet, not the bag. */
    purse?: { currency: "coins" | "gems"; amount: number } };
}

// ── Effects (our particle pack, on the object they belong to) ──────────────────────────────────────────────────────
/** Leaf bits shaken out of a crown: a few at a time, tumbling down through the leaves on the shared wind. */
const LEAF_FALL: Recipe = { sprite: "leafBits", count: [4, 5], life: [1.5, 2.3], size: [0.34, 0.44], grow: 1, speed: [0.25, 0.8], spread: Math.PI, up: [-0.3, 0.3],
  gravity: 0.55, drag: 1.6, wind: 0.9, spin: 2.2, fps: 9, alpha: 1, face: FACE.billboard, jitter: 0.85, rise: [-0.25, 0.45] };
const LEAF_SINGLE: Recipe = { ...LEAF_FALL, sprite: "leaf", count: [3, 4], size: [0.2, 0.26], fps: 12 };
const PETAL_FALL: Recipe = { ...LEAF_FALL, sprite: "petal", size: [0.18, 0.24], count: [5, 7], gravity: 0.4, fps: 8 };
const SNOW_FALL: Recipe = { sprite: "snow", count: [3, 4], life: [0.7, 0.95], size: [0.5, 0.7], grow: 1.5, speed: [0.2, 0.5], spread: Math.PI, up: [-0.6, -0.2],
  gravity: 1.4, drag: 2.2, wind: 0.5, alpha: 0.9, face: FACE.billboard, jitter: 0.8, rise: [-0.3, 0.3] };
/** A fallen fruit's landing: a small puff of whatever it lands on. */
const THUD: Recipe = { sprite: "dustLow", count: [3, 4], life: [0.35, 0.45], size: [0.32, 0.4], grow: 1.4, speed: [0.6, 1], spread: 0, up: [0, 0.05], gravity: 0, drag: 5,
  wind: 0.4, lift: 0.05, alpha: 0.75, face: FACE.standing, jitter: 0.04 };
const SNOW_TINT = 0xf4f8fc, PETAL_TINT = 0xf5b8cf, DUST_TINT = 0xd6c8a4;

export default function VillageLife({ nodes, bugNodes, moment, member, player, ground, highTier, active, treeModels }: {
  nodes: readonly NodeSpec[]; bugNodes: readonly NodeSpec[]; moment: WorldMoment; member: string;
  player: React.RefObject<THREE.Vector3>; ground: (x: number, z: number) => number; highTier: boolean; active: boolean;
  /** The tree models this season draws (SEASON_TREES): the fruit hangs in the crown the tree shows. */
  treeModels?: readonly string[];
}) {
  const [hour, setHour] = useState(() => hourKey(new Date()));
  const [harvested, setHarvested] = useState<Record<string, string>>(readHarvested);
  useEffect(() => { const t = window.setInterval(() => setHour(hourKey(new Date())), 30_000); return () => window.clearInterval(t); }, []);
  const now = useMemo(() => new Date(), [hour]); // eslint-disable-line react-hooks/exhaustive-deps -- re-evaluated each real hour
  // Every node's roll this hour (a taken one too: a picked tree still carries the rest of its fruit), then what's out.
  const rolled = useMemo(() => nodes.map(n => ({ n, sp: n.drop ?? rollNode(member, n.id, hour, n.biomes, moment, n.categories, n.only), out: nodeAvailable(harvested[n.id], now) })),
    [nodes, harvested, now, member, hour, moment]);
  const forage = useMemo(() => rolled.filter(e => e.out && e.sp), [rolled]);
  const bugs = useMemo<LiveBug[]>(() => bugNodes.flatMap(n => {
    if (!nodeAvailable(harvested[n.id], now)) return [];
    const sp = rollNode(member, n.id, hour, n.biomes, moment, ["bug"]);
    if (!sp || !MODEL_OF.has(sp.key)) return [];
    return [{ id: n.id, sp, x: n.x, z: n.z, baseY: MODEL_OF.get(sp.key)!.baseY, fled: false, fleeT: 0, fx: 0, fy: 0, fz: 0, dir: 0, side: 1, hopT: -1, wary: false, faded: false,
      target: { id: n.id, kind: "bug" as const, label: sp.name, distance: 0, clip: "Net" as const } }];
  }), [bugNodes, harvested, now, member, hour, moment]);
  const bugState = useRef<Map<string, LiveBug>>(new Map());
  // The last net swing that caught nothing (world seconds): it startles bugs near it (the frame loop).
  const whiff = useRef<{ x: number; z: number; t: number } | null>(null);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ x: number; z: number }>).detail; whiff.current = { x: d.x, z: d.z, t: worldTime() }; };
    window.addEventListener("tsi:net-whiff", on);
    return () => window.removeEventListener("tsi:net-whiff", on);
  }, []);
  // Carried by slot and species, so a harvest anywhere never resets a bug that fled (lib/game/bugFlee carryBugs).
  useEffect(() => { bugState.current = carryBugs(bugState.current, bugs.map(b => ({ ...b, target: { ...b.target } }))); }, [bugs]);
  // What's lying on the ground, shaken down this hour and not picked up yet.
  const dropsV = useSyncExternalStore(subscribeDrops, dropsVersion, () => 0);
  const lying = useMemo(() => dropsFor(hour), [hour, dropsV]); // eslint-disable-line react-hooks/exhaustive-deps -- dropsV is the store's version
  const lyingByNode = useMemo(() => new Map(lying.map(d => [d.nodeId, d])), [lying]);
  // Each node's prompt (and its act's clip), built once per roll and reused every frame (no allocation in the frame loop).
  const forageTargets = useMemo(() => new Map(forage.map(({ n, sp }) => {
    const drop = lyingByNode.get(n.id);
    const label = drop ? `Pick up the ${drop.kind === "branch" ? "branch" : sp!.name.toLowerCase()}`
      : n.canopy ? "Shake the tree" : sp!.category === "mineral" ? (MINING ? "Break the rock" : "Strike the rock") : buried(sp!) ? "Dig it up"
      : sp!.sub === "shell" ? "Pick up the shell" : sp!.category === "fruit" ? `Pick up the ${sp!.name.toLowerCase()}` : "Pick it";
    const clip: ClipName = drop ? "Pickup" : n.canopy ? "Shake" : sp!.category === "mineral" ? "Strike" : buried(sp!) ? "Dig"
      : sp!.sub === "flower" || sp!.sub === "mushroom" ? "Forage" : "Pickup";
    return [n.id, { id: n.id, kind: toolOf(sp!) === "shovel" ? "dig" : toolOf(sp!) === "pickaxe" ? "mine" : "forage", distance: 0, at: drop ? [drop.rest.x, drop.rest.z] : [n.x, n.z], label, clip } satisfies PeacefulTarget];
  })), [forage, lyingByNode]);
  // Dev evidence hook (lane body-2m shoots): what can be gathered now, by node, to film a real pickup.
  useEffect(() => { if (process.env.NODE_ENV === "development") (window as { __forage?: typeof forageTargets }).__forage = forageTargets; }, [forageTargets]);
  // The fruit in the trees: every fruiting crown this hour, less the one that fell (lying there, or taken).
  const hanging = useMemo<HangingFruit[]>(() => rolled.flatMap(({ n, sp, out }) => {
    const tree = n.canopy && n.tree && sp?.category === "fruit" ? fruitTree(n.tree, ground(n.tree.x, n.tree.z), treeModels) : null;
    if (!tree) return [];
    const drop = lyingByNode.get(n.id) ?? null;
    return [{ id: n.id, key: sp!.key, tree, drop, fallen: drop ? drop.k : out ? -1 : fallenOf(n.id, hour) }];
  }), [rolled, ground, treeModels, lyingByNode, hour]);
  const branches = useMemo(() => lying.filter(d => d.kind === "branch"), [lying]);
  // Where a rare find twinkles: round a bloom or a shell, over a rock's face, up in a tree's crown (its own phase each).
  const glints = useMemo(() => forage.filter(({ sp }) => hasClue(sp)).map(({ n }) => {
    const y = ground(n.x, n.z), up = n.canopy ? crownTop(n, treeModels) - 0.6 : 0.25;
    return { id: n.id, x: n.x, y: y + up, z: n.z, ground: y, spread: n.canopy ? 1.1 : 0.45, phase: hash01(Math.round(n.x * 31 + n.z * 17), 3) };
  }), [forage, ground, treeModels]);
  const glintBeat = useRef(new Map<string, number>());
  const groups = useRef(new Map<string, THREE.Group>());
  const nodeGroups = useRef(new Map<string, THREE.Group>());
  // Things on their way into a hand, by node: the same map for the frame loop here and the fruit and branches' own.
  const lifts = useMemo(() => new Map<string, Lift>(), []);
  // Rocks being struck (their flinch, their material out), and what's flying from a rock or a hole to a hand.
  const struck = useMemo(() => new Map<string, Struck>(), []);
  const [pieces, setPieces] = useState<Piece[]>([]);
  // Dig spots opened by the spade (their crack gives way to the hole), and the digs under way (their DigMark).
  const [dug, setDug] = useState<ReadonlySet<string>>(() => new Set());
  const [digging, setDigging] = useState<readonly Act[]>([]);
  // A dig under way hides the use prompt (round 8, David: "the click dig it up disappears when you start digging").
  const busy = digging.length > 0;
  useEffect(() => {
    if (!busy) return;
    const tell = (on: boolean) => { window.dispatchEvent(new CustomEvent("tsi:digging", { detail: on })); };
    tell(true);
    return () => tell(false);
  }, [busy]);
  const glow = useGlowParticles();
  // The rocks already struck this hour: the bare outcrop stays where it was.
  const spentRocks = useMemo(() => rolled.filter(e => !e.out && e.sp?.category === "mineral" && !e.n.canopy), [rolled]);
  const acts = useRef(new Map<string, Act>());
  const last = useRef(new THREE.Vector3());
  const chimed = useRef(new Set<string>());
  const fx = useMoveParticles();

  const markHarvested = useCallback((id: string) => {
    const next = { ...readHarvested(), [id]: hourKey(new Date()) };
    try { localStorage.setItem(HARVEST_KEY, JSON.stringify(next)); } catch { /* session only */ }
    setHarvested(next);
    // A harvest in the first seconds of a new hour is that hour's (before the 30 s tick would catch up).
    setHour(next[id]);
  }, []);

  // The act listener: subscribed again only when what it reads changes (a harvest, a drop, the hour), not every render.
  // Acts already in flight keep their own timers and state (acts, lifts, struck), so a re-subscribe never drops one.
  useEffect(() => {
    const later = (ms: number, fn: () => void) => window.setTimeout(fn, Math.max(0, ms));
    /** Shake: the wobble and the leaves on each push; on the first, what it lets go of starts to fall. */
    const shake = (n: NodeSpec, sp: Species, actor: Act["actor"]) => {
      const tree = n.tree!, gy = ground(tree.x, tree.z), fruit = sp.category === "fruit" ? fruitTree(tree, gy, treeModels) : null;
      const crown = gy + (fruit ? Math.max(...fruit.hang.map(h => h[1])) * fruit.scale * 0.85 : 2.1);
      hitDelays("Shake").forEach((ms, i) => later(ms, () => {
        const t = worldTime();
        WORLD_SHAKES.start(tree.x, tree.z, t, SHAKE.amp * (i ? 0.75 : 1));
        // What the crown holds this season: petals off a blossom, snow off a snowy one, else its leaves.
        const snowy = WORLD_SNOW.value >= 0.5, blossom = !!fruit && /blossom/.test(String(treeModels?.[0] ?? ""));
        const seed = seedAt(tree.x, tree.z, 40 + i);
        if (snowy) fx.pool.burst(SNOW_FALL, tree.x, crown, tree.z, gy, 0, 0, 1, SNOW_TINT, seed);
        else {
          fx.pool.burst(blossom ? PETAL_FALL : LEAF_FALL, tree.x, crown, tree.z, gy, 0, 0, i ? 0.8 : 1, blossom ? PETAL_TINT : leafTintHex(), seed);
          fx.pool.burst(LEAF_SINGLE, tree.x, crown - 0.3, tree.z, gy, 0, 0, 1, leafTintHex(), seed ^ 0x5bd1e995);
        }
        AudioManager.playSFX("footstep", { rate: 1.25 + i * 0.1, gain: 0.42 - i * 0.08 });
        if (i) return;
        // The first push lets go of one: the fruit hanging nearest you, or a branch from your side of the crown.
        let from: Point, k = -1;
        if (fruit) {
          k = nearestHang(fruit, actor.x, actor.z, t);
          from = hangAt(fruit, k, t, TREE_WIND.value.y, { x: 0, y: 0, z: 0 });
        } else {
          const dx = actor.x - tree.x, dz = actor.z - tree.z, l = Math.hypot(dx, dz) || 1;
          from = { x: tree.x + (dx / l) * 0.45, y: gy + 1.85, z: tree.z + (dz / l) * 0.45 };
        }
        const rest = restPoint(tree, from, actor, fruit ? 0.45 : 0.3);
        const restY = ground(rest.x, rest.z);
        addDrop({ nodeId: n.id, key: sp.key, kind: fruit ? "fruit" : "branch", hour, k, from, rest, groundY: restY, t0: t, yaw: Math.atan2(rest.x - tree.x, rest.z - tree.z) + Math.PI / 2 });
        if (fruit) setFallen(n.id, hour, k);
        // Its landing: a thud and a little puff where it hits.
        later(Math.sqrt((2 * Math.max(0, from.y - restY - (fruit ? FRUIT_REST_RADIUS : BRANCH_RADIUS))) / 9.8) * 1000, () => {
          fx.pool.burst(THUD, from.x, ground(from.x, from.z), from.z, ground(from.x, from.z), 0, 0, fruit ? 0.8 : 1, DUST_TINT, seedAt(from.x, from.z, 47));
          AudioManager.playSFX("footstep", { rate: fruit ? 0.62 : 0.8, gain: 0.6 });
        });
      }));
    };
    /** Take it: at the contact, once the server has said yes, it lifts into the hand; then the card, the Bag and the mark. */
    /** The contact frame: the world reacts to the hit whatever the server says (a rock is struck, a net swings). */
    const contact = (act: Act) => {
      if (act.kind === "dig") {
        // Each stroke of the spade: a throw of sand away from the digger (the hole and its pile are the DigMark's), bigger
        // and with more of a shake the deeper it goes (round 7, David: "more juicy when digging and have like shake wne you
        // get closer").
        // Throws grow with the pit, so a rare dig's are the biggest (round 8, "how hard you dig for").
        const { x, y, z } = act.at, dx = x - act.actor.x, dz = z - act.actor.z, l = Math.hypot(dx, dz) || 1, f = act.dig!.fill, k = Math.round(f * 20);
        const g = digGrowth(f, act.dig!.kind);
        fx.pool.burst(SAND_BURST, x + (dx / l) * 0.12, y, z + (dz / l) * 0.12, y, dx / l, dz / l, 0.8 + 0.6 * g, SAND_TINT, seedAt(x, z, 65 + k));
        fx.pool.burst(SAND_GRAINS, x, y, z, y, dx / l, dz / l, 1 + g, SAND_TINT, seedAt(x, z, 66 + k));
        shakeCamera(0.012 + 0.06 * f * f);
        AudioManager.playSFX("footstep", { rate: 0.6 + Math.random() * 0.08, gain: 0.7 });
        return;
      }
      if (act.kind !== "strike") return;
      const { x, y, z } = act.at, dx = act.actor.x - x, dz = act.actor.z - z, l = Math.hypot(dx, dz) || 1;
      // Off the face toward the striker: a puff of rock dust and chips in the colour of what it holds; it flinches.
      const fx0 = x + (dx / l) * 0.28, fz0 = z + (dz / l) * 0.28;
      fx.pool.burst(STRIKE_PUFF, fx0, y + 0.1, fz0, y, dx / l, dz / l, 1, ROCK_DUST, seedAt(x, z, 61));
      fx.pool.burst(CHIPS, fx0, y + 0.15, fz0, y, dx / l, dz / l, 1, CHIP_TINT[act.sp.key] ?? CHIP_TINT.rock_stone, seedAt(x, z, 62));
      setStruck(struck, act.nodeId, performance.now());
      AudioManager.playSFX("click", { rate: 0.62, gain: 0.75 });
      AudioManager.playSFX("footstep", { rate: 0.5, gain: 0.45 });
    };
    /** Take it: at the contact, once the server has said yes, it lifts into the hand; then the card, the Bag and the mark. */
    const tryLand = (act: Act) => {
      if (act.dig && !act.dig.done) return;
      const when = landAt(act.contactAt, act.answer);
      if (when === null || act.landed) return;
      later(when - performance.now(), () => {
        if (act.landed) return;
        act.landed = true;
        const hand = handOf(act.actor, act.actor.yaw), t0 = performance.now();
        const { x, y, z } = act.at;
        if (act.kind === "strike" || act.kind === "dig") {
          // The rock keeps standing (bare now) and the ground stays: what comes out of them flies to the hand.
          const key = `piece:${act.nodeId}`, dx = act.actor.x - x, dz = act.actor.z - z, l = Math.hypot(dx, dz) || 1;
          const bury = act.dig ? buryOf(act.dig) : 0;
          const from = act.kind === "strike" ? { x: x + (dx / l) * 0.3, y: y + 0.3, z: z + (dz / l) * 0.3 } : { x, y: y - bury, z };
          const dig = act.kind === "dig";
          setLift(lifts, key, { t0, from, to: hand, ms: LIFT.ms + 140, ...(dig ? { rise: DIG_RISE.ms, riseBy: DIG_RISE.by + bury, hold: DIG_RISE.hold } : {}) });
          if (dig) {
            // Up out of its pit (round 7, David: "once it s out it floats out and rodatates and spales come out"): the
            // pit fills back in on the clock; sparkles come off it all the way up and while it floats (more the rarer).
            addHole({ id: act.nodeId, x, y, z, t0: worldTime(), soil: act.soil, grown: digGrowth(1, act.dig!.kind) });
            setDug(d => new Set(d).add(act.nodeId));
            fx.pool.burst(SAND_BURST, x, y, z, y, 0, 0, 1.4, SAND_TINT, seedAt(x, z, 67));
            shakeCamera(0.08);
            const got = act.result?.got, n = 2 + (act.result?.purse || !got ? 0 : RARITY_RANK[got.rarity]), at = { x: 0, y: 0, z: 0, scale: 1 }, lift = lifts.get(key)!;
            for (let b = 0; b < (DIG_RISE.ms + DIG_RISE.hold) / 140; b++) later(b * 140, () => {
              if (!liftPose(lift, performance.now(), at)) return;
              for (let k = 0; k < n; k++) {
                const a = ((k + b * 0.5) / n) * Math.PI * 2;
                glow.pool.burst(GLINT, at.x + Math.cos(a) * 0.28, at.y + (k % 2) * 0.12, at.z + Math.sin(a) * 0.28, y, 0, 0, 1, GLINT_TINT, seedAt(x, z, 80 + b * 8 + k));
              }
            });
            later(DIG_RISE.ms * 0.8, () => AudioManager.playSFX("confirm", { rate: 1.5, gain: 0.35 }));
          }
          if (act.kind === "strike") takeOre(struck, act.nodeId);
          // A dug-up find is already lying in its pit (showPiece); the ore comes out of the rock now.
          if (!dig) showPiece(act);
          later(LIFT.ms + 140 + (dig ? DIG_RISE.ms + DIG_RISE.hold : 0), () => finish(act));
        } else {
          // Her body picks it up and holds it palm up to look at it before it goes in her bag (ModelBody `bodyBag`).
          const bag = palm.on ? bodyBag[act.clip] : undefined;
          const lift: Lift = bag === undefined ? { t0, from: { ...act.at }, to: hand, ms: LIFT.ms }
            : { t0, from: { ...act.at }, to: hand, follow: palm, ms: 160, rest: Math.max(0, act.contactAt - contactDelay(act.clip) + bag * 1000 - t0 - 160) };
          setLift(lifts, act.nodeId, lift);
          // Netted: a little burst of sparkle where it was (m2: the catch should feel like one).
          if (act.kind === "net") for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            glow.pool.burst(GLINT, x + Math.cos(a) * 0.25, y + 0.15 + (k % 2) * 0.12, z + Math.sin(a) * 0.25, y, 0, 0, 1, GLINT_TINT, seedAt(x, z, 70 + k));
          }
          // A flower comes away in a puff of its own petals; a shell or a fruit off the ground in a little sand.
          if (act.kind === "pick" && FLOWER_TINT[act.sp.key]) {
            fx.pool.burst(PETALS, x, y + 0.2, z, y, 0, 0, 1, FLOWER_TINT[act.sp.key], seedAt(x, z, 63));
            AudioManager.playSFX("footstep", { rate: 1.45, gain: 0.3 });
          } else if (act.kind === "pickup" && !act.nodeId.startsWith("bug")) fx.pool.burst(LIFT_PUFF, x, y, z, y, 0, 0, 0.8, 0xd8c39a, seedAt(x, z, 64));
          later(liftMs(lift), () => finish(act));
        }
        AudioManager.playSFX("click", { rate: 1.55, gain: 0.45 });
      });
    };
    /** What came out (the server's say; a dig rolls its own loot): the find, the ore, or a coin or gem for a purse. */
    const showPiece = (act: Act) => {
      const key = `piece:${act.nodeId}`, purse = act.result?.purse, got = act.result?.got ?? act.sp, dig = act.kind === "dig";
      setPieces(list => [...list.filter(p => p.key !== key), { key, url: purse ? `/assets/game/items/${purse.currency === "coins" ? "coin" : "gem"}.glb`
        : got.category === "mineral" ? `/assets/game/items/${got.key}.glb` : got.model ?? `/assets/game/items/${got.key}.glb`,
        // A dug-up find floats over its hole to be seen (round 6): twice its old size.
        scale: purse ? 1.6 : got.category === "mineral" ? 2.4 : dig ? 2.2 : 1.1, ...(act.dig ? { buried: { ...act.at, y: act.at.y - buryOf(act.dig) } } : {}) }]);
    };
    const finish = (act: Act) => {
      if (act.result?.purse) {
        const { currency, amount } = act.result.purse;
        // The reward pop says what it was (RewardCard: "tsi:dig-purse"); the purse's coins show in the HUD.
        window.dispatchEvent(new CustomEvent("tsi:dig-purse", { detail: { currency, amount } }));
        void refreshHudWallet();
      } else if (act.result) {
        const { got, size, isNew, recipe } = act.result;
        collect(got.key);
        localRecord(got.key, size);
        // The shared reward card says what it was, with its art and its chime (RewardCard); the token flies into the Bag.
        window.dispatchEvent(new CustomEvent("tsi:peaceful-got", { detail: { key: got.key, name: got.name, rarity: got.rarity, one_liner: got.oneLiner, size, isNew,
          kind: act.kind === "net" ? "bug" : act.kind === "dig" ? "dig" : MINING && act.kind === "strike" ? "mine" : "forage" } }));
        window.dispatchEvent(new CustomEvent("tsi:bag-got", { detail: { key: got.key } }));
        // A rare find that taught a recipe: its card follows the catch's.
        if (recipe) window.dispatchEvent(new CustomEvent("tsi:recipe-learned", { detail: recipe }));
      }
      removeDrop(act.nodeId);
      markHarvested(act.nodeId);
      endLift(lifts, act.nodeId);
      endLift(lifts, `piece:${act.nodeId}`);
      setPieces(list => list.filter(p => p.key !== `piece:${act.nodeId}`));
      acts.current.delete(act.nodeId);
      if (act.dig) setDigging(list => list.filter(a => a !== act));
    };
    /**
     * A click or tap on a dig (round 6): it fills the bar (lib/game/digBar.ts), the character keeps the spade going
     * while you keep clicking (a stroke plays through, quicker the faster you click), and full, the find comes up.
     */
    const stroke = (act: Act) => {
      const d = act.dig!, rate = strokeRate(d.pace), now = performance.now();
      d.strokeEnd = now + STROKE_MS / rate;
      window.dispatchEvent(new CustomEvent("tsi:act", { detail: { clip: "Dig", at: [act.at.x, act.at.z], rate } }));
      later(contactDelay("Dig", rate), () => { if (acts.current.get(act.nodeId) === act && !d.done) contact(act); });
      later(STROKE_MS / rate, () => { if (acts.current.get(act.nodeId) === act && !d.done && performance.now() - d.lastTap < IDLE_MS) stroke(act); });
    };
    const dig = (act: Act) => {
      const d = act.dig!, now = performance.now(), p = player.current;
      d.pace = d.lastTap ? nextPace(d.pace, (now - d.lastTap) / 1000) : 4;
      d.lastTap = now;
      d.fill = barHit(d.fill, d.kind, d.tier);
      // Whoever comes back to a dig they walked off finishes it from where they stand now.
      act.actor = { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(act.at.x - p.x, act.at.z - p.z) };
      if (now >= d.strokeEnd) stroke(act);
      if (d.fill < 1) return;
      d.done = true;
      act.contactAt = now;
      tryLand(act);
    };
    const onAct = (e: Event) => {
      const { id, tool } = (e as CustomEvent<{ id: string; tool?: string }>).detail;
      const going = acts.current.get(id);
      if (going) { if (going.dig && !going.dig.done) dig(going); return; } // already at it
      const node = forage.find(f => f.n.id === id);
      const bug = bugState.current.get(id);
      const sp = node?.sp ?? (bug && !bug.fled ? bug.sp : null);
      if (!sp) return;
      const p = player.current, drop = node ? lyingByNode.get(id) ?? null : null;
      const at: Point = drop ? { x: drop.rest.x, y: drop.groundY, z: drop.rest.z } : node ? { x: node.n.x, y: ground(node.n.x, node.n.z), z: node.n.z } : { x: bug!.x, y: ground(bug!.x, bug!.z) + bug!.baseY, z: bug!.z };
      const actor = { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(at.x - p.x, at.z - p.z) };
      // A tree still holding what it gives: shake it (nothing's taken yet, so no bag check and no server).
      if (node?.n.canopy && !drop) {
        const clip: ClipName = "Shake";
        acts.current.set(id, { kind: "shake", nodeId: id, clip, sp, contactAt: performance.now() + contactDelay(clip), answer: null, landed: false, actor, at });
        later(hitDelays(clip).at(-1)! + 200, () => acts.current.delete(id));
        shake(node.n, sp, actor);
        return;
      }
      const kind: ActKind = bug ? "net" : drop ? "pickup" : sp.category === "mineral" ? "strike" : buried(sp) ? "dig" : sp.sub === "flower" || sp.sub === "mushroom" ? "pick" : "pickup";
      const clip: ClipName = bug ? "Net" : forageTargets.get(id)?.clip ?? "Forage";
      // A full bag (specs/game-ui.md §5): it stays in the world, and the note says why, over it.
      if (!bagRoom(sp.key)) { window.dispatchEvent(new CustomEvent("tsi:bag-full", { detail: { x: at.x, z: at.z } })); return; }
      const act: Act = { kind, nodeId: id, clip, sp, contactAt: performance.now() + contactDelay(clip), answer: null, landed: false, actor, at };
      acts.current.set(id, act);
      // The roll is the server's at the first click, as before; until it answers, the dig is as deep as the node's own.
      if (kind === "dig") {
        act.dig = { fill: 0, kind: sp.rarity, tier: (toolByKey(tool)?.tier ?? 1) - 1, pace: 0, lastTap: 0, strokeEnd: 0, done: false };
        act.soil = !!node?.n.biomes.includes("dig_soil");
        setDigging(list => [...list, act]);
        dig(act);
      } else later(contactDelay(clip), () => { contact(act); tryLand(act); });
      void harvestNode(id, [p.x, p.z], tool).then(answer => {
        const t = performance.now();
        if (answer && !answer.ok) {
          act.answer = { ok: false, at: t };
          acts.current.delete(id);
          // Turned down after the spade went in: the find is still down there (its spot shows again).
          if (kind === "dig") setDigging(list => list.filter(a => a !== act));
          if (answer.code === "bag_full") { window.dispatchEvent(new CustomEvent("tsi:bag-full", { detail: { x: at.x, z: at.z } })); return; }
          // Gathered here already this hour (another device): it's gone.
          if (answer.code === "already_harvested") { removeDrop(id); markHarvested(id); }
          window.dispatchEvent(new CustomEvent("tsi:toast", { detail: { text: answer.error } }));
          return;
        }
        // A dig that turned up a purse: coins or a gem, into the wallet.
        if (answer?.catch.purse) {
          act.result = { got: sp, size: null, isNew: false, recipe: null, purse: answer.catch.purse };
          if (act.dig) { act.dig.kind = "purse"; showPiece(act); }
          act.answer = { ok: true, at: t };
          tryLand(act);
          return;
        }
        // The server's roll is the catch (a dig's is its own loot; anything else normally the species this node showed).
        const got = answer ? ROSTER.find(s => s.key === answer.catch.item_key) ?? sp : sp;
        act.result = { got, size: answer ? answer.catch.size_cm : forageSize(got), isNew: answer ? answer.catch.total_collected === 1 : !(got.key in localCollections()),
          recipe: answer?.catch.recipe ? { id: answer.catch.recipe.id, name: answer.catch.recipe.name } : null };
        if (act.dig) { act.dig.kind = got.rarity; showPiece(act); }
        act.answer = { ok: true, at: t };
        tryLand(act);
      });
    };
    window.addEventListener("tsi:peaceful-act", onAct);
    return () => window.removeEventListener("tsi:peaceful-act", onAct);
  }, [forage, lyingByNode, forageTargets, ground, treeModels, hour, fx, glow, struck, lifts, player, markHarvested]);

  const flocks = useMemo(() => new Map<string, Flock>(), []);
  const flockSizes = useMemo(() => {
    const n = new Map<string, number>();
    for (const b of bugs) { const key = FLOCK_OF.get(b.sp.key)!; n.set(key, (n.get(key) ?? 0) + 1); }
    return [...n];
  }, [bugs]);
  useFrame((_, delta) => {
    const p = player.current, nowMs = performance.now();
    // A jump of more than a stride in one frame is a spawn or teleport, not running at the bug.
    const step = Math.hypot(p.x - last.current.x, p.z - last.current.z);
    const speed = delta > 0 && step < 1 ? step / Math.min(delta, 0.1) : 0;
    last.current.copy(p);
    let best: PeacefulTarget | null = null;
    for (let i = 0; i < forage.length; i++) {
      const { n, sp } = forage[i];
      const target = forageTargets.get(n.id), going = acts.current.get(n.id);
      // A dig under way stays in reach: every click digs on.
      if (!target || (going && !(going.dig && !going.dig.done))) continue;
      const [tx, tz] = target.at!;
      const d = Math.hypot(tx - p.x, tz - p.z);
      // The rare tell's chime: the success sound high and soft (a twinkle), never a dialogue blip.
      if (hasClue(sp) && d < 5 && !chimed.current.has(n.id)) { chimed.current.add(n.id); AudioManager.playSFX("confirm", { rate: 1.9, gain: 0.22 }); }
      const drop = target.clip === "Pickup" && n.canopy ? lyingByNode.get(n.id) : undefined;
      // What fell can be picked up once it's down (rolling or resting), not mid-air.
      if (drop && worldTime() - drop.t0 < Math.sqrt((2 * Math.max(0, drop.from.y - drop.groundY)) / 9.8)) continue;
      const reach = drop ? DROP_REACH : n.canopy ? TREE_REACH : REACH;
      if (d < reach && (!best || d < best.distance)) { target.distance = d; best = target; }
    }
    // Every dig under way drains; things on their way into a hand.
    _drain.dt = Math.min(delta, 0.1);
    acts.current.forEach(drainDig);
    liftAll(lifts, nodeGroups.current, groups.current, nowMs);
    const t = worldTime();
    // A rare find's tell: a twinkle from the glow layer near it now and then, on the world clock (stronger on High).
    for (let i = 0; i < glints.length; i++) {
      const gl = glints[i];
      if (lyingByNode.has(gl.id) || acts.current.has(gl.id) || Math.hypot(gl.x - p.x, gl.z - p.z) > 18) continue;
      const beat = Math.floor(t / GLINT_EVERY + gl.phase);
      if (glintBeat.current.get(gl.id) === beat) continue;
      glintBeat.current.set(gl.id, beat);
      const a = hash01(beat, gl.phase * 1000) * Math.PI * 2, r = hash01(beat + 7, gl.phase * 1000) * gl.spread, h = hash01(beat + 13, gl.phase * 1000);
      glow.pool.burst(GLINT, gl.x + Math.cos(a) * r, gl.y + h * (gl.spread * 0.6 + 0.25), gl.z + Math.sin(a) * r, gl.ground, 0, 0, highTier ? 1.15 : 0.85, GLINT_TINT, beat);
    }
    // Each bug by its slot (the live state carried in bugState): an index loop, no Map iterator a frame.
    const live = bugState.current;
    for (let i = 0; i < bugs.length; i++) {
      const bug = live.get(bugs[i].id), g = bug && groups.current.get(bug.id);
      if (!bug || !g || lifts.has(bug.id)) continue;
      const model = MODEL_OF.get(bug.sp.key)!;
      if (bug.fled) {
        // Away along its curve, fading out (never a pop).
        bug.fleeT += delta;
        if (bug.fleeT > FLEE_TIME + 0.1) continue;
        fleeAt(bug.fx, bug.fy, bug.fz, bug.dir, bug.side, CRAWL.has(model.motion), bug.fleeT, _flee);
        g.position.set(_flee.x, _flee.y, _flee.z);
        g.rotation.y = _flee.yaw;
        fade(g, _flee.opacity, false);
        bug.faded = true;
        continue;
      }
      if (!g.visible || bug.faded) { fade(g, 1); bug.faded = false; }
      const flutter = model.motion === "flutter" || model.motion === "drift" || model.motion === "dart";
      const bx = bug.x + (flutter ? Math.sin(t * 0.9 + bug.x) * 0.5 : 0), bz = bug.z + (flutter ? Math.cos(t * 0.7 + bug.z) * 0.4 : 0);
      // The wary tell: a quick hop when it first notices you creeping up.
      if (bug.hopT >= 0) { bug.hopT += delta; if (bug.hopT > WARY_HOP) bug.hopT = -1; }
      g.position.set(bx, ground(bug.x, bug.z) + bug.baseY + (flutter ? Math.sin(t * 3 + bug.z) * 0.08 : 0) + waryHop(bug.hopT), bz);
      if (hasClue(bug.sp)) {
        const beat = Math.floor(t / GLINT_EVERY + bug.x * 0.37);
        if (glintBeat.current.get(bug.id) !== beat) {
          glintBeat.current.set(bug.id, beat);
          const a = hash01(beat, bug.x * 100) * Math.PI * 2;
          glow.pool.burst(GLINT, g.position.x + Math.cos(a) * 0.22, g.position.y + 0.2, g.position.z + Math.sin(a) * 0.22, g.position.y - bug.baseY, 0, 0, highTier ? 1 : 0.75, GLINT_TINT, beat);
        }
      }
      // Being netted: it holds still for the swing.
      const act = acts.current.get(bug.id);
      if (act) { act.at.x = g.position.x; act.at.y = g.position.y; act.at.z = g.position.z; continue; }
      const d = Math.hypot(bx - p.x, bz - p.z);
      // A swing that missed startles any bug near where it went (m2: aim, then swing).
      const w = whiff.current, startled = !!w && t - w.t < 0.4 && Math.hypot(bx - w.x, bz - w.z) < fleeRadius(bug.sp.rarity) * 0.75;
      const reaction = startled ? "flee" : active ? bugReaction(d, speed, bug.sp.rarity) : "idle";
      if (reaction === "flee") {
        // Away from you, curving off to a side seeded by the bug, from where it was.
        bug.fled = true; bug.fleeT = 0; bug.fx = g.position.x; bug.fy = g.position.y; bug.fz = g.position.z;
        bug.dir = Math.atan2(bx - p.x, bz - p.z); bug.side = bug.x * 7.3 + bug.z * 3.1 - Math.floor(bug.x * 7.3 + bug.z * 3.1) < 0.5 ? 1 : -1;
        // Its wings brushing off (a quick, high brush), never the door sound; and a word over where it was, only when
        // your swing scared it off (David, 2026-11-01: "only show it if im trying to catch a bug").
        AudioManager.playSFX("footstep", { rate: 1.7, gain: 0.45 });
        if (startled) window.dispatchEvent(new CustomEvent("tsi:bug-fled", { detail: { x: bug.fx, z: bug.fz } }));
        continue;
      }
      const wary = reaction === "wary" || reaction === "catchable";
      if (wary && !bug.wary && bug.hopT < 0) bug.hopT = 0;
      bug.wary = wary;
      if (reaction === "catchable" && (!best || d < best.distance)) { bug.target.distance = d; best = bug.target; }
    }
    setPeacefulTarget(best);
    fillFlocks(bugs, live, groups.current, lifts, flocks);
  });
  useEffect(() => () => setPeacefulTarget(null), []);

  return <>
    <TreeFruit fruit={hanging} lifts={lifts} />
    {branches.map(d => <Suspense key={d.nodeId} fallback={null}><FallenBranch drop={d} lifts={lifts} /></Suspense>)}
    {forage.map(({ n, sp }) => {
      const y = ground(n.x, n.z);
      // A rock is its outcrop (struck where it stands); a buried find its crack in the ground.
      if (sp!.category === "mineral" && !n.canopy) return <Suspense key={n.id} fallback={null}><Outcrop sp={sp!} at={[n.x, y, n.z]} nodeId={n.id} struck={struck} /></Suspense>;
      if (buried(sp!)) return dug.has(n.id) ? null : <DigSpot key={n.id} at={[n.x, y, n.z]} seed={n.x * 13.1 + n.z * 7.7} soil={n.biomes.includes("dig_soil")} />;
      return <Suspense key={n.id} fallback={null}>
        <group position={[n.x, y, n.z]} ref={g => { if (g) nodeGroups.current.set(n.id, g); else nodeGroups.current.delete(n.id); }}>
          <NodeVisual sp={sp!} canopy={n.canopy} />
        </group>
      </Suspense>;
    })}
    {spentRocks.map(({ n, sp }) => <Suspense key={n.id} fallback={null}><Outcrop sp={sp!} at={[n.x, ground(n.x, n.z), n.z]} nodeId={n.id} struck={struck} spent /></Suspense>)}
    {pieces.map(p => <Suspense key={p.key} fallback={null}><LiftedPiece piece={p} lifts={lifts} /></Suspense>)}
    <Holes />
    {digging.map(a => <DigMark key={a.nodeId} dig={a.dig!} at={a.at} away={awayOf(a)} soil={!!a.soil} />)}
    {flockSizes.map(([key, n]) => { const [url, scale] = key.split("|"); return <Suspense key={key} fallback={null}><ModelFlock url={url} scale={+scale} cap={n} flocks={flocks} /></Suspense>; })}
    {bugs.map(b => {
      const model = MODEL_OF.get(b.sp.key)!;
      return <group key={b.id} ref={g => { if (g) { g.userData.base = 1; g.userData.fades = true; groups.current.set(b.id, g); } else groups.current.delete(b.id); }}>
        <Suspense fallback={null}><GLBProp url={model.model} scale={model.scale} /></Suspense>
      </group>;
    })}
  </>;
}
