"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CLIP_BY_NAME } from "@/lib/game/character/look";
import { getPeacefulTarget } from "@/lib/game/peacefulNear";
import { HOME_S, castBeat, live, newCast, throwCast, type FishingState } from "@/lib/game/fishingRig";
import { readHoldUpCatch } from "@/lib/game/fishingPrefs";
import { FISH, isTrophy, type HookTier } from "@/lib/game/fishing";
import { playerBody } from "@/lib/game/character/herBody";
import { SEAT_CLIPS, isLoop, type CharacterMotion, type ClipName } from "@/lib/game/character/clips";

/**
 * World interactions → player clips (row 111), shared by the outdoor and
 * interior controllers. The rod is held in the hand (specs/game-ui.md §2).
 *   fishing (specs/polish/fishing.md), this avatar's cast (motion.fishing, lib/game/fishingRig.ts) and its clips:
 *     tsi:fish-start {x, z, from} → wind up (CastWindup, posed by the meter's power) toward the spot
 *     tsi:fish-cast {power}       → CastSwing (a harder cast whips faster), then FishHold; the throw lands on the water
 *     tsi:fish-nibble, tsi:fish-bite → the bobber dips, is pulled under
 *     tsi:fish-hooked {model}     → HookYank, then Reel (cranking faster while the reel is held); the catch's model ready
 *     tsi:fish-caught {…}         → turn to the camera and hold it up (HoldUp) while its card is up, Cheer when it
 *                                   closes; with Hold up my catch off (fishingPrefs.ts) Cheer now, the fish over your head;
 *                                   an epic or better catch is held up first and raised over the head (Trophy) when its
 *                                   card reveals (tsi:catch-reveal)
 *     tsi:fish-escaped {hooked}   → Sad
 *     tsi:fish-end                → the bobber comes home and the cast is over
 *   tsi:peaceful-act → the target's own clip (a tree's Shake, a Pickup off the ground, a rock's Strike), else Net at a
 *     bug, otherwise Forage; a dig's spade strokes come as tsi:act (VillageLife, quicker the faster you click); on her
 *     body the net takes its two swings in turn (Net across, NetDown from overhead);
 *   tsi:flower-pick → Forage; tsi:critter-catch → Net
 *   tsi:act {clip, at?, rate?} → that clip at `rate`, turned to face `at` (the workbench's Craft, the bottle's Pickup, a dig's stroke)
 *   tsi:emote {clip} → any catalogue clip as a one-shot (the emote wheel, study, admin tools); over the upper body while seated
 */
