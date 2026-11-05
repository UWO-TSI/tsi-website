"use client";

/**
 * /lab/dig: the dig minigames pitched in specs/treasure.md section 14 (treasure lane, round 5), playable. Every dig
 * starts with the dig bar (click or tap as fast as you can; it drains), then by the pitch:
 *   ?game=split    brushing (loop A) for common and uncommon finds, careful cuts (loop C) for rare and up;
 *   ?game=sweeper  a Minesweeper-like grid for every find: spade the ground, brush the pieces.
 * `?find=purse|common|uncommon|rare|epic|legendary`, `?shovel=0..4`, `?seed=n`; `?clip=1` hides the lab bar and opens
 * `window.__dig` for the clip bot. Built from the flat kit's fishing pieces over a stand-in for the world. Dev only (the
 * lab layout 404s in production); nothing here ships until David picks.
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Brush, Hand, Shovel, Sparkles } from "lucide-react";
import { CatchCard, CatchTag, LineGauge, PowerMeter, ReelPanel, ReelTags, StatusChip, sparkBurst, type ChipTone } from "@/components/gui/flat/reel";
import { Keycap } from "@/components/gui";
import { iconUrl } from "@/lib/icons/keys";
import {
  BEATS, BRUSH_DONE, BRUSH_N, BRUSH_R, BRUSH_TILE_S, CONDITION, FILL_S, GOLD, KINDS, POWER, SHOVELS, SWEEP_SIZE, barDrain, barHit, brushSquare, brushStroke,
  brushTile, chip, chipSpeed, cutAt, cutsFor, near, onBeat, piecesLeft, ringAt, spade, splitStage, sweepGrid, uncovered,
  type Condition, type Kind, type Sweep, type Tier,
} from "./minigames";
import s from "./dig.module.css";

type Game = "split" | "sweeper";
type Phase = "bar" | "brush" | "cuts" | "sweep" | "card";

/** The stand-in finds (today's icons; the round 3 names). */
const FINDS: Record<Kind, { icon: string; name: string; surface: string; odds: string; line: string }> = {
  purse: { icon: "coin", name: "A purse of coins", surface: "sand", odds: "+24 coins", line: "“Someone buried their savings and forgot.”" },
  common: { icon: "find_sea_glass", name: "Sea Glass", surface: "sand", odds: "1 in 10 per dig", line: "“Frosted smooth by a thousand tides.”" },
  uncommon: { icon: "find_old_coin", name: "Old Coin", surface: "sand", odds: "1 in 25 per dig", line: "“A wave stamped on one side, worn away on the other.”" },
  rare: { icon: "find_ammonite", name: "Ammonite", surface: "sand", odds: "1 in 50 per dig", line: "“Coiled up tight, as if it's still sleeping.”" },
  epic: { icon: "find_amber", name: "Sunblood Amber", surface: "dirt", odds: "1 in 150 per dig", line: "“A drop of an older sun, still warm. Something small inside is waiting.”" },
  legendary: { icon: "find_trilobite", name: "Elder of the First Dawn", surface: "dirt", odds: "1 in 600 per dig", line: "“It was here before anything had eyes. It still looks surprised.”" },
};

/** What the clip bot reads (`?clip=1` only): the live numbers each stage writes as it runs. */
const probe: Record<string, unknown> = {};
const soil = (el: Element, ...names: string[]) => names.map((n) => getComputedStyle(el).getPropertyValue(`--dig-${n}`).trim());
const isKey = (e: KeyboardEvent) => (e.code === "Space" || e.code === "KeyE") && !e.repeat;

const Cond = ({ c }: { c: Condition }) => <span className={s.condition} data-c={c}>{CONDITION[c]}</span>;
const Pips = ({ n, filled }: { n: number; filled: number }) => <span className={s.pips}>{Array.from({ length: n }, (_, i) => <span key={i} className={s.pip} data-used={i >= filled} />)}</span>;
const Label = ({ children }: { children: ReactNode }) => <div className={s.label}>{children}</div>;

