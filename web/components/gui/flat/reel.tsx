"use client";

/**
 * The flat kit's fishing pieces (specs/design-bible.md UI; shown in /lab/gui "Fishing"): plain props, no fishing rules
 * (those are lib/game/useFishingSession, useReelLoop, useCastMeter). The live ones take refs the caller's loop writes
 * every frame (transform only, no React renders):
 *   ReelTrack   the water track: the catch window (`windowRef`: translateX in its own widths) and the fish on its rail
 *               (`markerRef`: translateX in the track's width); `data-in` / `data-slip` on the track (`trackRef`) say
 *               whether the fish is in the window or slipping out, `data-away` on the rail that it's out of the water;
 *   ReelTags    the panel's top-left: two small chips, the fish's name ("???" until the species is known) and its water;
 *   LineGauge   a thin fill (`fillRef`, scaleX) with marks; `data-near` and `data-tone="low"` on it;
 *   PowerMeter  the cast's meter with its gold tip zone, standing up or `horizontal` (`fillRef` scaleY / scaleX, `readoutRef`, `data-tip`);
 *   StatusChip  a white pill with an icon: plain, `wait` (a gentle bob), `gold` (a max cast), `alert` (the hook, the
 *               big moment: black, springs in and tugs until you strike);
 *   CatchBubble the catch tag: a small bubble over the player and the catch, edged in its rarity,
 *               developing from "???"; a rare one's edge flares as it develops.
 * And the bursts thrown from a point: `sparkBurst` (the catch's sparks), `splash` (the fight's droplets) and
 * `confettiBurst` (a new species).
 */
import confetti from "canvas-confetti";
import type { ComponentProps, ReactNode, Ref } from "react";
import PixelImage from "@/components/economy/PixelImage";
import { BiomeTag, DarkButton } from ".";
import type { WaterType } from "@/lib/game/fishingSpots";
import r from "./reel.module.css";

export { r as reelStyles };

/** A white panel for a live piece (the reel, the meter). */
export function ReelPanel({ className, ...rest }: ComponentProps<"div">) {
  return <div {...rest} className={`${r.panel} ${className ?? ""}`} />;
}

/** The panel's top-left: the fish's name ("???" until it's known) and the biome you're fishing (round 6, David: "it should say the biome when you fish on the fish bar"). */
export function ReelTags({ name, water }: { name: string; water: WaterType }) {
  return <div className={r.tags}><span className={r.tag} data-kind="name">{name}</span><BiomeTag water={water} /></div>;
}

export function ReelTrack({ trackRef, windowRef, markerRef, picture, unknown, windowWidth, windowAt = 0, fishAt = 0.15, state = "in" }: {
  trackRef?: Ref<HTMLDivElement>; windowRef?: Ref<HTMLDivElement>; markerRef?: Ref<HTMLDivElement>;
  /** The fish's icon (the pixel finish); `unknown`: its silhouette, not caught yet. */
  picture: string; unknown?: boolean;
  /** Where the window and the fish start (0..1 of the track), and whether the fish starts in the window or slipping. */
  windowWidth: number; windowAt?: number; fishAt?: number; state?: "in" | "slip";
}) {
  return <div ref={trackRef} className={r.track} data-in={state === "in"} data-slip={state === "slip"}>
    <div ref={windowRef} className={r.window} style={{ width: `${windowWidth * 100}%`, transform: `translateX(${(windowAt / windowWidth) * 100}%)` }} />
    <div ref={markerRef} className={r.marker} data-unknown={unknown ? "true" : undefined} style={{ transform: `translateX(${fishAt * 100}%)` }}>
      <PixelImage src={picture} px={32} className={r.fish} />
    </div>
  </div>;
}

export function LineGauge({ fillRef, gaugeRef, value, marks = [], label, near, low }: {
  fillRef?: Ref<HTMLDivElement>; gaugeRef?: Ref<HTMLDivElement>;
  /** The fill before the loop takes over (0..1). */
  value: number; marks?: readonly number[];
  /** Its name for screen readers (a progressbar). */
  label: string;
  /** Nearly full (it glows), or running low (red), before the loop takes over. */
  near?: boolean; low?: boolean;
}) {
  return <div ref={gaugeRef} className={r.gauge} data-near={near ? "true" : undefined} data-tone={low ? "low" : undefined} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
    <div ref={fillRef} className={r.fill} style={{ transform: `scaleX(${value})` }} />
    {marks.map((m) => <span key={m} aria-hidden className={r.mark} style={{ left: `${m * 100}%` }} />)}
  </div>;
}

export function PowerMeter({ meterRef, fillRef, readoutRef, zone, hint, value = 0, horizontal }: {
  meterRef?: Ref<HTMLDivElement>; fillRef?: Ref<HTMLDivElement>; readoutRef?: Ref<HTMLDivElement>;
  /** The gold tip: the top (the right end, horizontal) fraction of the meter. */
  zone: number; hint: ReactNode;
  /** The power before the loop takes over (0..1). */
  value?: number;
  /** Laid along the lane (the fill scales on x) instead of standing up: it stays under the character. */
  horizontal?: boolean;
}) {
  const tip = value >= 1 - zone;
  return <div ref={meterRef} className={r.meter} data-tip={tip ? "true" : undefined} data-axis={horizontal ? "x" : undefined}>
    <div className={r.meterTrack}>
      <div className={r.zone} style={horizontal ? { width: `${zone * 100}%` } : { height: `${zone * 100}%` }} />
      <div ref={fillRef} className={r.meterFill} style={{ transform: horizontal ? `scaleX(${value})` : `scaleY(${value})` }} />
    </div>
    <div className={r.meterText}>
      <div ref={readoutRef} className={r.readout}>{tip ? "Max" : `${Math.round(value * 100)}%`}</div>
      <div className={r.meterHint}>{hint}</div>
    </div>
  </div>;
}

