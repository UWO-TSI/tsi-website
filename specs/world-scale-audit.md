# World scale audit

Lane `game/character-run`, 2026-11-26. Read-only audit: every world-space number a world rescale around the 2.0 m body would touch. Paths are `web/` relative unless they start with `realtime/` or `specs/`. Line numbers are on this branch at commit `9745543dd`.

David asked for a real world rescale (2026-11-25: the world should feel bigger around her, more room than today's character has). Section 9 compares doing that to the world's numbers (option A) with doing its exact visual equivalent in the body's numbers (option B, what the `?world=` prototype on page 2 does). Both look the same on screen; which one ships is his and the coordinator's call.

## 0. Units and what the factor means

- 1 world unit (u) = 1 grid cell = 1 m by convention (`lib/game/grid.ts:24` `TILE = 1.0`, `specs/terrain-law.md:15`). Art is authored in game units at scale 1 (`lib/game/propModels.ts:3`).
- Today's body is 1.36 u (`components/game/character/Character.tsx:43-44`, `CHARACTER_SCALE = 1.3`, `CHARACTER_HEIGHT = 1.045 * 1.3`). The new body is 2.0 u (`components/game/character/ModelBody.tsx:14` `MODEL_BODY_HEIGHT = 2.0`). That alone is x1.47.
- The page-2 prototype (`lib/game/devWorldScale.ts`) reads `?world=f` as "the world f times bigger round the 2.0 m body". So the world-to-body ratio against today is f x 1.36 / 2.0 = 0.68 f. **At f = 1.47 she has exactly today's proportions; f = 1.5 is 1.02x today, f = 1.75 is 1.19x, f = 2.0 is 1.36x.** "More room than today" means f above about 1.5.
- The prototype already does the exact visual equivalent the other way round: world numbers stay, her body and the follow camera shrink by 1/f (`PlayerAvatar.tsx:159`, `:707`; `IslandAtmosphere.tsx:276-279`). Section 9 builds the recommendation on that.

Class column used below:

| Class | Meaning | Option A (world x f, body 2.0 u) | Option B (world kept, body 2.0/f u) |
|---|---|---|---|
| W | world-relative: terrain, buildings, layout, distances between places | x f | unchanged |
| B | body-relative: her size, reach, steps, jump, camera framing | x 1.47 | x k = 1.47 / f (0.98 at 1.5, 0.84 at 1.75, 0.74 at 2.0) |
| D | dimensionless (grades, ratios, multipliers, angles) | unchanged | unchanged |
| F | feel: needs an eye pass whatever the maths says | re-tune | re-tune |

## 1. Grid, terrain and the member world

### 1a. Grid islands (home island, ruins, applicant island, test island, old village)

| Where | Name | Value | Class | Note |
|---|---|---|---|---|
| `lib/game/grid.ts:24` | `TILE` | 1.0 | W | RISK: only 5 files read it (`grid.ts`, `world/history.ts` (unrelated 32-sample undo tile), `CatchBoard.tsx`, `GrassTufts.tsx`, `GridTerrain.tsx`). Everything else assumes 1 cell = 1 u: `Math.floor(x)` cell math in 11 places (e.g. `fishingSpots.ts:12`), `world/terrain.ts:153` `originX + cx`, `world/brushes.ts:135` `cellAt`. TILE is not a working seam today. |
| `lib/game/grid.ts:812-822` | `cellToWorldX/Z`, `worldToCellX/Z` | `origin + c * TILE` | W | The one place TILE is honoured. |
| `lib/game/grid.ts:41` | `LEVEL_STEP` | 0.75 | W | 11 files import it. |
| `lib/game/grid.ts:50,53` | `CLIFF_LEVELS`, `CLIFF_HEIGHT` | 2, 1.5 | W | Must stay above `jumpHeight` and below `jumpHeight + grabReach` (section 3). |
| `lib/game/grid.ts:56` | `WATER_DROP` | 0.078 | W | 14 files import it; also the world's `seaLevel`. |
| `lib/game/grid.ts:67` | `FRINGE_DROP` | 0.188 | W | Cliff grass drape. |
| `lib/game/grid.ts:110` | `SLOPE_SPREAD` | 3 (cells) | D | In cells; follows the cell pitch. |
| `components/game/grid/cliffBlocks.ts:22` | `KIT_SCALE` | 0.1 | W | ACNH dump raw to world. Would become 0.1 f. |
| `components/game/ACNHBuilding.tsx:18` | `ACNH_SCALE` | 0.1 | W | Same. |
| `components/game/grid/GridTerrain.tsx:132` | `FRINGE_OVERHANG` | 0.06 | W | |
| `components/game/grid/GridTerrain.tsx:138-139` | `UV_CELLS_PER_REPEAT`, `UV` | 2, `1/(2*TILE)` | W | Ground texture size per metre. Overlay repeats at `:640`, `:648` are D. |
| `lib/game/homeIsland.ts:14,17` | `HOME_RADII`, `HOUSE` | {12, 10}; half 2.5 x 2.1, door [0, 1.3] | W | |
| `lib/homes-sync/rules.ts:17` | home map | 32 x 32 cells | W | RISK: stored home items are cell indices (section 7). |
| `lib/game/ruins.ts:13-64` | `GATE_PLAZA`, `COURTYARD`, `TEMPLE_STEPS`, `LANTERN_SPOT`, `RUNE_CIRCLE`, `SANCTUM_CIRCLE`, `ESCORT_PATH`, `BOSS_CENTER`, `EXIT_SPOT`, zone ellipses `:40-46`, pillars/rocks/arches/torches/moai `:51-58`, collider radii `:60-64` | 69 decimals | W | Hand-placed combat arena. |
| `lib/game/applicantVillage.ts:7-19,24,28` | spawn [0,0,-7], 16 trees, 22 bushes, 20 flowers, 6 props, map 40 x 40, island radii 17 / 16 | 24 decimals + ~120 ints | W | RISK: live recruitment surface (out of scope unless tasked). |

### 1b. The member world heightfield (`web/data/world/`, `lib/game/world/`)

Objects are placed in metres as `{x, z, yaw, scale}`; y is always sampled from the heightfield (no stored y in any of the 1135 objects).

| Where | Name | Value | Class | Note |
|---|---|---|---|---|
| `data/world/world.json:4-7` | `width`, `depth`, `originX`, `originZ` | 384, 552, -192, -276 | W | Cells (= u). Land spans x -182..131, z -94..204. |
| `data/world/world.json:8` | `resolution` | 2 samples / u | W | `height.png` is 769 x 1105 16-bit. Keep the sample count and lower to 1/u at f = 2, or resample. |
| `data/world/world.json:9` | `heightRange` | [-12, 36] | W | 0.7 mm a quantise step (`world/format.ts:8`). |
| `data/world/world.json:10` | `seaLevel` | -0.078 | W | Duplicated as a literal 5 times (e.g. `ambientFauna.ts:287`, `AmbientFauna.tsx:169`). |
| `data/world/world.json:15-43` | 27 annotations | cell lists | W | Places, house lots, river (`world/places.ts`, `world/cells.ts:48`). |
| `data/world/world.json:44+` | 1135 objects | x, z on every one; `scale` on 817 | W | RISK: hand edited in `/lab/world` since 2026-11-05 (git log), so it cannot just be regenerated from `generate.ts`. 906 props, 52 lamps, 43 barriers, 34 decks, 26 flowers, 18 trees, 11 bugs, 9 landmarks, 9 benches, 8 houses, 1 spawn. |
| `data/world/cells.json` | server cell view | 384 x 552, 1 cell / u | W | RISK: the server's catch checks read this (`lib/game/world/cells.ts:1-6`, `lib/collections/rolls.ts:71-75`). Must be rewritten in step with the PNGs. |
| `lib/game/world/terrain.ts:21,23,25` | `RES`, `SEA_LEVEL`, `HEIGHT_RANGE` | 2, -WATER_DROP, [-12, 36] | W | Defaults for new terrains. |
| `lib/game/world/terrain.ts:37-38` | `MAX_CLIMB`, `ROCK_SLOPE` | 1, {0.6, 1} | D | Grades: unchanged under a uniform scale, wrong under an xz-only stretch. |
| `lib/game/world/terrain.ts:164` | `SHORE_SCALE` | 4 | W | Shore SDF resolution per u. Also `grid.ts:1793` `SHORE_SDF_SCALE`. |
| `lib/game/world/terrain.ts:76-77` | `sampleX/Z` | `x0 + i / res` | W | The natural WORLD_SCALE seam for the heightfield. |
| `lib/game/world/mesh.ts:19,23,24,26` | `CHUNK_CELLS`, `LOD_DISTANCE`, `LOD_HYSTERESIS`, `WATER_MARGIN` | 32, [56, 112, 224], 8, 0.45 | W | Terrain LOD in u. |
| `lib/game/world/convert.ts:19-38` | `CONVERT` | bank 0.35 (D), padRim 1, padEase 2.5, quay {depth 1.4, run 0.6, from 2, to -5, reach 5.5, ease 4}, rock 0.16, rockScale 1.6, shoal.to 16 | W | Editor bake. |
| `lib/game/world/brushes.ts:55,163,190,215` | `BRUSH_RATE`, `CELL_EDGE`, `PAD`, `ROAD` | rates; reach 1, lip 0.35; rim 1, ease 2.5; road width 2.4, shoulder 1.6, smooth 3 | W | `/lab/world` defaults. |
| `lib/game/world/reach.ts:16,18` | `STEP`, `AIR_STEP` | 0.5, 0.2 | W | Reachability audit sampling. |
| `lib/game/world/generate.ts:140-402` | `GRID`, `H` (beach 0.7 .. summit 31), `MAIN`, `RIVER`, `BORDER`, `QUAY`, `SHORE_X` 74, `DOCK`, `SANDCASTLE_Z`, `VOLLEY`, `FIRE_AT`, `PATH`, `PLAZA` {[30,50], r 12}, `MT`, `SPOT`, `SUSHI`, `BEACH`, `LAYOUT`, `HOUSE_IN` 0.84 ... | 669 decimals | W | The generator. Only matters if the world is regenerated (it should not be: see the RISK above). |
| `lib/game/world/generate.ts:357,359` | `BUILDING_SCALE`, `HOUSE_SCALE`, `FOUNTAIN_SCALE` | 1.32, 1.15, 0.75 | W | Baked into world.json objects' `scale`. |
| `lib/game/world/editorTools.ts:106` | `WORLD_BUILDING_SCALE` | 1.15 | W | Editor default for new buildings. |
| `lib/game/world/generate.ts:810` | `PIN_REACH` | 3 | W | |

### 1c. Wharf and jetty (`lib/game/wharf.ts`, dock frame, no scale today)

All of these are offsets in the wharf landmark's frame through `dockToWorld` (`wharf.ts:203-207`), which has no scale term. Adding one there scales the whole table at once.

| Where | Name | Value | Class |
|---|---|---|---|
| `wharf.ts:17` | `SEA_Y` | -0.078 | W |
| `wharf.ts:19-22` | `PIER` | tip -3.5, land 1.12, postX 1.06, postR 0.085, railZ [-3.42, -1.62, -0.28, 1.0], underX 0.84 | W |
| `wharf.ts:30-39` | `BOAT` | scale 0.1, draft 0.47, floor 0.645, seat 0.81, gunwale 0.93, bow 1.9, stern -1.1, beam 1.0, motor [0, 1.25, -1.32] | W (boat) / B (seat height vs her) |
| `wharf.ts:47-56` | `MOORED`, `STEP_AT`, `ASHORE`, `BOARDING` (range 1.6), `BUOYS` | 2.32/-2.92, 0.62/-2.34, 0/1.1, 0/-2.5, [[1.4,-8.6],[9.6,-10.2]] | W |
| `wharf.ts:126,183` | `HULL`, `BUOY_R` | mid 0.4, bow 1.5, stern -0.7, side 0.9; 0.2 | W |
| `wharf.ts:222` | `BERTH` | x -5.3..3.8, z -5.2..-0.8, edge 0.6, depth 1.4 | W |
| `wharf.ts:242-243` | `PIERS`, `GANGWAYS`, `WALK`, `STAIR`, `PLAT`, `WALK_X`, `EDGE` | [0,-3.5],[-10.5,-9.5],[11,-6.5]; [-6,0,6]; [0.6,3.4]; [3.4,6.6]; [9,13.5]; [-14,14.5]; 12.5 | W |
| `wharf.ts:246-266` | `JETTY` deck heights | top 1, low 0.3, land 16, deck y 0.3 / 1, stair rise 0.7, gangway z to 17.3, pile spacing 2.6 | W |
| `wharf.ts:287,297,320,329,334,342` | `BOARD`, `MARKET_BOARDS`, `TACKLE_COUNTER`, `SHED_CLEAR`, `SHIP_SPAN`, `PILE_LANTERN` | 1.6 x 1.05 ...; -2.9/5.35, -8.2/6.5; 0/2.3; 4.2; [-9.1, 12.6]; lift 0.9 | W |
| `lib/game/defaultIsland.ts:75,252,401,404,406` | `WHARF_DECK_LOCAL`, `DECK_SQUARE_HALF`, `DECK_Y`, `WADE`, `DECK_SHALLOWS` | x +-0.9, z -3.5..2; 2; 0; 0.25; 1.5 | W (`WADE` is B: water depth she wades in) |
| `lib/game/world/generate.ts:169` | `DOCK` | x = 74 + 0.8 + JETTY.land, z 46 | W |

### 1d. Curved world

| Where | Name | Value | Class | Note |
|---|---|---|---|---|
| `lib/game/curvedWorld.ts:63-64` | `WORLD_BEND`, `WORLD_BEND_SIDE` | 0.0032, 0.0011 | W | Sink = d^2 x bend, so a world x f needs bend / f for the same skyline. RISK: also baked in the shadow pass (`:29`) and the overview look (`IslandAtmosphere.tsx:314`). |

## 2. Buildings, props, NPCs, colliders

| Where | Name | Value | Class | Note |
|---|---|---|---|---|
| `lib/game/defaultIsland.ts:52-70` | `LANDMARK_INFO` half / door / exit | hq [3.5,2.65] door [0,-3.05] exit [0,-3.95]; shop [3.25,1.8] [0,-2.2] [0,-3.1]; cafe [2.5,2.5] [0,-2.8] [0,-4.3]; oracle [3.4,1.7]; museum [2.5,2.1] exit [0,-3]; ruins [0.4,1.6]; monument [1.1,1.0]; mailbox 0.3; notice/catch [0.75,0.25]; wharf door [0,-2.5] exit [0,1.1] | W | Multiplied by the object's `scale` (`:183-188`, `:207-210`), so they follow a loader-level scale. |
| world.json landmarks | `scale` | 1.32 on hq, shop, cafe, oracle, museum | W | |
| `lib/game/defaultIsland.ts:80,82` | `BRIDGE_DECK_HALF`, `BRIDGE_RAIL_OUT` | [1.9, 1.0], 1.65 | W | |
| `lib/game/defaultIsland.ts:89-116` | `PROP_FOOTPRINT` | ~95 models (bench 0.98 x 0.27 ... lighthouse 9 x 9, barrel 4.85) | W | x object scale (`:281-282`). |
| `lib/game/defaultIsland.ts:127-141` | `PROP_TOP` | ~90 models (bench 0.51, rock-a 0.61 ... lighthouse 38) | W | x object scale (`:452`). What a jump clears: RISK vs `stepUp` and `jumpHeight`. |
| `lib/game/defaultIsland.ts:123` | `FIRE_PIT_RING` | 0.72 (sit 2.1, dance 2.9 in its note `:120`) | W | |
| `lib/game/defaultIsland.ts:149,164-166` | `HOUSE_HALF`, `CHALET_SOLID`, `BUILDING_SOLID` | [2.5,2.1]; [0,1.2,2.35,1.34]; hq [-0.17,-0.75,2.93,1.4], shop, oracle, cafe | W | |
| `lib/game/defaultIsland.ts:170` | `TREE_TRUNK` | 0.65 | W | Not multiplied by scale. |
| `lib/game/defaultIsland.ts:318,324,344` | `BENCH_SEAT_TOP`, `BENCH_SLOTS`, `benchSeat` range | 0.5, [-0.42, 0.42], 1.3 | W / B | A bench x f is a taller seat for her: see section 9 on human-scale props. |
| `lib/game/defaultIsland.ts:364` | `PROBE` | 5 points 0.2 out | B | RISK: duplicates the sim's `R = 0.2` (`movement/sim.ts:175`). |
| `lib/game/propModels.ts:217` | `REMODELLED_PIECE_SCALE` | 10 | W | Dump-scale to game-unit pieces. |
| `lib/game/natureParts.ts:73`, `lib/game/treeFruit.ts:22` | `FLOWER_SCALE`, `FLOWER_SPREAD`, `FRUIT_SCALE` | 0.5, 0.22, 0.72 | W | |
| `components/game/character/Character.tsx:43-46` | `CHARACTER_SCALE`, `CHARACTER_HEIGHT`, `CONTACT` | 1.3, 1.36, rx 0.4 rz 0.34 | B | Shared by the player, residents (`NPC.tsx:7`), keepers, cafe patrons, study seats, bots (`lib/net/botBrain.ts:21`). 25 files read one of the two. |
| `components/game/character/ModelBody.tsx:14` | `MODEL_BODY_HEIGHT` | 2.0 | B | The new body. |
| `components/game/PlayerAvatar.tsx:146,149,820` | `GRIP_Y`, `RIDE_PIVOT`, nameplate | 0.58 x scale; seated 0.3, standing 0.45; height + 0.28 | B | |
| `components/game/NPC.tsx:391,447,553` | hop height, label | 0.38; `CHARACTER_HEIGHT + 0.3` | B | Labels in `Keeper.tsx:130,192`, `CafeOwner.tsx:95,98`, `CafeSweeper.tsx:108,111`, `SpeechBubbles.tsx:140`, `Nameplates.tsx:37` follow `CHARACTER_HEIGHT`. |
| `components/game/HudBars.tsx:46` | bar height | `CHARACTER_HEIGHT * MID` | B | |
| `lib/game/volleyball/court.ts:7-8` | `COURT_SCALE` | 1.36 / 1.75 | B | Real metres to today's body. Would be 2.0 / 1.75 at the new body. |
| `lib/game/combat/data.ts:6,30` | weapon `modelScale` | 1.3 (= CHARACTER_SCALE) | B | |
| `components/game/AmbientLife.tsx:21`, `AmbientFauna.tsx:145`, `peaceful/VillageLife.tsx:70` | `BODY_SCALE`, `CRAB_SCALE`, `BRANCH_SCALE` | 0.012, 1.5, 1.3 | W / B | Critters W; the branch is authored at the rig's scale (B). |
| `lib/game/residentRoutine.ts:38,40,42,47,49` | `BODY`, `RIM`, `PLANT_CLEAR`, `INSIDE_DEPTH`, `SEAT_APPROACH` | 0.3, 8 points at 0.3, 0.85, 0.9, 0.62 | B | Resident collider. |
| `lib/game/residentSpace.ts:9,11,23` | `KEEP`, corridor, `RINGS` | 1.2; half 0.8, reach 3.5; [0.5 .. 2.1] | B | |
| `lib/game/residentRoutine.ts:291,293` | `RINGS`, `STOP_SPACING` | r 0.75 / 1.5 / 2.25; 0.8 | B | |
| `components/game/NPC.tsx:64,66,70,218,245` | `BLOCK_RANGE`, `CLEAR_SIDE`, `SLOT_NEAR`, seat reach, ahead window | 0.95, 0.95, 0.4, 1.1, -0.5..1.8 | B | |
| `lib/game/halloween.ts:16`, `components/game/peaceful/TreeFruit.tsx:86`, `lib/game/treeShake.ts:17` | `PUMPKIN_R`, `FRUIT_REST_RADIUS`, `SHAKE_RADIUS` | 0.3, 0.14, 0.45 | W | |
| `components/game/arrival/ArrivalWorld.tsx:67,69` | `CRATE`, `BRAM_ABOARD` | hw 0.97 hd 0.3 h 0.5; 0.08/-0.62 | W | `CRATE.h` is tuned "over the step-up (0.3), under a jump (1.28)": B relationship. |

## 3. Movement (`lib/game/movement/sim.ts` `MOVE_TUNING`, `:49-121`)

Gravity is not a constant: it comes from `jumpHeight` / `jumpApexTime` (and the long and slide jump pairs), so scaling the heights scales gravity. Times (s), response rates (1/s), multipliers and stamina are D.

| Where | Name | Value | Class |
|---|---|---|---|
| `sim.ts:50-52` | `walkSpeed`, `sneakSpeed`, `sprintSpeed` | 7.4, 2.2, 12 u/s | B or W (F: see section 9) |
| `sim.ts:56,58,60` | `overspeedDecay`, `skidSpeed`, `skidDecel` | 18 u/s^2, 6 u/s, 40 u/s^2 | B |
| `sim.ts:61,65,67` | `jumpHeight`, `apexHangSpeed`, `maxFallSpeed` | 1.28, 1.4, 18 | B |
| `sim.ts:71,74,76` | `hopBoost`, `longJumpHeight`, `longJumpBoost` | 0.7 u/s, 0.5, 1.06 (D) | B |
| `sim.ts:77,79,83` | `dashSpeed`, `dashExit` (D), `airDashLift` | 18, 0.9, 2 u/s | B |
| `sim.ts:85,86` | `grabReach`, `grabRise` | 1.15, 3 u/s | B |
| `sim.ts:88-92` | `rollDrop`, `rollSpeed`, `recoverDrop` | 1.2, 5, 2.6 | B |
| `sim.ts:93` | `stepUp` | 0.3 | B | 
| `sim.ts:96,98` | `glideSpeed`, `glideSink` | 8, 2.35 u/s | B (ratio is D) |
| `sim.ts:103-106` | `momentumCeiling`, `downhillCeiling`, `ceilingBleed`, `techBoost` | 18, 10, 30, 0.4 | B |
| `sim.ts:110,111,113` | `slideFriction`, `slideSlope`, `slideJumpHeight` | 4.2, 24, 0.55 | B |
| `sim.ts:175` | `R`, `SUBSTEP`, `AIR_STEP`, `SNAP_DOWN` | 0.2, 0.1, 0.2, 0.25 | B |
| `sim.ts:269` | `MAX_GRADE`, `SLOPE_PROBE` | 1.6 (D), 0.2 | B |
| `lib/net/protocol.ts:779` | `NET_MOVE` | dash 18, ceiling 18, downhill 10, grade 1.6, fall 18 | B. RISK: hand copy of MOVE_TUNING for the server; `protocol.test.ts:538` checks parity. |
| `components/game/net/RemoteAvatars.tsx:45` | `INDOOR_WALK`, `WALK` | 4.6, 7.4 | B. RISK: hand copy of walkSpeed. |
| `components/game/interiorShared.tsx:43-44` | `WALK_MARGIN`, `PLAYER_SPEED` | 0.8, 4.6 | B |
| `lib/game/residentRoutine.ts:30,32,36` | `RESIDENT_WALK`, `RESIDENT_STRIDE`, `NAV_STEP` | 0.95 u/s, 0.71 (from the 1.045 m rig x 1.3), 0.5 | B |
| `components/game/NPC.tsx:289` | detour speed | walk x 1.35 | D |
| `lib/game/boatTrip.ts:47,51` | `TRIP.stroll`, `hopHeight` | 5.5 u/s, 0.45 | B |
| `lib/net/botBrain.ts:40,155` | `BOT_TUNING`, `OPEN_WATER` | MOVE_TUNING; 1.6 + i x 0.5 | B |
| `lib/game/character/clips.ts:241,245` | clip thresholds | x walkSpeed (D); "1.36u at 7.4u/s" stride note | D |
| `lib/game/orbitCamera.ts:91` | `FOLLOW_SPEED` | 2.5 u/s | B |

Invariants to keep (today): `jumpHeight` 1.28 < `CLIFF_HEIGHT` 1.5 < `jumpHeight + grabReach` 2.43; `stepUp` 0.3 < `LEVEL_STEP` 0.75; bench top 0.5 jumpable; "a jump off a 1.5u cliff glides about 12 tiles" (`sim.ts:98`). Option A scales both sides by different factors (f vs 1.47): every one must be rechecked. Option B keeps the world side and scales her side by k.

## 4. Cameras

| Where | Name | Value | Class | Note |
|---|---|---|---|---|
| `lib/game/orbitCamera.ts:12-13` | `ORBIT_DISTANCE`, `DEFAULT_PITCH` | hypot(7.4, 10.8) = 13.08, atan2 (D) | B / F | David picks `?cam=` on page 2. |
| `lib/game/orbitCamera.ts:19,21` | `PITCH_MIN/MAX`, `ZOOM_MIN/MAX/OUT` | 0.35/0.82, 0.6/1.6/1.4 | D | |
| `lib/game/orbitCamera.ts:196` | `AIM_Y` | 0.15 | B | |
| `components/game/IslandAtmosphere.tsx:211` | `LOOK_AHEAD`, `AIM_AHEAD` | 1.5, 2.2 | B | Prototype scales by `DEV_CAM_SCALE` (`:277-279`). |
| `components/game/IslandAtmosphere.tsx:278` | look height | 0.7 | B | Same. |
| `components/game/IslandAtmosphere.tsx:213,330` | `HEAD`, chest | 1.3, 1 | B | Occlusion cut to her head: wrong for a 2.0 u body today. |
| `components/game/IslandAtmosphere.tsx:217,226` | `SEAT_DROP`, `CLEARANCE` | 1.5, 0.8 | B | |
| `components/game/IslandAtmosphere.tsx:267` | follow velocity sanity | 40 u/s | B | |
| `components/game/IslandAtmosphere.tsx:173` | overview fog | +28 / +15 | W | |
| `ds/reel-cam:web/lib/game/reelCam.ts:11,13` | `SHOULDER`, `REEL_LOOK` | right 0.734, up 2.097, forward -2.883; up 0.655, forward 3.67 | B | Not on this branch (no `lib/game/reelCam.ts` here). Tuned in Studio for which body? Check before merging. |
| `lib/game/residentTalk.ts:175,177,191-203` | `SHOULDER_MIN/MAX`, `TALK_PITCH`, `TALK_SHOT` | 0.8/1.2, 0.46, zoom 0.48 x follow distance | B / D | |
| `lib/game/photo.ts:141` | `PHOTO_CAMERA` | distMin 1.6, distMax 22, selfieDist 2.2, selfieUp 0.3 | B | |
| `lib/game/introSweep.ts:6` | intro poses | start [-14, 23, -43 / 0, -2, -10], end [0, 19.5, -35 / 0, 1.5, -15] | W | Applicant island. |
| `components/title/shots.ts:25-35` | title shots | x -7.65, z -13.58, eye 1.3 | W / F | Hand-framed. |
| `lib/game/arrival/crossing.ts:20-30,44` | five crossing shots | drone [12,10,-4]..; bow [1.4,5.6,0.4]; closeup [0.38,1.3,2.45] aim [0,1.12,0.58]; wake; wharf [-0.75,1.95,-2.7]; floor 0.25 | W (boat frame) / F | RISK: hand-tuned art framing; closeup aims at her face. |
| `components/game/arrival/ArrivalWorld.tsx:290` | `SHOT` | back 15, behind 3, up 6.5, at 3 | W / F | |
| `lib/game/arrival/routes/new.ts:20-40` | `WHARF`, `BARREL`, `CAST`, `crossFrom`, stands, reach radius 1.4 | offsets -4/0, 0.3/2.0, 0.3/3.6, -14/-46 | W | |
| `lib/game/boatTrip.ts:69-77` | boat course | `CAST` 2.85/-3.62, `SWING_R` 1.35, `V_SWUNG` 2.6, `V_SEA` 7, `V_IN` 6, `V_ALONGSIDE` 0.7 u/s, `IN_FROM`, `IN_TO` | W | |
| `lib/game/boatTrip.ts:399-401` | trip framings | yaw/pitch/zoom 1.3, 1.25 | D | zoom is x follow distance. |
| `lib/game/sushiBar.ts:251-252` | `seatView` | eye STOOL_TOP + 1.1, z + 0.4; look + 0.45, -2.5 | B / W | |
| `lib/game/hqLayout.ts:36`, `components/game/interiorShared.tsx:71`, `components/game/home/HomeInterior.tsx:120`, `components/game/study/CafeInterior.tsx:125` | interior cameras | up 8.4, back 7.2 (home 8.3) | B / F | RISK: one value as 4 literals. |
| `components/game/RoomShell.tsx:27-34` | `VIEW_TILE`, `VIEW_DEPTH`, `VIEW_LIFT` | 6, 1.6, 0.12 | W | Window views. |
| `components/game/DefaultIslandWorld.tsx:1537` | Canvas camera | position [0, 10.2, -21], near 0.1, far 120 | W | `components/recruit/ApplicantWorld.tsx:337` far 100; `components/game/net/Nameplates.tsx:103` repeats 0.1/120. |
| `components/game/volleyball/VolleyMatch.tsx:47,50` | `VB_CAMERA`, `stageFog` | ...; near 20, far 70 | W | |
| `components/game/fishing/BossCreature.tsx:47` | `FAR_SHOT` | 30 | W | |

## 5. Fishing, interaction, routes, fauna

### 5a. Fishing

| Where | Name | Value | Class | Note |
|---|---|---|---|---|
| `lib/game/fishingSpots.ts:15` | `CAST_REACH` | 2.6 | B | RISK: the server runs the same code for its catch check (`lib/collections/rolls.ts:71-75`). |
| `lib/game/fishingSpots.ts:12,35` | cell centre, carry | `floor(x) + 0.5`, 0.9 | W / B | Assumes TILE 1. |
| `lib/game/fishingCast.ts:9,11,13,52` | `throwReach`, `BANK_CLEAR`, `STEP`, `THRASH` | 0.6 + 2.0 p, 0.35, 0.1, reach 0.045 depth 0.075 bob 0.028 | B | |
| `lib/game/fishingRig.ts:107` | `FLOAT` | 0.035 | B | |
| `lib/game/fishing.ts:223` | `TOGETHER.range` | 4 | B | |
| `lib/collections/rolls.ts:31` | `NODE_REACH` | 3 | B | RISK: server-side forage check; must stay above every client reach below (1.7, 1.25, 1.35, 1.5) after scaling. |

### 5b. Interaction and talk radii

| Where | Name | Value | Class |
|---|---|---|---|
| `lib/game/residentTalk.ts:22,24,29` | `TALK_RANGE`, `TALK_CLICK_RANGE`, `TALK_COMFORT` | 1.9, 4.5, 1.3 | B |
| `components/game/NPC.tsx:56,58,60,174,389,423` | `NOTICE_RANGE`, `FACE_RANGE`, `CHAT_RANGE`, talk slack, hop near, crowded | 4.5, 3.4, 2.6, +0.6, 1.05, 2.5 | B |
| `components/game/DefaultIslandWorld.tsx:602-616` | door and prop rings | hq 2, boat 1.6, fitting 1.5, sell 2.2, catch/tasks/tackle 1.6, chef 1.8, oracle 1.6, shop 1.6, missions 1.5 | B (around W doors) |
| `components/game/DefaultIslandWorld.tsx:324,256,618,633,650,652` | `CAFE_DOOR_RANGE`, `BIOME_REACH`, bench, prompt footprint, court, board | 1.4, 8, 1.3, 1.4, 1.8, 1.4 | B / W |
| `components/game/peaceful/VillageLife.tsx:67` | `REACH`, `TREE_REACH`, `DROP_REACH` | 1.7, 1.25, 1.35 | B |
| `lib/game/peaceful.ts:69`, `lib/game/bugFlee.ts:7-11` | `NET_REACH`, `WARY_HOP`, `FLEE_REACH`, `FLEE_LIFT` | 1.5, 0.32, 2.2, 0.9 | B |
| `lib/game/keepers.ts:63` | `KEEPER_NOTICE` | 4.2 | B |
| `lib/game/arrival/tutorial.ts:24,26` | `TALK_R`, `AUTO_R` | 2.4, 0.6 | B |
| `lib/game/cafe.ts:12`, `lib/game/hqLayout.ts:22,25`, `lib/game/shopLayout.ts:22-34` | exits, doors, counter, tags | 1.4; door half 1.0, exit 1.1; door half 0.95, exit 1.1, counter 1.8, tag 1.7 | B / W |
| `lib/game/sushiBar.ts:202`, `components/game/SushiBar.tsx:44` | `BAR_REACH`, `ISLES_NEAR` | 8, 1.5 | W / B |
| `lib/game/danceSync.ts:20`, `components/game/dance/DanceSync.tsx:36,38` | `GROUP_RADIUS`, `NOTE_RANGE`, `SOFT_NEAR/FAR` | 6, 32, 4/18 | W |
| `lib/game/nameTags.ts:15`, `components/game/LandmarkTag.tsx:14`, `lib/net/chat.ts:26` | `NAME_TAG_RANGE`, `TAG_RANGE`, `BUBBLE_RANGE` | 8, 8, 20 | W |
| `lib/game/guideArrow.ts:18,20`, `components/game/BorderNotice.tsx:13` | `GUIDE_NEAR`, `GUIDE_FADE`, `NEAR`/`AWAY` | 8, 3, 1.2/6 | W |
| `components/game/AmbientProps.tsx:77`, `components/game/TickingClock.tsx:21` | `LANTERN_REACH`, `HEAR` | 5, 3.2 | W |
| `lib/game/occluders.ts:69,73,75` | `CROWN_REACH`, `CUT_RADIUS`, `CUT_MARGIN` | 0.9, 1.25, 0.6 | B |
| `components/game/grid/GrassField.tsx:83`, `lib/game/movement/juice.ts:26` | `FOOT_RADIUS`, `FOOT_LIFT`, `WET_REACH` | 0.42, 0.3, 0.8 | B |
| `lib/game/combat/abilities.ts:33`, `lib/game/combat/mobs.ts:15`, `components/game/combat/CombatFx.tsx:26` | `AIM_RANGE`, `RUNE_BOLT_SPEED`, `REF_RADIUS` | 12, 11 u/s, 2.8 | B / W |
| `lib/combat/*.ts`, `lib/game/combat/*.ts` | ability `range/reach/radius/knock/dash/leap/width/length` fields | 374 fields (top: `vanguardKits.ts` 83, `game/combat/data.ts` 76, `kits.ts` 58, `wardenKits.ts` 42, `wardenBodies.ts` 31) | B / F | Client-only: no server range check found in `app/api/combat/`. |

### 5c. Routes and fauna

- Resident routes are anchor-based: stops resolve from landmark ids (`lib/game/residentRoutine.ts:283-286`), so they follow the world with no change; their spacing (`RINGS`, `STOP_SPACING`) is B, above.
- HQ teachers' points: `lib/game/hqLayout.ts:341+` (points in HQ's frame, W).

