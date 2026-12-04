# Lane: body-2m (the 2 m player body, and everything remodelled around her)

Worktree `.claude/worktrees/character-run`, branch `game/character-run`. Agent type `uwotsi-lane`. Run the rounds through `/delegate` (DeepSeek workers) where the work is mechanical. Studio, Blender and visual judgment stay with you.

Locks (use `/Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh`):
- `devserver` for the dev server;
- `heavy` for builds;
- `blender` for Blender;
- Roblox Studio is used by one agent at a time: ask the coordinator before driving it.

## Decisions (ledger rows 346, 347; David 2026-11-26)

- **Body:** "i lied keep it at 2m just remodel things around me and change the camera to be higher up".
  - David's own model, girth 15, head 1.15x (a stand-in until his head reference). About 2.07 m.
  - R15, 15 rigid parts. **Keep the jointed look** (page 5 joints card: "B is fine"): no skinned conversion.
- **World:** not rescaled. Things sized for the old 1.36 m character get remodelled around her.
- **Audit:** all 16 items in `specs/character-2m-audit.md` are approved, with two notes:
  - boat: "bigger boat";
  - seats: "buildings need to be remodeled".
- **Camera** (page 5):
  - "i want camera to be freely moving and zoom in zoom out kinda thing like in roblox";
  - "user can freely move camera".
  - This extends the existing orbit camera (row 277, `specs/camera-orbit.md`): a free, smooth zoom over a wide range and a free pitch band, Roblox-style.
  - The default view sits higher than today's (David: "change the camera to be higher up"). Pages 4 and 5 tested a pitch of 0.70 to 0.90 rad.
- **Held fish:** they scale with body height already (fish-list round 4). Pass her height in.
- **Rods:** they have a per-rod in-game scale (rod-touchup round 3). Tools grow 1.3 to 1.5x for her (audit item 4).
- **Animations:** authored in Roblox Studio (standing rule), and come back through `web/scripts/roblox-anim.mjs`.
  - The Studio kit lives on branch `ds/roblox-kit`. Its `art/roblox/kit/FishingAnims.luau` and `README.md` record that our bodies chain the arms and head through Spine, Chest and the clavicles.
  - Fishing body clips exist there already (cast, hold, bite, reel, catch, trophy). David hasn't approved them yet.

## Phases (each a reviewable milestone with its own page)

1. **Body runtime** (audit a1, a5): the model body plays everything today's body does.
   - A hand socket for held tools.
   - Sit, study, sleep, warm-up and dance poses, and the one-shot clips.
   - The glider leaf.
   - Drawn in every interior and scene.
   - Clips are made in Studio where they don't exist yet. Retarget existing clips only as stand-ins, and mark them.
   - It all stays behind the dev `?body=` switch until phase 6 switches the default.
2. **Numbers** (a6 seat lifts, a7 rail, a8 counters, a9 stamina arc, a10 collision column, a13 reach, a14 talk radii, a15 stairs, a16 doors): sized from her measured body.
3. **Tools in hand** (a4): the rod, net, shovel, pickaxe, line and bobber held in her hand at 1.3 to 1.5x, with fishing working on the pier.
4. **Camera:** the free Roblox-style orbit and zoom.
   - A smooth scroll and pinch zoom from close over the shoulder to a wide overview.
   - A wide pitch band.
   - A higher default view.
   - The fishing camera v4 (`web/lib/game/reelCam.ts`, branch `ds/reel-cam`) re-framed for her, if that branch merges first.
5. **The boat** (a2): the bigger boat model moved to creator-v2 (coordinator 2026-11-28, from David's wardrobe marks: he asked for it in the creator scene). This lane keeps her seat and ride and the wharf trip re-framed, once their boat lands.
6. **Buildings** (a6 note): survey which buildings and interiors read wrong around her, and propose the remodel list with stills on a page *before* remodelling. Then remodel what David approves.
7. **Residents** (a3): move them onto her body system, refitting hair and outfits.
   - **Dressing the player moved to creator-v2** (coordinator 2026-11-28, from David's wardrobe marks): her face, hair and tops are theirs. This lane keeps the residents' refit and reuses their module when it gets here: `web/lib/game/character/dressHer.ts` (the face painted on her own head, tops skinned to her bones). creator-v2 may ask for a hook point in `ModelBody`; the coordinator passes on the exact change. (This replaces the 2026-11-28 morning note that gave this lane the "dress her" API.)
8. **The switch:** her body becomes the player's default body (off the dev switch). This needs David's go.
9. **Glider and campfire** (a11, a12).

## Status

- **Page 6 round 5 on review** (2026-12-04): same URL, https://claude.ai/artifact/WzzzMBZhZzmXTB9XhNr4sP (version 5;
  `specs/evidence/body-2m/page-6/spec-r5.json` (untracked), sheets in `page-6/r5/` (`sheet-look.jpg`: the look pose
  rendered from the clip file front, side, 3/4, before over after, a dashed line where her head points;
  `sheet-game.jpg`: in game, before 3/4 then after 3/4, front, side; `sheet-hands-5.jpg` both stacked, the card's
  image), clips `page/clips/pg65-Pickup-c`, `pg65-Forage-c`; card hands-5 first, then shovel-4, pickaxe-4 (now marked
  approved), net-3, cast-2, tag-trophy-2, catch, after, tools carried as approved). Coordinator QA'd the stills and
  passed hands-5 before publishing. Pickup and Forage only (`art/roblox/kit/HerTools.luau`, the look keys). Every other
  card on page 6 is approved, so hands-5 is the last item before the body is ready to push.
  - In game (shoot `head`, 1500 to 1900 / 1630 to 1960 ms after the act): Pickup mean 0.32 deg/s (max 5.1), Forage
    mean 0.10 (max 0.2).
  - The palm lower and a little further out: `PALM` (0.3, -0.55, -2.0) -> (0.3, -0.9, -2.2) standing-root studs (world
    0.35 studs lower, about 12 cm; IK reaches it exactly).
  - The head aimed at it (`gaze(lean, at, ease)`): from the head's middle (`HEAD_C`, the Head joint's frame) to the
    palm, turned all the way round to it, its pitch eased to `EASE` 0.8 of the way down (her eyes take the rest), no
    roll; solved once from the kneel, so all five look keys hold the same head. Measured on the clip file at the look
    (`scratchpad measure.mjs`): head pitch in the world -49.7 -> -39.7 deg, roll -6.2 -> 0.0, yaw -4.3 -> -10.9 (the palm
    is at -11.3), the gaze off the palm 15.3 -> 10.0 deg (pitch only), the neck bowed 26 -> 16.5 deg off her chest.
    Head turn over the held look (clip file, t0+0.06 to t1-0.06): Pickup mean 0.69 deg/s, Forage 1.11 (before 0.57,
    1.01; maxes at the edges 7.7, 12.1). her-pops: Pickup 14, Forage 18 deg/frame (RightHand, into the bag).
  - Clip sums (`export.sh`): Pickup 88 keys 1320 poses 2690.427024, Forage 88 keys 1320 poses 2697.185463. HerTools
    hash 445467596 (was 477574092).
  - **Studio sync pending (rounds 4 and 5 together).** tethos-kit is not connected (no Studio instance); this lane has
    the first slot when it is back. Steps: set `ReplicatedStorage.HerTools` to the repo's `art/roblox/kit/HerTools.luau`
    (hash 445467596, `(a*31+byte) % 1000000007` over the source; payload `zstd -19 -q -c HerTools.luau | base64`,
    decoded with `EncodingService:DecompressBuffer`, hash checked before setting `Source`), rebuild Dig, DigAgain,
    DigEnd, Strike, StrikeAgain, StrikeEnd, Pickup, Forage into `RBX_ANIMSAVES.Her2m` only (fresh clones of the
    modules in a temp folder), compare each clip's sum with these, save, hand back the place version and the hashes.
    Expected `--SUM`: Dig 163/2445 5381.297151, DigAgain 163/2445 5206.037782, DigEnd 55/825 1954.539485, Strike
    121/1815 4161.182495, StrikeAgain 121/1815 3904.536005, StrikeEnd 52/780 1915.683445, Pickup 88/1320 2690.427024,
    Forage 88/1320 2697.185463. Last saved place version 44 (round 3); it was at 45 when round 4 was handed off.
