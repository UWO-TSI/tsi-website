#!/bin/bash
# Start the treasure dev server on 3478, run a node script, stop the server. Run under the devserver lock.
WEB=/Users/DavidLiu/Developer/uwotsi/.claude/worktrees/treasure/web
HERE=$(cd "$(dirname "$0")" && pwd)
cd "$WEB" || exit 1
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next dev -p 3478 > "$HERE/dev.log" 2>&1 &
DEV=$!
trap 'kill $(lsof -ti tcp:3478 -sTCP:LISTEN) 2>/dev/null; kill $DEV 2>/dev/null' EXIT
for i in $(seq 1 120); do curl -s -o /dev/null -w "%{http_code}" http://localhost:3478/lab/island | grep -q 200 && break; sleep 2; done
node "$@"
