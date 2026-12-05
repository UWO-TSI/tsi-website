# Character 2 m audit: what reads wrong next to her

Lane `game/character-run`, round 5, 2026-11-26. Ledger row 346 (David: "i lied keep it at 2m just remodel things around me and change the camera to be higher up"). Her body: David's girl model at girth 15 with the head at 1.15x, 2.07 m measured in the game (`?body=girl&girth=15&head=1.15`). The world keeps its numbers; things get remodelled around her. Today's character is 1.36 m (`CHARACTER_HEIGHT`, `web/components/game/character/Character.tsx:44`); she is 1.52 times that.

Stills: page 5 (`specs/evidence/character-run/page-5/`). Paths are `web/` relative. World numbers and their file:line also sit in `specs/world-scale-audit.md`.

Priority: **P1** seen in the first 10 minutes of play (the boat in, Bram's walk, the plaza, the first catch at the pier, the HQ), **P2** common, **P3** rare. Fix kinds: remodel, re-place, number, new body (move onto her body system).

## The root cause behind most items

`components/game/character/ModelBody.tsx` (the dev body) reads only speed, yaw and rate (`ModelBody.tsx:39-51`). It plays Idle, Walk and Run and nothing else: no sit, sleep, study, warm-up or dance poses, no one-shot clips, no held tools or weapons, no glider leaf, no fishing rig. `PlayerAvatar.tsx:816` hands `held` and `leaf` only to the old character. And the interiors (HQ, shop, home, museum, temple, wharf shack) draw the old 1.36 m character whatever `?body=` says (`components/game/interiorShared.tsx:226`); only the cafe uses `PlayerAvatar`.

So the first job is not a remodel: it is putting her body on the full character runtime (a hand socket, the poses and clips, the leaf), in every scene. Items 2, 4, 5, 6, 11, 12 and 13 depend on it.

## Items

| # | Item | Measured problem | Fix | Effort | Priority |
|---|---|---|---|---|---|
| 1 | The body runtime | Idle, Walk, Run only; interiors draw the old body (above) | New body: hand socket `Socket_R_Hand` on her rig, the Sit / Study / Sleep / SitWarm / DanceStomp poses and the one-shot clips retargeted (the Studio pipeline already does Idle, Walk, Run), `held` and `leaf` passed to her, and `interiorShared.tsx:226` drawing her | 3 to 5 days | P1 |
| 2 | Boat and the wharf trip | She stands in the boat with her shins sunk into the bench. `SIT_LIFT` 0.009 is worked out for the 1.3 scale (`components/game/wharf/useTripBoat.ts:29`); `RIDE_PIVOT` seated 0.3, standing 0.45 (`PlayerAvatar.tsx:149`). The boat is 3.0 m long, its gunwale 0.46 m above the water and the bench 0.34 m (`lib/game/wharf.ts:30-38`): seated, her shoulders would sit about 1.0 m above the gunwale where today's character shows head and shoulders | Number (sit lift from her seat height, pivots) once she can sit; remodel the boat about 1.3x (David's call: today it reads as a dinghy under her) | 0.5 day numbers, 1 to 2 days remodel | P1 |
| 3 | Residents | Every other character is 1.36 m (`CHARACTER_SCALE` 1.3, `Character.tsx:43`; residents `NPC.tsx:551`). She is 1.5 times their height; Bram's walk-along and every talk frame her looking down at them | New body: residents, keepers, cafe staff, remote players and bots on her body system; their looks (hair, outfits) refit to it. Until then, keep them as they are | 2 to 4 days (looks are the bulk) | P1 |
| 4 | Held tools and fishing | No rod, net, shovel or pickaxe shows on her; no line or bobber; the fishing logic still runs. Tool lengths are fitted to the 1.36 m hand: rod 1.08 m, net 1.03, shovel 0.86, pickaxe 0.64 (`lib/game/tools.ts:15`, `Character.tsx:793-803`). The first task on the HUD is "Make your first catch" | New body (socket) then number: tools 1.3 to 1.5x via `HELD_GRIPS`; the hook "!" at 2.1 in character space (`components/game/character/FishingRig.tsx:58`) and the cast arc heights (`lib/game/fishingRig.ts:103`) up to her | 1 to 2 days | P1 |
| 5 | Interiors (HQ, shop, home, museum) | They draw the old body; with her in, ceilings are fine (HQ entry 4.3, shop and home walls 3.2, cafe 4.0) and the inner doorways have no lintel; the HQ admin door is 2.3 m (89% of her) | New body (item 1); then no remodel needed for headroom | in item 1 | P1 |
| 6 | Benches, stools, chairs | She stands inside the bench: the sit lift is `seatLift(clip, seatY - floor, CHARACTER_SCALE)` (`PlayerAvatar.tsx:309`). Seat tops: plaza bench 0.5 (`lib/game/defaultIsland.ts:318`), log bench 0.51, study chair 0.4, stool 0.6, bench 0.5 (`lib/study/seats.ts:31-43`), sushi stool 0.6 (`lib/game/sushiBar.ts:15`). For a 2.07 m body a seat of about 0.5 to 0.55 reads right, so the seats can stay | Number: the lift from her own hip height once she can sit; no remodel | 0.5 day | P2 |
| 7 | Railings and fences | Jetty rope posts 0.85 m, rope at 0.66 (`art/wharf/build_jetty.py:91-103`): 32% of her height, knee to thigh. Rustic fences 0.91 and 0.99 m (`defaultIsland.ts:137`), 44 to 48%, about right | Remodel the jetty posts and rope to about 1.05 and 0.9 m; fences stay | 0.5 day | P2 |
| 8 | Counters and tables | Shop counter top 0.74 ("hip-high" for 1.36 m, `lib/game/shopLayout.ts:77-80`), 36% of her, mid-thigh. Sushi counter 0.84, study tables 0.6 and window counter 0.8 (`seats.ts:39-43`). A counter for her is about 1.0 m, a table about 0.85 | Remodel: counters and tables about 1.3x in height (tops), seats stay | 1 to 2 days | P2 |
| 9 | Stamina arc (and nameplate) | The arc is hard-coded to the old body: 1.36 x 0.45 = 0.61 m up, radius 0.435 (`components/game/HudBars.tsx:39, 46-47`), so on her it rings her hips. The nameplate already uses her height (`PlayerAvatar.tsx:820`) and is not shown for your own player in the member world; the sit note sits at a fixed 2.1 (`:857`) | Number: read her height | 1 hour | P2 |
| 10 | Collision column | The player is a 0.2 m radius column (`lib/game/movement/sim.ts:175`). Her hips are about 0.48 m wide at girth 15 (half 0.24) and her shoulders with arms about 0.64 m, so she can push 4 cm (hips) to 12 cm (arms) into walls; there is no headroom check anywhere | Number: R about 0.26, then re-run the walk audits (doors and the jetty stair are over 1 m wide) | 0.5 day | P2 |
| 11 | Glider leaf | No leaf on her; the sim still glides her in Idle, banked about `GRIP_Y` 0.754 (`PlayerAvatar.tsx:146`), her thigh, not an overhead grip. The leaf is drawn 1.35 to 1.56 m long for the 1.36 m body (`Character.tsx:775-781`) | New body (leaf in her hand), number: `GRIP_Y` and the effect heights (+0.95 `:550`, +0.9 `:669`) to her raised hand, the leaf about 1.4x | 0.5 to 1 day | P2 |
| 12 | Campfire | Ring 0.83 across, logs 0.51, sit ring 2.1 m with 8 places, dance ring 2.9 m (`lib/game/campfire.ts:13-27`): spacing still fits her. She has no SitWarm or DanceStomp, so she is carried round the dance ring in Idle | New body (poses); numbers stay | in item 1 | P3 |
| 13 | Fishing reach | `CAST_REACH` 2.6 m to the nearest water cell (`lib/game/fishingSpots.ts:15`), throw 0.6 + 2.0 x power (`lib/game/fishingCast.ts:9-11`): positions only, they work for her. Her rod would reach further, so the throw could open a little | Number: throw about 1.2x, optional | 1 hour | P3 |
| 14 | Talk and interaction radii | Talk 1.9 m, step-back 1.3 (`lib/game/residentTalk.ts:22-29`), notice 4.5 / face 3.4 / chat 2.6 (`NPC.tsx:56-60`), door rings 1.4 to 2.0 (`DefaultIslandWorld.tsx:602-616`), bench 1.3. All work by position; with her longer stride a ring is crossed in fewer steps | Number: about 1.2x, optional | 1 hour | P3 |
| 15 | Stairs and steps | Jetty treads 0.117 rise by 0.53 (`art/wharf/build_jetty.py:71-75`), step-up 0.3, mantle up to 1.15 (`sim.ts:85, 93`). For her the treads read small but fine (a real stair is 0.17 rise for a 1.75 m person) | None now | none | P3 |
| 16 | Door frames outside | Shop, HQ and museum door leaves 2.38 m (87% of her), cafe 2.64, sushi gate 2.42: tight but she fits | None now; revisit with the remodel | none | P3 |

