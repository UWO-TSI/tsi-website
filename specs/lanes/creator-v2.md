# Lane: creator-v2 (the first-login reflection creator, rebuilt around the 2 m body)

Worktree `.claude/worktrees/creator-v2`, branch `game/creator-v2` (from `game/character-run` at b6d1eebcf, so her `ModelBody` is here). Agent type `uwotsi-lane`. Mechanical rounds through `/delegate`.

## The brief (coordinator, 2026-11-28)

David: "rebuild the initial wardrob scene". That is the first-login reflection creator (`web/components/game/arrival/ReflectionCreator.tsx`, `ReflectionScene.tsx`, `web/components/game/character/CreatorControls.tsx`; spec `specs/v1-drop.md` §1.3; ledger rows 210, 211, 306, 311, 314, 343).

- The player body is now David's 2 m R15 model (rows 346, 347; `specs/lanes/body-2m.md`; `ModelBody.tsx`, dev `?body=`). Row 343: "the creator must show the body". Present her body, head and face properly, with every creator option (hair, face parts, outfits, colours) on her.
- Keep: the reflection concept, the flat UI kit only (row 334), the "That's me" flow, the name check. The opening is the wash-up (`specs/progression.md` stage 1 on origin/main, `specs/lore.md`): the creator must still fit there.
- Today's boat. Its framing must be easy to swap (body-2m phase 5 makes the boat bigger).
- Motion (camera moves, transitions, cutscene beats) is authored in Roblox Studio. Ask the coordinator before driving Studio (body-2m uses it).
- **Mock first:** 2 to 3 directions as real in-engine stills on a review page (db and comments capabilities, marks in an `approvals` collection; tools in `~/Developer/claudebrain-tools/review-page`). Then stop for David's pick.
- **Fences:** don't edit `Character.tsx`, `ModelBody.tsx` or `Puppet`. Don't merge to main.

## Status

- **Page 3 version 4 on review, stopped for David's mark on pose-3 (2026-11-28):** https://claude.ai/artifact/BVyrdnBdF1hpsjrYRBx9CA (same URL; `page-3/spec.json` builds it). New card `pose-3` (David's v3 note: "make the head tilt down more slightly so its looking at teh reflection"). Carried with their ids and marks: pose-face-2 (approved), boat, pose-angles, phone, wharf, crossing. Stills: `page-3/r3/` (PNG, untracked), pose-2's and pose-face-2's webps kept in `page-3/r2/`.
  - The change (bafa9daa2): Head pitch 15 degrees more down on all four keys (KNEEL -6.5, K15 -7.5, K30 -4.5, K45 -7.5). Her face 55 to 58 degrees below level (was 40 to 43), within 10 to 20 degrees of the reflection camera (was 27 to 31). R15's Head joint is the neck, so it takes the whole bend; arms and legs are not under it, so they are unchanged. Every frame, both builds: legs at least 12 cm inside the hull wall, floor within 2 mm, palms at least 0.89 down on the rail within 3 mm, hands within 4 mm over the loop, nothing into the boat, torso seen 20 to 23%. Probe: scratch `head.mjs` (head pitch sweep on keys_girl.json; same idea is quick to redo from `crouch/`).
  - game/face-hair merged again at 1b4bc72d5 (COLOUR.ensure for Roblox accessories, hat cuts, glasses fit); clean, no creator edits.
  - Studio: tethos-kit place version 43. CreatorAnims 7439 bytes, djb2 4161588427 both sides (the five edits applied in Studio as plain replacements, verified before writing); CreatorCrouch rebuilt on BodyClips.Her2m, CFrame sum 140.277338 against local 140.277336.

