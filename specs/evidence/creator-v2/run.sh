#!/bin/bash
# Run under the browser lock: LANE=game/creator-v2 withlock.sh devserver specs/evidence/creator-v2/run.sh <shoot args...>
# Starts the dev server on 3187 (Supabase env blanked), waits for it, shoots, stops only the server it started.
cd "$(dirname "$0")/../../../web" || exit 1
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3187 > /private/tmp/claude-501/creator-v2-dev.log 2>&1 &
PID=$!
trap 'pkill -P $PID 2>/dev/null; kill $PID 2>/dev/null' EXIT
for i in $(seq 1 120); do curl -s -o /dev/null http://localhost:3187/lab && break; sleep 2; done
node ../specs/evidence/creator-v2/shoot.mjs "$@"
