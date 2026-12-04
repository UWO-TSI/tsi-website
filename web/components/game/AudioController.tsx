"use client";

import { useEffect, type RefObject } from "react";
import type { Vector3 } from "three";
import { AudioManager, type DemoMix } from "@/lib/game/audio";
import { INTERIOR_ENVS, OUTDOOR_ENVS, type Env, type Inside } from "@/lib/game/ambientRemix";
import { useAmbientRemix, useSoundUnlock } from "@/lib/game/useAudio";
import { useOthersIn } from "./net/active";
import type { Area } from "@/lib/net/protocol";
import { ISLAND_WEATHERS, type IslandWeather } from "@/lib/game/islandWeather";
import type { Season } from "@/lib/game/season";

const ENVS: readonly string[] = [...OUTDOOR_ENVS, ...INTERIOR_ENVS];

/**
 * AudioController (sprint A7; extended in the audio pass and the ambient remix) — mounted once at the member island's
 * DOM root (ledger row 169 / polish-ownership item 9: the chime was silent there because nothing called
 * `AudioManager.enable()`).
 *
 * Responsibilities:
 *   1. Drive the AudioManager's ambient remix from the player's position, the hour, the season and the weather,
 *      and the crowd beds from the other players in your room (`useAmbientRemix`, ambientRemix.ts,
 *      specs/audio/ambient-remix.md).
 *   2. Enable sound on the first pointer/keyboard gesture anywhere on the page, so players don't have to find a
 *      button (row 1).
 *   3. In dev only, the demo mix's query (`?demomix=...`) and `window.__demoMix` (spec section 4).
 * Mute and the volumes live in Settings (`SettingsSheet.tsx`, row 259); the HUD's sound button went with playtest
 * round 1 (decision 3: "sound will be in setting"). Stays mounted: unmounting stops all sound.
 */
export default function AudioController({ player, inside, at, weather, season, lite }: {
  player: RefObject<Vector3>; inside: Inside; at: number; weather: IslandWeather; season: Season; lite: boolean;
}) {
  // The crowd beds follow the other players in your room (the roster's areas). The shop has no area: alone there.
  const area: Area = inside === "cafe" || inside === "hq" || inside === "museum" || inside === "oracle" ? inside : "village";
  const others = useOthersIn(area);
  const crowd = area === "village" ? 0 : others;
  useAmbientRemix({ player, inside, crowd, at, weather, season, lite });
  useSoundUnlock();

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const params = new URLSearchParams(window.location.search);
    const env = params.get("demomix");
    if (env && ENVS.includes(env)) {
      const hour = Number(params.get("demohour"));
      const weather = params.get("demoweather");
      AudioManager.demoMix({
        env: env as Env,
        ...(params.get("demohour") && Number.isFinite(hour) ? { hour } : {}),
        ...(weather && (ISLAND_WEATHERS as readonly string[]).includes(weather) ? { weather: weather as IslandWeather } : {}),
        ...(params.get("demopiano") ? { piano: params.get("demopiano")! } : {}),
      });
    }
    const w = window as unknown as { __demoMix?: (o: DemoMix | null) => void };
    w.__demoMix = (o) => AudioManager.demoMix(o);
    return () => { delete w.__demoMix; };
  }, []);

  return null;
}
