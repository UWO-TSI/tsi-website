#!/usr/bin/env python3
"""Render one scene of the ambient remix (specs/audio/ambient-remix.md 6) to Ogg Vorbis, headless.

  python3 -I art/audio/render_remix.py <automation.json> <out.ogg>

The automation comes from web/scripts/ambientRender.ts: the scene's frames (4 Hz gains, bus tone, piano room) and its
detail events, already scheduled by the game's own logic. This script mixes the files with the same buses: the beds on
the outdoor and interior buses, the 0.35 s one-pole fades, the outdoor Butterworth low-pass, the piano's tone and two
convolutions, the piano-RMS duck, the monitor gain and the -1 dBFS true-peak ceiling. Nothing plays on a speaker.
"""
import json
import os
import sys

import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from master import decode  # noqa: E402
from sfxlib import SR, encode, limit, lufs  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
PUBLIC = os.path.join(ROOT, "web", "public")


def sound_path(src):
    """A game URL under web/public, or an absolute path (the mastered placeholder in scratch)."""
    return src if os.path.isabs(src) and os.path.exists(src) else os.path.join(PUBLIC, src.lstrip("/"))


BLOCK_S = 0.25
BLOCK = int(round(BLOCK_S * SR))
FADE_S = 0.35
DUCK_DOWN_S, DUCK_UP_S = 0.4, 1.0
MONITOR_DB = 0.0  # round 5 (David: "show me the actual sound levels now in game"): the clips play at game level
CEILING_DB = -1.0


def held(values, n):
    """A per-frame value held over each 0.25 s block, padded to n samples."""
    x = np.repeat(np.asarray(values, dtype=np.float64), BLOCK)
    if len(x) < n:
        x = np.concatenate([x, np.full(n - len(x), values[-1] if len(values) else 0.0)])
    return x[:n]


def one_pole(x, tc, start):
    """setTargetAtTime's exponential approach: y[n] = x[n] + (y[n-1] - x[n]) * exp(-dt/tc)."""
    a = np.exp(-1.0 / (tc * SR))
    y, _ = signal.lfilter([1 - a], [1, -a], x, zi=[a * start])
    return y


def duck_curve(targets, n):
    """One-pole toward each block's duck target, 0.4 s down and 1.0 s up (as the driver's tick eases it)."""
    out = np.empty(n)
    y = 1.0
    for i, target in enumerate(targets):
        lo, hi = i * BLOCK, min(n, (i + 1) * BLOCK)
        if lo >= n:
            break
        tc = DUCK_DOWN_S if target < y else DUCK_UP_S
        a = np.exp(-1.0 / (tc * SR))
        seg, _ = signal.lfilter([1 - a], [1, -a], np.full(hi - lo, target), zi=[a * y])
        out[lo:hi] = seg
        y = seg[-1]
    return out


def rbj_lowpass(fc, q=1.0):
    fc = min(max(fc, 20.0), 0.45 * SR)
    w0 = 2 * np.pi * fc / SR
    cw, alpha = np.cos(w0), np.sin(w0) / (2 * q)
    b = np.array([(1 - cw) / 2, 1 - cw, (1 - cw) / 2])
    a = np.array([1 + alpha, -2 * cw, 1 - alpha])
    return b / a[0], a / a[0]


def rbj_shelf(fc, db, high):
    """The cookbook shelf at S = 1 (the slope Web Audio's shelf filters take)."""
    A = 10 ** (db / 40)
    w0 = 2 * np.pi * min(max(fc, 20.0), 0.45 * SR) / SR
    cw, alpha = np.cos(w0), np.sin(w0) / 2 * np.sqrt(2)
    tsa = 2 * np.sqrt(A) * alpha
    if high:
        b = np.array([A * ((A + 1) + (A - 1) * cw + tsa), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - tsa)])
        a = np.array([(A + 1) - (A - 1) * cw + tsa, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - tsa])
    else:
        b = np.array([A * ((A + 1) - (A - 1) * cw + tsa), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - tsa)])
        a = np.array([(A + 1) + (A - 1) * cw + tsa, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - tsa])
    return b / a[0], a / a[0]


def filtered(x, stages):
    """Apply biquads in series, each redesigned from its block index at every 0.25 s block, state carried."""
    n, ch = x.shape
    y = np.empty_like(x)
    states = [[[np.zeros(2) for _ in stages] for _ in range(ch)]][0]
    for lo in range(0, n, BLOCK):
        hi = min(n, lo + BLOCK)
        coefficients = [biquad(lo) for biquad in stages]
        for c in range(ch):
            seg = x[lo:hi, c]
            for k, (b, a) in enumerate(coefficients):
                seg, zf = signal.lfilter(b, a, seg, zi=states[c][k])
                states[c][k] = zf
            y[lo:hi, c] = seg
    return y