/** The dig UI over the world: the status chip above the panel (bottom centre; a bottom sheet on a phone). */
function Dock({ chip: [tone, icon, text], square, side }: { chip: [ChipTone, ReactNode, ReactNode]; square: ReactNode; side: ReactNode }) {
  return <div className={s.dock}>
    <StatusChip tone={tone} icon={icon}>{text}</StatusChip>
    <ReelPanel className={s.panel}>{square}<div className={s.side}>{side}</div></ReelPanel>
  </div>;
}

/* ── The dig bar: every dig ─────────────────────────────────────────────────────────────────────────────────────── */

/** Seen from above: the ground, and the hole opening as the bar fills. */
function HoleSquare({ fill, squareRef }: { fill: number; squareRef: React.Ref<SVGSVGElement> }) {
  const r = 8 + fill * 34;
  return <svg ref={squareRef} viewBox="0 0 100 100" className={s.square} data-square role="img" aria-label="The hole">
    <rect width="100" height="100" style={{ fill: "var(--dig-sand)" }} />
    {[[18, 22], [74, 16], [84, 70], [22, 80], [50, 88], [10, 50], [64, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.6 + (i % 3)} style={{ fill: "var(--dig-sand-2)" }} />)}
    <ellipse cx="50" cy="52" rx={r + 7} ry={(r + 7) * 0.82} style={{ fill: "var(--dig-earth)" }} />
    <ellipse cx="50" cy="52" rx={r} ry={r * 0.82} style={{ fill: "var(--dig-clay)" }} />
    <ellipse cx="50" cy={52 + r * 0.18} rx={r * 0.7} ry={r * 0.5} style={{ fill: "var(--dig-clay-2)" }} />
  </svg>;
}

function BarStage({ kind, tier, onDone }: { kind: Kind; tier: Tier; onDone: () => void }) {
  const [fill, setFill] = useState(0), [slow, setSlow] = useState(false);
  const f = useRef(0), last = useRef(0), done = useRef(false), squareRef = useRef<SVGSVGElement>(null);
  const hit = useCallback((x?: number, y?: number) => {
    if (done.current) return;
    f.current = barHit(f.current, kind, tier);
    last.current = performance.now();
    setFill(f.current);
    const sq = squareRef.current;
    if (sq) {
      sq.animate([{ transform: "translateY(3px) scale(0.985)" }, { transform: "none" }], { duration: 130, easing: "ease-out" });
      const b = sq.getBoundingClientRect();
      sparkBurst(x ?? b.left + b.width / 2, y ?? b.top + b.height / 2, soil(sq, "earth", "sand-2", "clay"), 5);
    }
    if (f.current >= 1) { done.current = true; window.setTimeout(onDone, 350); }
  }, [kind, tier, onDone]);
  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      if (!done.current) { f.current = barDrain(f.current, (now - prev) / 1000); setFill(f.current); setSlow(last.current > 0 && now - last.current > 380 && f.current > 0); }
      probe.fill = f.current;
      prev = now; raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const key = (e: KeyboardEvent) => { if (isKey(e)) { e.preventDefault(); hit(); } };
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", key); };
  }, [hit]);
  const started = fill > 0 || slow;
  const chipNow: [ChipTone, ReactNode, ReactNode] = fill >= 1 ? ["gold", <Sparkles key="i" />, "Broke through!"]
    : !started ? ["wait", <Shovel key="i" />, "Dig! As fast as you can"]
    : slow ? ["alert", <Hand key="i" />, "Faster, it's filling back in!"]
    : ["plain", <Shovel key="i" />, "Keep digging!"];
  return <div className={s.catcher} onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; hit(e.clientX, e.clientY); }}>
    <Dock chip={chipNow} square={<HoleSquare fill={fill} squareRef={squareRef} />} side={<>
      <ReelTags name="???" water={FINDS[kind].surface} />
      <div><Label>Dig</Label><LineGauge value={fill} near={fill > 0.85} low={slow} label="Dig" /></div>
      <div className={s.row}><Label>{SHOVELS[tier].name}</Label></div>
      <div className={s.hint}><span className={s.desk}>Click or press <Keycap>Space</Keycap> as fast as you can</span><span className={s.touch}>Tap as fast as you can</span></div>
    </>} />
  </div>;
}

