"use client";

/**
 * Audio manager (sprint A7 infra; content landed 2026-07-03 cozy push;
 * hourly music + mute + weather/season ambience added in the audio pass,
 * ledger rows 84, 99, 106, 112-114, 125, 169).
 *
 * Original member-world files are CC0 (see
 * `web/public/audio/CREDITS.md`): ambient loops from Pixel-boy's Ninja
 * Adventure pack (Peaceful/Calm Village/Chill/Dream mapped to
 * dawn/day/dusk/night), SFX from Kenney RPG Audio + Interface Sounds,
 * dialogue voice blips from Ninja Adventure (animalese-lite for NPC chat).
 * Applicant music by Stream Cafe has separate source/use terms in CREDITS.md.
 * The missing-file fallback stays: a deleted file just runs silent.
 *
 * Exactly one music bed is audible at a time (David, 2026-10-30: "theres liek
 * 3 overlapping music"). Two crossfading channels share one cascading-candidate engine:
 *   - music: the bed. The room override, else the 12-block hourly file
 *     (`musicSchedule.ts`), else the CC0 time-of-day track, which is on disk.
 *     A musical loop layer (the campfire's drums, the soft beat) ducks it while
 *     it plays, so the drums replace the bed instead of stacking on it.
 *   - ambient: the member island's ambience is the remix (ambientRemix.ts,
 *     specs/audio/ambient-remix.md); this channel holds only a listed weather or
 *     season variant. The applicant island's Stream Cafe track plays here, as it
 *     always has: that island's bed.
 *
 * Public API:
 *   AudioManager.enable()                        — user gesture unlock
 *   AudioManager.setVolumes({ master, ambient, music, sfx })
 *   AudioManager.setMuted(bool)                   — silences all channels, keeps sliders
 *   AudioManager.setAmbience({ phase, weather, season }) — crossfade ambient, richer key
 *   AudioManager.setMusic({ block, phase, season, override }) — crossfade the music bed
 *   AudioManager.playSFX(name, { rate, gain })   — one-shot, overlapping safe; `rate` re-pitches it (the combat cues)
 *   AudioManager.playBlip()                      — random dialogue voice blip
 *   AudioManager.setLoop(src, gain)              — a looping layer on the world clock's bar (the campfire's drums, the
 *                                                  soft beat near dancers): Web Audio, faded to `gain`, 0 lets it go
 *   AudioManager.subscribe(listener)             — for React UI sync
 *   AudioManager.getState()
 */

import { assetUrl } from "@/lib/assetUrl";
import { buildMusicSrcList, type MusicBlock, type MusicOverride } from "./musicSchedule";
import { worldNow } from "./worldClock";
import type { IslandWeather } from "./islandWeather";
import type { Season } from "./season";
import { AIR_IR, BEDS, DETAILS, PIANO_FADE_IN_S, PIANO_FADE_OUT_S, PIANO_LEVEL, ROOM_IR, capBeds, detailBus, duckTarget, impulseSamples, mulberry32, nextDetailDelay, pianoGap, type Env, type RemixFrame } from "./ambientRemix";

/** The island's time of day as the bed hears it (the island's "evening" is "dusk"). */
export type DayPhase = "dawn" | "day" | "dusk" | "night";
export type AmbientPhase = DayPhase | "applicant-island" | "applicant-hq";
export type SFXName =
  | "footstep"
  | "jump"
  | "enter"
  | "exit"
  | "click"
  | "confirm"
  | "blip1"
  | "blip2"
  | "blip3"
  | "blip4"
  | "blip5"
  /** The TSI keycap keychain's click: the press and the return in one file (a stand-in until David's recording). */
  | "keyswitch"
  /** A fish bites, by hook tier (art/audio/synth_bite.py): louder and richer for legendary and divine. */
  | "bite"
  | "bite-legendary"
  | "bite-divine"
  /** A coin landing in the wallet (art/audio/synth_coin.py), played higher for each coin of a sale. */
  | "coin"
  /** The collection's stamp landing hard on the menu (art/audio/synth_stamp.py). */
  | "stamp-heavy"
  /** A footstep on grass (two takes, left and right). (SFX audit, David 2026-11-20). */
  | "footstep-grass"
  /** A footstep on sand. (SFX audit, David 2026-11-20). */
  | "footstep-sand"
  /** A footstep on stone. (SFX audit, David 2026-11-20). */
  | "footstep-stone"
  /** A footstep on wooden boards. (SFX audit, David 2026-11-20). */
  | "footstep-wood"
  /** A footstep in shallow water (four takes). (SFX audit, David 2026-11-20). */
  | "footstep-water"
  /** A fishing rod's cast into the water. (SFX audit, David 2026-11-20). */
  | "cast"
  /** A fish caught: a splash and a ding. (SFX audit, David 2026-11-20). */
  | "catch"
  /** A fishing reel winding in. (SFX audit, David 2026-11-20). */
  | "reel"
  /** Dropping into the water. (SFX audit, David 2026-11-20). */
  | "splash"
  /** The fish gets away. (SFX audit, David 2026-11-20). */
  | "fish-escape"
  /** A coin spent from the wallet. (SFX audit, David 2026-11-20). */
  | "coin-out"
  /** A shovel in the soil (two takes). (SFX audit, David 2026-11-20). */
  | "dig"
  /** An item equipped. (SFX audit, David 2026-11-20). */
  | "equip"
  /** Something dropped into the bag. (SFX audit, David 2026-11-20). */
  | "bag-thunk"
  /** A soft chime (two takes). (SFX audit, David 2026-11-20). */
  | "chime"
  /** Gathering from a bush or patch (four takes). (SFX audit, David 2026-11-20). */
  | "forage"
  /** Leaves rustling. (SFX audit, David 2026-11-20). */
  | "rustle"
  /** A landing. (SFX audit, David 2026-11-20). */
  | "land"
  /** An item placed down. (SFX audit, David 2026-11-20). */
  | "place"
  /** A sale. (SFX audit, David 2026-11-20). */
  | "sell"
  /** A stamp landing on paper. (SFX audit, David 2026-11-20). */
  | "stamp"
  /** A gem found. (SFX audit, David 2026-11-20). */
  | "gem"
  /** An item collected. (SFX audit, David 2026-11-20). */
  | "item-get"
  /** A level gained. (SFX audit, David 2026-11-20). */
  | "level-up"
  /** A quest completed. (SFX audit, David 2026-11-20). */
  | "quest-complete"
  /** An upgrade bought. (SFX audit, David 2026-11-20). */
  | "upgrade"
  /** Dropping into a slide: shoes scraping the ground (movement-tech round 5). */
  | "slide-scrape"
  | VbSfx
  | AwSfx;

