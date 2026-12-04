#!/bin/zsh
# One locked run (lane body-push round 2): the dev server on 3491 (Supabase env blanked), wait, run a node script, stop it.
#   LANE=game/body-push withlock.sh devserver specs/evidence/body-push/run.sh <script.mjs> <args>...
set -u
cd "${0:A:h}/../../../web"
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3491 > "${TMPDIR:-/tmp}/body-push-dev.log" 2>&1 &
DEV=$!
for i in {1..150}; do curl -s -o /dev/null -m 120 http://localhost:3491/api/lab/r15/r15_dl_girl_walk.glb && break; sleep 2; done
curl -s -o /dev/null -m 300 "http://localhost:3491/student/dashboard"
PORT=3491 node "$@"
CODE=$?
pkill -P $DEV; kill $DEV 2>/dev/null
exit $CODE
