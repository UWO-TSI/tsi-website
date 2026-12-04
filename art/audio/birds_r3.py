#!/usr/bin/env python3
"""The ambient remix's birds from real CC0 field recordings (round 3; David: "isolate the bird sound").

  python3 -I art/audio/birds_r3.py <downloads dir> [--only=<prefix>]   cut, clean and master the files in CUTS
  python3 -I art/audio/birds_r3.py <downloads dir> --credits print the CREDITS.md rows

The downloads are the Freesound high-quality previews (Ogg Vorbis 192 kbps, 44.1 or 48 kHz, full band) of the
sounds in SOURCES, saved as <id>.ogg. Each sound's page states Creative Commons 0; the licence was checked on the page
when it was fetched (2026-12-04). Downloads are data: ffmpeg decodes them, nothing runs them.

Each cut: the span from the source, a high-pass under the birds (wind, traffic and hum live below it), a light
spectral denoise that tracks the noise floor, 20 ms in and 120 ms out fades, then master.py: one-shots as the
round 2 details were ("actions", -18 LUFS, mono); "far" one-shots (the ruins) also go through a 4.5 kHz low-pass
and a short two-tap echo, a phrase heard from across stone, beds as ambience (-26 LUFS integrated, stereo) with their last 3 s
crossfaded into the start so they loop.
"""
import json
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import clean_bed  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "web/public/audio/ambient")
SR = 48000

# id: (author, title, page, uploaded)
SOURCES = {
    "150113": ("kvgarlic", "SpringTowheeSingingMarch312012.wav", "https://freesound.org/people/kvgarlic/sounds/150113/", "April 1st, 2012"),
    "171463": ("kvgarlic", "SongSparrowSongMarch52012.wav", "https://freesound.org/people/kvgarlic/sounds/171463/", "December 11th, 2012"),
    "331685": ("LouisDirector", "GullsChatter.wav", "https://freesound.org/people/LouisDirector/sounds/331685/", "December 27th, 2015"),
    "342237": ("insanity54", "greenacres_spring_001.flac", "https://freesound.org/people/insanity54/sounds/342237/", "April 7th, 2016"),
    "348211": ("Travesia_Sonora", "Oystercatchers and Chic", "https://freesound.org/people/Travesia_Sonora/sounds/348211/", "June 22nd, 2016"),
    "372897": ("FairhavenCollection", "Bellingham Bird Call #1", "https://freesound.org/people/FairhavenCollection/sounds/372897/", "January 4th, 2017"),
    "404663": ("straget", "House sparrow.wav", "https://freesound.org/people/straget/sounds/404663/", "October 13th, 2017"),
    "524269": ("dragonphotographic", "Wheeling Gull with Waves", "https://freesound.org/people/dragonphotographic/sounds/524269/", "June 28th, 2020"),
    "527817": ("floft", "Swainson's Thrush", "https://freesound.org/people/floft/sounds/527817/", "July 14th, 2020"),
    "566418": ("TRP", "200401 House Finch extended songs calls roof TORONTO 6pm.wav", "https://freesound.org/people/TRP/sounds/566418/", "April 5th, 2021"),
    "572732": ("TRP", "Killdeer calls 2pm Tommy Thompson B 180531.mp3", "https://freesound.org/people/TRP/sounds/572732/", "May 26th, 2021"),
    "574266": ("TRP", "Dark Eyed Junco trill song 77mel b 190410.flac", "https://freesound.org/people/TRP/sounds/574266/", "June 4th, 2021"),
    "574281": ("TRP", "House Finch extended songs 77mel A 190404.flac", "https://freesound.org/people/TRP/sounds/574281/", "June 4th, 2021"),
    "616955": ("TRP", "210411 American Robin, song (emphasis thrush quality), roof, urban residential, TORONTO 7am.wav", "https://freesound.org/people/TRP/sounds/616955/", "January 31st, 2022"),
    "616968": ("TRP", "210504 White-crowned Sparrow, song calls many, backyard, para, TORONTO 8am.wav", "https://freesound.org/people/TRP/sounds/616968/", "January 31st, 2022"),
    "616969": ("TRP", "210504 American Robin, dawn song close, roof, urban residential, TORONTO 5am.wav", "https://freesound.org/people/TRP/sounds/616969/", "January 31st, 2022"),
    "670176": ("freemaster2", "House sparrows", "https://freesound.org/people/freemaster2/sounds/670176/", "January 18th, 2023"),
    "703254": ("nfrae", "Black Capped Chickadee bird call", "https://freesound.org/people/nfrae/sounds/703254/", "September 22nd, 2023"),
    "745273": ("SamsterBirdies", "Bird ambience. Coniferous forest dawn chorus.", "https://freesound.org/people/SamsterBirdies/sounds/745273/", "July 9th, 2024"),
    "818829": ("Sandy-Ogilvie", "Herring Gulls overhead", "https://freesound.org/people/Sandy-Ogilvie/sounds/818829/", "August 7th, 2025"),
}