- **Page 3 version 3 on review, stopped for David's marks (2026-11-28):** https://claude.ai/artifact/BVyrdnBdF1hpsjrYRBx9CA (same URL; `specs/evidence/creator-v2/page-3/`, `spec.json` builds it with mkpage; capabilities db and comments, marks in `approvals`). Redone cards with new ids: `pose-2`, `pose-face-2`. Approved cards carried with their ids: boat, pose-angles (notes it shows the earlier pose), phone, wharf, crossing. Round 1 images in `page-3/r1/`, round 2 stills in `page-3/r2/` (PNG, untracked; the page's webps are tracked).
- **The redo** (commits b69dc413b and the page commit):
  - game/face-hair merged at 94a8e49f5 (it merged origin/main and character-run's newer work too; clean). HerDress and herHair untouched. `ReflectionScene` passes `look` (and `before ?? look`) to ModelBody, so her reflection wears the skin, the painted face and the hair. Face-hair's uncommitted COLOUR.ensure change is in ModelBody (theirs): merge game/face-hair again when it lands, no edits needed here.
  - CreatorCrouch re-solved against both rigs and the boat's hull mesh: `art/roblox/kit/local/crouch/` (README; `solve.mjs both`, `build.sh`, `check.mjs`). Every frame (181 at 30 fps) on both builds: legs at least 12 cm inside the hull's inside wall, shins and toes on the floor within 2 mm, palms at least 0.89 down on the rail's top within 3 mm, fingers draped over the outer edge, hands move at most 4 mm over the loop (arms re-solved per key), no other part into the boat, 21 to 23% of her torso's front seen by the mirror camera (her head and arms counted as occluders).
  - The reflection camera's `over` elevation 1.14 to 1.11 (HER_SET and CreatorAnims M.camera).
  - She rides the boat's roll and pitch (ReflectionScene drawReflection, her path only).
  - The clip files: character-run's latest clips (HoldShoulder, Trophy) plus CreatorCrouch, both builds, in `art/characters/r15/out/` (untracked).
  - `creator.sh` mocks HerLoco, HerFish and HerTools (BodyAnims requires them since the merge). `/lab/creator?look=<JSON>` and shoot.mjs `LOOKS` env added.
  - Studio synced: tethos-kit place version 39. CreatorAnims 7219 bytes, djb2 1667765215 both sides; RBX_ANIMSAVES.Creator.CreatorCrouch rebuilt on Workspace.BodyClips.Her2m, CFrame sum 140.230975 against local 140.230974. Version 38 was an intermediate save (new module, old clip).
  - Gates: full tsc clean, eslint clean on changed files, vitest arrival, wharf, boatTrip, herHair, herFace: 16 files, 122 tests pass.
  - Known (on the cards): from below, the mitten hands can still read a little like paws at the rail's edge; black hair looks teal in the water (the water shader blends the reflection with the sea's deep colour, unchanged from today).

