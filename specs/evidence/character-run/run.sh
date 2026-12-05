#!/bin/zsh
# One locked shoot: start the dev server (Supabase env blanked, port 3491), wait for it, run shoot.mjs, stop it.
#   LANE=game/character-run withlock.sh devserver specs/evidence/character-run/run.sh <out-dir> <session>...
set -u
cd "${0:A:h}/../../../web"
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3491 > "${TMPDIR:-/tmp}/character-run-dev.log" 2>&1 &
DEV=$!
for i in {1..150}; do curl -s -o /dev/null -m 120 http://localhost:3491/api/lab/r15/r15_dl_girl_walk.glb && break; sleep 2; done
curl -s -o /dev/null -m 300 "http://localhost:3491/student/dashboard"
PORT=3491 node ../specs/evidence/character-run/shoot.mjs "$@"
CODE=$?
pkill -P $DEV; kill $DEV 2>/dev/null
exit $CODE