# (file, source id, start s, seconds, high-pass Hz, "one" | "far" | "gull" | "bed"; a gull is a one-shot whose
# background is also gated out, clean_bed.denoise_profile). Dropped after the spectrogram check (the
# bird under the noise): the Lost Coast thrush, a garden sparrow (511849), the noisy distant chickadee (568804), a
# Rocky Mountain phrase (288899), the Heceta beach gull (792315, surf only), one oystercatcher take (400068) and the Alaskan
# sandpipers (854132, the
# peeps under surf even above 3.5 kHz).
CUTS = [
    ("det-song-thrush-1", "527817", 71.8, 3.0, 1200, "one"),
    ("det-song-thrush-2", "527817", 91.8, 2.6, 1200, "one"),
    ("det-song-thrush-3", "527817", 100.5, 2.8, 1200, "one"),
    ("det-song-robin-1", "616969", 112.5, 3.0, 1500, "one"),
    ("det-song-robin-2", "616969", 81.1, 2.5, 1500, "one"),
    ("det-song-robin-3", "616955", 39.8, 4.5, 1500, "one"),
    ("det-song-wcsparrow-1", "616968", 7.5, 4.0, 1800, "one"),
    ("det-song-wcsparrow-2", "616968", 80.0, 3.0, 1800, "one"),
    ("det-song-songsparrow-1", "171463", 3.3, 3.0, 1500, "one"),
    ("det-song-songsparrow-2", "171463", 12.2, 3.1, 1500, "one"),
    ("det-song-junco-1", "574266", 0.5, 2.0, 2000, "one"),
    ("det-song-junco-2", "574266", 15.6, 1.9, 2000, "one"),
    ("det-song-chickadee-1", "703254", 0.0, 1.4, 2000, "one"),
    ("det-song-towhee-1", "150113", 8.8, 1.9, 1500, "one"),
    ("det-song-bellingham-1", "372897", 3.8, 3.4, 1500, "one"),
    ("det-finch-house-1", "574281", 70.1, 3.4, 1800, "one"),
    ("det-finch-house-2", "574281", 79.3, 3.2, 1800, "one"),
    ("det-finch-house-3", "574281", 145.5, 3.0, 1800, "one"),
    ("det-finch-house-4", "566418", 258.7, 4.8, 1800, "one"),
    ("det-finch-sparrow-1", "404663", 3.7, 3.5, 2000, "one"),
    ("det-finch-sparrow-2", "404663", 10.6, 3.0, 2000, "one"),
    ("det-finch-sparrow-3", "670176", 4.2, 3.5, 2000, "one"),
    ("det-gull-1", "818829", 6.4, 3.5, 700, "gull"),
    ("det-gull-2", "818829", 56.2, 3.5, 700, "gull"),
    ("det-gull-3", "818829", 101.1, 3.5, 700, "gull"),
    ("det-gull-4", "331685", 5.8, 3.5, 700, "gull"),
    ("det-gull-5", "331685", 17.4, 3.5, 700, "gull"),
    ("det-gull-6", "524269", 1.5, 3.2, 700, "gull"),
    ("det-shore-oyster-1", "348211", 17.4, 3.0, 1500, "one"),
    ("det-shore-killdeer-1", "572732", 6.3, 4.2, 1500, "one"),
    ("det-shore-killdeer-2", "572732", 24.0, 1.5, 1500, "one"),
    ("det-shore-oyster-2", "348211", 27.6, 3.0, 1500, "one"),
    ("det-shore-oyster-3", "348211", 35.5, 3.0, 1500, "one"),
    ("det-farbird-1", "342237", 472.5, 5.4, 1500, "one"),
    ("det-farbird-2", "342237", 419.8, 5.5, 1500, "one"),
    ("det-farbird-3", "342237", 430.0, 5.6, 1500, "one"),
    ("det-farbird-4", "342237", 478.3, 3.9, 1500, "one"),
    ("det-farbird-5", "527817", 71.8, 3.0, 1200, "far"),
    ("det-farbird-6", "616969", 81.1, 2.5, 1500, "far"),
    ("det-farbird-7", "616968", 80.0, 3.0, 1800, "far"),
    ("det-farbird-8", "574266", 0.5, 2.0, 2000, "far"),
    ("amb-birds-morning", "745273", 486.0, 33.0, 1000, "bed"),
    ("amb-birds-afternoon", "745273", 360.0, 33.0, 1000, "bed"),
]


