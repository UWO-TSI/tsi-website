"use client";

/**
 * /lab/dig: mock frames of the three archaeology dig loops pitched in specs/treasure.md section 13 (treasure lane,
 * round 4), each on desktop and phone, in the flat kit's fishing pieces (ReelPanel, ReelTags, StatusChip, LineGauge,
 * PowerMeter, CatchCard). Still frames for David's pick: nothing plays and nothing here ships. The world behind is a
 * blurred stand-in. Dev only (the lab layout 404s in production).
 */
import { useId, type ReactNode } from "react";
import { Brush, Hand, Radar, Shovel, Sparkles } from "lucide-react";
import { CatchCard, CatchTag, LineGauge, PowerMeter, ReelPanel, ReelTags, StatusChip } from "@/components/gui/flat/reel";
import { Keycap } from "@/components/gui";
import { iconUrl } from "@/lib/icons/keys";
import s from "./dig.module.css";

type Device = "desktop" | "phone";
type Condition = "pristine" | "fine" | "chipped";
const CONDITION: Record<Condition, string> = { pristine: "Pristine", fine: "Fine", chipped: "Chipped" };

/** A deterministic scatter of grains (integer hash, so the server and the browser agree), the same in every frame. */
const grains = (n: number, seed: number) => {
  let h = seed * 2654435761;
  const r = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9 | 0; return ((h >>> 0) % 1000) / 10; };
  return Array.from({ length: n }, () => ({ x: r(), y: r(), s: 0.5 + r() / 110 }));
};
const Grains = ({ n, seed, fill }: { n: number; seed: number; fill: string }) =>
  <>{grains(n, seed).map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.s} style={{ fill }} />)}</>;

const Find = ({ src, at, silhouette }: { src: string; at: [number, number, number]; silhouette?: boolean }) =>
  <image href={src} x={at[0] - at[2] / 2} y={at[1] - at[2] / 2} width={at[2]} height={at[2]} style={{ imageRendering: "pixelated", filter: silhouette ? "brightness(0) opacity(0.75)" : undefined }} />;

const Crack = ({ at }: { at: [number, number] }) =>
  <polyline points={`${at[0] - 7},${at[1] - 6} ${at[0] - 2},${at[1] - 1} ${at[0] - 4},${at[1] + 2} ${at[0] + 3},${at[1] + 7}`} style={{ fill: "none", stroke: "var(--ui-ink)", strokeWidth: 1.6, strokeLinejoin: "round" }} />;

/**
 * Loop A's square, seen from above: the sand on top, the packed earth under it, the clay the find lies in. `cut1` and
 * `cut2` are the brush's strokes through the first two layers (paths in 0..100).
 */
