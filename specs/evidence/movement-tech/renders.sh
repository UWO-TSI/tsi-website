#!/bin/zsh
# renders.sh <out-dir> "<clip> <view> <frames> [rate]"...: her clips through render_clip.py in one Blender lock
# (lane movement-tech), each to <out-dir>/<clip>-<view>/f_*.png.
#   LANE=game/movement-tech withlock.sh blender zsh specs/evidence/movement-tech/renders.sh <out-dir> "Dash left 16" ...
set -u
cd "${0:A:h}/../../.."
OUT=$1; shift
for job in "$@"; do
  a=(${=job})
  RATE=${a[4]:-1} /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P specs/evidence/movement-tech/render_clip.py -- \
    art/characters/r15/out/r15_dl_girl_g15_h115_clips.glb ${a[1]} $OUT/${a[1]}-${a[2]} ${a[3]} ${a[2]} 288 256 2>&1 | grep -E "^rendered|Error|no action"
done
