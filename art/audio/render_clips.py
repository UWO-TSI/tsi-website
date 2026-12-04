#!/usr/bin/env python3
"""Package rendered ambient-remix scenes as the evidence clips: a still mp4 and poster per clip, walk.mp4, clips.json.

  python3 -I art/audio/render_clips.py --scenes <scenes.json> --scratch <scratch> --clips <clips dir> [--caption TEXT]

The scratch dir holds ambientRender.ts's `auto/`, render_remix.py's `ogg/` and its printed `measure/` JSON, plus the
mastered `piano.mp3`. Nothing plays: ffmpeg and PIL build the files.
"""
import argparse
import json
import os
import subprocess

from PIL import Image, ImageDraw, ImageFont

ARIAL = "/System/Library/Fonts/Supplemental/Arial.ttf"
PLACEHOLDER = "piano placeholder: Ninja Adventure Peaceful, mastered to -22 LUFS"
SILENCE = "silence between plays: the ambience carries"


def run(args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True, check=True).stdout.strip()
    return float(out)


def waveform(ogg, png, size, color):
    run(["ffmpeg", "-v", "error", "-y", "-i", ogg, "-filter_complex",
         f"aformat=channel_layouts=mono,showwavespic=s={size}:colors={color}:scale=cbrt", "-frames:v", "1", png])


def still_clip(cid, scene, measured, ogg, png, clips, fonts):
    jpg, mp4 = os.path.join(clips, cid + ".jpg"), os.path.join(clips, cid + ".mp4")
    waveform(ogg, png, "960x120", "0x5a6b7a")
    frame = Image.new("RGB", (960, 220), "white")
    frame.paste(Image.open(png).convert("RGB").resize((960, 120)), (0, 90))
    draw = ImageDraw.Draw(frame)
    title = scene["label"] + (" + piano placeholder" if scene.get("piano") else "")
    draw.text((16, 14), title, fill="black", font=fonts["26"])
    draw.text((16, 52), f"{scene['seconds']:.1f} s   {measured['lufs']:.1f} LUFS", fill=(90, 90, 90), font=fonts["20"])
    frame.save(jpg, quality=60, optimize=True)
    run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", jpg, "-i", ogg, "-c:v", "libx264",
         "-tune", "stillimage", "-r", "2", "-pix_fmt", "yuv420p", "-crf", "30", "-c:a", "aac", "-b:a", "96k",
         "-t", f"{scene['seconds']:.2f}", "-shortest", mp4])
    return mp4, jpg


def walk_video(scene, auto, scratch, clips, caption, fonts):
    ogg = os.path.join(scratch, "ogg", "walk.ogg")
    seconds = duration(ogg)
    wave_png = os.path.join(scratch, "walk-wave.png")
    waveform(ogg, wave_png, "1240x160", "0x8fb3c9")
    wave = Image.open(wave_png).convert("RGB")
    piano_seconds = 0.0
    piano = os.path.join(scratch, "piano.mp3")
    if scene.get("piano") and os.path.exists(piano):
        piano_seconds = min(seconds, duration(piano) - scene["piano"]["start"])
    frames = json.load(open(os.path.join(auto, "walk.json")))["frames"]
    frame_dir = os.path.join(scratch, "walkframes")
    os.makedirs(frame_dir, exist_ok=True)
    for name in os.listdir(frame_dir):
        os.remove(os.path.join(frame_dir, name))
    for second in range(int(round(seconds))):
        im = Image.new("RGB", (1280, 360), "#1d2226")
        im.paste(wave, (20, 150))
        draw = ImageDraw.Draw(im)
        current = frames[min(len(frames) - 1, int(round(second / 0.25)))]
        draw.text((20, 18), current["label"], fill="white", font=fonts["30"])
        draw.text((20, 56), f"{second // 60}:{second % 60:02d}", fill="white", font=fonts["30"])
        x = 20 + int(round(min(second, seconds) / seconds * 1240))
        draw.line([(x, 150), (x, 310)], fill="white", width=3)
        draw.text((20, 328), caption if second < piano_seconds else SILENCE, fill=(200, 210, 216), font=fonts["20"])
        im.save(os.path.join(frame_dir, f"frame{second:04d}.png"))
    jpg = os.path.join(clips, "walk.jpg")
    Image.open(os.path.join(frame_dir, "frame0010.png")).convert("RGB").save(jpg, quality=60, optimize=True)
    mp4 = os.path.join(clips, "walk.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-start_number", "0", "-framerate", "1",
         "-i", os.path.join(frame_dir, "frame%04d.png"), "-i", ogg, "-c:v", "libx264", "-r", "10",
         "-pix_fmt", "yuv420p", "-crf", "30", "-c:a", "aac", "-b:a", "128k", "-shortest", mp4])
    return mp4, jpg, seconds


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--scenes", required=True)
    ap.add_argument("--scratch", required=True)
    ap.add_argument("--clips", required=True)
    ap.add_argument("--caption", default=PLACEHOLDER)
    args = ap.parse_args()
    scenes = json.load(open(args.scenes))
    auto, ogg_dir = os.path.join(args.scratch, "auto"), os.path.join(args.scratch, "ogg")
    measure_dir = os.path.join(args.scratch, "measure")
    os.makedirs(args.clips, exist_ok=True)
    fonts = {"20": ImageFont.truetype(ARIAL, 20), "26": ImageFont.truetype(ARIAL, 26), "30": ImageFont.truetype(ARIAL, 30)}
    measured = {s["id"]: json.load(open(os.path.join(measure_dir, s["id"] + ".json"))) for s in scenes}
    results = {}
    for scene in scenes:
        cid = scene["id"]
        ogg = os.path.join(ogg_dir, cid + ".ogg")
        if cid == "walk":
            results[cid] = walk_video(scene, auto, args.scratch, args.clips, args.caption, fonts)
        else:
            png = os.path.join(args.scratch, "wave-" + cid + ".png")
            mp4, jpg = still_clip(cid, scene, measured[cid], ogg, png, args.clips, fonts)
            results[cid] = (mp4, jpg, scene["seconds"])
    entries = []
    for scene in scenes:
        cid = scene["id"]
        m = measured[cid]
        entries.append({
            "id": cid,
            "file": f"clips/{cid}.mp4",
            "poster": f"clips/{cid}.jpg",
            "label": scene["label"],
            "seconds": results[cid][2],
            "lufs": m["lufs"],
            "true_peak": m["true_peak"],
            "ambience_lufs": m["ambience_lufs"],
            "piano_lufs": m["piano_lufs"],
            "scene": scene,
        })
    json.dump(entries, open(os.path.join(os.path.dirname(os.path.abspath(args.clips)), "clips.json"), "w"), indent=1)
    print(f"{len(entries)} clips")


if __name__ == "__main__":
    main()