/* ── Pitch 1, less rare: brush it out (loop A) ──────────────────────────────────────────────────────────────────── */

function BrushStage({ kind, tier, seed, cond, onChip, onDone }: { kind: Kind; tier: Tier; seed: number; cond: Condition; onChip: () => void; onDone: () => void }) {
  const b = useMemo(() => brushSquare(kind, seed), [kind, seed]);
  const canvas = useRef<HTMLCanvasElement>(null), img = useRef<HTMLImageElement | null>(null), cursor = useRef<HTMLDivElement>(null);
  const [u, setU] = useState(0), [chipped, setChipped] = useState(0), [fast, setFast] = useState(false);
  const drag = useRef<{ x: number; y: number; t: number } | null>(null), done = useRef(false);
  const draw = useCallback(() => {
    const c = canvas.current, g = c?.getContext("2d");
    if (!c || !g) return;
    const [sand, sand2, earth, earth2, clay, clay2] = soil(c, "sand", "sand-2", "earth", "earth-2", "clay", "clay-2"), k = c.width / BRUSH_N;
    g.fillStyle = clay; g.fillRect(0, 0, c.width, c.height);
    const size = b.find.r * 2.5 * k;
    if (img.current?.complete) g.drawImage(img.current, b.find.x * k - size / 2, b.find.y * k - size / 2, size, size);
    for (let y = 0; y < BRUSH_N; y++) for (let x = 0; x < BRUSH_N; x++) {
      const d = b.depth[y * BRUSH_N + x], odd = ((Math.imul(x * 374761393 + y * 668265263, 1274126177) >>> 0) % 7) < 2;
      if (d <= 0) continue;
      const left = b.layers - Math.ceil(d);
      if (d <= 1) { g.globalAlpha = 0.45 + d * 0.5; g.fillStyle = odd ? clay2 : clay; }
      else g.fillStyle = left === 0 ? (odd ? sand2 : sand) : (odd ? earth2 : earth);
      g.fillRect(x * k, y * k, k, k);
      g.globalAlpha = 1;
    }
    if (chipped) {
      g.strokeStyle = getComputedStyle(c).getPropertyValue("--ui-ink"); g.lineWidth = 1.2; g.beginPath();
      const cx = b.find.x * k, cy = b.find.y * k;
      g.moveTo(cx - 9, cy - 8); g.lineTo(cx - 2, cy - 1); g.lineTo(cx - 5, cy + 3); g.lineTo(cx + 4, cy + 9); g.stroke();
    }
  }, [b, chipped]);
  useEffect(() => {
    const i = new Image(); i.src = iconUrl(FINDS[kind].icon); i.onload = draw; img.current = i;
    probe.find = b.find; probe.chipSpeed = chipSpeed(tier);
    draw();
  }, [kind, tier, b, draw]);
  const cell = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    if (cursor.current) cursor.current.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
    return { x: ((e.clientX - r.left) / r.width) * BRUSH_N, y: ((e.clientY - r.top) / r.height) * BRUSH_N, t: performance.now() };
  };
  const stroke = (to: { x: number; y: number; t: number }) => {
    const from = drag.current;
    drag.current = to;
    if (!from || done.current) return;
    const speed = Math.hypot(to.x - from.x, to.y - from.y) / Math.max(0.008, (to.t - from.t) / 1000);
    setFast(speed > chipSpeed(tier) * 0.8);
    if (brushStroke(b, from.x, from.y, to.x, to.y, speed, tier, to.t / 1000)) { setChipped((n) => n + 1); onChip(); }
    const now = uncovered(b);
    setU(now); probe.uncovered = now;
    draw();
    if (now >= BRUSH_DONE) { done.current = true; window.setTimeout(onDone, 450); }
  };
  // Keys only: hold E and the brush sweeps by itself at a safe pace (slower, never chips).
  useEffect(() => {
    let raf = 0, held = false, t = 0, prev = 0;
    const loop = (now: number) => {
      if (held && !done.current) {
        t += (now - prev) / 1000;
        const span = b.find.r + 3, row = Math.floor(t / 0.9), along = (t % 0.9) / 0.9, dir = row % 2 ? -1 : 1;
        const x = b.find.x + dir * (along * 2 - 1) * span, y = b.find.y - span + ((row * 2.2) % (span * 2));
        stroke({ x, y, t: now });
      }
      prev = now; raf = requestAnimationFrame(loop);
    };
    const down = (e: KeyboardEvent) => { if (isKey(e)) { e.preventDefault(); held = true; drag.current = null; } };
    const up = (e: KeyboardEvent) => { if (e.code === "Space" || e.code === "KeyE") { held = false; drag.current = null; } };
    raf = requestAnimationFrame(loop);
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  });
  const chipNow: [ChipTone, ReactNode, ReactNode] = u >= BRUSH_DONE ? ["gold", <Sparkles key="i" />, "It came loose!"]
    : chipped && fast ? ["alert", <Hand key="i" />, "Easy! It chipped"]
    : u > 0 ? ["plain", <Brush key="i" />, fast ? "Slow down over it..." : "Something's there..."]
    : ["wait", <Brush key="i" />, "Brush the soil away"];
  return <Dock chip={chipNow} square={<div className={s.brushBox}>
    <canvas ref={canvas} width={BRUSH_N * 4} height={BRUSH_N * 4} className={s.square} data-square style={{ touchAction: "none" }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = cell(e); }}
      onPointerMove={(e) => { const c = cell(e); if (drag.current) stroke(c); }}
      onPointerUp={() => { drag.current = null; }} />
    <div ref={cursor} className={s.brushCursor} style={{ ["--r" as string]: `${(BRUSH_R * POWER[tier] * 100) / BRUSH_N}%` }} />
  </div>} side={<>
    <ReelTags name="???" water={FINDS[kind].surface} />
    <div><Label>Uncovered</Label><LineGauge value={u} marks={[BRUSH_DONE]} near={u > 0.7} label="Uncovered" /></div>
    <div className={s.row}><Cond c={cond} /></div>
    <div className={s.hint}><span className={s.desk}>Drag to brush, or hold <Keycap>E</Keycap></span><span className={s.touch}>Drag a finger to brush</span></div>
  </>} />;
}

