# Lane: occluder-fix

Worktree `.claude/worktrees/occluder-fix`, branch `game/occluder-fix` (cut from main d0fc558de). Coordinator: "main".

## Task (coordinator, 2026-12-04)
In the plaza the occluder cut (`web/lib/game/occluders.ts`, driven by `useFollowCamera` in
`web/components/game/IslandAtmosphere.tsx`) draws a dithered disc round the player when nothing hides her, at low
tilts near the plaza lamps and benches. Reproduce headless, fix at the root in the shared code, test the decision,
before and after stills at the same angles plus one real hide (a building). Gates: tsc, eslint on changed files, the
occluder vitest, perf:check once. Don't merge; report to "main".

## Status
- Step 1 (reproduce): in progress.

## Next
1. Shoot before stills (`specs/evidence/occluder-fix/shoot.mjs`), read `window.__cut` (temporary dev hook, never committed).
2. Find the cause, fix it, test, after stills, gates, report.

## Tools and gotchas
- Shoot: `LANE=game/occluder-fix withlock.sh devserver specs/evidence/occluder-fix/serve.sh <worktree>/web 3497 node specs/evidence/occluder-fix/shoot.mjs specs/evidence/occluder-fix <prefix>`.
- Plaza: plaza (30,50), monument (21.5,50), hq (12.5,50), shop (33,66), café (33,33.8), benches at x 20.3 and 39.7.
- Orbit: camera at -(sin yaw, cos yaw) from you; `window.__orbit.orbit.{target,view}` set yaw/pitch/zoom; PITCH_MIN 0.35.
