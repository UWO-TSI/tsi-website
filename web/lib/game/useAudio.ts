"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import type { Vector3 } from "three";
import worldDoc from "@/data/world/world.json";
import { AudioManager, DEFAULT_VOLUMES, type AmbientPhase, type AudioState, type DayPhase } from "./audio";
import { BED_CAP, BED_CAP_LITE, DEMO_SPOTS, OUTDOOR_ENVS, buildEnvField, interiorOf, remixFrame, weatherMix, type EnvField, type Inside, type InteriorEnv, type OutdoorEnv } from "./ambientRemix";
import { musicBlockAt, type MusicOverride } from "./musicSchedule";
import { torontoHour } from "./islandTime";
import { isLand } from "./world/terrain";
import { village } from "./villageMap";
import type { IslandWeather } from "./islandWeather";
import type { Season } from "./season";

/**
 * React glue for the AudioManager singleton (sprint A7; extended in the
 * audio pass, rows 84, 99, 106, 112-114).
 *
 * - `useAmbientRemix(...)` drives the member island's ambient remix at 4 Hz from
 *   the player's position, the hour, the season and the weather (ambientRemix.ts).
 * - `useAmbience({ phase, weather, season })` keeps the manager's ambient
 *   bed on the caller's time of day, trying a weather/season variant first.
 * - `useMusicDirector({ phase, season, override })` keeps the music bed on the clock.
 * - `useAudioState()` exposes the manager state to UI (enable prompt + sliders).
 * - `useSoundUnlock()` turns sound on at the first tap or key (browsers need a gesture).
 */

export function useAmbience(input: { phase: AmbientPhase; weather?: IslandWeather; season?: Season }): void {
  const { phase, weather, season } = input;
  useEffect(() => {
    AudioManager.setAmbience({ phase, weather, season });
  }, [phase, weather, season]);
  useEffect(() => () => AudioManager.stop(), []);
}

/**
 * The member island's ambient remix (specs/audio/ambient-remix.md): builds the environment field once, then every
 * 250 ms mixes the beds and details by the player's position, the hour, the season and the weather. Indoors it keeps
 * the last outdoor point and eases the interiorness over 1.5 s.
 */
export function useAmbientRemix({ player, inside, crowd, at, weather, season, lite }: {
  player: RefObject<Vector3>; inside: Inside; crowd: number; at: number; weather: IslandWeather; season: Season; lite: boolean;
}): void {
  const latest = useRef({ inside, crowd, at, weather, season, lite });
  useEffect(() => { latest.current = { inside, crowd, at, weather, season, lite }; }, [inside, crowd, at, weather, season, lite]);
  useEffect(() => {
    let field: EnvField | null = null;
    const start = player.current;
    let lastOutdoor = start ? { x: start.x, z: start.z } : { x: 0, z: 0 };
    let lastInterior: InteriorEnv | null = null;
    let interiorness = 0;
    const tick = () => {
      const p = latest.current, pos = player.current;
      if (p.inside === null && pos) lastOutdoor = { x: pos.x, z: pos.z };
      const insideNow = interiorOf(p.inside);
      if (insideNow) lastInterior = insideNow;
      if (!field) {
        const terrain = village().terrain;
        field = buildEnvField(worldDoc, terrain ? (x, z) => !isLand(terrain, x, z) : () => false);
      }
      const demo = AudioManager.demoMixState();
      if (demo) {
        const outdoor = (OUTDOOR_ENVS as readonly string[]).includes(demo.env);
        const spot = outdoor ? DEMO_SPOTS[demo.env as OutdoorEnv] : DEMO_SPOTS.plaza;
        AudioManager.setRemix(remixFrame({
          x: spot.x, z: spot.z, hour: demo.hour, season: demo.season, weather: weatherMix(demo.weather),
          interior: outdoor ? null : (demo.env as InteriorEnv), interiorness: outdoor ? 0 : 1, field,
          t: performance.now() / 1000,
          crowd: 0,
        }), p.lite ? BED_CAP_LITE : BED_CAP);
        return;
      }
      const target = p.inside !== null ? 1 : 0, step = 0.25 / 1.5;
      interiorness += Math.max(-step, Math.min(step, target - interiorness));
      // Leaving a room keeps its tone while the interior bus fades.
      const interior = p.inside !== null ? interiorOf(p.inside) : (interiorness > 0 ? lastInterior : null);
      AudioManager.setRemix(remixFrame({
        x: lastOutdoor.x, z: lastOutdoor.z,
        hour: torontoHour(new Date(p.at)),
        season: p.season, weather: weatherMix(p.weather),
        interior, interiorness,
        field,
        t: performance.now() / 1000,
        crowd: p.crowd,
      }), p.lite ? BED_CAP_LITE : BED_CAP);
    };
    const id = window.setInterval(tick, 250);
    return () => {
      window.clearInterval(id);
      AudioManager.setRemix(null, 0);
      AudioManager.stop();
    };
  }, [player]);
}

/**
 * Keeps `AudioManager`'s music bed following the real Toronto clock
 * (rows 84, 106, 112-114): picks the current 2-hour block, re-checks every
 * minute (same cadence as `useIslandConditions`'s clock tick — a 2-hour
 * boundary doesn't need finer scheduling), swaps in the room override
 * whenever the player is indoors, and falls back to the `phase` track.
 */
export function useMusicDirector({ phase, season, override = null }: { phase: DayPhase; season?: Season; override?: MusicOverride }): void {
  useEffect(() => {
    const apply = () => AudioManager.setMusic({ block: musicBlockAt(), phase, season, override });
    apply();
    const id = window.setInterval(apply, 60_000);
    return () => window.clearInterval(id);
  }, [phase, season, override]);
}

const EMPTY_STATE: AudioState = {
  enabled: false,
  muted: false,
  volumes: DEFAULT_VOLUMES,
  phase: null,
  music: { block: null, override: null },
};

export function useAudioState(): AudioState {
  // useSyncExternalStore for clean SSR + tear-resistant client reads.
  return useSyncExternalStore(
    (cb) => AudioManager.subscribe(cb),
    () => AudioManager.getState(),
    () => EMPTY_STATE,
  );
}

/** Sound turns on at the first tap or key anywhere on the page, and again if the browser turned it off. */
export function useSoundUnlock(): void {
  const { enabled } = useAudioState();
  useEffect(() => {
    if (enabled) return;
    const unlock = () => AudioManager.enable();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, [enabled]);
}
