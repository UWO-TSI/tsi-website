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

- **All three pages approved (page 3 round 4: every card approved by David, 2026-12-04). Lane wrapped for merge: origin/main merged in, gates run (see Wrap-up).** The clothes remodel is next, in a fresh lane (see Clothes remodel, handoff). origin/main d0fc558de (blindfold, flower crown, crystal circlet removed) is merged in. Page 1: https://claude.ai/artifact/HtS1NY67LVc9bmqKSAHPQS, page 2: https://claude.ai/artifact/GXcnEC6ffK34kNLQiTmr4H, page 3: https://claude.ai/artifact/N7KRZTnRuPEADnzQuM1FMm. Evidence `specs/evidence/face-hair/page-N/` (spec.json and the card webps are committed; index.html and the r* stills stay local).
- **The module** ("look in, dressed body out"): `web/lib/game/character/herDress.ts` `HerDress(root, atlas)`, then `setLook(look)` and `update(dt, clip, motion)` each frame. One per drawn rig: it re-materials the rig it is given, so build it in the same memo as the rig (Strict Mode runs memos twice; a second memo dressed the same rig twice and showed the unused dress's white materials).
  - Skin: every part and the head take the look's skin colour (MATTE physical, as the face).
  - Face: today's painted face (face.ts slots, faceMaterial.ts shader) on her own `Head_Geo`, no shell, no seam. David's `Face_*` meshes hidden. Blink, talk, expressions as today; `keepFace` for players.
- **The chart** (`web/lib/game/character/herFace.ts`): the v7 head's arc-length face chart (`art/characters/base/head_shape.py` face_chart) measured on her mesh: a radius grid round the head's bbox centre (rays, outermost hit), U and W integrated along parallels and meridians, one scale for both. The scale puts today's eye anchors exactly on David's eye markers; his mouth marker then lands at W 0.889 (girl) / 0.922 (boy) against the anchor's 0.904 (about 5 mm), his brows at 0.444 against 0.474. Triangles wrapping round the back get an off-canvas UV. About 0.8 s per head geometry, cached per source geometry.
- **Her fit** (`HER_FACE`, `herFaceFit`; face.ts `HeadFaceFit` laid over David's per-face FIT): eyes grow up to 1.3x toward the size of his own eye meshes, capped at 0.36 canvas across or down (a one-cell pair by height only), so big styles stay at 1.0; mouth 1.1x, accents 1.1x; `mouthDown` per mouth (buck_tooth 0.14, pill 0.09: cells drawn high over their anchor). Sized by the cells shown (an expression's or talking mouth). Today's character is unchanged (default `NO_HEAD_FIT`).
- **Wired:** `ModelBody` takes `look` (PlayerAvatar and interiorShared pass it) and dresses her with the world atlas (512). Seen in the world (card "world").
- Gates: tsc clean; eslint clean on changed files; vitest `lib/game/character` + `components/game/character` 263 pass, 3 fail (the known `RodAura.test.ts` failures from main, see body-2m lane file). `herFace.test.ts` 8 tests (chart on a sphere, back triangles off-canvas, the fit's cap, pair, mouth drop).
- Not done yet: brows layer (face_v7 `brows`) is not drawn by faceSlots today, on any head; left as is. creator-v2 has not slotted the module in.

## David's decisions

Page 3 round 4 marks (2026-12-04, relayed by the coordinator): every card approved, no notes: face-pieces-4, fixes-close-4, hats-all-styles-4a, hats-all-styles-4b, hats-before-after-4, hats-over-hair-4, hats-short-4. With the carried cards (glasses-3, glasses-today-3, close-dots, glasses-hair-a/b, hats-long, hats-volume, hats-buns, woven) all of page 3 is approved, so pages 1, 2 and 3 are all approved.

Page 3 round 3 marks (2026-12-04, relayed by the coordinator), verbatim:
- glasses-3, glasses-today-3, hats-all-styles-3b: approved.
- face-pieces-3 (redo): "kitty bigger and slightly lower"
- fixes-close-3 (redo): "delete the blind fold"
- hats-over-hair-3 (redo): "bear hood isnt smoothly cut / strawhat still buggy around the bangs coming out"
- hats-all-styles-3a (redo, no note): bear hood, cowboy, red band straw and woven. It follows from the note above.
- hats-short-3 (redo): "delete flower crown and circlet"
- Coordinator: a separate light lane (branch game/remove-headwear) deletes the blindfold, flower crown and crystal circlet from the whole game on main. Not here: drop them from her fit data, cards and tests; merge origin/main when told it is there. kitty_bow_glasses bigger than 0.6 (about 0.68), slightly lower, centred between her eyes, clear of her skin (state the min gap). Bear hood: find and fix the ragged cut at the hood's opening and rim on all 32 styles (ray grid resolution or the 4 mm inset). Red band straw: bangs come out cleanly below the brim on all 32 styles. Re-check cowboy and woven. Stills (bear hood and straw close-ups front, 3/4, side, back, reflection on short, long, afro, buns; hats-all-styles for the 4 hats on all 32; kitty close-up) to the coordinator BEFORE republishing page 3 at the same URL with round 4 card ids, approved cards carried. Clothes after page 3 is approved, in a fresh agent.

Page 3 round 2 marks (2026-11-29, relayed by the coordinator), verbatim:
- hats-over-hair-2 (redo): "remove all custom hats such as sunhat hap straw hatwitch hat, delete them from the game and all traces of it"
- hats-all-styles-2a, hats-all-styles-2b, hats-short-2 (redo, no note): they follow from the removal.
- glasses-2 (redo): "square shades lower"
- face-pieces-2 (redo): "kiutty glasses bigger and centered, bandage make it wap the head properly"
- fixes-close-2, glasses-today-2: redo, no note. They follow.
- Earlier approvals stand: close-dots, glasses-hair-a/b, hats-long, hats-volume, hats-buns, woven.
- Coordinator: a separate light lane removes the in-house hats (sun hat, cap, straw hat, witch hat, any other in-house hat) from the whole game on main. Not here: on this branch, drop those four from her hat fit, the cards and the tests; when main has the removal, merge origin/main and resolve. The remaining hats are the Roblox accessories (bear hood, crew visor, cowboy, woven, drawn top hat, propeller cap, red band straw hat, others): keep the hat-over-hair logic for them. square_shades lower (lenses over her eyes like the other glasses). kitty_bow_glasses about 0.6 scale (between "too big" at the old size and 0.5), centred between her eyes, bow kept. Blindfold wraps her head as a snug band of consistent thickness, front, sides and back (simplify to its main band if the layers can't wrap); report the max gap. Rebuild the hat cards without the four. Stills to the coordinator before republishing page 3 at the same URL with round 3 card ids, approved ones carried.

Page 3 marks (2026-11-28, relayed by the coordinator), verbatim:
- Approved: close-dots, glasses-hair-a, glasses-hair-b, hats-long, hats-volume, woven.
- hats-buns: approve, "some of the bangs are slightly cut off near the top".
- hat-hides-hair (redo): "no i want the hat with the hair style, it can overlap, to the hat hair cut logic thing so the top doesnt pop out but the bangs still show"
- hats-short (redo): "the hands you provided should be cut, and the fin one should show the hair"
- glasses (redo): "glasses too big, some are going through the facem, remoive 1 and 2 glasses"
- glasses-today (redo): no note.
- face-pieces (redo): "bandage not on face, grass not in mouth, monacle in falce, kitty glasses too big, bandage not on face properly"
- Coordinator's reading: drop hidesBackHair for her (the hat is worn with the chosen hairstyle; the cut keeps the crown from popping through while the bangs and length show below the brim; overlap is fine), for the sun hat, cap, straw hat, witch hat and bear hood across all 34 styles; the cut stops above the fringe (fixes the buns' bangs). hats-short: "hands" = hats, the hair under them is cut so it doesn't poke out, the "fin" hat (bear hood, Finn the Human) shows the hair. Glasses scaled down to her face, every frame and arm clear of the face surface (checked numerically against her head mesh). Remove glasses 1 and 2 (round, square) from what she can wear and what the creator offers, keeping catalogue ids and DB rows; report whether any member owns them. Bandage on the face surface, grass stalk in her mouth at the mouth anchor, monocle in her eye socket on the face, kitty glasses scaled down. Republish page 3 at the same URL with new card ids for the redone cards.

Page 1 round 2 and page 2 marks (2026-11-28, relayed by the coordinator), verbatim:
- Page 1: every card approved, including angles, eyes-2, eyes-all-2, mouths-2, mouths-all-2 and motion-2.
  - eyes-2: approve, "close dots too close" (close_dots' two dots spread further apart, toward a normal eye spacing, keeping the style).
  - motion-2: approve, empty note: the blink stays.
- Page 2: every card approved, no notes. The long card's hair-motion question got no answer: coordinator reads it as "rigid is fine for now", hair motion left out.
- Coordinator: next is the close_dots spread, then hats and glasses (page 3, with the close_dots fix). Clothes after page 3 is approved, in a fresh agent. creator-v2 is slotting HerDress/herHair into the reflection creator: don't change the module's API without telling the coordinator.

Page 1 marks (2026-11-28, relayed by the coordinator), verbatim:
- Approved: reflection, accents, faces, boy, world.
- size: approve, "1.3" (HER_FACE.eyes stays 1.3, capped as shipped).
- skins: approve, "keep skin 8 for darkest".
- eyes (redo): "close dots need to be lower, stare needs to be further apart, dot lash slightly higher, mochi slightly higher, raise all lower eyes slightly higher"
- mouths (redo): "make sire some aretn cut off like drumstick is cut off" (make sure none are cut off; drumstick is)
- motion (redo): "dont use any of these faces"
- angles: unmarked.
- Coordinator: do the redos as per-option fit data so a head refit still works; self-QA every eye and mouth front, 3/4 and side; send the coordinator the stills before republishing page 1 at the same spec path (approved cards carried, redone ones marked). Hair (page 2) starts after the redo is on the page.

## Page 1 redo (round 2: approved 2026-11-28)

- **Eyes:** per-style fit data in `HER_FACE.eyeUp` / `eyeApart` (face.ts `HeadFaceFit.eyesUp`, `eyesApart`). Low styles raised by 0.6 of their drop below the default's eye line (measured: the ink's bounding-box middle at its size on her head, David's own FIT included), at most 0.08; teary_closed left (its tears pull the measure). close_dots -0.14 (to the line, by eye), stare 0.04 apart. Mochi and doll lash come up through the same rule (0.059, 0.056).
- **Mouths cut off:** the atlas had them cut, not the head. `face_set_305.py` drew each part only on the face canvas [0, 1]; now an eye or mouth reaches up to `REACH` 0.2 past it (accents keep the old clamp: their anchor is their centre, and they were approved). Rebuilt with `build_face.py` (Blender headless): page 2 grew 3648 to 4096 px; 76 cells pixel-identical (checked old against new on each anchor), page 1 byte-identical, anchors unchanged. Grown: drumstick, drool, open_smile, long_drool, tired_drool, jagged_shout; eyes cat_wide, big_shiny, teary_closed, doll_lash, nervous, sleepy, chill (left). Synced to web by hand (sync-character-assets.mjs's face steps: copy the PNG and JSON, cwebp lossless the 512). look.test.ts's canvas-bounds test now allows REACH. This changes today's character's atlas too (the same cells, now whole). drool also sits 0.07 higher on her head (`mouthDown` -0.07): drawn wholly under its anchor, it ran off her chin.
- **Motion:** her face never swaps to another face: `HerDress` runs its FaceAnimator with `keep` (no clip expressions or emote mouths, for the residents too) and strips a forced `expression`; talking steps between the look's own mouth and `HER_FACE.talk` = small_open (David's, from his approved Dizzy face) instead of today's T1 to T4 (`FaceAnimator.talkCells`, default today's). Blink kept on styles that have blink frames (asked on the card).
- Stills: `specs/evidence/face-hair/page-1/r2/` (sheet_eye, sheet_mouth: every style front, 3/4 at 42 deg, side at 80 deg; eye_marked, mouth_cut: the marked ones; sheet_motion: rest, talk, half, closed on three looks).

- Republished at the same URL (version 2) after the coordinator checked the stills. Redone cards have new ids (`eyes-2`, `eyes-all-2`, `mouths-2`, `mouths-all-2`, `motion-2`), so David marks them fresh. The approved cards are carried with their ids and marks; round 1's card images are in `page-1/r1/`. The motion card asks whether the blink should go ("no blink" in the note). The mouths card says today's character has the 13 cells whole too.
- square_dots and tiny_dots draw one dot lower than the other: that's David's art (checked against `face/source/david/_previews/eyes.png`), left as is (coordinator's check).

## Hair (page 2, round 1: approved 2026-11-28)

- **Page 2:** https://claude.ai/artifact/GXcnEC6ffK34kNLQiTmr4H (`specs/evidence/face-hair/page-2/`, `spec.json` builds it from `r1/`; capabilities db and comments, marks in `approvals`, empty at publish). Cards: styles-a, styles-b, styles-c, headwear (the five hair-list styles with headwear built in, labelled as this step, not the hats step), fringe (before and after the eye-line remap), long (with the question: hair motion later, yes or no), backlight, reflection, world.
- Coordinator check, vkei and emo_layers backs looking see-through: compared on today's character in the same look (`/lab/dress?body=today`). It's the sky lighting white and silver hair from behind; the strands are solid. Her bare back shows below the hair, where today's character wears its tee. Said so on the backlight card.

- `web/lib/game/character/herHair.ts`: every head piece is fitted to today's skull (V8_Head in the base GLB, skull.json centre) and skinned 100% to Head (all 34 checked). Each vertex keeps its direction from the head centre and its height over the scalp, measured on both heads with `headSurface`. It lands on her head scaled by `k` (mean radius ratio, about 1.07). Latitudes are remapped so today's eye line (-14.1 deg, from its face-shell UVs) lands on hers (-7.5 girl, -3.7 boy), which lifts the fringes clear of her eyes. Below LOW (-35 deg) the heads' difference is held, so long hair hangs whole. Normals kept.
- `HerDress.setHead(parts, scenes, todaysHead(base.scene), BODY_MATERIAL)`: merges each head piece as today's body does (rig.ts mergeLook: tints, hair map, David's FIT), carries it, adds `HER_HAIR` (per style), and hangs it rigid on her Head bone (boneInverse x bindMatrix). `onHead`: catalogue `skull` and slot back/bangs or group head/face. So hats and glasses already ride along, but have not been QA'd (the next step).
- `HER_HAIR` (herHair.ts `HairFit`: x, y, z, and below-chin `back`/`out` easing over FLARE 0.18 m): long_scruffy {back .04, out .06}, curly_pigtails {back .1, out .06}, braided_pigtails {back .04}, buns_braid {out .06}. These are the least that clears her torso and upper arms in the rest pose on both builds. They were found by a probe that counts carried vertices inside her parts (a 2-of-3 ray parity vote; R15 parts are open at the joints): `/private/tmp/claude-501/fhp/clip_probe.mjs` (scratch; it needs herFace.ts and herHair.ts copied with `.ts` imports). Known: boy curly_pigtails rests about 1 cm into the tops of his shoulders (22 of 3,794 vertices).
- Exports added: `Character.tsx` `BODY_MATERIAL`, `HAIR`. ModelBody wears the hair (world atlas, useDeferredValue while a style loads). `/lab/dress` shows head pieces from `?look=`.
- Stills: `specs/evidence/face-hair/page-2/r1/`: hair_a, hair_b, hair_c (all 34: front, 3/4, side, back, above, reflection mirrored), clear (the four long styles, full length), world (her as the player).
- Tests: herHair.test.ts (scale and scalp height, eye-line remap, below-chin easing). Character lib 235 pass; tsc and eslint clean.

## Hats and glasses (page 3, round 1: marked 2026-11-28, see David's decisions)

- **Page 3** (head e126d5ae0)**:** https://claude.ai/artifact/N7KRZTnRuPEADnzQuM1FMm (`specs/evidence/face-hair/page-3/`, `spec.json` builds it from `r1/`; capabilities db and comments, marks in `approvals`, empty at publish). Cards: close-dots, hat-hides-hair (a question for David), glasses, face-pieces, glasses-today, glasses-hair-a/b, hats-short/long/volume/buns, woven.
- **close_dots:** `HER_FACE.eyeApart.close_dots` 0.12. Dot centres about 0.33 canvas apart, against 0.52 for normal eyes. The coordinator checked it.
- **Hat cut:** `HerDress.setHead` now applies the covering hat's `_HATCUT` to a full hairstyle, as `Character.tsx` `lookPieces` does. Before, hair poked through the crowns.
- **Colour atlas:** Roblox accessories (`colour`) drew white on her: only Character loaded the lazy atlas. `Character.tsx` now exports `COLOUR`, and ModelBody and /lab/dress call `COLOUR.ensure()` when a head part has `colour`. creator-v2 needs the same line beside its setHead; the coordinator is passing it on.
- **Glasses:** per-piece `HER_HAIR` data. Carried, they sat 4 to 5 cm under her eyes. `y` lifts the lenses until they frame her eyes, matching today's character (checked side by side). New optional `HairFit.tilt` pitches a piece back-up about her head centre (`fitPoint`'s optional `centre`; normals turn with it), so the arms rest on top of her ears instead of running through them. Monocle `{x .012, y .01}`. Blindfold, wheat stalk and bandaids are unchanged. The API changes are additive and were reported to the coordinator.
- **Checked, left as is (on the cards):** hidesBackHair hats (sun hat, cap, straw, witch, bear hood) hide the whole style and show their own brown tuck (ruling 20). The hat-hides-hair card asks David to choose: keep the tuck, tint it to the look's hair colour, or cut only the crown and let long hair hang below the brim. The flower crown and cat ears sink into big hair, the same on today's character. The woven hat's tassels, chin strap and open slats are the model's own, the same on today's. Her ears show inside the bear hood. The kitty bow glasses are wide and droop past her cheeks, as drawn.
- Gates: tsc clean; eslint clean on changed files; herHair.test.ts adds a tilt test (hair and face tests 14 pass).
- Worker rounds: none. The work was fit judgement on stills plus small fixes, done by hand.

## Hats and glasses (page 3, round 2: marked 2026-11-29, see David's decisions)

- **Same URL, version 4:** https://claude.ai/artifact/N7KRZTnRuPEADnzQuM1FMm. `spec.json` builds it from `r2/`, with the approved cards carried from `r1/` under their old ids. New card ids: hats-over-hair-2, hats-all-styles-2a, hats-all-styles-2b, hats-short-2, glasses-2, face-pieces-2, fixes-close-2, glasses-today-2. The coordinator checked every still and passed them.
- **Hats over her hair:** `look.ts` `wornParts` and `resolveParts` take `hatsOverHair` (default false, so today's character is unchanged). `herDress.ts` `herHeadParts(look)` is what her callers pass to setHead (ModelBody and /lab/dress use it; creator-v2 should too). It keeps the hairstyle under a hat or hood and drops retired parts. A hidesBackHair hat draws without its own M_Hair tuck.
  - The baked `_HATCUT` is no longer used on her. For any covering hat (`hatCut` or `hidesBackHair`), `herHair.ts` `hatShell` measures the carried hat's inner surface round her head centre: 61x120 rays, nearest hit, one ray of grace at the edges.
  - `tuckUnderHat` then draws every hair vertex at or past it to 4 mm inside the hat. Cutting triangles left shards on low-poly styles (messy boy), so it moves vertices instead.
  - The shell is cached per transfer, hat and fit.
- **Glasses and face pieces:** new optional HairFit fields:
  - `scale`: shrinks the front and hinges, easing to none at her head's centre plane. A skin piece shrinks evenly.
  - `clear`: anything nearer her head than this is pushed out along its ray.
  - `hug`: a skin piece keeps this fraction of its height over the head, read on the real surface with no LOW hold. HerDress.conform then lays it onto her head mesh, ray by ray.
  - Dev `window.__herClear`: per face piece, [min, max] height over her head mesh, printed by shoot.mjs.
  - Measured (min to max): thin 4.4 mm, half rims 4.1, shades 3.8, rimless 4.7, kitty 3.8, monocle 3.0, bandaids 3.0 to 3.0, blindfold 4.0 to 16.8 (its outer wraps; below hug 0.4 the layers collapse and look torn). The wheat stalk is -8 mm, its end inside her mouth.
  - Before the fix, the half rims were 5.5 cm inside her head.
- **Retired:** `retired: true` on acc_glasses_round and acc_glasses_square in both catalogues (art and web). `offered()` returns false for them and herHeadParts skips them; today's character still draws them.
  - Prod (coordinator): no inventory owners, 0 saved looks wearing them.
  - Residents in residentRoster.ts and cafe.ts wear them. The creator's Accessories icon is acc_glasses_round.
  - A kit.py rebuild of the accessories section would drop the flag: re-add it.

## Hats and glasses (page 3, round 3: marked 2026-12-04, see David's decisions)

- **Same URL, version 5:** https://claude.ai/artifact/N7KRZTnRuPEADnzQuM1FMm. `spec.json` builds it from `r3/` (local), with the approved cards carried from `r1/`. New card ids: hats-over-hair-3, hats-all-styles-3a, hats-all-styles-3b, hats-short-3, glasses-3, face-pieces-3, fixes-close-3, glasses-today-3. The lede says the carried hats-long, hats-volume and hats-buns images still show the four removed hats. The coordinator passed the square shades and the kitty glasses. The blindfold backing was its fix: it asked for no more stills.
- **Merge:** origin/main 7226d7370 is merged in. It removed the sun hat, cap, straw hat and witch hat everywhere. The flower crown, crystal circlet, cat ears, visor and ushanka stay. Main deleted `skull.ts`, so herDress keeps the skull centre inline (`SKULL_CENTRE` [0, 0.7755, 0]). DefaultIslandWorld: main's sheet list plus our dev R15Preview line.
- **Hats left:** the covering hats are the bear hood (hidesBackHair) and hatCut: propeller cap, drawn top hat, cowboy, woven, red band straw, crew visor. All 7 are QA'd on all 32 styles. The crew visor's mic boom and the woven hat's chin strap belong to the models.
- **square_shades** y 0.05 to 0.022: the lenses sit on the other glasses' eye line.
- **kitty_bow_glasses** scale 0.6, x +0.008. The source frame is off centre. Now the bridge is midway between her eyes. Nearest point 2.0 mm off her face.
- **Blindfold** (`HER_HAIR.acc_bandage_blindfold` { y .01, hug .45, band .003, widen 1.3, backing [0.36, -0.3] }), in herDress.ts:
  - New HairFit `band`, `widen` and `backing`. `layers()`: connected sheets ranked by size, biggest innermost (ranking by height reordered with the fit).
  - `conform` lays each layer at band + 0.8 mm x rank over her real head mesh, with radial normals. `widen` stretches each layer about its own middle height.
  - `backing()`: a generated closed ring of 240x20 cells, eye line +0.36 to -0.3 rad. It sits 0.5 mm under the first layer (2.5 mm), conformed ray by ray so it rides over her ears. Its attributes are copied from the main wrap's vertex nearest the median uv: the cloth colour.
  - Max gap: backing 2.5 mm, wraps 3.0 to 6.2 mm, outermost pin link 10.2 mm (round 2: up to 16.8 mm).
  - Why the backing: the source is torn strips with holes modelled in, and her skin and eye showed through. Keeping only the main wraps was worse: the two full loops are mostly holes. The card offers a clean remodel through the asset pipeline.
- Gates: tsc clean, eslint clean, character vitest 264 pass.
- Plans and sheet scripts were scratch (`/private/tmp/claude-501/fhp/`: a_her.json, a_today.json, b.json, c1.json, c2.json, sheet2.py). Hat tiles use fov 40 at [0, 1.86, 0]. Bare head = hair_baby_sprout. Reflection = cam [0, 1.6, 1.22], mirrored.
- Worker rounds: none (fit judgement on stills, by hand).

## Hats and glasses (page 3, round 4: published as version 6, stopped for David's marks)

- **Merge:** origin/main d0fc558de is merged in (the blindfold, flower crown and crystal circlet removed game-wide; no conflicts). Her fit data, cards and tests no longer name them: `acc_bandage_blindfold` left HER_HAIR, and its band machinery went with it (HairFit `band`, `widen`, `backing`; herDress `layers()`, `backing()`, LAYER, BACKING). `conform` is back to the plain skin lay.
- **kitty_bow_glasses** { x .008, y .039, scale .68, clear .005 } (round 3: y .045, scale .6): bigger and 6 mm lower, bridge still midway between her eyes. Nearest point 4.4 mm off her skin (`__herClear` [0.0044, 0.0975]).
- **Hat tuck rebuilt** (herHair.ts `hatShell`, `tuckUnderHat`; David: "bear hood isnt smoothly cut / strawhat still buggy around the bangs coming out"). What was wrong, measured on close-ups:
  - the round 3 shell was read at the nearest of 61x120 rays (3 degree steps, no interpolation) with a one-ray min "grace", so the cut ran in stair steps one ray wide;
  - every vertex past the shell was set to the same radius, so layers collapsed into one sheet and tall tufts flattened into flakes;
  - the straw hat's crown sits inside her forehead: its nearest hit there was inside her skin, so the bangs under it were pulled under her skin and came back abruptly below (bangs cut half-way, jagged).
- The new shell: 91x180 rays, each triangle tested only against the rays round its own lat/lon box (Moller-Trumbore, both sides; about 50 ms a hat, was about 860 ms with three's Raycaster at this grid). The nearest hit *outside her skin*. Then a cone envelope (SLOPE 0.8 per metre of arc) over the hits, so the limit never steps (crown to brim) or stops (a brim's edge, a hood's opening), and `w`, the hold, easing to 0 over FADE 3 cm past the hat's edge. Both read bilinear.
- `tuckUnderHat(hair, shell, head)` squashes each vertex's height over her scalp into the gap under the hat with a soft knee (as is up to 0.6 of the gap, then easing toward it), so layers keep their order. Hair is never pushed under her skin by the hat.
- **Hood** (`HER_HAIR.acc_bear_hood { snug: 2 }`, HairFit `snug`): past its rim the limit drops 2 m per m of arc to 4 mm over her skin, and the hold eases over 8 cm (SNUG_FADE), so the hair in the opening lies flat under the rim. Not for brims (it would press long hair below a brim in). Tried: fade 1 cm (tufts stand out over the rim), fade 6 cm or slope 2 alone (no change on the afro's flakes).
- **Coordinator's check of the first stills:** fix the afro's toothed tufts under the hood and its bits under the straw and cowboy brims, and the straw's back. Done with a per-style flag, `HER_HAIR.hair_freeform_afro { hatHides: true }` (HairFit `hatHides`): a volume style sinks 3 mm under her skin instead of squashing. Triangles wholly under it are dropped. This applies under the hat, in a hood's opening, and up to HIDE_FADE (30 cm) below a hat's edge, where shell `up` says the nearest hit is level or above. Through a visor's open top (nearest hit below) it still squashes and puffs out. So the afro stays hidden under every closed hat and hood.
  - Tried first: hide any vertex squashed more than 8 to 30 mm past the gap. It holed the fringes of short tufts, buns and long scruffy under the hood and left the afro's flakes, so it was dropped.
  - Easing the afro out below the brim only shortened its tufts into stubs.
  - The straw's back ends with short tufts are the style's own nape, the same as with no hat (checked side by side, `r4/leftovers_check.jpg`). Left as is.
- Left as is: the woven hat shows hair through its open slats (the model's own).
- Tests: herHair.test.ts tuck test rewritten (squashed under the cap, eased at the edge, left 30 degrees below; a volume style sunk and its covered triangle dropped). Gates: full tsc clean (heavy lock); vitest lib/game/character + components/game/character 264 pass; eslint clean.
- Stills: card images in `page-3/r4/` (local). Scratch in `/private/tmp/claude-501/fhp/`: c_bear, c_straw (front, 3/4, side, back, reflection on short tufts, long scruffy, afro, double buns), ba_bear, ba_straw (round 3 against round 4), all_a1/all_a2 (bear, cowboy, straw, woven on all 32, front and back), all_b (top hat, propeller, visor), c_short (12 head pieces), c_face, c_kitty. Plans from `plan.py`, sheets from `sheet.py` and `allsheet.py`.

## Wrap-up (2026-12-04)

- David approved every page 3 round 4 card, so pages 1, 2 and 3 are all approved. Marks recorded under David's decisions.
- origin/main 62a1580f3 merged in with no conflicts (main's changes: occluder-fix lane, `occluders.ts`, `photo.ts`, `labelLayout.ts`, `defaultIsland.ts`, `DefaultIslandWorld.tsx`, a small `PlayerAvatar.tsx` change; none touch the character code).
- Gates after the merge: `tsc --noEmit` clean; eslint on the 37 changed .ts/.tsx/.mjs files: 0 errors, 1 warning (`KeyPeek` unused in `app/lab/gui/page.tsx`, inherited from the character-run base, not from this lane); vitest `lib/game/character` + `components/game/character` 16 files, 264 tests pass (the `RodAura.test.ts` failures from main did not show).
- **Nothing changes for players.** There is no `HER_BODY_DEFAULT` flag in the tree (not here, not on main or game/character-run). Her body is chosen by `DEV_BODY` in `ModelBody.tsx`, which is null unless `NODE_ENV === "development"` (and `?body=old` forces null in dev), so every production build draws today's Puppet through `Character`. Nothing in this lane's code runs on that path: `HerDress`, `herHair` and `herFace` are reached only from `ModelBody`, and `face.ts` takes `NO_HEAD_FIT` by default. One still of today's character (messy hair, skin 3, front and 3/4, `/lab/avatar?sheet=look`), origin/main against this branch with `?body=old`: `specs/evidence/face-hair/wrap/today-before-after.jpg` (left pair main, right pair this branch). They match to the eye; about 1% of pixels differ, along the hair's edge (the live hair sway on a different clock).
- The branch is cut from game/character-run, so it carries body-2m's work (52 commits ahead of main, including `Character.tsx` and `ModelBody.tsx`). Merging face-hair to main merges that too: the coordinator's call.

## Clothes remodel, handoff (for a fresh lane)

Not started. The deletion was never committed here: all 25 catalogue outfits and their 20 meshes are still in the tree.

**What `herDress.ts` exposes for clothes: nothing yet.** `HerDress(root, atlas)` knows her skin, her painted face and her head pieces (`setHead`, `herHeadParts`). Its constructor puts one MATTE skin material on every non-head mesh of her rig (`root.traverse`, all but `Head_Geo` and the hidden `Face_*`). `setLook(look)` takes only skin, eyes, mouth, extras and place. `ModelBody.tsx` never reads `look.top`, `bottom`, `onepiece` or `shoes`. The head pieces are the template for what a garment API should look like: a `setOutfit(parts, scenes, ...)` beside `setHead`, one merged mesh on her skeleton, keyed so an unchanged look costs nothing.

**What the old clothes do on her body: they do not show.** She is bare skin from the neck down (R15 parts: `UpperTorso`, `LowerTorso`, the arms, hands, legs, feet; model `art/characters/r15/out/r15_dl_{girl,boy}_g15_h115_clips.glb`, served in dev by `/api/lab/r15`). The old garments are skinned to today's Puppet skeleton and cut to its proportions (a 1 m body), so they would not fit even if loaded. They still draw on today's character (`Character.tsx` through `rig.ts mergeLook`), the creator and the residents, which is why the deletion cannot reach main before the remodelled set replaces them.

**Where things live.**
- Look data: `web/lib/game/character/look.ts`. `CharacterLook` holds `top`, `bottom`, `onepiece`, `shoes`, `acc`, `colors`; `PARTS` come from `web/data/characters/character_catalog.json` (`outfits`: 25 entries, each `{id, slot, name, glb, tris, materials [{name, tint:"outfit", default}], hidesBackHair, hides, bodyCut}`; `designs`: the design atlas, 16 cells). `DEFAULT_LOOK` wears `top_tee`, `bottom_shorts`, `shoes_slipon`; `STARTER_PARTS` and `membersOnly` (`top_tsi_zip_hoodie`) decide what a new account owns.
- Meshes: `web/public/assets/characters/v6/outfits/{top,bottom,onepiece,shoes}/*.glb` (7 tops, 6 bottoms, 3 one-pieces, 4 shoes) and `outfits/designs.webp`. Sources and builders: `art/characters/outfits/` (`build_outfits.py`, `fit_sheet.py`, `render_fit.py`). clothing-v2 (`specs/lanes/clothing-v2.md`): one universal mesh per garment type, a design is paint (a cell of the atlas) over the garment's tint; several catalogue ids share one mesh. `bodyCut` is the garment's bit in the body skin's `_BODYCUT` marks: skin under a worn garment is not drawn.
- Keep: catalogue ids and DB rows (members own clothes bought with gems, never lost). Only the meshes go. Check `partRef`, `inventoryRefs` and `membersOnly` in look.ts, and `app/api/profile`, before dropping an id.

**The pattern to copy (hats over hair, fit data per piece).**
1. Carry from today's shape to hers. Hair and hats are authored on today's skull and moved onto her head by `transfer`/`carryGeometry` (`herHair.ts`), with her own per-id fit in `HER_HAIR` (herDress.ts), typed by `HairFit` (herHair.ts: `x y z back out tilt scale hug snug hatHides clear`). Fit is data per piece, never baked into a mesh, so a new head or body refits by editing numbers. A garment needs the same: a carry from the old garment's body (or from a fresh body-space authoring) onto her R15 parts, plus a `HER_CLOTHES` table of per-id fit.
2. Layering. `herHeadParts` wears a hat over the chosen hairstyle; `hatShell` builds a ray grid (91x180, bilinear, cone envelope `SLOPE` 0.8, `FADE` 3 cm) round the hat's inner surface, and `tuckUnderHat` squashes whatever is inside it under the brim with a soft knee and never under her skin. A top over a bottom, a coat over a top and a skirt over legs are the same problem: shell of the outer garment, tuck the inner one, with a per-piece flag where a style cannot squash (`hatHides`).
3. Conform to her real surface. `conform` (herDress.ts) lays a piece onto her head mesh ray by ray, keeping its height with a minimum `clear`; `clearance` reports the least and greatest gap (`window.__herClear` in dev). Check a garment the same way against her body parts (numbers, not eyes).
4. Dev hooks and stills: `/lab/dress` with `window.__herHair`, `__dressLook`, `__dressCam`, `shoot.mjs` plans, contact sheets (see Tools and gotchas). Self-QA every garment front, 3/4, side, back, on the girl and boy builds and in the reflection framing, in every clip's extreme pose (arms up, sit, crouch, glide), before a page.

**Open questions for David or the coordinator.**
- Which garments return, in what order, and do old ids keep their name and price (no new rows) or fold into fewer meshes?
- Her body is 15 rigid-ish R15 parts: do garments skin to the same bones and bend at the joints, or is each garment one skinned mesh with its own cuts (sleeves, hems) that need the body skin cut under them (`_BODYCUT`-style marks on her parts, or hide whole parts)?
- Does the remodel use the asset pipeline as scoped (a style sheet, ElevenLabs references, a blueprint per garment, /delegate)? No references exist yet, and no model starts without David's.
- Boy and girl builds: one garment set fitted to both, or two fits (as `HER_FACE` does per build)?
- The Puppet stays the live body until her body is the default, so the old meshes stay on main. When is the cutover, and does the creator-v2 lane or the residents' lane (body-2m phase 7) need a `setOutfit` before the remodel is done?
- Held items and tools use her sockets (`ModelBody` `SOCKET_SCALE`): sleeves must not clip the hands in the tool clips.

## Next

1. The clothes remodel, in a fresh lane (see the handoff above).
2. Not done: the brows layer (face_v7 `brows`) is not drawn by faceSlots on any head.

## Tools and gotchas

- `/lab/dress?body=girl|boy|today[&markers=1]` (dev; `today` renders today's character in the same look, to compare): her body dressed from a look, alone. Hooks: `window.__dressLook(json)`, `__dressCam {pos, at, fov}`, `__dressFace` (FaceOverride), `__herFaceFit` (lays over the fit), `__dressReady`. `?markers=1`: her model as built with David's face meshes.
- Stills: `LANE=game/face-hair withlock.sh devserver specs/evidence/face-hair/run.sh <plan.json> <out>` (dev server on 3194, `shoot.mjs`: one page load, a list of shots `{name, look, cam, face, fit}`). `run.sh --sh <script.sh>` runs a script from the repo root against the same server (several plans in one lock).
- In-world: body-2m's `specs/evidence/character-run/run.sh <out> face-girl` (port 3491) shoots her as the player.
- Her GLBs and David's models are untracked: copied (APFS clone, `cp -c`) from `../character-run/art/characters/r15/{out,models}`. `web/node_modules` was missing in this worktree: cloned the same way from character-run.
- `/lab/dress?events=halloween` wears event pieces (witch hat, cat ears). `window.__herHair` ({ part id: HairFit }) lays over HER_HAIR when the head pieces are set; shoot.mjs `hairFit` sets it per shot.
- zsh does not word-split `$VAR` in `for a in $VAR`: use `${=VAR}` or list the words inline.
- Contact sheets were built with PIL (`magick montage` has no font here).
- Hat tuning: to try shell or tuck constants, add a temporary `globalThis.__hatTuck` read in herHair.ts plus a per-shot `tuck` in shoot.mjs that sets it and swaps to an empty look first (setHead caches on the look key). Both were removed after round 4; the browser-lock run is about 3 to 5 minutes for the server alone, so batch shots per run.
- Page: `python3 ~/Developer/claudebrain-tools/review-page/mkpage.py specs/evidence/face-hair/page-1/spec.json` (its image paths pointed at scratch renders, now deleted: rebuild from the committed webps if needed).