| Where | Name | Value | Class |
|---|---|---|---|
| `lib/game/ambientFauna.ts:116,200,226-227` | `PATCH_R`, `HOVER`/`DART`, `CRAB_SCARE`/`CRAB_CALM`, `SCUTTLE.speed` | 3.5, 1.6/0.35, 2.2/4, 2.4 u/s | W (scare radii B) |
| `lib/game/ambientFauna.ts:276,278,315` | `GULL_OFFSHORE`, `GULL_REACH`, `FISH_CELL`/`LEAP` | 35, 16.1, 10/0.95 | W |
| `components/game/AmbientFauna.tsx:174,176` | `GULL_ALTITUDE`, `LEAP_RADIUS` | 4.6, 30 | W |
| `components/game/AmbienceFX.tsx:114`, `components/game/water/Seabed.tsx:26`, `DecorativeFish.tsx:26`, `WaterContacts.tsx:28` | `LEAF_VIEW`, `REACH`, `REACH`, `FALL_REACH` | 30, 46/32, 40, 40 | W |

## 6. realtime/ (Colyseus) and the shared wire format

The server imports `web/lib/net/protocol.ts` as `@net/protocol` (`realtime/src/rooms/IslandRoom.ts:19`, `sanity.ts:23`), so these are single definitions shared by client and server, but a change still needs both deployed together and a `PROTOCOL` bump (`protocol.ts:51`).

