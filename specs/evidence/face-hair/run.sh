#!/bin/bash
# Run under the browser lock: LANE=game/face-hair withlock.sh devserver specs/evidence/face-hair/run.sh <plan.json> <out_dir>
# Starts the dev server on 3194 (Supabase env blanked), waits for it, shoots, stops only the server it started.
cd "$(dirname "$0")/../../../web" || exit 1
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3194 > /private/tmp/claude-501/face-hair-dev.log 2>&1 &
PID=$!
trap 'pkill -P $PID 2>/dev/null; kill $PID 2>/dev/null' EXIT
for i in $(seq 1 150); do curl -s -o /dev/null http://localhost:3194/lab && break; sleep 2; done
if [ "$1" = "--sh" ]; then shift; cd .. && bash "$@"; else node ../specs/evidence/face-hair/shoot.mjs "$@"; fi