def cut(src_dir, name, sid, start, seconds, hp, kind):
    af = f"atrim={start}:{start + seconds},asetpts=N/SR/TB,highpass=f={hp}:p=2,afftdn=nr=10:nf=-45:tn=1"
    if kind == "far":  # a close phrase heard from across the ruins: darker, with a little stone around it
        af += ",lowpass=f=4500:p=2,aecho=0.8:0.5:70|130:0.22|0.12"
    if kind in ("one", "far", "gull"):
        af += f",afade=t=in:d=0.02,afade=t=out:st={max(0.0, seconds - 0.12)}:d=0.12"
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", os.path.join(src_dir, f"{sid}.ogg"), "-af", af,
                          "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2)
    if kind == "bed":
        y = clean_bed.xfade(y, 3.0)
    if kind == "gull":  # round 4: a second high-pass makes it 24 dB an octave under the calls, where the harbour hums
        y = clean_bed.ffmpeg_filter(y, f"highpass=f={hp}:p=2", wrap_s=0)
    if kind == "gull":  # round 4 (David: "gulls round 3 remove background hum"): the floor between calls gated out
        y = clean_bed.denoise_profile(y, floor_db=-30, over=2.2)
        y, _ = clean_bed.notch_tones(y)
    wav = os.path.join(src_dir, f"{name}.wav")
    clean_bed.write_wav(y, wav)
    out = os.path.join(OUT, name + ".ogg")
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "master.py"), wav, out, "ambience" if kind == "bed" else "actions"],
                       capture_output=True, text=True)
    os.unlink(wav)
    return json.loads(r.stdout) if r.returncode == 0 else {"error": r.stderr.strip()[-300:]}


def main():
    src_dir = sys.argv[1]
    if "--credits" in sys.argv:
        used = {}
        for name, sid, *_ in CUTS:
            used.setdefault(sid, []).append(f"`ambient/{name}.ogg`")
        for sid, files in used.items():
            author, title, page, date = SOURCES[sid]
            print(f"| {', '.join(files)} | [{title}]({page}) | {author} | {date} | CC0 |")
        return
    only = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--only=")), "")
    for c in CUTS:
        if c[0].startswith(only):
            print(c[0], json.dumps(cut(src_dir, *c)))


if __name__ == "__main__":
    main()
