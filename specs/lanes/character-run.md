# Lane: character-run

Worktree `.claude/worktrees/character-run`, branch `game/character-run` (cut from `origin/main` c19023221, then `ds/body-models` merged in a37f2f356). Do not merge to main.

## Brief (coordinator, 2026-11-25)

David, verbatim: "can we do a character run, where i see where the character body will be incorperated, how the head and facial features look like, and like the boat cut scene and how the body height interacts with the buildings"

Observation run: show David's new body models (`ds/body-models`: rigged on R15 at 2.0 m, dev switch `?body=girl|boy|old` in `web/components/game/PlayerAvatar.tsx`, drawn by `web/components/game/character/ModelBody.tsx`) in the real current game. Do not redesign the body, its proportions, face or height. If something blocks a shot, make the smallest dev-only fix and list it; otherwise just record.

Shots:
1. Head and face: girl, boy, old close up in game lighting (front, three-quarter, side), plus each at the normal follow-camera distance.
2. Height against buildings: the girl past each main building (HQ, shops, wharf, doorways, fences, lamp posts, trees, NPCs) at the follow camera and a low side angle. Lineup of all three beside a doorway. Before/after against the current default avatar at the same spot.
3. Boat cutscene: the full wharf trip (`web/components/game/wharf/`) with the new body as a clip. Note scale, seat, clipping, rope and hands.
4. Short walk and run clip with the girl at the follow camera (Idle/Walk/Run).

Clips mp4 under ~20 s, stills webp/png. Review page via `~/Developer/claudebrain-tools/review-page/mkpage.py` in `specs/evidence/character-run/page-1/`, one markable card per shot, published with Artifact capabilities {"db":{},"comments":{}}, render-checked with gstack browse first.

## Status

- a37f2f356: merge done. The one conflict (`DefaultIslandWorld.tsx` DEV_SHEETS) kept main's list and added the `?r15` preview line.
- Shots done and published: https://claude.ai/artifact/S4nVzvtB4WbLZHtJJC9Gu5 (page in `specs/evidence/character-run/page-1/`, capabilities db and comments, decisions in its `approvals` collection). 27 cards: heads (1a-1e), doors square-on, lineup, before/after, 12 places (2a-2q), boat trip out and back plus close-ups and today's character for comparison (3a-3d), Idle/Walk/Run clip (4).
- Dev-only change: `web/components/lab/R15Preview.tsx` takes `&r15set=dl` to stand David's bodies (`r15_dl_*`) instead of the old R15 bodies, for the lineup shot.
- Findings (for David): the body stands in the boat with its shins sunk into the bench (ModelBody ignores the seat pose); no sit or stand-up at boarding or landing; the shop door has no headroom (head level with the frame top), cafe about a head, HQ plenty; face unreadable at default zoom, eyes and blush only at the closest zoom; girl and boy look the same at play size; face markers flat on the front of a round head with ears far back, no nose, so 45 degrees already reads as profile; bald and bare skin, no hair or outfit.

- Round 2 (world scale and camera prototype): page 2 https://claude.ai/artifact/FXy1bt56uMMrciD3Y6HkBz (`specs/evidence/character-run/page-2/`). Dev-only switches `?world=` and `?cam=` in `web/lib/game/devWorldScale.ts`, used by `PlayerAvatar.tsx` (body scale) and `IslandAtmosphere.tsx` useFollowCamera (distance, look-ahead, look height). Audit: `specs/world-scale-audit.md`.
- Correction to round 1: the shop, HQ and museum door leaves are 2.38 m (measured from the scene meshes). Page 1's "no headroom at the shop" was camera perspective (she stood at the porch foot, in front of the doors).

- Round 3 (girth variants, two screen sizes, world 1.75 and 2.0): `build_models.py girth=N` (radial widen per part round its bone axis; head, hands, feet untouched; torso half as much side to side), `girth_bend.py` bent-pose check, `?girth=20|40` in `ModelBody.tsx`, `&r15b=` and `&r15turn=` in `R15Preview.tsx` (also `&r15yaw=`). Page 3: https://claude.ai/artifact/29DXWDKB3s2w1ms5eJhqzd (`specs/evidence/character-run/page-3/`). Cam factors at 1440x900: 0.65 gives her 1/4 of the screen height (measured 0.2496), 0.93 gives 1/6 (0.1662).

- Round 5 (audit and camera proposal, no remodel): page 5 https://claude.ai/artifact/MmuecnQG4H6JhSNQ4onyiG (`specs/evidence/character-run/page-5/`), audit `specs/character-2m-audit.md`. Dev `?pitch=<rad>` in `devWorldScale.ts` / `orbitCamera.ts`. Cam factors for 1/4 and 1/5 at 1440x900: pitch 0.70 -> 0.62 / 0.75, 0.80 -> 0.56 / 0.68, 0.90 -> 0.50 / 0.60.

## David's decisions

- 2026-11-26, ledger row 346: "i lied keep it at 2m just remodel things around me and change the camera to be higher up". Body settled: girth 15, head 1.15 (2.07 m). `?world=` stays a dev tool only.