function BrushSquare({ find, cut1 = [], cut2 = [], silhouette, shimmer, crack, brush }: {
  find: { src: string; at: [number, number, number] }; cut1?: string[]; cut2?: string[]; silhouette?: boolean; shimmer?: boolean; crack?: boolean; brush?: [number, number];
}) {
  const id = useId().replace(/:/g, "");
  const mask = (key: string, cuts: string[], w: number) => <mask id={`${id}${key}`}><rect width="100" height="100" fill="white" />
    <g filter={`url(#${id}soft)`}>{cuts.map((d, i) => <path key={i} d={d} stroke="black" strokeWidth={w + (i % 3) * 2} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}</g></mask>;
  return <svg viewBox="0 0 100 100" className={s.square} role="img" aria-label="The dig square">
    <defs><filter id={`${id}soft`} x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="7" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="5" /><feGaussianBlur stdDeviation="0.7" /></filter>{mask("a", cut1, 13)}{mask("b", cut2, 10)}</defs>
    <rect width="100" height="100" style={{ fill: "var(--dig-clay)" }} /><Grains n={60} seed={3} fill="var(--dig-clay-2)" />
    <Find src={find.src} at={find.at} silhouette={silhouette} />
    {crack && <Crack at={[find.at[0], find.at[1]]} />}
    <g mask={`url(#${id}b)`}><rect width="100" height="100" style={{ fill: "var(--dig-earth)" }} /><Grains n={70} seed={2} fill="var(--dig-earth-2)" /></g>
    <g mask={`url(#${id}a)`}><rect width="100" height="100" style={{ fill: "var(--dig-sand)" }} /><Grains n={90} seed={1} fill="var(--dig-sand-2)" /></g>
    {shimmer && <ellipse cx={find.at[0]} cy={find.at[1]} rx={find.at[2] / 2} ry={find.at[2] / 2.4} style={{ fill: "none", stroke: "var(--ui-rarity-epic)", strokeWidth: 0.8, strokeDasharray: "2 2", opacity: 0.8 }} />}
    {brush && <g><circle cx={brush[0]} cy={brush[1]} r={7.5} style={{ fill: "rgb(255 255 255 / 0.18)", stroke: "white", strokeWidth: 0.9 }} />
      <circle cx={brush[0]} cy={brush[1]} r={1.2} style={{ fill: "white" }} /></g>}
  </svg>;
}

type Tile = "turf" | "dug" | "brushed";
type Ring = "cold" | "warm" | "hot";
const RING: Record<Ring, string> = { cold: "var(--ui-rarity-common)", warm: "var(--ui-gold)", hot: "var(--ui-error)" };
/** Loop B's square: a 5 by 5 of turf tiles over the clay; probe rings on the ones you've sounded. */
function ProbeSquare({ find, tiles = {}, rings = {}, spaded, shimmer }: {
  find: { src: string; at: [number, number, number] }; tiles?: Record<string, Tile>; rings?: Record<string, Ring>; spaded?: string; shimmer?: boolean;
}) {
  const n = 5, w = 100 / n;
  return <svg viewBox="0 0 100 100" className={s.square} role="img" aria-label="The probe grid">
    <rect width="100" height="100" style={{ fill: "var(--dig-clay)" }} /><Grains n={60} seed={4} fill="var(--dig-clay-2)" />
    <Find src={find.src} at={find.at} />
    {Array.from({ length: n * n }, (_, i) => {
      const c = i % n, r = Math.floor(i / n), k = `${c},${r}`, t = tiles[k] ?? "turf";
      if (t !== "turf") return <rect key={k} x={c * w + 0.6} y={r * w + 0.6} width={w - 1.2} height={w - 1.2} rx={2} style={{ fill: "none", stroke: t === "brushed" ? "var(--ui-rarity-legendary)" : "rgb(0 0 0 / 0.18)", strokeWidth: t === "brushed" ? 0.9 : 0.6 }} />;
      return <g key={k}><rect x={c * w + 0.6} y={r * w + 0.6} width={w - 1.2} height={w - 1.2} rx={2.5} style={{ fill: (c + r) % 2 ? "var(--dig-turf)" : "var(--dig-turf-2)" }} />
        {rings[k] && <><circle cx={c * w + w / 2} cy={r * w + w / 2} r={w * 0.32} style={{ fill: "none", stroke: RING[rings[k]], strokeWidth: 1.6 }} />
          <circle cx={c * w + w / 2} cy={r * w + w / 2} r={1.3} style={{ fill: "var(--ui-ink)" }} /></>}</g>;
    })}
    {spaded && <Crack at={spaded.split(",").map(v => Number(v) * w + w / 2) as [number, number]} />}
    {shimmer && <ellipse cx={find.at[0]} cy={find.at[1]} rx={find.at[2] / 2} ry={find.at[2] / 2.4} style={{ fill: "none", stroke: "var(--ui-rarity-epic)", strokeWidth: 0.8, strokeDasharray: "2 2" }} />}
  </svg>;
}

/** Loop C's square: the hole cut away from the side, its layers stacked, the find in the last one. */
function CutSquare({ find, gone, crack, ring }: { find: { src: string; at: [number, number, number] }; gone: number; crack?: boolean; ring?: number }) {
  const layers = [["var(--dig-turf)", "var(--dig-turf-2)"], ["var(--dig-sand)", "var(--dig-sand-2)"], ["var(--dig-earth)", "var(--dig-earth-2)"], ["var(--dig-clay)", "var(--dig-clay-2)"]];
  const top = 22, h = 19.5;
  return <svg viewBox="0 0 100 100" className={s.square} role="img" aria-label="The cut-away hole">
    <rect width="100" height="100" style={{ fill: "var(--dig-sky)" }} />
    {layers.map(([fill, speck], i) => {
      const y = top + i * h, open = i < gone;
      return <g key={i}><rect x="0" y={y} width="100" height={h + 0.4} style={{ fill }} />
        {open && <rect x="24" y={y} width="52" height={h + 0.4} style={{ fill: "rgb(0 0 0 / 0.28)" }} />}
        {!open && <path d={`M24 ${y} q 13 -2 26 0 t 26 0`} style={{ fill: "none", stroke: speck, strokeWidth: 1.2 }} />}</g>;
    })}
    <Find src={find.src} at={find.at} />
    {crack && <Crack at={[find.at[0] + 2, find.at[1] - 2]} />}
    {ring !== undefined && <><circle cx={find.at[0]} cy={find.at[1]} r={ring} style={{ fill: "none", stroke: "white", strokeWidth: 1.4, opacity: 0.95 }} />
      <circle cx={find.at[0]} cy={find.at[1]} r={find.at[2] * 0.62} style={{ fill: "none", stroke: "var(--ui-rarity-legendary)", strokeWidth: 1.4 }} /></>}
    <g transform={`translate(44 ${top + gone * h - 22})`}><rect x="5" y="0" width="2.4" height="13" rx="1" style={{ fill: "var(--dig-earth-2)" }} /><path d="M1 12 h10.4 v6 q-5.2 5 -10.4 0 z" style={{ fill: "var(--ui-ink-2)" }} /></g>
  </svg>;
}

const Cond = ({ c }: { c: Condition }) => <span className={s.condition} data-c={c}>{CONDITION[c]}</span>;
const Pips = ({ n, filled }: { n: number; filled: number }) => <span className={s.pips}>{Array.from({ length: n }, (_, i) => <span key={i} className={s.pip} data-used={i >= filled} />)}</span>;
const Gauge = ({ label, value, near }: { label: string; value: number; near?: boolean }) =>
  <div><div className={s.label}>{label}</div><LineGauge value={value} near={near} marks={[0.85]} label={label} /></div>;

/** One screen: the world behind, a status chip, the dig panel (or the catch card). */
function Frame({ device, chip, square, side, card }: { device: Device; chip?: ReactNode; square?: ReactNode; side?: ReactNode; card?: ReactNode }) {
  return <div className={s.frame} data-device={device} data-ui-theme="clean">
    <div className={s.world} /><span className={s.worldNote}>the world behind (stand-in)</span>
    {card ? <div className={s.cardSlot}>{card}</div> : <>
      {chip && <div className={s.chipSlot}>{chip}</div>}
      <div className={s.panelSlot}><ReelPanel className={s.panel}>{square}<div className={s.side}>{side}</div></ReelPanel></div>
    </>}
  </div>;
}

const card = (key: string, name: string, rarity: string, c: Condition, odds: string, line: string, isNew = true) =>
  <CatchCard picture={iconUrl(key)} name={name} developed rarity={rarity} rarityLabel={rarity[0].toUpperCase() + rarity.slice(1)} rare={rarity !== "common" && rarity !== "uncommon"}
    label={name} tags={<>{isNew && <CatchTag>New</CatchTag>}<Cond c={c} /></>} facts={<span>{odds}</span>} line={line} action={{ label: "Continue", onClick: () => {} }} />;

const hint = (device: Device, desktop: ReactNode, phone: ReactNode) => <div className={s.hint}>{device === "phone" ? phone : desktop}</div>;

/* ── Loop A: brush it out ─────────────────────────────────────────────────────────────────────────────────────── */
const AMMONITE = { src: iconUrl("find_ammonite"), at: [58, 56, 34] as [number, number, number] };
function loopA(device: Device): [string, ReactNode][] {
  const tags = <ReelTags name="???" water="sand" />;
  const brushHint = hint(device, <>Hold the mouse and drag to brush</>, <>Drag a finger to brush</>);
  return [
    ["A1 The spade cuts in", <Frame key="1" device={device} chip={<StatusChip tone="wait" icon={<Brush />}>Brush the sand away</StatusChip>}
      square={<BrushSquare find={AMMONITE} />}
      side={<>{tags}<Gauge label="Uncovered" value={0} /><div className={s.row}><Cond c="pristine" /></div>{brushHint}</>} />],
    ["A2 Brushing: something's there", <Frame key="2" device={device} chip={<StatusChip icon={<Brush />}>Something&apos;s there...</StatusChip>}
      square={<BrushSquare find={AMMONITE} silhouette brush={[66, 48]} cut1={["M14 30 Q40 18 70 28 T92 40", "M20 52 Q46 38 74 48 T90 64", "M26 70 Q50 58 80 70", "M36 84 Q56 76 74 86"]} cut2={["M46 50 Q58 44 70 52", "M48 62 Q60 56 70 64"]} />}
      side={<>{tags}<Gauge label="Uncovered" value={0.45} /><div className={s.row}><Cond c="pristine" /></div>{brushHint}</>} />],
    ["A3 Too fast over the find: it chips", <Frame key="3" device={device} chip={<StatusChip tone="alert" icon={<Hand />}>Easy! It chipped</StatusChip>}
      square={<BrushSquare find={AMMONITE} crack brush={[52, 60]} cut1={["M8 18 Q40 8 70 18 T96 26", "M6 34 Q40 24 70 34 T96 44", "M8 52 Q40 42 70 52 T96 60", "M8 70 Q40 60 70 70 T96 78", "M14 88 Q46 78 82 90"]} cut2={["M40 44 Q58 36 78 46", "M38 56 Q58 48 80 58", "M40 68 Q58 60 78 70", "M46 76 Q58 72 70 78"]} />}
      side={<>{tags}<Gauge label="Uncovered" value={0.8} /><div className={s.row}><Cond c="fine" /></div>{hint(device, <>Slow strokes keep it pristine</>, <>Slow strokes keep it pristine</>)}</>} />],
    ["A4 Lifted: the card", <Frame key="4" device={device} card={card("find_ammonite", "Ammonite", "rare", "fine", "1 in 50 per dig", "“Coiled up tight, as if it's still sleeping.”")} />],
  ];
}

/* ── Loop B: probe, then dig ─────────────────────────────────────────────────────────────────────────────────── */
const ELDER = { src: iconUrl("find_trilobite"), at: [60, 60, 38] as [number, number, number] };
function loopB(device: Device): [string, ReactNode][] {
  const tags = <ReelTags name="???" water="dirt" />;
  const tools = (on: "probe" | "spade" | "brush") => <div className={s.tools}>
    {([["probe", <Radar key="p" size={20} />, "Probe"], ["spade", <Shovel key="s" size={20} />, "Spade"], ["brush", <Brush key="b" size={20} />, "Brush"]] as const).map(([k, icon, label]) =>
      <span key={k} className={s.tool} data-on={on === k}><span className={s.toolFace}>{icon}</span>{label}</span>)}</div>;
  const tapHint = hint(device, <>Click a tile, <Keycap>1</Keycap><Keycap>2</Keycap><Keycap>3</Keycap> switch tools</>, <>Tap a tile</>);
  const around = { "1,1": "dug", "2,1": "dug", "3,1": "dug", "1,2": "dug", "1,3": "dug", "4,2": "dug", "4,3": "dug", "2,4": "dug", "3,4": "dug" } as const;
  return [
    ["B1 Sound it out first", <Frame key="1" device={device} chip={<StatusChip tone="wait" icon={<Radar />}>Probe to find it</StatusChip>}
      square={<ProbeSquare find={ELDER} />}
      side={<>{tags}<div><div className={s.label}>Probes</div><Pips n={3} filled={3} /></div>{tools("probe")}{tapHint}</>} />],
    ["B2 Cold, warm, hot", <Frame key="2" device={device} chip={<StatusChip tone="gold" icon={<Sparkles />}>Hot! It&apos;s right here</StatusChip>}
      square={<ProbeSquare find={ELDER} rings={{ "0,0": "cold", "4,1": "warm", "3,3": "hot" }} />}
      side={<>{tags}<div><div className={s.label}>Probes</div><Pips n={3} filled={0} /></div>{tools("spade")}{tapHint}</>} />],
    ["B3 Spade around it, brush on it", <Frame key="3" device={device} chip={<StatusChip tone="alert" icon={<Brush />}>Brush this one, not the spade</StatusChip>}
      square={<ProbeSquare find={ELDER} rings={{ "0,0": "cold", "4,1": "warm" }} tiles={{ ...around, "2,2": "dug", "3,3": "brushed", "2,3": "brushed" }} spaded="2,2" />}
      side={<>{tags}<Gauge label="Uncovered" value={0.6} /><div className={s.row}><Cond c="fine" /></div>{tools("brush")}</>} />],
    ["B4 Lifted: the card", <Frame key="4" device={device} card={card("find_trilobite", "Elder of the First Dawn", "legendary", "fine", "1 in 600 per dig", "“It was here before anything had eyes. It still looks surprised.”")} />],
  ];
}

/* ── Loop C: careful cuts ────────────────────────────────────────────────────────────────────────────────────── */
const AMBER = { src: iconUrl("find_amber"), at: [50, 90, 22] as [number, number, number] };
function loopC(device: Device): [string, ReactNode][] {
  const tags = <ReelTags name="???" water="dirt" />;
  const holdHint = hint(device, <>Hold <Keycap>E</Keycap> or the mouse, let go in the gold</>, <>Hold anywhere, let go in the gold</>);
  return [
    ["C1 Hold to press the spade in", <Frame key="1" device={device} chip={<StatusChip icon={<Shovel />}>Cut the turf</StatusChip>}
      square={<CutSquare find={AMBER} gone={0} />}
      side={<>{tags}<PowerMeter horizontal zone={0.16} value={0.55} hint="Let go in the gold" /><div className={s.row}><Cond c="pristine" /></div>{holdHint}</>} />],
    ["C2 Clean cut: a layer lifts out", <Frame key="2" device={device} chip={<StatusChip tone="gold" icon={<Sparkles />}>Clean cut!</StatusChip>}
      square={<CutSquare find={AMBER} gone={2} />}
      side={<>{tags}<PowerMeter horizontal zone={0.16} value={0.9} hint="Let go in the gold" /><div className={s.row}><Cond c="pristine" /></div>{holdHint}</>} />],
    ["C3 The last layer: brush on the beat", <Frame key="3" device={device} chip={<StatusChip tone="alert" icon={<Brush />}>Tap as the ring closes</StatusChip>}
      square={<CutSquare find={AMBER} gone={3} ring={19} />}
      side={<>{tags}<div><div className={s.label}>Brush</div><Pips n={3} filled={1} /></div><div className={s.row}><Cond c="pristine" /></div>{hint(device, <>Tap <Keycap>E</Keycap> on the gold ring</>, <>Tap on the gold ring</>)}</>} />],
    ["C4 Lifted: the card", <Frame key="4" device={device} card={card("find_amber", "Sunblood Amber", "epic", "pristine", "1 in 150 per dig", "“A drop of an older sun, still warm. Something small inside is waiting.”")} />],
  ];
}

const LOOPS = [
  { id: "a", title: "Loop A: Brush it out", line: "Drag to brush the layers away (sand, earth, clay); the find shows as a silhouette, then in colour. Brush too fast across it and it chips. About 5 to 12 s.", frames: loopA },
  { id: "b", title: "Loop B: Probe, then dig", line: "A 5 by 5 of turf: sound it with a few probes (cold, warm, hot), spade the tiles around the find, brush the ones on it. About 10 to 20 s.", frames: loopB },
  { id: "c", title: "Loop C: Careful cuts", line: "A cut-away of the hole: hold and let go in the gold to lift each layer clean; too deep chips it. The last layer is three taps on the beat. About 5 to 9 s.", frames: loopC },
] as const;

export default function DigLab() {
  return <main className={s.page}>
    <header className={s.intro}>
      <h1>Dig loops, round 4 (mock frames)</h1>
      <p>Three archaeology loops for the shovel (specs/treasure.md section 13), each as four still frames on desktop (960 by 540, half of 1080p) and phone (390 by 844), in the flat kit. Nothing here ships. Icons are today&apos;s stand-ins.</p>
    </header>
    {LOOPS.flatMap(loop => (["desktop", "phone"] as const).map(device =>
      <section key={`${loop.id}-${device}`} className={s.strip} data-device={device} data-shot={`tr4-loop-${loop.id}-${device}`}>
        <div className={s.stripHead}><h2>{loop.title} ({device})</h2><p>{loop.line}</p></div>
        <div className={s.frames}>{loop.frames(device).map(([label, frame]) => <div key={label} className={s.cell}><span className={s.cellLabel}>{label}</span>{frame}</div>)}</div>
      </section>))}
  </main>;
}