| Where | Name | Value | Class | Note |
|---|---|---|---|---|
| `lib/net/protocol.ts:265,281-284` | `POS_SCALE`, int16 positions | 100 (cm), +-327.67 u | W | RISK: land reaches z 204 and x -182 today. x 1.5 puts z at 306, x 2 at 408 and x -364: overflow. Option A needs a coarser scale (50) or int32 and a protocol bump. |
| `lib/net/protocol.ts:267` | `VEL_MAX` | 40 u/s | B | RISK: kit peak 26.5 u/s x 1.47 = 39, x 2 = 53: clips under option A. |
| `lib/net/protocol.ts:273` | `LIFT_SCALE` | 1000 (mm, int16) | B | |
| `lib/net/protocol.ts:156-159` | `AREA_BOUNDS` | outdoor half 300, y -3..40; indoor half 20, y -3..25 | W | RISK: server rejects poses outside (`sanity.ts:138`). |
| `lib/net/protocol.ts:779-806` | `NET_MOVE`, `SLACK`, `CLIMB_RATIO`, `SANITY` | see section 3; rise 15 u/s, teleportDist 6, climb 0.9 (D) | B | RISK: anti-cheat. Under option A every speed limit must grow or players get struck (`strikeKick 10`). Under option B speeds fall, limits only get looser. |
| `lib/net/protocol.ts:827` | `INTEREST` | radiusIn 50, radiusOut 60 | W | |
| `lib/net/interp.ts:45` | `SNAP_DIST` | 3 | B | |
| `components/game/net/lod.ts:20-23`, `lib/game/character/lod.ts:31-40` | net `LOD`, `CHARACTER_LOD` | full 20, drawn 40, plate 8, hysteresis 2; near 21, half 28, quarter 40 | B / W | RISK: `CHARACTER_LOD.near` 21 is a hand copy of ORBIT_DISTANCE x ZOOM_MAX (13.08 x 1.6). |
| `components/game/net/drive.ts:107` | `HELD_SHADOW_RANGE` | 10 | W | |
| `realtime/src/rooms/raid.ts` | raid | wear/regen/time only | none | No distances. |