/** The beach volleyball match's sounds, made in art/audio/synth_volleyball.py (lib/game/volleyball/sfx.ts plays them). */
export const VB_SFX = ["vb-bump", "vb-set", "vb-serve", "vb-dig", "vb-block", "vb-spike", "vb-perfect", "vb-good", "vb-early", "vb-late",
  "vb-sand", "vb-boom", "vb-net", "vb-tape", "vb-takeoff", "vb-touchdown", "vb-dive", "vb-charge", "vb-max", "vb-toss", "vb-whiff",
  "vb-point", "vb-point-them", "vb-win", "vb-call", "vb-out", "vb-heat", "vb-fire", "vb-flame"] as const;
export type VbSfx = (typeof VB_SFX)[number];
/** A rod's awakening (art/audio/synth_awaken.py; components/game/RodAwakening.tsx plays them): the build-up, each beat, the hit, the strikes. */
export const AW_SFX = ["aw-riser", "aw-heart", "aw-impact", "aw-thunder", "aw-wave"] as const;
export type AwSfx = (typeof AW_SFX)[number];

interface AudioManifest {
  ambient: Record<AmbientPhase, string>;
  sfx: Record<SFXName, string | readonly string[]>;
}

const MANIFEST: AudioManifest = {
  ambient: {
    dawn: "/audio/ambient/dawn.ogg",
    day: "/audio/ambient/day.ogg",
    dusk: "/audio/ambient/dusk.ogg",
    night: "/audio/ambient/night.ogg",
    "applicant-island": "/audio/ambient/applicant-ocean-railway.ogg",
    "applicant-hq": "/audio/ambient/applicant-willow-tree.ogg",
  },
  sfx: {
    footstep: "/audio/sfx/footstep.ogg",
    jump: "/audio/sfx/jump.ogg",
    enter: "/audio/sfx/enter.ogg",
    exit: "/audio/sfx/exit.ogg",
    click: "/audio/sfx/click.ogg",
    confirm: "/audio/sfx/confirm.ogg",
    blip1: "/audio/sfx/blip1.ogg",
    blip2: "/audio/sfx/blip2.ogg",
    blip3: "/audio/sfx/blip3.ogg",
    blip4: "/audio/sfx/blip4.ogg",
    blip5: "/audio/sfx/blip5.ogg",
    keyswitch: "/audio/sfx/keyswitch.ogg",
    bite: "/audio/sfx/bite.ogg",
    "bite-legendary": "/audio/sfx/bite-legendary.ogg",
    "bite-divine": "/audio/sfx/bite-divine.ogg",
    coin: "/audio/sfx/coin.ogg",
    "stamp-heavy": "/audio/sfx/stamp-heavy.ogg",
    "footstep-grass": ["/audio/sfx/footstep-grass-l.ogg", "/audio/sfx/footstep-grass-r.ogg"],
    "footstep-sand": "/audio/sfx/footstep-sand.ogg",
    "footstep-stone": "/audio/sfx/footstep-stone.ogg",
    "footstep-wood": "/audio/sfx/footstep-wood.ogg",
    "footstep-water": ["/audio/sfx/footstep-water-1.ogg", "/audio/sfx/footstep-water-2.ogg", "/audio/sfx/footstep-water-3.ogg", "/audio/sfx/footstep-water-4.ogg"],
    cast: "/audio/sfx/cast.ogg",
    catch: "/audio/sfx/catch.ogg",
    reel: "/audio/sfx/reel.ogg",
    splash: "/audio/sfx/splash.ogg",
    "fish-escape": ["/audio/sfx/fish-escape-1.ogg", "/audio/sfx/fish-escape-2.ogg"],
    "coin-out": "/audio/sfx/coin-out.ogg",
    dig: ["/audio/sfx/dig-1.ogg", "/audio/sfx/dig-2.ogg"],
    equip: "/audio/sfx/equip.ogg",
    "bag-thunk": "/audio/sfx/bag-thunk.ogg",
    chime: ["/audio/sfx/chime-1.ogg", "/audio/sfx/chime-2.ogg"],
    forage: ["/audio/sfx/forage-1.ogg", "/audio/sfx/forage-2.ogg", "/audio/sfx/forage-3.ogg", "/audio/sfx/forage-4.ogg"],
    rustle: "/audio/sfx/rustle.ogg",
    land: "/audio/sfx/land.ogg",
    place: "/audio/sfx/place.ogg",
    sell: "/audio/sfx/sell.ogg",
    stamp: "/audio/sfx/stamp.ogg",
    gem: "/audio/sfx/gem.ogg",
    "item-get": "/audio/sfx/item-get.ogg",
    "level-up": "/audio/sfx/level-up.ogg",
    "quest-complete": "/audio/sfx/quest-complete.ogg",
    upgrade: "/audio/sfx/upgrade.ogg",
    "slide-scrape": "/audio/sfx/slide-scrape.ogg",
    ...(Object.fromEntries(VB_SFX.map(n => [n, `/audio/sfx/${n}.ogg`])) as Record<VbSfx, string>),
    ...(Object.fromEntries(AW_SFX.map(n => [n, `/audio/sfx/${n}.ogg`])) as Record<AwSfx, string>),
  },
};

const BLIPS: SFXName[] = ["blip1", "blip2", "blip3", "blip4", "blip5"];

export interface AudioVolumes {
  master: number;  // 0-1
  ambient: number; // 0-1 (labelled "Ambience" in the settings UI)
  music: number;   // 0-1
  sfx: number;     // 0-1
}

export interface AudioState {
  enabled: boolean;
  muted: boolean;
  volumes: AudioVolumes;
  phase: AmbientPhase | null;
  music: { block: MusicBlock | null; override: MusicOverride };
}

/** The demo mix's setup as the caller gives it; hour, weather and season default to 13, clear, summer. */
export interface DemoMix {
  env: Env;
  hour?: number;
  weather?: IslandWeather;
  season?: Season;
  piano?: string;
}
/** The demo mix with its defaults filled in, as the driver reads it. */
export interface DemoMixState {
  env: Env;
  hour: number;
  weather: IslandWeather;
  season: Season;
  piano?: string;
}

const STORAGE_KEY = "tsi.audio.v1";
const CROSSFADE_MS = 800;

type Listener = (state: AudioState) => void;
type ChannelName = "ambient" | "music";

interface StoredPrefs {
  volumes: AudioVolumes;
  muted: boolean;
}

export const DEFAULT_VOLUMES: AudioVolumes = { master: 0.7, ambient: 0.6, music: 0.55, sfx: 0.8 };

