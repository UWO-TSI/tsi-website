#!/bin/bash
# Under the browser lock: LANE=game/creator-v2 withlock.sh devserver specs/evidence/creator-v2/run-wharf.sh <out_dir>
cd "$(dirname "$0")/../../../web" || exit 1
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3187 > /private/tmp/claude-501/creator-v2-dev.log 2>&1 &
PID=$!
trap 'pkill -P $PID 2>/dev/null; kill $PID 2>/dev/null' EXIT
for i in $(seq 1 120); do curl -s -o /dev/null http://localhost:3187/lab && break; sleep 2; done
curl -s -o /dev/null -m 300 "http://localhost:3187/student/dashboard"
node ../specs/evidence/creator-v2/wharf.mjs "$@"