## 7. Supabase and stored data

Checked all 127 files in `web/supabase/migrations/` and the save paths in `lib/homes-sync/`, `lib/collections/`, `app/api/world/*`, `app/api/collections/`.

| Where | What | Units | Class | Note |
|---|---|---|---|---|
| `supabase/migrations/20260926150300_homes.sql:17,31` | `member_homes.outdoor`, `member_home_rooms.items` (JSONB) | integer cells (`lib/homes/layout.ts:14-15,29`) | W | RISK: stored. Safe while a home cell stays one grid cell and the home island keeps 32 x 32 cells; breaks if the rescale changes what a cell index means. Room items are room cells (6 x 6, `layout.ts:34`). |
| `supabase/migrations/20260929100000_catch_rolls.sql:17,26` | `catch_rolls.node_id` | ids like `rock-3` (index based, `lib/game/islandNodes.ts:80-91`) | none | No coordinates stored. |
| `app/api/collections/route.ts` | harvest / cast `at: [x, z]` | world units, per request | W | Checked live against `NODE_REACH` and `cells.json`; not stored. |
| `supabase/migrations/20261017020000_resident_roster.sql:16` | `npc_personas.spawn_zone` | text | none | |
| `supabase/migrations/20261003190000_world_chat.sql:87+` | `world_reports.context` | chat lines | none | |

