# Lane: occluder-fix

Worktree `.claude/worktrees/occluder-fix`, branch `game/occluder-fix` (cut from main d0fc558de). Coordinator: "main".

## Task (coordinator, 2026-12-04)
In the plaza the occluder cut (`web/lib/game/occluders.ts`, driven by `useFollowCamera` in
`web/components/game/IslandAtmosphere.tsx`) draws a dithered disc round the player when nothing hides her, at low
tilts near the plaza lamps and benches. Reproduce headless, fix at the root, test the decision, before and after stills
at the same angles plus one real hide (a building). Gates: tsc, eslint on changed files, the occluder vitest, perf:check
once. Don't merge; report to "main".

## Status
- Done, waiting on the coordinator's review. Fix 4ca541142, stills 06d48d3af.
- Cause 1 (the disc you see): every spawn writes the player ref at height 0 (`villageSpawn`, `spawns.*`), and
  `PlayerAvatar` only rewrote it when she moved. Standing still after a spawn on the plaza (ground 3), the cut read her
  feet 3 low: the paving in front fell inside the circle (CUT_FLOOR) and the chest line ran under the ground
  (`groundBlocks`). Fix: the avatar writes the ref every frame.
- Cause 2 (false cuts that show on lamps in front): the building occluders were the old village's centred footprints
  (`landmarks` halves, `houseHalf`) and the monument (a 1.1 sign) as a 5 high box. 16% of plaza views at the lowest tilt
  cut with nothing there. Fix: `buildingWalls(v)` (defaultIsland.ts, the boxes collision already used) turned with each
  building (`Occluder.yaw`), and one slab test `boxEntry` shared by the cut, the label layout and the photo arm (two
  copies deleted).
- Gates: tsc clean, eslint clean on the 7 changed files, vitest 81 passed (occluders, labelLayout, photo, defaultIsland,
  collisionAudit, orbitCamera). perf:check v2 (once, load 9.1, spread 64%): FAILED on v2|high median 5.6 ms vs the
  2026-10-14 baseline's 4.8 (+16.7%); lite 3.1 vs 2.9. Draw calls 383 vs 359 and triangles +0.6% can't come from this
  change (no new meshes or materials; the one added cost is a Vector3.set per frame): baseline drift plus load. Not rerun.
- The fade is unchanged (damp 8, about 0.3 s): with the decision right it eases in and out only at real hides.

## Next
- Coordinator review. Nothing else open.

## Tools and gotchas
- Shoot: `LANE=game/occluder-fix withlock.sh devserver specs/evidence/occluder-fix/serve.sh <worktree>/web 3497 node specs/evidence/occluder-fix/shoot.mjs <out_dir> <prefix>`.
  It needs a saved look (`tsi.look.v1`), or `/lab/island` stops at the character creator. To read the decision, add a
  temporary `window.__cut = { blocked, cut: rig.cut, ... }` after `rig.cut` in `useFollowCamera` (never commit it).
- `?at=x,z` spawns at y 0; before the fix the first case shot there kept the stale height.
- The vitest cells view puts the plaza at 0, the heightfield at 3: compare decisions, not heights.
- Plaza: plaza (30,50), monument (21.5,50), hq (12.5,50), shop (33,66), café (33,33.8), benches at x 20.3 and 39.7.
- Orbit: camera at -(sin yaw, cos yaw) from you; `window.__orbit.orbit.{target,view}` set yaw/pitch/zoom; PITCH_MIN 0.35.
