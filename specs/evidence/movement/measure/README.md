# Measuring her run against the target

Lane movement. These scripts compare her clips with David's target video. The video and its frames are third-party
and stay out of the repo (public): copy the target to scratch and run everything there. Python runs with `python3 -I`
(OpenCV, PIL, numpy); Blender runs headless under the blender lock.

| Script | Does |
|---|---|
| `sheet.py video out.jpg start end step cols width [x0,y0,x1,y1]` | a labelled contact sheet |
| `grid2.py video out.png x0,y0,x1,y1 scale frames...` | gridded enlargements, for reading target points by hand |
| `tgt.py` | the target's measured points per frame: lean, then each foot and fist {back, down} from its torso centre in D |
| `keypts.py` (Blender, `-- <clips.glb> <action> <out.json> <frames>`, env `START`) | her joints projected through the side camera |
| `compare.py <kp.json> <offset>` | the per-frame table: target against hers, angles from the torso centre and distances in D |
| `overlay.py <target.mp4> <alpha renders> <kp.json> <offset> <out.jpg>` | her silhouette (red) over the target, scaled by D and aligned on the torso centre |
| `sbs.py target.mp4 <renders> <out.mp4> 0 80 0 16 250 "<label>" [slow] [offset]` | the side-by-side video, each pair labelled with its phase |
| `pair.py` | still pairs, target over hers |

The run is checked with 7 frames into her cycle as the offset (`START=7` for the renders and keypoints, `7` for the
scripts), so her frame i lines up with target frame i. Renders come from `../render_cycle.py` (env `ALPHA=1` for
silhouettes).