/* ── Pitch 1, rarer: careful cuts (loop C, approved in round 4) ─────────────────────────────────────────────────── */

const LAYERS = ["turf", "sand", "earth"] as const;
/** The brush beat's ring: it closes from `from` on the find's gold ring (`target`), in the square's units. */
const from = 26, target = 10;
/** The hole cut away from the side: the layers still to cut, the find in the last one, the spade above the next. */
function CutSquare({ icon, layers, gone, press, crack, ring, target }: { icon: string; layers: number; gone: number; press: number; crack: boolean; ring?: number; target: number }) {
  const top = 16, h = (100 - top) / (layers + 1.8), fy = top + layers * h + h * 0.9, size = Math.min(h * 1.2, 24);
  return <svg viewBox="0 0 100 100" className={s.square} data-square role="img" aria-label="The cut-away hole">
    <rect width="100" height="100" style={{ fill: "var(--dig-sky)" }} />
    {[...LAYERS.slice(0, layers), "clay"].map((name, i) => {
      const y = top + i * h, open = Math.min(1, Math.max(0, gone - i));
      return <g key={i}><rect x="0" y={y} width="100" height={i < layers ? h + 0.4 : 100 - y} style={{ fill: `var(--dig-${name})` }} />
        {open > 0 && i < layers && <rect x="24" y={y} width="52" height={(h + 0.4) * open} style={{ fill: "rgb(0 0 0 / 0.28)" }} />}
        {open < 1 && i < layers && <path d={`M24 ${y + h * open} q 13 -2 26 0 t 26 0`} style={{ fill: "none", stroke: `var(--dig-${name}-2)`, strokeWidth: 1.2 }} />}</g>;
    })}
    <image href={iconUrl(icon)} x={50 - size / 2} y={fy - size / 2} width={size} height={size} style={{ imageRendering: "pixelated" }} />
    {crack && <polyline points={`${45},${fy - 6} ${50},${fy - 1} ${48},${fy + 2} ${55},${fy + 7}`} style={{ fill: "none", stroke: "var(--ui-ink)", strokeWidth: 1.4 }} />}
    {ring !== undefined && <><circle cx="50" cy={fy} r={target} style={{ fill: "none", stroke: "var(--ui-rarity-legendary)", strokeWidth: 1.6 }} />
      <circle cx="50" cy={fy} r={ring} style={{ fill: "none", stroke: "white", strokeWidth: 1.4 }} /></>}
    {ring === undefined && <g transform={`translate(44 ${top + gone * h - 19 + press * h * 0.55})`}>
      <rect x="5" y="0" width="2.4" height="13" rx="1" style={{ fill: "var(--dig-earth-2)" }} /><path d="M1 12 h10.4 v6 q-5.2 5 -10.4 0 z" style={{ fill: "var(--ui-ink-2)" }} /></g>}
  </svg>;
}