def chunked_true_peak(y, chunk_s=0.5):
    """True peak of a long signal, oversampled in chunks so the 4x copy stays small."""
    step = int(chunk_s * SR)
    peak = 0.0
    for lo in range(0, len(y), step):
        seg = y[lo:lo + step + 8]
        up = signal.resample_poly(seg, 4, 1, axis=0)
        peak = max(peak, float(np.abs(up).max()))
    return 20 * np.log10(peak + 1e-12)


def main():
    auto_path, out_path = sys.argv[1], sys.argv[2]
    auto = json.load(open(auto_path))
    n = int(round(auto["seconds"] * SR))
    frames = auto["frames"]
    block_count = int(np.ceil(n / BLOCK))

    def fvals(key):
        values = [f[key] for f in frames]
        if len(values) < block_count:
            values += [values[-1]] * (block_count - len(values))
        return values[:block_count]

    # ---- beds, one envelope each, routed by the bed's bus ----
    outdoor = np.zeros((n, 2))
    interior = np.zeros((n, 2))
    bed_info = {b["id"]: b for b in auto["beds"]}
    for bed_id, info in bed_info.items():
        gains = [f["beds"].get(bed_id, 0.0) for f in frames]
        if max(gains) <= 0:
            continue
        src = sound_path(info["src"])
        y = decode(src, 2)
        reps = int(np.ceil(n / len(y)))
        y = np.tile(y, (reps, 1))[:n]
        env = one_pole(held(gains, n), FADE_S, 0.0)
        (outdoor if info["bus"] == "outdoor" else interior)[:] += y * env[:, None]

    # ---- details: rate, gain, equal-power pan, on their bus ----
    for d in auto["details"]:
        src = sound_path(d["src"])
        x = decode(src, 1)
        rate = d["rate"]
        if abs(rate - 1) > 1e-9:
            x = signal.resample(x, max(1, int(round(len(x) / rate))))
        x = x * d["gain"]
        angle = (max(-1.0, min(1.0, d["pan"])) + 1) * np.pi / 4
        stereo = np.stack([x * np.cos(angle), x * np.sin(angle)], 1)
        at = int(round(d["t"] * SR))
        if at >= n:
            continue
        m = min(n - at, len(stereo))
        (outdoor if d["bus"] == "outdoor" else interior)[at:at + m] += stereo[:m]

    # ---- outdoor bus: 2nd-order Butterworth, cutoff following the smoothed frame, state carried ----
    cutoff = one_pole(held(fvals("outdoorLowpass"), n), FADE_S, frames[0]["outdoorLowpass"])
    n_blocks = int(np.ceil(n / BLOCK))
    sos_cache = None
    sos_cut = None
    states = [np.zeros((1, 2)) for _ in range(2)]
    for i in range(n_blocks):
        lo, hi = i * BLOCK, min(n, (i + 1) * BLOCK)
        fc = float(min(max(cutoff[lo], 20.0), 20000.0))
        if sos_cache is None or abs(fc - sos_cut) > 1.0:
            sos_cache, sos_cut = signal.butter(2, fc, "low", fs=SR, output="sos"), fc
        for c in range(2):
            outdoor[lo:hi, c], states[c] = signal.sosfilt(sos_cache, outdoor[lo:hi, c], zi=states[c])
    # The buses start at the first frame (audio.ts sets them outright then), so a scene that opens indoors has no
    # second of unfiltered outdoor sound at its start.
    outdoor *= one_pole(held(fvals("outdoorGain"), n), FADE_S, frames[0]["outdoorGain"])[:, None]
    interior *= one_pole(held(fvals("interiorGain"), n), FADE_S, frames[0]["interiorGain"])[:, None]

    # ---- piano ----
    piano = np.zeros((n, 2))
    played = 0
    if auto.get("piano"):
        constants = auto["constants"]
        src = sound_path(auto["piano"]["src"])
        track = decode(src, 2)
        start = int(round(auto["piano"]["start"] * SR))
        seg = track[start:]
        m = min(n, len(seg))
        played = m
        dry = np.zeros((n, 2))
        dry[:m] = seg[:m]
        fade_in = min(int(round(constants["pianoFadeIn"] * SR)), m)
        if fade_in > 0:
            dry[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
        fade_out = min(int(round(constants["pianoFadeOut"] * SR)), m)
        if fade_out > 0:
            dry[m - fade_out:m] *= np.linspace(1, 0, fade_out)[:, None]
        # Tone: low-pass, high shelf at 6 kHz, low shelf at 250 Hz, each block redesigned from the smoothed frame.
        cut = one_pole(held([f["piano"]["cutoff"] for f in frames], n), FADE_S, frames[0]["piano"]["cutoff"])
        high = one_pole(held([f["piano"]["highShelfDb"] for f in frames], n), FADE_S, frames[0]["piano"]["highShelfDb"])
        low = one_pole(held([f["piano"]["lowShelfDb"] for f in frames], n), FADE_S, frames[0]["piano"]["lowShelfDb"])
        air = one_pole(held([f["piano"]["airWet"] for f in frames], n), FADE_S, frames[0]["piano"]["airWet"])
        room = one_pole(held([f["piano"]["roomWet"] for f in frames], n), FADE_S, frames[0]["piano"]["roomWet"])
        toned = filtered(dry, [
            lambda lo: rbj_lowpass(cut[lo]),
            lambda lo: rbj_shelf(6000.0, high[lo], True),
            lambda lo: rbj_shelf(250.0, low[lo], False),
        ])
        # The game's ConvolverNode normalises the response (its default): the files are peak-normalised, so give each
        # channel unit energy, which puts a wet send at parity with the dry signal.
        def load_ir(kind):
            ir = np.stack([np.fromfile(os.path.join(os.path.dirname(auto_path), f"ir-{kind}-{c}.f32"), np.float32)
                           for c in ("L", "R")], 1).astype(np.float64)
            ir /= np.sqrt((ir ** 2).sum(0, keepdims=True)) + 1e-20
            return ir
        air_ir, room_ir = load_ir("air"), load_ir("room")
        wet_air = np.zeros((n, 2))
        wet_room = np.zeros((n, 2))
        for c in range(2):
            send = toned[:m, c] * air[:m]
            full = signal.fftconvolve(send, air_ir[:, c])
            wet_air[:min(n, len(full)), c] = full[:n]
            send = toned[:m, c] * room[:m]
            full = signal.fftconvolve(send, room_ir[:, c])
            wet_room[:min(n, len(full)), c] = full[:n]
        piano = (toned + wet_air + wet_room) * (0.7 * 0.55 * constants["pianoLevel"])

    # ---- the duck, from the piano bus's 0.25 s RMS ----
    targets = []
    for i in range(n_blocks):
        rms = float(np.sqrt(np.mean(piano[i * BLOCK:min(n, (i + 1) * BLOCK)] ** 2) + 1e-20)) if n else 0.0
        targets.append(0.89 if rms > 0.01 else 1.0)
    duck = duck_curve(targets, n)

    ambience = (outdoor + interior) * (0.7 * 0.6) * duck[:, None]
    mix = (ambience + piano) * 10 ** (MONITOR_DB / 20)

    ambience_lufs = float(lufs(ambience, True))
    piano_lufs = float(lufs(piano[:played], True)) if played > 0 else None

    # ---- -1 dBFS true-peak ceiling, then encode and measure the file itself ----
    limited = False
    ceiling = 10 ** (CEILING_DB / 20)
    for attempt in range(3):
        tp = chunked_true_peak(mix)
        if tp <= CEILING_DB:
            break
        limited = True
        if attempt == 0:
            mix = limit(mix, CEILING_DB)
        else:
            mix = mix * (ceiling / (10 ** (tp / 20)))
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    encode(mix.astype(np.float64), out_path, 3)
    z = decode(out_path, 2)
    out_lufs, out_tp = float(lufs(z, True)), float(chunked_true_peak(z))
    for _ in range(3):
        if out_tp <= CEILING_DB:
            break
        limited = True
        mix = mix * (ceiling / (10 ** (out_tp / 20)))
        encode(mix.astype(np.float64), out_path, 3)
        z = decode(out_path, 2)
        out_lufs, out_tp = float(lufs(z, True)), float(chunked_true_peak(z))

    print(json.dumps({
        "id": auto["id"], "lufs": round(out_lufs, 2), "true_peak": round(out_tp, 2),
        "ambience_lufs": round(ambience_lufs, 2),
        "piano_lufs": None if piano_lufs is None else round(piano_lufs, 2),
        "limited": limited,
    }))


if __name__ == "__main__":
    main()
