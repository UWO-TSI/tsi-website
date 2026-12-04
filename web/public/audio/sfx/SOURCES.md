# Volleyball sound sources

Every `vb-*.ogg` here is self-made: synthesised from sines and noise by `art/audio/synth_volleyball.py` (2026-10-30, redone 2026-11-01 for round 3 so
every sound has its own character; game/volleyball), with nothing fetched or sampled. They are released as CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/),
like the other synthesised cues (`bite*.ogg`, `art/audio/synth_bite.py`). The older files in this folder are credited in `../CREDITS.md`.

To rebuild: `python3 art/audio/synth_volleyball.py <wav dir> [<preview dir>]`, then encode each with
`ffmpeg -y -i <wav> -c:a vorbis -strict -2 -ac 2 -q:a 3 web/public/audio/sfx/<name>.ogg`.

| File | What it is | Source | Author | Licence |
|---|---|---|---|---|
| `vb-bump.ogg` | forearm pass: a rubbery bwomp that wobbles, a springy pop rising off it, a soft skin slap | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-set.ogg` | fingertip set: two light taps with a muted pluck under each, no bwomp | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-serve.ogg` | serve: an open-palm smack and a rising whoosh as the ball leaves | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-flame.ogg` | a perfect serve or spike catching fire: a fwoosh, a rising rumble and crackle | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-dig.ogg` | a dig's low scoop with sand grit | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-block.ogg` | block: two palm slaps a beat apart, a low wooden knock, a dead thump and a short grunted "oof" | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-spike.ogg` | spike: a whip crack, a deep driven boom and the air ripping after the ball | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-perfect.ogg` | perfect timing: a gold chime and sparkle | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-good.ogg` | good timing: a clean tick | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-early.ogg` | early timing: a thin brush and a quick blip rising | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-late.ogg` | late timing: a dull scuff and a blip falling | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-sand.ogg` | the ball dropping into sand (out of play) | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-boom.ogg` | a point's impact: sub boom and sand explosion | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-net.ogg` | the net: a long uneven cord rattle with the top band twanging high | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-tape.ogg` | the top tape's low twang and a tick | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-takeoff.ogg`, `vb-touchdown.ogg` | a jump's push off and landing in sand | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-dive.ogg` | a dive: a whoosh into a long sand spray and the body's thud | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-charge.ogg` | the serve meter's tick (re-pitched as it fills) | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-max.ogg` | max power: a bright bell burst | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-toss.ogg` | the toss's rising whoosh | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-whiff.ogg` | a miss: a hollow swish and a little sad womp falling away | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-point.ogg` | your point: a bright brass sting, three notes up with a shing | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-point-them.ogg` | their point: two soft notes down | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-win.ogg` | the win (round 4): a short victory jingle, four soft notes up to a held C6 over a bell chord, a twinkle after | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-call.ogg` | "Mine!" (round 4): a plain alert, two soft chime notes up (E5, A5) | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-out.ogg` | out: a referee's pea whistle, one short blast and one long | synth_volleyball.py | game/volleyball (Tethos) | CC0 |
| `vb-heat.ogg`, `vb-fire.ogg` | the rally heating up (round 4: a simple three-note blip up, C5 E5 G5); the ball catching fire | synth_volleyball.py | game/volleyball (Tethos) | CC0 |

## Coins

| File | What it is | Source | Author | Licence |
|---|---|---|---|---|
| `coin.ogg` | a coin landing in the wallet: a bright two-partial clink, a metal tick, a glint (played once per coin of a sale, rising) | self-made, `art/audio/synth_coin.py` (2026-11-02), synthesised from sines and noise, nothing fetched | game/fishing-depth (Tethos) | CC0 1.0 |

## The tasting book's stamp

| File | What it is | Source | Author | Licence |
|---|---|---|---|---|
| `stamp-heavy.ogg` | the collection's stamp landing hard: a heavy wooden thump, the block's knock, the paper's slap, the counter ringing under it | self-made, `art/audio/synth_stamp.py` (2026-11-06), synthesised from sines and noise, nothing fetched | game/tasting-book (Tethos) | CC0 1.0 |

## Ambient beds (`../ambient/bed-*.ogg`)

Self-made: synthesised from noise and sines by `art/audio/synth_ambience.py` (2026-11-05, game/sky-ambient round 3), with
nothing fetched or sampled, released as CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/). Only `bed-wind.ogg`
is still used, as the ambient remix's wind-gusts layer; the other beds are replaced by the ElevenLabs beds below and
deleted. To rebuild: `python3 art/audio/synth_ambience.py <wav dir>`, then the ffmpeg line at the top of that script.

