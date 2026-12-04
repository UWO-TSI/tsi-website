# SFX map

Audio pass, item 3 (ledger row 125): peaceful, crafting and combat events
mapped onto the existing CC0 files (`CREDITS.md`) so nothing is silent while
real generated SFX are pending.

## Peaceful loop (already wired)

| Event | Existing SFX | Where |
|---|---|---|
| Foraging (polish, `specs/polish/forage-craft-museum.md`): every find, bug, dig, craft and recipe | the reward card's `confirm` (lower and fuller the rarer, `lib/game/reward.ts` rewardSound); the Bag's fly-in and a full bag are silent | `RewardCard.tsx`, `BagButton.tsx` |
| Tree shake | each push `footstep` (1.25 to 1.45, 0.42 to 0.26) as a rustle; the drop's landing `footstep` (0.62 fruit, 0.8 branch; 0.6) as a thud | `VillageLife.tsx` |
| Rock struck, dig, lift | strike `click` (0.62, 0.75) + `footstep` (0.5, 0.45); the spade `footstep` (0.6, 0.8); into the hand `click` (1.55, 0.45); a flower's petals `footstep` (1.45, 0.3) | `VillageLife.tsx` |
| Rare tell, bug flees, net through the air | `confirm` (1.9, 0.22) once in range; `footstep` (1.7, 0.45); `footstep` (1.5, 0.45) | `VillageLife.tsx`, `DefaultIslandWorld.tsx` |
| Flower pick on the applicant island | `confirm` | `FlowerPickFX.tsx` |
| Puddle step (rain) | `footstep` (1.35, 1.1) | `lib/game/movement/juice.ts` |
| Dropping into a slide | `vb-dive` (1.15, 0.55) under `slide-scrape` (1, 0.5) and `footstep` (0.6, 0.6); out of a dash `blip4` (0.8, 0.6) too | `PlayerAvatar.tsx` |
| Museum donation settles, guided glide lands | `confirm` (1.25, 0.55); `confirm` (0.9, 0.8) | `MuseumInterior.tsx`, `GlideGuide.tsx` |
| A fish given at the sushi bar: its stamp lands on the menu | `stamp-heavy` (synthesised: `art/audio/synth_stamp.py`), at the hit | `SushiSheets.tsx` (BoostTrack `onLand`) |
| Shop till counting | `click` (1.65 rising, 0.3; the last 0.5) | `ShopCounter.tsx` |
| Missing (no blips, no doors; listed in `specs/polish/forage-craft-museum-questions.md`) | leaf rustle, fruit thud, rock clink, shovel scrape, pickup pop, cork, paper unroll, hammering, craft jingle, coin clink, museum chime, puddle splash, bug wings, bag full | |
| Fishing (polish, `specs/polish/fishing.md` §6) | the bite's "!" `bite`, `bite-legendary` or `bite-divine` by hook tier (synthesized: `art/audio/synth_bite.py`, `lib/game/fishing.ts` HOOK); the meter's max cast `confirm`, the reel bar knocking its end `click` (0.75, 0.4), the catch card developing `confirm`; nothing else (no blips, no doors: the gaps are listed in `specs/polish/fishing-questions.md`) | `FishingOverlay.tsx`, `FishReveal.tsx` |
| A rod's awakening (rods round 10) | the build-up `aw-riser` (cut dead at the hush), a heartbeat `aw-heart` on each pulse beat (rising), the hit `aw-impact` at the burst, and the strike from outside: `aw-thunder` (lightning, the Tempest) or `aw-wave` (a wave, the Tidewarden), all synthesized (`art/audio/synth_awaken.py`); `confirm` at the reveal | `components/game/RodAwakening.tsx` |
| Collection page turn | `click` / `blip1` | `CollectionBook.tsx` |

## Crafting (already wired)

| Event | Existing SFX | Where |
|---|---|---|
| Recipe learned, craft complete | the reward card's `confirm` | `RewardCard.tsx` |
| Hammer blows at the bench, the bottle's cork | `click` (0.82 to 0.92, 0.7) a blow; `click` (1.8, 0.7) | `Workshop.tsx` |

## Combat (wired 2026-10-01, combat polish 3)

The encounter pushes cues (`rt.cues`, `lib/game/combat/runtime.ts`) and the
ruins scene plays them (`CUE_SOUND` in `components/game/combat/RuinsScene.tsx`)
through `AudioManager.playSFX(name, { rate, gain })`, so the Sound settings
(master, effects, mute) apply. `rate` re-pitches a file (below 1 is lower and
longer), which is how one CC0 file serves two cues. One of each cue per frame;
a crit replaces the hit; windups play only within 10 units. Chosen without
listening: they need ears at the playtest.