- 2026-11-26 (after page 3): "ok i want the character to be proper like 2m tall but like is everything just out of proportiosn then? make her 4m tall i want to see how it looks". Page 3 marks: girth "15" ("girth 15 would be nice i think with a slightly larger head"); world "2"; screen "higher screen size"; boat at 1/6 "make camera higher this is too close"; residents at 1/4 "we gotta be way taller im thinking 2x the current height"; notes "make the current character model 2x the size its too small, we will remake things around the model once its proper size". Approved: bend, plaza 1/4, residents 1/6, shop 1/4 and 1/6, turnaround.

- 2026-11-26 (page 2): "the world scale and camera, the character looks too skinny and small, can we make them bigger and make the buildings and game assets bigger like plan with me". Picks: build "Show me 3 to pick" (0, +20, +40 girth); screen size "Show me both" (1/4 and 1/6 of the screen height); world "Decide after new shots" (1.75, 2.0); buildings and all assets scale with the world, furniture included.

- 2026-11-25: keep the body at 2.0 m and scale the world so it "feels bigger around her": more room than today's character has, not just a fit. A real world rescale.
- 2026-11-25: the head goes to about 4 heads tall later (waits on his head reference). Not this round.
- 2026-11-25: residents move onto the same body system later. Not this round.
- 2026-11-25: "i was thinking also to change camera height to default to closer to character maybe?"

## Next

1. Wait for David's marks on page 5 (audit items, pitch, distance, the joints question). The first build job after that is the body runtime (audit item 1).
2. (older) Wait for David's picks on page 2 (world factor, camera) and marks on pages 1 and 2 (coordinator relays). This lane does not redesign the body.
2. A real rescale follows the audit's recommendation once he picks a factor.

## Tools and gotchas

- In dev, no `?body` gives the BOY body (not today's character). `?body=old` gives today's character. `?body=girl` the girl.
- The body GLBs `art/characters/r15/out/r15_dl_*` are gitignored; copied from the `ds-body-models` worktree. Served by the dev-only `/api/lab/r15/[file]` route.
- `ModelBody` plays only Idle/Walk/Run by speed. It ignores `motion.pose` (sit, ride), so seats and the boat show it standing.
- Shots: `LANE=game/character-run withlock.sh devserver specs/evidence/character-run/run.sh <out> <session>...` (port 3491). Sessions in `shoot.mjs` SESSIONS. A free camera is set by wrapping `gl.render` (`window.__cam`), clips are the context video cut by ffmpeg. CDP screencast gave 3 frames headless; use recordVideo.
- Close-up heading: the body group heading is right (diag: facing, group yaw, Head bone all agree). 45 degrees looks like profile because of the head shape, not the camera.
- Teleporting today's character (?body=old) with a facing does not turn it at once; it often faces away. The dl body snaps.
- Museum has no door point; its low camera lands inside the building. The oracle and the `border` barriers sit in the unreleased area.
- `?world=f` is done as its visual equivalent: the player body scales by 1/f and the follow camera reach by cam/f; the world keeps its numbers. Not scaled: her speeds, jump, collision radius, fog, shadow and LOD distances. Residents and the boat scale with the world.
- Round 2 sessions: `r2-<tag>` (all six spots) and `r2b-<tag>` (shop and residents only), tags in `R2` in shoot.mjs. `doordiag` logs door mesh heights, `posdiag` where teleports land.
- The shop's door point is the foot of its porch steps; the doors stand behind it on the porch and the porch is not reachable by teleport.
- Girth builds: `withlock.sh blender Blender -b --factory-startup -P art/characters/r15/build_models.py -- all girth=20` then `cd web && node scripts/retarget-r15.mjs --rig ../art/characters/r15/out/r15_dl_<b>_g20.glb --out ../art/characters/r15/out/r15_dl_<b>_g20_walk.glb --only Idle,Walk,Run` (the same command rebuilds today's walk GLB byte for byte). Source models `art/characters/r15/models/` are untracked, copied from ds-body-models.
- The bodies are 15 rigid parts, each 100% on its own bone, so joints are doll-like steps at every girth; widening makes the steps bigger.
- Round 4 page: https://claude.ai/artifact/N14bN6froiuUceRaZEbYfv (`specs/evidence/character-run/page-4/`). Measured her height 2.065 m (world 1) and 4.128 m (world 0.5).
- Round 4: `build_models.py girth=15 head=1.15` (head scaled about the neck joint; girl 2.066 m) -> `r15_dl_<b>_g15_h115[_walk].glb`; dev `?girth=15&head=1.15`. 4 m is `?world=0.5`. Camera tilt for round 4 shots: orbit pitch 0.80 rad (45.8 deg; today 0.60). At that tilt and 1440x900: cam 0.45 = 1/3 of the screen height, cam 0.56 = 1/4. Measured prop heights (raycast down): plaza lamp 2.67 m, fruit tree 2.89 m, bench seat about 0.47 m, door leaves 2.38 m, today's character 1.38 m.
- Shoot steps added in round 5: `height` (precise skinned height and screen share), `view` (ground in view), `probe` (raycast down), `sprintShot`, `npcCam`; sessions can be `loose` (no player hooks: interiors). Interiors other than the cafe draw the old body and have no `__orbit`/`__move` hooks. The cafe has `__move` but no `__orbit`.
- Player collision is a 0.2 m radius column (`web/lib/game/movement/sim.ts:175`), not tied to the body.
- node_modules cloned (`cp -cR`) from the fish-list worktree (same lockfile); `web/.env.local` symlinked.