- **Page 6 round 4 on review** (2026-11-29): same URL, https://claude.ai/artifact/WzzzMBZhZzmXTB9XhNr4sP (version 4;
  `specs/evidence/body-2m/page-6/spec-r4.json` (untracked), sheets and stills in `page-6/r4/`, clips `page/clips/pg64-*`;
  cards shovel-4, pickaxe-4, hands-4, with net-3, cast-2, tag-trophy-2, catch, after, tools carried as approved).
  Coordinator QA'd the sheets before publishing. Code at ff88bed72 (and the lane-file commit after it).
  - **Studio sync pending.** No Studio was connected (list_roblox_studios empty); the coordinator gives this lane the
    first slot when tethos-kit is back (place version 45 at the time). To do: set `ReplicatedStorage.HerTools` to the
    repo's `art/roblox/kit/HerTools.luau` (hash 477574092, `(a*31+byte) % 1000000007` over the source; zstd+base64
    payload made with `zstd -19 -q -c HerTools.luau | base64`), rebuild Dig, DigAgain, DigEnd, Strike, StrikeAgain,
    StrikeEnd, Pickup, Forage into `RBX_ANIMSAVES.Her2m` only (fresh clones of the modules), compare the sums with
    `export.sh`'s (`--SUM` lines), save, and hand back the version and the hashes.
  - **Chains** (round 3 marks): every work clip ends in her working stance and the chain clips start there.
    `HerTools.track(list, from)` may start and end on beats (no raw pose) and takes the hand memo the previous clip
    ended with (returned second), so the joins are exact; a beat's opts `fresh` solves the left fist with no memo
    (Strike's contact), so a strike off the shoulder and one from the stance end alike. DIG_REST (blade low ahead of her
    left foot), STRIKE_REST (pick held low over the rock). DigAgain/StrikeAgain reuse the work beats from the set (0.72)
    and the charge (0.38) on, so the contact lands at the same 1.092 s / 0.874 s; DigEnd 0.8 s, StrikeEnd 0.75 s.
    `ClipRig` `CHAINS` (her body only, when the rig has the clips): a repeat asked mid-work is queued and plays when the
    work clip reaches its end; with none queued the End clip plays (on the move: straight into the walk with the hold);
    a repeat asked in the End clip's first `CHAIN_CATCH` 0.2 s goes back to work. Catalogue (both copies) and
    `clips.ts` (type, FAMILY, FADES 0.03 at the joins) have the four clips. Seams (her-pops --seam) all 0.0 deg. In game
    (shoot `watch`, deg per 1/60 s): dig chain max 28 (the walk-in), strike chain 64 to 69 only at the contacts.
    Queued repeats: VillageLife times a contact from the tap, so a repeat queued mid-dig lands its world contact early
    (the same node can't be acted on twice, so it only matters for a second node within reach).
  - **Head still** (Pickup, Forage): the chest and head keyed the same from the palm's arrival to its leaving for the
    bag (`looking(t0, t1)`: five keys, flat between t0+0.06 and t1-0.06), so the smooth curve is flat. Head turn over
    the look: clip file mean 0.4 deg/s (max 5.2 at the edges), in game Pickup mean 0.42 max 5.0, Forage mean 0.38 max 2.9
    (was mean 67, max 114). Forage's sniff at her nose taken out. Runtime follow-through springs were not needed.
  - Worker rounds: 1 /delegate round (game wiring, tests, shoot sessions), brain-reviewed and approved first round;
    DeepSeek cost not reported by ds-worker.
- **Page 6 round 3 on review** (2026-11-29): same URL, https://claude.ai/artifact/WzzzMBZhZzmXTB9XhNr4sP (version 3;
  `specs/evidence/body-2m/page-6/spec-r3.json` (untracked), stills and sheets in `page-6/r3/`, clips `page/clips/pg63-*`;
  cards shovel-3, pickaxe-3, net-3, hands-3, with cast-2, tag-trophy-2, catch, after, tools carried as approved).
  Coordinator QA'd the stills and sheets before publishing. Studio saved as place version 44 (HerTools 874857663; HerRig
  190495405, HerIK 488297982, HerFish 491405750, BodyAnims 436870153 and the movement lane's HerLoco 484666174
  untouched; Her2m 39 clips: Net, Pickup, Forage replaced, NetDown added, sums match the local export).
  - **Stringing** (shovel and pickaxe, approved with "make sure stringing the animation looks good"): the clips already
    joined exactly (Dig to Dig, Strike to Strike 0.1 deg); the fault was in `ClipRig`. The tool carry (HoldShoulder,
    HoldTool) was a slerp laid over the mixed pose with its own fast fade, so during the crossfade into or out of a tool
    one-shot the arm dipped about 45 deg toward the idle's hanging arm; and a tap mid-clip `reset()` the same action
    (a 60 deg jump). Now, on her body (`fadeK` set), `holdMixed` lays the hold per clip in the mix (each clip at its
    crossfade weight: a HOLD_OVER clip with the hold over its arm, a one-shot with its own arm), and a clip asked for
    while it still shows eases into a twin action (`clip.clone()`). Tests in `clipRig.test.ts` (they fail without it).
    In game (shoot `watch`, degrees per 1/60 s over three frames): dig chain max 28, net 31 at its snap, strike only at
    its deliberate swing (63 to 68; the clip's own 57).
  - **Net**: the sweep kept and retimed (wound out slowly 0 to 0.66 s, then about 590 deg/s through the bug, slowing
    into the follow-through); **NetDown** new (raised overhead slowly, cocked a breath at 0.68, slammed onto the ground
    at the same contact 0.864 s, pressed with a small wiggle, the same flip and look). Same length and contact as Net,
    so VillageLife's timing holds. **The game alternates them** (`useWorldClips` `netSwing`: Net, NetDown, Net ...) for
    every net swing (a bug, a whiff, a critter catch); chosen over random so the same swing never plays twice in a row.
    Today's body plays Net for NetDown (`STAND_IN`). The hoop meets the ground at the contact (lowest point 0.00 to
    0.15 studs over the floor while pressed).
  - **Pickup and Forage palm up**: `HerTools` `palmUp(at, fingers)` (the palm is the right hand's -X side; measured
    palm normal y 0.97 to 1.0 through 1.42 to 1.98 s); the supination goes into the forearm's roll about its own length
    (wrist twist 153 down to about 45 deg) and the hand is solved half way into line with the forearm. PALM at
    (0.3, -0.55, -2.0) standing-root studs. Forage: the flower on her palm at 1.55, the palm to her nose at 1.85.
  - **The find rests on her palm** (her body only): `forageLift` `palm` (ModelBody writes her right hand socket + 0.09
    every frame) and a Lift's `follow` and `hold`; VillageLife holds a pickup or pick there until `bodyBag` (2.25 s
    into the clip), then it shrinks into the bag and the card follows. Dev hook `window.__forage` (VillageLife) lists
    what can be gathered, for real pickups on film.
  - Worker rounds: 1 /delegate round (NetDown wiring and the palm lift), brain-reviewed; I mirrored the catalogue into
    `art/characters/character_catalog.json` (look.test needs both equal). DeepSeek cost not reported by ds-worker.
