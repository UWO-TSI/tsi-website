#!/bin/bash
# serve.sh <webdir> <port> <cmd...>: serve the new world, wait for /lab/island, run cmd, kill the server tree (from demo-videos).
WEB="$1"; PORT="$2"; shift 2
cd "$WEB" || exit 1
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= NEXT_PUBLIC_GAME_WORLD=new npx next dev -p "$PORT" > /private/tmp/claude-501/occluder-serve-$PORT.log 2>&1 &
SP=$!
cleanup() { pkill -TERM -P $SP 2>/dev/null; kill $SP 2>/dev/null; sleep 1; for p in $(lsof -t -i tcp:$PORT -sTCP:LISTEN 2>/dev/null); do kill $p 2>/dev/null; done; }
trap cleanup EXIT
for i in $(seq 1 180); do curl -s -o /dev/null -m 120 "http://localhost:$PORT/lab/island" && break; sleep 2; done
"$@"
