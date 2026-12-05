# Lane: body-push (her 2 m body becomes the game's default, ready to merge)

Worktree `.claude/worktrees/body-push`, branch `game/body-push`, cut from `game/character-run` at 5d5d4b94e. Agent type
`uwotsi-lane`. Integration only: merges, gates, the switch prepared behind one flag (left off), a walkthrough with it on.

## Why (David, 2026-12-04)

"the body needs to be pushed soon when things are finallzied"

Body page 6 is fully approved (body-2m done). face-hair (hats round 4), movement (page 4) and movement-tech (page 3)
are still finishing rounds. This lane prepares the integration so the final merge is quick when they land. The
coordinator re-runs the merges when they do. **Don't merge to main and don't flip the flag: the switch needs David's go.**

## Status

- Merged (one commit each, conflicts and resolutions in the messages): origin/main d0fc558de, game/creator-v2
  38f9e5567, game/face-hair 0e5245e53, game/movement fcede429d then again d2ae64a73, game/movement-tech 0b79d97da.
- Fixes after the merges: the strafe lock's directional clip restored in `ClipRig.animate` (lost in the movement-tech
  merge), ReflectionScene's `ModelBody` without `walkSpeed`, the bigger boat's asset budget exception, the remote slide
  spray test (movement-tech changed fx.ts without it).
- The switch: `web/lib/game/character/herBody.ts` `HER_BODY_DEFAULT = false` (one line to flip), `playerBody()`,
  `bodyUrl()`; ModelBody's `DEV_BODY` and wharf's bigger boat read it. Test `herBody.test.ts`.
- Head after round 4: see the Round 4 section (ready to merge with the flag off). Head after round 2: see the Round 2 section. Gates (2026-12-04): tsc clean; eslint clean on the changed files (one warning from main: `KeyPeek` unused in
  app/lab/gui); full vitest alone 4004 tests, 10 failed before the fixes (strafe lock x2 from the merge, limbSmear x6
  fixed by movement d2ae64a73, fx slide test, boat budget), those 4 files pass after (46); herBody.test 3 pass. Main's
  3 RodAura failures are gone.
- perf:check, v2 only, her body on (a temporary commit with the flag on and her GLB in web/public, reset after; run
  under a load average of 12 to 13 with other lanes busy): v2 high median 7.10 ms (baseline 4.80, 2026-10-14), p95
  9.6, CPU 6.3, draws 418 (359), tris 771k (757k); v2 lite 4.40 ms (2.90), draws 326 (289). FAILED against the
  baseline and the budget (high 6.5 ms, lite 4 ms). Not attributed: the baseline is seven weeks old (main moved a lot)
  and the machine was busy; the draw-call rise (+59 high, +37 lite) is the solid part (her 15 rigid parts, the hair
  and their shadows, against the Puppet). Needs a baseline run of origin/main on a quiet machine before the switch.
- Walkthrough with the flag on: `specs/evidence/body-push/` (sheets), `stills/`, `clips/` (640 px H.264).

## At switch time (what must also be true)

Blockers (B) must be done before the flag flips; follow-ups (F) can come after.

1. (B) David's go. Then flip `HER_BODY_DEFAULT` to true.
2. (B) The other lanes landed and re-merged here: face-hair (hats round 4), movement (page 4), movement-tech (page 3).
   Re-run the five merges in the same order; the conflict notes in the merge commits say how each file was resolved.
3. (B) Her clip file shipped: rebuild `art/characters/r15/out/r15_dl_girl_g15_h115_clips.glb` from the final merged
   `studio/her` and `studio/creator` (README "Her clip file": retarget, then roblox-anim her at hip 2.95, creator at
   2.93), then copy to `web/public/assets/characters/r15/` and `node scripts/pack-glbs.mjs` it. Today: 97 clips,
   2.58 MB, packed 2.53 MB (0.88 MB brotli on the wire; meshopt barely shrinks it). `budget.ts` needs a category or an
   exception for `characters/r15/` (the shipped-GLB budget test reads web/public). Only the girl build ships (everyone
   gets her; the look has no body type).
