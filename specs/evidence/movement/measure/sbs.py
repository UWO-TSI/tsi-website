# sbs.py target.mp4 renders_dir out.mp4 tstart tend offset period ty0 label [slow]
# Left: the target's frames tstart..tend (576x512 band from y ty0); right: her render frame (n - offset) % period.
import sys, cv2, subprocess, os, tempfile
from PIL import Image, ImageDraw
v, rd, out = sys.argv[1:4]; a, b, off, per, ty0 = map(int, sys.argv[4:9]); label = sys.argv[9]; slow = int(sys.argv[10]) if len(sys.argv) > 10 else 1
PHASE_OFF = float(sys.argv[11]) if len(sys.argv) > 11 else 0
cap = cv2.VideoCapture(v); n = 0; tmp = tempfile.mkdtemp(dir=os.path.dirname(out)); k = 0
while n <= b:
    ok, f = cap.read()
    if not ok: break
    if n >= a:
        t = Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB)).crop((0, ty0, 576, ty0 + 512))
        m = (n - off) % per; h = Image.open(f'{rd}/f_{m:04d}.png').convert('RGB').resize((576, 512))
        im = Image.new('RGB', (1152, 548), (20, 20, 24)); im.paste(t, (0, 36)); im.paste(h, (576, 36))
        d = ImageDraw.Draw(im); tp = 'SWAP (contact)' if n % 16 in (2, 3, 10, 11) else 'hold (flight)'; c = (lambda x: (1 + x * 8 / 9) % 16 if x < 9 else (9 + (x - 9) * 8 / 7) % 16)((m + PHASE_OFF - 1) % 16); hp = 'SWAP (contact)' if (c < 2 or 8 <= c < 10) else 'hold (flight)'
        d.text((10, 10), f'target frame {n}: {tp}', fill=(255, 255, 255)); d.text((586, 10), f'{label} frame {m}: {hp}', fill=(255, 255, 255))
        for _ in range(slow): im.save(f'{tmp}/{k:05d}.png'); k += 1
    n += 1
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', f'{tmp}/%05d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', out], check=True)
for x in os.listdir(tmp): os.remove(f'{tmp}/{x}')
os.rmdir(tmp); print(out, os.path.getsize(out) // 1024, 'KB', k, 'frames')
