# Treasure: what you dig up

Lane `treasure`, round 1 (2026-11-01). The list for David's marks: what can be dug up, its rarity, where it turns up, what it's for, and how each one gets modelled. Nothing ships this round. Models come in round 2, after David's marks and references.

David (main quest r3 review, 2026-11-01): "i think about time we do 1 round of all dug up treasure, make like a list of like stuff that can be dug up and model it and give it rarity and purpose"

## 1. What exists today

**The dig.** The new world has 8 dig spots on sand and 8 on dirt (`lib/game/islandNodes.ts` `digSpots`, marked by a faint scuff, `lib/game/digMark.ts`). Each spot can be dug once an hour. The server rolls the loot with the held shovel's tier (`lib/collections/digLoot.ts`, called from `lib/collections/service.ts` `digAt`).

| Kind | Tier 1 shovel | Tier 5 (Golden) | What it is |
|---|---|---|---|
| Relic | 50% | 58% | One of the surface's buried finds, picked by rarity weight (common 60, uncommon 25, rare 10, epic 4, legendary 1, divine 0) |
| Ore | 15% | 23% | Iron nugget (85%) or gold nugget (15%), crafting materials |
| Gem | 0.3% | 1% | One gem into the wallet |
| Broken Sudo | 0.02% | 0.1% | Its own roll, never a spot's shown relic |
| Coins | what's left | what's left | A purse of 10 to 50 coins |

Shovel tiers: Shovel (starter, from Pim), Iron (shop), Sturdy, Crystal, Golden (crafted: iron, stone, crystal and gold nuggets). Better shovels only change the kind odds, not which relics can turn up.

**The buried finds** (`BURIED_FINDS` in `lib/collections/roster.ts`, category `nature`, museum wing `nature_room`):

| Find | Rarity | Surface | Model today |
|---|---|---|---|
| Sea Glass | common | sand | stand-in: 72 tris, primitives, no references |
| Old Coin | uncommon | sand | stand-in: 192 tris |
| Ammonite | rare | sand | stand-in: 580 tris |
| Pottery Shard | common | dirt | stand-in: 128 tris |
| Geode | uncommon | dirt | stand-in: 139 tris |
| Amber | epic | dirt | stand-in: 104 tris |
| Trilobite | legendary | dirt | stand-in: 284 tris |
| Broken Sudo | legendary (own roll) | dirt | stand-in: 444 tris, 8 parts |

All eight are stand-ins: built from primitives with no references by `art/props-enemies/build_mining.py` (m3), one version only, 2 to 8 materials each, no budget row. Their icons (`public/assets/icons/find_*.webp`) are rendered from those stand-ins.

**What a find is for today:**
- **Sell:** the `nature` row of `SELL_PRICES` (`lib/wallet/catalogue.ts`): 4, 12, 40, 120, 400 and 1000 coins, common to Divine.
- **Museum:** the first of each kind can be donated to the nature room. It shares its six cases (`CASES_PER_WING`) with the shells, flowers and mushrooms. Any find also counts toward the club drive (`MUSEUM_TARGETS`: 3 buried finds, main quest chapter 5).
- **Main quest:** Pim's dig chapter counts digs, whatever they turn up (`lib/game/mainQuest.ts` `dig`).
- **Gifts:** residents' tastes are by category (`RESIDENT_GIFTS` in `lib/content/residentRoster.ts`). `nature` is loved by Mayor Eliza, Sable and Nell, and hated by Toren and Pim. A single item key can be named outright, and it wins over the category. No find is named today.
- **Crafting:** no recipe uses a find (`lib/crafting/recipes.ts`). Only the ores and rocks are materials.
- **Home decoration:** collection items can't be placed at home. Only catalogue furniture can.

So today the finds are a museum slot and some coins, and not much more. The list below gives each one a reason to dig.

**Lore hooks** (`specs/lore.md`): the island is the Keepers' old war vessel, scuttled and gardened over. Salvage surfaces wherever the old hull is shallow. The Founder is present only through what they built. The sudo build loop takes parts families: tide-rusted gears, chitin plates, shell housings, ruins salvage and event parts. The tone is wholesome, there's no school vocabulary, and nothing confirms the world outside.

