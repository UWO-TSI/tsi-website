# Treasure: what you dig up

Lane `treasure`. Round 1 (2026-11-01) wrote the first list. Round 2 (2026-11-02) rewrites it after David's review: finds are the island's rare crafting ingredients, every find shows its odds as a percentage, the Fallen Star starts a series, the Broken Sudo opens a new category (Contraband), geodes crack open, and the important materials wait for David's references. Still the list only: no code, no models this round.

David (main quest r3 review, 2026-11-01): "i think about time we do 1 round of all dug up treasure, make like a list of like stuff that can be dug up and model it and give it rarity and purpose"

David's round 1 marks (2026-11-02, verbatim, the review page https://claude.ai/artifact/M11g6fDwzN2UzVCrr2VLnw). Approved: tr-today, tr-models.
- tr-sand: "give the percentage too for the rarity, more rare core crafting ingredient, like a few more legendary item to make legendary gear for mage, marksman, and the classes, "
- tr-dirt: "more rare core crafting ingredient for unique weapons gear or clothing in the future. sudo is like contraband tier, special crystals for special mage staffs"
- tr-special: "fallen star should be core crafting material like fallen star rod or weapon and is gonna be a series."
- tr-odds: "it should be very hard to dig out, so with starter shovel should be 1 in 600"
- tr-questions: "idk what u wanna do with the compass shit, sudo should be its own catagory called contraband, need to rebuild muesum interior later, better shovel yes thats why you want better shovels, yes, geode can be cracked and have different rarity geodes. sure event find, later, basic text prompt for not improtant stuff, and give me important material that i will provide reference for, legendary and divine gear digs should have like a glow or aura to it, like a different type of material whem modeling it"

## 1. What exists today (approved in round 1)

**The dig.** 8 dig spots on sand and 8 on dirt (`lib/game/islandNodes.ts` `digSpots`), each dug once an hour. The server rolls the loot with the held shovel's tier (`lib/collections/digLoot.ts` `digRoll`, called from `lib/collections/service.ts` `digAt`).

| Kind | Tier 1 shovel | Tier 5 (Golden) |
|---|---|---|
| Relic (a buried find, by rarity weight 60, 25, 10, 4, 1) | 50% | 58% |
| Ore (iron nugget 85%, gold nugget 15%) | 15% | 23% |
| Gem | 0.3% | 1% |
| Broken Sudo (its own roll, on either surface) | 0.02% | 0.1% |
| Coins (a purse of 10 to 50) | what's left | what's left |

Shovels: Shovel (starter, from Pim), Iron (shop), Sturdy, Crystal, Golden (crafted). Today a better shovel finds more relics, not rarer ones.