const ACT_CLIP = { bug: "Net", mine: "Strike", forage: "Forage" } as const;
/** The net's two swings, taken in turn (lane body-2m page 6 round 3): the sweep across (Net), then the swing down from overhead (NetDown). Both share one length and contact, so the world's timing holds for either. */
let netTurn = 0;
/** Her body (herBody.ts): the trophy raise, the net's second swing and the lean into a losing reel are her clips; today's body keeps its own. */
const HER = playerBody() !== null;
const netSwing = (clip: ClipName): ClipName => (HER && clip === "Net" && netTurn++ % 2 === 1 ? "NetDown" : clip);
/** The held poses a cast leaves you in; the cast's end lets them go. */
const FISHING_POSES = new Set<ClipName>(["CastWindup", "FishHold", "Reel", "ReelLose", "HoldUp", "Trophy"]);
/** How long the turn to the camera takes when you show off a catch (s). */
const SHOW_TURN_S = 0.38;
/** How long the fish must stay out of (or back in) the reel bar before she leans in (or back) (ms). */
const LOSE_DEBOUNCE_MS = 250;
const RARITY_OF = new Map(FISH.map(f => [f.model, f.rarity]));
export function useWorldClips(motion: RefObject<CharacterMotion>, face: (x: number, z: number) => void) {
  const camera = useThree(s => s.camera);
  /** The turn to the camera to show off a catch: from and to (yaw), and when it began (ms; -1 none). */
  const turn = useRef({ from: 0, to: 0, at: -1 });
  useEffect(() => {
    const set = (patch: Partial<CharacterMotion>) => Object.assign(motion.current, patch);
    const cast = () => motion.current.fishing ?? null;
    const on: Record<string, (e: Event) => void> = {
      "tsi:fish-start": e => {
        const d = (e as CustomEvent<{ x: number; z: number; from?: [number, number] }>).detail;
        if (!d) return;
        face(d.x, d.z);
        const [fx, fz] = d.from ?? [d.x, d.z - 1];
        live.power = 0;
        live.cast = newCast(true, fx, fz, d.x, d.z, performance.now());
        set({ fishing: live.cast, pose: "CastWindup", scrub: 0 });
      },
      "tsi:fish-cast": e => {
        const d = (e as CustomEvent<{ x: number; z: number; power: number }>).detail, f = cast();
        if (d) face(d.x, d.z);
        if (f) throwCast(f, d?.power ?? 0, performance.now());
        set({ play: "CastSwing", playRate: f?.rate ?? 1, pose: "FishHold" });
      },
      "tsi:fish-nibble": () => { const f = cast(); if (f) f.nibbleAt = performance.now(); },
      "tsi:fish-bite": e => {
        const f = cast();
        if (f) { castBeat(f, "bite", performance.now()); f.hook = (e as CustomEvent<{ tier?: HookTier }>).detail?.tier ?? "common"; }
      },
      "tsi:fish-hooked": e => {
        const d = (e as CustomEvent<{ model?: string; raw?: boolean }>).detail, f = cast();
        if (f) { castBeat(f, "reel", performance.now()); f.catchModel = d?.model ?? null; f.catchRaw = !!d?.raw; }
        set({ play: "HookYank", pose: "Reel" });
      },
      "tsi:fish-caught": e => {
        const d = (e as CustomEvent<{ model?: string; raw?: boolean; sizeCm?: number | null; boss?: boolean }>).detail, f = cast();
        // A boss catch (legendary, divine) is far too big to hold: it crashes down in the water (BossCreature) and you cheer.
        const showOff = readHoldUpCatch() && !d?.boss;
        const trophy = HER && showOff && isTrophy(RARITY_OF.get(d?.model ?? f?.catchModel ?? ""));
        if (f) {
          castBeat(f, "landed", performance.now());
          f.catchModel = d?.boss ? null : d?.model ?? f.catchModel; f.catchRaw = d?.raw ?? f.catchRaw; f.catchCm = d?.sizeCm ?? null; f.showOff = showOff; f.trophy = false; f.raise = trophy; f.raisedAt = -1;
          // Animal Crossing's beat: turn to the camera to show it off (it comes out of the water into your hands).
          if (showOff) turn.current = { from: motion.current.yaw, to: Math.atan2(camera.position.x - f.fromX, camera.position.z - f.fromZ), at: performance.now() };
        }
        set(showOff ? { play: null, pose: "HoldUp" } : { play: "Cheer", pose: null });
      },
      // The catch card reveals (useCatchCard develop): a trophy goes up over the head now, as the card shows what it is.
      "tsi:catch-reveal": () => {
        const f = cast();
        if (!f || f.phase !== "landed" || !f.raise) return;
        f.raise = false; f.trophy = true; f.raisedAt = performance.now();
        set({ pose: "Trophy" });
      },
      "tsi:fish-escaped": e => {
        const f = cast();
        if (f) { castBeat(f, "escaped", performance.now()); f.snapped = !!(e as CustomEvent<{ hooked?: boolean }>).detail?.hooked; }
        set({ play: "Sad", pose: null });
      },
      "tsi:fish-end": () => {
        const f = cast();
        // A catch shown off: into the bag, and a cheer as its card closes.
        if (f?.phase === "landed" && f.showOff) set({ play: "Cheer" });
        if (f && f.phase !== "reelin") castBeat(f, "reelin", performance.now());
        if (motion.current.pose && FISHING_POSES.has(motion.current.pose)) set({ pose: null, poseRate: undefined });
      },
      "tsi:peaceful-act": () => {
        const t = getPeacefulTarget();
        if (t?.at) face(t.at[0], t.at[1]);
        // A dig's strokes are the dig's own (VillageLife, tsi:act): a click restarts no swing.
        if (t?.kind !== "dig") set({ play: netSwing(t?.clip ?? ACT_CLIP[t?.kind ?? "forage"]) });
      },
      "tsi:flower-pick": () => set({ play: "Forage" }),
      "tsi:act": e => {
        const d = (e as CustomEvent<{ clip: ClipName; at?: [number, number]; rate?: number }>).detail;
        if (!d?.clip || !CLIP_BY_NAME.has(d.clip)) return;
        if (d.at) face(d.at[0], d.at[1]);
        set({ play: d.clip, playRate: d.rate });
      },
      "tsi:critter-catch": () => set({ play: netSwing("Net") }),
      // Seated (a bench, the ground, the campfire's rings), a one-shot plays over the upper body, as a remote shows it.
      "tsi:emote": e => {
        const clip = (e as CustomEvent<{ clip: ClipName }>).detail?.clip, pose = motion.current.pose;
        if (!clip || !CLIP_BY_NAME.has(clip)) return;
        const swing = netSwing(clip);
        set(pose && SEAT_CLIPS.has(pose) && !isLoop(clip) ? { upper: swing } : { play: swing });
      },
    };
    for (const [name, fn] of Object.entries(on)) window.addEventListener(name, fn);
    return () => { for (const [name, fn] of Object.entries(on)) window.removeEventListener(name, fn); };
  }, [motion, face, camera]);
  // The local overlay's live inputs into this avatar's cast, before the character poses (-2): the wind-up follows the
  // meter, the reel cranks faster while held, the turn to show off a catch eases round; a cast that has come home is over.
  useFrame(() => {
    const now = performance.now(), f = motion.current?.fishing ?? null;
    followCast(motion.current, now);
    if (f) turnToShow(f, turn.current, now, face);
  }, -2);
}