| File | What it is | Source | Author | Licence |
|---|---|---|---|---|
| `bed-wind.ogg` | the sea and a gusty wind with a whistle in the gusts | synth_ambience.py | game/sky-ambient (Tethos) | CC0 |

## Ambient remix (`../ambient/amb-*.ogg`, `../ambient/det-*.ogg`)

These files are ElevenLabs sound generations (model `eleven_text_to_sound_v2`, generated 2026-12-04, ledger row 339),
made by `art/audio/gen_ambient.py` and mastered by `art/audio/master.py` (the beds as `ambience`, the details as
`actions`). The beds are seamless loops and the details short one-shots; the prompt each was generated from is below.

| File | Prompt | Seconds | Take kept | Source |
|---|---|---|---|---|
| `amb-rain-light.ogg` | Field recording of light, gentle rain falling steadily on leaves, grass and soft earth in a quiet countryside garden. A soft, even, rounded patter with a warm low body. No thunder, no wind, no gutters, no hiss, no crackle. Calm and natural. | 30.0 | 1 (lowpass=f=9000,highshelf=f=4500:g=-5) | ElevenLabs; round 2: the 200 Hz buzz notched, the high ticks softened, a deeper EQ (`clean_bed.py`) |
| `amb-rain-heavy.ogg` | Field recording of steady heavy rain on a forest canopy and soft ground: a deep, full, enveloping wash of rain with a warm low rumble of falling water. No thunder, no howling wind, no hiss or crackle, no close drips on hard surfaces. | 30.0 | 1 (lowpass=f=10000,highshelf=f=5000:g=-4) | ElevenLabs |
| `amb-insects-night.ogg` | Field recording on a warm summer night in a meadow at the edge of a forest: soft, distant crickets and katydids chirping gently in the grass, a calm layered texture of night insects far away. Quiet, soft and natural, no single loud cricket close to the microphone, no hiss, no wind, no birds. | 30.0 | 2 (lowpass=f=9000,highshelf=f=6000:g=-4) | ElevenLabs; round 2: the 200 Hz buzz notched (`clean_bed.py`) |
| `amb-room-house.ogg` | Room tone recorded inside a quiet small wooden cottage in the daytime with a window slightly open: a soft warm hush of air and the faint distant outdoors through the window. No voices, no music, no ticking clock, no appliance hum. | 29.5 | 2, 0.5 s crossfade | ElevenLabs; round 2: the 200 Hz buzz notched (`clean_bed.py`) |
| `amb-village-murmur.ogg` | Field recording from the edge of a small seaside village square on a calm day: the distant indistinct murmur of a few people, a far cart wheel rolling on stone, soft footsteps far away. Calm, quiet and distant. No clear words, no music, no traffic, no cars. | 29.5 | 1, 0.5 s crossfade | ElevenLabs; round 2: the 200 Hz buzz notched (`clean_bed.py`) |
| `amb-wharf-pilings.ogg` | Field recording under a wooden pier on a calm sea: small waves lapping gently against wooden pilings, soft hollow water slaps, the occasional quiet creak of old wooden planks. No gulls, no voices, no boat engines. | 29.5 | 1, 0.5 s crossfade | ElevenLabs; round 2: the 200 Hz buzz notched (`clean_bed.py`) |
| `amb-forest-leaves.ogg` | Field recording in a broadleaf forest on a breezy afternoon: wind moving softly through the leaves of tall trees overhead, a gentle swelling rustle that rises and falls. No birds, no voices, no wind noise on the microphone. | 29.5 | 2 (highshelf=f=7000:g=-3), 0.5 s crossfade | ElevenLabs; round 2: the 200 Hz buzz notched (`clean_bed.py`) |
| `amb-mountain-wind.ogg` | Field recording on an open grassy mountain ridge: a soft steady high-altitude wind, a low airy rush that swells gently, distant and calm. No howling, no whistling, no wind buffeting on the microphone, no birds. | 30.0 | 1 (lowpass=f=3500) | ElevenLabs |
| `amb-ruins-air.ogg` | Field recording inside the ruins of an old stone temple in a forest: a quiet hollow airy space, a faint breeze through stone archways, the forest far away, an occasional soft water drip. Calm, no voices, no music. | 29.5 | 1, 0.5 s crossfade | ElevenLabs; round 2: the 200 Hz buzz notched (`clean_bed.py`) |
| `amb-snow-hush.ogg` | Field recording in a snowy forest during gentle snowfall: an almost silent, muffled, soft hush, the faintest light wind, very quiet still winter air. No footsteps, no voices, no birds. | 29.5 | 1, 0.5 s crossfade | ElevenLabs |
| `det-gull-1.ogg` | A single distant seagull calling twice over the sea, heard from a beach, soft surf far away. | 3.90 | 1 | ElevenLabs |
| `det-gull-2.ogg` | A single distant seagull calling twice over the sea, heard from a beach, soft surf far away. | 3.89 | 2 | ElevenLabs |
| `det-owl-1.ogg` | A single tawny owl hooting softly in a forest at night, heard from a distance, quiet night air, no other sounds. | 1.91 | 1 | ElevenLabs |
| `det-owl-2.ogg` | A single tawny owl hooting softly in a forest at night, heard from a distance, quiet night air, no other sounds. | 3.50 | 2 | ElevenLabs |
| `det-frog-1.ogg` | A single small tree frog croaking a few times beside a pond at night, soft and close, quiet night. | 2.68 | 1 | ElevenLabs |
| `det-frog-2.ogg` | A single small tree frog croaking a few times beside a pond at night, soft and close, quiet night. | 2.49 | 2 | ElevenLabs |
| `det-wood-creak-1.ogg` | A single slow creak of an old wooden pier plank shifting under the swell, soft and low. | 2.38 | 1 | ElevenLabs |
| `det-wood-creak-2.ogg` | A single slow creak of an old wooden pier plank shifting under the swell, soft and low. | 2.29 | 2 | ElevenLabs |
| `amb-birds-morning.ogg` | Field recording at sunrise at the edge of an English woodland: a natural dawn chorus of songbirds at different distances, robins, blackbirds and wrens singing varied phrases, a few close, most far away, irregular and overlapping with natural pauses, open quiet air. No insects, no wind, no water, no voices. | 26.00 | 1 | ElevenLabs, round 2; the buzz notched, the last 4 s crossfaded into the start |
| `amb-birds-afternoon.ogg` | Field recording on a warm still summer afternoon in an open countryside meadow: a few songbirds singing far away in the hedgerows, sparse irregular phrases with long quiet gaps, soft open air. No insects, no crickets, no wind, no water, no voices. | 30.00 | 1 | ElevenLabs, round 2; the buzz notched (replaces the synthesised afternoon birds) |
| `amb-fountain.ogg` | Field recording two metres from a tiered stone fountain in a village square: many thin streams of water falling from two round stone bowls and splashing into a wide shallow stone pool, a bright continuous splashing patter at two heights over gentle bubbling. Steady. No voices, no birds, no wind, no traffic. | 30.00 | 2 | ElevenLabs, round 2 (take 1: Field recording two metres from a three-tier stone fountain in a village square: water bubbles over a small top bowl, ten thin streams fall from its rim into a wider middle bowl, sixteen streams fall a metre from that rim into a wide round stone pool. Many overlapping streams splashing at two heights, a soft curtain of falling water on the shallow pool, steady and gentle. No voices, no birds, no wind.) |
| `amb-cafe-few.ogg` | The round 1 cafe take: Field recording inside a small cozy seaside cafe: the soft, indistinct murmur of a few people talking quietly across the room, the occasional gentle clink of ceramic cups and spoons, a calm warm room. No music, no clear words, no espresso machine. | 30.00 | 2 | ElevenLabs, round 1 (`amb-room-cafe.ogg`); the round 2 take for it (Field recording inside a small quiet cafe with only three or four customers: one or two soft indistinct conversations at nearby tables, long calm pauses, an occasional ceramic cup set down on a saucer, a spoon stirring. No music, no clear words, no espresso machine, no traffic.) came back near silent |
| `amb-cafe-busy.ogg` | Field recording inside a small busy cafe full of customers: many overlapping indistinct conversations and soft laughter filling the room, cups and saucers clinking, chairs shifting on a wooden floor, a lively warm murmur. No music, no clear words, no espresso machine. | 30.00 | 1 | ElevenLabs, round 2 |
| `amb-museum-few.ogg` | The round 1 hall tone (Room tone in a large quiet stone museum hall: a soft spacious hush, very faint distant footsteps on stone, the faint low air of a big room. No voices, no music, no ventilation hum.) under the footsteps of: Field recording in a large quiet stone museum hall with only a few visitors: slow footsteps echoing on a stone floor across the hall, a faint distant whisper, the spacious reverberant hush of a high-ceilinged room. No music, no clear words, no ventilation hum, no announcements. | 30.00 | 1 | ElevenLabs, two takes layered (the footsteps +34 dB), the buzz notched |
| `amb-museum-busy.ogg` | Field recording in a large stone museum hall with many visitors: many people walking slowly on a stone floor, soft overlapping hushed conversations echoing under a high ceiling, a gentle reverberant murmur of a crowd. No music, no clear words, no announcements, no children shouting. | 30.00 | 1 | ElevenLabs, round 2 |
| `amb-library-few.ogg` | The cottage room tone (`amb-room-house.ogg`) under the page turns and creaks of: Room tone in a quiet wooden library reading room with a few people reading: a page turning now and then, a chair creaking softly, a book set down on a wooden table, a quiet warm hush. No voices, no music, no ventilation hum, no clock ticking. And: Room tone in a quiet wooden library reading room: the soft steady hush of a large warm room, a page turning now and then, a chair creaking softly far away. No voices, no music, no ventilation hum, no clock ticking. | 29.50 | 1 | ElevenLabs, three takes layered (the events +20 and +30 dB), the buzz notched |
| `amb-library-busy.ogg` | Field recording in a busy library reading room with many people studying: pages turning, pencils writing on paper, soft footsteps on a wooden floor, books set on tables, quiet whispering, chairs moving. No clear words, no music, no keyboard typing, no clock ticking. | 30.00 | 1 | ElevenLabs, round 2; the buzz notched |
| `det-songbird-robin.ogg` | A single European robin singing its varied, wistful warbling song from a branch nearby in a quiet garden, natural field recording, a few phrases then silence. No other birds. | 7.12 | 1 | ElevenLabs, round 2 |
| `det-songbird-blackbird.ogg` | A single common blackbird singing a slow, mellow, fluting song from a treetop at the edge of a quiet wood, natural field recording. No other birds. | 7.03 | 1 | ElevenLabs, round 2 |
| `det-songbird-wren.ogg` | A single wren singing its loud fast trilling song from a low hedge, natural field recording in a quiet countryside lane. No other birds. | 7.37 | 1 | ElevenLabs, round 2 |
| `det-songbird-greattit.ogg` | A single great tit singing its clear two-note teacher-teacher song several times from a tree in a quiet park, natural field recording. No other birds. | 7.79 | 1 | ElevenLabs, round 2 |
| `det-songbird-chaffinch.ogg` | A single chaffinch singing its cheerful descending rattling song twice from a branch in a quiet wood, natural field recording. No other birds. | 4.13 | 1 | ElevenLabs, round 2 |
| `det-songbird-thrush.ogg` | A single song thrush singing bright short phrases, each repeated two or three times, from a treetop in a quiet garden in the evening, natural field recording. No other birds. | 7.32 | 1 | ElevenLabs, round 2 |

