# Treasure: what you dig up

Lane `treasure`. Round 1 (2026-11-01) wrote the first list. Round 2 (2026-11-02) made finds the island's rare crafting ingredients, with odds shown, the Fallen Star series and Contraband. Round 3 (2026-11-03) renames the legendary, epic and Divine finds so they sound mythic, gives shovels a rarity ladder like rods (common and uncommon shovels never dig a legendary), and parks geodes for later. Still the list only: no code, no models.

David (main quest r3 review, 2026-11-01): "i think about time we do 1 round of all dug up treasure, make like a list of like stuff that can be dug up and model it and give it rarity and purpose"

David's round 2 marks (2026-11-03, verbatim, the review page https://claude.ai/artifact/XMRD15iGrcSYQDzXcUT51Q). Approved: tr2-sand, tr2-dirt, tr2-special, tr2-star, tr2-contraband (option A: widen the tier), tr2-models.
- tr2-questions (approve): "make common and uncommon shovel not be able to dig legendary"
- tr2-family (redo): "it should be cooler sounding like heart of the sea or smth like that, like sun coreal and keel iron sound lame af, like sun god coral sounds cooler you get me like think that way for legendary and epic and divine should be even cooler"
- tr2-geodes (redo): "do this later"
- tr2-odds (redo): "shovel is gonna be similar to fishing rod where theres rarity, so have an esitmate for the rarity from common to legendary"

David's round 1 marks (2026-11-02, verbatim, https://claude.ai/artifact/M11g6fDwzN2UzVCrr2VLnw). Approved: tr-today, tr-models.
- tr-sand: "give the percentage too for the rarity, more rare core crafting ingredient, like a few more legendary item to make legendary gear for mage, marksman, and the classes, "
- tr-dirt: "more rare core crafting ingredient for unique weapons gear or clothing in the future. sudo is like contraband tier, special crystals for special mage staffs"
- tr-special: "fallen star should be core crafting material like fallen star rod or weapon and is gonna be a series."
- tr-odds: "it should be very hard to dig out, so with starter shovel should be 1 in 600"
- tr-questions: "idk what u wanna do with the compass shit, sudo should be its own catagory called contraband, need to rebuild muesum interior later, better shovel yes thats why you want better shovels, yes, geode can be cracked and have different rarity geodes. sure event find, later, basic text prompt for not improtant stuff, and give me important material that i will provide reference for, legendary and divine gear digs should have like a glow or aura to it, like a different type of material whem modeling it"

**Round 2's question picks, approved with tr2-questions:** Contraband widens the tier (A); each legendary is 1 in 600 on its own, not all together; two legendaries per family, one sand and one dirt; the four mage crystals (parked now with the geodes); Starfall is a Divine finish with stats unchanged; the compass has no Founder tie; Contraband gets no aura, a screen flicker instead; the text-prompt turnarounds go to David as one batch. Two had no pick and stay open (section 12): selling legendaries, and the screwdriver's Founder tie.

## 1. What exists today (approved in round 1)

**The dig.** 8 dig spots on sand and 8 on dirt (`lib/game/islandNodes.ts` `digSpots`), each dug once an hour. The server rolls the loot with the held shovel's tier (`lib/collections/digLoot.ts` `digRoll`, called from `lib/collections/service.ts` `digAt`).

| Kind | Tier 1 shovel | Tier 5 (Golden) |
|---|---|---|
| Relic (a buried find, by rarity weight 60, 25, 10, 4, 1) | 50% | 58% |
| Ore (iron nugget 85%, gold nugget 15%) | 15% | 23% |
| Gem | 0.3% | 1% |
| Broken Sudo (its own roll, on either surface) | 0.02% | 0.1% |
| Coins (a purse of 10 to 50) | what's left | what's left |

Shovels (`lib/game/tools.ts`): Shovel (tier 1, starter, from Pim), Iron (tier 2, a shop slug that's off sale: no tier effect yet, `HOLLOW_TOOLS`), Sturdy, Crystal and Golden (tiers 3 to 5, crafted, `lib/crafting/recipes.ts`). Shovels have no rarity today, and a better one finds more relics, not rarer ones. Rods do have one: each rod has a rarity, and it caps the fish it hooks (`hookCap` in `lib/game/rods.ts`: one rung above the rod's own).

