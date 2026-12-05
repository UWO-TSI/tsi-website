#!/usr/bin/env python3
"""Generate the ambient remix's layers with the ElevenLabs sound-generation API (specs/audio/ambient-remix.md 2, 5).

  python3 -I art/audio/gen_ambient.py [--round N] [--only id1,id2] [--take N] [--seconds-bed S]

Each sound POSTs the sound-generation endpoint, reads the subscription's character_count before and after the call
(the difference is the call's credits) and appends one line per call to the round's log (art/audio/gen_ambient.log.tsv for round 1,
gen_ambient.r<N>.log.tsv after). The key is
read from the keychain here and handed to curl through the XI environment variable, so it never enters argv, a file
or a log. Before a call the script stops when the run's credits plus the last call's cost would pass the budget,
printing CAP (the API takes at most 450 characters of prompt; 15k for round 1, 12k for round 2, each counted on its own log). A failed call is never retried: it may
still have charged.
"""
import argparse
import json
import os
import shlex
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = "/private/tmp/claude-501/-Users-DavidLiu/62203045-4999-4738-af95-c4357660b05d/scratchpad/amb-raw"
LOG = os.path.join(ROOT, "art/audio/gen_ambient.log.tsv")  # round 1; main() points it at the round's own log
API = "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128"
SUB = "https://api.elevenlabs.io/v1/user/subscription"
MODEL = "eleven_text_to_sound_v2"
CAPS = {1: 15000, 2: 12000, 3: 3000, 4: 2000}
ENV = dict(os.environ)