Nothing stores a saved spawn point, a player position or a decoration in world units. No localStorage position either (checked `lib/game`, `components/game`). Stored-data risk is low.

## 8. Rendering distances, particles, audio, water

| Where | Name | Value | Class |
|---|---|---|---|
| `lib/game/lookPreset.ts:101,129,157,185` | sky `fogNear`/`fogFar` | 34/96, 26/80, 30/90, 12/55 | W |
| `lib/game/islandLighting.ts:193-194,250,258` | fog multipliers, `SMOOTH_LIGHT` | x m.fog; fogNear 1.5, fogFar 1.4 | D |
| `components/game/IslandAtmosphere.tsx:105,178` | `shadowExtent` default, shadow far | 26, 75 + 2 x (extent - 26) | W |
| `lib/game/defaultIsland.ts:549,551,564,573` | `SHADOW_FOLLOW_EXTENT`, `MAP_MARGIN`, minimap frame, margin | 48, 14, 23.5/19.5, 2.5 | W |
| `lib/game/lookPreset.ts:243` | `SUN_DISTANCE` | 32 | W |
| `lib/game/natureLod.ts:11,13` | `LOD1_DISTANCE`, `LOD_BAND` | 24, 2 | W (tuned to the 13 u follow camera: B) |
| `components/game/InstancedNature.tsx:338`, `components/game/grid/GrassTufts.tsx:67`, `lib/game/curvedCull.ts:18` | `CULL_BLOCK`, `THIN`, `MARGIN` | 32; near 30 far 45 step 2; base 1.5 perUnit 0.05 | W |
| `components/game/SkyDome.tsx:28` | `RADIUS` | 110 | W |
| `lib/game/movement/juice.ts`, `lib/game/fx/fishingFx.ts`, `components/game/combat/MobFx.tsx`, 14 more | particle `size: [min, max]` | 137 recipes in 17 files (juice 50, fishingFx 13, MobFx 10); "a character stands 1.36" in `lib/game/fx/particles.ts:21`, `juice.ts:52`, `MobFx.tsx:27` | B |
| `components/game/arrival/ArrivalWorld.tsx:153,186` | `DRIP` size, drip height | 0.07..0.1, p.y + 1.18 | B |
| `lib/game/waterShader.ts:154,481`, `lib/game/tuning.ts:167,170` | `SHOAL`, `SWELL_TUNING`, `waveScale`, `swellLength` | depth 0.42 from 4 to 10; waveScale 7/8, swellLength 26, heights 0.035/0.06 | W |
| `lib/game/waterLevels.ts:2` | `OCEAN_WATER_Y` | -0.55 | W |
| `components/game/grid/GridOcean.tsx:295` | spray point size | 0.5 | W |
| Audio | positional falloff | none: no `refDistance`/`maxDistance` anywhere. Distance gains only: `TickingClock` HEAR 3.2, `DanceSync` 4/18, sushi bar earshot 8. | W |

