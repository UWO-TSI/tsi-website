#!/bin/zsh
# One locked shoot: start the dev server (Supabase env blanked, port 3484), wait for it, run shoot.mjs, stop it.
#   LANE=game/body-r15 withlock.sh devserver specs/evidence/body-r15/run.sh <out-dir> <shot>...
set -u
cd "${0:A:h}/../../../web"
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3484 > "${TMPDIR:-/tmp}/body-r15-dev.log" 2>&1 &
DEV=$!
for i in {1..150}; do curl -s -o /dev/null -m 120 http://localhost:3484/api/lab/r15/r15_normal_walk.glb && break; sleep 2; done
PORT=3484 node ../specs/evidence/body-r15/shoot.mjs "$@"
CODE=$?
pkill -P $DEV; kill $DEV 2>/dev/null
exit $CODE