/**
 * Where a loop of `lengthS` seconds is at the world-clock instant `worldMs` (s into it): every client starting a layer
 * there hears the same bar (the drum loops are whole bars at 120 BPM, as the dances are: lib/game/danceSync.ts).
 */
export function loopOffset(worldMs: number, lengthS: number): number {
  const len = lengthS * 1000, t = worldMs % len;
  return (t < 0 ? t + len : t) / 1000;
}
/**
 * A footstep's playback rate at `speedRatio` (the player's speed over walk speed): faster walking plays each step
 * faster and a touch higher (David, SFX library r1: "faster the sound goes faster"). The library renders its slow and
 * fast walks at these rates (art/audio/sfxlib.py WALKS). Pass it as playSFX's rate.
 */
export function footstepRate(speedRatio: number): number {
  return Math.min(1.2, Math.max(0.9, 1 + 0.3 * (speedRatio - 1)));
}
/**
 * Which take of a sound plays (SFX audit, David 2026-11-20): an explicit `variant` indexes the takes by modulo (a foot's
 * number picks its side), else a random take that never repeats `last` (so consecutive sounds vary). Returns the index.
 */
/** PITCH_JITTER: each one-shot's pitch is scaled by a random factor in this range (David, 2026-11-20). */
export const PITCH_JITTER = [0.92, 1.08] as const;
export const pitchJitter = (rand: () => number = Math.random) => PITCH_JITTER[0] + (PITCH_JITTER[1] - PITCH_JITTER[0]) * rand();

export function pickVariant(paths: readonly string[], variant?: number, last?: number, rand: () => number = Math.random): number {
  const n = paths.length;
  if (n <= 1) return 0;
  if (variant !== undefined && Number.isFinite(variant)) return ((Math.trunc(variant) % n) + n) % n;
  if (last === undefined) return Math.floor(rand() * n);
  return (last + 1 + Math.floor(rand() * (n - 1))) % n;
}
/** A loop layer: its buffer once decoded, its source while playing, its gain node, which bus it feeds and where its gain is heading. */
interface LoopLayer { buffer: AudioBuffer | null; loading: boolean; failed: boolean; source: AudioBufferSourceNode | null; gain: GainNode; target: number; idleAt: number; bus: LoopBus }
type LoopBus = "music" | "outdoor" | "interior";
/** How fast a layer fades in or out (s, the time constant). */
const LOOP_FADE_S = 0.35;
/** A layer silent this long stops its source (ms). */
const LOOP_IDLE_MS = 4000;
/** A remix bed silent this long drops its decoded buffer (ms); it reloads the next time it is wanted. */
const LOOP_EVICT_MS = 30000;
/** A playing loop layer this loud (or louder) silences the music bed; quieter, at the edge of its range, it dips it. */
const DUCK_FULL = 0.15;
/** The ambience graph's parameter time constant (s), as the drum loops use. */
const BUS_FADE_S = 0.35;
/** The duck's ease, down then up (s). */
const DUCK_DOWN_S = 0.4, DUCK_UP_S = 1.0;
/** The driver ticks at 4 Hz: the frame's own dt for the duck's numeric ease. */
const REMIX_DT_S = 0.25;

function readStoredPrefs(): StoredPrefs {
  if (typeof window === "undefined") {
    return { volumes: { ...DEFAULT_VOLUMES }, muted: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        volumes: {
          master: clamp01(parsed.master, DEFAULT_VOLUMES.master),
          ambient: clamp01(parsed.ambient, DEFAULT_VOLUMES.ambient),
          music: clamp01(parsed.music, DEFAULT_VOLUMES.music),
          sfx: clamp01(parsed.sfx, DEFAULT_VOLUMES.sfx),
        },
        muted: typeof parsed.muted === "boolean" ? parsed.muted : false,
      };
    }
  } catch {
    /* ignore */
  }
  return { volumes: { ...DEFAULT_VOLUMES }, muted: false };
}

function clamp01(n: unknown, fallback = 0): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

interface TrackChannel {
  current: HTMLAudioElement | null;
  next: HTMLAudioElement | null;
  raf: number | null;
  fadeStart: number;
  fadeProgress: number;
}

function emptyChannel(): TrackChannel {
  return { current: null, next: null, raf: null, fadeStart: 0, fadeProgress: 0 };
}

export class AudioManagerImpl {
  private enabled = false;
  private muted = false;
  private volumes: AudioVolumes = { ...DEFAULT_VOLUMES };
  private phase: AmbientPhase | null = null;
  private musicBlock: MusicBlock | null = null;
  private musicOverride: MusicOverride = null;

  private ambientKey: string | null = null;
  private ambientCandidates: string[] = [];
  private musicKey: string | null = null;
  private musicCandidates: string[] = [];

  private ambientCh: TrackChannel = emptyChannel();
  private musicCh: TrackChannel = emptyChannel();
  private oneShots = new Map<HTMLAudioElement, { name: SFXName; gain: number }>();
  /** The last take index played for a sound, so a random take never repeats it (SFX audit, David 2026-11-20). */
  private lastVariant = new Map<SFXName, number>();

  private missingFiles = new Set<string>();
  /** Looping layers (setLoop): one AudioContext, with the music, outdoor and interior buses and the piano chain. */
  private ctx: AudioContext | null = null;
  private loopBus: GainNode | null = null;
  private loops = new Map<string, LoopLayer>();
  private outdoorBus: GainNode | null = null;
  private outdoorLowpass: BiquadFilterNode | null = null;
  private interiorBus: GainNode | null = null;
  private remixPrimed = false;
  private ambienceBus: GainNode | null = null;
  private pianoIn: GainNode | null = null;
  /** One envelope gain per music element, so a crossfade never cuts the outgoing track's fade. */
  private pianoEnvs = new Map<HTMLAudioElement, GainNode>();
  private pianoLowpass: BiquadFilterNode | null = null;
  private pianoHigh: BiquadFilterNode | null = null;
  private pianoLow: BiquadFilterNode | null = null;
  private airSend: GainNode | null = null;
  private roomSend: GainNode | null = null;
  private pianoBus: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Float32Array<ArrayBuffer> | null = null;
  /** The ambience bus's duck (1, or 0.89 while the piano plays). */
  private duck = 1;
  /** Remix details: each one's next play time (context seconds), its decoded takes, and the take it played last. */
  private detailNextAt = new Map<string, number>();
  private detailBuffers = new Map<string, AudioBuffer>();
  private detailLoading = new Set<string>();
  private detailLast = new Map<string, number>();
  private detailVoices = 0;
  /** The silence between outdoor music tracks (ms), and whether the music was playing when the tab hid. */
  private gapTimer: ReturnType<typeof setTimeout> | null = null;
  private musicWasPlaying = false;
  private visibilityBound = false;
  /** The elements whose fade-out has already been scheduled for this play. */
  private pianoOut = new WeakSet<HTMLAudioElement>();
  /** The demo mix (spec section 4, "The demo mix"): fixed levels for the recording lane, or null for the player's mix. */
  private demo: DemoMixState | null = null;
  private demoRand: (() => number) | null = null;
  private warnedMissing = false;
  private listeners = new Set<Listener>();
  private cachedSnapshot: AudioState;

