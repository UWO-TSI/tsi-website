#!/usr/bin/env python3
"""Clean an ambient take before mastering (specs/audio/ambient-remix.md 5): the buzz, the crackle, then an EQ.

  python3 -I art/audio/clean_bed.py <in> <out.wav> [--debuzz] [--decrackle R] [--af FILTER]   JSON report to stdout

--debuzz     ElevenLabs' sound model leaves a steady 200 Hz harmonic series in many takes (round 2: up to 30 dB over
             the noise beside it). Each harmonic up to 8 kHz that stands 6 dB or more over its neighbours gets a narrow
             notch; the report lists them, before and after.
--decrackle  Softens the sharp high ticks a crackly rain has: above 2.5 kHz, any 2 ms frame louder than R times the
             median of the 100 ms round it is turned down to R times (smoothed over 4 ms). The body below is untouched.
--af         An ffmpeg filter chain run last (the EQ).
--xfade S    For a take whose ends differ (a chorus that swells): the last S seconds crossfade (equal power) into the
             first S, so the file, S shorter, loops with no jump.
The filters run on the take wrapped round (2 s of each end on the other side, cut off after), so a loop's seam stays
a seam the filters never saw as an edge. Output: 48 kHz stereo float wav, for master.py.
"""
import argparse
import json
import subprocess

import numpy as np

SR = 48000
BUZZ_F0 = 200.0


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", path, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2)


def ffmpeg_filter(y, chain, wrap_s=2.0):
    w = min(len(y) // 2, int(wrap_s * SR))
    padded = np.concatenate([y[len(y) - w:], y, y[:w]]) if w else y
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                          "-af", chain, "-f", "f32le", "-"], input=padded.astype(np.float32).tobytes(),
                         capture_output=True, check=True).stdout
    out = np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2)
    return out[w:w + len(y)]


def xfade(y, seconds):
    n = int(seconds * SR)
    t = np.linspace(0, np.pi / 2, n)[:, None]
    out = y[:len(y) - n].copy()
    out[:n] = y[:n] * np.sin(t) + y[len(y) - n:] * np.cos(t)
    return out