**The buried finds** (`BURIED_FINDS` in `lib/collections/roster.ts`): Sea Glass, Old Coin, Ammonite (sand); Pottery Shard, Geode, Amber, Trilobite, Broken Sudo (dirt). All eight are primitive stand-ins with no references (`art/props-enemies/build_mining.py`). Today they are a museum slot (the nature room's six shared cases), a sell price (the `nature` row of `SELL_PRICES`), and dig counts for Pim's quest chapter. No recipe uses a find; only ores and rocks are materials.

**The Contraband tier** (`lib/rarity.ts`) means staff tools only today, and no drop may grant one (held by `rarity.test.ts`). David chose to widen it (tr2-contraband, option A, section 9).

## 2. The rules every find follows

1. **Finds are crafting ingredients first.** Every find feeds a recipe: a tool, furniture, or (most of the rare ones) future unique weapons, gear and clothing. The museum, gifts and sell price come on top.
2. **Rarity means what it's for.** Commons and uncommons build tools and furniture. Rares and epics are the core materials for unique gear. Each class family has two legendary materials, one from sand and one from dirt, so legendary gear needs both surfaces. Divine is the Heart of the Fallen Star. Contraband is its own category.
3. **Odds are hard and shown, and the shovel sets the ceiling.** Every find shows its chance per dig as a percentage and "1 in N" for the shovel you're holding. A shovel's rarity caps what it can dig, as a rod's caps what it hooks: common and uncommon shovels never dig a legendary (section 6).
4. **The names sound mythic where the rarity is high** (David: "like heart of the sea", "sun god coral"). Commons and uncommons keep plain names; epics get a mythic name; legendaries a grand one; Divine the grandest.
5. **Fits the island and the lore.** Beach and soil things, fossils, salvage from the buried hull. No real names. Item text never quotes the Founder or explains the war; lore arrives sideways.
6. **Uses what's there.** One rarity ladder (`lib/rarity.ts`), the species fields for season, hour and weather, the `nature` sell row, recipes as rows in `recipes.ts`, gifts as key entries in `RESIDENT_GIFTS`. A rename changes the display name and the line; the species key stays.
7. **Gems stay very rare.** The gem roll is unchanged and no find converts to gems.

## 3. The renames (tr2-family redo)

Old name, new name, the one-liner (the item text, for David's edit). Keys don't change (`find_trilobite` stays `find_trilobite`).

### Divine (the grandest)

| # | Old name | New name | One-liner |
|---|---|---|---|
| 36 | Fallen Star | **Heart of the Fallen Star** | "It fell from somewhere no map reaches, and it hasn't stopped shining." |

The only "Heart of" on the island, so the Divine owns the grandest pattern. The series keeps "Fallen Star" in its names (section 8), as David named it.

### Legendary (the family cores)

| # | Family | Surface | Old name | New name | One-liner |
|---|---|---|---|---|---|
| 13 | Arcane | sand | Moonglass | **Tear of the Moon** | "The moon wept once, into the sea. This is what the tide kept." |
| 31 | Arcane | dirt | Veil Crystal | **Eye of the Veil** | "Look through it and the edge of the world goes soft." |
| 14 | Ranger | sand | Brass Compass | **Compass of the Far Horizon** | "Its needle won't point north. It points at whatever you're aiming for." |
| 32 | Ranger | dirt | Ironwood Burl | **Root of the World Tree** | "A knot of root so old it sinks in water. Something still grows from it." |
| 15 | Vanguard | sand | Keel Iron | **Leviathan's Keel** | "The heaviest thing the tide ever gave back. It took the whole sea to carry it." |
| 33 | Vanguard | dirt | Bedrock Heart | **Stone of the Sleeping Titan** | "The island's oldest stone. Hold it still and you can feel it breathe." |
| 16 | Warden | sand | Sun Coral | **Sun God's Coral** | "Still warm, as if the sun god set it down a moment ago." |
| 34 | Warden | dirt | Trilobite | **Elder of the First Dawn** | "It was here before anything had eyes. It still looks surprised." |

The veil is the island's own (lore, "The island"); the name says nothing about what it hides. The Sleeping Titan hints at what lies under the island without saying it.

### Epic

| # | Old name | New name | One-liner |
|---|---|---|---|
| 11 | Loose Pearl | **Siren's Pearl** | "Hold it to your ear and it hums a song nobody remembers." |
| 12 | Sea Silk | **Tideweaver's Silk** | "Spun by something small and patient, a very long time ago." |
| 29 | Amber | **Sunblood Amber** | "A drop of an older sun, still warm. Something small inside is waiting." |
| 30 | Worn Screwdriver | **The Maker's Driver** | "The handle is worn to someone else's grip. It fits yours anyway." |
| 35 | Stardust | **Dust of the Wandering Star** | "It fell with something bigger. It wants to be near it again." |

"The Maker" never says whose hand it was; whether it's the Founder's stays David's call (question 6).

**Parked with the geodes** (epic, names ready for when they come back): Tempest Crystal becomes **Stormcaller's Crystal** ("Crackles when you hold it near water."), Mirage Crystal **Crystal of a Thousand Mirages** ("It's never quite where you put it down."), Gloam Crystal **Shard of the Endless Dusk** ("Holds the colour of the minute after sunset, and won't let it go."), Prism Crystal **Prism of the First Light** ("Splits light into more colours than you knew there were.").

## 4. The categories

| Category | Rarity | What they are | Concept from |
|---|---|---|---|
| Shore and soil finds | common, uncommon | Everyday salvage, shells, fossils. Materials for tools, furniture and the sudo parts later. | Text prompt |
| Core materials | rare, epic | The ingredients for future unique weapons, gear and clothing. | Text prompt |
| Family legendaries | legendary | Two per class family (one sand, one dirt), the cores of legendary gear for that family. Glow material. | David's references |
| The Fallen Star series | Divine (and its Dust, epic) | The Heart of the Fallen Star is the core of a series of Divine crafts: the rod first (section 8). Holographic material. | David's references |
| Contraband | Contraband | Things the island would rather you didn't have. The Broken Sudo is the first and only one (section 9). | David's references |
| Geodes and mage crystals | later | Parked (David: "do this later", section 7). Today's Geode stays as it is. | later |
| Event finds | later | The Tourney Ribbon and the Lost Light Bulb. David: "sure event find, later". | later |

The class families are the combat design sheet's (`specs/classes/design-sheet.md`): **Arcane** (purple: Elementalist, Illusionist, Necromancer, Transmuter; the mages), **Ranger** (blue: Marksman, Hunter, Sniper, Gunslinger), **Vanguard** (yellow: Guardian, Monk, Juggernaut, Assassin) and **Warden** (green: Summoner, Shaman, Druid, Priest).

## 5. The finds

**Odds column:** the chance per dig with the **common shovel** (the one Pim gives you), on that find's surface, while it's out (its season, hour or weather holds). Legendaries show the **rare shovel**'s figure, the first that can dig one. Commons share what the rest leave, so they move a little when a conditional find is out; the figure shown is with no condition out. Every shovel's figures: section 6.

**Where:** *sand* is the beach dig spots, *dirt* the soil ones. *Clear nights* means 20:00 to 04:00 with clear weather.

**Purpose key:** **C** crafting material (existing recipe, or the future gear named). **M** museum piece. **G** a gift someone loves (key-level). **R** recipe source. **Q** quest item. **S** a sudo part once the pet loop lands. **K** keepsake.

**Model route, every find (approved, tr2-models):** a concept turnaround first (an ElevenLabs image of the find from several angles), then modelled in headless Blender from those views. Meshy is paused (David, 2026-11-02). **Concept from** says what the turnaround starts from: *Text prompt* (the prompt in the last column) or *David's ref* (it waits for his references).

### Sand

| # | Find | Category | Rarity | Odds | Where | Purpose | Concept from | Reference or text prompt |
|---|---|---|---|---|---|---|---|---|
| 1 | Sea Glass | Shore | common | 10.2% (1 in 10) | sand | C: the Glass rod (`rod-glass`), a wind chime later; M; G: Juniper | Text prompt | "small rounded frosted sea glass pebble, pale aqua, worn smooth edges" |
| 2 | Sand Dollar | Shore | common | 10.2% (1 in 10) | sand | C: the shell necklace; M; G: Bram | Text prompt | "flat round sand dollar, pale beige, five-petal star pattern on top" |
| 3 | Hull Rivet | Shore | common | 10.2% (1 in 10) | sand | C: the Sturdy shovel in place of iron; S (limbs); G: Pim | Text prompt | "large rusty iron rivet, domed head, short thick shank" |
| 4 | Tide-Rusted Gear | Shore | uncommon | 4% (1 in 25) | sand | C: the wall clock; S (the fishing part family); G: Pim | Text prompt | "small brass gear, twelve teeth, rust and green patina" |
| 5 | Old Coin | Shore | uncommon | 4% (1 in 25) | sand | C: the Spade of the Deep (3 coins); M; G: Toren | Text prompt | "worn gold coin, thick rim, faint wave stamp" |
| 6 | Shark Tooth | Shore | uncommon | 4% (1 in 25) | sand | C: Ranger arrowheads and a tooth charm (future gear); M; G: Bram | Text prompt | "single shark tooth, triangular, serrated edges, ivory with a grey root" |
| 7 | Ammonite | Core | rare | 2% (1 in 50) | sand | C: the spiral core of Warden charms and tome clasps (future gear); M; G: Odile | Text prompt | "ammonite fossil, tight spiral shell with ribs, sandy grey stone" |
| 8 | Bleached Heartwood | Core | rare | 2% (1 in 50) | sand | C: staff shafts and bow staves (future weapons), the Crystal shovel's handle, the Fallen Star Rod's blank | Text prompt | "short log of sun-bleached driftwood heartwood, silver white, spiral grain, smooth" |
| 9 | Storm Glass | Core | rare | 2% (1 in 50) | sand, in rain or the hour after | C: the Sniper's and Marksman's lens (future weapons), the Glass rod's rare variant; M; G: Sable | Text prompt | "teardrop of dark blue-grey glass with a cloudy swirl inside" |
| 10 | Sealed Tide Tin | Core | rare | 2% (1 in 50) | sand | R: opens to teach a recipe from the bottle's pool (coins once you know them all) | Text prompt | "small dented tin box, rounded corners, barnacles, lid sealed with wax" |
| 11 | Siren's Pearl | Core | epic | 0.67% (1 in 150) | sand | C: buttons, clasps and pins for future clothing, the shell necklace (fancier), the Starlit Cloak; M; G: Juniper | Text prompt | "single round pearl, cream white, soft sheen, a faint blue shimmer" |
| 12 | Tideweaver's Silk | Core | epic | 0.67% (1 in 150) | sand | C: the cloth of every future legendary garment and the Starlit Cloak, the Fallen Star Rod's line | Text prompt | "small coiled skein of fine golden-brown thread, glossy" |
| 13 | Tear of the Moon | Family legendary (Arcane) | legendary | 0.17% (1 in 600), rare shovel and up | sand | C: the glass of Arcane robes, hoods and circlets (future clothing); M | David's ref | David's references |
| 14 | Compass of the Far Horizon | Family legendary (Ranger) | legendary | 0.17% (1 in 600), rare shovel and up | sand | C: the sight on every legendary Ranger weapon (future weapons); M | David's ref | David's references |
| 15 | Leviathan's Keel | Family legendary (Vanguard) | legendary | 0.17% (1 in 600), rare shovel and up | sand | C: blades, shields and gauntlets (future weapons), the Spade of the Deep's blade; M | David's ref | David's references |
| 16 | Sun God's Coral | Family legendary (Warden) | legendary | 0.17% (1 in 600), rare shovel and up | sand | C: Warden vestments and charms (future clothing); M | David's ref | David's references |

### Dirt

| # | Find | Category | Rarity | Odds | Where | Purpose | Concept from | Reference or text prompt |
|---|---|---|---|---|---|---|---|---|
| 17 | Pottery Shard | Shore | common | 11.6% (1 in 9) | dirt | C: the monstera pot beside clay; M; G: Mayor Eliza | Text prompt | "curved terracotta shard with a faded blue painted band" |
| 18 | Copper Wire | Shore | common | 11.6% (1 in 9) | dirt | C: the floor lamp, the streetlamp, the wall clock; S (the ribbon); G: Pim | Text prompt | "loose coil of copper wire, green verdigris at the ends" |
| 19 | Lost Keycap | Shore | common | 11.6% (1 in 9) | dirt | C: a keycap charm (future accessory); M; G: Pim and Alice | Text prompt | "single keyboard keycap, off-white, blank worn top" |
| 21 | Leaf Fossil | Shore | uncommon | 4% (1 in 25) | dirt | C: a Druid's tome cover (future gear); M; G: Nell and Mayor Eliza | Text prompt | "flat grey stone slab with a leaf fossil pressed in, fine veins" |
| 22 | Geode | Shore | uncommon | 4% (1 in 25) | dirt | As today: M and a sell price, kept whole until the geode round (section 7) | later | Today's stand-in until the geode round |
| 23 | Name Badge | Shore | uncommon | 4% (1 in 25) | dirt | M (a club relic); G: Alice; Q: Alice pins it on the HQ board | Text prompt | "rectangular pin-on name badge, red top band, blank white panel" |
| 24 | Snow Quartz | Shore | uncommon | 4% (1 in 25) | dirt, winter (Dec to Feb) | C: the crystal circlet in place of crystal; M; G: Sable | Text prompt | "cluster of three milky white quartz points, frosty" |
| 26 | Mossy Circuit Board | Core | rare | 2% (1 in 50) | dirt | C: the circuitry of future Gunslinger and Transmuter gear; S (chiplet's PCB shell); M; G: Pim | Text prompt | "small green circuit board, gold traces, moss growing along the traces, two chips" |
| 27 | Glow Stone | Core | rare | 2% (1 in 50) | dirt, at night (20:00 to 04:00) | C: the lamps in place of a firefly, the Star Lantern; M; G: Sable | Text prompt | "smooth river pebble with pale green faintly glowing veins" |
| 28 | Ancient Seed | Core | rare | 2% (1 in 50) | dirt, spring (Mar to May) | C: the Druid's living staff (future weapon); S (pip's seed pod); M; G: Mayor Eliza | Text prompt | "large teardrop seed, dark brown husk, a thin crack showing green" |
| 29 | Sunblood Amber | Core | epic | 0.67% (1 in 150) | dirt | C: the Shaman's and Priest's focus stones (future gear), an amber pendant later; M; G: Odile | Text prompt | "rounded piece of deep honey-red amber, translucent, a small leaf inside" |
| 30 | The Maker's Driver | Core | epic | 0.67% (1 in 150) | dirt | Q: Pim's quest to restore it; M; K (question 6) | Text prompt | "old flat-head screwdriver, worn wooden handle, steel shaft" |
| 31 | Eye of the Veil | Family legendary (Arcane) | legendary | 0.17% (1 in 600), rare shovel and up | dirt | C: the heart of every legendary Arcane staff and tome (future weapons); M | David's ref | David's references |
| 32 | Root of the World Tree | Family legendary (Ranger) | legendary | 0.17% (1 in 600), rare shovel and up | dirt | C: bow limbs and gun stocks (future weapons), the Spade of the Deep's handle; M | David's ref | David's references |
| 33 | Stone of the Sleeping Titan | Family legendary (Vanguard) | legendary | 0.17% (1 in 600), rare shovel and up | dirt | C: armour plate and fist wraps' knuckle plates (future gear); M | David's ref | David's references |
| 34 | Elder of the First Dawn | Family legendary (Warden) | legendary | 0.17% (1 in 600), rare shovel and up | dirt | C: the core of legendary totems and tomes (future weapons); M; G: Odile | David's ref | David's references (a trilobite; replaces the stand-in) |

Numbers 20 and 25 (the Rough and Crystal Geodes) are parked with the geodes; the numbering stays so round 2's references still line up.

### Either surface, by their own rolls

| # | Find | Category | Rarity | Odds | Where | Purpose | Concept from | Reference or text prompt |
|---|---|---|---|---|---|---|---|---|
| 35 | Dust of the Wandering Star | Fallen Star series | epic | 0.67% (1 in 150), any shovel | either, clear nights | C: the step material of every Fallen Star craft (section 8) | Text prompt | "small glass vial of glittering silver and gold dust, cork stopper" |
| 36 | Heart of the Fallen Star | Fallen Star series | Divine | 0.125% (1 in 800), its own roll, the legendary shovel only | either, clear nights | C: the core of the series (section 8); M (the nature room's star piece); G: Sable | David's ref | David's references |
| 37 | Broken Sudo | Contraband | Contraband | 0.02% (1 in 5,000) to 0.1%, its own roll, any shovel | either (as the code rolls it today) | K; the hook for the sudo loop later (section 9) | David's ref | David's references (and the sudo design language) |

**Later (David: "sure event find, later"):** the Tourney Ribbon (uncommon, dirt, during the fall tourney) and the Lost Light Bulb (uncommon, sand, during the winter lights), as round 1 had them.

**Counts:** 35 finds live in this list, plus 6 parked with the geodes (the Rough and Crystal Geodes and the 4 mage crystals) and 2 event finds later. Sand 16, dirt 16, 3 on their own rolls or nights. By rarity: common 6, uncommon 7, rare 7, epic 5, legendary 8, Divine 1, Contraband 1. 8 exist today as stand-ins, 27 are new.

The non-relic payouts stay as they are: the purse of 10 to 50 coins, iron and gold nuggets, the very rare gem.

### Legendary gear per family (a sketch, the gear itself is later)

Legendary gear for a family takes that family's two legendaries, one dug from sand and one from dirt, plus a core material. Which pieces get made, and their stats, are the combat and wardrobe lanes' calls later; this is only what the dig supplies.

| Family | Sand legendary | Dirt legendary | Core materials that go with them | Sketch |
|---|---|---|---|---|
| Arcane (the mages) | Tear of the Moon | Eye of the Veil | Bleached Heartwood, Tideweaver's Silk (the subclass crystal joins when geodes come back) | A legendary staff: the Eye of the Veil as its heart, a heartwood shaft. A Tear of the Moon circlet and a Tideweaver's Silk robe. |
| Ranger (the marksmen) | Compass of the Far Horizon | Root of the World Tree | Storm Glass, Shark Tooth, Mossy Circuit Board | A legendary bow or gun: World Tree limbs or stock, the compass needle as its sight, a Storm Glass lens for the Sniper, circuit parts for the Gunslinger. |
| Vanguard | Leviathan's Keel | Stone of the Sleeping Titan | Hull Rivet, Siren's Pearl | A legendary blade, shield or wraps from Leviathan's Keel; Titan-stone armour plate. |
| Warden | Sun God's Coral | Elder of the First Dawn | Ammonite, Sunblood Amber, Ancient Seed, Leaf Fossil | A legendary totem or tome with the Elder as its core and a Sunblood focus; Sun God's Coral vestments; the Druid's living staff from the Ancient Seed. |

## 6. Shovels and the odds (tr2-odds redo)

David: "shovel is gonna be similar to fishing rod where theres rarity, so have an esitmate for the rarity from common to legendary", and "make common and uncommon shovel not be able to dig legendary".

### The shovel ladder

Five shovels, one per rung from common to legendary, on today's five tiers (the keys stay; only the Golden one is renamed). Each shows its rarity outline like a rod card.

| Tier | Shovel | Rarity | Sketch | How you get it | Digs up to |
|---|---|---|---|---|---|
| 1 | Shovel (`shovel-basic`) | common | Short pale-wood handle with a rope-wrapped grip, a dull grey iron blade, a little bent at the tip. Plain colour, wood and metal look classes. | Pim hands it over (today's taught tool). | epic |
| 2 | Iron shovel (`shovel-mid`) | uncommon | A longer ash handle with a D-grip, a polished iron blade with a rolled edge and a small step on top. | The shop, back on the shelf now that its tier does something (today it's off sale, `HOLLOW_TOOLS`), and the gear box (`BOX_GEAR`) as today. | epic |
| 3 | Sturdy shovel (`shovel-sturdy`) | rare | A thick oak handle with two iron bands, a broad blade riveted to its socket with hull rivets, a wide foot step. Heavy and honest. | Crafted; the recipe is bought at the shop as today. Recipe: 2 branches, 3 Hull Rivets (in place of iron), 2 stone. The first shovel that can dig a legendary, and made from commons, so the hunt opens early. | legendary |
| 4 | Crystal shovel (`shovel-crystal`) | epic | A silver-white heartwood handle, a blade of clear blue-violet crystal set in an iron collar, a faint sparkle along the edge. | Crafted; the recipe comes from a message bottle or as an epic recipe drop, as today. Recipe: 3 branches, 3 iron nuggets, 2 crystal, 1 Bleached Heartwood (the handle). | legendary |
| 5 | **Spade of the Deep** (was the Golden shovel, `shovel-gold`) | legendary | A gold blade with a wave-crest edge on a socket of dark keel iron, a handle of twisted World Tree root with thin glowing green veins, a small sun-disc where they meet. A glow part and the legendary aura (section 10), like the legendary finds. | Crafted; the recipe comes from Pim's quest chapter or a bottle, as today. Recipe: 1 Leviathan's Keel (the blade's socket), 1 Root of the World Tree (the handle), 2 gold nuggets, 3 Old Coins. Its two legendaries are dug with the rare or epic shovel, so the ladder pays for its own top rung. | Divine |

**The ceiling.** A shovel digs finds up to the rarity in its last column, as a rod hooks fish up to its `hookCap`: common and uncommon shovels never dig a legendary (David), rare and epic ones can, and only the legendary shovel can turn up the Divine Heart of the Fallen Star, as only a legendary rod hooks a Divine fish. A find above the ceiling is simply not in the roll; its share goes to the commons. The Broken Sudo is outside the ladder (Contraband) and every shovel can find it, as today. The Dust of the Wandering Star is epic, so any shovel digs it: a clear night always makes progress on the series.

### What a dig turns up (the kind)

The kind roll stays (relic, ore, gem, the two own rolls, coins), by the shovel's rarity:

| Kind | Common | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| A buried find (the relic share) | 50% | 52% | 54% | 56% | 58% |
| Ore | 15% | 17% | 19% | 21% | 23% |
| Gem (unchanged) | 0.3% | 0.4% | 0.5% | 0.7% | 1% |
| Heart of the Fallen Star (clear nights only) | never | never | never | never | 0.125% (1 in 800) |
| Broken Sudo (unchanged) | 0.02% (1 in 5,000) | 0.03% (1 in 3,333) | 0.04% (1 in 2,500) | 0.06% (1 in 1,667) | 0.1% (1 in 1,000) |
| Coins (what's left) | 34.7% | 30.6% | 26.5% | 22.2% | 17.9% (17.8% on a clear night) |

### Each find's chance per dig, by the shovel's rarity (while it's out)

Inside the relic share each find has a fixed chance by its rarity and the shovel's, and the commons share what's left. So adding a new rare never makes the others rarer, and the percentage a find shows is the real one.

| Find's rarity | Common shovel | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| Legendary (each of 4 per surface) | never | never | 0.17% (1 in 600) | 0.25% (1 in 400) | 0.5% (1 in 200) |
| Epic (each) | 0.67% (1 in 150) | 0.8% (1 in 125) | 1% (1 in 100) | 1.25% (1 in 80) | 1.67% (1 in 60) |
| Rare (each) | 2% (1 in 50) | 2.25% (1 in 44) | 2.5% (1 in 40) | 3% (1 in 33) | 3.5% (1 in 29) |
| Uncommon (each) | 4% (1 in 25) | 4.25% (1 in 24) | 4.5% (1 in 22) | 4.75% (1 in 21) | 5% (1 in 20) |
| Common, sand (each of 3) | 10.2% | 10.3% | 10.1% | 9.75% | 9.1% |
| Common, dirt (each of 3) | 11.6% | 11.8% | 11.8% | 11.75% | 11.4% |

**Any legendary per dig, on one surface** (4 out at once): never with the common or uncommon shovel; 0.67% (1 in 150) with the rare one, 1% (1 in 100) with the epic one, 2% (1 in 50) with the legendary one. David's "very hard, 1 in 600" now sits on the first shovel that can dig a legendary at all (question 1).

**Totals with no condition out, common shovel:** on sand, epic 1.33%, rare 6%, uncommon 12%, common 30.7%; on dirt, epic 1.33%, rare 2%, uncommon 12%, common 34.7%. With every condition out at once (a winter night on dirt, legendary shovel) the dirt commons drop to about 8.6% each, never below zero.

**Why upgrade.** Each rung adds a little to every rare-side chance, and two rungs open a new ceiling: the rare shovel opens the legendaries, the legendary shovel opens the Divine. That's the dig's upgrade loop, as the rod has the fishing one, and the rare to legendary recipes take dig finds (Hull Rivets, Bleached Heartwood, two legendaries), so digging pays for the next shovel.

**Where the percentage shows:** the find's detail in the bag and the museum card show "1 in N (x%) per dig" for the held shovel, or "needs a rare shovel" above its ceiling; the shovel's detail shows its column of these tables and its ceiling.

## 7. Geodes (parked)

David: "do this later". Round 2's geode plan waits for its own round: the three geode tiers (Rough, Banded, Crystal), cracking at Pim's bench (a recipe that outputs a find, which recipes can't do today), what each tier holds, and the four mage crystals that came only from geodes (their new names are in section 3, ready). Until then today's Geode stays a whole uncommon dirt find with its museum slot and sell price, the Eye of the Veil comes only from digging, and crystal for the Crystal shovel comes from the pickaxe as today. Arcane legendary gear goes without its subclass crystal until the geodes return.

## 8. The Fallen Star series

David: "fallen star should be core crafting material like fallen star rod or weapon and is gonna be a series."

The Heart of the Fallen Star is Divine, the rarest find, and the core material of a series of Divine crafts. The Dust of the Wandering Star (epic, the same clear nights, any shovel) is the step material, so a night of digging makes progress even before the legendary shovel. One series item per content drop (principle 8), the rod first. A Starfall item is a Divine finish on a family's signature weapons, stats unchanged (approved).

| # | Item | What it is | Recipe sketch | Whose call |
|---|---|---|---|---|
| 1 | Fallen Star Rod | A Divine rod, the first of the series | 1 Heart of the Fallen Star, 5 Dust, 1 Bleached Heartwood, 2 Tideweaver's Silk (the line) | Its stats: rod-gear |
| 2 | Starfall Staff | The Arcane finish | 2 Hearts, 5 Dust, 1 Eye of the Veil, 1 Tear of the Moon | combat |
| 3 | Starfall Bow | The Ranger finish (bow or gun, by subclass) | 2 Hearts, 5 Dust, 1 Root of the World Tree, 1 Compass of the Far Horizon | combat |
| 4 | Starfall Blade | The Vanguard finish (blade, shield or wraps) | 2 Hearts, 5 Dust, 1 Leviathan's Keel, 1 Stone of the Sleeping Titan | combat |
| 5 | Starfall Totem | The Warden finish (totem or tome) | 2 Hearts, 5 Dust, 1 Elder of the First Dawn, 1 Sun God's Coral | combat |
| 6 | Starlit Cloak | Clothing | 1 Heart, 3 Dust, 2 Tideweaver's Silk, 1 Siren's Pearl | wardrobe |
| 7 | Star Lantern | A home decoration | 1 Heart, 2 Dust, 1 Glow Stone | furniture |

The Starfall Staff took a mage crystal in round 2; with the geodes parked it takes the Arcane sand legendary instead, so it matches the other three. Every series item is Divine, gets the holographic material (section 10), and needs David's references.

## 9. Contraband (approved, option A)

**What it means in the game:** Contraband is what the island would rather you didn't have. A finished sudo is a crossing key (lore, sudo canon: the name is the permission), and this one was built and never flashed.
- **Found, never bought, sold, traded or gifted.** No shop, sell price, marketplace listing, trade or gift. It shows the dark Contraband badge and sits in its own Contraband tab in the bag.
- **The rarest roll, any shovel.** Its own roll, 1 in 5,000 digs with the common shovel to 1 in 1,000 with the legendary one, on either surface. Outside the shovel ceiling.
- **A keepsake now, the sudo loop's hook later.** Once the pet loop lands, Pim helps you repair it the way the lore has you repair Root. A second one stacks.
- **The tier widens** (David's pick): Contraband means "never bought, sold or traded". Staff tools still come only by admin grant and keep their `mayHoldContraband` gate; the dig's sudo roll is the one other way in. The `OBTAINABLE` test and the `NEXT_PUBLIC_CONTRABAND` display flag change with the data round.
- **Its look:** no aura; a dark material with a faint flicker on the sudo's screen face.

## 10. Modelling (approved in rounds 1 and 2)

**Two versions each.** High-def at `/assets/game/forage/hd/find_<key>.glb` (the museum case, the icon render, the reward card) and low-poly at `/assets/game/forage/find_<key>.glb` (the lift above your head after a dig). `worldModel`'s `HIGH_DEF` pattern (`lib/game/world/active.ts`) grows to cover `game/forage/hd/`. The low-poly is decimated from the high-def.

**Budgets** (`specs/perf/budget.md`): low-poly 150 to 600 triangles (cap 2,000), 1 primitive, 1 material, plain colour with its look class. High-def 1,500 to 4,000 triangles, up to 3 primitives and 3 materials, one 512 px texture only where it shows. Legendary, Divine and Contraband finds add one glow material to each version.

**Route.** A concept turnaround (an ElevenLabs image from the front, side, back and top), then the model in headless Blender from those views. 24 finds start from text prompts (shown to David as one batch), 10 from David's references, and today's Geode waits for the geode round. The shovels follow the same route when their models come up: the four lower ones from text prompts (their sketches above), the Spade of the Deep from David's reference.

**What David sends references for (the important materials):**

| Find | What the reference should show |
|---|---|
| Tear of the Moon | The Arcane sand legendary: a drop of moon-bright glass |
| Eye of the Veil | The Arcane dirt legendary: a staff heart |
| Compass of the Far Horizon | The Ranger sand legendary: a brass compass and its needle |
| Root of the World Tree | The Ranger dirt legendary: a dense knot of root |
| Leviathan's Keel | The Vanguard sand legendary: a piece of a vast old keel, or an ingot from one |
| Stone of the Sleeping Titan | The Vanguard dirt legendary: the island's oldest stone |
| Sun God's Coral | The Warden sand legendary: a branch of warm sun coral |
| Elder of the First Dawn | The Warden dirt legendary: a trilobite (replaces the stand-in) |
| Heart of the Fallen Star | The Divine core: the star itself |
| Broken Sudo | Contraband: a sudo chassis with an empty heart socket, in the sudo design language (robot-cute, screen-faced, hardware-honest) |
| Spade of the Deep | The legendary shovel |
| The Fallen Star series (later) | The rod first, then each family's Starfall finish, the cloak and the lantern, as each one comes up |

**Glow and aura** (approved):
- **Legendary** (the eight finds and the Spade of the Deep): the body keeps plain colour and its look class, plus one **glow part** in the family's colour (Arcane purple, Ranger blue, Vanguard yellow, Warden green; the Spade in the legendary badge colour): an emissive core, vein or edge, its own material on a new `glow` preset in `MATERIAL_PRESETS` (`lib/game/modelMaterials.ts`). Lifted after a dig, in a museum case or on the reward card, a slow ring of motes in the same colour circles it (the motes of `components/game/oracle/FamilyAura.tsx`, reused).
- **Divine (the Heart of the Fallen Star and its series):** a **holographic** glow part that shifts hue with the view angle (a new `holo` preset), plus a soft halo and a few twinkles. The Heart lifts with a short star trail.
- **Contraband:** no aura; a dark material with a faint screen flicker.
- **Reduced motion:** the aura holds still. The glow part counts as the second material in the low-poly copy; the aura gets priced in `specs/perf/effects-cost.md` from its first run.

**Order when models start:** the 8 stand-ins first (they replace live models and icons; the Geode stays until the geode round, so 7), then the text-prompt finds, then the reference finds as David's references arrive. Each goes to David in both versions beside the stand-in it replaces. After every export, `cd web && node scripts/pack-glbs.mjs`, then re-render the icons.

## 11. Later

- **Geodes and the mage crystals** (section 7): their own round.
- **The museum interior** gets rebuilt later (David: "need to rebuild muesum interior later"). Its six shared nature cases can't hold 35 finds.
- **Event finds** later: the Tourney Ribbon and the Lost Light Bulb.
- **Code and data, its own round after the models:** the renames (display names and lines; keys stay); the rows in `BURIED_FINDS` with `months`, `hours` and `weather`, and seeds through `scripts/gen-seeds.mjs`; a rarity on each shovel in `lib/game/tools.ts` and a dig ceiling beside the rods' `hookCap`; `digRoll` changes from rarity weights to the per-find rates of section 6, drops finds above the held shovel's ceiling, reads the moment so conditional finds join only while they're out, and gains the Heart of the Fallen Star roll; the Iron shovel off `HOLLOW_TOOLS` and back on the shelf; the shovel recipe changes and the Spade of the Deep rename; the gift keys; the Sealed Tide Tin through `openBottle`; the Contraband rule (section 9); the odds and the ceiling shown in the bag, the museum and the shovel's detail.
- **The gear** (legendary weapons, clothing, the Starfall finishes) is the combat, wardrobe and rod-gear lanes' work. The dig only supplies the materials.

## 12. Open questions for David

1. **Where 1 in 600 sits now:** the common shovel can't dig a legendary, so the list puts 1 in 600 on the rare shovel, the first that can, down to 1 in 200 on the legendary one. Right, or should the rare shovel be harder still?
2. **The Divine's ceiling:** the Heart of the Fallen Star only with the legendary shovel (the lane's pick, as only a legendary rod hooks a Divine fish), or from the rare shovel up like the legendaries?
3. **Shovel stats:** rarity, ceiling and odds only (the lane's pick), or graded stats and a radar like rods?
4. **Names:** the eight legendaries, five epics and the Divine as in section 3, and the Golden shovel as the Spade of the Deep (the other four keep their names). Any to swap?
5. **The series names:** "Fallen Star Rod" and the four "Starfall" finishes stay as they are, or grander names too?
6. **The Maker's Driver:** is it the Founder's (Pim's restore quest as a keepsake of the one who built the place), or nobody's in particular?
7. **Selling:** may the legendaries and the Heart of the Fallen Star be sold at the `nature` row's price, or are they crafting only?