4. (B) Remote players: `RemoteAvatar` draws today's Puppet (`Character`), so everyone else sees you at 1.36 m while you
   see yourself at 2.07 m. `ModelBody` is player-only (window hooks, the shared forage `palm`, `DEV_HELD`), so remotes
   need a remote-safe ModelBody, the same clip set over the wire, and nameplate heights for her.
5. (B) The camera (David's own condition with the body, row 346: "change the camera to be higher up"; body-2m phase 4,
   not built): the follow camera still looks at feet + 0.7 (`IslandAtmosphere.tsx`), zoom 0.6 to 1.6, pitch up to
   0.82, all sized for 1.36 m.
6. (B) Clothes: HerDress draws skin, the painted face and the hair only. Tops, bottoms, one-pieces and shoes in the
   look are not drawn on her, so members' bought clothes vanish from their body. face-hair's deletion and remodel of
   the clothes has not started (it waits for hats page 3 approval); the old clothes are not deleted on any branch yet.
   David decides: ship bare (clothes later) or wait for the remodel.
7. (B, David to confirm) The applicant island keeps today's body (`playerBody()` returns null under
   `/student/apply`): recruitment is live and its own surface.
8. (F, David's call) Residents stay on today's Puppet at 1.36 m next to her 2.07 m (body-2m phase 7, not started).
9. (F) Studio sync pending for 3 lanes (body-2m HerTools rounds 4 and 5, movement HerLoco and HerRaiden,
   movement-tech MovementTech): the game reads the repo's clip file, so the switch doesn't wait on it, but Studio must
   match before anyone edits clips there again.
10. (F) The creator uses her (ReflectionScene follows `DEV_BODY`). Its option tiles still show today's heads
    (creator-v2 known issue), and the wardrobe and fitting room previews (`CreatorStage`) draw today's body.
11. (F) The tutorial and the arrival: the player is `PlayerAvatar` (her), Bram is today's body; the crossing and the
    landing shots were framed by creator-v2 on her (see the walkthrough for what they look like with the flag on).
12. (Done) The collision column: hers is 0.26 (`MODEL_BODY_RADIUS`, audit a10) against today's 0.2, applied with her
    body in `PlayerAvatar`. Interior doors and seats: body-2m phase 6 (buildings) is a survey not yet done (F).
13. (F) Her own speech bubble sits at today's height (`SpeechBubbles` uses `CHARACTER_HEIGHT` for you).
14. (F) Dev hooks that run in production with her body: `?bodyheld=`, `?bodyleaf=`, `window.__body`, `__bodyClip`
    (ModelBody), cheap but should be dev-gated.
15. (F) Clips still stand-ins (retargeted from today's body): emotes, dances, legacy combat (body-2m groups 4, 5, 8).
    The ruins (combat) and volleyball use her body through `PlayerAvatar` with those stand-ins.

## Walkthrough bugs (flag on, dev, 2026-12-04)

1. She wears nothing but skin in every scene (blocker 6): the look's tops, bottoms and shoes are not drawn on her; the
   creator still offers those categories.
2. The sprint and dash smear frame: `LimbSmear` hides her limbs and ghosts her torso, but the head and the HerDress hair
   stay opaque, so for that frame a head of hair floats over the white streak (`sprint-zoom.jpg`, first frame). The
   smear was built before she had hair (movement lane to judge).
3. The smear's ghost torso material is a clone of HerDress's skin taken at construction; a later `setLook` changes the
   skin colour but not the ghost, so the ghosted torso flashes the default skin (code reading; one frame a swap).
4. Residents and Bram are 1.36 m beside her 2.07 m (cafe, HQ, the tutorial dock): she stands half again their height.
5. The follow camera frames her small and far at spawn and in play (the camera is still today's: blocker 5).
6. The arrival's landing shot (25 s) has a body filling the left third of the frame, the camera right behind a head on
   the boat (`stills/arrival-crossing-25.jpg`); check the framing with creator-v2.
7. Dash into the sprint: the trace shows the Walk clip for about 0.2 s at the dash press (Jog 3.2 m/s, then Walk at 2.1
   to 1.6, then Run at 17.7); a stumble to look for in `clips/bp-dash-sprint.mp4`.
8. Not a body bug: `/lab/interior?room=wharf` opens the oracle room (the lab's room list changed).
Seen working: walk, Shift jog with RunStart and RunStopL/R, the strafe lock (StrafeL/R, StrafeJogR), the slide
(SlideIn, Slide, SlideUp), the jump (Air), dig chain with the shovel, a full pier cast (cast, bite, reel, catch card),
the reflection creator on her, the crossing on the bigger boat, the cafe and HQ interiors.

## Round 2 (2026-12-04, coordinator's list: blockers and bugs that need no decision, the camera choice for David)

1. Remote players on her body (blocker 4): done, ade67d1e0. `herBody.ts remoteBody()` (her body with the switch, not on
   the applicant island; dev `?body=girl|boy`), `ModelBody remote` (no window hooks, dev held tool, forage palm or
   fishing rig; everything else was per instance already), `RemoteAvatar` draws it, the hit capsule, name plates
   (`REMOTE_HEIGHT`) and your own speech bubble at her height. Checked with `?bots=3&body=girl` (loopback bots): 4 of
   her bodies in the scene, the remotes at Full and Reduced, walking, hopping (Air) and idling. Remotes have no
   `heading`, `strafe` or `sprint` on the wire, so a strafing remote shows the forward gaits and no RunStart (as today).
2. Smear (bugs 2, 3): done, cda9cac2c. For lanes movement and movement-tech (they own limbSmear.ts): the smear frame now
   ghosts `Head_Geo` and every mesh on the `Head` bone (HerDress's hair) with the torso; the ghosts carry their
   material's shader hooks and uniforms by reference and take its colour each smear frame (the setLook skin). No
   change to the flipbook or the API. A ghost compiles its program on first use (as the torso's did).
3. Dash into the sprint (bug 7): not a game bug. The round 1 trace came from the shoot's `keys` step, which lets go of
   every key between presses (`["d+Shift", 700], ["d+Shift+q", 80]`): she slowed to a walk in the gap. With the keys
   held through the press (session `r2-dash`), the trace goes Jog 3.2 m/s straight to Run 17.9 at the press. The
   Walk before it is her turn-and-start from standing (0.3 to 3.1 m/s). No code change; the `bp-sprint` and `mv5-*`
   sessions still use the gapped keys.
4. The arrival's landing shot (bug 6): done, cefdc4f12. The head in the left third was hers, seated 2.5 m in front of
   the wharf shot's camera at its height. `crossing.ts HER_CROSSING_FRAMES` (used by ArrivalWorld with her body, the
   bigger boat): the wharf camera 0.6 m higher, aim unchanged; today's body keeps `CROSSING_FRAMES`. Her head went from
   screen (0.12, 0.56) to (0.15, 0.71) at the landing (`r2/arrival-wharf-before.jpg`, `-after.jpg`).
5. Perf baseline: half done. origin/main 62a1580f3 on a quiet machine (load 4.4 to 4.8, 08:06): passed. v2 high 5.10 ms
   (p95 7.40, CPU 4.40, draws 382, tris 763k), v2 lite 3.10 ms (draws 301), cafe high 1.80 (137), cafe lite 1.20 (105),
   ruins-summoner high 2.90 (312), lite 1.80 (160). Her run (body-push df4a6710d + the flag) HUNG for 5 hours in the
   bench and was killed, no numbers: the measurement build rewrites `process.env.NODE_ENV` in lib/game to
   "development", so `herBody.ts bodyUrl()` asked the dev route `/api/lab/r15`, which stays gated (404) in a
   production server, and `perf-bench.mjs` (line 58) waits for loads to go quiet with no limit. Rerun with the temporary
   flag commit also pointing `bodyUrl()` at `/assets/characters/r15/` (her GLB copied there), back to back with main.
   The temp commit, the GLB copy and web/.next were all removed; the stale devserver lock (mine) was released.
6. Camera presets: dev `?campreset=a|b|c` (6201f3755, `devWorldScale.ts CAM_PRESETS`: the follow camera's look
   height `DEV_AIM`, the tilt and its band, the distance, the zoom band; the rooms' `ROOM_CAM`). A today (0.7 m look,
   tilt 0.60, zoom 0.6 to 1.6), B (1.05 m, 0.70, x0.75, zoom 0.42 to 2.0), C (1.05 m, 0.80, x0.56, zoom 0.5 to 2.6);
   her share at spawn 0.16, 0.19, 0.22. Page https://claude.ai/artifact/VaJdkYYC5j3nuUbsVi2KNi (db `approvals`: doc
   `camera` d = a|b|c and a note, `preset-a|b|c` notes; `status/done`), built from `camera-page/` (build.py,
   template.html, shots/, contact-sheet.jpg). David picked A, tweaked: `CAM_PRESETS.her` (aim 0.7, tilt 0.557 rad,
   cam 0.95, zoom 0.6 to 1.6 of it: 7.5 to 19.9 m), taken by `CAM_PRESET` whenever `playerBody()` is set (production
   once HER_BODY_DEFAULT is on; dev `?body=`, and the dev default's boy build too); `?campreset=` still overrides. The
   rooms get it 5% closer at their own tilt. A vs tweaked A stills: `camera-page/a-vs-her/`. At switch time b, c and
   the `?campreset=` switch can be deleted; `her` then becomes the only preset (or plain constants).

## Round 3 (2026-12-04): the two approved movement lanes merged

- 9c5c54f27 merges game/movement 6fe369efd: limbSmear.ts and its test are movement's (my cda9cac2c ghosts removed on
  purpose: torso, head and hair solid on the smear frame; the full smear on every swap; `update(dt, weight, phase?)`,
  `LimbSmear.stage`, `ClipRig.phaseOf`). ModelBody keeps body-push's structure with movement's frame changes ported
  (`__bodyRoot`, `rig.phaseOf("Run")`, `__smearLog`); gaits 1.92 / 5.65 and BASE_JUMP_HEIGHT / HANG came in clean.
- a159dde98 merges game/movement-tech c6d6089bb, no conflicts (the slide FX and scrape sound, strafe arms, back).
  movement-tech has no limbSmear changes of its own to port.
- Her clip file rebuilt from the merged `studio/her` and `studio/creator` (README order; gitignored, this worktree).
- Gates: full tsc clean; eslint clean on the 9 changed TS files; vitest lib/game/character, components/game/character,
  lib/game/movement and the 3 audio tests: 26 files, 453 tests.
- In-game check (?body=girl, headless): walk, jog start and stop, the held sprint, sprint into the slide, the lock-on
  strafe, walk back and jog back, the running jump: `r3/movement-check-sheet.jpg`, `r3/movement-check.mp4`. Clips seen
  in the traces: Walk, Jog, Run, RunStopL/R, SlideIn/Slide/SlideUp, StrafeL/R, StrafeJogR, WalkBack, JogBack, Air.
  The smear in play (`r3-smear`, movement's `__smearLog`): pre at Run frame 8.79, full at 9.82 (spec: 1 frame before
  the 10.75 peak). Recorded video and screenshots are too slow to catch the 40 ms frame.

## Round 4 (2026-12-04): prepped to merge ("all things approved should be preped to merge")

- origin/main is still 62a1580f3 (already in): nothing to merge. Clothes (game/clothes) on hold, not merged.
- The previous agent's uncommitted flag-off work kept as [wip] e13b416bc, finished in f79f9f5c0.
- Gates at f79f9f5c0: full tsc clean; eslint clean on all 72 TS/TSX files changed against main; full vitest alone
  (heavy lock) 428 files, 4014 passed, 0 failed.
- Flag-off audit (what a player on today's body would notice with HER_BODY_DEFAULT off), every item gated or kept:
  - Gated in f79f9f5c0 (movement-tech's brief: "wire them to her body only, today's body unchanged"): the strafe lock
    (Y, the touch Lock button, its controls row, combat's aim-hold strafe, the camera's yaw hold and lag); the slide's
    new juice (FOV kick 3 back to 1.5, the deeper squash, camera dip, puff on every slide, smoke trail, heel dust on
    stone, vb-dive and slide-scrape sounds; juice `slideTrail`/`slideBurst` take `her`, remotes by `remoteBody()`);
    the dash wisp hidden through a slide; face-hair's retired round and square glasses (look.ts `offered`, now off only
    once HER_BODY_DEFAULT is on: they render nothing on her face).
  - Gated by the [wip]: her fishing clips (Trophy raise, ReelLose lean), the net's second swing (NetDown), the cast's
    longer flight cap (0.75 s kept for today's body), the hold stand-in.
  - Already gated (checked): jump wind-up, double jump, landing shake, running take-off, gaits and radius
    (`MODEL_BODY_*` only on DEV_BODY; the sim's defaults are main's), the camera (CAM_PRESET null in production, room
    camera 8.4/7.2/0.7/1.2), the boat (small boat, hull rings identical), seats, HUD arc, nameplates, speech bubble,
    hit capsule, crossing frames, reflection creator, forage lift (palm.on), ClipRig on the Puppet (no Jog, RunStart or
    RunStop clips in the v6 GLB; `fadeK`, `strides`, `gaits` null: main's crossfades, tempo and resolveClip).
  - Kept on for everyone (approved, not body work): face-hair page 1's face atlas fix (face_set_305 eyes and mouths
    no longer cut off; atlas page 2 rebuilt, 512 webp 428 to 464 KB), creator-v2's phone layout (scene 46dvh to
    40dvh so two rows of tiles show). Coordinator to confirm.
  - Assets: no new fetch for today's body (boat.glb, leaf-glider-b.glb, sprint-smear.png, slide-scrape.ogg and her
    GLB load only with her body; SFX load on first play). Bundle: her modules (ModelBody, limbSmear, herDress,
    herHair, herFace) are static imports and ship to everyone, but no growth shows: all client JS of the measurement
    build, main 436f2e767 22.98 MB (7.50 MB gzip), body-push merged f337a5b30 22.86 MB (7.45 MB), pre-merge with the
    flag on 23.19 MB (7.59 MB); build-to-build noise is larger than the difference.
- origin/main moved during the round (another session fetched): 436f2e767 (moderation) merged in f337a5b30, no
  conflicts. Gates again at f337a5b30: tsc clean, eslint clean on the 72 changed files, full vitest alone 430 files,
  4091 passed, 0 failed.
- The coordinator merged game/treasure to main first: origin/main 363bd3d33 merged in 11e33e605. Conflicts in
  forageLift.ts (both added `hold`: treasure's float over the hole stays `hold`, her palm rest is now `rest`),
  VillageLife.tsx (imports of both; the palm rest stays in the pickup branch, treasure's dig and strike branch as
  is) and useWorldClips.ts (treasure's ACT_CLIP without dig and no swing on a dig click, inside netSwing). Gates at
  11e33e605: full tsc clean, eslint clean on the 72 changed files, vitest on character, movement, peaceful, forage,
  dig, the lab dig minigames, fx and fishing rig: 37 files, 492 passed. Not checked: her body (flag on) with
  treasure's dig strokes (`tsi:act` Dig at a click rate) against ClipRig's Dig chain (DigAgain, DigEnd).
- David's call via the coordinator: the face atlas fix and creator-v2's phone layout stay on for everyone (approved).
- Perf, back to back on one machine, measurement builds, 3 runs each, median (load average at the run in brackets).
  main = origin/main 436f2e767; her = body-push f79f9f5c0 plus a temporary commit (flag on, `bodyUrl()` at
  `/assets/characters/r15/`, her packed clip GLB 2.53 MB in web/public), removed after (reset to f79f9f5c0, the GLB
  gone from web/public, web/.next deleted). Every run under `timeout`.

  | Scene | Tier | Frame ms main / her | p95 ms | CPU ms | Draw calls | Triangles |
  |---|---|---|---|---|---|---|
  | v2 (24 bots) | high | 6.00 / 7.60 (+27%) | 8.5 / 10.1 | 5.3 / 6.7 | 386 / 682 (+77%) | 764k / 900k |
  | v2 (24 bots) | lite | 3.60 / 4.90 (+36%) | 6.0 / 7.4 | 3.3 / 4.5 | 306 / 546 (+78%) | 573k / 687k |
  | cafe | high | 1.50 / 1.90 | 3.6 / 4.1 | 1.0 / 1.4 | 141 / 193 (+37%) | 72k / 89k |
  | cafe | lite | 1.30 / 1.40 | 3.0 / 3.4 | 0.9 / 1.1 | 109 / 161 (+48%) | 70k / 87k |
  | ruins-summoner | high | 3.50 / 3.50 | 5.0 / 5.1 | 2.8 / 2.8 | 315 / 341 (+8%) | 236k / 231k |
  | ruins-summoner | lite | 2.10 / 2.10 | 3.7 / 3.7 | 1.6 / 1.7 | 161 / 171 (+6%) | 170k / 165k |

  Loads: main v2 4.8, cafe and ruins 6.4 to 7.2; her v2 5.0 to 5.1, cafe and ruins 5.4 to 6.1. Spread 0 to 23%.
  Budget (budget.ts SCENE_BUDGET): her v2 high 7.60 and lite 4.90 are over (6.5 and 4 ms); main passes. The cost is
  the draws: v2 has 24 bots and round 2 draws remotes on her body (her 15 rigid parts, hair and their shadows per
  body), +296 draws high. The player alone is the ruins row (+26 draws, no frame change). Before the switch: batch or
  merge her parts (one skinned mesh, or instanced parts) or LOD remotes on her body; the switch fails perf:check as is.

## David's decisions

- 2026-12-04 (camera page https://claude.ai/artifact/VaJdkYYC5j3nuUbsVi2KNi, via the coordinator): picked A, "a but
  very very slightly closer and angle it more forwards a lil bit". Built as `CAM_PRESETS.her` (80116232d): 5% closer,
  2.5 deg flatter, the zoom band proportional; her body's default camera, behind HER_BODY_DEFAULT (still off).
- 2026-12-04: "the body needs to be pushed soon when things are finallzied"

## Next

1. The coordinator merges game/body-push to main (flag off). Then the remaining switch blockers: her body's draw
   calls (Round 4 perf: over budget on v2 with 24 remotes on her), her clip file shipped (budget category for
   `characters/r15/`), clothes (on hold), the applicant island, David's go.

## Tools and gotchas

- Round 2: `specs/evidence/body-push/run.sh <script> <args>` runs any node script against a dev server on 3491 (under
  `withlock.sh devserver`); `crossing-r2.mjs` samples the crossing's wharf shot; shoot.mjs sessions `r2-bots`,
  `r2-dash`, `cam-{a,b,c}-{spawn,plaza,pier,cafe}` and a `log` step. A signed-out load rolls a random look: seed
  `tsi.look.v1` = "{}" (the default look) to compare shots. The `keys` step lets go of every key between presses.
- perf runs (round 4): `SKIP_BUILD=1 KEEP_BUILD=1 SCENES=v2 RUNS=3 TOLERANCE=10 withlock.sh devserver timeout 480 node
  ../specs/perf/perf-check.mjs` after `withlock.sh heavy sh specs/perf/measure-build.sh` (TOLERANCE=10 skips the
  re-runs against the old baseline.json; compare against a main build made the same way). Kill a leftover server by
  `lsof -ti tcp:3158` if a timeout fires. `git checkout origin/main` uses the shared remote refs: fetch first, they
  can move under you.
- perf with her body: `bodyUrl()` takes the dev route under the measurement build (it rewrites NODE_ENV); point it at
  the public path in the temporary commit too, or the bench waits forever.

- Lane files read: `specs/lanes/body-2m.md` (phase 8), and in their worktrees face-hair, movement, movement-tech;
  creator-v2's from its branch.
- Her GLBs (`art/characters/r15/out/r15_dl_*`) are gitignored, served by the dev-only `/api/lab/r15` route; this
  worktree's copies: the base GLB, FBX and walk cloned from movement-tech's `out/`, the clip file rebuilt here.
- `ModelBody`'s dev default is still the boy build (`?body=girl` for her) while the flag is off; with it on, the girl.
- perf: `specs/perf/measure-build.sh` rewrites every `process.env.NODE_ENV` in components/game and lib/game to
  "development" and refuses dirty gated files, so a bench with her on needs the flag committed (a temporary commit,
  reset after) and her GLB served from web/public (the dev route 404s in a production server).
- Walkthrough sessions `bp-*` in `specs/evidence/character-run/shoot.mjs` (the movement, tool and fishing sessions
  without `body=girl`, `flagOn()`); the arrival crossing is creator-v2's `crossing.mjs` without `body=girl`.