function CutsStage({ kind, tier, cond, onChip, onDone }: { kind: Kind; tier: Tier; cond: Condition; onChip: () => void; onDone: () => void }) {
  const total = cutsFor(kind, tier);
  const [gone, setGone] = useState(0), [v, setV] = useState(0), [ring, setRing] = useState(from), [beats, setBeats] = useState(0);
  const [say, setSay] = useState<[ChipTone, ReactNode, ReactNode]>(["wait", <Shovel key="i" />, "Hold to press the spade in"]);
  const [crack, setCrack] = useState(false);
  const held = useRef<number | null>(null), g = useRef(0), beat = useRef(0), lock = useRef(0), ringT0 = useRef(0), finished = useRef(false);
  const cutting = gone < total;
  const release = useCallback((val: number) => {
    held.current = null; setV(0);
    const r = cutAt(val, tier), last = g.current + 1 >= total;
    if (r === "shallow") { g.current += 0.5; setSay(["plain", <Shovel key="i" />, "Too shallow, half a layer"]); }
    else { g.current = Math.floor(g.current) + 1; }
    if (r === "clean") setSay(["gold", <Sparkles key="i" />, "Clean cut!"]);
    if (r === "deep" && last) { setCrack(true); onChip(); setSay(["alert", <Hand key="i" />, "Too deep! It chipped"]); }
    else if (r === "deep") { lock.current = performance.now() + 450; setSay(["alert", <Hand key="i" />, "Too deep, it jolted"]); }
    setGone(g.current);
    if (g.current >= total) { ringT0.current = performance.now() + 350; window.setTimeout(() => setSay(["wait", <Brush key="i" />, "Tap as the ring meets the gold"]), 700); }
  }, [tier, total, onChip]);
  const press = useCallback(() => {
    const now = performance.now();
    if (finished.current || now < lock.current) return;
    if (g.current < total) { if (held.current === null) held.current = now; return; }
    const r = ringAt((now - ringT0.current) / 1000, from, target);
    if (onBeat(r, target, tier)) {
      beat.current++; setBeats(beat.current); ringT0.current = now;
      setSay(["gold", <Sparkles key="i" />, beat.current >= BEATS ? "It came loose!" : "On the beat!"]);
      if (beat.current >= BEATS) { finished.current = true; window.setTimeout(onDone, 450); }
    } else { ringT0.current = now; setSay(["plain", <Brush key="i" />, "Missed, wait for the gold"]); }
  }, [tier, total, onDone]);
  const letGo = useCallback(() => { if (held.current !== null) release(Math.min(1, (performance.now() - held.current) / 1000 / FILL_S)); }, [release]);
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      if (held.current !== null) { const val = Math.min(1, (now - held.current) / 1000 / FILL_S); setV(val); if (val >= 1) release(1); }
      if (g.current >= total && !finished.current) setRing(ringAt(Math.max(0, now - ringT0.current) / 1000, from, target));
      Object.assign(probe, { cut: held.current === null ? null : (now - held.current) / 1000 / FILL_S, zone: GOLD[tier], ring: g.current >= total ? ringAt(Math.max(0, now - ringT0.current) / 1000, from, target) : null, target, beats: beat.current });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const down = (e: KeyboardEvent) => { if (isKey(e)) { e.preventDefault(); press(); } };
    const up = (e: KeyboardEvent) => { if (e.code === "Space" || e.code === "KeyE") letGo(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [press, letGo, release, tier, total]);
  return <div className={s.catcher} onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) press(); }} onPointerUp={letGo}>
    <Dock chip={say} square={<CutSquare icon={FINDS[kind].icon} layers={total} gone={gone} press={v} crack={crack} ring={cutting ? undefined : ring} target={target} />} side={<>
      <ReelTags name="???" water={FINDS[kind].surface} />
      {cutting ? <div><Label>Cut {Math.min(total, Math.floor(gone) + 1)} of {total}</Label><PowerMeter horizontal zone={GOLD[tier]} value={v} hint="Let go in the gold" /></div>
        : <div><Label>Brush</Label><Pips n={BEATS} filled={beats} /></div>}
      <div className={s.row}><Cond c={cond} /></div>
      <div className={s.hint}>{cutting ? <><span className={s.desk}>Hold <Keycap>E</Keycap> or the mouse, let go in the gold</span><span className={s.touch}>Hold anywhere, let go in the gold</span></>
        : <><span className={s.desk}>Tap <Keycap>E</Keycap> as the ring meets the gold</span><span className={s.touch}>Tap as the ring meets the gold</span></>}</div>
    </>} />
  </div>;
}

