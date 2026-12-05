# The camera review page (lane body-push round 2): the review-page pattern of character-run page 5 (db `approvals`,
# comments, Done), one pick between the three follow-camera presets, the same four scenes on each.
#   python3 -I build.py <shots dir> <measure.json>   writes index.html beside this file
import base64, json, subprocess, sys, os, tempfile
here = os.path.dirname(os.path.abspath(__file__))
shots, measure = sys.argv[1], json.load(open(sys.argv[2]))
def img(name):
    src = os.path.join(shots, name + ".jpg")
    with tempfile.TemporaryDirectory() as t:
        out = os.path.join(t, "x.jpg")
        subprocess.run(["magick", src, "-resize", "960x", "-quality", "74", out], check=True)
        return "data:image/jpeg;base64," + base64.b64encode(open(out, "rb").read()).decode()
P = {
  "a": ("A. Today's camera", "0.6 to 1.6 zoom (7.9 to 20.9 m)", "Look point 0.7 m over her feet, tilt 0.60 rad (34 deg), 13.1 m away at zoom 1. Sized for today's 1.36 m body."),
  "b": ("B. A moderate raise", "0.42 to 2.0 zoom (4.1 to 19.6 m)", "Look point 1.05 m (half her height), tilt 0.70 rad (40 deg), 0.75 of today's distance (9.8 m at zoom 1)."),
  "c": ("C. The 0.80 tilt (character-run page 4)", "0.5 to 2.6 zoom (3.7 to 19 m)", "Look point 1.05 m, tilt 0.80 rad (46 deg), 0.56 of today's distance (7.3 m at zoom 1)."),
}
ZOOM = " The stills are at zoom 1; the in-game scroll zoom (and two fingers) still lets players go closer or wider within this range."
SCENES = [("spawn", "Spawn"), ("plaza", "Walking across the plaza"), ("pier", "The pier cast"), ("cafe", "The cafe (the rooms' camera takes the same look point, distance and at least its own 0.74 tilt)")]
items = [{"id": "camera", "label": "Pick her default camera", "facts": "David, 2026-11-26 (row 346): \"keep it at 2m just remodel things around me and change the camera to be higher up\". Three presets below, the same four scenes on each, on the game's own camera at 1280x800 with her at 2.07 m. Pick one; the note can ask for a mix (for example B's tilt at C's distance). The wheel and two fingers still zoom across each preset's band, and the tilt stays free.", "choices": [[k, P[k][0]] for k in "abc"]}]
for k in "abc":
    share = measure[k]
    items.append({"id": "preset-" + k, "label": f"{P[k][0]}: her {share:.2f} of the screen, {P[k][1]}", "facts": P[k][2] + ZOOM,
                  "shots": [[img(f"cam-{k}-{s}"), t] for s, t in SCENES]})
tpl = open(os.path.join(here, "template.html")).read()
open(os.path.join(here, "index.html"), "w").write(tpl.replace("/*ITEMS*/[]", json.dumps(items).replace("<", "\\u003c")))
print("ok", os.path.getsize(os.path.join(here, "index.html")))