  constructor() {
    if (typeof window !== "undefined") {
      const prefs = readStoredPrefs();
      this.volumes = prefs.volumes;
      this.muted = prefs.muted;
    }
    this.cachedSnapshot = this.computeSnapshot();
  }

  private computeSnapshot(): AudioState {
    return {
      enabled: this.enabled,
      muted: this.muted,
      volumes: { ...this.volumes },
      phase: this.phase,
      music: { block: this.musicBlock, override: this.musicOverride },
    };
  }

  getState(): AudioState {
    // Must return a stable reference between mutations — useSyncExternalStore
    // bails into an infinite loop if every call yields a fresh object.
    return this.cachedSnapshot;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.cachedSnapshot = this.computeSnapshot();
    this.listeners.forEach((l) => l(this.cachedSnapshot));
  }

  private persist(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...this.volumes, muted: this.muted }));
    } catch {
      /* ignore quota errors */
    }
  }

  enable(): void {
    if (this.enabled || typeof window === "undefined") return;
    this.enabled = true;
    // The gesture resumes the audio context (beds, details and the piano bus live on it).
    this.loopContext();
    // Hidden tab: suspend the context and pause the music; both come back when the tab shows again.
    if (!this.visibilityBound && typeof document !== "undefined") {
      this.visibilityBound = true;
      document.addEventListener("visibilitychange", () => {
        const hidden = document.visibilityState === "hidden";
        if (hidden) {
          void this.ctx?.suspend().catch(() => {});
          if (this.musicCh.current && !this.musicCh.current.paused) {
            this.musicWasPlaying = true;
            this.musicCh.current.pause();
          }
        } else {
          void this.ctx?.resume().catch(() => {});
          if (this.musicWasPlaying && this.musicCh.current && !this.gapTimer) {
            this.musicWasPlaying = false;
            this.pianoFadeIn(this.musicCh.current);
            void this.musicCh.current.play().catch(() => {});
          }
        }
      });
    }
    // Anything set before enable (phase / music block) starts now; a demo mix starts its own piano.
    if (this.demo) {
      if (this.demo.piano) this.startChannel("music", [this.demo.piano]);
    } else {
      if (this.ambientKey) this.startChannel("ambient", this.ambientCandidates);
      if (this.musicKey) this.startChannel("music", this.musicCandidates);
    }
    this.notify();
  }

  setVolumes(partial: Partial<AudioVolumes>): void {
    this.volumes = {
      master: clamp01(partial.master, this.volumes.master),
      ambient: clamp01(partial.ambient, this.volumes.ambient),
      music: clamp01(partial.music, this.volumes.music),
      sfx: clamp01(partial.sfx, this.volumes.sfx),
    };
    this.persist();
    this.applyChannelVolumes();
    this.notify();
  }

  /** Mute silences every channel without losing the slider positions. */
  setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    this.persist();
    this.applyChannelVolumes();
    this.notify();
  }

  private applyChannelVolumes(): void {
    for (const name of ["ambient", "music"] as const) {
      const ch = this.channel(name);
      const target = this.channelVolume(name);
      if (ch.current) ch.current.volume = target * (ch.next ? 1 - ch.fadeProgress : 1);
      if (ch.next) ch.next.volume = target * ch.fadeProgress;
    }
    for (const [sound, { name, gain }] of this.oneShots) sound.volume = Math.min(1, this.sfxTargetVolume(name) * gain);
    if (this.ctx && this.loopBus) this.loopBus.gain.setTargetAtTime(this.targetVolume("music"), this.ctx.currentTime, 0.05);
    if (this.ctx && this.ambienceBus) this.ambienceBus.gain.setTargetAtTime(this.targetVolume("ambient") * this.duck, this.ctx.currentTime, 0.05);
  }

  /**
   * A looping layer on the world clock's bar (the campfire's drum song, the soft beat near dancers), faded toward
   * `gain` (0 lets it go; a layer silent a few seconds stops). `bus` picks the music bus (the drums, default) or a
   * remix bed's outdoor/interior bus. It loads once, on first asking, and starts at the bar's phase every client shares
   * (loopOffset). Mute and the sliders apply through the bus. A remix bed silent 30 s drops its buffer. Call it as
   * often as you like: nothing happens unless the gain moved.
   */
  setLoop(src: string, gain: number, bus: LoopBus = "music"): void {
    if (!this.enabled || typeof window === "undefined" || this.missingFiles.has(src)) return;
    const ctx = this.loopContext();
    if (!ctx) return;
    const dest = bus === "outdoor" ? this.outdoorBus : bus === "interior" ? this.interiorBus : this.loopBus;
    if (!dest) return;
    let layer = this.loops.get(src);
    const target = Math.max(0, Math.min(1, gain));
    if (!layer) {
      if (target <= 0) return;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(dest);
      layer = { buffer: null, loading: false, failed: false, source: null, gain: g, target: 0, idleAt: 0, bus };
      this.loops.set(src, layer);
    }
    const now = performance.now();
    if (Math.abs(target - layer.target) > 0.005) {
      layer.target = target;
      layer.gain.gain.setTargetAtTime(target, ctx.currentTime, LOOP_FADE_S);
      if (layer.source) this.applyChannelVolumes();
    }
    if (target > 0) {
      layer.idleAt = 0;
      if (!layer.buffer) { this.loadLoop(src, layer); return; }
      if (!layer.source) this.startLoop(layer);
    } else {
      if (layer.source) {
        if (!layer.idleAt) layer.idleAt = now;
        else if (now - layer.idleAt > LOOP_IDLE_MS) { try { layer.source.stop(); } catch { /* already stopped */ } layer.source = null; }
      }
      if (layer.bus !== "music" && layer.idleAt && now - layer.idleAt > LOOP_EVICT_MS && layer.buffer && !layer.loading) layer.buffer = null;
    }
  }

  /**
   * Open the loop layers' audio context ahead of their first use: opening the device took ~0.2 s of one frame, mid-walk,
   * the first time a campfire or a dance came in range. Call it behind a loading screen; it stays suspended until the
   * first gesture resumes it.
   */
  prepare(): void {
    if (typeof window !== "undefined") this.loopContext();
  }

  /**
   * The demo mix (spec section 4): fixed levels that ignore the sliders and mute, one environment's spot and moment,
   * and an optional piano file played from the start with the fades and no gap. `null` hands control back.
   */
  demoMix(opts: DemoMix | null): void {
    if (opts === null) {
      this.demo = null;
      this.demoRand = null;
      if (this.ctx && this.pianoBus) this.pianoBus.gain.setTargetAtTime(this.musicOverride === null ? PIANO_LEVEL : 1, this.ctx.currentTime, 0.05);
      this.applyChannelVolumes();
      this.notify();
      if (this.enabled) {
        this.stopMusicElement();
        if (this.musicKey) this.startChannel("music", this.musicCandidates);
      }
      return;
    }
    this.demo = {
      env: opts.env,
      hour: opts.hour ?? 13,
      weather: opts.weather ?? "clear",
      season: opts.season ?? "summer",
      ...(opts.piano ? { piano: opts.piano } : {}),
    };
    this.demoRand = mulberry32(7);
    if (this.ctx && this.pianoBus) this.pianoBus.gain.setTargetAtTime(PIANO_LEVEL, this.ctx.currentTime, 0.05);
    this.applyChannelVolumes();
    this.notify();
    if (this.enabled) {
      this.stopMusicElement();
      if (this.demo.piano) this.startChannel("music", [this.demo.piano]);
    }
  }

  /** The demo mix's setup, or null (the 4 Hz driver reads this). */
  demoMixState(): DemoMixState | null {
    return this.demo;
  }

  private stopMusicElement(): void {
    const ch = this.musicCh;
    if (ch.raf !== null) { cancelAnimationFrame(ch.raf); ch.raf = null; }
    if (ch.current) { ch.current.pause(); this.releasePiano(ch.current); ch.current = null; }
    if (ch.next) { ch.next.pause(); this.releasePiano(ch.next); ch.next = null; }
    ch.fadeProgress = 0;
    this.clearGap();
  }

  /**
   * The ambient remix's frame (ambientRemix.ts): the beds on their buses, the bus tone, the piano's room, the duck and
   * the detail clocks. Called at 4 Hz by the driver; `cap` limits the live beds (6, or 4 on the lite tier).
   */
  setRemix(frame: RemixFrame | null, cap: number): void {
    if (frame === null) {
      for (const bed of BEDS) this.setLoop(bed.src, 0, bed.bus);
      return;
    }
    const ctx = this.ctx;
    if (!ctx || !this.outdoorBus || !this.outdoorLowpass || !this.interiorBus) return;
    const t = ctx.currentTime;
    // The first frame sets the buses outright. Easing from their defaults (outdoors, unfiltered) opened a game loaded
    // indoors with a second of outdoor sound (David, round 3: "all audio clips start with a water sound").
    const primed = this.remixPrimed;
    this.remixPrimed = true;
    const to = (param: AudioParam | undefined, value: number) => {
      if (!param) return;
      if (primed) param.setTargetAtTime(value, t, BUS_FADE_S);
      else param.setValueAtTime(value, t);
    };
    to(this.outdoorBus.gain, frame.outdoorGain);
    to(this.outdoorLowpass.frequency, frame.outdoorLowpass);
    to(this.interiorBus.gain, frame.interiorGain);
    to(this.pianoLowpass?.frequency, frame.piano.cutoff);
    to(this.pianoHigh?.gain, frame.piano.highShelfDb);
    to(this.pianoLow?.gain, frame.piano.lowShelfDb);
    to(this.airSend?.gain, frame.piano.airWet);
    to(this.roomSend?.gain, frame.piano.roomWet);

    // The duck: the piano bus's RMS dips the ambience by 1 dB, easing down over 0.4 s and back over 1 s.
    const target = duckTarget(this.pianoRms());
    const tc = target < this.duck ? DUCK_DOWN_S : DUCK_UP_S;
    this.duck += (target - this.duck) * (1 - Math.exp(-REMIX_DT_S / tc));
    this.applyChannelVolumes();

    const gains = capBeds(frame.beds, cap);
    for (const bed of BEDS) this.setLoop(bed.src, gains[bed.id] ?? 0, bed.bus);

    // Details: one random clock each; at most 2 voices at once. The demo uses a seeded clock so a take repeats.
    const now = ctx.currentTime, rand = this.demoRand ?? Math.random;
    for (const detail of DETAILS) {
      const s = frame.details[detail.id] ?? 0;
      if (s <= 0) continue;
      let next = this.detailNextAt.get(detail.id);
      if (next === undefined) {
        next = now + nextDetailDelay(detail.every, s, rand);
        this.detailNextAt.set(detail.id, next);
        for (const file of detail.srcs) this.loadDetail(file);
      }
      if (now < next || this.detailVoices >= 2) continue;
      const index = pickVariant(detail.srcs, undefined, this.detailLast.get(detail.id), rand);
      const buffer = this.detailBuffers.get(detail.srcs[index]);
      if (!buffer) { this.loadDetail(detail.srcs[index]); continue; }
      this.detailLast.set(detail.id, index);
      this.playDetail(detail.gain * s, buffer, detailBus(detail, frame.interior), rand);
      this.detailNextAt.set(detail.id, now + nextDetailDelay(detail.every, s, rand));
    }
  }

  private loadDetail(src: string): void {
    if (this.detailLoading.has(src) || this.detailBuffers.has(src) || !this.ctx) return;
    this.detailLoading.add(src);
    const ctx = this.ctx;
    fetch(assetUrl(src)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(data => ctx.decodeAudioData(data))
      .then(buffer => { this.detailBuffers.set(src, buffer); this.detailLoading.delete(src); })
      .catch(() => { this.detailLoading.delete(src); this.markMissing(src); });
  }

  /** One detail voice: its take, pitch jitter, a random pan, and its bus. */
  private playDetail(gain: number, buffer: AudioBuffer, bus: "outdoor" | "interior", rand: () => number): void {
    const ctx = this.ctx, dest = bus === "interior" ? this.interiorBus : this.outdoorBus;
    if (!ctx || !dest) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitchJitter();
    const g = ctx.createGain();
    g.gain.value = Math.min(1, gain);
    const pan = ctx.createStereoPanner();
    pan.pan.value = -0.6 + 1.2 * rand();
    source.connect(g);
    g.connect(pan);
    pan.connect(dest);
    this.detailVoices++;
    source.onended = () => { this.detailVoices = Math.max(0, this.detailVoices - 1); };
    source.start();
  }

  /** The piano bus's RMS, from the analyser (0 when there is no context yet). */
  private pianoRms(): number {
    if (!this.analyser || !this.analyserData) return 0;
    this.analyser.getFloatTimeDomainData(this.analyserData);
    let sum = 0;
    for (let i = 0; i < this.analyserData.length; i++) sum += this.analyserData[i] ** 2;
    return Math.sqrt(sum / this.analyserData.length);
  }

  private loopContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      // 32 kHz where the browser allows it: a 30 s stereo bed decodes to about 7.7 MB.
      try { this.ctx = new AC({ sampleRate: 32000 }); } catch { this.ctx = new AC(); }
      const ctx = this.ctx;

      // The music bus: the drum loops, at master × music × mute.
      this.loopBus = ctx.createGain();
      this.loopBus.gain.value = this.targetVolume("music");
      this.loopBus.connect(ctx.destination);

      // The ambience: outdoor and interior buses into one master, at master × ambient × mute × duck.
      this.ambienceBus = ctx.createGain();
      this.ambienceBus.gain.value = this.targetVolume("ambient");
      this.ambienceBus.connect(ctx.destination);
      this.outdoorLowpass = ctx.createBiquadFilter();
      this.outdoorLowpass.type = "lowpass";
      this.outdoorLowpass.frequency.value = 18000;
      this.outdoorLowpass.connect(this.ambienceBus);
      this.outdoorBus = ctx.createGain();
      this.outdoorBus.gain.value = 1;
      this.remixPrimed = false;
      this.outdoorBus.connect(this.outdoorLowpass);
      this.interiorBus = ctx.createGain();
      this.interiorBus.gain.value = 0;
      this.interiorBus.connect(this.ambienceBus);

      // The piano chain: tone, then dry plus the air and room reverbs, then the piano bus and its analyser.
      this.pianoIn = ctx.createGain();
      this.pianoLowpass = ctx.createBiquadFilter();
      this.pianoLowpass.type = "lowpass";
      this.pianoLowpass.frequency.value = 9000;
      this.pianoHigh = ctx.createBiquadFilter();
      this.pianoHigh.type = "highshelf";
      this.pianoHigh.frequency.value = 6000;
      this.pianoLow = ctx.createBiquadFilter();
      this.pianoLow.type = "lowshelf";
      this.pianoLow.frequency.value = 250;
      this.pianoIn.connect(this.pianoLowpass);
      this.pianoLowpass.connect(this.pianoHigh);
      this.pianoHigh.connect(this.pianoLow);
      this.pianoBus = ctx.createGain();
      this.pianoBus.gain.value = this.demo || this.musicOverride === null ? PIANO_LEVEL : 1;
      const dry = ctx.createGain();
      dry.gain.value = 1;
      this.pianoLow.connect(dry);
      dry.connect(this.pianoBus);
      this.airSend = ctx.createGain();
      this.airSend.gain.value = 0.14;
      this.pianoLow.connect(this.airSend);
      const air = ctx.createConvolver();
      air.buffer = this.impulse(ctx, AIR_IR);
      this.airSend.connect(air);
      air.connect(this.pianoBus);
      this.roomSend = ctx.createGain();
      this.roomSend.gain.value = 0;
      this.pianoLow.connect(this.roomSend);
      const room = ctx.createConvolver();
      room.buffer = this.impulse(ctx, ROOM_IR);
      this.roomSend.connect(room);
      room.connect(this.pianoBus);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyserData = new Float32Array(this.analyser.fftSize);
      this.pianoBus.connect(this.analyser);
      this.analyser.connect(ctx.destination);
    } catch { this.ctx = null; this.loopBus = null; }
    return this.ctx;
  }

  /** A stereo impulse from seeded noise: the left channel seed 1, the right seed 2. */
  private impulse(ctx: AudioContext, ir: { seconds: number; preDelayS: number; dampHz: number }): AudioBuffer {
    const buffer = ctx.createBuffer(2, Math.round((ir.seconds + ir.preDelayS) * ctx.sampleRate), ctx.sampleRate);
    buffer.getChannelData(0).set(impulseSamples(ctx.sampleRate, ir.seconds, ir.preDelayS, ir.dampHz, 1));
    buffer.getChannelData(1).set(impulseSamples(ctx.sampleRate, ir.seconds, ir.preDelayS, ir.dampHz, 2));
    return buffer;
  }

  private loadLoop(src: string, layer: LoopLayer): void {
    if (layer.loading || layer.failed || !this.ctx) return;
    layer.loading = true;
    const ctx = this.ctx;
    fetch(assetUrl(src)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(data => ctx.decodeAudioData(data))
      .then(buffer => {
        layer.buffer = buffer; layer.loading = false;
        if (layer.target > 0 && !layer.source) this.startLoop(layer);
      })
      .catch(() => { layer.loading = false; layer.failed = true; this.markMissing(src); });
  }

  private startLoop(layer: LoopLayer): void {
    const ctx = this.ctx;
    if (!ctx || !layer.buffer) return;
    const lead = 0.05, source = ctx.createBufferSource();
    source.buffer = layer.buffer;
    source.loop = true;
    source.connect(layer.gain);
    source.start(ctx.currentTime + lead, loopOffset(worldNow() + lead * 1000, layer.buffer.duration));
    layer.source = source;
    this.applyChannelVolumes();
  }

  private mutedGain(): number {
    return this.muted ? 0 : 1;
  }

  private ambientSceneGain(): number {
    return this.phase === "applicant-island" || this.phase === "applicant-hq" ? 0.18 : 1;
  }

  private targetVolume(channel: ChannelName): number {
    // The demo mix's fixed levels ignore the sliders and mute (spec section 4).
    if (this.demo) return channel === "ambient" ? 0.42 : 0.7 * 0.55;
    if (channel === "ambient") return this.volumes.master * this.volumes.ambient * this.ambientSceneGain() * this.mutedGain();
    return this.volumes.master * this.volumes.music * this.mutedGain();
  }

  /** A channel's volume: the music bed's share drops while a musical loop layer plays (the loudest one decides; beds never duck it). */
  private channelVolume(channel: ChannelName): number {
    if (channel === "ambient") return this.targetVolume(channel);
    let loudest = 0;
    for (const layer of this.loops.values()) if (layer.bus === "music" && layer.source) loudest = Math.max(loudest, layer.target);
    return this.targetVolume(channel) * (1 - Math.min(1, loudest / DUCK_FULL));
  }

  private sfxTargetVolume(name: SFXName): number {
    const applicant = this.phase === "applicant-island" || this.phase === "applicant-hq";
    const sceneGain = applicant ? 0.25 : 1;
    const movementGain = applicant && (name.startsWith("footstep") || name === "jump") ? 0.35 : 1;
    return this.volumes.master * this.volumes.sfx * sceneGain * movementGain * this.mutedGain();
  }

  /** Richer ambient key: time of day, plus an optional weather/season variant tried first. */
  setAmbience(input: { phase: AmbientPhase; weather?: IslandWeather; season?: Season }): void {
    const candidates = ambientCandidates(input);
    const key = candidates.join("|");
    const phaseMoved = this.phase !== input.phase;
    this.phase = input.phase; // the member island's phases share one (silent) key, so this can move on its own
    if (this.ambientKey === key) {
      if (this.enabled && !this.ambientCh.current && !this.ambientCh.next) this.startChannel("ambient", candidates);
      if (phaseMoved) this.notify();
      return;
    }
    const previousKey = this.ambientKey;
    this.ambientKey = key;
    this.ambientCandidates = candidates;
    if (this.enabled) {
      if (previousKey === null) this.startChannel("ambient", candidates);
      else this.crossfadeChannel("ambient", candidates);
    }
    this.notify();
  }

  /** The music bed: the room override, else the 12-block hourly file (rows 106, 112-114), else the time-of-day track. */
  setMusic(input: { block: MusicBlock; phase: DayPhase; season?: Season | null; override?: MusicOverride }): void {
    const candidates = [...buildMusicSrcList(input.block, { season: input.season, override: input.override ?? null }), MANIFEST.ambient[input.phase]];
    const key = candidates.join("|");
    const override = input.override ?? null;
    if (this.demo) {
      // Keep tracking the player's key; the demo keeps playing its own piano.
      this.musicKey = key;
      this.musicCandidates = candidates;
      this.musicBlock = input.block;
      this.musicOverride = override;
      this.notify();
      return;
    }
    if (this.musicKey === key) {
      if (this.enabled && !this.musicCh.current && !this.musicCh.next) this.startChannel("music", candidates);
      return;
    }
    this.clearGap();
    this.musicOverride = override;
    if (this.ctx && this.pianoBus) this.pianoBus.gain.setTargetAtTime(override === null ? PIANO_LEVEL : 1, this.ctx.currentTime, 0.05);
    const previousKey = this.musicKey;
    this.musicKey = key;
    this.musicCandidates = candidates;
    this.musicBlock = input.block;
    if (this.enabled) {
      if (previousKey === null) this.startChannel("music", candidates);
      else this.crossfadeChannel("music", candidates);
    }
    this.notify();
  }

  private channel(name: ChannelName): TrackChannel {
    return name === "ambient" ? this.ambientCh : this.musicCh;
  }

  private isTracked(el: HTMLAudioElement): boolean {
    return (
      el === this.ambientCh.current || el === this.ambientCh.next ||
      el === this.musicCh.current || el === this.musicCh.next ||
      this.oneShots.has(el)
    );
  }

  private newAudio(loop: boolean): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;
    try {
      const el = new Audio();
      el.loop = loop;
      el.preload = "auto";
      return el;
    } catch {
      return null;
    }
  }

  /** Plays the first candidate not already known-missing, retrying the next on decode failure. */
  private playCascading(el: HTMLAudioElement, candidates: string[], index: number): void {
    let i = index;
    while (i < candidates.length && this.missingFiles.has(candidates[i])) i++;
    if (i >= candidates.length) return; // nothing left to try — stays silent
    const src = candidates[i];
    el.src = assetUrl(src);
    void el.play().catch((error: unknown) => {
      if (!this.isTracked(el)) return;
      this.oneShots.delete(el); // a one-shot that failed is done
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        this.enabled = false;
        this.stop();
        this.notify();
        return;
      }
      if (error instanceof DOMException && error.name === "NotSupportedError") {
        this.markMissing(src);
        this.playCascading(el, candidates, i + 1);
      }
    });
  }

  private startChannel(name: ChannelName, candidates: string[]): void {
    if (typeof window === "undefined" || !candidates.length) return;
    const el = this.newAudio(name === "ambient" || (!this.demo && this.musicOverride !== null));
    if (!el) return;
    el.volume = this.channelVolume(name);
    this.channel(name).current = el;
    if (name === "music") {
      this.feedPiano(el);
      this.pianoFadeIn(el);
      this.pianoFadeOut(el);
      if (!this.demo && this.musicOverride === null) this.onMusicEnded(el);
    }
    this.playCascading(el, candidates, 0);
  }

  private crossfadeChannel(name: ChannelName, candidates: string[]): void {
    if (typeof window === "undefined") return;
    const ch = this.channel(name);

    if (ch.raf !== null) {
      cancelAnimationFrame(ch.raf);
      ch.raf = null;
    }
    if (ch.next) {
      ch.next.pause();
      this.releasePiano(ch.next);
      ch.next = null;
    }

    const next = candidates.length ? this.newAudio(name === "ambient" || (!this.demo && this.musicOverride !== null)) : null;
    if (!next) {
      if (ch.current) {
        ch.current.pause();
        this.releasePiano(ch.current);
        ch.current = null;
      }
      return;
    }
    next.volume = 0;
    ch.next = next;
    ch.fadeProgress = 0;
    if (name === "music") {
      this.feedPiano(next);
      this.pianoFadeIn(next);
      this.pianoFadeOut(next);
      if (!this.demo && this.musicOverride === null) this.onMusicEnded(next);
    }
    this.playCascading(next, candidates, 0);

    // A block change outdoors crossfades over the piano's fade-in, so the new track arrives as gently as it starts.
    const fadeMs = name === "music" && !this.demo && this.musicOverride === null ? PIANO_FADE_IN_S * 1000 : CROSSFADE_MS;
    ch.fadeStart = performance.now();
    const fromTrack = ch.current;

    const tick = () => {
      const elapsed = performance.now() - ch.fadeStart;
      const t = Math.min(1, elapsed / fadeMs);
      ch.fadeProgress = t;
      this.applyChannelVolumes();
      if (t < 1) {
        ch.raf = requestAnimationFrame(tick);
      } else {
        ch.raf = null;
        if (fromTrack) { fromTrack.pause(); this.releasePiano(fromTrack); }
        ch.current = ch.next;
        ch.next = null;
      }
    };
    ch.raf = requestAnimationFrame(tick);
  }

  /** Route a music element through its own envelope, then the piano bus's tone and room. */
  private feedPiano(el: HTMLAudioElement): void {
    const ctx = this.loopContext();
    if (!ctx || !this.pianoIn) return;
    try {
      const env = ctx.createGain();
      env.gain.value = 0;
      ctx.createMediaElementSource(el).connect(env);
      env.connect(this.pianoIn);
      this.pianoEnvs.set(el, env);
    } catch { /* already routed */ }
  }

  /** Each play starts silent and swells over PIANO_FADE_IN_S (spec section 4, "Crossfade in and out"). */
  private pianoFadeIn(el: HTMLAudioElement): void {
    this.pianoOut.delete(el);
    const ctx = this.ctx, env = this.pianoEnvs.get(el);
    if (!ctx || !env) return;
    const t = ctx.currentTime;
    env.gain.cancelScheduledValues(t);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + PIANO_FADE_IN_S);
  }

  /** The last PIANO_FADE_OUT_S of a play ramps to silence, once per play; a looping override never fades out. */
  private pianoFadeOut(el: HTMLAudioElement): void {
    el.addEventListener("timeupdate", () => {
      if (el.loop || this.pianoOut.has(el)) return;
      const remaining = el.duration - el.currentTime;
      if (!Number.isFinite(remaining) || remaining <= 0 || remaining > PIANO_FADE_OUT_S) return;
      const ctx = this.ctx, env = this.pianoEnvs.get(el);
      if (!ctx || !env) return;
      this.pianoOut.add(el);
      const t = ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(env.gain.value, t);
      env.gain.linearRampToValueAtTime(0, t + remaining);
    });
  }

  /** An element that is done playing: drop its envelope from the graph and the map. */
  private releasePiano(el: HTMLAudioElement): void {
    const env = this.pianoEnvs.get(el);
    if (env) {
      try { env.disconnect(); } catch { /* already disconnected */ }
      this.pianoEnvs.delete(el);
    }
    this.pianoOut.delete(el);
  }

  /** Outdoors a track plays once: after it ends, wait `pianoGap` before playing it again. */
  private onMusicEnded(el: HTMLAudioElement): void {
    el.addEventListener("ended", () => {
      if (el !== this.musicCh.current || this.musicOverride !== null) return;
      this.musicWasPlaying = false;
      this.clearGap();
      this.gapTimer = setTimeout(() => {
        this.gapTimer = null;
        if (el !== this.musicCh.current) return;
        el.currentTime = 0;
        this.pianoFadeIn(el);
        void el.play().catch(() => {});
      }, pianoGap() * 1000);
    });
  }

  private clearGap(): void {
    if (this.gapTimer !== null) { clearTimeout(this.gapTimer); this.gapTimer = null; }
  }

  /** A one-shot. `rate` plays it faster and higher (or slower and lower) so one CC0 file can serve distinct cues; `gain` scales it. `variant` picks a take (see `pickVariant`). */
  playSFX(name: SFXName, { rate = 1, gain = 1, variant }: { rate?: number; gain?: number; variant?: number } = {}): void {
    if (!this.enabled || typeof window === "undefined") return;
    const entry = MANIFEST.sfx[name];
    const paths = typeof entry === "string" ? [entry] : entry;
    const index = pickVariant(paths, variant, this.lastVariant.get(name));
    if (paths.length > 1) this.lastVariant.set(name, index);
    const src = paths[index];
    if (this.missingFiles.has(src)) return; // already known missing
    const el = this.newAudio(false);
    if (!el) return;
    el.volume = Math.min(1, this.sfxTargetVolume(name) * gain);
    // Every one-shot plays at a slightly random pitch so repeats never sound identical (David, 2026-11-20).
    const r = rate * pitchJitter();
    el.defaultPlaybackRate = el.playbackRate = r; el.preservesPitch = false; // loading resets playbackRate to the default
    this.oneShots.set(el, { name, gain });
    el.onended = () => this.oneShots.delete(el);
    el.addEventListener("error", () => { if (el.error?.code === 4) this.markMissing(src); this.oneShots.delete(el); }, { once: true });
    this.playCascading(el, [src], 0);
  }

  /** Random short voice blip for NPC dialogue reveal (animalese-lite). */
  playBlip(): void {
    this.playSFX(BLIPS[Math.floor(Math.random() * BLIPS.length)]);
  }

  /** Stop world audio on route exit; keep the user’s sound preference for re-entry. */
  stop(): void {
    this.clearGap();
    this.musicWasPlaying = false;
    this.detailVoices = 0;
    for (const ch of [this.ambientCh, this.musicCh]) {
      if (ch.raf !== null) {
        cancelAnimationFrame(ch.raf);
        ch.raf = null;
      }
      if (ch.current) {
        ch.current.pause();
        this.releasePiano(ch.current);
        ch.current = null;
      }
      if (ch.next) {
        ch.next.pause();
        this.releasePiano(ch.next);
        ch.next = null;
      }
      ch.fadeProgress = 0;
    }
    for (const sound of this.oneShots.keys()) sound.pause();
    this.oneShots.clear();
    for (const layer of this.loops.values()) {
      try { layer.source?.stop(); } catch { /* already stopped */ }
      layer.source = null; layer.target = 0; layer.gain.gain.value = 0;
    }
  }

  private markMissing(src: string): void {
    this.missingFiles.add(src);
    if (!this.warnedMissing) {
      this.warnedMissing = true;
      console.warn(
        `[audio] Could not decode or load audio asset: ${src}`,
      );
    }
  }
}

