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
| `house` | `house` (a quiet room tone) |
| `cafe` | `cafe` |
| `museum` | `museum`, `oracle` (stone halls: the temple is the closest to the museum's hall) |
| `library` | `hq`, `shop` (the shop takes the library: the closest, a quiet wooden room with a few people browsing) |

The crowded rooms (cafe, museum, library) each have a few-people bed and a busy bed (round 2, David: "a less ppl and a more ppl sound effect for how many ppl are in it"). The count is the other players in the same multiplayer area, read from the roster by `useOthersIn(area)` (`components/game/net/active.ts`, the same hook the study seats and the cafe patrons use): `cafe`, `hq`, `museum` and `oracle` are areas. The shop has no area (`DefaultIslandWorld.tsx`: you are offline inside it), so it is always the few-people bed. `crowdMix(others)`: the few-people bed alone up to 1 other player, the busy bed alone from 6, an equal-power crossfade between (`smoothstep(1, 6, others)`).

The sushi bar is outdoors on its pier: it hears the wharf and the sea, and its own music slots as now.

### Crossfading by position

- A coarse field of 8 m cells over the world plus a 64 m margin of sea. Each cell's weights are the share of each environment among points on a 4 m lattice within 20 m of its centre. Built once, lazily, on the first call (about 4,000 cells).
- At the player's position the four surrounding cells blend bilinearly. Walking from the plaza to the wharf, the weights slide over about 30 m: no hard cut anywhere (a test walks the map in 1 m steps and checks no weight jumps by more than 0.1).
- Two more fields come from the same pass:
  - `water`: the share of water within 20 m. The sea's swell follows it.
  - `shore`: `4 * water * (1 - water)`, highest right at the waterline. The breaking waves follow it, so you hear them from the plaza's edge, the river mouth and the beach, not inland or far out.
- Point sources use distance: the fountain at (30, 50) is full within 5 m, then falls as `(1 - t)^2.5` (t from 5 to 30 m): -6 dB at 11 m (the plaza's usual standing spot), -12.6 dB at 16 m (the plaza's edge), -20 dB at 20 m, silent at 30 m (round 4, David: "only this loud when next to it or else it fades based on distance").

## 2. Layers

Every layer's gain is

`base * sum over environments (env gain * weight) * time curve(hour) * season * weather damping`

clamped to 0..1. `hour` is the Toronto hour of the sky's instant (`conditions.skyAt ?? conditions.now`), so `?time=` and `?at=` move it.

### Beds (seamless loops on the world clock)

| Layer | File | Base | Environments | Time | Season | Weather |
|---|---|---|---|---|---|---|
| sea-swell | `amb-sea-1.ogg` (SFX audit pick) | 0.4 | by `water` | flat | | |
| sea-deep | `amb-open-sea.ogg` (audit pick) | 0.33 (round 2: "too loud, bring it down a bit") | sea 1 | flat | | |
| shore-edge | `amb-shore-1.ogg` (audit pick) | 0.6 | by `shore` | flat | | |
| shore-beach | `amb-shore-2.ogg` (audit pick) | 0.75 | beach 1 | flat | | |
| birds-morning | `amb-birds-morning.ogg` (round 3: a recorded coniferous forest dawn chorus, CC0) | 0.52 | meadow 1, forest 0.9, ruins 0.3, mountain 0.4 | DAWN | BIRDS | rain x0.25, snow x0.5, fog x0.6 |
| birds-afternoon | `amb-birds-afternoon.ogg` (round 3: a sparser stretch of the same recording) | 0.4 | meadow 1, forest 0.6 | AFTERNOON | BIRDS | rain x0.25, snow x0.5 |
| insects-night | `amb-insects-night.ogg` | 0.28, with pauses | meadow 1, forest 1, plaza 0.6, ruins 0.7, mountain 0.4, beach 0.3 | NIGHT | INSECTS | rain x0.2, snow x0 |
| forest-leaves | `amb-forest-leaves.ogg` | 0.7 | forest 1, ruins 0.5 | flat | | x(0.6 + 0.6 wind), max 1 |
| mountain-wind | `amb-mountain-wind.ogg` | 0.5 | mountain 1 | flat | | x(0.7 + 0.5 wind), max 1 |
| ruins-air | `amb-ruins-air.ogg` | 0.45 | ruins 1 | flat | | |
| village-murmur | `amb-village-murmur.ogg` | 0.4 | plaza 1 | ACTIVITY | | rain x0.5 |
| fountain | `amb-fountain.ogg` (round 2) | 0.25 (round 5: -6 dB, "half what we have") | point (30, 50), 5 m to 30 m, power 2.5 | flat | | |
| wharf-pilings | `amb-wharf-pilings.ogg` | 0.25 (round 2: "the water splash ... too loud") | wharf 1 | flat | | |
| rain-light | `amb-rain-light.ogg` (round 2's take, cleaned) | 0.32 (round 4: -3 dB) | everywhere outdoors, x1.2 on the wharf and in the plaza (`RAIN_ENVS`) | flat | | `smoothstep(0, 0.3, rain) * (1 - 0.5 * smoothstep(0.6, 1, rain))` |
| rain-heavy | `amb-rain-heavy.ogg` (hum notched in round 2) | 0.65 (round 4: +1.5 dB) | as rain-light | flat | | `smoothstep(0.55, 1, rain)` |
| wind-gusts | `bed-wind.ogg` (sky-ambient synth) | 0.6 | everywhere outdoors | flat | | `smoothstep(0.4, 1, wind)` |
| snow-hush | `amb-snow-hush.ogg` | 0.5 | everywhere outdoors | flat | | `snow` |
| cafe-few, cafe-busy | `amb-cafe-few.ogg`, `amb-cafe-busy.ogg` (68 s each) | 0.5, 0.8 | cafe, by `crowdMix` | flat | | |
| museum-few, museum-busy | `amb-museum-few.ogg` (round 5: the busy bed thinned, 68 s), `amb-museum-busy.ogg` (68 s) | 0.45, 0.6 | museum, by `crowdMix` | flat | | |
| library-few, library-busy | `amb-library-few.ogg` (84.5 s), `amb-library-busy.ogg` (67.5 s) | 0.4, 0.7 | library, by `crowdMix` | flat | | |

The old single beds (`bed-dawn`, `bed-day`, `bed-dusk`, `bed-night`, `bed-rain`, `bed-fog`, `bed-snow`) are replaced and deleted. Round 2 (David's marks, 2026-12-04) deleted `amb-rain.ogg` (his "yes"), `amb-crickets.ogg` ("2,3,4 good": the picked crickets went, the soft insects play everywhere at night), `amb-birds-day.ogg` and the synthesised afternoon birds ("doesnt sound like real birds"), the round 1 `amb-room-cafe.ogg` and `amb-room-museum.ogg` (now layers of the few-people beds) and the two 3 s songbirds.

**The night chorus's pauses** (David: "make it stop once in a while"). `chorusGate(t)`: time runs in 40 s windows; in each, with a 0.7 chance, the chorus drops out for 3 to 7 s at a random spot, fading over 1.5 s each side. It is a pure function of the clock (`performance.now()` in game, the scene time in renders), so renders repeat.

### Details (short one-shots, each on its own random clock)

| Detail | Files | Gain | Every (s) | Environments | Time | Season | Weather |
|---|---|---|---|---|---|---|---|
| gull | `det-gull-{1..6}.ogg` (round 3: herring gulls, a wheeling gull, recorded; round 4: the hum gated out) | 0.35 | 12 to 35 | wharf 1, sea 0.6 | ACTIVITY | | rain x0.4 |
| gull-beach | the same files (round 4, David: "i dont hear the gulls in the beach blend") | 0.9 | 2 to 6 | beach 1 | ACTIVITY | | rain x0.4 |
| songbird | `det-song-*.ogg` (15 recorded phrases: Swainson's thrush, robin, white-crowned and song sparrows, junco, chickadee, towhee) | 0.3 | 8 to 24 | meadow 1, forest 1 | DAWN | BIRDS | rain x0.2, snow x0.5 |
| finch | `det-finch-*.ogg` (house finches and house sparrows) | 0.25 | 6 to 18 | plaza 1 | ACTIVITY | BIRDS | rain x0.2, snow x0.5 |
| farbird | `det-farbird-{1..8}.ogg` (distant birds; 5 to 8 are songbird phrases low-passed with a short stone echo) | 0.22 | 16 to 45 | ruins 1 | DAWN | BIRDS | rain x0.2, snow x0.5 |
| shorebird | `det-shore-*.ogg` (killdeer, oystercatchers) | 0.25 | 15 to 40 | beach 1, wharf 0.3 | ACTIVITY | | rain x0.4 |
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
- **Outdoor bus.** Its low-pass sits at 18 kHz outdoors (open), 9 kHz in fog, 7 kHz in snow (the hush), and 1.2 kHz at gain 0.5 indoors. Indoors only the rain comes through (`heardIndoors`); every other outdoor bed and detail is silent inside (round 4, David: "no outside sound coming in like water, maybe rain sound is fine but very faint"). The house has no bed (round 5, David: "house doesnt have ambient sounds"), so it is silent but for the rain: light rain -56 LUFS in game, the heavy about 6 dB more.
- **The first frame** sets the buses outright (`setValueAtTime`); later frames ease. Easing from the bus defaults (outdoors, open) opened a game loaded indoors with a second of unfiltered outdoor sound: the "water sound" at the start of round 3's interior clips (they stood on the fountain's spot).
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
| library | 6.5 kHz | 0 | +1.5 dB | 0.04 | 0.22 | a wooden reading room |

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

### Round 2 (David's marks, 2026-12-04; cap 12k credits)

The log is `art/audio/gen_ambient.r2.log.tsv` (4,158 credits). The API takes at most 450 characters of prompt (the first fountain prompt, 577, was refused with no charge). The credit counter lags a call now and then, so a call can log 0 and the next one double: the totals are right.

| Id | Seconds | Credits | Kept |
|---|---|---|---|
| amb-birds-morning, amb-birds-afternoon | 30, 30 | 660 | both |
| amb-fountain (take 1: a low bubbling under 700 Hz, no splash) | 30 | 330 | no |
| amb-fountain-b (take 2, the splash first) | 30 | 330 | yes |
| amb-cafe-few (near silent: -54 dB) | 30 | 330 | no: the round 1 cafe take is the few-people bed |
| amb-cafe-busy | 30 | 330 | yes |
| amb-museum-few (near silent, footsteps) | 30 | 330 | its footsteps, over the round 1 hall tone |
| amb-museum-busy | 30 | 330 | yes |
| amb-library-few, amb-library-few-r (both near silent, page turns) | 30, 30 | 660 | their events, over the cottage's room tone |
| amb-library-busy | 30 | 330 | yes |
| det-songbird-{robin,blackbird,wren,greattit,chaffinch,thrush} | 8 each | 528 | all six |

**The finish** (`gen_ambient.py --round 2 --finish`, then `master.py`):
- `art/audio/clean_bed.py --debuzz`: ElevenLabs' sound model leaves a steady 200 Hz harmonic series in many takes (up to 30 dB over the noise beside it: David's "background buzz" in the light rain). Each harmonic up to 8 kHz that stands 6 dB or more over its neighbours gets a narrow notch. It runs on every round 2 bed and on the kept beds whose cards were not approved as is (insects, house, forest leaves, ruins air, village murmur, wharf pilings). The heavy rain and the snow hush (approved as is) get the notches only, at the coordinator's QA: the hum is the buzz David heard. The mountain wind and the wind bed are untouched.
- Rain is x1.2 on the wharf and in the plaza (`RAIN_ENVS`), where the sea, the fountain and the murmur hid it: by day it now sits +1.3 LU (wharf) and +1.5 (plaza) over clear, +1.8 to +3.9 elsewhere, inside David's 1 to 4.
- The light rain ("a lil crackly should sound deeper"): `--decrackle 1.8` turns the 2 ms frames above 2.5 kHz that stand over 1.8 times their 100 ms median down to it (the high ticks fall from 3.4 to 0.9 a second, the heavy rain's rate), then a 110 Hz high-pass, -6 dB above 2.5 kHz, a 7.5 kHz low-pass and +6 dB round 700 Hz.
- The morning chorus swells over its 30 s, so its last 4 s crossfade into its start (`--xfade`).
- Filters run on the bed wrapped round (2 s of each end on the other side), in `clean_bed.py` and in `master.py` for ambience, so a loop's seam never meets a filter's start-up.

### Round 3 (David's round 2 marks, 2026-12-04)

- **The birds are real recordings.** David: "take clips of this and use it for birds and isolate the bird sound" (a commercially licensed YouTube film, so not usable); he chose CC0 field recordings instead. 43 cuts from 20 Freesound recordings whose pages state Creative Commons 0, from their high-quality previews (Ogg Vorbis 192 kbps, full band). `art/audio/birds_r3.py` lists every cut (source, start, length, high-pass) and prints the credit rows; the credits are in `web/public/audio/CREDITS.md`, "Ambient birds (CC0)". Each cut is high-passed under the birds (1 to 2 kHz for songbirds, 500 Hz for gulls), lightly denoised (`afftdn`, tracking the floor) and levelled like the round 2 details. Cuts where the bird sat under the noise were dropped after a spectrogram check (a noisy distant chickadee, surf-covered sandpipers and a beach gull, a garden sparrow, one oystercatcher, a Lost Coast thrush).
- **Per place:** forest and meadow, the songbirds and the chorus beds; the plaza, finches and sparrows only; the ruins, distant birds and a little of the chorus; the beach, sea and wharf, gulls and shorebirds, no songbirds.
- **The light rain** (David: "2 sounds like heavy rain now"): one ElevenLabs drizzle take (330 credits, `gen_ambient.r3.log.tsv`), its drops softened (`--decrackle 4`) and darkened (5 kHz low-pass, +6 dB round 600 Hz), over round 2's light rain 9 dB down as a faint wash, each levelled to -26 LUFS first, so its place in the mix is the same. Its 50 ms level now swings 5.7 dB (the heavy rain 1.6): drops, not a wash.
- **Levels:** the morning chorus at 0.52 keeps the piano +3.3 LU over the meadow at dawn; forest rain x0.95 keeps rain at +3.9 LU over a clear forest day. Day clear ambience: -44.0 (forest) to -37.4 (plaza) LUFS.

### Round 4 (David's round 3 marks, 2026-12-04; cap 2k credits)

- **Gulls:** the background between calls gated out (`clean_bed.denoise_profile`) under a 700 Hz high-pass, and a 12 kHz recorder whine notched. The low band under the calls fell 8 to 24 dB per cut.
- **Rain:** round 2's light rain again (the round 3 drizzle's drops read as splashes), 3 dB down; the heavy rain 1.5 dB up. Light rain now sits -1.9 (beach by day, where it damps the louder gulls) to +4.3 LU (plaza at night) over a clear day, mostly 0 to 2; heavy rain +3.5 to +9.6 (beach by day +0.3). David's words override the 1 to 4 LU band.
- **Beach gulls:** their own detail at gain 0.9 every 2 to 6 s (the beach weight peaks near 0.5 on land). Their loudest moments stand 20 dB over the waves' median in the 1.8 to 4.5 kHz band (7.7 in round 3).
- **Crowd beds** (`gen_ambient.py --round 4 --finish`): each piece levelled on its median 400 ms level, chained with 1 s crossfades, the last 2 s crossfaded into the start. Two takes each (one new ElevenLabs take per bed, 1,980 credits), plus 12 s of the two laid over each other from different points, so each runs past 60 s with no stretch heard twice as it was. The cafe's plate and cup clinks that stand 18 dB over the room are ducked 10 dB (`clean_bed.duck_dings`).

### Round 5 (David's round 4 marks, 2026-12-05; cap 1k credits, none used)

- **Fountain** at half (base 0.25, -6 dB at every distance). Alone in game: -45.5 LUFS within 5 m, -51.5 at 11 m, -58.1 at the plaza's edge (round 4: -39.5 within 5 m).
- **House:** no bed and no wood creak; only the faint rain. `amb-room-house.ogg` is deleted (the library beds use its raw take).
- **Museum:** the few-people bed carried a 50 Hz-harmonic buzz (narrow lines at 1.85 to 3.9 kHz, 22 to 24 dB over the spectrum beside them). It is now the busy bed from 30 s in, its low mids cut and quieter voices expanded down 10 dB, at base 0.45: 6.2 LU under the busy bed. The busy bed gets a 60 Hz high-pass and a notch on a faint 6.6 kHz whine (+9 dB). Neither has a line over +6 dB now (the noise's own scatter). `gen_ambient.py --round 5 --finish`.
- **Levels:** every evidence clip plays at the game's level at the default sliders (master 0.7, ambience 0.6, music 0.55): `render_remix.py`'s `MONITOR_DB` is 0. The review page has the full table.

## 6. Evidence

`specs/evidence/ambient-remix/`. The clips are rendered headless from the game's own mix logic: `web/scripts/ambientRender.ts` writes each scene's layer automation from `ambientRemix.ts`, and `art/audio/render_remix.py` mixes the files with the same buses, filters, reverbs and duck. Nothing plays on a speaker.