## 2. The rules every find follows

1. **A reason beyond coins.** Each find has at least one of: a museum piece, a crafting material, a gift a resident loves (by its own key), a recipe source, a quest or story item, or a future sudo part.
2. **Fits the island.** Beach and dirt things, fossils, salvage from the buried hull, club relics, and two of the Founder's things. No real names: the name badge's name has worn off. Item text never quotes the Founder (only David writes the Founder's words) and never explains the war.
3. **Uses what's there.** Rarity is the one ladder (`lib/rarity.ts`). Season, hour and weather use the fields every species already has (`months`, `hours`, `weather`). Sell prices come from the `nature` row. Gifts are key entries in `RESIDENT_GIFTS`. Recipes are rows in `recipes.ts`.
4. **Gems stay very rare.** The gem roll is unchanged. No find converts to gems.

## 3. The finds

**Where:** *sand* is the beach and any sand the dig spots stand on, and *dirt* is the soil patches. A condition (rain, night, a season, an event) means the find only joins that surface's pool while the condition holds. **Status:** *exists* (a stand-in model to remake), *new* (a new row and model), *event* (only during a seasonal event, optional).

**Purpose key:** **M** museum piece (nature room). **C** crafting material. **G** a gift someone loves (key-level love). **R** recipe source. **Q** quest or story item. **S** a sudo part once the pet loop lands (lore: acquisition is assembly). **K** keepsake.

| # | Find | Rarity | Where | Purpose | Status | Model route |
|---|---|---|---|---|---|---|
| 1 | Sea Glass | common | sand | M; C: the Glass rod (`rod-glass`) and a sea glass wind chime; G: Juniper | exists | Blender alone |
| 2 | Sand Dollar | common | sand | M; C: the shell necklace; G: Bram | new | Blender alone |
| 3 | Hull Rivet | common | sand | M; C: the Sturdy shovel in place of iron; S (limbs); G: Pim | new | Blender alone |
| 4 | Tide-Rusted Gear | uncommon | sand | M; C: the wall clock; S (the lore's fishing part family); G: Pim | new | Blender alone |
| 5 | Old Coin | uncommon | sand | M; C: the Golden shovel (3 coins); G: Toren | exists | Blender alone |
| 6 | Shark Tooth | uncommon | sand | M; G: Bram; C: a later charm accessory | new | Blender alone |
| 7 | Ammonite | rare | sand | M; G: Odile | exists | Meshy, then Blender |
| 8 | Storm Glass | rare | sand, in rain or the hour after | M; C: the Glass rod's rare variant; G: Sable | new | Blender alone |
| 9 | Sealed Tide Tin | rare | sand | R: opens to teach a recipe from the bottle's pool (or coins once you know them all) | new | Blender alone |
| 10 | Loose Pearl | epic | sand | M; C: the shell necklace (fancier) or a pearl pin; G: Juniper | new | Blender alone |
| 11 | Brass Compass (the Founder's) | legendary | sand | M (a case beside the Founder's plaque); Q: Bram knows whose it was; K | new | Meshy, then Blender |
| 12 | Pottery Shard | common | dirt | M; C: the monstera pot (`furn-plant-monstera`) beside clay; G: Mayor Eliza | exists | Blender alone |
| 13 | Copper Wire | common | dirt | C: the floor lamp, the streetlamp and the wall clock; S (the ribbon); G: Pim | new | Blender alone |
| 14 | Lost Keycap | common | dirt | M; G: Pim and Alice; C: a keycap charm (a later accessory) | new | Blender alone |
| 15 | Leaf Fossil | uncommon | dirt | M; G: Nell and Mayor Eliza | new | Meshy, then Blender |
| 16 | Geode | uncommon | dirt | M; C: cracked at Pim's bench for crystal (the Crystal shovel, the circlet, the Rune staff) | exists | Blender alone |
| 17 | Name Badge | uncommon | dirt | M (a club relic); G: Alice; Q: Alice pins it on the HQ board | new | Blender alone |
| 18 | Snow Quartz | uncommon | dirt, winter (Dec to Feb) | M; C: the crystal circlet in place of crystal; G: Sable | new | Blender alone |
| 19 | Glow Stone | rare | dirt, at night (20:00 to 04:00) | M; C: the lamps in place of a firefly; G: Sable | new | Blender alone |
| 20 | Mossy Circuit Board | rare | dirt | M; S (chiplet's PCB shell); G: Pim | new | Blender alone |
| 21 | Ancient Seed | rare | dirt, spring (Mar to May) | M; G: Mayor Eliza; S (pip's seed pod); later plantable if gardens come | new | Blender alone |
| 22 | Amber | epic | dirt | M; G: Odile; C: an amber pendant (later) | exists | Meshy, then Blender |
| 23 | Worn Screwdriver (the Founder's) | epic | dirt | M; Q: Pim's quest to restore it; K | new | Blender alone |
| 24 | Trilobite | legendary | dirt | M; G: Odile | exists | Meshy, then Blender |
| 25 | Broken Sudo | legendary, own roll | dirt | M; Q, S: the hook for the sudo loop (repairing one, like repairing Root); K | exists | Meshy, then Blender |
| 26 | Fallen Star | Divine, own roll | either, clear nights only | M (the nature room's star piece); G: Sable; sells for the most of any find | new | Meshy, then Blender |
| 27 | Tourney Ribbon | uncommon | dirt, during the fall tourney | Counts toward the event's club goal; M; G: Marlo | event | Blender alone |
| 28 | Lost Light Bulb | uncommon | sand, during the winter lights | C: the winter lights decoration; G: Juniper | event | Blender alone |

Counts: 28 finds (8 that exist, 18 new, 2 event). By rarity: common 6, uncommon 9, rare 6, epic 3, legendary 3, Divine 1. Sand has 11 plus the bulb, dirt 13 plus the ribbon, and the Fallen Star can turn up on either.

The non-relic payouts stay as they are: the purse of 10 to 50 coins, iron and gold nuggets, the very rare gem.

### One-liners (the item text, for David's edit)

Short, in the voice of the existing ones. Nothing quotes the Founder, names a real person or explains the outside.

1. Sea Glass: "Worn smooth by a hundred tides." (as today)
2. Sand Dollar: "Nobody has ever spent one. Everybody has tried."
3. Hull Rivet: "Big as your thumb. The island has a lot more of these somewhere underneath."
4. Tide-Rusted Gear: "Still turns, if you're patient with it."
5. Old Coin: "Nobody remembers who dropped it. Everybody wishes it was them." (as today)
6. Shark Tooth: "It lost this one. It had plenty more."
7. Ammonite: "A spiral that was alive long before the island was." (as today)
8. Storm Glass: "Only turns up after a downpour, as if the rain went looking for it."
9. Sealed Tide Tin: "Rattles. Something folded up inside."
10. Loose Pearl: "Somewhere an oyster is very annoyed."
11. Brass Compass: "The needle won't point north. It points out to sea, and it never wavers."
12. Pottery Shard: "Somebody's favourite bowl, once." (as today)
13. Copper Wire: "A tangle of it, green at the ends. Everything here used to be wired to something."
14. Lost Keycap: "A single key, letter worn blank. Somebody typed a lot with this one."
15. Leaf Fossil: "A leaf that fell before there was anyone to rake it."
16. Geode: "Plain on the outside. Wait till you see the inside." (as today)
17. Name Badge: "HELLO, MY NAME IS... and then nothing. The ink gave up years ago."
18. Snow Quartz: "Cold to hold, even by the fire."
19. Glow Stone: "Gives off a little light, but only when nobody's looking for it."
20. Mossy Circuit Board: "Moss grows along the traces as if it knows where they go."
21. Ancient Seed: "Still asleep. It might wake up, given a good spring."
22. Amber: "Sunlight from a very long time ago." (as today)
23. Worn Screwdriver: "The handle is worn to the shape of one hand. It built a lot of things."
24. Trilobite: "Older than the dinosaurs, and it still looks surprised." (as today)
25. Broken Sudo: "A little screen-faced chassis with an empty heart socket. Whoever built it never got to flash it." (as today)
26. Fallen Star: "Still a little warm. The sky won't say which one it was."
27. Tourney Ribbon: "Third place, faded. Somebody was proud of it anyway."
28. Lost Light Bulb: "One bulb off the winter string. It still lights when you shake it."

### The odds, as proposed

- **The kind odds stay** as `SHOVEL_ODDS`: relic, ore, gem, sudo, coins.
- **Which relic: a share per rarity, not per item.** Today each find weighs its rarity's number, so every new common makes every rare rarer. Proposed instead: the relic's share goes to the rarities as 60 / 25 / 10 / 4 / 1 (common to legendary), split evenly among that surface's finds of that rarity that are out right now. A rarity with none out passes its share on. With a starter shovel that's about 30% common, 12.5% uncommon, 5% rare, 2% epic and 0.5% legendary per dig, so a sand legendary turns up about once in 200 digs, where per-item weights would make it about once in 600.
- **The Fallen Star** gets its own roll like the Broken Sudo: about the sudo's odds, on clear nights only.
- **The shovel's pull on rarity.** Today a better shovel finds more relics, but not rarer ones. Option for David: tier 4 and 5 shovels shift a little of the common share to rare and above. The Sturdy, Crystal and Golden recipes take dig finds (rivets, a geode, old coins), so digging pays for the next shovel. That's the dig's own upgrade loop, as the rod has the fishing one.

## 4. The modelling plan

### Two versions each (design bible, Models 2)

A find is seen up close (its museum case, the bag icon rendered from it, the reward card) and in the world (it lifts above your head after the dig, `VillageLife.tsx` `got.model`). So each one gets:

- **High-def** at `/assets/game/forage/hd/find_<key>.glb`: the museum case, the icon render, the reward card.
- **Low-poly** at `/assets/game/forage/find_<key>.glb`, the path that already loads: the lift in the world.
- `worldModel`'s `HIGH_DEF` pattern (`lib/game/world/active.ts`) grows from the food folder to cover `game/forage/hd/`. It's one switch, not a second one.

### Budgets (`specs/perf/budget.md`)

Finds have no budget row today. Proposed:

| Copy | Triangles | Primitives | Materials | Texture | Why |
|---|---|---|---|---|---|
| Low-poly (world) | target 150 to 600, cap 2,000 (the shore and forage row) | 1 | 1 | none, or a palette of 128 px or less | Hand-sized, on screen for a second during the lift. Plain colour plus the look class of its main material (`lookClassFor`): stone, metal, glass, wood. |
| High-def (close-up) | 1,500 to 4,000 | up to 3 | up to 3 | one 512 px texture, only where it shows | One model on screen at a time in a museum case. Textures only for surface detail that reads: ammonite ribs, trilobite segments, leaf veins, circuit traces, amber's inclusion, the compass face, the sudo's screen. The rest are plain colour with look classes. |

The world copies go under the existing `shore and forage` row (add the prefix `game/forage/find_`). The high-def copies get a new row, `game/forage/hd/find_`: 4,000 tris, 3 primitives, 3 materials, 512 px. The stand-ins' multi-material builds (up to 8 parts on the sudo) are replaced, not grandfathered.

### Route per find

**Meshy, then Blender (7 finds, 8 with the Geode):** Ammonite, Leaf Fossil, Amber, Trilobite, Brass Compass, Broken Sudo, Fallen Star, plus the Geode if its crystal inside doesn't come out right in Blender. These are organic or detailed shapes that a script blockout won't get to. The pipeline:
1. `node art/meshy/meshy.mjs image find_<key> <David's refs>`, or `text` from his direction.
2. `art/meshy/clean.py -- --in raw/find_<key>.glb --hd .../hd/find_<key>.glb --lp .../find_<key>.glb --height <size> --lp-tris 600 --tex 512`.
3. The lane's own Blender script (`art/treasure/build_finds.py`, new in round 2) does every edit after that: the game's palette and look classes, shape fixes, David's notes.

That's 7 or 8 generations, under the 10 a round that needs the coordinator's OK. Credits are logged in `art/meshy/log.md`.

**Blender alone (21 finds):** the rest are simple, hard-edged or turned shapes: glass pebbles, a disc, a rivet, a gear, a coin, a tooth, a tin, a pearl, a shard, wire, a keycap, a badge, a geode, crystals, a seed, a screwdriver, a circuit board, a ribbon, a bulb. Each is a real Blender model in one script (`build_finds.py`): primitives are a blockout only, joined into one mesh, then shaped with bevels, loop cuts, subdivision and proportional moves until it matches the references. The low-poly is decimated from the high-def, never drawn separately.

**If the Meshy key still isn't in the keychain** (`meshy.mjs` exits with the add-key hint): all 28 go through Blender alone. The 7 Meshy finds then take longer per model and come out simpler (sculpted by script with displacement and proportional edits). Round 2 starts with the 21 Blender-alone finds either way, so the key only gates the last 7.

**References.** No model starts without David's direction and references (design bible, Models 1). Round 2 needs, per find, his references, or his OK for the lane to search headless and show him picks before modelling.

**Order for round 2:** the 8 that exist first (they replace live stand-ins and their icons), then the new finds in table order. Each one goes to David in both versions: the high-def in a museum case and the low-poly in the lift from the game camera, beside the stand-in it replaces. After every export: `cd web && node scripts/pack-glbs.mjs`, then re-render the icons.

### Code and data each new find needs (round 2 or 3, not now)

- A row in `BURIED_FINDS`, with `months`, `hours` and `weather` where the find has a condition, and a seed migration through `scripts/gen-seeds.mjs`.
- `relicsOf` and `digRoll` read the moment (`lib/collections/logic.ts` `momentFrom`) so conditional finds join the pool only while they're out, plus the rarity-share pick and the Fallen Star's roll.
- Gift keys in `RESIDENT_GIFTS`.
- Recipe changes in `recipes.ts`.
- The Sealed Tide Tin calls the bottle's existing recipe path (`lib/crafting/service.ts` `openBottle`) rather than a copy of it.

## 5. Open questions for David

1. **The list.** Which of the 20 new finds (18 new, 2 event) stay, go or get renamed? Are the one-liners OK?
2. **The Founder's things.** May two of the Founder's things be dug up (the compass, the screwdriver)? If so, should they be keepsakes that can't be sold?
3. **The Broken Sudo** is labelled legendary but rolls far rarer than any legendary. Should it show as Divine? What does it do once found: is it the start of the sudo loop (repair it with Pim, the way the lore has you repair Root)?
4. **Museum room.** The nature room has six cases, shared with the shells, flowers and mushrooms. 28 finds won't fit. Do you want a finds wing (the lane file mentions one; none exists yet), or more cases in the nature room?
5. **Odds.** A share per rarity (a sand legendary about once in 200 digs) or per item (about once in 600)? Should better shovels shift odds toward rarer finds, or only find more relics as today?
6. **Crafting.** May the Sturdy, Crystal and Golden shovel recipes take dig finds (rivets, a geode, old coins), and may the lamps, clock, necklace and Glass rod take the finds listed, as changes to existing recipes? New outputs (the wind chime, the charm, the pendant, the pearl pin) are a later round.
7. **Cracking a geode for crystal.** This needs a recipe that outputs a collection item, which recipes can't do today. Yes, or keep the geode a museum piece?
8. **Event finds.** Keep the Tourney Ribbon and the Lost Light Bulb, or no event finds for now?
9. **Home decoration.** Finds can't be placed at home today. Do you want a home display shelf for finds (a new feature), or should finds reach the home only through crafted furniture?
10. **References.** Will you supply references per find, or OK the lane to search headless and show you picks first? And can the Meshy key go into the keychain before round 2?
