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

- Arrival traced: `lib/game/arrival/sequence.ts`: aboard (fade in on Bram's boat) > creator (the reflection) > clearing > crossing (5 golden-hour shots) > landing > tutorial. The creator still sits right after the fisherman pulls you out (lore: the wash-up), so the concept holds.
- **Finding (sent to the coordinator):** her body wears nothing from the creator yet. `ModelBody.tsx` says "no outfits, hair or painted face yet". The look parts are skinned to the v7 Puppet rig, and nothing refits them to R15.
- Old work on `game/creator-water` (Oct 17, not merged): the boat lists toward you, a two-bone arm IK grips the gunwale, fish under the water, wood materials. It predates reflection-waves (the rolling wave on main). Ideas to reuse; don't merge it.

## David's decisions

(none yet for this lane)

## Coordinator's decisions

- 2026-11-28: the stand-in plan for the mocks is approved. Hair goes rigid on the Head bone, the face is a projected decal, and tinted parts stand in for the outfit, all creator-only with ModelBody untouched. The page says which parts are stand-ins. The real "dress her" API (hair, face and outfit refit to R15) belongs to **body-2m**, as part of its phase 7 (one pipeline for the player and the residents), pulled forward once David picks. Keep the scene on a narrow interface (look in, dressed body out) so the real API slots in.

## Next

1. A creator-only stand-in body (`CreatorBody`: look in, dressed body out). Her GLB with the look's skin colour, today's hair meshes rigid on her Head bone, the painted face projected onto her head, and her parts tinted as the outfit.
2. The directions as staging presets in `ReflectionScene` (pose, where she is in the boat, camera per category framing), plus a dev lab page that mounts the creator alone.
3. Stills: each direction at a face category and an outfit category, desktop and phone.
4. The review page, then stop and report.

## Tools and gotchas

- Her GLBs are untracked: copy `art/characters/r15/out/r15_dl_*_g15_h115*.glb` from the character-run worktree (done once here). They're served by `/api/lab/r15/<file>`.
- `ModelBody`'s dev default is `boy` (`?body=girl` for the girl, `?body=old` for the Puppet). The body-2m lane calls the player "her" (the girl build in `specs/character-2m-audit.md`).
- `progression.md` and the rewritten `lore.md` are only on origin/main: read them with `git show origin/main:specs/progression.md`.
