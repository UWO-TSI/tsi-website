#!/usr/bin/env bash
# Rebuild the ambient remix's evidence set headless: one command for every scene's automation, mix, video and poster.
#
#   art/audio/render_all.sh [piano source]
#
# The default piano source is web/public/audio/ambient/dawn.ogg (the placeholder); pass a Suno export to master it in
# its place. Scratch files go to ${SCRATCH:-.../scratchpad}/amb-render and are deleted at the end. Nothing plays.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
SOURCE=${1:-web/public/audio/ambient/dawn.ogg}
case "$SOURCE" in /*) ;; *) SOURCE="$ROOT/$SOURCE" ;; esac
realpath_py='import os,sys; print(os.path.realpath(sys.argv[1]))'
SOURCE=$(python3 -c "$realpath_py" "$SOURCE")
DEFAULT=$(python3 -c "$realpath_py" "$ROOT/web/public/audio/ambient/dawn.ogg")
[ -f "$SOURCE" ] || { echo "render_all.sh: no such piano source: $SOURCE" >&2; exit 1; }

SCRATCH_ROOT=${SCRATCH:-/private/tmp/claude-501/-Users-DavidLiu/62203045-4999-4738-af95-c4357660b05d/scratchpad}
SCRATCH="$SCRATCH_ROOT/amb-render"
EVIDENCE="$ROOT/specs/evidence/ambient-remix"
SCENES="$EVIDENCE/scenes.json"
PIANO="$SCRATCH/piano.mp3"

if [ "$SOURCE" = "$DEFAULT" ]; then
  CAPTION="piano placeholder: Ninja Adventure Peaceful, mastered to -22 LUFS"
else
  CAPTION="piano: $(basename "$SOURCE")"
fi

rm -rf "$SCRATCH"
mkdir -p "$SCRATCH/auto" "$SCRATCH/ogg" "$SCRATCH/measure"
trap 'rm -rf "$SCRATCH"' EXIT

echo "mastering $SOURCE"
python3 -I "$ROOT/art/audio/master_piano.py" "$SOURCE" "$PIANO" > "$SCRATCH/master.json"
cat "$SCRATCH/master.json"

# The scene list names the piano as PIANO; substitute the mastered file for this run.
python3 -I - "$SCENES" "$SCRATCH/scenes.json" "$PIANO" <<'PY'
import json, sys
source, target, piano = sys.argv[1:4]
scenes = json.load(open(source))
for scene in scenes:
    if scene.get("piano") and scene["piano"].get("src") == "PIANO":
        scene["piano"]["src"] = piano
json.dump(scenes, open(target, "w"), indent=1)
PY

echo "writing automation"
(cd "$ROOT/web" && npx vite-node -c vitest.config.ts scripts/ambientRender.ts "$SCRATCH/scenes.json" "$SCRATCH/auto")

echo "mixing scenes"
for auto in "$SCRATCH"/auto/*.json; do
  [ -e "$auto" ] || { echo "render_all.sh: ambientRender wrote no automation" >&2; exit 1; }
  id=$(basename "$auto" .json)
  python3 -I "$ROOT/art/audio/render_remix.py" "$auto" "$SCRATCH/ogg/$id.ogg" > "$SCRATCH/measure/$id.json"
done

echo "building clips"
rm -rf "$EVIDENCE/clips"
mkdir -p "$EVIDENCE/clips"
python3 -I "$ROOT/art/audio/render_clips.py" --scenes "$SCENES" --scratch "$SCRATCH" \
  --clips "$EVIDENCE/clips" --caption "$CAPTION"