Interiors (separate rooms, own scale decision): `lib/game/hqLayout.ts` 911 decimals, `lib/game/shopLayout.ts` 732, `lib/game/sushiBar.ts` 109, `lib/game/cafe.ts` 98, `lib/game/clubhouse.ts` 72, `components/game/peaceful/MuseumInterior.tsx` 40; `lib/game/shopLayout.ts:230` notes "a game unit is about 1.2 m beside the 1.36-tall character". `components/game/arrival/ReflectionScene.tsx` 236 decimals (the creator stage).

Tests with world-scale golden values: `lib/game/movement/sim.test.ts` (1181 lines), `lib/game/world/{walk,sealed,released,collisionAudit,world}.test.ts` (walk the real world with MOVE_TUNING), `wharf.test.ts`, `boatTrip.test.ts`, `ruins.test.ts`, `app/api/collections/route.test.ts`, `lib/net/protocol.test.ts:538`.

## 9. Headline, recommendation, size

### Headline

- **About 350 named constants in about 120 source files**, counted as the ~175 table rows above (most rows hold two or more constants; one row can be a whole table, such as `PROP_FOOTPRINT`'s ~95 models). Behind them, bulk data: 1135 world objects (x, z, and `scale` on 817), a 769 x 1105 heightmap, 384 x 552 `cells.json`, 374 combat range fields, 137 particle sizes, and about 3,000 decimal literals in hand-placed layout files (`hqLayout` 911, `shopLayout` 732, `generate.ts` 669, `defaultIsland` 328, `ReflectionScene` 236, `wharf` 181). Counted with grep over non-test `.ts`/`.tsx` and a Python read of the world files.
- Split by class: roughly 55% W (world-relative), 40% B (body-relative), the rest D or F.
- Top risks:
  1. Wire format: int16 cm positions top out at +-327.67 u and `AREA_BOUNDS` at 300; the land already reaches z 204, so a world x1.5 or more overflows. Needs a protocol change and a lockstep client and server deploy.
  2. Server anti-cheat and checks: `SANITY`/`NET_MOVE`/`VEL_MAX` speed limits, `NODE_REACH`, `CAST_REACH` and `cells.json` are checked server-side; if they drift from the client, players get struck or catches refused.
  3. `world.json` and the PNGs are hand edited in `/lab/world`: they must be transformed in place, not regenerated from `generate.ts`, and `cells.json` rewritten in the same save.
  4. `TILE` is not a real seam: most cell math hardcodes 1 u per cell, so threading a scale through TILE alone would desync grid islands, fishing water, forage nodes and the server's cell view.
  5. Hand copies and hand-tuned art: `NET_MOVE`, `RemoteAvatars` WALK 7.4, `CHARACTER_LOD.near` 21, sea level x5, interior camera 8.4/7.2 x4, `PROBE` vs `R`; plus the crossing shots, title shots, reel camera and Studio-made cutscenes, which are framed on today's body and boat.

### Options

**A. WORLD_SCALE threaded through the world conversion.** Apply f at load: object x, z and `scale` (`villageMap.ts` parseObjects / `world/village.ts`), heightfield sampling (`terrain.ts:76-77` and heights x f), a scale term in `dockToWorld` (`wharf.ts:203`), TILE plus `KIT_SCALE`/`ACNH_SCALE` for grid islands.
- Covers for free: every world.json object, `LANDMARK_INFO` halves, doors and exits, `PROP_FOOTPRINT`, `PROP_TOP`, houses, the jetty table, resident anchors.
- Does not cover: the wire format and `AREA_BOUNDS`, `cells.json` and the server catch checks, every code-literal layout (ruins, home and applicant islands while TILE is not honoured, sushi bar, court, crossing shots), interiors, fog, LOD, shadows, bend, sky radius, camera far plane, and all of section 3 (movement must still change, by 1.47). Grades stay right only if heights scale too.

**B. Body frame (recommended).** Keep every world number. Make the prototype real: one constant, say `BODY_K = 1.47 / f` (equal to `MODEL_BODY_HEIGHT / f / CHARACTER_HEIGHT`), applied to the B rows only:
- her body and every other character drawn with the shared rig (player, residents, keepers, cafe staff, remote avatars, bots), via `CHARACTER_SCALE`/`MODEL_BODY_HEIGHT`, so labels, seat lifts and HUD bars follow on their own;
- `MOVE_TUNING` lengths and speeds (scale at the export, so `NET_MOVE`, `BOT_TUNING`, `reach.ts` and the walk audits follow), `R`/`PROBE`, `RemoteAvatars`, `PLAYER_SPEED`, resident walk and stride;
- the follow, talk, photo, reel, seat and interior cameras (David's `?cam=` pick), occluder `HEAD`, `CHARACTER_LOD`/net `LOD`;
- body-relative reach and talk radii (5a, 5b), particle sizes, `COURT_SCALE`, weapon `modelScale`.
- Untouched: world.json, PNGs, `cells.json`, wire format, `AREA_BOUNDS`, `INTEREST`, Supabase, fog, LOD, shadow, bend, water, generator, editor. Server limits only get looser as speeds fall.
- The cost: "1 u = 1 m" becomes "1 u = f m" for the player's frame. Note it in `specs/terrain-law.md` and `Character.tsx`.

Recommendation: **B**. It is the exact visual equivalent of A (page 2 already proves the look), it skips risks 1 to 3 entirely and most of 4, and almost every change is a multiply at a definition. Use per-system changes only where a value is B but lives inline (the door rings in `DefaultIslandWorld.tsx:602-616`, NPC.tsx ranges).

One design call either way, for David: a uniform scale makes benches, stools, doors, fences, lamps and tables f times bigger around her too. At f = 2 a bench seat is half her height (37% today). If he wants terrain and buildings bigger but furniture at her size, that is per-model work: scale a "human-scale" model set by `BODY_K` (option B) at the object loader, and re-check `PROP_TOP`, `BENCH_SEAT_TOP`, stools and seat lifts. Same call for speed: scaling her speeds by k keeps her body-relative feel, so the world takes 1/k longer to cross (the point of "bigger"); keeping 7.4 u/s makes her feel faster.

### Size of the job

- **Option B:** about 35 to 45 files, 3 to 4 days: 1 day for the constant and the movement, camera and rig threading; 1 day for inline radii, particles, LOD and tests (re-baseline `sim.test.ts`, the world walk audits, `protocol.test.ts`); 1 to 2 days of eye passes. Plus the human-scale prop pass if David wants it (another 1 to 2 days, about 60 models).
- **Option A:** about 90 to 110 files, 8 to 12 days: a world.json, PNG and `cells.json` transform script; a protocol change with a coordinated realtime deploy; per-file edits to code-literal layouts, interiors and grid islands; fog, LOD, shadow, bend and water re-tune; most world tests re-baselined.
- Re-tune by eye afterwards (both): jump vs cliff, step-up vs path rocks and decks, glide distance, mantle; the follow camera and talk shot; door prompt rings and talk ranges; seat lifts on benches, stools and the boat; the boat trip and crossing shots, the reel camera, title shots; particle sizes; residents' spacing and walking pace; the occluder cut; and in A also fog depth, shadow sharpness, terrain LOD pop-in and the horizon bend.