/**
 * The weather and season variants in `public/audio/ambient/` (`{phase}-{weather|season}`, e.g. "day-rain"). Only
 * these are requested, so an unauthored variant is never a 404 (audit 2026-10 world item 19). Add a name here when its
 * file lands; `audioFiles.test.ts` checks every listed file is on disk.
 */
export const AMBIENT_VARIANTS: ReadonlySet<string> = new Set<string>([]);

/**
 * Ambient candidate list: a listed weather variant, then a listed season variant. The applicant island ends on its
 * scene track (on disk). The member island's ambience is the remix (`ambientRemix.ts`, specs/audio/ambient-remix.md),
 * so this channel only carries an authored variant.
 */
export function ambientCandidates(input: { phase: AmbientPhase; weather?: IslandWeather; season?: Season }, variants: ReadonlySet<string> = AMBIENT_VARIANTS): string[] {
  const { phase, weather, season } = input;
  const list: string[] = [];
  if (weather && weather !== "clear" && variants.has(`${phase}-${weather}`)) list.push(`/audio/ambient/${phase}-${weather}.ogg`);
  if (season && variants.has(`${phase}-${season}`)) list.push(`/audio/ambient/${phase}-${season}.ogg`);
  if (phase === "applicant-island" || phase === "applicant-hq") list.push(MANIFEST.ambient[phase]);
  return list;
}

// Singleton — module-scope so all consumers share one manager.
export const AudioManager = new AudioManagerImpl();
