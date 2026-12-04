#!/usr/bin/env python3
"""Measure an ambient remix file (specs/audio/ambient-remix.md 5): loudness, peak, centroid, loop edges, crackle, top.

  python3 -I art/audio/check_ambient.py <file.ogg|mp3> [--loop|--oneshot]   one file, JSON to stdout

Loop files (the `amb-*` beds) also get two edge numbers: `seam_ratio` = |y[0] - y[-1]| / median(|diff|), averaged
over both channels, and `seam_level_db` = 20*log10(rms(first 1 s) / rms(last 1 s)). `clicks` counts the samples whose
|diff| is over 10 times the RMS of diff in the surrounding 20 ms, and `hf_ratio` is the energy above 8 kHz over the
total.
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sfxlib  # noqa: E402
from master import centroid  # noqa: E402

SR = sfxlib.SR


def check(path, loop):
    y = sfxlib.measure(path, True)  # stereo, 48 kHz
    lufs = float(sfxlib.lufs(y, True))
    tp = float(sfxlib.true_peak(y))
    cen = float(centroid(y))
    m = y.mean(1)

    seam_ratio = None
    seam_level_db = None
    if loop:
        ratios = []
        for ch in (y[:, 0], y[:, 1]):
            med = float(np.median(np.abs(np.diff(ch))) + 1e-12)
            ratios.append(abs(float(ch[0]) - float(ch[-1])) / med)
        seam_ratio = round(float(np.mean(ratios)), 2)
        r1 = float(np.sqrt(np.mean(y[:SR] ** 2)))
        r2 = float(np.sqrt(np.mean(y[-SR:] ** 2)))
        seam_level_db = round(float(20 * np.log10(r1 / (r2 + 1e-12) + 1e-12)), 2)

    d = np.diff(m)
    w = int(round(0.020 * SR))
    num = np.convolve(d ** 2, np.ones(w), "same")
    cnt = np.convolve(np.ones(len(d)), np.ones(w), "same")
    local = np.sqrt(num / np.maximum(cnt, 1))
    clicks = int(np.count_nonzero(np.abs(d) > 10 * local))

    spec = np.abs(np.fft.rfft(m)) ** 2
    freqs = np.fft.rfftfreq(len(m), 1 / SR)
    hf_ratio = float(spec[freqs > 8000].sum() / (spec.sum() + 1e-12))

    return {"file": os.path.basename(path), "lufs": round(lufs, 2), "true_peak": round(tp, 2),
            "centroid": round(cen, 1), "seam_ratio": seam_ratio, "seam_level_db": seam_level_db,
            "clicks": clicks, "hf_ratio": round(hf_ratio, 4)}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit("usage: check_ambient.py <file> [--loop|--oneshot]")
    path = args[0]
    if "--loop" in sys.argv:
        loop = True
    elif "--oneshot" in sys.argv:
        loop = False
    else:
        loop = os.path.basename(path).startswith("amb-")
    print(json.dumps(check(path, loop)))


if __name__ == "__main__":
    main()