## The P1 list

1. The body runtime (her body on the full character system, interiors included).
2. The boat and the wharf trip (sit, then a bigger boat).
3. Residents on her body system.
4. Held tools and fishing.
5. Interiors drawing her (part of 1).

Order: 1 first (it unblocks 2, 4, 5, 6, 11, 12), then 2 and 4 together (the first ten minutes are the boat in and the first catch), then 3 (the largest art job). The P2 numbers (stamina arc, collision, seat lifts) are an afternoon once 1 lands; the P2 remodels (jetty rail, counters, tables) wait for David's references.

## Total size

About 8 to 13 days: 3 to 5 for the body runtime, 2 to 4 for residents, 1 to 2 for tools and fishing, 1 to 2 for the boat, 1 to 2 for counters and the rail, and a day of numbers and walk audits.

## The higher camera (round 5 proposal)

Dev switch `?pitch=<rad>` sets the follow camera's default tilt (`web/lib/game/devWorldScale.ts`, `web/lib/game/orbitCamera.ts` `DEFAULT_PITCH`; the tilt band opens up to fit it). Measured at 1440x900 with her at 2.07 m; "in view" is the ground inside the screen's corners.

| Setting | `?pitch=` | `?cam=` | Her share of the screen height | Ground in view | Seen ahead of her |
|---|---|---|---|---|---|
| Today | 0.60 (34.4 deg) | 1 | 0.16 | 1381 m2 | 35 m |
| 1/4 | 0.70 (40.1 deg) | 0.62 | 0.249 | 293 m2 | 14 m |
| 1/5 | 0.70 | 0.75 | 0.199 | 429 m2 | 17 m |
| 1/4 | 0.80 (45.8 deg) | 0.56 | 0.253 | 166 m2 | 10 m |
| 1/5 | 0.80 | 0.68 | 0.199 | 245 m2 | 12 m |
| 1/4 | 0.90 (51.6 deg) | 0.50 | 0.256 | 103 m2 | 7 m |
| 1/5 | 0.90 | 0.60 | 0.202 | 149 m2 | 9 m |

Every option shows a fifth or less of the ground today's camera does, mostly because she is drawn bigger. Clips for each are on page 5.
