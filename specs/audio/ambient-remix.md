# Ambient remix

Lane `game/ambient-remix` (David, 2026-12-04). The island's soundscape becomes a layered ambient mix per environment, with a solo piano blended into it the way Masakatsu Takagi's *Marginalia* records piano with the windows open: birds, insects, wind and rain in the same take, the piano inside the ambience, not on top of it.

Code: `web/lib/game/ambientRemix.ts` (the pure part: the environment field, the layer table, the curves, the gains), `web/lib/game/audio.ts` (the Web Audio buses, the beds, the details, the piano bus), `web/components/game/AudioController.tsx` (the 4 Hz driver). Tests: `ambientRemix.test.ts`, `audio.test.ts`, `audio.music.test.ts`.

## 1. The environment map

Every outdoor point on the member world has a weight for each environment, and the weights sum to 1. They come from the world's painted areas (`web/data/world/world.json` annotations, the same ones `lib/game/world/places.ts` names), the trees and the water.

| Environment | Where it comes from | Where it is (world x, z, the area's centre) |
|---|---|---|
| `beach` | the Beach and Lighthouse islet areas; land inside the Islands area | Beach (3, 102), Lighthouse (126, 104) |
| `sea` | water outside the Wharf area, and everything off the map | all round the island |
| `wharf` | the Wharf area, deck and water alike, and anything within 5 m of a deck square (the jetty, the sushi bar's pier) | (59, 49), the jetty at (91, 46) |
| `plaza` | the Village area, the houses and the lots | the fountain at (30, 50) |
| `meadow` | the Meadow, River and North island areas, and any unpainted land, where fewer than 3 trees stand within 12 m | (-39, -16), the river (-55, 59) |
| `forest` | the same areas where 3 or more trees (`forest-tree-*`, `river-tree-*`) stand within 12 m | the tree belts round the meadow and the ruins |
| `mountain` | the Mountain, Oracle Temple, Falls, Cave mouth and Pond areas | (1, -47) |
| `ruins` | the Ruins in forest area | (45, -32) |

Interiors replace the outdoor weights while you are inside (`inside` in `DefaultIslandWorld.tsx`):

| Interior | `inside` values |
|---|---|
| `house` | `house`, `hq`, `shop` |
| `cafe` | `cafe` |
| `museum` | `museum`, `oracle` (stone halls) |

The sushi bar is outdoors on its pier: it hears the wharf and the sea, and its own music slots as now.

### Crossfading by position

- A coarse field of 8 m cells over the world plus a 64 m margin of sea. Each cell's weights are the share of each environment among points on a 4 m lattice within 20 m of its centre. Built once, lazily, on the first call (about 4,000 cells).
- At the player's position the four surrounding cells blend bilinearly. Walking from the plaza to the wharf, the weights slide over about 30 m: no hard cut anywhere (a test walks the map in 1 m steps and checks no weight jumps by more than 0.1).
- Two more fields come from the same pass:
  - `water`: the share of water within 20 m. The sea's swell follows it.
  - `shore`: `4 * water * (1 - water)`, highest right at the waterline. The breaking waves follow it, so you hear them from the plaza's edge, the river mouth and the beach, not inland or far out.
- Point sources use distance: the fountain at (30, 50) is full within 4 m, then falls as `(1 - t)^2` to silence at 30 m.

## 2. Layers

Every layer's gain is

`base * sum over environments (env gain * weight) * time curve(hour) * season * weather damping`

clamped to 0..1. `hour` is the Toronto hour of the sky's instant (`conditions.skyAt ?? conditions.now`), so `?time=` and `?at=` move it.

### Beds (seamless loops on the world clock)

| Layer | File | Base | Environments | Time | Season | Weather |
|---|---|---|---|---|---|---|
| sea-swell | `amb-sea-1.ogg` (SFX audit pick) | 0.4 | by `water` | flat | | |
| sea-deep | `amb-open-sea.ogg` (audit pick) | 0.5 | sea 1 | flat | | |
| shore-edge | `amb-shore-1.ogg` (audit pick) | 0.6 | by `shore` | flat | | |
| shore-beach | `amb-shore-2.ogg` (audit pick) | 0.75 | beach 1 | flat | | |
| birds-day | `amb-birds-day.ogg` (audit pick) | 0.7 | meadow 1, forest 0.9, ruins 0.7, plaza 0.5, mountain 0.4, beach 0.25 | DAWN | BIRDS | rain x0.25, snow x0.5, fog x0.6 |
| birds-afternoon | `amb-birds-afternoon.ogg` (audit pick) | 0.4 | meadow 1, forest 0.6, plaza 0.6, beach 0.3 | AFTERNOON | BIRDS | rain x0.25, snow x0.5 |
| crickets | `amb-crickets.ogg` (audit pick) | 0.45 | meadow 1, plaza 0.6, beach 0.3 | NIGHT | INSECTS | rain x0.2, snow x0 |
| insects-night | `amb-insects-night.ogg` (new) | 0.45 | forest 1, ruins 1, meadow 0.5, mountain 0.4 | NIGHT | INSECTS | rain x0.2, snow x0 |
| forest-leaves | `amb-forest-leaves.ogg` (new) | 0.7 | forest 1, ruins 0.5 | flat | | x(0.6 + 0.6 wind), max 1 |
| mountain-wind | `amb-mountain-wind.ogg` (new) | 0.5 | mountain 1 | flat | | x(0.7 + 0.5 wind), max 1 |
| ruins-air | `amb-ruins-air.ogg` (new) | 0.45 | ruins 1 | flat | | |
| village-murmur | `amb-village-murmur.ogg` (new) | 0.4 | plaza 1 | ACTIVITY | | rain x0.5 |
| fountain | `amb-fountain.ogg` (new) | 0.5 | point (30, 50), 4 m to 30 m | flat | | |
| wharf-pilings | `amb-wharf-pilings.ogg` (new) | 0.4 | wharf 1 | flat | | |
| rain-light | `amb-rain-light.ogg` (new) | 0.45 | everywhere outdoors | flat | | `smoothstep(0, 0.3, rain) * (1 - 0.5 * smoothstep(0.6, 1, rain))` |
| rain-heavy | `amb-rain-heavy.ogg` (new) | 0.55 | everywhere outdoors | flat | | `smoothstep(0.55, 1, rain)` |
| wind-gusts | `bed-wind.ogg` (sky-ambient synth) | 0.6 | everywhere outdoors | flat | | `smoothstep(0.4, 1, wind)` |
| snow-hush | `amb-snow-hush.ogg` (new) | 0.5 | everywhere outdoors | flat | | `snow` |
| room-house | `amb-room-house.ogg` (new) | 0.5 | house | flat | | |
| room-cafe | `amb-room-cafe.ogg` (new) | 0.9 | cafe | flat | | |
| room-museum | `amb-room-museum.ogg` (new) | 0.45 | museum | flat | | |

The old single beds (`bed-dawn`, `bed-day`, `bed-dusk`, `bed-night`, `bed-rain`, `bed-fog`, `bed-snow`) are replaced and deleted. `amb-rain.ogg` (audit take 2, "a buzz background sound") is replaced by the two new rain beds; it stays on the review page as the comparison and is deleted after David's pick. `amb-crickets.ogg` (take 3, approved in the audit) stays; `amb-insects-night.ogg` is the soft redo David asked for in sky-ambient ("the night cricket chirps need to be redone ... more natural and more ambient and cozy"), and the page plays both.

### Details (short one-shots, each on its own random clock)

| Detail | Files | Gain | Every (s) | Environments | Time | Season | Weather |
|---|---|---|---|---|---|---|---|
| gull | `det-gull-{1,2}.ogg` | 0.35 | 12 to 35 | wharf 1, beach 1, sea 0.6 | ACTIVITY | | rain x0.4 |
| songbird | `det-songbird-{1,2}.ogg` | 0.3 | 5 to 16 | meadow 1, forest 1, ruins 0.6, plaza 0.4 | DAWN | BIRDS | rain x0.2, snow x0.5 |
| owl | `det-owl-{1,2}.ogg` | 0.28 | 30 to 80 | forest 1, ruins 1, meadow 0.3 | NIGHT | | rain x0.3 |
| frog | `det-frog-{1,2}.ogg` | 0.3 | 14 to 40 | meadow 0.5, forest 0.4, ruins 0.3 | NIGHT | FROGS | |
| wood-creak | `det-wood-creak-{1,2}.ogg` | 0.3 | 7 to 22 | wharf 1, house 0.4 | flat | | |

- A detail's strength `s` is its gain formula without the gain. Below 0.05 it is silent.
- When its clock fires it plays at `gain * s`, panned at random between -0.6 and 0.6, at a rate between 0.92 and 1.08. The take never repeats twice in a row (`pickVariant`).
- Its next time is a uniform pick in its range, divided by `max(s, 0.25)`: rarer where it barely belongs.
- At most 2 details sound at once.

### Curves (hour, value; linear between keys, wrapping at 24)

| Curve | Keys |
|---|---|
| DAWN | (0, 0) (4.5, 0) (5.5, 0.7) (6.5, 1) (8.5, 0.8) (10, 0.5) (17, 0.45) (19, 0.25) (20.5, 0) (24, 0) |
| AFTERNOON | (0, 0) (10, 0) (12, 0.6) (14, 1) (17, 0.8) (19, 0.2) (20, 0) (24, 0) |
| NIGHT | (0, 1) (4, 0.8) (5.5, 0.1) (6.5, 0) (18, 0) (19.5, 0.4) (21, 1) (24, 1) |
| ACTIVITY | (0, 0.08) (6, 0.1) (8, 0.7) (11, 1) (18, 1) (21, 0.4) (23, 0.1) (24, 0.08) |

| Season curve | spring | summer | autumn | winter |
|---|---|---|---|---|
| BIRDS | 1.15 | 1 | 0.8 | 0.35 |
| INSECTS | 0.35 | 1 | 0.75 | 0 |
| FROGS | 1 | 0.8 | 0.2 | 0 |

### Weather intensities

The scene's `IslandWeather` sets the intensities, 0 to 1: clear is wind 0.2; rain is rain 0.6 (mostly the light bed, a touch of the heavy); snow is snow 1; fog is fog 1; wind is wind 1. A storm can pass rain 1 later: the heavy bed takes over by itself.

## 3. Mixing

```
beds and details (outdoor) -> outdoor bus (low-pass) --\
beds (interior)            -> interior bus -------------+-> ambience bus (master x ambient x mute x duck) -> out
music elements             -> piano tone -> dry + air reverb + room reverb -> piano bus (master x music x mute x 0.7) -> out
```

- Every bed and detail runs in one Web Audio context, the one the campfire's drums already use.
- **Outdoor bus.** Its low-pass sits at 18 kHz outdoors (open), 9 kHz in fog, 7 kHz in snow (the hush), and 700 Hz at gain 0.25 indoors. Inside, you still hear the rain on the roof and the sea through the window, muffled.
- **Interior bus.** It holds the room tones.
- **Indoors and outdoors** crossfade over 1.5 s when you enter or leave (an interiorness value easing from 0 to 1).
- **The ambience bus** follows the master and ambience sliders and mute, as the old ambient channel did.
- **Fades.** Every layer eases toward its target with a 0.35 s time constant, as the drum loops do. The driver ticks at 4 Hz.
- **Voices.**
  - At most 6 beds play at once (4 on the lite tier): the loudest targets win, and the rest fade to 0.
  - A bed silent for 4 s stops its source.
  - A bed silent for 30 s drops its decoded buffer.
- **Memory.** The context runs at 32 kHz where the browser allows it, so a 30 s stereo bed decodes to about 7.7 MB. Six beds stay under 50 MB.
- **Hidden tab.** It suspends the context and pauses the music, and both resume when the tab shows again.

## 4. The piano bus

- **The slot.** The 12 hourly blocks in `web/public/assets/audio/music/{block}.mp3` (`MUSIC_FILES`, `musicSchedule.ts`) are where David's Suno piano tracks land. Until then the time-of-day track (`/audio/ambient/{dawn,day,dusk,night}.ogg`) is the placeholder that proves the blend.
- **Routing.** Each music element feeds the piano bus through a `MediaElementAudioSourceNode`. The element's volume still carries the crossfades, and the bus carries the room.
- **Loudness against the beds.** `art/audio/master_piano.py <export> <block>.mp3` masters a Suno piano export:
  - gain only, to **-22 LUFS integrated**, true peak at most -3 dBFS (a soft limiter only if the peak needs it, no compression, so the playing keeps its dynamics);
  - 3 ms fades at each end, the silence trimmed to 0.5 s, 48 kHz MP3 at 192 kbps.

  At the default sliders this puts the piano bus 2 to 4 LU over the ambience bus: present, but inside the ambience. The renders measure both buses and the page shows the difference. This replaces the README's -18 to -20 target for piano blocks only. The bar's jazz and other override tracks keep theirs.
- **Low in the mix.** The piano bus runs at 0.55 of the music slider (`PIANO_LEVEL`) for the hourly blocks; overrides play at 1.
- **Room character per environment.** Each environment has a preset. The piano's preset is the weighted blend of the outdoor presets at your position, then blended toward the interior's preset by interiorness. Cutoffs blend in log.

| Env | Low-pass | High shelf (6 kHz) | Low shelf (250 Hz) | Air wet | Room wet | Why |
|---|---|---|---|---|---|---|
| beach | 9 kHz | -2 dB | 0 | 0.10 | 0 | open, little comes back |
| sea | 9 kHz | -2 dB | 0 | 0.08 | 0 | open water |
| wharf | 8.5 kHz | -2 dB | 0 | 0.10 | 0.04 | wood close by |
| plaza | 9 kHz | -1.5 dB | 0 | 0.12 | 0.06 | the houses' walls |
| meadow | 9 kHz | -2 dB | 0 | 0.14 | 0 | a touch of air |
| forest | 7.5 kHz | -3 dB | +1 dB | 0.20 | 0 | trees diffuse and darken |
| mountain | 9.5 kHz | -1.5 dB | 0 | 0.20 | 0 | wide air |
| ruins | 7 kHz | -2.5 dB | +1 dB | 0.26 | 0.08 | stone |
| house | 6 kHz | 0 | +2 dB | 0 | 0.20 | close and warm |
| cafe | 6.5 kHz | 0 | +1.5 dB | 0 | 0.24 | a warm room with people |
| museum | 7 kHz | -1 dB | +1 dB | 0.22 | 0.10 | a big stone hall |

  The two impulse responses are made in code from seeded noise, so there are no files. Air is a 1.8 s decorrelated stereo tail with a 25 ms pre-delay, dark (4 kHz). Room is a 0.45 s tail.
- **Ducking.** The ambience bus dips by 1 dB (x0.89) while the piano plays, measured by an analyser on the piano bus (RMS over 0.01). It ducks over a 1.2 s attack and recovers over a 3 s release, so it is barely there.
- **Crossfade in and out.** Each play fades in over 3 s (`PIANO_FADE_IN_S`) and fades out over the last 5 s (`PIANO_FADE_OUT_S`), on a gain stage in the piano chain, so a track never starts or stops abruptly against the ambience. A block change crossfades over the same 3 s.
- **Silence between plays.** Outdoors, a block's track plays once. After it ends, 45 to 120 s of silence let the ambience carry before it plays again. The interior, cafe and bar overrides loop as before.

### The demo mix (for recording)

`AudioManager.demoMix({ env, hour, weather, season, piano })`, with dev query `?demomix=<env>&demopiano=<src>&demohour=<h>&demoweather=<w>` and dev hook `window.__demoMix(opts)`, plays one environment's mix at fixed levels for the demo-videos lane.
- It stands at that environment's `DEMO_SPOTS` point (the render positions) or inside its interior, at the given hour, weather and season (default 13, clear, summer).
- Levels are fixed and ignore the sliders and mute: ambience bus 0.42 (the defaults' 0.7 x 0.6), piano bus 0.21 (0.7 x 0.55 x `PIANO_LEVEL`).
- The piano plays from the start with its fades and no gap; details run with seed 7 so a take repeats.
- `demoMix(null)` hands control back to the player's position.
- A headless recorder still needs Chrome's `--autoplay-policy=no-user-gesture-required`, or one synthetic click.

## 5. Sounds and sources

New files are ElevenLabs sound generations (row 339; the coordinator confirmed on 2026-12-04 that it replaces sky-ambient's synthesised-or-CC0 rule). Each prompt is a literal field-recording description of one source, with no game words, as the SFX audits found works for world sounds. The script is `art/audio/gen_ambient.py`, and mastering is `art/audio/master.py` (ambience at -26 LUFS integrated, true peak -3 dBFS, 30 Hz high-pass, soft top, stereo Ogg). Beds are seamless 30 s loops (`loop: true`). Each file and its prompt is listed in `web/public/audio/sfx/SOURCES.md`.

The budget is 15,000 credits (the coordinator, 2026-12-04). Each bed gets 1 take, and a second only where the first fails the listen check (spectrum, loudness, loop seam, synthetic artefact). One-shots get 2 takes. The priority order, in case the cap is hit: rain, night insects, room tones, village murmur and fountain, wharf, forest, mountain and ruins air, snow, details.

### Credits used per call

| Id | Take | Seconds | Credits |
|---|---|---|---|
| amb-rain-light | 1 | 30 | 330 |
| amb-rain-heavy | 1 | 30 | 330 |
| amb-insects-night | 1 | 30 | 330 |
| amb-room-house | 1 | 30 | 330 |
| amb-room-cafe | 1 | 30 | 330 |
| amb-room-museum | 1 | 30 | 330 |
| amb-village-murmur | 1 | 30 | 330 |
| amb-fountain | 1 | 30 | 330 |
| amb-wharf-pilings | 1 | 30 | 330 |
| amb-forest-leaves | 1 | 30 | 330 |
| amb-mountain-wind | 1 | 30 | 330 |
| amb-ruins-air | 1 | 30 | 330 |
| amb-snow-hush | 1 | 30 | 330 |
| det-gull | 1 | 4 | 44 |
| det-songbird | 1 | 3 | 33 |
| det-owl | 1 | 4 | 44 |
| det-frog | 1 | 3 | 33 |
| det-wood-creak | 1 | 2.5 | 28 |
| det-gull | 2 | 4 | 44 |
| det-songbird | 2 | 3 | 33 |
| det-owl | 2 | 4 | 44 |
| det-frog | 2 | 3 | 33 |
| det-wood-creak | 2 | 2.5 | 28 |
| amb-rain-light | 2 | 30 | 330 |
| amb-rain-heavy | 2 | 30 | 330 |
| amb-insects-night | 2 | 30 | 330 |
| amb-room-house | 2 | 30 | 330 |
| amb-room-cafe | 2 | 30 | 330 |
| amb-room-museum | 2 | 30 | 330 |
| amb-village-murmur | 2 | 30 | 330 |
| amb-fountain | 2 | 30 | 330 |
| amb-wharf-pilings | 2 | 30 | 330 |
| amb-forest-leaves | 2 | 30 | 330 |
| **Total** | | | **7954** |

Second takes: made by the first run's check, which misread noise as clicks; picks were made from spectrograms (amb-rain-light 1, amb-rain-heavy 1, amb-insects-night 2, amb-room-house 2, amb-room-cafe 2, amb-room-museum 2, amb-village-murmur 1, amb-fountain 2, amb-wharf-pilings 1, amb-forest-leaves 2, amb-mountain-wind 1, amb-ruins-air 1, amb-snow-hush 1).

## 6. Evidence

`specs/evidence/ambient-remix/`. The clips are rendered headless from the game's own mix logic: `web/scripts/ambientRender.ts` writes each scene's layer automation from `ambientRemix.ts`, and `art/audio/render_remix.py` mixes the files with the same buses, filters, reverbs and duck. Nothing plays on a speaker.