| Event | SFX (rate, gain) | Notes |
|---|---|---|
| Swing: sword, wraps | `footstep` (1.5, 0.7) | The manifest's placeholder whoosh, quicker |
| Shot: bow, revolver | `click` (0.7, 0.7) | |
| Bolt: staff | `blip2` (0.8, 0.5) | |
| Charm wisp | `blip1` (1.2, 0.5) | |
| Hit landed | `blip3` (0.8, 0.9) | As mapped |
| Crit | `blip3` (0.62) + `click` (0.85) | Lower hit plus a crisp tick |
| Hurt | `exit` (1.35, 0.75) | The door knock, shorter: a thud |
| Dodge | `blip4` | The kit's dash sound: one dash everywhere |
| Enemy windup | `blip1` (0.7, 0.4) | Quiet; within 10 units |
| Enemy defeated | `confirm` (0.75, 0.6) | As mapped, lower than the crafting chime |
| Boss stagger | `exit` (0.6, 1) | Deep knock |
| Boss defeated | `enter` (0.6) + `confirm` (0.6) | |
| Ability cast, mission start/complete | not wired | Outside combat polish 3 |

## Still to generate (Higgsfield or ElevenLabs; CC0 packs remain the fallback per row 125)

Keep this list as the manifest: prompt, model and loudness noted once
generated, normalised to match the existing CC0 set (SFX target
**-16 LUFS integrated, true peak ≤ -3 dBFS**, mono, short one-shots).

- Footsteps per surface: grass (have — generic `footstep.ogg`), wood/plank,
  stone/tile, sand, water splash
- Combat: sword swing (light/heavy), hit/impact, block/parry, dodge whoosh,
  enemy defeat (distinct from crafting's `confirm`), boss stagger, enrage
  roar, level-up fanfare
- Crafting: hammer tap, saw/whittle, distinct "item crafted" chime (current
  `confirm` is shared with too many other events)
- Cafe bell (block-end chime currently reuses `confirm` — row 169 wants a
  bell specifically; see `specs/audio-pass-questions.md`)
- Doors: a second door variant (current `enter`/`exit` are shared across
  every building)
- Rustle (bushes/tall grass), pickup (generic item get, distinct from
  `blip1`), forage dig
- Seasonal ambience beds: rain, wind/snow, gentle breeze — layered under the
  time-of-day bed, so far unauthored (see `web/lib/game/audio.ts`
  `ambientCandidates`, which already tries `{phase}-{weather}.ogg` /
  `{phase}-{season}.ogg` before the base file and stays silent-extra until
  they exist)

## Shop merch (shop phase 2)

| Event | SFX | Where |
|---|---|---|
| Pressing the TSI keycap keychain's keycap (in the shop and in the merch view) | `keyswitch`: its own file, `keyswitch.ogg`. The press at 0 and the return at 0.11 s, in step with the keycap (`lib/game/keychainSwing.ts` PRESS). It's a synthesized stand-in (`art/audio/synth_keyswitch.py`); David is recording the real one, and that recording replaces this one file under the same name. | `KeycapKeychain.tsx` |

## Beach volleyball (wired 2026-10-30, game/volleyball)

| Event | SFX | Where |
|---|---|---|
| Every contact (serve, bump, set, jump set, dig, block, spike) | its body (`vb-serve`, `vb-bump`, `vb-set`, `vb-dig`, `vb-block`, `vb-spike`) and its timing grade's layer (`vb-perfect`, `vb-good`, `vb-early`, `vb-late`); early a touch higher and softer, late lower and softer | `lib/game/volleyball/sfx.ts` |
| The ball down; out; the net; the tape | `vb-boom` (by speed); `vb-sand` + `vb-out`; `vb-net`; `vb-tape` | same |
| Jumps, dives, slide dives | `vb-takeoff`, `vb-touchdown`, `vb-dive`, `vb-slide` | same |
| The serve | `vb-charge` ticks up the meter, `vb-max` at max power, `vb-toss`; a missed press `vb-whiff` | same |
| Points, the win, "Mine!", the rally's heat | `vb-point` / `vb-point-them`, `vb-win`, `vb-call`, `vb-heat` (every other touch from the 4th) and `vb-fire` (the 6th) | same |

All self-made and CC0 (`SOURCES.md`, `art/audio/synth_volleyball.py`).
