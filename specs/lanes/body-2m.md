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
8. **The switch:** her body becomes the player's default body (off the dev switch). This needs David's go.
9. **Glider and campfire** (a11, a12).

## Next

Phase 1. Its page shows each pose and clip on her, the hand socket holding a stand-in tool, and every interior drawing her body.
