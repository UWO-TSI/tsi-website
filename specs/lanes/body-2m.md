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

- **Page 2 on review** (2026-11-28): https://claude.ai/artifact/Mh1msWGESGNHTX9KyRRMNG (`specs/evidence/body-2m/page-2/page/`, capabilities db and comments, marks in its `approvals` collection; cards tools, pier, catch, motion, walk, glide, leaf, leaf-pick, numbers). Built with `~/Developer/claudebrain-tools/review-page/mkpage.py` from a spec (images as data URIs, clips in `page/clips`).
- Phase 3 done: everything in her hand is 1.4x (`HELD_GROW` in `ModelBody`, on her sockets: rods keep `ROD_SCALE` on top); `HeldGear` takes optional `body`, `gear`, `leafUrl` (today's body passes none). `FishingRig` sizes the bobber, its dangle, float, the "!" and the held catch from them. A full pier cast works on her (cast, bite, reel, reveal). Before and after in `page-2/before`, `page-2/after`.
- Motion: `ClipRig.fadeK` (her: 1.6) gives eased, longer crossfades from wherever the last blend was (`clipRig.test.ts`); `ModelBody` eases her root onto and off seats (`placeBody`, 0.6 s) and lays a follow-through spring on Chest and Head (`followThrough`). Studio clips re-keyed with follow-through lag and breath (`BodyAnims.resample`), Glide redone as a 4 s micro-movement loop. Studio place version 17. Studio released to creator-v2.
- Leaf B: `art/props-enemies/build_leaf_glider_b.py` -> `leaf-glider-b.glb` (418 tris, veins as a 256 px texture), sheet B (`specs/evidence/body-2m/leaf-ref/`). Worker-built in 3 /delegate rounds; I centred the blade over her fist (`C.x` 0). Her body only; `?bodyleafold=1` shows today's leaf scaled up.
- Phase 2: her collision column 0.26 (`MoveTuning.radius`, `MODEL_BODY_RADIUS`, sim test), the stamina arc on her height (`HudBars` `ARC_BODY`; not verified on screen: the onboarding tour hides the bars signed out). Seat lifts were phase 1. a7 rail and a8 counters wait for David's references; a13 throw and a14 radii (both optional, 1.2x) are asked on page 2.
- Main is red on its own: 3 `RodAura.test.ts` failures arrive with the rod-touchup merge (5221df56a), the same on a clean origin/main.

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

## Next

1. **Every animation on her body is authored in Roblox Studio**, replacing the 66 retargeted stand-ins, in groups by priority: locomotion (idle, walk, run, turn, jump, fall, land), then fishing (start from `ds/roblox-kit` FishingAnims: cast, hold, bite, reel, catch, trophy), then holds and tools, emotes, dances, foraging, legacy combat. Smooth is the bar: follow-through, overlap, eased keys, no pops between clips. Each group comes back on a page with clips.
2. The tools +10%, and the catch with two arms up and the smaller tag.
3. Phase 4 (camera), then the later phases in order. The boat model and the player's dressing are creator-v2's.

## Tools and gotchas

- Studio (tethos-kit, placeId 126658128217801): `ReplicatedStorage.BodyAnims` (= `art/roblox/kit/BodyAnims.luau`), preview rig `Workspace.BodyClips.Her` (a copy of the kit's imported R15; FishingCam untouched), sequences in `ServerStorage.RBX_ANIMSAVES.Her`. Saved as place version 15.
- AnimationConstraint rigs do not pose in Edit mode: preview in Play (start_stop_play), disable the FishingCamPreview client script and drive `workspace.CurrentCamera` from the Client datamodel.
- Getting clips out of Studio: `BodyAnims.toXml(seq)` per sequence, joined, zstd-compressed and base64'd with `EncodingService` (7 clips: 353 KB of XML, 8.6 KB of base64), decoded locally with `base64 -d` and `zstd -d`, split into `art/characters/r15/studio/her/*.rbxmx`.
- Rebuild her clip file: `art/characters/r15/README.md` "Her clip file" (retarget first, then roblox-anim with `--hip 2.93`; the retarget overwrites the Studio clips).
- Shots: `specs/evidence/character-run/shoot.mjs` sessions `p1-*` (steps `force`, `play`, `event`, `drag`; session `path`). Dev hooks in `ModelBody`: `?bodyheld=<tool key>`, `?bodyleaf=1`, `window.__body`, `window.__bodyForce`.
- The `?girth=`/`&head=` comparison switch was removed from `ModelBody` (row 346 settled it); `R15Preview` still has its own.
- Her clip file rebuild needs a second roblox-anim pass over `studio/creator` (creator-v2's CreatorCrouch; README "Her clip file"). That folder only exists once creator-v2 merges.
- Studio exports: `art/roblox/kit/local/export.sh` (luau, `brew install luau`) writes `studio/her/*.rbxmx` from the module; compare its printed sums with Studio's (`p.CFrame:GetComponents()` summed over weighted Poses) instead of pasting base64.
- Shoot sessions `p3-*` and `p2-*` in `specs/evidence/character-run/shoot.mjs` (`jpg: true` writes JPEG; `init` seeds localStorage; `catch` routes the server's catch; steps `fish`, `stamina`). Env `G=<k>` adds `&bodygrow=<k>` to compare tool sizes. A `rel` free camera spins with her turns: film walking with the follow camera (`cam: null`).
