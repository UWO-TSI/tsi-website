#!/bin/zsh
# One locked in-game shoot for lane movement-tech: the dev server on this lane's port (Supabase env blanked), then the shared
# shoot tool (specs/evidence/character-run/shoot.mjs) with the sessions named, then stop it.
#   LANE=game/movement-tech withlock.sh devserver specs/evidence/movement-tech/run.sh <out-dir> <session>...
set -u
cd "${0:A:h}/../../../web"
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3511 > "${TMPDIR:-/tmp}/movement-tech-dev.log" 2>&1 &
DEV=$!
for i in {1..150}; do curl -s -o /dev/null -m 120 http://localhost:3511/api/lab/r15/r15_dl_girl_walk.glb && break; sleep 2; done
curl -s -o /dev/null -m 300 "http://localhost:3511/student/dashboard"
PORT=3511 node ../specs/evidence/character-run/shoot.mjs "$@"
CODE=$?
pkill -P $DEV; kill $DEV 2>/dev/null
exit $CODE