**The buried finds** (`BURIED_FINDS` in `lib/collections/roster.ts`): Sea Glass, Old Coin, Ammonite (sand); Pottery Shard, Geode, Amber, Trilobite, Broken Sudo (dirt). All eight are primitive stand-ins with no references (`art/props-enemies/build_mining.py`). Today they are a museum slot (the nature room's six shared cases), a sell price (the `nature` row of `SELL_PRICES`, 4 to 1000 coins), and dig counts for Pim's quest chapter. No recipe uses a find; only ores and rocks are materials (`lib/crafting/recipes.ts`).

**Already in the code that this round meets:** the rarity ladder (`lib/rarity.ts`) already has a Contraband tier, the dark one, and today it means staff tools only: "No shop, drop, catch, quest, recipe ... or reward ever grants one" (David, 2026-10-27: "like mod tools normal ppl cant get it"), held to that by `rarity.test.ts`. The Broken Sudo as Contraband conflicts with that rule; section 8 and question 1 cover it.

## 2. The rules every find follows

1. **Finds are crafting ingredients first.** Every find feeds a recipe: a tool, furniture, or (most of the rare ones) future unique weapons, gear and clothing. The museum, gifts and sell price come on top.
2. **Rarity means what it's for.** Commons and uncommons build tools and furniture. Rares and epics are the core materials for unique gear. Each class family has two legendary materials, one from sand and one from dirt, so legendary gear needs both surfaces. Divine is the Fallen Star. Contraband is its own category.
3. **Odds are hard and shown.** Every find shows its chance per dig as a percentage and "1 in N", for the shovel you're holding. A legendary is about 1 in 600 with the starter shovel. Better shovels shift odds toward rarer finds.
4. **Fits the island and the lore.** Beach and soil things, fossils, salvage from the buried hull. No real names. Item text never quotes the Founder or explains the war.
5. **Uses what's there.** One rarity ladder (`lib/rarity.ts`), the species fields for season, hour and weather, the `nature` sell row, recipes as rows in `recipes.ts`, gifts as key entries in `RESIDENT_GIFTS`.
6. **Gems stay very rare.** The gem roll is unchanged and no find converts to gems.

## 3. The categories

| Category | Rarity | What they are | Concept from |
|---|---|---|---|
| Shore and soil finds | common, uncommon | Everyday salvage, shells, fossils. Materials for tools, furniture and the sudo parts later. | Text prompt |
| Core materials | rare, epic | The ingredients for future unique weapons, gear and clothing: heartwood, sea silk, pearls, amber, storm glass. | Text prompt |
| Geodes | common, uncommon, rare | Crack open at Pim's bench for crystal, glow stone and the mage crystals (section 6). | David's references |
| Mage crystals | epic | One per Arcane subclass, the hearts of special mage staffs. Only from geodes. | David's references |
| Family legendaries | legendary | Two per class family (one sand, one dirt), the cores of legendary gear for that family. Glow material. | David's references |
| The Fallen Star series | Divine (and Stardust, epic) | The Fallen Star is the core of a series of Divine crafts: the rod first, then one per family (section 7). Holographic material. | David's references |
| Contraband | Contraband | Things the island would rather you didn't have. The Broken Sudo is the first and only one (section 8). | David's references |
| Event finds | later | The Tourney Ribbon and the Lost Light Bulb. David: "sure event find, later". | later |

The class families are the combat design sheet's (`specs/classes/design-sheet.md`): **Arcane** (purple: Elementalist, Illusionist, Necromancer, Transmuter; the mages), **Ranger** (blue: Marksman, Hunter, Sniper, Gunslinger), **Vanguard** (yellow: Guardian, Monk, Juggernaut, Assassin) and **Warden** (green: Summoner, Shaman, Druid, Priest).

## 4. The finds

**Odds column:** the chance per dig with the **starter shovel**, on that find's surface, while it's out (its season, hour or weather holds). Commons share what the rest leave, so they move a little when a conditional find is out; the figure shown is with no condition out. Better shovels: section 5.

**Where:** *sand* is the beach dig spots, *dirt* the soil ones. *Clear nights* means 20:00 to 04:00 with clear weather.

**Purpose key:** **C** crafting material (existing recipe, or the future gear named). **M** museum piece. **G** a gift someone loves (key-level). **R** recipe source. **Q** quest item. **S** a sudo part once the pet loop lands. **K** keepsake.

**Model route, every find:** a concept turnaround first (an ElevenLabs image of the find from several angles), then modelled in headless Blender from those views. Meshy is paused (David, 2026-11-02: "dont use meshy as for now, just try to replicant the same output through using blender and modeling it from the multi angle designs"). **Concept from** says what the turnaround starts from: *Text prompt* (the prompt in the last column; David: "basic text prompt for not improtant stuff") or *David's ref* (it waits for his references, design bible, Models 1).

### Sand

| # | Find | Category | Rarity | Starter odds | Where | Purpose | Concept from | Reference or text prompt |
|---|---|---|---|---|---|---|---|---|
| 1 | Sea Glass | Shore | common | 10% (1 in 10) | sand | C: the Glass rod (`rod-glass`), a wind chime later; M; G: Juniper | Text prompt | "small rounded frosted sea glass pebble, pale aqua, worn smooth edges" |
| 2 | Sand Dollar | Shore | common | 10% (1 in 10) | sand | C: the shell necklace; M; G: Bram | Text prompt | "flat round sand dollar, pale beige, five-petal star pattern on top" |
| 3 | Hull Rivet | Shore | common | 10% (1 in 10) | sand | C: the Sturdy shovel in place of iron; S (limbs); G: Pim | Text prompt | "large rusty iron rivet, domed head, short thick shank" |
| 4 | Tide-Rusted Gear | Shore | uncommon | 4% (1 in 25) | sand | C: the wall clock; S (the fishing part family); G: Pim | Text prompt | "small brass gear, twelve teeth, rust and green patina" |
| 5 | Old Coin | Shore | uncommon | 4% (1 in 25) | sand | C: the Golden shovel (3 coins); M; G: Toren | Text prompt | "worn gold coin, thick rim, faint wave stamp" |
| 6 | Shark Tooth | Shore | uncommon | 4% (1 in 25) | sand | C: Ranger arrowheads and a tooth charm (future gear); M; G: Bram | Text prompt | "single shark tooth, triangular, serrated edges, ivory with a grey root" |
| 7 | Ammonite | Core | rare | 2% (1 in 50) | sand | C: the spiral core of Warden charms and tome clasps (future gear); M; G: Odile | Text prompt | "ammonite fossil, tight spiral shell with ribs, sandy grey stone" |
| 8 | Bleached Heartwood | Core | rare | 2% (1 in 50) | sand | C: staff shafts and bow staves (future weapons), the Fallen Star rod's blank | Text prompt | "short log of sun-bleached driftwood heartwood, silver white, spiral grain, smooth" |
| 9 | Storm Glass | Core | rare | 2% (1 in 50) | sand, in rain or the hour after | C: the Sniper's and Marksman's lens (future weapons), the Glass rod's rare variant; M; G: Sable | Text prompt | "teardrop of dark blue-grey glass with a cloudy swirl inside" |
| 10 | Sealed Tide Tin | Core | rare | 2% (1 in 50) | sand | R: opens to teach a recipe from the bottle's pool (coins once you know them all) | Text prompt | "small dented tin box, rounded corners, barnacles, lid sealed with wax" |
| 11 | Loose Pearl | Core | epic | 0.67% (1 in 150) | sand | C: buttons, clasps and pins for future clothing, the shell necklace (fancier); M; G: Juniper | Text prompt | "single round pearl, cream white, soft sheen" |
| 12 | Sea Silk | Core | epic | 0.67% (1 in 150) | sand | C: the cloth of every future legendary garment and the Starlit Cloak | Text prompt | "small coiled skein of fine golden-brown thread, glossy" |
| 13 | Moonglass | Family legendary (Arcane) | legendary | 0.17% (1 in 600) | sand | C: the glass of Arcane robes, hoods and circlets (future clothing); M | David's ref | David's references |
| 14 | Brass Compass | Family legendary (Ranger) | legendary | 0.17% (1 in 600) | sand | C: the sight on every legendary Ranger weapon (future weapons); M | David's ref | David's references |
| 15 | Keel Iron | Family legendary (Vanguard) | legendary | 0.17% (1 in 600) | sand | C: blades, shields and gauntlets (future weapons); M | David's ref | David's references |
| 16 | Sun Coral | Family legendary (Warden) | legendary | 0.17% (1 in 600) | sand | C: Warden vestments and charms (future clothing); M | David's ref | David's references |

### Dirt

| # | Find | Category | Rarity | Starter odds | Where | Purpose | Concept from | Reference or text prompt |
|---|---|---|---|---|---|---|---|---|
| 17 | Pottery Shard | Shore | common | 8% (1 in 12.5) | dirt | C: the monstera pot beside clay; M; G: Mayor Eliza | Text prompt | "curved terracotta shard with a faded blue painted band" |
| 18 | Copper Wire | Shore | common | 8% (1 in 12.5) | dirt | C: the floor lamp, the streetlamp, the wall clock; S (the ribbon); G: Pim | Text prompt | "loose coil of copper wire, green verdigris at the ends" |
| 19 | Lost Keycap | Shore | common | 8% (1 in 12.5) | dirt | C: a keycap charm (future accessory); M; G: Pim and Alice | Text prompt | "single keyboard keycap, off-white, blank worn top" |
| 20 | Rough Geode | Geode | common | 8% (1 in 12.5) | dirt | Crack it (section 6) | David's ref | David's references (outside and the cracked inside) |
| 21 | Leaf Fossil | Shore | uncommon | 4% (1 in 25) | dirt | C: a Druid's tome cover (future gear); M; G: Nell and Mayor Eliza | Text prompt | "flat grey stone slab with a leaf fossil pressed in, fine veins" |
| 22 | Banded Geode | Geode | uncommon | 4% (1 in 25) | dirt | Crack it (section 6). Today's Geode becomes this one. | David's ref | David's references |
| 23 | Name Badge | Shore | uncommon | 4% (1 in 25) | dirt | M (a club relic); G: Alice; Q: Alice pins it on the HQ board | Text prompt | "rectangular pin-on name badge, red top band, blank white panel" |
| 24 | Snow Quartz | Shore | uncommon | 4% (1 in 25) | dirt, winter (Dec to Feb) | C: the crystal circlet in place of crystal; M; G: Sable | Text prompt | "cluster of three milky white quartz points, frosty" |
| 25 | Crystal Geode | Geode | rare | 2% (1 in 50) | dirt | Crack it (section 6): the best odds of a mage crystal | David's ref | David's references |
| 26 | Mossy Circuit Board | Core | rare | 2% (1 in 50) | dirt | C: the circuitry of future Gunslinger and Transmuter gear; S (chiplet's PCB shell); M; G: Pim | Text prompt | "small green circuit board, gold traces, moss growing along the traces, two chips" |
| 27 | Glow Stone | Core | rare | 2% (1 in 50) | dirt, at night (20:00 to 04:00) | C: the lamps in place of a firefly, the Star Lantern; M; G: Sable | Text prompt | "smooth river pebble with pale green faintly glowing veins" |
| 28 | Ancient Seed | Core | rare | 2% (1 in 50) | dirt, spring (Mar to May) | C: the Druid's living staff (future weapon); S (pip's seed pod); M; G: Mayor Eliza | Text prompt | "large teardrop seed, dark brown husk, a thin crack showing green" |
| 29 | Amber | Core | epic | 0.67% (1 in 150) | dirt | C: the Shaman's and Priest's focus stones (future gear), an amber pendant later; M; G: Odile | Text prompt | "rounded piece of honey amber, translucent, a small leaf inside" |
| 30 | Worn Screwdriver | Core | epic | 0.67% (1 in 150) | dirt | Q: Pim's quest to restore it; M; K (round 1's Founder tie, question 8) | Text prompt | "old flat-head screwdriver, worn wooden handle, steel shaft" |
| 31 | Veil Crystal | Family legendary (Arcane) | legendary | 0.17% (1 in 600), plus 1% of Crystal Geodes | dirt | C: the heart of every legendary Arcane staff and tome (future weapons); M | David's ref | David's references |
| 32 | Ironwood Burl | Family legendary (Ranger) | legendary | 0.17% (1 in 600) | dirt | C: bow limbs and gun stocks (future weapons); M | David's ref | David's references |
| 33 | Bedrock Heart | Family legendary (Vanguard) | legendary | 0.17% (1 in 600) | dirt | C: armour plate and fist wraps' knuckle plates (future gear); M | David's ref | David's references |
| 34 | Trilobite | Family legendary (Warden) | legendary | 0.17% (1 in 600) | dirt | C: the core of legendary totems and tomes (future weapons); M; G: Odile | David's ref | David's references |

