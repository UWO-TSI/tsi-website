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

(none yet for this lane)

## Coordinator's decisions

- 2026-11-28: the stand-in plan for the mocks is approved. Hair goes rigid on the Head bone, the face is a projected decal, and tinted parts stand in for the outfit, all creator-only with ModelBody untouched. The page says which parts are stand-ins. The real "dress her" API (hair, face and outfit refit to R15) belongs to **body-2m**, as part of its phase 7 (one pipeline for the player and the residents), pulled forward once David picks. Keep the scene on a narrow interface (look in, dressed body out) so the real API slots in.

## Next

1. Wait for David's marks on page 1 (`ArtifactData list approvals` on the page URL).
2. After the pick, the build: keep the picked stage, delete the other `STAGES` and the dev `?stage=` switch, and make her the creator's body when body-2m's switch (phase 8) lands.
   - Body-2m owns the real "dress her" API (phase 7, pulled forward). Swap `CreatorBody`'s stand-in dressing for it, and delete the hidden lender `Character`.
3. Studio (ask the coordinator first): the lean or kneel pose at the gunwale; for C, the stand-up clip and the camera move between framings; the reflection's per-category camera eases.
4. Rebake the option tiles (`ThumbBaker`) on her head. Today they show the old head.
5. Open for David (on page 1): offer the girl and boy builds in the creator? Body sliders (row 343)? A wet, dripping look for the wash-up?

## Tools and gotchas

- Shots: `LANE=game/creator-v2 /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh devserver specs/evidence/creator-v2/run.sh <abs out dir> <name>:<stage>:<category>[:<w>x<h>][:<choices>][:<body>] ...`. It starts dev on port 3187 and stops only that server. `FIT=` and `STAGES=` JSON tune live (`window.__creatorFit`, `window.__stages`). Any Bash call past 180 s goes to the background on its own: run it with `run_in_background` and wait for the notification.
- On 2026-11-28 the dev server's first start found `node_modules` incomplete. Next ran `npm install` itself, which rewrote `web/package.json` and `package-lock.json` (reverted with `git checkout`). Check `git status` after a first dev start.
- Composing page images: `magick ... +smush 12` (side by side) and `-smush 14` (stacked). `-splice` with `-gravity center` cuts white bars through the middle.

- Her GLBs are untracked: copy `art/characters/r15/out/r15_dl_*_g15_h115*.glb` from the character-run worktree (done once here). They're served by `/api/lab/r15/<file>`.
- `ModelBody`'s dev default is `boy` (`?body=girl` for the girl, `?body=old` for the Puppet). The body-2m lane calls the player "her" (the girl build in `specs/character-2m-audit.md`).
- `progression.md` and the rewritten `lore.md` are only on origin/main: read them with `git show origin/main:specs/progression.md`.
