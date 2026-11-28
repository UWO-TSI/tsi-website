# Lane: face-hair

Branch `game/face-hair`, cut from `game/character-run` at a803f64be. Worktree `.claude/worktrees/face-hair`. Agent type: uwotsi-lane.

## Why (David, 2026-11-28, wardrobe page 2 https://claude.ai/artifact/CSJnDfAgaQppyWRpMotm18)

Scene, crouch and face cards, verbatim: "what the fuck did you do to the characters face, you need to do it properly before showing to me, the pose needs to be natural, character holding the edge of the boat, less of the body showing and leaning out, we need to redo face placements and hair placements before reflection creator, have reflection creator just be the posing of the character and start a new branch for face placements and hair placement"

Shirts card: "delete all the clothes we have they nolonger fit the new model, we need to remodel the clothes"

Face and hair on her 2 m body come before the reflection creator. The creator-v2 lane now does the posing only.

## Scope

1. **Face placement on her head.** Her body is in `ModelBody.tsx`: 2.07 m, R15, with the head at 1.15x as a stand-in.
   - Every face option (eyes, mouth, brows, accents) sits right on her head from every angle.
   - No seam, no missing parts, nothing smeared or stretched.
2. **Hair placement on her head.**
   - Every hair option fits her head: no clipping into the scalp or face, the fringe clears the eyes, and it is sized for the 1.15 head.
   - Hats and glasses come after hair.
3. **Clothes.**
   - Delete the old clothes, then remodel them for her body. The remodel uses the asset pipeline: a style sheet, ElevenLabs references, a blueprint per garment, and /delegate.
   - Commit the deletion on this branch, but **don't merge it to main until the remodelled set replaces it.** The Puppet is still the live default body.
   - Members own clothes bought with gems, which are never lost: keep the catalogue ids and DB rows. Only the meshes go.
4. **One module** with a "look in, dressed body out" API, so creator-v2 and the residents (body-2m phase 7) can slot it in.

## Rules

- **Self-QA before David sees anything.** Take close-up stills of every face and hair option: front, three-quarter, side, and in the reflection framing. Nothing goes on a page until you would ship it.
- **The head stand-in.** David's head reference is still pending. Build for the 1.15 stand-in, and keep the fit data per option so a new head can be refitted.
- **Order:** face, then hair, then clothes, with a review page for each step (review-page tools: `~/Developer/claudebrain-tools/review-page`).
- **Disk:** the disk was full on 2026-11-28. Keep big outputs out of git, and delete scratch renders once they are on a page.

## Status

- **Page 1 (the face) on review, stopped for David's marks:** https://claude.ai/artifact/HtS1NY67LVc9bmqKSAHPQS (`specs/evidence/face-hair/page-1/`: `spec.json` and the card webps; capabilities db and comments, marks in `approvals`, empty at publish). Cards: angles, reflection, size, eyes, mouths, accents, faces, motion, skins, boy, world.
- **The module** ("look in, dressed body out"): `web/lib/game/character/herDress.ts` `HerDress(root, atlas)`, then `setLook(look)` and `update(dt, clip, motion)` each frame. One per drawn rig: it re-materials the rig it is given, so build it in the same memo as the rig (Strict Mode runs memos twice; a second memo dressed the same rig twice and showed the unused dress's white materials).
  - Skin: every part and the head take the look's skin colour (MATTE physical, as the face).
  - Face: today's painted face (face.ts slots, faceMaterial.ts shader) on her own `Head_Geo`, no shell, no seam. David's `Face_*` meshes hidden. Blink, talk, expressions as today; `keepFace` for players.
- **The chart** (`web/lib/game/character/herFace.ts`): the v7 head's arc-length face chart (`art/characters/base/head_shape.py` face_chart) measured on her mesh: a radius grid round the head's bbox centre (rays, outermost hit), U and W integrated along parallels and meridians, one scale for both. The scale puts today's eye anchors exactly on David's eye markers; his mouth marker then lands at W 0.889 (girl) / 0.922 (boy) against the anchor's 0.904 (about 5 mm), his brows at 0.444 against 0.474. Triangles wrapping round the back get an off-canvas UV. About 0.8 s per head geometry, cached per source geometry.
- **Her fit** (`HER_FACE`, `herFaceFit`; face.ts `HeadFaceFit` laid over David's per-face FIT): eyes grow up to 1.3x toward the size of his own eye meshes, capped at 0.36 canvas across or down (a one-cell pair by height only), so big styles stay at 1.0; mouth 1.1x, accents 1.1x; `mouthDown` per mouth (buck_tooth 0.14, pill 0.09: cells drawn high over their anchor). Sized by the cells shown (an expression's or talking mouth). Today's character is unchanged (default `NO_HEAD_FIT`).
- **Wired:** `ModelBody` takes `look` (PlayerAvatar and interiorShared pass it) and dresses her with the world atlas (512). Seen in the world (card "world").
- Gates: tsc clean; eslint clean on changed files; vitest `lib/game/character` + `components/game/character` 263 pass, 3 fail (the known `RodAura.test.ts` failures from main, see body-2m lane file). `herFace.test.ts` 8 tests (chart on a sphere, back triangles off-canvas, the fit's cap, pair, mouth drop).
- Not done yet: brows layer (face_v7 `brows`) is not drawn by faceSlots today, on any head; left as is. creator-v2 has not slotted the module in.

## David's decisions

- (none yet on this lane's pages)

## Next

1. Wait for David's page 1 marks (the coordinator relays them). The `size` card is the open call: 1.3x capped eyes (shipped) or another size; one number (`HER_FACE.eyes`).
2. Hair (page 2): audit the hair parts (today's v7 Puppet-skinned meshes, `catalog.hair`, mapped hair atlas `hairAtlas.ts`, rig.ts `mergeLook`, Character.tsx `lookPieces`), then fit each style to her head. Plan: carry each vertex from the v7 head to hers radially (direction from the head centre, distance out from the v7 head's surface scaled to hers, using `herFace.ts` `headSurface` on both heads), rigid on her Head bone, plus per-style fit data (the head refits when David's head arrives). The fringe must clear the eyes; long hair must clear her shoulders and back. Self-QA every style front, three-quarter, side, back, above, and the reflection framing, on `/lab/dress`.
3. Then hats and glasses, then the clothes (deletion commit not merged; remodel through the asset pipeline).

## Tools and gotchas

- `/lab/dress?body=girl|boy[&markers=1]` (dev): her body dressed from a look, alone. Hooks: `window.__dressLook(json)`, `__dressCam {pos, at, fov}`, `__dressFace` (FaceOverride), `__herFaceFit` (lays over the fit), `__dressReady`. `?markers=1`: her model as built with David's face meshes.
- Stills: `LANE=game/face-hair withlock.sh devserver specs/evidence/face-hair/run.sh <plan.json> <out>` (dev server on 3194, `shoot.mjs`: one page load, a list of shots `{name, look, cam, face, fit}`). `run.sh --sh <script.sh>` runs a script from the repo root against the same server (several plans in one lock).
- In-world: body-2m's `specs/evidence/character-run/run.sh <out> face-girl` (port 3491) shoots her as the player.
- Her GLBs and David's models are untracked: copied (APFS clone, `cp -c`) from `../character-run/art/characters/r15/{out,models}`. `web/node_modules` was missing in this worktree: cloned the same way from character-run.
- Contact sheets were built with PIL (`magick montage` has no font here).
- Page: `python3 ~/Developer/claudebrain-tools/review-page/mkpage.py specs/evidence/face-hair/page-1/spec.json` (its image paths pointed at scratch renders, now deleted: rebuild from the committed webps if needed).
