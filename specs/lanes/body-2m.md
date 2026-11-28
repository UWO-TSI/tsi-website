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
5. **The boat** (a2): a bigger boat model (about 1.3x or what reads right), her seat and ride, and the wharf trip re-framed.
6. **Buildings** (a6 note): survey which buildings and interiors read wrong around her, and propose the remodel list with stills on a page *before* remodelling. Then remodel what David approves.
7. **Residents** (a3): move them onto her body system, refitting hair and outfits.
   - **The "dress her" API (this lane owns it; coordinator 2026-11-28).** Her body can't wear any creator option today: hair, the face atlas and outfits are skinned to the v7 Puppet rig (`rig.ts` `mergeLook`) and nothing refits them to R15. Build it in `ModelBody`: hair, painted face and outfits from a `CharacterLook`, one refit pipeline shared by the player and the residents.
   - creator-v2 mocks with a creator-only stand-in (hair rigid on Head, a face decal, tinted parts) and will consume this API as "look in, dressed body out".
   - It is pulled forward after David picks a creator-v2 direction. Until then keep the order in Next.
8. **The switch:** her body becomes the player's default body (off the dev switch). This needs David's go.
9. **Glider and campfire** (a11, a12).

## Status

- Phase 1 (body runtime) built, on review: page https://claude.ai/artifact/C51vU4XRnWqM5b7BqrouFx (`specs/evidence/body-2m/page-1/`, capabilities db and comments, marks in its `approvals` collection). Commit 4b1916070 plus the page commit.
- `Character.tsx`: the clip state machine, holds, upper body and held items are `ClipRig`, shared by today's `Puppet` and her `ModelBody`; `HeldGear` draws the weapon, tool and leaf for either.
- `ModelBody.tsx` loads `r15_dl_<build>_g15_h115_clips.glb`: today's 73 clips retargeted (stand-ins) with 7 Studio clips laid over by name (Sit, Study, Sleep, SitWarm, DanceStomp, Wave, Glide). Sockets carried over by `retarget-r15.mjs`; tools and leaf at today's world size (`SOCKET_SCALE`). Seat lift: `modelSeatHeight(clip)`, measured on her body at load, used by `PlayerAvatar` and `interiorShared` seats.
- Every interior draws her behind `?body=` (HQ, shop, museum, temple, home via `InteriorPlayer`; cafe via `PlayerAvatar`; the wharf shack is only reachable on `/lab/interior?room=wharf`).
- Converter (`roblox-anim.mjs`): the Spine/Chest/clavicle pose tree works on her rig; fixed two gaps with tests: a rig without those bones lost the torso's turn (walks up the pose tree now), and AnimationConstraint and Bone joints were not read (they are now).
- Not on her yet: the classes v2 verb library, the volleyball and sushi-staff clip files, afterimages (dash ghosts), fade, face animation, LOD. Remote players, residents and the boat ride frame are later phases.

## Page 1 marks (David, 2026-11-28)

- Approved: poses, one-shots, hand sockets, interiors, stand-ins, the converter.
- **motion** (approved with a note): "pose choices are good but needs to be more fluid and natural, transition between movements should feed sooth". Smooth the blends between clips (crossfade times, easing, no snaps between poses) and loosen the poses with follow-through.
- **glide** (redo): "the posing and micro movements should make it feel more natural, the leaf needs to be bigger and remodeled". Redo the Glide clip in Studio with micro movements (sway, breathing, legs trailing, small corrections), and remodel the leaf bigger for her.
- In chat: "the fishing rod and tools need to be bigger in the avatars hand". Phase 3 comes first.

## Next

1. Merge `origin/main` in first: the rods' per-rod in-game scale (rod-touchup) and fishing landed there (5221df56a).
2. **Phase 3 first:** rod, net, shovel, pickaxe, line and bobber bigger in her hand (`SOCKET_SCALE` in `ModelBody.tsx`, the per-rod scale), fishing working on the pier. Show before and after.
3. The motion and glide notes above, with the leaf remodel.
4. Phase 2 (numbers).
5. One page for 2 to 4 (page 2).
6. Redo the 66 stand-ins in Studio as their phases reach them (the list is on page 1: locomotion and air, slide, holds, fishing, foraging, emotes, dances, legacy combat).

## Tools and gotchas

- Studio (tethos-kit, placeId 126658128217801): `ReplicatedStorage.BodyAnims` (= `art/roblox/kit/BodyAnims.luau`), preview rig `Workspace.BodyClips.Her` (a copy of the kit's imported R15; FishingCam untouched), sequences in `ServerStorage.RBX_ANIMSAVES.Her`. Saved as place version 15.
- AnimationConstraint rigs do not pose in Edit mode: preview in Play (start_stop_play), disable the FishingCamPreview client script and drive `workspace.CurrentCamera` from the Client datamodel.
- Getting clips out of Studio: `BodyAnims.toXml(seq)` per sequence, joined, zstd-compressed and base64'd with `EncodingService` (7 clips: 353 KB of XML, 8.6 KB of base64), decoded locally with `base64 -d` and `zstd -d`, split into `art/characters/r15/studio/her/*.rbxmx`.
- Rebuild her clip file: `art/characters/r15/README.md` "Her clip file" (retarget first, then roblox-anim with `--hip 2.93`; the retarget overwrites the Studio clips).
- Shots: `specs/evidence/character-run/shoot.mjs` sessions `p1-*` (steps `force`, `play`, `event`, `drag`; session `path`). Dev hooks in `ModelBody`: `?bodyheld=<tool key>`, `?bodyleaf=1`, `window.__body`, `window.__bodyForce`.
- The `?girth=`/`&head=` comparison switch was removed from `ModelBody` (row 346 settled it); `R15Preview` still has its own.