def buzz_prominence(y):
    """dB over the local median of each 200 Hz harmonic up to 8 kHz, from an averaged 65536-point spectrum."""
    m = y.mean(1)
    n = 65536
    f = np.fft.rfftfreq(n, 1 / SR)
    s = np.zeros(n // 2 + 1)
    w = np.hanning(n)
    for i in range(0, max(1, len(m) - n), n // 2):
        seg = m[i:i + n]
        if len(seg) < n:
            break
        s += np.abs(np.fft.rfft(seg * w)) ** 2
    out = {}
    for k in range(1, int(8000 // BUZZ_F0) + 1):
        h = k * BUZZ_F0
        peak = s[(f > h - 3) & (f < h + 3)].max()
        floor = np.median(s[(f > h - 60) & (f < h + 60)])
        out[int(h)] = round(float(10 * np.log10(peak / (floor + 1e-30) + 1e-30)), 1)
    return out


def debuzz(y):
    before = buzz_prominence(y)
    hits = [h for h, db in before.items() if db >= 6]
    if hits:
        y = ffmpeg_filter(y, ",".join(f"bandreject=f={h}:width_type=h:w={3 + h / 600:.1f}" for h in hits))
    after = buzz_prominence(y)
    return y, {"notched": hits, "worst_before": max(before.values()), "worst_after": max(after.values())}


def decrackle(y, ratio):
    n = len(y)
    f = np.fft.rfftfreq(n, 1 / SR)
    hi_mask = f >= 2500
    out = np.empty_like(y)
    frame = 96  # 2 ms
    reduced = 0
    for c in range(2):
        spec = np.fft.rfft(y[:, c])
        hi = np.fft.irfft(np.where(hi_mask, spec, 0), n)
        lo = y[:, c] - hi
        frames = n // frame
        e = np.sqrt((hi[:frames * frame].reshape(frames, frame) ** 2).mean(1)) + 1e-12
        half = 25  # 100 ms window
        padded = np.pad(e, half, mode="edge")
        med = np.median(np.lib.stride_tricks.sliding_window_view(padded, 2 * half + 1), axis=1)
        g = np.minimum(1.0, ratio * med / e)
        g = np.convolve(g, np.ones(2) / 2, mode="same")  # 4 ms smoothing
        reduced += int((g < 0.99).sum())
        gain = np.interp(np.arange(n), np.arange(frames) * frame + frame / 2, g)
        out[:, c] = lo + hi * gain
    return out, {"frames_softened_per_s": round(reduced / 2 / (n / SR), 1)}


def denoise_profile(y, floor_db=-22.0, over=1.6, tone_db=15.0):
    """Spectral gating against the take's own floor: the noise profile is each bin's 20th percentile magnitude over the
    take, subtracted (x over) with a floor of floor_db, smoothed over 3 frames. Steady tones above 6 kHz standing
    tone_db over their neighbours in that profile (a recorder whine) are cut to the floor too. For one-shots between
    whose calls the background hums; a bed keeps its air and does not use this."""
    from scipy import signal
    out = np.empty_like(y)
    for c in range(y.shape[1]):
        f, _, X = signal.stft(y[:, c], SR, nperseg=2048, noverlap=1536)
        mag = np.abs(X)
        noise = np.percentile(mag, 20, axis=1, keepdims=True)
        g = np.maximum(10 ** (floor_db / 20), 1 - over * noise / (mag + 1e-12))
        prof = 20 * np.log10(noise[:, 0] + 1e-12)
        med = np.array([np.median(prof[max(0, i - 40):i + 41]) for i in range(len(prof))])
        tones = (f > 6000) & (prof - med > tone_db)
        g[tones] = 10 ** (floor_db / 20)
        g = signal.convolve2d(g, np.ones((1, 3)) / 3, mode="same", boundary="symm")
        _, z = signal.istft(X * g, SR, nperseg=2048, noverlap=1536)
        out[:, c] = z[:len(y)] if len(z) >= len(y) else np.pad(z, (0, len(y) - len(z)))
    return out


def notch_tones(y, lo=6000.0, max_db=12.0, rounds=6):
    """Narrow notches on steady tones above lo Hz (a recorder or camera whine) until none stands max_db over the
    spectrum beside it. Returns the take and the tones notched."""
    from numpy.lib.stride_tricks import sliding_window_view as sw
    notched = []
    for _ in range(rounds):
        m = y.mean(1)
        n = 16384
        f = np.fft.rfftfreq(n, 1 / SR)
        s = np.zeros(n // 2 + 1)
        for i in range(0, max(1, len(m) - n), n // 4):
            seg = m[i:i + n]
            if len(seg) < n:
                break
            s += np.abs(np.fft.rfft(seg * np.hanning(n))) ** 2
        db = 10 * np.log10(s + 1e-20)
        pr = db - np.median(sw(np.pad(db, 60, mode="edge"), 121), axis=1)
        pr[f < lo] = 0
        i = int(np.argmax(pr))
        if pr[i] < max_db:
            break
        notched.append(int(round(f[i])))
        y = ffmpeg_filter(y, f"bandreject=f={f[i]:.1f}:width_type=h:w=40,bandreject=f={f[i]:.1f}:width_type=h:w=40", wrap_s=0)
    return y, notched


def chain(takes, seconds=2.0):
    """Takes end to end, each crossfading (equal power, `seconds`) into the next: a longer bed from several takes."""
    n = int(seconds * SR)
    t = np.linspace(0, np.pi / 2, n)[:, None]
    out = takes[0]
    for y in takes[1:]:
        out = np.concatenate([out[:len(out) - n], out[len(out) - n:] * np.cos(t) + y[:n] * np.sin(t), y[n:]])
    return out


def duck_dings(y, over_db=18.0, duck_db=10.0):
    """Turns down the sharp, ringing clinks (a plate, a cup on a saucer) that stand over_db above the 1 s median of the
    1.5 to 9 kHz band: duck_db down from 10 ms before the hit until the band settles within 6 dB of its median (at least
    0.3 s), with 20 ms ramps. Returns the take and the hits' times."""
    m = y.mean(1)
    n = len(m)
    f = np.fft.rfftfreq(n, 1 / SR)
    spec = np.fft.rfft(m)
    h = np.fft.irfft(np.where((f > 1500) & (f < 9000), spec, 0), n)
    hop = 480
    frames = n // hop
    e = 10 * np.log10((h[:frames * hop].reshape(frames, hop) ** 2).mean(1) + 1e-12)
    med = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(e, 50, mode="edge"), 101), axis=1)
    g = np.ones(frames)
    hits = []
    i = 0
    while i < frames:
        if e[i] - med[i] > over_db:
            a = max(0, i - 1)
            b = i + 30
            while b < frames and e[b] - med[b] > 6:
                b += 1
            g[a:b] = 10 ** (-duck_db / 20)
            hits.append(round(i * hop / SR, 2))
            i = b
        else:
            i += 1
    g = np.convolve(g, np.ones(2) / 2, mode="same")
    gain = np.interp(np.arange(n), np.arange(frames) * hop + hop / 2, g)
    return y * gain[:, None], hits


def write_wav(y, path):
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_f32le", path], input=y.astype(np.float32).tobytes(), check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--debuzz", action="store_true")
    ap.add_argument("--decrackle", type=float, default=0)
    ap.add_argument("--af", default="")
    ap.add_argument("--xfade", type=float, default=0)
    a = ap.parse_args()
    y = load(a.src)
    report = {}
    if a.debuzz:
        y, report["debuzz"] = debuzz(y)
    if a.decrackle:
        y, report["decrackle"] = decrackle(y, a.decrackle)
    if a.af:
        y = ffmpeg_filter(y, a.af)
    if a.xfade:
        y = xfade(y, a.xfade)
    write_wav(y, a.dst)
    print(json.dumps(report))


if __name__ == "__main__":
    main()