## The rod awakening (rods round 10)

Every `aw-*.ogg` is self-made the same way: synthesised from sines and noise by `art/audio/synth_awaken.py` (2026-11-06, game/rod-gear), nothing
fetched or sampled, released as CC0 1.0. Rebuild: `python3 art/audio/synth_awaken.py <wav dir>`, then encode as above.

| File | What it is | Source | Author | Licence |
|---|---|---|---|---|
| `aw-riser.ogg` | the build-up under the glow and the pulse: a drone and a band of air rising, a tremolo quickening, cut dead at the hush | synth_awaken.py | game/rod-gear (Tethos) | CC0 |
| `aw-heart.ogg` | one heartbeat (lub, dub) under each pulse beat | synth_awaken.py | game/rod-gear (Tethos) | CC0 |
| `aw-impact.ogg` | the hit at the burst: a sub boom dropping, a crack, a shimmer ringing out | synth_awaken.py | game/rod-gear (Tethos) | CC0 |
| `aw-thunder.ogg` | a lightning strike: the crack, then the rumble rolling away | synth_awaken.py | game/rod-gear (Tethos) | CC0 |
| `aw-wave.ogg` | a wave: the swell rushing in over the hush, the crash on the burst, its spray hissing back | synth_awaken.py | game/rod-gear (Tethos) | CC0 |
