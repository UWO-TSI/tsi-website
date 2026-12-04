# Hourly music blocks

Audio pass (ledger rows 84, 106, 112-114). The member island's music channel
follows the real Toronto clock in twelve 2-hour blocks. `AudioManager`
(`web/lib/game/audio.ts`, schedule in `web/lib/game/musicSchedule.ts`) loads
`{block}.mp3` from this folder when it is listed in `MUSIC_FILES`
(`musicSchedule.ts`), crossfading at the block
boundary (~800ms fade). Until a file lands, that block plays the CC0
time-of-day track (`/audio/ambient/{dawn,day,dusk,night}.ogg`, Ninja Adventure,
`web/public/audio/CREDITS.md`). This is the member island's one music bed: the
ambient channel carries only real ambience, and the campfire drums and the soft
beat duck the bed while they play (`lib/game/audio.ts`). The Stream Cafe tracks
are the applicant island's only.

## The 12 expected files

Real-Toronto-time block, file name, and expected mood (ACNH-style acoustic:
guitar, marimba, soft piano, light percussion — decision 112):

| Block | File | Time | Mood |
|---|---|---|---|
| 00-02 | `00.mp3` | Late night | Sparse, sleepy |
| 02-04 | `02.mp3` | Deep night | Sparse, sleepy |
| 04-06 | `04.mp3` | Pre-dawn | Slow, hushed |
| 06-08 | `06.mp3` | Dawn | Gentle, waking up |
| 08-10 | `08.mp3` | Morning | Bright, easy tempo |
| 10-12 | `10.mp3` | Late morning | Bright, busier |
| 12-14 | `12.mp3` | Midday | Warm, full band |
| 14-16 | `14.mp3` | Afternoon | Warm, full band |
| 16-18 | `16.mp3` | Late afternoon | Mellowing |
| 18-20 | `18.mp3` | Evening | Cozy, slower |
| 20-22 | `20.mp3` | Night | Quiet, reflective |
| 22-24 | `22.mp3` | Late night | Sparse, sleepy |

Source: Suno AI (decision 114 — Suno is the source, not Higgsfield/ElevenLabs;
check Suno's licence tier for commercial/club use before shipping, and keep
the generated originals plus prompts in the asset ledger). Normalise and
loop-trim locally after export.

## Optional override slots (also this folder)

- `cafe.mp3` — plays instead of the hourly block while the player is inside
  the cafe (any time of day).
- `bar-evening.mp3` and `bar-night.mp3`: play instead of the hourly block near
  the sushi bar and on its stools while it's open (new world): dinner in the
  evening, a bar at night. A slot without its file plays the time-of-day track.
  - `bar-evening.mp3`: "海辺の夕食" (Dinner by the Sea), Suno, made by David,
    2026-10-26. Prompt: "warm Japanese jazz-hop instrumental, seamless loop,
    steady head-nod groove from the first bar to the last, no intro, no outro,
    no build-ups or drops, hopeful chopped jazz piano loop with major 7th
    chords, airy bamboo flute melody, round walking upright bass, crisp swung
    boom-bap drums with ghost snares, soft vinyl warmth, 92 BPM, golden hour by
    the sea". From his export (3:28): 75 bars, 6.06 s to 201.87 s (3:16).
  - `bar-night.mp3`: "Smoky Night Groove", Suno, made by David, 2026-10-26.
    Prompt: "jazzy hip hop instrumental, smoky alto sax lead, chopped Rhodes
    and string samples, lush string swells, walking upright bass, laid-back
    swung boom-bap with rimshots, dusty sampled feel, 88 BPM, nostalgic night
    city, warm and soulful". From his export (4:03): 77 bars (it plays at about
    83 BPM), 3.95 s to 227.09 s (3:43).
  - Both made loopable by `art/audio/loop_track.py` (`python3
    art/audio/loop_track.py <export> <slot>.mp3 <bpm>`): cut on bar lines, the
    bar after the cut crossfaded into the start over one beat, 3 ms to silence
    at each end, then one gain to the game's music level (-14.9 LUFS
    integrated, about -1 dBTP; the fallback tracks measure -13.3 and -14.9),
    128 kbps, 48 kHz. The originals stay with David. Suno licence tier still to
    check before shipping (as above).
- `interior.mp3` — plays instead of the hourly block inside any other
  building (HQ, house, museum, Oracle temple).
- `{block}-{season}.mp3` (e.g. `12-winter.mp3`) — a seasonal variant slot for
  a given block (decision 113: "seasonal variants later"). Tried before the
  plain block file.

**When a file lands, add its name to `MUSIC_FILES`** in
`web/lib/game/musicSchedule.ts`. Only listed files are requested, so an
unauthored slot costs no 404 (audit 2026-10 world item 19);
`audioFiles.test.ts` fails if a listed file is missing.

## Loudness target

Music: **-18 to -20 LUFS integrated**, true peak **≤ -3 dBFS**, matching the
existing CC0 ambient loops so the crossfade between hourly blocks and the
ambient bed doesn't jump in perceived loudness. Export as MP3 (this player
loads `.mp3`, unlike the OGG ambient/SFX set).

The ambient remix's hourly piano blocks (`specs/audio/ambient-remix.md` section 4) are mastered differently:

- By `art/audio/master_piano.py <export> <block>.mp3` to **-22 LUFS integrated**, true peak -3 dBFS or below, gain only.
- The piano sits inside the ambience, played through the piano bus at 0.55 of the music slider with the place's room character.
- The -18 to -20 target above still applies to the override tracks (cafe, interior, the bar).