SOUNDS = [
    {"id": "amb-rain-light", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording of light, gentle rain falling steadily on leaves, grass and soft earth in a quiet countryside garden. A soft, even, rounded patter with a warm low body. No thunder, no wind, no gutters, no hiss, no crackle. Calm and natural."},
    {"id": "amb-rain-heavy", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording of steady heavy rain on a forest canopy and soft ground: a deep, full, enveloping wash of rain with a warm low rumble of falling water. No thunder, no howling wind, no hiss or crackle, no close drips on hard surfaces."},
    {"id": "amb-insects-night", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording on a warm summer night in a meadow at the edge of a forest: soft, distant crickets and katydids chirping gently in the grass, a calm layered texture of night insects far away. Quiet, soft and natural, no single loud cricket close to the microphone, no hiss, no wind, no birds."},
    {"id": "amb-room-house", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Room tone recorded inside a quiet small wooden cottage in the daytime with a window slightly open: a soft warm hush of air and the faint distant outdoors through the window. No voices, no music, no ticking clock, no appliance hum."},
    {"id": "amb-room-cafe", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording inside a small cozy seaside cafe: the soft, indistinct murmur of a few people talking quietly across the room, the occasional gentle clink of ceramic cups and spoons, a calm warm room. No music, no clear words, no espresso machine."},
    {"id": "amb-room-museum", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Room tone in a large quiet stone museum hall: a soft spacious hush, very faint distant footsteps on stone, the faint low air of a big room. No voices, no music, no ventilation hum."},
    {"id": "amb-village-murmur", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording from the edge of a small seaside village square on a calm day: the distant indistinct murmur of a few people, a far cart wheel rolling on stone, soft footsteps far away. Calm, quiet and distant. No clear words, no music, no traffic, no cars."},
    {"id": "amb-fountain", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Close field recording of a small stone garden fountain: water trickling and splashing gently into a stone basin, steady, soft and bubbly. No voices, no birds, no wind."},
    {"id": "amb-wharf-pilings", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording under a wooden pier on a calm sea: small waves lapping gently against wooden pilings, soft hollow water slaps, the occasional quiet creak of old wooden planks. No gulls, no voices, no boat engines."},
    {"id": "amb-forest-leaves", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording in a broadleaf forest on a breezy afternoon: wind moving softly through the leaves of tall trees overhead, a gentle swelling rustle that rises and falls. No birds, no voices, no wind noise on the microphone."},
    {"id": "amb-mountain-wind", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording on an open grassy mountain ridge: a soft steady high-altitude wind, a low airy rush that swells gently, distant and calm. No howling, no whistling, no wind buffeting on the microphone, no birds."},
    {"id": "amb-ruins-air", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording inside the ruins of an old stone temple in a forest: a quiet hollow airy space, a faint breeze through stone archways, the forest far away, an occasional soft water drip. Calm, no voices, no music."},
    {"id": "amb-snow-hush", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording in a snowy forest during gentle snowfall: an almost silent, muffled, soft hush, the faintest light wind, very quiet still winter air. No footsteps, no voices, no birds."},
    {"id": "det-gull", "kind": "detail", "seconds": 4, "loop": False,
     "prompt": "A single distant seagull calling twice over the sea, heard from a beach, soft surf far away."},
    {"id": "det-songbird", "kind": "detail", "seconds": 3, "loop": False,
     "prompt": "A single small songbird singing one short sweet phrase in a garden, close but soft, no other birds."},
    {"id": "det-owl", "kind": "detail", "seconds": 4, "loop": False,
     "prompt": "A single tawny owl hooting softly in a forest at night, heard from a distance, quiet night air, no other sounds."},
    {"id": "det-frog", "kind": "detail", "seconds": 3, "loop": False,
     "prompt": "A single small tree frog croaking a few times beside a pond at night, soft and close, quiet night."},
    {"id": "det-wood-creak", "kind": "detail", "seconds": 2.5, "loop": False,
     "prompt": "A single slow creak of an old wooden pier plank shifting under the swell, soft and low."},
]

# Round 2 (David's marks, 2026-12-04): real birds for the synthesised and looping bird beds, six longer single-species
# songbird takes (the forest's "longer with more randomized sounds"), the fountain written from its model
# (art/props/build_plaza_set.py plaza_fountain at the world's scale 0.75: a 6.8 m stone pool, a 2.4 m middle bowl at
# 1.2 m, a 1.2 m upper bowl at 1.9 m and a bubbling top at 2.4 m; 10 streams fall 0.8 m from the upper bowl, 16 fall
# 0.9 m from the middle bowl into the pool), and a few-people and a busy bed for each crowded interior.
SOUNDS_R2 = [
    {"id": "amb-birds-morning", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording at sunrise at the edge of an English woodland: a natural dawn chorus of songbirds at different distances, robins, blackbirds and wrens singing varied phrases, a few close, most far away, irregular and overlapping with natural pauses, open quiet air. No insects, no wind, no water, no voices."},
    {"id": "amb-birds-afternoon", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording on a warm still summer afternoon in an open countryside meadow: a few songbirds singing far away in the hedgerows, sparse irregular phrases with long quiet gaps, soft open air. No insects, no crickets, no wind, no water, no voices."},
    {"id": "amb-fountain", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording two metres from a three-tier stone fountain in a village square: water bubbles over a small top bowl, ten thin streams fall from its rim into a wider middle bowl, sixteen streams fall a metre from that rim into a wide round stone pool. Many overlapping streams splashing at two heights, a soft curtain of falling water on the shallow pool, steady and gentle. No voices, no birds, no wind."},
    {"id": "amb-cafe-few", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording inside a small quiet cafe with only three or four customers: one or two soft indistinct conversations at nearby tables, long calm pauses, an occasional ceramic cup set down on a saucer, a spoon stirring. No music, no clear words, no espresso machine, no traffic."},
    {"id": "amb-cafe-busy", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording inside a small busy cafe full of customers: many overlapping indistinct conversations and soft laughter filling the room, cups and saucers clinking, chairs shifting on a wooden floor, a lively warm murmur. No music, no clear words, no espresso machine."},
    {"id": "amb-museum-few", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording in a large quiet stone museum hall with only a few visitors: slow footsteps echoing on a stone floor across the hall, a faint distant whisper, the spacious reverberant hush of a high-ceilinged room. No music, no clear words, no ventilation hum, no announcements."},
    {"id": "amb-museum-busy", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording in a large stone museum hall with many visitors: many people walking slowly on a stone floor, soft overlapping hushed conversations echoing under a high ceiling, a gentle reverberant murmur of a crowd. No music, no clear words, no announcements, no children shouting."},
    {"id": "amb-library-few", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Room tone in a quiet wooden library reading room with a few people reading: a page turning now and then, a chair creaking softly, a book set down on a wooden table, a quiet warm hush. No voices, no music, no ventilation hum, no clock ticking."},
    {"id": "amb-library-busy", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording in a busy library reading room with many people studying: pages turning, pencils writing on paper, soft footsteps on a wooden floor, books set on tables, quiet whispering, chairs moving. No clear words, no music, no keyboard typing, no clock ticking."},
    # Take 2 of library-few (take 1 was near silence, -83 dB median, with a few page turns): a steady room tone first.
    {"id": "amb-library-few-r", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Room tone in a quiet wooden library reading room: the soft steady hush of a large warm room, a page turning now and then, a chair creaking softly far away. No voices, no music, no ventilation hum, no clock ticking."},
    # Take 2 of the fountain (take 1 was a low bubbling under 700 Hz with almost no splash): the splash first.
    {"id": "amb-fountain-b", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording two metres from a tiered stone fountain in a village square: many thin streams of water falling from two round stone bowls and splashing into a wide shallow stone pool, a bright continuous splashing patter at two heights over gentle bubbling. Steady. No voices, no birds, no wind, no traffic."},
    {"id": "det-songbird-robin", "kind": "detail", "seconds": 8, "loop": False,
     "prompt": "A single European robin singing its varied, wistful warbling song from a branch nearby in a quiet garden, natural field recording, a few phrases then silence. No other birds."},
    {"id": "det-songbird-blackbird", "kind": "detail", "seconds": 8, "loop": False,
     "prompt": "A single common blackbird singing a slow, mellow, fluting song from a treetop at the edge of a quiet wood, natural field recording. No other birds."},
    {"id": "det-songbird-wren", "kind": "detail", "seconds": 8, "loop": False,
     "prompt": "A single wren singing its loud fast trilling song from a low hedge, natural field recording in a quiet countryside lane. No other birds."},
    {"id": "det-songbird-greattit", "kind": "detail", "seconds": 8, "loop": False,
     "prompt": "A single great tit singing its clear two-note teacher-teacher song several times from a tree in a quiet park, natural field recording. No other birds."},
    {"id": "det-songbird-chaffinch", "kind": "detail", "seconds": 8, "loop": False,
     "prompt": "A single chaffinch singing its cheerful descending rattling song twice from a branch in a quiet wood, natural field recording. No other birds."},
    {"id": "det-songbird-thrush", "kind": "detail", "seconds": 8, "loop": False,
     "prompt": "A single song thrush singing bright short phrases, each repeated two or three times, from a treetop in a quiet garden in the evening, natural field recording. No other birds."},
]

# Round 3 (David, round 2 marks: the light rain alone "sounds like heavy rain now"): a sparser drizzle. Dropped in
# round 4 (its drops read as splashes); the take stays logged. The birds come
# from CC0 field recordings this round (art/audio/birds_r3.py), not from here.
SOUNDS_R3 = [
    {"id": "amb-rain-light-r3", "kind": "bed", "seconds": None, "loop": True,
     "prompt": "Field recording of a light, sparse drizzle in a quiet garden: scattered single raindrops pattering softly on leaves and a wooden porch roof, gentle and slow, with small gaps between the drops, a soft low warm tone. No downpour, no wind, no thunder, no hiss, no gutters."},
]

# Round 4 (David: the interiors' loops are obvious): a second take of each crowd bed, so each runs 60 s from two
# takes. Same prompts as before (run with --take 2); the cafe's few-people bed uses round 1's cafe prompt, which made
# the murmur round 2's prompt did not.
_R2 = {x["id"]: x for x in SOUNDS_R2}
SOUNDS_R4 = [_R2["amb-cafe-busy"], _R2["amb-museum-busy"], _R2["amb-library-busy"], _R2["amb-museum-few"],
             {**next(x for x in SOUNDS if x["id"] == "amb-room-cafe"), "id": "amb-room-cafe"}]

# The beds' chosen takes and extra EQ (the review's spectrogram picks). --finish filters the raw into a 48 kHz stereo
# wav and masters it; it makes no API call. Details stay as mastered.
FINISH = {
    "amb-rain-light": (1, "lowpass=f=9000,highshelf=f=4500:g=-5"),
    "amb-rain-heavy": (1, "lowpass=f=10000,highshelf=f=5000:g=-4"),
    "amb-insects-night": (2, "lowpass=f=9000,highshelf=f=6000:g=-4"),
    "amb-room-house": (2, None),
    "amb-room-cafe": (2, None),
    "amb-room-museum": (2, None),
    "amb-village-murmur": (1, None),
    "amb-fountain": (2, "highshelf=f=6000:g=-3"),
    "amb-wharf-pilings": (1, None),
    "amb-forest-leaves": (2, "highshelf=f=7000:g=-3"),
    "amb-mountain-wind": (1, "lowpass=f=3500"),
    "amb-ruins-air": (1, None),
    "amb-snow-hush": (1, None),
}


def read_key():
    r = subprocess.run(["security", "find-generic-password", "-s", "elevenlabs-api-key", "-w"],
                       capture_output=True, text=True)
    if r.returncode != 0 or not r.stdout.strip():
        sys.exit("cannot read elevenlabs-api-key from the keychain")
    return r.stdout.strip()


def run_curl(cmd, timeout):
    full = f'curl -sS --max-time {timeout} ' + cmd
    return subprocess.run(["bash", "-c", full], capture_output=True, text=True, env=ENV)


def credits():
    r = run_curl(f'{shlex.quote(SUB)} -H "xi-api-key: $XI" -w "\\n%{{http_code}}"', 60)
    payload, _, code = r.stdout.rpartition("\n")
    try:
        if int(code.strip()) != 200:
            return None
        return int(json.loads(payload)["character_count"])
    except (ValueError, KeyError, TypeError):
        return None


def generate(prompt, seconds, loop, out_path):
    body = {"text": prompt, "duration_seconds": seconds, "prompt_influence": 0.5, "loop": loop, "model_id": MODEL}
    fd, body_path = tempfile.mkstemp(suffix=".json")
    try:
        with os.fdopen(fd, "w") as f:
            json.dump(body, f)
        cmd = (f'-X POST {shlex.quote(API)} -H "xi-api-key: $XI" -H "Content-Type: application/json" '
               f'--data-binary @{shlex.quote(body_path)} -o {shlex.quote(out_path)} -w "%{{http_code}}"')
        r = run_curl(cmd, 180)
        try:
            return int(r.stdout.strip()[-3:])
        except ValueError:
            return 0
    finally:
        os.unlink(body_path)


def wait_for_credits(before, interval=5, timeout=60):
    """The counter updates a little after the call, so poll until it moves past `before` (or give up and use it)."""
    if before is None:
        return None
    t0 = time.time()
    after = credits()
    while after is not None and after <= before and time.time() - t0 < timeout:
        time.sleep(interval)
        after = credits()
    return after


def logged_total():
    total = 0
    last = 0
    if os.path.exists(LOG):
        for line in open(LOG):
            cols = line.rstrip("\n").split("\t")
            if len(cols) >= 4:
                try:
                    c = int(cols[3])
                except ValueError:
                    continue
                total += c
                last = c
    return total, last


def run_finish():
    master_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "master.py")
    for sid, (take, filt) in FINISH.items():
        raw = os.path.join(RAW, f"{sid}-{take}.mp3")
        if not os.path.exists(raw):
            print(f"{sid}: missing {raw}")
            continue
        wav = os.path.join(RAW, f"{sid}-{take}-fin.wav")
        cmd = ["ffmpeg", "-v", "error", "-nostdin", "-y", "-i", raw]
        if filt:
            cmd += ["-af", filt]
        cmd += ["-ar", "48000", "-ac", "2", wav]
        subprocess.run(cmd, check=True)
        out = os.path.join(ROOT, "web/public/audio/ambient", sid + ".ogg")
        r = subprocess.run([sys.executable, "-I", master_path, wav, out, "ambience"],
                           capture_output=True, text=True)
        print(f"{sid}\ttake {take}\t{filt or '-'}\t{r.stdout.strip() or r.stderr.strip()}")


# Round 2's finish: each output is one or more layers (a raw take in RAW, or a round 1 file saved in OLD before it was
# replaced), cleaned by clean_bed.py, summed with the layer's gain in dB, then mastered. "Few people" rooms layer the
# round 1 room tone under the new take's sparse events (footsteps, page turns): alone, those takes are near silence.
OLD = "/private/tmp/claude-501/-Users-DavidLiu/62203045-4999-4738-af95-c4357660b05d/scratchpad/r2a/old"
RAIN_EQ = "highpass=f=110:p=2,highshelf=f=2500:g=-6,lowpass=f=7500:p=2,equalizer=f=700:t=o:w=1.8:g=6"
FINISH_R2 = {
    # David: "rain 2 is good but theres a background buzz ... a lil crackly should sound deeper".
    "amb-insects-night": {"layers": [("old:amb-insects-night.ogg", 0)]},
    "amb-birds-morning": {"layers": [("amb-birds-morning-1.mp3", 0)], "xfade": 4},
    "amb-birds-afternoon": {"layers": [("amb-birds-afternoon-1.mp3", 0)]},
    # Take 2 (the splash-first prompt): a dense patter of many streams at 0.4 to 3.2 kHz; take 1 was a low bubbling.
    "amb-fountain": {"layers": [("amb-fountain-b-1.mp3", 0)]},
    "amb-cafe-few": {"layers": [("old:amb-room-cafe.ogg", 0)]},
    "amb-cafe-busy": {"layers": [("amb-cafe-busy-1.mp3", 0)]},
    "amb-museum-few": {"layers": [("old:amb-room-museum.ogg", 0), ("amb-museum-few-1.mp3", 34)]},
    "amb-museum-busy": {"layers": [("amb-museum-busy-1.mp3", 0)]},
    "amb-library-busy": {"layers": [("amb-library-busy-1.mp3", 0)]},
    # Both library-few takes came back near silent with a few page turns and creaks: they ride on the cottage's tone.
    "amb-library-few": {"layers": [("old:amb-room-house.ogg", 0), ("amb-library-few-1.mp3", 20), ("amb-library-few-r-1.mp3", 30)]},
    # The kept beds with the 200 Hz buzz (the cards not approved as is): cleaned only.
    "amb-room-house": {"layers": [("old:amb-room-house.ogg", 0)]},
    "amb-forest-leaves": {"layers": [("old:amb-forest-leaves.ogg", 0)]},
    "amb-ruins-air": {"layers": [("old:amb-ruins-air.ogg", 0)]},
    "amb-village-murmur": {"layers": [("old:amb-village-murmur.ogg", 0)]},
    "amb-wharf-pilings": {"layers": [("old:amb-wharf-pilings.ogg", 0)]},
    # Round 4 (David: "2 has these splashes that needs to be removed, keep 1"): round 2's light rain again, as it was.
    "amb-rain-light": {"layers": [("old:amb-rain-light.ogg", 0)], "decrackle": 1.8, "af": RAIN_EQ},
    # Approved as is, but carrying the hum David called the buzz (17 and 16 dB): the notches only (coordinator's QA).
    "amb-rain-heavy": {"layers": [("old:amb-rain-heavy.ogg", 0)]},
    "amb-snow-hush": {"layers": [("old:amb-snow-hush.ogg", 0)]},
    # The songbirds: one-shots, mastered as the round 1 details were (mono, "actions"), no notches (a held note can sit
    # on a 200 Hz multiple).
    **{f"det-songbird-{b}": {"layers": [(f"det-songbird-{b}-1.mp3", 0)], "debuzz": False, "category": "actions"}
       for b in ("robin", "blackbird", "wren", "greattit", "chaffinch", "thrush")},
}


def run_finish_r2(only):
    here = os.path.dirname(os.path.abspath(__file__))
    sys.path.insert(0, here)
    import numpy as np
    import clean_bed
    for sid, spec in FINISH_R2.items():
        if only and sid not in only:
            continue
        mix, notes = None, []
        for layer in spec["layers"]:
            name, gain_db = layer[0], layer[1]
            opts = {**spec, **(layer[2] if len(layer) > 2 else {})}
            path = os.path.join(OLD, name[4:]) if name.startswith("old:") else os.path.join(RAW, name)
            y = clean_bed.load(path)
            if opts.get("debuzz", True):
                y, rep = clean_bed.debuzz(y)
                notes.append(f'{name} buzz {rep["worst_before"]}->{rep["worst_after"]} dB')
            if opts.get("decrackle"):
                y, rep = clean_bed.decrackle(y, opts["decrackle"])
                notes.append(f'decrackle {rep["frames_softened_per_s"]}/s')
            if len(layer) > 2 and layer[2].get("af"):
                y = clean_bed.ffmpeg_filter(y, layer[2]["af"])
            if len(layer) > 2 and layer[2].get("lufs") is not None:
                import sfxlib
                y = y * 10 ** ((layer[2]["lufs"] - sfxlib.lufs(y, True)) / 20)
            y = y * 10 ** (gain_db / 20)
            mix = y if mix is None else mix[:min(len(mix), len(y))] + y[:min(len(mix), len(y))]
        if spec.get("af"):
            mix = clean_bed.ffmpeg_filter(mix, spec["af"])
        if spec.get("xfade"):
            mix = clean_bed.xfade(mix, spec["xfade"])
        wav = os.path.join(RAW, f"{sid}-fin.wav")
        clean_bed.write_wav(np.asarray(mix), wav)
        out = os.path.join(ROOT, "web/public/audio/ambient", sid + ".ogg")
        r = subprocess.run([sys.executable, "-I", os.path.join(here, "master.py"), wav, out, spec.get("category", "ambience")],
                           capture_output=True, text=True)
        os.unlink(wav)
        print(f"{sid}\t{'; '.join(notes)}\t{r.stdout.strip() or r.stderr.strip()}")


def run_finish_r4(only, rnd=4):
    """Round 4 (David: "make it long enough so that loop isnt obvious", "cafe has a loud ding from plate, dim that").

    Every crowd bed is about a minute, from more than one take, with no level jump where they meet: each piece is
    levelled on its typical moment (the median of its 400 ms levels), not on its integrated loudness, which sparse
    takes skew. A steady murmur is set to a common median; sparse events (footsteps, page turns) are set so their
    louder moments (95th percentile) sit 3 dB over the room tone's median. Pieces crossfade end to end over 1 s and the
    bed's last 2 s crossfade into its start. The cafe beds' clinks that stand 18 dB over the room are turned down 10 dB.

    - cafe few: round 1's cafe take, then a new take of its prompt, then 12 s of the two laid over each other (68 s).
    - cafe, museum busy: two takes each, then 12 s of the two laid over each other (68 s).
    - library busy: take 2, then a second half built from the other library takes (two came back nearly silent, one
      sparse) as events over the cottage's tone, levelled to take 2, then 12 s of the two laid over each other (68 s).
    - museum, library few: three copies of the round 1 room tone, each started at a different point, with a different
      events take at 0 and 36 s, quiet stretches between (84 to 86 s).
    """
    here = os.path.dirname(os.path.abspath(__file__))
    sys.path.insert(0, here)
    import numpy as np
    import clean_bed

    sr = clean_bed.SR

    def take(name, roll_s=0.0):
        path = os.path.join(OLD, name[4:]) if name.startswith("old:") else os.path.join(RAW, name)
        y, _ = clean_bed.debuzz(clean_bed.load(path))
        return np.roll(y, int(roll_s * sr), axis=0)

    def levels(y):
        m = y.mean(1)
        n = int(0.4 * sr)
        fr = m[:len(m) // n * n].reshape(-1, n)
        return 10 * np.log10((fr ** 2).mean(1) + 1e-12)

    def to_median(y, db):
        return y * 10 ** ((db - np.median(levels(y))) / 20)

    def events(y, tone_db):
        return y * 10 ** ((tone_db + 3 - np.percentile(levels(y), 95)) / 20)

    def over(base, *evs):
        out = base.copy()
        for at, ev in evs:
            a = int(at * sr)
            n = min(len(ev), len(out) - a)
            out[a:a + n] += ev[:n]
        return out

    M = -32.0  # the common median, before master.py sets the loudness

    def few(tone, ev1, ev2):
        base = clean_bed.chain([to_median(take(tone, r), M) for r in (0, 11, 21)], 1.0)
        return over(base, (0.0, events(take(ev1), M)), (36.0, events(take(ev2), M)))

    def library_busy():
        first = to_median(take("amb-library-busy-2.mp3"), M)
        tone = to_median(take("old:amb-room-house.ogg", 7), M - 8)
        second = over(tone, (0.0, events(take("amb-library-busy-1.mp3"), M)), (4.0, events(take("amb-library-few-1.mp3"), M)),
                      (12.0, events(take("amb-library-busy-3.mp3"), M)), (17.0, events(take("amb-library-few-r-1.mp3", 9), M)))
        return first, to_median(second, M)

    def three(a, b):
        # Two pieces make 57 s; a third, 12 s of both laid over each other from different points, takes the bed past
        # 60 s without repeating a stretch as it was heard.
        n = 12 * sr
        return clean_bed.chain([a, b, to_median(a[13 * sr:13 * sr + n] + b[5 * sr:5 * sr + n], M)], 1.0)

    def pair(x, y):
        return three(to_median(take(x), M), to_median(take(y), M))

    beds = {
        "amb-cafe-few": lambda: pair("old:amb-room-cafe.ogg", "amb-room-cafe-2.mp3"),
        "amb-cafe-busy": lambda: pair("amb-cafe-busy-1.mp3", "amb-cafe-busy-2.mp3"),
        "amb-museum-busy": lambda: pair("amb-museum-busy-1.mp3", "amb-museum-busy-2.mp3"),
        "amb-library-busy": lambda: three(*library_busy()),
        "amb-museum-few": lambda: few("old:amb-room-museum.ogg", "amb-museum-few-1.mp3", "amb-museum-few-2.mp3"),
        "amb-library-few": lambda: few("old:amb-room-house.ogg", "amb-library-few-1.mp3", "amb-library-few-r-1.mp3"),
    }
    def museum_busy():
        # Round 5 (David: "no buzz or hum sound effect in museum"): a 60 Hz high-pass and every steady line 5 dB over
        # the spectrum beside it notched, with a fixed notch on the faint 6.6 kHz whine (too broad for notch_tones' window).
        y = clean_bed.ffmpeg_filter(pair("amb-museum-busy-1.mp3", "amb-museum-busy-2.mp3"), "highpass=f=60:p=2,bandreject=f=6625:width_type=h:w=60,bandreject=f=6625:width_type=h:w=60")
        return clean_bed.notch_tones(y, lo=40.0, max_db=5.0, rounds=10)[0]

    def museum_few():
        # Round 5 (David: "just do a lighter version of the 8 player"): the busy bed from 30 s in, the low mids thinned
        # and the quieter voices pushed down 10 dB (downward expansion), so the gaps between voices open up. It is also
        # turned down in the mix (its base gain).
        y = np.roll(museum_busy(), 30 * sr, axis=0)
        return clean_bed.ffmpeg_filter(y, "highpass=f=120:p=2,equalizer=f=350:t=q:w=1:g=-4,"
                                          "compand=attacks=0.02:decays=0.25:points=-90/-100|-40/-50|-30/-30|0/0")

    if rnd == 5:
        beds = {"amb-museum-busy": museum_busy, "amb-museum-few": museum_few}
    for sid, build in beds.items():
        if only and sid not in only:
            continue
        y = build()
        note = ""
        if sid.startswith("amb-cafe"):
            y, hits = clean_bed.duck_dings(y)
            note = f"clinks ducked at {hits}"
        y = clean_bed.xfade(y, 2.0)
        wav = os.path.join(RAW, f"{sid}-fin.wav")
        clean_bed.write_wav(y, wav)
        out = os.path.join(ROOT, "web/public/audio/ambient", sid + ".ogg")
        r = subprocess.run([sys.executable, "-I", os.path.join(here, "master.py"), wav, out, "ambience"], capture_output=True, text=True)
        os.unlink(wav)
        print(f"{sid}\t{len(y) / sr:.1f}s\t{note}\t{r.stdout.strip() or r.stderr.strip()}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--round", type=int, default=2)
    ap.add_argument("--only", default="")
    ap.add_argument("--take", type=int, default=1)
    ap.add_argument("--seconds-bed", type=float, default=30)
    ap.add_argument("--finish", action="store_true")
    args = ap.parse_args()

    if args.finish:
        only = {s for s in args.only.split(",") if s}
        if args.round == 1:
            run_finish()
        elif args.round in (4, 5):
            run_finish_r4(only, args.round)
        else:
            run_finish_r2(only)
        return

    global LOG
    if args.round > 1:
        LOG = os.path.join(ROOT, f"art/audio/gen_ambient.r{args.round}.log.tsv")
    cap = CAPS[args.round]
    sounds = {1: SOUNDS, 2: SOUNDS_R2, 3: SOUNDS_R3, 4: SOUNDS_R4}[args.round]
    only = {s for s in args.only.split(",") if s}
    os.makedirs(RAW, exist_ok=True)
    ENV["XI"] = read_key()
    total, last = logged_total()

    for sound in sounds:
        if only and sound["id"] not in only:
            continue
        seconds = args.seconds_bed if sound["kind"] == "bed" else sound["seconds"]
        if total + int(seconds * 11.5) > cap:  # the measured rate, with a margin (a lagging counter can log one call as two)
            print(f"CAP {total}")
            break
        raw = os.path.join(RAW, f'{sound["id"]}-{args.take}.mp3')
        before = credits()
        status = generate(sound["prompt"], seconds, sound["loop"], raw)
        after = wait_for_credits(before)
        # An unread counter is booked at the measured rate (about 11 credits a second), so the cap still holds.
        spent = (after - before) if (before is not None and after is not None) else int(round(seconds * 11))
        with open(LOG, "a") as f:
            f.write(f'{sound["id"]}\t{args.take}\t{seconds}\t{spent}\t{status}\t{raw}\n')
        total += spent
        last = spent
        print(f'{sound["id"]}\ttake {args.take}\t{seconds}s\t{spent} credits\thttp {status}\ttotal {total}')


if __name__ == "__main__":
    main()