/** Ease round to the camera to show off a catch (the yaw that faces it), a little each frame through `face`. */
function turnToShow(f: FishingState, t: { from: number; to: number; at: number }, now: number, face: (x: number, z: number) => void) {
  if (t.at < 0) return;
  const k = Math.min(1, (now - t.at) / (SHOW_TURN_S * 1000)), e = k * k * (3 - 2 * k);
  const d = Math.atan2(Math.sin(t.to - t.from), Math.cos(t.to - t.from)), a = t.from + d * e;
  face(f.fromX + Math.sin(a), f.fromZ + Math.cos(a));
  if (k >= 1) t.at = -1;
}

/** Module scope (the react compiler freezes values reached through hooks). */
function followCast(m: CharacterMotion | null, now: number) {
  const f = m?.fishing;
  if (!m || !f || !f.local) return;
  if (f.phase === "charging") { f.power = live.power; m.scrub = live.power; return; }
  if (f.phase === "reel") {
    f.pull = live.pull; f.tension = live.tension; f.reeling = live.reeling; f.reeled = live.reeled;
    // Losing line (the fish outside the bar) for a quarter second: lean in and reel hard to win it back (ReelLose);
    // back inside as long: lean back against it (Reel). The debounce keeps a fish on the bar's edge from flickering.
    if (live.inside === f.losing) { if (now - f.sideAt > LOSE_DEBOUNCE_MS) { f.losing = !live.inside; f.sideAt = now; } }
    else f.sideAt = now;
    const losing = HER && f.losing;
    m.pose = losing ? "ReelLose" : "Reel";
    m.poseRate = losing ? (live.reeling ? 1.6 : 1) : live.reeling ? 1.35 : 0.7;
    return;
  }
  if (m.poseRate !== undefined) m.poseRate = undefined;
  if (f.phase === "reelin" && now - f.since > HOME_S * 1000 + 50) m.fishing = null;
}
