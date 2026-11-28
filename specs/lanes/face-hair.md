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
   - David rejected round 2's attempt. That was creator-v2's `web/lib/game/character/dressHer.ts` `faceUvs` on `game/creator-v2`, painted from David's `Face_Eye_*` / `Face_Mouth` markers. Read it to learn what went wrong; don't build on it blindly.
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

## Next

1. Audit what face, hair and clothing assets exist and how they are rigged today (v7 Puppet). Work out what fitting each one needs on her head and body.
2. Face round 1, self-QA, then page 1 for David.