- **Page 3 (version 2, pose fixed after the coordinator's review) on review, stopped for David's marks:** https://claude.ai/artifact/BVyrdnBdF1hpsjrYRBx9CA (`specs/evidence/creator-v2/page-3/`; capabilities db and comments, marks in `approvals`, empty at publish). Cards: boat, pose, pose-face, pose-angles, phone, wharf, crossing.
- **Posing only** (page 2): the creator shows her plain model body. CreatorBody and dressHer were deleted (commit da1ee9eb4). Face, hair and clothes belong to lane face-hair (`HerDress` on `game/face-hair`); don't pull it in until David approves it.
- **The bigger boat** (sheet A):
  - `art/props/boat/build_boat.py` writes `web/public/assets/game/props/boat.glb`: 5.2k tris, 207 KB packed, P_ presets, no textures. The worker built it through /delegate in 3 rounds.
  - `lib/game/wharf.ts` `BoatSpec` with `SMALL_BOAT` and `BIG_BOAT`; `BOAT` is the big one in dev unless `?body=old`. `MOORED.x` is 2.42 for the big boat.
  - `Boat.tsx` takes the flag, lantern and propeller from the spec and the nodes, and scales the hull foam rings.
  - `useTripBoat.ts` seats her with her own seat height (`modelSeatHeight("Sit")`).
- **CreatorCrouch** (the posing):
  - Authored in `art/roblox/kit/CreatorAnims.luau`: kneeling close to the side, hands gripping the rail, head and shoulders over the water.
  - Built without Studio by `art/roblox/kit/local/creator.sh` (luau plus `head.luau`, lane body-2m's mocks; its output matched Studio's export to 6e-8), then converted onto her clip files with `roblox-anim.mjs --hip 2.93`.
  - The staging tilt is 0. Her kneel spot is the boat's Kneel socket (-0.75, 0.55).
  - Solved against her real rig: `scratchpad` scripts built the pose with luau, converted it, read her posed bones and meshes (three GLTFLoader in node), and searched the angles (Nelder-Mead with joint limits). Her hands rest on the rail's top at shoulder width (x 0.21, 0.67 up, 0.56 forward) through the whole loop, and her knees and feet are on the floor within 1.5 cm. The kneel point moved to (-0.58, 0.55) because at the floor the hull's inside is only 0.82 out and her knees poked through it (the white "shards" in the water).
  - Synced into Studio: tethos-kit place version 36. `ReplicatedStorage.CreatorAnims` matches the repo byte for byte (5648 bytes, djb2 823773624). `RBX_ANIMSAVES.Creator.CreatorCrouch` was rebuilt there: 5 keys, 75 poses, CFrame sum 136.169209, against the local build's 136.169208.
  - The reflection framing is `over` (aim 0.2, dist 4.0, azimuth 3.7, elevation 1.14), so her real hands stay out of the frame. The upward shift is phone-only.
- Phone redo: a shorter scene (40dvh), a compact name footer, her reflection framed 10% above the middle of the scene, and the lens 20% wider when the scene is under 420 px tall.
- Gates: full tsc is clean. eslint is clean on the changed files. vitest passes boatTrip, lib/game/arrival and wharf (109).


- **Page 2 on review, stopped for David's marks:** https://claude.ai/artifact/CSJnDfAgaQppyWRpMotm18 (`specs/evidence/creator-v2/page-2/`, `spec.json` builds it; capabilities db and comments, marks in `approvals`, empty at publish). Cards: scene, crouch, face, shirts, phone, the boat today, bigger boat sheets A and B, blueprint (sheet A).
- **Round 2 built** (behind the dev `?body=` switch; production keeps today's creator):
  - Today's scene rebuilt for her (`ReflectionScene.tsx` `HER_SET`). She kneels at the gunwale playing `CreatorCrouch`, tipped out 0.4 rad as staging until the bigger boat. Today's reflection framing at her size (`over`). The face categories push in (`face`). Camera keys are mirrored in `art/roblox/kit/CreatorAnims.luau` `M.camera`.
  - `CreatorCrouch`: Studio clip in `ReplicatedStorage.CreatorAnims` (tethos-kit place version 19), exported to `art/characters/r15/studio/creator/CreatorCrouch.rbxmx`, and converted onto both `r15_dl_*_g15_h115_clips.glb` (untracked) with `roblox-anim.mjs --hip 2.93`. The `face` camera key is in the repo module only: Studio's copy lacks it until the next Studio session.
  - The dressing (`CreatorBody.tsx` plus `web/lib/game/character/dressHer.ts`, 5 tests):
    - Face: painted on her own head (`faceUvs`, from David's eye and mouth markers).
    - Hair, hats and glasses: rigid on her Head bone, fitted from today's head, raised 5 cm (`FIT.dy`) so the fringe clears her eyes.
    - Tops and one-pieces: today's garments subdivided twice and carried onto her body part by part (`refitGarment`): torso from the leg sockets to the neck, upper arms, forearms, thighs, shins. They're laid on her outer skin, at least 12 mm off it, and skinned to her bones. The pelvis carries everything up to its top.
    - Bottoms and shoes still only tint her parts (they wait: the view stops at the shirt).
  - Bigger boat:
    - The reference is today's boat rendered on white (`art/props/boat/render_ref.py`).
    - Style sheet: `art/pipeline/props-style.md`.
    - Two ElevenLabs model sheets and one exploded view. Flow `YXw5rFQBvDbEhgnzIzeM`, gpt-image-2.5-sunburst, 3 generations, 1,298 credits.
    - Callouts and the record: `art/pipeline/concepts/a/bigger-boat/` (`bigger-boat.blueprint.json`).
- **Known issues:**
  - Seen from behind, her back shows the shorts' colour below the tee in the crouch: the jointed pelvis and the tee's length.
  - The tilt is staging.
  - Bram and the boat are still today's.
  - The option tiles still show today's heads.
- Round 1 (page 1, https://claude.ai/artifact/BBy8XzhoSdeSW2b7RSRrAM): three stagings, all redone. Only "today" was approved.


- **Page 1 on review, stopped for David's pick:** https://claude.ai/artifact/BBy8XzhoSdeSW2b7RSRrAM (`specs/evidence/creator-v2/page-1/`, `spec.json` builds it with `~/Developer/claudebrain-tools/review-page/mkpage.py`; capabilities db and comments, marks in its `approvals` collection, empty at publish). Cards: today (before), A, B, C, phone, stand-ins.
  - **A. Over the side, close:** today's idea at her size. Always close, and the camera runs down her reflection to the part being changed. You never see all of her at once.
  - **B. Full length in the water:** she stands at the rail, and her whole reflection is always in frame. Shows the body best and the face least (seen from a little below).
  - **C. Lean in, then stand up:** A's framing for face, hair and accessories, B's for clothes. She stands up between them, as a Studio clip and camera move later; in the mock it cuts.
- Built (commit b0b3d3b9d and the page commit), all behind dev switches; production still draws today's creator:
  - `web/components/game/arrival/CreatorBody.tsx` is the stand-in dressing (look in, dressed body out). A hidden today's-body `Character` lends the face material (it keeps blinking) and the body material (the hair atlas).
  - `ReflectionScene.tsx`: `STAGES` (lean, stand, rise), framed per category (`Category.framing`, passed from `ReflectionCreator`) off her bones as posed now, `herView()`. With `?body=old`, or in production, today's path is unchanged.
  - `/lab/creator` (dev) mounts the creator alone: `?body=girl&stage=lean|stand|rise&choices=<n>`.
- Tried and dropped: sitting on the gunwale with her legs over the side. The Sit clip's hands cover her face in the water, and her legs fill the frame.

- Arrival traced: `lib/game/arrival/sequence.ts`: aboard (fade in on Bram's boat) > creator (the reflection) > clearing > crossing (5 golden-hour shots) > landing > tutorial. The creator still sits right after the fisherman pulls you out (lore: the wash-up), so the concept holds.
- **Finding (sent to the coordinator):** her body wears nothing from the creator yet. `ModelBody.tsx` says "no outfits, hair or painted face yet". The look parts are skinned to the v7 Puppet rig, and nothing refits them to R15.
- Old work on `game/creator-water` (Oct 17, not merged): the boat lists toward you, a two-bone arm IK grips the gunwale, fish under the water, wood materials. It predates reflection-waves (the rolling wave on main). Ideas to reuse; don't merge it.

## David's decisions

- **Page 3 version 3 marks (2026-11-28, relayed by the coordinator), verbatim:**
  - pose-face-2: approved.
  - pose-2 (redo): "make the head tilt down more slightly so its looking at teh reflection"
  - The coordinator's orders: tilt her head (and neck if it shares the bend) down a little so her gaze meets her reflection, every frame, both builds; keep the hands, the legs and the 25% upper-body framing; recheck the hull and rail clearances. Merge game/face-hair again if its COLOUR.ensure change is committed. Studio free at tethos-kit place version 42: sync CreatorAnims and CreatorCrouch, hand back with the version and the hash. Stills to the coordinator before republishing (new card id pose-3, the rest carried).

- **Page 3 marks (2026-11-28, relayed by the coordinator), verbatim:**
  - Approved: boat, crossing, phone, pose-angles, wharf.
  - pose (redo): "the leg is glitched through the boat, the hand should be placed downwards on the edge of the boat, slightly more body showing maybe 25% of upper body"
  - pose-face (redo, no note).
  - The coordinator's orders: no part of her legs through the hull in any frame, checked numerically against the hull mesh every frame of CreatorCrouch; hands palm down on the rail edge; she leans out so about 25% of her upper body shows past the rail in the reflection framing; solved against the rig. pose-face: slot in face-hair's approved module (HerDress, herHair; merged, not edited) and show the face close in the reflection framing with a few looks. Send the coordinator the stills before publishing; republish page 3 at the same URL with new ids for the redone cards (pose-2, pose-face-2), carrying the approved ones. Ask before taking Studio (tethos-kit, place version 37), hand it back with the place version and a hash check.

- **Page 2 marks (2026-11-28):**
  - Scene, crouch and face, redo: "what the fuck did you do to the characters face, you need to do it properly before showing to me, the pose needs to be natural, character holding the edge of the boat, less of the body showing and leaning out, we need to redo face placements and hair placements before reflection creator, have reflection creator just be the posing of the character and start a new branch for face placements and hair placement"
  - Shirts, redo: "delete all the clothes we have they nolonger fit the new model, we need to remodel the clothes"
  - Phone: redo (no note).
  - Boat A (about 4.2 m): approved. The blueprint: approved. Boat B: rejected. Boat before: unmarked.
  - The coordinator's reading, 2026-11-28:
    - This lane is **posing only**: a natural pose, her hands holding the edge of the boat, leaning out less, less of her body showing.
    - Face, hair and clothes move to lane face-hair (`game/face-hair`, `specs/lanes/face-hair.md`). Strip the face, hair and tops dressing out of the creator scene, and show her plain body until face-hair's module lands. Never put a broken face on a page again.
    - Next: model boat A from its blueprint (/delegate, Blender), first, while body-2m has Studio. Then ask for Studio and re-author CreatorCrouch, hands gripping the new gunwale, with the staging tilt at 0. Then self-QA stills and page 3, and stop there.
    - Disk: keep renders small, and delete scratch output once it is on a page.

- **Page 1 marks (2026-11-28):** approved "today" (the current creator). A, B, C, phone and stand-ins are redo:
  - A: "we need a remodel of the boat to make it bigger and a crouch over water pose"
  - B: "the facial features are not properly showing on the head, including eyes face"
  - C: "dont need to show pants just the shirt is fine"
  - stand-ins: "none of the have proper pose and camera angle, i want you to send this pack and properly go though and rebuild this scene to keep it similar but fitting for this body"

## Round 2: what changed from round 1, and why

Round 1 offered three new stagings (A close, B full length, C lean then stand), with her look as stand-ins and her pose a tilted idle. David approved today's scene and rejected all three, so round 2 rebuilds **today's scene for her body** instead of offering new ones. The coordinator's orders, 2026-11-28:

1. **One direction:** today's scene, kept similar. She crouches over the water at the gunwale and sees her reflection, framed head to shirt. No pants or legs are needed (C note), so the full-length framings (B, C) go, and so does the bottoms and shoes framing.
2. **A bigger boat, remodelled by this lane** (moved out of body-2m phase 5): the same boat in character, blueprint first, then an ElevenLabs reference against the art direction (asset pipeline), then Blender. It has to work for the wharf trip too: keep its seat and the dock framing usable.
3. **The crouch-over-water pose is a Roblox Studio clip** (A note), and the camera and its move are authored in Studio too. Round 1's tilted idle was only a stand-in.
4. **Her face must read properly** (B note): eyes, mouth and accents painted on her own head, with no decal seam and nothing missing. Round 1 pressed today's face shell onto her head, which left a seam and lost features at angles. **This lane owns the player's dressing for the creator:** face, hair and tops on her body, done for real, in its own module behind a "look in, dressed body out" API. Pants and shoes can wait.
5. Page 2, with in-engine stills: the boat before and after, the crouch, the face close-up, a shirt swap, and phone.

## Coordinator's decisions

- 2026-11-28: the stand-in plan for the mocks is approved. Hair goes rigid on the Head bone, the face is a projected decal, and tinted parts stand in for the outfit, all creator-only with ModelBody untouched. The page says which parts are stand-ins. The real "dress her" API (hair, face and outfit refit to R15) belongs to **body-2m**, as part of its phase 7 (one pipeline for the player and the residents), pulled forward once David picks. Keep the scene on a narrow interface (look in, dressed body out) so the real API slots in.

## Page 3 approved (David, 2026-11-29)

pose-3 approved: every card on page 3 is approved. The posing is done. Waiting: the remodelled clothes from face-hair, then rebake the option tiles on her head and the page 1 open questions (builds, sliders, wet look).

When this lane next runs: merge game/face-hair again (head 5060c4bc1 or later) and use `herHeadParts(look)` from herDress.ts for setHead's parts, in place of `resolveParts(look).filter(p => onHead(p.id))`. It keeps hair under hats (David: hats are worn over the hairstyle) and drops the retired round and square glasses.

## Next (after page 3 version 4 marks)

1. Read the mark on pose-3: `ArtifactData list approvals` on https://claude.ai/artifact/BVyrdnBdF1hpsjrYRBx9CA.
2. A pose redo: edit the scores in `art/roblox/kit/local/crouch/solve.mjs`, run it from a scratch copy (README), `build.sh`, shoot, then ask the coordinator for Studio to sync CreatorAnims and CreatorCrouch.
3. Merge game/face-hair again when it moves (merged at 1b4bc72d5).
4. The crossing's camera shots for the bigger boat (Studio camera keys), if David asks.

## Next (after page 2 marks, done)

1. Read the marks: `ArtifactData list approvals` on https://claude.ai/artifact/CSJnDfAgaQppyWRpMotm18.
2. Boat (once a sheet is approved): model it in Blender headless from the sheet and `bigger-boat.blueprint.json`, the worker through /delegate. Then `pack-glbs.mjs`, `lib/game/wharf.ts` BOAT's numbers, and checks of the wharf trip (seat, dock framing) and the creator. That's page 3.
3. Studio, through the coordinator: tune CreatorCrouch against the new gunwale so the staging tilt can go to 0. Sync the `face` camera key into Studio's module.
4. The back-of-tee issue: let the tee's hem ride the pelvis further, or hide the pelvis skin under a top.
5. Rebake the option tiles on her head. Then the open questions from page 1 (builds, sliders, wet look).

## Next (round 2, done)

1. Studio (handed over 2026-11-28; body-2m saved tethos-kit as version 17. Leave `ReplicatedStorage.BodyAnims` and `RBX_ANIMSAVES.Her` alone): `ReplicatedStorage.CreatorAnims` with the crouch-over-water loop clip and the camera path, saved in `ServerStorage.RBX_ANIMSAVES.Creator`. Export the clip's .rbxmx to `art/characters/r15/studio/creator/`, then save the place and tell the coordinator.
2. Face: paint the face atlas straight onto her own Head_Geo. Its UVs are made from David's face markers in her model (`Face_Eye_*`, `Face_Mouth`), and her placed face meshes are hidden. No shell, no seam.
3. Tops: refit today's top meshes onto her body (keeping their shapes, colours and prints) inside `CreatorBody`.
4. The boat: blueprint, ElevenLabs reference sheet, Blender remodel (worker through /delegate), and a check against today's wharf trip and seat.
5. Rebuild the scene: today's composition with her crouched at the gunwale of the new boat, framed head to shirt. Drop the round-1 `STAGES` and `?stage=`.
6. Page 2.
7. Earlier notes still open: rebake the option tiles on her head; the open questions on page 1 (builds, sliders, wet look).

## Next (round 1, done)

1. Wait for David's marks on page 1 (`ArtifactData list approvals` on the page URL).
2. After the pick, the build: keep the picked stage, delete the other `STAGES` and the dev `?stage=` switch, and make her the creator's body when body-2m's switch (phase 8) lands.
   - Body-2m owns the real "dress her" API (phase 7, pulled forward). Swap `CreatorBody`'s stand-in dressing for it, and delete the hidden lender `Character`.
3. Studio (ask the coordinator first): the lean or kneel pose at the gunwale; for C, the stand-up clip and the camera move between framings; the reflection's per-category camera eases.
4. Rebake the option tiles (`ThumbBaker`) on her head. Today they show the old head.
5. Open for David (on page 1): offer the girl and boy builds in the creator? Body sliders (row 343)? A wet, dripping look for the wash-up?

## Tools and gotchas

- Shoot fields (current shoot.mjs): `name:body:cat:size:choices:tile`; `CAMS` gives one free camera per shot. The wharf: `run-wharf.sh` (the jetty, moored; it skips the first-run character card). The crossing: `run-crossing.sh` (`/lab/island?arrival=1`, "That's me" clicked by script because the pill floats).
- Older notes: shoot fields used to be `name:stage:cat:size:choices:body:tile`. An empty `body` used to fall back to the boy build (fixed: empty means girl). Count the colons for a tile: `tops::::1` is tile 1. Env: `SETTLE`, `CAM` (free camera JSON), `HER` (lays over `window.__her`), `FIT`, `LOOK` (start look JSON), `NOSKIN`, `PLAIN` (magenta garment), `POSE`, `DEBUG`.
- `?look=<JSON>` on `/lab/creator` starts from a look.
- Getting a Studio clip out: keep the build keyed as authored (no resampling), then `BodyAnims.toXml` into a zstd base64 buffer (about 2 KB). Paste it into a heredoc, `base64 -d`, `zstd -d`.

- Shots: `LANE=game/creator-v2 /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh devserver specs/evidence/creator-v2/run.sh <abs out dir> <name>:<stage>:<category>[:<w>x<h>][:<choices>][:<body>] ...`. It starts dev on port 3187 and stops only that server. `FIT=` and `STAGES=` JSON tune live (`window.__creatorFit`, `window.__stages`). Any Bash call past 180 s goes to the background on its own: run it with `run_in_background` and wait for the notification.
- On 2026-11-28 the dev server's first start found `node_modules` incomplete. Next ran `npm install` itself, which rewrote `web/package.json` and `package-lock.json` (reverted with `git checkout`). Check `git status` after a first dev start.
- Composing page images: `magick ... +smush 12` (side by side) and `-smush 14` (stacked). `-splice` with `-gravity center` cuts white bars through the middle.

- Her GLBs are untracked: copy `art/characters/r15/out/r15_dl_*_g15_h115*.glb` from the character-run worktree (done once here). They're served by `/api/lab/r15/<file>`.
- `ModelBody`'s dev default is `boy` (`?body=girl` for the girl, `?body=old` for the Puppet). The body-2m lane calls the player "her" (the girl build in `specs/character-2m-audit.md`).
- `progression.md` and the rewritten `lore.md` are only on origin/main: read them with `git show origin/main:specs/progression.md`.