export type ChipTone = "plain" | "wait" | "gold" | "alert";
export function StatusChip({ icon, tone = "plain", children }: { icon?: ReactNode; tone?: ChipTone; children: ReactNode }) {
  return <div className={r.chip} data-tone={tone} role="status">
    {icon && <span className={r.chipIcon} aria-hidden>{icon}</span>}
    <span>{children}</span>
  </div>;
}

/** The rarity's edge colour (the GUI sheet's one palette). */
const edge = (rarity: string) => `var(--ui-rarity-${rarity})`;

/**
 * The catch tag: a small bubble that floats over the player and the fish they hold up (David 2026-11-28: "make it
 * smaller and place it above the person and fish"). The name and its tags, the rarity and facts, an optional note,
 * and the action; a tail points down at the catch. Its host places it (the bubble's bottom middle is the tail's tip).
 * Edged in its rarity once developed; a new species' suspense swells it, and a rare one's edge charges up and flares.
 */
export function CatchBubble({ bubbleRef, name, developed, build, rarity, rarityLabel, rare, facts, tags, note, action, label }: {
  bubbleRef?: Ref<HTMLDivElement>;
  name: ReactNode; developed: boolean;
  /** A new species' suspense before it develops (ms): the bubble swells and trembles (a rare one's edge charges up). */
  build?: number;
  rarity: string; rarityLabel: ReactNode;
  /** Rare and up: its edge flares as it develops. */
  rare?: boolean;
  /** Small facts after the rarity (the size, the odds). */
  facts?: ReactNode; tags?: ReactNode; note?: ReactNode;
  action: { label: ReactNode; onClick: () => void };
  label: string;
}) {
  return <div ref={bubbleRef} className={r.bubble} data-developed={developed} data-rare={rare ? "true" : undefined}
    data-build={!developed && build ? "true" : undefined} role="dialog" aria-modal="false" aria-live="polite" aria-label={label}
    style={{ ["--edge" as string]: developed ? edge(rarity) : undefined, ...(!developed && build ? { ["--build" as string]: `${build}ms`, ["--build-edge" as string]: edge(rarity) } : {}) }}>
    <div className={r.bubbleHead}><p className={r.bubbleName}>{name}</p>{tags}</div>
    <div className={r.facts}><span className={r.rarity} data-rarity={rarity}>{rarityLabel}</span>{facts}</div>
    {note}
    <DarkButton size="sm" className={r.bubbleAction} onClick={action.onClick}>{action.label}</DarkButton>
  </div>;
}

/** A small tag on the catch tag (New, a record). */
export function CatchTag({ children }: { children: ReactNode }) {
  return <span className={r.tag}>{children}</span>;
}

/**
 * Sparks thrown from a point on the screen (px), in the given colours (tokens), gone when they land. A one-off (the
 * catch, a rare fish), never per frame; nothing under reduced motion.
 */
export function sparkBurst(x: number, y: number, colors: readonly string[], count = 12) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span"), a = (i / count) * Math.PI * 2 - Math.PI / 2, d = 36 + (i % 3) * 16;
    s.className = r.spark;
    Object.assign(s.style, { left: `${x}px`, top: `${y}px`, background: colors[i % colors.length] });
    document.body.appendChild(s);
    s.animate([
      { transform: "translate(0, 0) scale(0.4) rotate(0deg)", opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(1) rotate(160deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${Math.cos(a) * d * 1.2}px, ${Math.sin(a) * d * 1.2 + 16}px) scale(0.5) rotate(240deg)`, opacity: 0 },
    ], { duration: 560, easing: "cubic-bezier(0.15, 0.8, 0.4, 1)" }).onfinish = () => s.remove();
  }
}

const calm = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A few droplets thrown up off the fighting fish at a point on the screen (px), falling back. Nothing under reduced motion. */
export function splash(x: number, y: number, count = 3) {
  if (calm()) return;
  for (let i = 0; i < count; i++) {
    const d = document.createElement("span"), dx = (Math.random() - 0.5) * 34, up = 14 + Math.random() * 14;
    d.className = r.drop;
    Object.assign(d.style, { left: `${x}px`, top: `${y}px` });
    document.body.appendChild(d);
    d.animate([
      { transform: "translate(0, 0) scale(0.6)", opacity: 0.9 },
      { transform: `translate(${dx * 0.6}px, ${-up}px) scale(1)`, opacity: 0.9, offset: 0.45 },
      { transform: `translate(${dx}px, ${6}px) scale(0.5)`, opacity: 0 },
    ], { duration: 420 + Math.random() * 120, easing: "cubic-bezier(0.25, 0.7, 0.5, 1)" }).onfinish = () => d.remove();
  }
}

/** A token's colour now (canvas-confetti draws on a canvas, so it needs the value, not the var). */
const tokenColor = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || undefined;
/**
 * Confetti from a point on the screen (px) in the given colour tokens (`--name`), `power` (1 a light pop, 5 the
 * grandest) bursts of it. Nothing under reduced motion.
 */
export function confettiBurst(x: number, y: number, tokens: readonly string[], power = 1) {
  if (calm()) return;
  const colors = tokens.map(tokenColor).filter((c): c is string => !!c);
  const origin = { x: x / window.innerWidth, y: y / window.innerHeight };
  for (let i = 0; i < power; i++) {
    window.setTimeout(() => confetti({ particleCount: 34 + i * 12, spread: 70 + i * 14, startVelocity: 24 + i * 4, gravity: 0.75, decay: 0.92, scalar: 0.85,
      ticks: 200, shapes: ["circle", "square"], origin, colors, zIndex: 80, disableForReducedMotion: true }), i * 180);
  }
}