- **Page 6 round 2 on review** (2026-11-28): same URL, https://claude.ai/artifact/WzzzMBZhZzmXTB9XhNr4sP (version 2;
  `specs/evidence/body-2m/page-6/spec-r2.json` (untracked, like spec.json), stills in `page-6/r2/`, clips
  `page/clips/pg62-*`; cards shovel-2, pickaxe-2, net-2, hands-2, cast-2, tag-trophy-2, with the approved catch, after,
  tools carried). Coordinator QA'd the stills before publishing. Studio saved as place version 42 (HerIK 488297982,
  HerRig 190495405, HerFish 491405750, HerTools 635121555; BodyAnims 436870153 and the movement lane's HerLoco
  484666174 untouched; Her2m 38 clips, my nine clips' sums match the local export).
  - Tools face the right way: `HerRig.toolFace` (her-rig.mjs: model +Z per grip) and `HerIK.hold` `opts.face` (the
    roll about the handle set toward it, at most 9 deg a frame with a memo, so no spins). On her body the shovel,
    pickaxe and net keep one grip through their clips (`Character.tsx` `OWN_GRIP`); the pickaxe used to keep the carry
    grip in Strike, which pointed it backwards.
  - `HerTools` beats are now { t, B(..., tilt, z), grip, place, way (a direction), left, opts { pole, poleL, face, rf } };
    `shovelAt`/`pickAt` place the grip from the blade tip or point; `lead(dir)` makes the pick's point lead a swing.
    Carry, Dig (2.6 s, foot on the blade), Strike (1.9 s), Net (1.8 s, a sweep), Pickup and Forage (2.8 s, held out
    and looked at, into a bag at the right hip). `ModelBody` bodyLengths has those lengths.
  - Reel (lean back, pumping) and the new ReelLose (lean in, rod low, fast winding), braced legs by IK; the game picks
    ReelLose when the fish is outside the reel bar for 250 ms (`useWorldClips`, `live.inside`). ReelLose needs
    `USE_GRIPS` ROD_FISHING like Reel (it pointed the rod away without it).
  - Trophy: held at the chest first, raised when the card develops (`useCatchCard` dispatches `tsi:catch-reveal`;
    `FishingRig` eases the fish up over `RAISE_S` 0.5 s). Her cast reach is `(body / 1.36) * sqrt(gear)` (about 2x);
    `flightTime` capped at 1 s.
  - Checks: `web/scripts/her-tool.mjs <clip> <tool glb> <grip euler> [--fps --near --dump]` (a tool's clearance from
    her body parts per frame, ellipsoid fits; about 0.05 stud error), her-pops (all under 25 deg/frame except the
    pickaxe's deliberate swing at 57), her-fk (feet planted). Remaining contacts: forearms beside the fists on the handle;
    the net's end within 0.03 stud of her at the flip.
  - Worker rounds: 1 /delegate round (game wiring), brain-reviewed; DeepSeek cost not reported by ds-worker this round.
- **Page 6 on review** (2026-11-28): https://claude.ai/artifact/WzzzMBZhZzmXTB9XhNr4sP (`specs/evidence/body-2m/page-6/`,
  `spec.json`; cards shovel, pickaxe, net, hands, cast, catch, tag-trophy, after, tools). The page 3 to 5 redos in this
  lane's scope; movement handed over. Studio place version 34 (`RBX_ANIMSAVES.Her2m`, 37 clips; HerRig, HerIK, HerTools,
  HerFish and BodyAnims hashes and clip sums match the repo).
  - The catch card is the bottom card again (page 3 mark; `CatchBubble` reverted, the trophy keeps the fish floating
    over her head). Tools 1.7x (`HELD_GROW`), the leaf still 1.4x.
  - Tools placed, not posed (`HerTools.luau` with `HerIK.luau`): each beat gives the grip's place and the tool's end; her
    arms are two-bone IK (each bone set by its direction and hinge, so no flips overhead), the wrist turned to the most
    relaxed hand and kept near the last frame's, the left fist on the handle (`left` studs along it). `track()` carries
    the body numbers, the grip's place, the tool's angle round her sideways axis (a swing goes over the top) and the
    elbow poles on curves through the beats and re-solves every 1/60 s. Shovel and pickaxe carried over the shoulder
    (`HoldShoulder`, her body; today's body plays HoldTool). Dig: lift and aim, shove in, lever, lift the dirt, fling it
    left. Strike: a slow charge overhead, a fast swing over the top onto the rock. Net: two hands, wound up, swept down.
  - Pickup and Forage on her knees with a pause (1.9 s and 2.1 s on her body; `actTiming.bodyLengths` moves their
    contacts; the catalogue keeps today's lengths). Cheer and Sad authored (`HerFish.luau`); HoldUp presented lower.
  - Checks: `web/scripts/her-fk.mjs` (sockets, feet and a grip's tool direction from her clip file), `her-pops.mjs`
    (fastest bone turn per clip: anything over about 30 deg a frame outside a deliberate swing is a pop), the local
    `run.sh` with scratch Luau for each key's IK shortfall (`missRight`, `missLeft`, feet).
  - `BodyAnims`: keyed clips unwrapped to the nearest Euler form (the page 5 "glitching" hands), `steady` clips take no
    lag on any joint, `step` per clip.
- **Page 5 on review** (2026-11-28): https://claude.ai/artifact/YDptQ8A3znAN2HEY2rBv8i (`specs/evidence/body-2m/page-5/`; cards shovel, pickaxe, net, hands, rod). Holds and tools authored on her (`art/roblox/kit/HerTools.luau`): Dig, Net, Strike, Craft, Pickup, Forage, Shake, HoldFront, Eat; HoldRod filmed. Tool clips solve her right hand per beat to the stand-ins' hand at the same moment (USE_GRIPS stay valid); `steady` clips take no lag on the chain to the right hand (BodyAnims `STEADY`), the fishing one-shots too. Open: the net keeps the old sideways sweep (asked on the card); Craft and Eat filmed without the hammer and snack (the dev hook only holds tools). Studio place version 32, `RBX_ANIMSAVES.Her2m` 34 clips, hashes and sums match.
- **Page 4 on review** (2026-11-28): https://claude.ai/artifact/Svk9DiVX78ULbGKQkhx7hx (`specs/evidence/body-2m/page-4/`, `spec.json`; cards cast, catch, trophy, tag-trophy, after). Built without waiting for page 3's marks (coordinator); fold page 3 marks in when relayed.
  - Fishing authored on her (`art/roblox/kit/HerFish.luau`, merged into BodyAnims): FishHold, Reel (the left hand cranking), HoldRod, CastWindup (scrubbed), CastSwing, HookYank, Fish, HoldUp, and the new Trophy. Started from ds/roblox-kit FishingAnims, re-posed for her. The right hand is solved per key (`aim`) to the stand-in clips' hand orientation at the rod moments (targets read with `web/scripts/hand-aim.mjs`), so the rod points where the line, bobber and catch expect: checked on her rebuilt clip file (FishHold matches the target within the rod's bob). The local CFrame mock gained `Inverse`, `ToEulerAnglesXYZ` and the 12-number `new`.
  - Trophy wiring (worker-built in 1 /delegate round, reviewed; I fixed the catalogue's art copy and the `STAND_IN` doc placement): `isTrophy` (epic, legendary, divine) in `lib/game/fishing.ts`; `FishingState.trophy`; `useWorldClips` poses Trophy for a shown-off epic+ catch; `FishingRig` floats the fish over the head (`head` group minus 0.1, rocking, bobbing); `ClipRig` `STAND_IN` plays HoldUp for a body without Trophy; the catalogue (both copies) has Trophy; `MemberFishing` raises the tag (`TROPHY_TAG_ABOVE`, body + 1.15).
  - HoldTool's elbow 42 is synced to Studio. Studio saved as place version 30 (`RBX_ANIMSAVES.Her2m`: 25 clips, sums match the local export). Studio `video_capture` timed out this session (the Studio window isn't visible); everything was filmed in the game.
- **Page 3 on review** (2026-11-28): https://claude.ai/artifact/BSAjz5XdfPF3yErCWhR1mq (`specs/evidence/body-2m/page-3/`, `spec.json` builds it with mkpage.py; capabilities db and comments, marks in `approvals`; cards cycles, play, idle, studio, tools, tools-front, tag).
  - Her own body is in Studio: `art/characters/r15/export_studio_dl.py` -> `out/r15_dl_girl_g15_h115.fbx` (studs, hip 2.9546, 6.13 studs tall), uploaded as private Model asset 84560028669724, `Workspace.BodyClips.Her2m`. Her rest is an A (upper arms 23.5 deg out): arms hang at roll about -15.
  - Locomotion authored on her (`art/roblox/kit/HerLoco.luau`, merged into BodyAnims): Idle (4 s), Walk, Run (curve cycles, left foot at 0), Jump, Air (scrubbed), Fall, Land, LandHeavy (smooth keys), HoldTool. Root planted on the straighter leg (`planted`). `BodyAnims` gained curve clips (`fn`), smooth keys (Catmull-Rom, no stop per key), 1/30 s sampling for them, no leg lag in gaits, `lagK`, no tail on scrubbed clips. Saved as place version 22, `RBX_ANIMSAVES.Her2m` (16 clips), sums match the local export.
  - Turns: `ModelBody` leans her whole body into a curve (`tilt` spring on the root), the chest bank a little less.
  - Tools 1.54x (`HELD_GROW`), the leaf kept at 1.4x (`HeldGear` `leafScale`). HoldTool carries the forearm higher (elbow 42) so the shovel clears the ground.
  - Catch tag: worker-built in 1 /delegate round (brain-reviewed): `CatchCard` deleted, `CatchBubble` (reel.tsx) placed over the player every frame (`MemberFishing` `useOverPlayer`, `hudLive`, `projectCurved`). The lab GUI page shows it.
- **Page 2 on review** (2026-11-28): https://claude.ai/artifact/Mh1msWGESGNHTX9KyRRMNG (`specs/evidence/body-2m/page-2/page/`, capabilities db and comments, marks in its `approvals` collection; cards tools, pier, catch, motion, walk, glide, leaf, leaf-pick, numbers). Built with `~/Developer/claudebrain-tools/review-page/mkpage.py` from a spec (images as data URIs, clips in `page/clips`).
- Phase 3 done: everything in her hand is 1.4x (`HELD_GROW` in `ModelBody`, on her sockets: rods keep `ROD_SCALE` on top); `HeldGear` takes optional `body`, `gear`, `leafUrl` (today's body passes none). `FishingRig` sizes the bobber, its dangle, float, the "!" and the held catch from them. A full pier cast works on her (cast, bite, reel, reveal). Before and after in `page-2/before`, `page-2/after`.
- Motion: `ClipRig.fadeK` (her: 1.6) gives eased, longer crossfades from wherever the last blend was (`clipRig.test.ts`); `ModelBody` eases her root onto and off seats (`placeBody`, 0.6 s) and lays a follow-through spring on Chest and Head (`followThrough`). Studio clips re-keyed with follow-through lag and breath (`BodyAnims.resample`), Glide redone as a 4 s micro-movement loop. Studio place version 17. Studio released to creator-v2.
- Leaf B: `art/props-enemies/build_leaf_glider_b.py` -> `leaf-glider-b.glb` (418 tris, veins as a 256 px texture), sheet B (`specs/evidence/body-2m/leaf-ref/`). Worker-built in 3 /delegate rounds; I centred the blade over her fist (`C.x` 0). Her body only; `?bodyleafold=1` shows today's leaf scaled up.
- Phase 2: her collision column 0.26 (`MoveTuning.radius`, `MODEL_BODY_RADIUS`, sim test), the stamina arc on her height (`HudBars` `ARC_BODY`; not verified on screen: the onboarding tour hides the bars signed out). Seat lifts were phase 1. a7 rail and a8 counters wait for David's references; a13 throw and a14 radii (both optional, 1.2x) are asked on page 2.
- Main is red on its own: 3 `RodAura.test.ts` failures arrive with the rod-touchup merge (5221df56a), the same on a clean origin/main.

## Page 6 round 4 marks (David, 2026-12-04, relayed by the coordinator)

- shovel-4: approved.
- pickaxe-4: approved.
- hands-4 (redo): "keep the right hand holding the item a lil lower and the head to be more neutral and looking to the hand"
- Coordinator: lower the right hand that holds the item a little; make the head more neutral (less bowed and less
  tilted), its gaze still on the hand: aim the head at the palm, then ease the pitch and roll toward neutral. Keep the
  head still over the look, the palm up and the kneel. Stills of the look pose front, side and 3/4, before vs after,
  plus the in-game clips, to the coordinator before republishing page 6 at the same URL with hands-5, carrying the
  approved cards. Every other card on page 6 is approved: this is the last item before the body is ready to push.

## Page 6 round 3 marks (David, 2026-11-29, relayed by the coordinator)

- net-3: approved.
- shovel-3 (redo): "make string animation doesnt end on shoulder, shoulder should be when youre done, if youre shoveling you should continue to shovel"
- pickaxe-3 (redo): "same thing should keep striking and not put on shoulder between strike"
- hands-3 (redo): "when looking in hand keep head still and not shake"
- Coordinator: repeated digs or strikes stay in the working stance and go straight from one into the next; the tool
  goes back on the shoulder only when she's done (no more taps). Split each clip into a loopable work section and an
  end-to-shoulder section; a repeat tap plays the work section again, release plays the end. Seams checked with
  her-pops --seam; 3 digs and 3 strikes in game, then the put-away. Pickup and Forage: the head and neck hold still
  while she looks at the item in her palm (measure the head's angular speed over the hold, near zero), the idle sway
  back after the bag. Stills and sheets to the coordinator before publishing; republish page 6 at the same URL with
  shovel-4, pickaxe-4, hands-4, carrying the approved cards. Studio was at place version 45 (ask first).

## Page 6 round 2 marks (David, 2026-11-28, relayed by the coordinator)

- Approved: cast-2, tag-trophy-2 (and the earlier catch, after, tools).
- shovel-2: approved, "make sure stringing the animation looks good".
- pickaxe-2: approved, "make sure stringing the animation looks good".
- hands-2 (redo): "look at it palm up".
- net-2 (redo): "looks good, have a vericle one too, start slow and go fast".
- Coordinator: "stringing" is the chain (repeated digs or strikes, and the hand-off from walking into the dig and back
  out): seamless joins, checked with her-pops at the seams, shown as 3 digs and 3 strikes in game. Pickup: held palm up
  in front of her while she looks (Forage too); the rest of the pickup kept. Net: keep the sweep, add an overhead to
  ground swing, both slow in and fast through the catch; decide how the game picks between them. Republish page 6 at
  the same URL with shovel-3, pickaxe-3, hands-3, net-3, carrying the approved cards. Studio was at place version 43.

## Page 6 marks (David, 2026-11-28, relayed by the coordinator)

- Approved: after, catch, tools.
- cast (redo): "the body movement for reeling in should lean back more, and be more intense, like it would lean back, if losing line, it would lean forward and try to reel it back in"
- hands (redo): "when picking up, hand should hold infront of you, head turns, checks what is picked up then put in bag and stand up."
- net (redo): "slower less intense, look online for reference, should wave it across"
- pickaxe (redo): "pickaxe is backwards and goes through the head and body, the digging animation is still incorrect, look online for videos or things yuo can take as reference"
- shovel (redo): "shovel is backwards and goes through the head and body, the digging animation is still incorrect, look online for videos or things yuo can take as reference"
- tag-trophy (redo): "throwing the line should throw further and the line should fly a bit, the timing of raising the fish should be the same as card reveal, so it should be raised a bit later"
- Coordinator: look online for motion references for net, pickaxe and shovel (key poses and timings into this file with links; never commit third-party video or frames). Fix the grip orientation first (head away from her, blade into the ground), check no clipping through head or torso in any frame (her-pops, her-fk, per-frame clearance). Reel: lean back hard under tension, forward and reel to recover when losing line (check how the reel minigame exposes it). tag-trophy: longer cast with line flight, fish raise retimed to the card reveal. Send stills to the coordinator before publishing; publish as page 6 round 2 at the same URL with new ids (cast-2, hands-2, net-2, pickaxe-2, shovel-2, tag-trophy-2), carrying the approved ones. Studio: ask before taking it (place version 37 at hand-off), hand back with version and hash check.

## Motion references (page 6 round 2; reference only, no third-party video or frames in the repo)

- **Digging** (CMU Graphics Lab mocap, trials 80_05 "digging a hole" and 79_04 "digging", 60 fps, a mime with no
  tool: http://mocap.cs.cmu.edu/search.php?subjectnumber=80 and =79; measured with a scratch AMC reader). A cycle is
  2.4 to 2.8 s: the reach down 0.45 to 0.7 s (the trunk from about 25 to 65 deg forward, fast), the low phase 0.6 to
  0.9 s (push in and lever; the hands drift to the left side), the rise and toss 0.5 to 0.6 s (the hands from knee to
  head height, swinging across), a 0.3 to 0.5 s settle. Top hand high on the handle, the other low and ahead. The
  actors bend at the waist with straight knees; I added the knees and the foot push for weight.
- Shovel technique (safety and tool guides: https://www.thisoldhouse.com/gardening/digging-do-s-and-dont-s,
  https://www.fs.usda.gov/t-d/pubs/htmlpubs/htm05232810/page07.htm,
  https://safework.sa.gov.au/workplaces/hazardous-manual-tasks/hazardous-manual-tasks-in-construction/task-specific-guidance/shovelling):
  the blade set upright close in front, a foot on its top edge drives it in, the handle levered back over the thigh or
  hip, knees bent to lift, a short throw (under a metre) facing where it goes, no big twist.
- **Pickaxe** (https://engineerfix.com/what-is-a-pickaxe-and-how-do-you-use-one/, and the axe primer
  https://www.artofmanliness.com/articles/a-primer-on-the-ax-how-to-use-an-ax-safely-and-effectively/): feet
  shoulder-width, one a little ahead; the non-dominant hand at the end of the handle, the dominant nearer the head; the
  head raised over the (right) shoulder, not overhead; the head's own weight brings it down, arms extending, eyes on the
  spot, the top hand sliding down to meet the other. CMU 79_01 "chopping wood" is the nearest mocap.
- **Net** (sweep nets: https://en.wikipedia.org/wiki/Sweep_net,
  https://tpwd.texas.gov/education/resources/texas-junior-naturalists/bugs-bugs-bugs/using-a-sweep-net): swung side to
  side in a shallow arc (a figure eight over several strokes), the opening leading, then flipped over so the bag hangs
  over the rim and traps the catch.
- Built from these: Dig 2.6 s (off the shoulder 0.2 to 0.72, foot up 0.88, blade in at 1.09, lever 1.42, lift 1.68,
  toss 1.97 to 2.04, back on the shoulder 2.34); Strike 1.9 s (charge 0.2 to 0.8, swing 0.8 to 0.874, bounce, pry, up
  by 1.66); Net 1.8 s (wound right 0.36, across 0.58 to 1.08 through the bug at 0.864, flip 1.3, look 1.52); Pickup and
  Forage 2.8 s. `ModelBody` bodyLengths carries the lengths so the game's contacts land.

## Page 1 marks (David, 2026-11-28)

- Approved: poses, one-shots, hand sockets, interiors, stand-ins, the converter.
- **motion** (approved with a note): "pose choices are good but needs to be more fluid and natural, transition between movements should feed sooth". Smooth the blends between clips (crossfade times, easing, no snaps between poses) and loosen the poses with follow-through.
- **glide** (redo): "the posing and micro movements should make it feel more natural, the leaf needs to be bigger and remodeled". Redo the Glide clip in Studio with micro movements (sway, breathing, legs trailing, small corrections), and remodel the leaf bigger for her.
- In chat: "the fishing rod and tools need to be bigger in the avatars hand". Phase 3 comes first.

## Page 2 marks (David, 2026-11-28)

- Approved: glide, leaf, leaf-pick (card's approve value, check the card for which sheet), numbers (read the card for which optional 1.2x it covered).
- **tools** (redo): "even bigger by 10%". 1.4x becomes about 1.54x; the shovel scraped the ground at 1.5x, so fix its grip or hold rather than shrinking it.
- **pier** (approved with a note): "i want them to hold the fish up liek two arms up and the fish floats above kinda thing, maybe only for epic and up fish, and i want to reimagine the tag, maybe make it smaller and place it above the person and fish?". Use the Studio FishTrophy/FishCatch clips on `ds/roblox-kit` (`art/roblox/kit/FishingAnims.luau`: both arms up, fish held overhead) as the start. Two arms up with the fish floating above for epic and up; the catch tag is smaller, above her and the fish.
- **catch** (redo, no note): the catch reveal, redone with the pier note above.
- **motion** (redo): "better, animations could be smoother, run through roblox studio for all animations".
- **walk** (approved with a note): "looks good, slight refinement for turning and character doesnt have their hands up". Check the walk shot for what reads as the hands problem.
- In chat: "use roblox studio to start making proper body movement and animations".

## Page 3 to 5 marks (David, 2026-11-28, relayed by the coordinator)

Page 3 (movement):
- idle, studio: approved.
- cycles (redo): "running animation needs a redo, it should be more exxagerated, like body center of gravity lower, bedning forward, the legs have longer stride when making contact and its like when extending the leg its slow but when making contact with the grodi the leg goes fast, big arm strides. walking speed should match the actual speed, rn the animation seems slow while the character walks fast, so match the walkign animation". Coordinator: the walk's playback rate (or stride) must match her ground speed in game, so the feet don't slide.
- play (redo): "more exaggerated jump with deeper windup, longer airtime and hover in air longer before landing (this is more movement logic), when running really fast and jumping high theres a jump animation where the character has their hands up and waves a bit to show that theyre juping high and going fast". Coordinator: airtime and hover are movement physics, in this lane's scope; add a high-speed jump clip (hands up, a little wave) when she jumps at a sprint.
- tag (redo): "bottom card cooler keep bottom card". Keep the bottom card.
- tools, tools-front (redo): "even bigger by 10%" (10% on top of 1.54).

Page 4 (fishing):
- trophy: approved.
- cast (redo): "were keeping the bottom tag instead".
- catch, after, tag-trophy (redo, no note): judge what's weak against his earlier notes (smooth, Studio-authored, the bottom card) and redo.

Page 5 (holds and tools):
- rod: approved.
- hands (redo): "actually go on your knees to pick it up and give it a little pause dont need to be so fast, some of these the hands are glitching you need to do these properly".
- net (redo): "two hands and redo properly".
- pickaxe (redo): "redo animation, idle picaxe over shoulder, digging, two hand on pickaxe and swing, swing animation should be elastic, meaning the swing itself is fast but the charge before is slow, not a linear speed".
- shovel (redo): "redo the digging animation properly, iterate until you are satisfied, idel animation shovel over shoulder, digging animation two hand on shovel, shove in ground and pick up the dirt and throw it".

Coordinator, how to work: self-QA every clip frame by frame before a page (hands on the grips, no glitching or popping, feet planted); two-hand grips get a left-hand solve too; real timing contrast (slow anticipation, fast contact, settle), never linear. The disk filled up: keep renders and GLBs small, delete scratch once it is on a page. Hair, face and clothes on her body now belong to the face-hair lane (game/face-hair, cut from a803f64be); phase 7's residents refit uses its module. Stop at the next page (6) and send its link.

## Handover to movement (2026-11-28)

Locomotion and combat moved to the movement lane (game/movement, `specs/lanes/movement.md`). What this lane had measured
and built before the hand-off, for it to take or leave. The draft code is on branch `body2m-movement-draft` (commit eefe04aaa,
never merged here); the commit after it on this branch takes it back out, so this lane keeps only `HerIK`/`HerRig` and the
`shoot.mjs` `track` camera and `LANE`. Walk, Run, Jump and the rest of `HerLoco.luau` are back at the page 3 versions.

Reference measurements (the vault's `TSI Game/References/Movement/hovark-run-and-fight.mp4`, 30 fps, frame 0 = 0 s; the
video and its frames stay out of the repo):
- Sprint (0 to 2.5 s): the smear (contact) frames are 3, 11, 19, 26 and 35, so a step is 8 frames and a cycle 16 frames,
  0.53 s. The foot strikes in 1 frame, the legs scissor through the contact in about 2, then hold a wide split for 5 to 6
  (front thigh level, back leg stretched about 45 degrees behind), with the arms swapping front and back on the same
  beats, nearly level, a little bent. The whole body leans about 35 to 40 degrees; the hips sit low.
- At the game's 12 u/s, matching that cadence (about 1.9 cycles a second) needs about 6.4 u a cycle: the planted part of
  a stride is short (about an eighth of the cycle) and the rest is flight. The draft's contact sweeps the foot from 0.55
  studs ahead of the hip to 1.6 behind over 0.125 of the cycle, a stride of 5.8 m/s at rate 1 (rate 2.07 at 12 u/s,
  cycle 0.48 s).
- Fight (2.6 to 5.5 s): punches snap out at frames 84, 99, 105, 116 and 131. Each is 1 frame out (no wind-up), 3 held at
  full extension, 2 back to guard; 5 to 11 frames of guard between (99 and 105 are a quick double).

The draft (branch `body2m-movement-draft`, `art/roblox/kit/HerLoco.luau`, `HerIK.luau`, `HerTools.luau`):
- `HerIK.luau`: her FK (verified against the game's three.js FK to 0.01 studs), two-bone IK for arms and legs, a tool or
  fist placed at a point with the wrist relaxed. Generated rig numbers in `HerRig.luau` (`web/scripts/her-rig.mjs`). This
  lane keeps these (its tool clips use them); movement may reuse them.
- A foot-placed walk (a light jog with a flight; at 7.4 u/s about 4.4 steps a second) and the reference run (per-leg
  beats in the world frame, the contact planted by IK), each with a stride number; `ClipRig.strides` plays a gait at
  ground speed / stride so the planted foot holds the ground.
- A deeper jump wind-up, an `AirFast` clip (arms up waving, legs split) for `state.long`, her jump tuning
  (`MODEL_BODY_JUMP`: height 1.45, apex 0.36 s, fall gravity 1.15, apex hang under 2.6 u/s at 0.3), all for her body only.
- `AttackMelee` as the reference's one-two (jab and cross on its beats, 1 frame out, 3 held, 2 back) and a guard idle
  named `HoldIdle_Fists`.
- `shoot.mjs` `track` camera (a fixed world angle following her, side on) and `LANE` (an open run of grass at z -58,
  x -40 to 0, from `world.json`'s objects).

## Clip plan (page 3 on, every clip authored in Studio on her own body)

Her clip file has 73 clips; each group replaces its stand-ins and comes back on its own page with in-game clips.
Groups 1 to 3 are done and on review (pages 3, 4, 5). **Paused 2026-11-28 by the coordinator** until David marks
pages 3 to 5: if page 3's marks change the motion style, redo the done groups in that style before going on. Studio is
saved at place version 32 and free for others until the lane resumes.

1. **Locomotion (page 3):** Idle, Walk, Run, Jump, Air, Fall, Land, LandHeavy (done), and the turn (code: her whole body
   leans into a curve, `ModelBody` `tilt`). Also on page 3: HoldTool (the shovel fix) and the tools at 1.54x.
2. **Fishing (page 4):** HoldRod, Fish, FishHold, CastWindup, CastSwing, HookYank, Reel, HoldUp (the catch), and a new
   trophy for epic and up (both arms up, the fish floating above her; David's page 2 pier note). Start from
   `ds/roblox-kit` `art/roblox/kit/FishingAnims.luau` (FishCast, FishHold, FishBite, FishReel, FishCatch, FishTrophy):
   its poses are on the kit's stand-in, so re-pose them on Her2m (her arms rest in an A, roll about -15 to hang).
3. **Holds and tools:** HoldFront, Dig, Net, Strike, Craft, Pickup, Shake, Forage, Eat.
4. **Emotes:** Cheer, Laugh, Sad, Clap, Bow, Shrug, LookAround, StretchUp, Chat, Stretch (Wave done on page 1).
5. **Dances:** Dance, DanceBounce, DanceSpin, DanceShuffle, DanceSway, DanceWiggle, DanceFlail, DanceRobot,
   DanceSprinkler (DanceStomp done on page 1); whole bars of 120 BPM.
6. **Seats:** SitGround (Sit, Study, Sleep, SitWarm done on page 1).
7. **Movement extras:** Skid, Dash, Roll, Mantle, CrouchIdle, CrouchWalk, Slide, SlideIn, SlideInDash, SlideUp,
   SlideJump, SlideStand, SlideBonk.
8. **Legacy combat:** AttackMelee, AttackBow, AttackCast, DodgeRoll, Hit, Defeat, Trace.

Keep every clip's length and its catalogue facts (`web/data/characters/character_catalog.json`: Walk and Run put the
left foot down at phase 0 and the right at 0.5; Jump 0.133 s ends on Air; Air is scrubbed by vertical speed; Land and
LandHeavy end neutral).

## Next

1. Studio sync pending for rounds 4 and 5 (Status above; this lane is first in the Studio queue): when the coordinator
   says tethos-kit is back, sync HerTools (hash 445467596), rebuild the 8 clips in Her2m, compare the sums, save,
   report the version and hashes.
2. Page 6 round 5 is on review: fold in David's mark on hands-5 when relayed (the last card before the body is ready
   to push).
3. Then group 4, emotes (Cheer and Sad included), in a new `art/roblox/kit/HerEmotes.luau` merged into BodyAnims the
   way HerTools is (and wrapped in `local/export.sh`/`mods.sh`), smooth keys or curves, ending neutral where the
   catalogue says so; sync to Studio (ask the coordinator first), compare hashes and sums, save.
4. Then the groups above in order, a page each. Phase 4 (camera) and the later phases after. The boat model and the
   player's dressing are creator-v2's.

## Tools and gotchas

- Round 5: shoot sessions `pg65-Pickup|Forage-front|side|q` (one gather per view: the look lasts about half a second;
  the q session films the clip and measures the head). Session option `clock: "YYYY-MM-DDTHH:MM"` runs the page's Date
  from that time (an init script, `window.__dateOff`), and step `seek: kind` moves it an hour at a time until something
  of that kind is out: **no flowers are out in December** (VillageLife rolls by the real date's season and hour; the
  URL's `season=` doesn't reach it), so the forage shots run at 2026-11-29 13:00. Front view of a held find: put the
  camera above the find (h 1.75, look 0.75), or the find covers her face. Head measuring and the before/after render
  were scratch (`measure.mjs`: the head's world pitch, roll, yaw and its aim against the palm from her clip file;
  a painter's render of her mesh with eyes drawn from the Head bone): rewrite from her-tool.mjs if needed.

- Round 4: `run.sh` `cd`s into `web/`, so give it an absolute out-dir (a relative one lands under `web/specs/...`).
  Shoot sessions `pg64-dig|strike` (three taps queued just before each stance, then the put-away and a walk off) and
  `pg64-Pickup|Forage` with steps `head`/`headEnd: [ms, ms]` (her head's world turn in deg/s between two times after
  the act). The raw videos need trimming and a crop round her (she is small in frame): ffmpeg `-ss/-to` and
  `crop=iw*0.46:ih*0.8:...`. mkpage copies clips into `page/clips`; a carried card whose clip is already there must
  point at a copy elsewhere (it refuses to copy a file onto itself).

- Round 3 tools: `node scripts/her-pops.mjs --seam A B [Hold]` (the join where B follows A; a loop side is swept every
  0.25 s with the hold over its right arm). Shoot sessions `pg63-dig|strike|net|Pickup|Forage` with steps `tapTo`
  (walk straight there as a tap does; keys circle her because the follow camera turns them), `watch`/`watchEnd` (her
  bones' fastest turn in the game itself), `gather` and `act` (a real pickup via `window.__forage`). The `track` camera
  doesn't follow her heading here: use `rel` (off 0.9 is her front-right). Video windows drift up to 7 s early on a
  slow load: give a long tail (`wait: 8000`) and trim the head by an index strip. No screenshots inside a watched chain
  (they stall frames); take stills from the video.
- Studio transfer of a whole module: `zstd -19 -c | base64` locally, then `EncodingService:DecompressBuffer(
  Base64Decode(buffer.fromstring(b64)), Enum.CompressionAlgorithm.Zstd)` in `execute_luau`, compare the hash before
  setting `Source` (HerTools: 30 KB to 12.7 KB). Rebuild clips from clones of the modules in a temp folder (require
  caches), `BodyAnims.build(workspace.BodyClips.Her2m)`, replace only your clips, destroy the folder.
- Artifact publishes take sources only under the session's working directory or scratchpad: stage the page there.
- Judging a clip off line: `her-tool.mjs <clip> <glb> <grip> --dump f.json` and a painter's-algorithm render of the
  dump (numpy + PIL, one row per view yaw; written as scratch, not kept). A small item glb (`items/apple.glb`, grip
  0,0,0) stands in for the hand's contents.

- Local loop without Studio (page 6 round 2): `zsh art/roblox/kit/local/export.sh` then `node scripts/roblox-anim.mjs
  ../art/characters/r15/studio/her --rig $f --out $f --hip 2.95` (about 2 s), then `her-tool.mjs --dump` and a scratch
  painter's-algorithm render of her mesh plus the tool (view yaws) to judge every frame. Her kneel lowers the root
  1.65 studs: hand targets are in the standing root frame, so kneeling chest height is about y -0.6.
- Studio sync of a big module: splice by markers in `execute_luau` (the unchanged head and tail stay), then hash every
  module; rebuild Her2m from fresh clones of the modules (require caches) and replace only the changed clips.
- shoot.mjs clip windows drift against the recorded video by about a second either way: add a tail wait (tools62 does)
  and trim. `fish.lose: [ms, ms]` makes the reel bot let the fish run (ReelLose on film).

- Studio sync without pasting whole files: `multi_edit` on `game.ReplicatedStorage.HerLoco` / `BodyAnims` with the same old/new strings as the repo edit, then compare a hash (`(a*31+byte) % 1000000007` over the source) in Studio and locally. Studio's HttpService can't reach localhost (not in the Assistant allowlist).
- Studio previews: `require(game.ReplicatedStorage.HerPreview).setup()` from the Client datamodel in a playtest (hides FishingCam and the stand-in on that client, parks your avatar); `P.cam(offset, look)`, `P.play(name)`, `P.jump(heavy)`. Disable `FishingCamPreview` before Play, re-enable after. `video_capture` on Client; the capture starts a few seconds before your next execute.
- Shoot session `pg3-loco` (shoot.mjs): the cycles in place via `force: { speed }`, side and three-quarter on a `rel` camera; then the follow camera. A `rel` side camera while she walks hits the buildings round (30, 40).
- Studio (tethos-kit, placeId 126658128217801): `ReplicatedStorage.BodyAnims` (= `art/roblox/kit/BodyAnims.luau`), preview rig `Workspace.BodyClips.Her` (a copy of the kit's imported R15; FishingCam untouched), sequences in `ServerStorage.RBX_ANIMSAVES.Her`. Saved as place version 15.
- AnimationConstraint rigs do not pose in Edit mode: preview in Play (start_stop_play), disable the FishingCamPreview client script and drive `workspace.CurrentCamera` from the Client datamodel.
- Getting clips out of Studio: `BodyAnims.toXml(seq)` per sequence, joined, zstd-compressed and base64'd with `EncodingService` (7 clips: 353 KB of XML, 8.6 KB of base64), decoded locally with `base64 -d` and `zstd -d`, split into `art/characters/r15/studio/her/*.rbxmx`.
- Rebuild her clip file: `art/characters/r15/README.md` "Her clip file" (retarget first, then roblox-anim with `--hip 2.93`; the retarget overwrites the Studio clips).
- Shots: `specs/evidence/character-run/shoot.mjs` sessions `p1-*` (steps `force`, `play`, `event`, `drag`; session `path`). Dev hooks in `ModelBody`: `?bodyheld=<tool key>`, `?bodyleaf=1`, `window.__body`, `window.__bodyForce`.
- The `?girth=`/`&head=` comparison switch was removed from `ModelBody` (row 346 settled it); `R15Preview` still has its own.
- Her clip file rebuild needs a second roblox-anim pass over `studio/creator` (creator-v2's CreatorCrouch; README "Her clip file"). That folder only exists once creator-v2 merges.
- Studio exports: `art/roblox/kit/local/export.sh` (luau, `brew install luau`) writes `studio/her/*.rbxmx` from the module; compare its printed sums with Studio's (`p.CFrame:GetComponents()` summed over weighted Poses) instead of pasting base64.
- Shoot sessions `p3-*` and `p2-*` in `specs/evidence/character-run/shoot.mjs` (`jpg: true` writes JPEG; `init` seeds localStorage; `catch` routes the server's catch; steps `fish`, `stamina`). Env `G=<k>` adds `&bodygrow=<k>` to compare tool sizes. A `rel` free camera spins with her turns: film walking with the follow camera (`cam: null`).