### Either surface, by their own rolls, and from geodes

| # | Find | Category | Rarity | Starter odds | Where | Purpose | Concept from | Reference or text prompt |
|---|---|---|---|---|---|---|---|---|
| 35 | Stardust | Fallen Star series | epic | 0.67% (1 in 150) | either, clear nights | C: the step material of every Fallen Star craft (section 7) | Text prompt | "small glass vial of glittering silver and gold dust, cork stopper" |
| 36 | Fallen Star | Fallen Star series | Divine | 0.04% (1 in 2,500), own roll | either, clear nights | C: the core of the series (section 7); M (the nature room's star piece); G: Sable | David's ref | David's references |
| 37 | Broken Sudo | Contraband | Contraband | 0.02% (1 in 5,000), own roll | either (as the code rolls it today) | K; the hook for the sudo loop later (section 8) | David's ref | David's references (and the sudo design language) |
| 38 | Tempest Crystal | Mage crystal (Elementalist) | epic | about 0.49% (1 in 205), geodes only | cracked from a geode | C: the Elementalist's special staff (future weapon); the Rune staff in place of crystal | David's ref | David's references |
| 39 | Mirage Crystal | Mage crystal (Illusionist) | epic | about 0.49% (1 in 205), geodes only | cracked from a geode | C: the Illusionist's special staff; the Rune staff in place of crystal | David's ref | David's references |
| 40 | Gloam Crystal | Mage crystal (Necromancer) | epic | about 0.49% (1 in 205), geodes only | cracked from a geode | C: the Necromancer's special staff; the Rune staff in place of crystal | David's ref | David's references |
| 41 | Prism Crystal | Mage crystal (Transmuter) | epic | about 0.49% (1 in 205), geodes only | cracked from a geode | C: the Transmuter's special staff; the Rune staff in place of crystal | David's ref | David's references |

A mage crystal's figure is per dirt dig, through the geodes it can come from (section 6), if you crack every geode you dig.

**Later (David: "sure event find, later"):** the Tourney Ribbon (uncommon, dirt, during the fall tourney) and the Lost Light Bulb (uncommon, sand, during the winter lights), as round 1 had them.

**Counts:** 41 finds plus 2 event finds later. Sand 16, dirt 18, 3 on their own rolls or nights, 4 from geodes only. By rarity: common 7, uncommon 7, rare 8, epic 9 (with the 4 mage crystals and Stardust), legendary 8, Divine 1, Contraband 1. 8 exist today as stand-ins (the Geode becomes the Banded Geode), 33 are new.

The non-relic payouts stay as they are: the purse of 10 to 50 coins, iron and gold nuggets, the very rare gem.

### Legendary gear per family (a sketch, the gear itself is later)

Legendary gear for a family takes that family's two legendaries, one dug from sand and one from dirt, plus a core material. Which pieces get made, and their stats, are the combat and wardrobe lanes' calls later; this is only what the dig supplies.

| Family | Sand legendary | Dirt legendary | Core materials that go with them | Sketch |
|---|---|---|---|---|
| Arcane (the mages) | Moonglass | Veil Crystal | the subclass's mage crystal, Bleached Heartwood, Sea Silk | A legendary staff: Veil Crystal heart, the subclass crystal set in it, a heartwood shaft. A Moonglass circlet and a Sea Silk robe. |
| Ranger (the marksmen) | Brass Compass | Ironwood Burl | Storm Glass, Shark Tooth, Mossy Circuit Board | A legendary bow or gun: Ironwood limbs or stock, the compass needle as its sight, a Storm Glass lens for the Sniper, circuit parts for the Gunslinger. |
| Vanguard | Keel Iron | Bedrock Heart | Hull Rivet, Loose Pearl | A legendary blade, shield or wraps from Keel Iron; Bedrock Heart armour plate. |
| Warden | Sun Coral | Trilobite | Ammonite, Amber, Ancient Seed, Leaf Fossil | A legendary totem or tome with a Trilobite core and an Amber focus; Sun Coral vestments; the Druid's living staff from the Ancient Seed. |

### One-liners for the new finds (the item text, for David's edit)

Short, in the voice of the existing ones. Round 1's lines stay for the finds that carry over.

- Bleached Heartwood: "The sea took the bark and the softness. What's left won't bend for anyone."
- Sea Silk: "Spun by something small and patient, a long time ago."
- Moonglass: "Glass that kept a little of the moon. It's brighter in the dark."
- Brass Compass: "The needle won't point north. It points at whatever you're looking at."
- Keel Iron: "The heaviest thing the tide ever gave back."
- Sun Coral: "Dry as bone and still warm, as if it remembers being somewhere sunny."
- Rough Geode: "Lumpy, plain and very heavy. Promising."
- Banded Geode: "Plain on the outside. Wait till you see the inside." (today's Geode line)
- Crystal Geode: "It rattles faintly. Something in there has edges."
- Veil Crystal: "Look through it and the horizon goes soft."
- Ironwood Burl: "A knot of root so dense it sinks in water."
- Bedrock Heart: "The island's oldest stone. It has never chipped."
- Trilobite: "Older than the dinosaurs, and it still looks surprised." (as today)
- Stardust: "It fell with something bigger. It wants to be near it again."
- Tempest Crystal: "Crackles when you hold it near water."
- Mirage Crystal: "It's never quite where you put it down."
- Gloam Crystal: "Holds the colour of the minute after sunset."
- Prism Crystal: "Splits light into more colours than you knew."

## 5. The odds, per shovel tier

David: "it should be very hard to dig out, so with starter shovel should be 1 in 600", and "better shovel yes thats why you want better shovels".

**How it works.** The kind roll stays (relic, ore, gem, the two own rolls, coins). Inside the relic share, each find no longer weighs its rarity's number. Instead **each find has a fixed chance per dig by its rarity and the shovel's tier**, and the commons share what's left of the relic share. So adding a new rare never makes the others rarer, a legendary is exactly what the table says, and the percentage a find shows is the real one.

**What a dig turns up (the kind):**

| Kind | Shovel | Iron | Sturdy | Crystal | Golden |
|---|---|---|---|---|---|
| A buried find (the relic share) | 50% | 52% | 54% | 56% | 58% |
| Ore | 15% | 17% | 19% | 21% | 23% |
| Gem (unchanged) | 0.3% | 0.4% | 0.5% | 0.7% | 1% |
| Fallen Star (clear nights only) | 0.04% (1 in 2,500) | 0.05% (1 in 2,000) | 0.0625% (1 in 1,600) | 0.083% (1 in 1,200) | 0.125% (1 in 800) |
| Broken Sudo (unchanged) | 0.02% (1 in 5,000) | 0.03% (1 in 3,333) | 0.04% (1 in 2,500) | 0.06% (1 in 1,667) | 0.1% (1 in 1,000) |
| Coins (what's left; a clear night takes the Fallen Star's share from it) | 34.7% | 30.6% | 26.5% | 22.2% | 17.9% |

**Each find's chance per dig, by rarity (while it's out):**

| Rarity | Shovel | Iron | Sturdy | Crystal | Golden |
|---|---|---|---|---|---|
| Legendary | 0.17% (1 in 600) | 0.21% (1 in 480) | 0.25% (1 in 400) | 0.33% (1 in 300) | 0.5% (1 in 200) |
| Epic | 0.67% (1 in 150) | 0.8% (1 in 125) | 1% (1 in 100) | 1.25% (1 in 80) | 1.67% (1 in 60) |
| Rare | 2% (1 in 50) | 2.25% (1 in 44) | 2.5% (1 in 40) | 3% (1 in 33) | 3.5% (1 in 29) |
| Uncommon | 4% (1 in 25) | 4.25% (1 in 24) | 4.5% (1 in 22) | 4.75% (1 in 21) | 5% (1 in 20) |
| Common, sand (each of 3) | 10% | 10% | 10% | 9.6% | 9.1% |
| Common, dirt (each of 4) | 8% | 8.1% | 8.1% | 8% | 7.7% |

Legendaries get three times likelier from the starter shovel to the Golden one, epics two and a half times, rares nearly twice; commons get a little rarer. That's the dig's upgrade loop, as the rod has the fishing one, and the Sturdy, Crystal and Golden recipes take dig finds (rivets, coins, crystal from geodes), so digging pays for the next shovel.

**Totals with no condition out, starter shovel:** on sand, any legendary 0.67% (1 in 150), epic 1.33%, rare 6%, uncommon 12%, common 30%. On dirt, any legendary 0.67%, epic 1.33%, rare 4%, uncommon 12%, common 32%. With every condition out at once (a winter night on dirt) the commons drop to about 6.3% each, never below zero.

**Where the percentage shows:** the find's detail in the bag and the museum card show "1 in N (x%) per dig" for the held shovel, and the shovel's detail shows its row of this table. Coins on clear nights and the commons' share are the only figures that move.

## 6. Geodes

David: "yes, geode can be cracked and have different rarity geodes."

A geode is dug like any find, then cracked at Pim's bench: a recipe with one geode in and one roll out. Cracking is free. Today's Geode becomes the Banded Geode. A geode can also stay whole for the museum.

| Inside (one roll per geode) | Rough Geode (common) | Banded Geode (uncommon) | Crystal Geode (rare) |
|---|---|---|---|
| Stone (`rock_stone`) | 35% | | |
| Iron nugget | 20% | | |
| Gold nugget | 8% | 20% | |
| Crystal (`rock_crystal`) | 35% | 50% | 33% |
| Glow Stone | | 15% | 6% |
| A mage crystal (one of the four, evenly) | 2% (0.5% each) | 15% (3.75% each) | 60% (15% each) |
| Veil Crystal (the Arcane legendary) | | | 1% |

Per dirt dig with the starter shovel that's about 0.49% (1 in 205) for each mage crystal, and the Veil Crystal at about 0.19% (1 in 535) from digging and Crystal Geodes together. The crystal inside gives the Crystal shovel, the circlet and the Rune staff a dig source beside the pickaxe.

## 7. The Fallen Star series

David: "fallen star should be core crafting material like fallen star rod or weapon and is gonna be a series."

The Fallen Star is Divine, the rarest find, and the core material of a series of Divine crafts. Stardust (epic, the same clear nights) is the step material, so a night of digging makes progress even without a star. One series item per content drop (principle 8), the rod first.

| # | Item | What it is | Recipe sketch | Whose call |
|---|---|---|---|---|
| 1 | Fallen Star Rod | A Divine rod, the first of the series | 1 Fallen Star, 5 Stardust, 1 Bleached Heartwood, 2 Sea Silk (the line) | Its stats: rod-gear |
| 2 | Starfall Staff | The Arcane finish: any Arcane subclass's signature weapon in its Starfall look | 2 Fallen Stars, 5 Stardust, 1 Veil Crystal, 1 mage crystal | Skin or tier: combat (question 6) |
| 3 | Starfall Bow | The Ranger finish (bow or gun, by subclass) | 2 Fallen Stars, 5 Stardust, 1 Ironwood Burl, 1 Brass Compass | combat |
| 4 | Starfall Blade | The Vanguard finish (blade, shield or wraps) | 2 Fallen Stars, 5 Stardust, 1 Keel Iron, 1 Bedrock Heart | combat |
| 5 | Starfall Totem | The Warden finish (totem or tome) | 2 Fallen Stars, 5 Stardust, 1 Trilobite, 1 Sun Coral | combat |
| 6 | Starlit Cloak | Clothing | 1 Fallen Star, 3 Stardust, 2 Sea Silk, 1 Loose Pearl | wardrobe |
| 7 | Star Lantern | A home decoration | 1 Fallen Star, 2 Stardust, 1 Glow Stone | furniture |

Each subclass has one signature weapon type (design sheet, section 1.5), so a family's Starfall item is a finish for all four of its subclasses' weapons rather than a new weapon type. The design sheet's shop skins change materials and never stats (section 1.10); the lane's recommendation is the same for Starfall: Divine look, crafted not bought, stats unchanged (question 6).

Every series item is Divine and gets the holographic material (section 9), and each one needs David's references.

## 8. Contraband

David: "sudo is like contraband tier", "sudo should be its own catagory called contraband".

**What it means in the game:** Contraband is what the island would rather you didn't have. A finished sudo is a crossing key (lore, sudo canon: the name is the permission), and this one was built and never flashed. The Keepers don't hand such things out, and nobody sells them. So:
- **Found, never bought, sold, traded or gifted.** No shop, sell price, marketplace listing, trade or gift. It shows the dark Contraband badge and sits in its own Contraband tab in the bag.
- **The rarest roll.** Its own roll, 1 in 5,000 digs with the starter shovel to 1 in 1,000 with the Golden one (section 5), on either surface.
- **A keepsake now, the sudo loop's hook later.** Once the pet loop lands, Pim helps you repair it the way the lore has you repair Root. A second one stacks; it can break down into sudo parts when parts exist.
- **The Broken Sudo is the first and only Contraband find** for now.

**The conflict with today's rule.** `lib/rarity.ts` keeps the Contraband tier for staff tools only, and no drop may ever grant one (David, 2026-10-27). Two ways to fit the sudo in (question 1):
- **A (the lane's pick): widen the tier.** Contraband becomes "never bought, sold or traded": staff tools still come only by admin grant, and the dig's sudo roll is the one other way in. The `OBTAINABLE` test and the `NEXT_PUBLIC_CONTRABAND` display flag change to allow Contraband finds for everyone, and staff tools keep their `mayHoldContraband` gate.
- **B: a category only.** Contraband is a find category with its own tab, the sudo's rarity shows as Divine, and the staff-only tier stays untouched. Two different things then share one name.

## 9. Modelling (two versions and budgets approved in round 1)

**Two versions each.** High-def at `/assets/game/forage/hd/find_<key>.glb` (the museum case, the icon render, the reward card) and low-poly at `/assets/game/forage/find_<key>.glb` (the lift above your head after a dig). `worldModel`'s `HIGH_DEF` pattern (`lib/game/world/active.ts`) grows to cover `game/forage/hd/`. The low-poly is decimated from the high-def.

**Budgets** (`specs/perf/budget.md`): low-poly 150 to 600 triangles (cap 2,000), 1 primitive, 1 material, plain colour with its look class. High-def 1,500 to 4,000 triangles, up to 3 primitives and 3 materials, one 512 px texture only where it shows. Legendary, Divine and Contraband finds add one glow material to each version (below).

**Route.** One route for every find: a concept turnaround (an ElevenLabs image showing the find from the front, side, back and top), then the model built in headless Blender from those views (a blockout from the silhouettes, then bevels, loop cuts, subdivision and proportional edits until it matches every view). No Meshy (paused, David, 2026-11-02). 24 turnarounds start from the text prompts in section 4, and 17 start from David's references (the 8 family legendaries, the Fallen Star, the Broken Sudo, the 4 mage crystals and the 3 geodes). Each turnaround goes to David before its model starts. The low-poly copy is decimated from the high-def.

**What David sends references for (the important materials):**

| Find | What the reference should show |
|---|---|
| Rough, Banded and Crystal Geode | The outside of each and the cracked inside (each tier's inside reads differently) |
| Tempest, Mirage, Gloam and Prism Crystal | Each crystal's shape and colour (four distinct cuts, the Arcane purple family) |
| Veil Crystal | The Arcane legendary: a staff heart |
| Moonglass | The Arcane sand legendary |
| Brass Compass | The Ranger legendary: the compass and its needle |
| Ironwood Burl | The Ranger dirt legendary |
| Keel Iron | The Vanguard sand legendary: an ingot or a piece of old keel |
| Bedrock Heart | The Vanguard dirt legendary |
| Sun Coral | The Warden sand legendary |
| Trilobite | The Warden dirt legendary (replaces the stand-in) |
| Fallen Star | The Divine core: the star itself |
| Broken Sudo | Contraband: a sudo chassis with an empty heart socket, in the sudo design language (robot-cute, screen-faced, hardware-honest) |
| The Fallen Star series (later) | The rod first, then each family's Starfall finish, the cloak and the lantern, as each one comes up |

**Glow and aura** (David: "legendary and divine gear digs should have like a glow or aura to it, like a different type of material whem modeling it"):
- **Legendary:** the body keeps plain colour and its look class, plus one **glow part** in the family's colour (Arcane purple, Ranger blue, Vanguard yellow, Warden green): an emissive core, vein or edge, modelled as its own material named for a new `glow` preset in `MATERIAL_PRESETS` (`lib/game/modelMaterials.ts`). When it's lifted after a dig, sits in a museum case or shows on the reward card, a slow ring of motes in the same colour circles it (the motes of `components/game/oracle/FamilyAura.tsx`, reused).
- **Divine (the Fallen Star and its series):** the glow part is a **holographic** material that shifts hue with the view angle, the 3D form of the Divine badge (a new `holo` preset), plus a stronger aura: a soft halo and a few twinkles. A Fallen Star lifts with a short star trail.
- **Contraband (the lane's suggestion, question 11):** no aura; a dark material with a faint flicker on the sudo's screen face.
- **Reduced motion:** the aura holds still. The glow part counts as the second material in the low-poly copy; the aura gets priced in `specs/perf/effects-cost.md` from its first run.

**Order when models start:** the 8 stand-ins first (they replace live models and icons), then the text-prompt finds, then the reference finds as David's references arrive. Each goes to David in both versions beside the stand-in it replaces. After every export, `cd web && node scripts/pack-glbs.mjs`, then re-render the icons.

## 10. Later

- **The museum interior** gets rebuilt later (David: "need to rebuild muesum interior later"). Its six shared nature cases can't hold 41 finds. Where the finds, the Contraband and the Fallen Star show is that rebuild's call.
- **Event finds** later: the Tourney Ribbon and the Lost Light Bulb.
- **Code and data, its own round after the models:** the rows in `BURIED_FINDS` with `months`, `hours` and `weather`, and seeds through `scripts/gen-seeds.mjs`; `digRoll` changes from rarity weights to the per-find rates of section 5 (inside the relic share, a find's weight is its rate over the relic share), reads the moment so conditional finds join only while they're out, and gains the Fallen Star roll; the geode-cracking recipe, which needs a recipe that outputs a find (recipes can't today); the gift keys; the recipe changes; the Sealed Tide Tin through `openBottle`; the Contraband rule (section 8); the odds shown in the bag and museum.
- **The gear** (legendary weapons, clothing, the Starfall finishes) is the combat, wardrobe and rod-gear lanes' work. The dig only supplies the materials.

## 11. Open questions for David

1. **Contraband:** widen the tier so the dug sudo is the one non-staff way in (A, the lane's pick), or make Contraband a category with the sudo showing as Divine and the staff tier untouched (B)?
2. **1 in 600:** the list reads it as each legendary at 1 in 600 with the starter shovel (any sand legendary is then 1 in 150). Or did you mean all sand legendaries together at 1 in 600 (each then 1 in 2,400)?
3. **The shovel shift:** legendaries from 1 in 600 (starter) to 1 in 200 (Golden). Right size?
4. **Two legendaries per family** (one sand, one dirt, so legendary gear needs both), or one each?
5. **Mage crystals:** four, one per Arcane subclass, from geodes only. OK? Do the other families get their own epic subclass materials later, the same way?
6. **The Starfall weapons:** a Divine finish on each family's signature weapons with stats unchanged (the lane's pick, matching the shop skins), or a real stat tier above tier 5?
7. **The Fallen Star:** 1 in 2,500 clear-night digs with the starter shovel, and Stardust as the step material. OK?
8. **The compass and the Founder:** the lane's call is that the Brass Compass is no longer the Founder's; it becomes the Ranger legendary (its needle is the sight on legendary Ranger weapons), with no plaque case and no quest. Should the Worn Screwdriver also drop its Founder tie, or stay the Founder's (Pim's restore quest, a keepsake)?
9. **Selling:** may legendaries and the Fallen Star still be sold at the `nature` row's price, or are they crafting only?
10. **Cracking a geode:** free at Pim's bench, or a small coin fee?
11. **Contraband's look:** no aura and a screen flicker, or an aura of its own?
12. **Turnarounds:** may the 24 text-prompt turnarounds be generated and shown to you as one batch, before your references for the other 17 arrive?
