#!/usr/bin/env python3
"""Master a piano block for the ambient remix (specs/audio/ambient-remix.md 4): trim, fades, one gain, peak guard.

  python3 -I art/audio/master_piano.py <in> <out.mp3>   prints JSON: in_lufs, out_lufs, true_peak, seconds, limited

No EQ and no compression: the piano sits inside the ambience, so the only job is -22 LUFS integrated and a true
peak of -3 dBFS or below (limit to -3.2 only if the peak is over -3.0), encoded as a 192 kbps 48 kHz MP3.
"""
import json
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from master import decode  # noqa: E402
from sfxlib import SR, lufs, true_peak, limit  # noqa: E402

TARGET = -22.0
CEILING_CHECK = -3.0
LIMIT_TO = -3.2


def trim_silence(y, threshold_db=-60.0, keep=0.5):
    """Leave at most 0.5 s of silence below -60 dBFS at each end."""
    thr = 10 ** (threshold_db / 20)
    a = np.abs(y).max(1)
    idx = np.where(a >= thr)[0]
    if len(idx) == 0:
        return y
    pad = int(round(keep * SR))
    start = max(0, int(idx[0]) - pad)
    end = min(len(y), int(idx[-1]) + 1 + pad)
    return y[start:end].copy()


def master(in_path, out_path):
    y = decode(in_path, 2)
    in_lufs = float(lufs(y, True))

    y = trim_silence(y)
    n = int(round(0.003 * SR))
    fade = np.linspace(0, 1, n)[:, None]
    y[:n] *= fade
    y[-n:] *= fade[::-1]

    y = y * 10 ** ((TARGET - lufs(y, True)) / 20)
    limited = bool(true_peak(y) > CEILING_CHECK)
    if limited:
        y = limit(y, LIMIT_TO)

    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", "192k", out_path],
                   input=y.astype(np.float32).tobytes(), check=True)

    z = decode(out_path, 2)
    return {"in_lufs": round(in_lufs, 2), "out_lufs": round(float(lufs(z, True)), 2),
            "true_peak": round(float(true_peak(z)), 2), "seconds": round(len(z) / SR, 3), "limited": limited}


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
    print(json.dumps(master(src, dst)))