/* ── Pitch 2: the sweeper ───────────────────────────────────────────────────────────────────────────────────────── */

const NUMBER = ["", "var(--ui-rarity-rare)", "var(--ui-rarity-uncommon)", "var(--ui-error)", "var(--ui-rarity-epic)", "var(--ui-ink)", "var(--ui-ink)", "var(--ui-ink)", "var(--ui-ink)"];
function SweepStage({ kind, tier, seed, cond, onChip, onDone }: { kind: Exclude<Kind, "purse">; tier: Tier; seed: number; cond: Condition; onChip: () => void; onDone: () => void }) {
  const { n, pieces } = SWEEP_SIZE[kind], w = 100 / n;
  const [sw, setSw] = useState<Sweep | null>(null), [, redraw] = useState(0), [tool, setTool] = useState<"spade" | "brush">("spade");
  const [brushing, setBrushing] = useState<number | null>(null), [chips, setChips] = useState<number[]>([]);
  const [say, setSay] = useState<[ChipTone, ReactNode, ReactNode]>(["wait", <Shovel key="i" />, "Spade anywhere to start"]);
  const done = useRef(false);
  const finishIfDone = useCallback((g: Sweep) => {
    if (piecesLeft(g) || done.current) return;
    done.current = true; setSay(["gold", <Sparkles key="i" />, "Every piece is up!"]); window.setTimeout(onDone, 500);
  }, [onDone]);
  const act = useCallback((i: number, use: "spade" | "brush") => {
    if (brushing !== null || done.current) return;
    const g = sw ?? sweepGrid(kind, tier, i, seed);
    if (!sw) setSw(g);
    if (g.open[i]) return;
    if (use === "brush") {
      setBrushing(i); setSay(["plain", <Brush key="i" />, "Brushing..."]);
      window.setTimeout(() => {
        brushTile(g, i); setBrushing(null); redraw((x) => x + 1);
        setSay(g.piece[i] ? ["gold", <Sparkles key="i" />, `A piece! ${piecesLeft(g)} to go`] : ["plain", <Brush key="i" />, "Just soil"]);
        finishIfDone(g);
      }, BRUSH_TILE_S * 1000);
      return;
    }
    if (spade(g, i) === "chip") { setChips((c) => [...c, i]); onChip(); setSay(["alert", <Hand key="i" />, "Clang! The spade chipped a piece"]); }
    else setSay(["plain", <Shovel key="i" />, "Each number counts the pieces around it"]);
    redraw((x) => x + 1); finishIfDone(g);
  }, [brushing, sw, kind, tier, seed, onChip, finishIfDone]);
  useEffect(() => { probe.sweep = sw && { n: sw.n, piece: Array.from(sw.piece), open: Array.from(sw.open) }; probe.brushing = brushing; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "1") setTool("spade"); if (e.key === "2") setTool("brush"); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const found = sw ? pieces - piecesLeft(sw) : 0;
  return <Dock chip={say} square={<svg viewBox="0 0 100 100" className={s.square} data-square role="img" aria-label="The dig grid" onContextMenu={(e) => e.preventDefault()}>
    <rect width="100" height="100" style={{ fill: "var(--dig-clay)" }} />
    {Array.from({ length: n * n }, (_, i) => {
      const x = (i % n) * w, y = Math.floor(i / n) * w, open = sw?.open[i] ?? 0, isPiece = sw?.piece[i], count = sw && open === 1 ? near(sw, i) : 0;
      return <g key={i} data-tile={i} style={{ cursor: "pointer" }} onPointerDown={(e) => { e.preventDefault(); act(i, e.button === 2 ? "brush" : tool); }}>
        {!open ? <rect x={x + 0.6} y={y + 0.6} width={w - 1.2} height={w - 1.2} rx={2.5} style={{ fill: (i + Math.floor(i / n)) % 2 ? "var(--dig-turf)" : "var(--dig-turf-2)" }} />
          : <rect x={x + 0.6} y={y + 0.6} width={w - 1.2} height={w - 1.2} rx={2} style={{ fill: "var(--dig-earth)", stroke: isPiece ? "var(--ui-rarity-legendary)" : "none", strokeWidth: 0.9 }} />}
        {open && isPiece ? <image href={iconUrl(FINDS[kind].icon)} x={x + w * 0.12} y={y + w * 0.12} width={w * 0.76} height={w * 0.76} style={{ imageRendering: "pixelated" }} /> : null}
        {count > 0 && <text x={x + w / 2} y={y + w / 2 + w * 0.17} textAnchor="middle" style={{ font: `800 ${w * 0.5}px var(--gui-font)`, fill: NUMBER[count] }}>{count}</text>}
        {chips.includes(i) && <polyline points={`${x + w * 0.3},${y + w * 0.25} ${x + w * 0.5},${y + w * 0.48} ${x + w * 0.42},${y + w * 0.58} ${x + w * 0.7},${y + w * 0.8}`} style={{ fill: "none", stroke: "var(--ui-ink)", strokeWidth: 1.3 }} />}
        {!open && sw?.glint.includes(i) && <rect x={x + 2} y={y + 2} width={w - 4} height={w - 4} rx={2} className={s.glint} />}
        {brushing === i && <rect x={x + 0.6} y={y + 0.6} width={w - 1.2} height={w - 1.2} rx={2.5} className={s.brushing} />}
      </g>;
    })}
  </svg>} side={<>
    <ReelTags name="???" water={FINDS[kind].surface} />
    <div><Label>Pieces</Label><Pips n={pieces} filled={found} /></div>
    <div className={s.tools}>
      {([["spade", <Shovel key="s" size={20} />, "Spade", "1"], ["brush", <Brush key="b" size={20} />, "Brush", "2"]] as const).map(([k, icon, label]) =>
        <button key={k} type="button" className={s.tool} data-on={tool === k} onClick={() => setTool(k)}><span className={s.toolFace}>{icon}</span>{label}</button>)}
    </div>
    <div className={s.row}><Cond c={cond} /></div>
    <div className={s.hint}>Spade the ground, brush the pieces<span className={s.desk}>Right-click or <Keycap>2</Keycap> brushes</span></div>
  </>} />;
}

/* ── One dig, start to card ─────────────────────────────────────────────────────────────────────────────────────── */

function Dig({ game, kind, tier, seed, onAgain }: { game: Game; kind: Kind; tier: Tier; seed: number; onAgain: () => void }) {
  const [phase, setPhase] = useState<Phase>("bar"), [cond, setCond] = useState<Condition>("pristine");
  const t0 = useRef(0), [took, setTook] = useState(0);
  useEffect(() => { t0.current = performance.now(); }, []);
  const lose = useCallback(() => setCond(chip), []);
  const toCard = useCallback(() => {
    setTook((performance.now() - t0.current) / 1000); setPhase("card");
    if (kind !== "purse" && kind !== "common") window.setTimeout(() => sparkBurst(window.innerWidth / 2, window.innerHeight * 0.4, [`var(--ui-rarity-${kind})`, "var(--ui-gold)"], 16), 200);
  }, [kind]);
  const afterBar = useCallback(() => {
    if (kind === "purse") return toCard();
    setPhase(game === "sweeper" ? "sweep" : splitStage(kind) === "brush" ? "brush" : "cuts");
  }, [game, kind, toCard]);
  useEffect(() => { probe.phase = phase; probe.condition = cond; });
  const f = FINDS[kind];
  if (phase === "bar") return <BarStage kind={kind} tier={tier} onDone={afterBar} />;
  if (phase === "brush") return <BrushStage kind={kind} tier={tier} seed={seed} cond={cond} onChip={lose} onDone={toCard} />;
  if (phase === "cuts") return <CutsStage kind={kind} tier={tier} cond={cond} onChip={lose} onDone={toCard} />;
  if (phase === "sweep" && kind !== "purse") return <SweepStage kind={kind} tier={tier} seed={seed} cond={cond} onChip={lose} onDone={toCard} />;
  const rarity = kind === "purse" ? "common" : kind;
  return <div className={s.cardSlot}>
    <CatchCard picture={iconUrl(f.icon)} name={f.name} developed rarity={rarity} rarityLabel={kind === "purse" ? "Coins" : rarity[0].toUpperCase() + rarity.slice(1)}
      rare={kind === "rare" || kind === "epic" || kind === "legendary"} label={f.name}
      tags={kind === "purse" ? undefined : <><CatchTag>New</CatchTag><Cond c={cond} /></>}
      facts={<span>{f.odds} · dug in {took.toFixed(1)} s</span>} line={f.line} action={{ label: "Dig again", onClick: onAgain }} />
  </div>;
}

export default function DigLab() {
  return <Suspense fallback={null}><DigLabPage /></Suspense>;
}

function DigLabPage() {
  const q = useSearchParams(), kind = q.get("find") as Kind;
  const [cfg, setCfg] = useState({ game: (q.get("game") === "sweeper" ? "sweeper" : "split") as Game, kind: KINDS.includes(kind) ? kind : "common",
    tier: Math.min(4, Math.max(0, Number(q.get("shovel") ?? 0) | 0)) as Tier, seed: Number(q.get("seed") ?? 3) | 0, clip: q.has("clip") });
  const [run, setRun] = useState(0);
  useEffect(() => { (window as unknown as { __dig: typeof probe }).__dig = probe; }, []);
  const set = (patch: Partial<typeof cfg>) => { setCfg({ ...cfg, ...patch }); setRun((r) => r + 1); };
  return <main className={s.page} data-ui-theme="clean">
    <div className={s.world} />
    {!cfg.clip && <div className={s.labBar}>
      <span className={s.labTag}>lab</span>
      {(["split", "sweeper"] as const).map((g) => <button key={g} type="button" data-on={cfg.game === g} onClick={() => set({ game: g })}>{g === "split" ? "Pitch 1: brush or cuts" : "Pitch 2: sweeper"}</button>)}
      <select value={cfg.kind} onChange={(e) => set({ kind: e.target.value as Kind })} aria-label="What's down there">{KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select>
      <select value={cfg.tier} onChange={(e) => set({ tier: Number(e.target.value) as Tier })} aria-label="Shovel">{SHOVELS.map((sh, i) => <option key={sh.key} value={i}>{sh.name}</option>)}</select>
      <button type="button" onClick={() => set({ seed: cfg.seed + 1 })}>Again</button>
    </div>}
    <Dig key={`${run}`} {...cfg} seed={cfg.seed + run} onAgain={() => setRun((r) => r + 1)} />
  </main>;
}
