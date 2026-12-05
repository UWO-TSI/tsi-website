# Treasure: what you dig up

Lane `treasure`. Round 1 (2026-11-01) wrote the first list. Round 2 (2026-11-02) made finds the island's rare crafting ingredients, with odds shown, the Fallen Star series and Contraband. Round 3 (2026-11-03) renames the legendary, epic and Divine finds so they sound mythic, gives shovels a rarity ladder like rods (common and uncommon shovels never dig a legendary), and parks geodes for later. Round 4 (2026-11-04) pitches grander names for the Fallen Star series (section 8), renames shovel tiers 1 and 2 and pitches tiers 3 and 4 (section 6), and pitches three archaeology dig loops with mock frames (section 13). Round 5 (2026-11-05) makes the dig two minigames, playable in `/lab/dig`: the dig bar every dig, then a second one by rarity, pitched two ways with clips (section 14). Round 6 (2026-11-05) drops the overlay and the minigames: the character digs in the world, clicks fill the dig, and the find comes up out of the ground (section 15). Round 7 (2026-11-06) makes the hole a real pit with the ring round it, a "Click fast" chip, the find showing in the pit as you dig, and the shake and the light near the end (section 16). Round 8 (2026-11-06) hides the use prompt while digging, lets the shovel set the effort and the fill-back, and the find's rarity set the time and the size of the hole (section 17); the dig is merge-ready. No models yet.

David (main quest r3 review, 2026-11-01): "i think about time we do 1 round of all dug up treasure, make like a list of like stuff that can be dug up and model it and give it rarity and purpose"

David's round 5 marks (2026-11-05, verbatim, the review page https://claude.ai/artifact/85Xj1JhgB5jw1Vf1oyzh8u). Approved: none.
- tr5-bar (redo): "dig bar is general for like common uncommon and rare items, but idk about this card thing, i dont need this overlay, i want the character to just dig it and maybe something small visually to show digging progress"
- tr5-pick (redo): "just do digging first no mine sweeper or any minigames yet"
- tr5-split-brush (redo): "hold off on this"; tr5-split-cuts (redo): "hold off on these ideas"; tr5-sweep-common (redo): "hold off on this udea"; tr5-questions, tr5-split-cuts-card, tr5-sweep-legendary (redo), no note

**Round 5's calls:** no minigames for now. Brushing, the cuts and the sweeper (section 14) are on hold, their code left as it is in `/lab/dig`; condition (Pristine, Fine, Chipped) is on hold with them, since nothing can chip a find without them.

David's round 4 marks (2026-11-04, verbatim, the review page https://claude.ai/artifact/R2wR6DoWzbc1CD6QJ3GdBd). Approved: tr4-loop-c, tr4-names, tr4-shovels.
- tr4-loop-a (redo)
- tr4-loop-b (redo)
- tr4-questions (redo): "i think there should be a initial mini game like clicking as fast as you can to fill a dig bar, and the bar slowly decreases if not fasted enough, and 1 mini game like A for less rare and C to more rare? or variation of mien sweeper idk"

**Round 4's calls:** the series names (section 8) and the shovel picks (section 6, Tidecutter and Veilpiercer) are approved; loop C is approved. Round 3's calls stand: the Maker's Driver is nobody's in particular, and the legendaries are crafting only.

David's round 3 marks (2026-11-04, verbatim, the review page https://claude.ai/artifact/DPY2vfZ3eKuRUV71i6zTcY). Approved: tr3-names, tr3-odds, tr3-geodes. tr3-questions: every pick stands except the series names.
- tr3-questions (redo): "grander like rod of the fallen stars or like constallation or wtv, i also want to redo the gameplay for the digging, like it should be more archeology ish"
- tr3-shovels (redo): "tier 1 shovel needs to rename or like rusted shovel, 2 should be like sturdy shovel, 3 should be cooler more options, 4 is cooler too pitch some ideas"

**Round 3's question picks, approved with tr3-questions:** 1 in 600 sits on the rare shovel (1 in 200 on the legendary one); the Heart of the Fallen Star only with the legendary shovel; shovels get rarity, ceiling and odds only, no stats or radar; the names in section 3 stand, the Spade of the Deep with them. The Maker's Driver and selling had no lane pick and stay open (section 12).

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
| 3 | Hull Rivet | Shore | common | 10.2% (1 in 10) | sand | C: the rare shovel (tier 3) in place of iron; S (limbs); G: Pim | Text prompt | "large rusty iron rivet, domed head, short thick shank" |
| 4 | Tide-Rusted Gear | Shore | uncommon | 4% (1 in 25) | sand | C: the wall clock; S (the fishing part family); G: Pim | Text prompt | "small brass gear, twelve teeth, rust and green patina" |
| 5 | Old Coin | Shore | uncommon | 4% (1 in 25) | sand | C: the Spade of the Deep (3 coins); M; G: Toren | Text prompt | "worn gold coin, thick rim, faint wave stamp" |
| 6 | Shark Tooth | Shore | uncommon | 4% (1 in 25) | sand | C: Ranger arrowheads and a tooth charm (future gear); M; G: Bram | Text prompt | "single shark tooth, triangular, serrated edges, ivory with a grey root" |
| 7 | Ammonite | Core | rare | 2% (1 in 50) | sand | C: the spiral core of Warden charms and tome clasps (future gear); M; G: Odile | Text prompt | "ammonite fossil, tight spiral shell with ribs, sandy grey stone" |
| 8 | Bleached Heartwood | Core | rare | 2% (1 in 50) | sand | C: staff shafts and bow staves (future weapons), the epic shovel's handle (tier 4), the Rod of the Fallen Stars' blank | Text prompt | "short log of sun-bleached driftwood heartwood, silver white, spiral grain, smooth" |
| 9 | Storm Glass | Core | rare | 2% (1 in 50) | sand, in rain or the hour after | C: the Sniper's and Marksman's lens (future weapons), the Glass rod's rare variant; M; G: Sable | Text prompt | "teardrop of dark blue-grey glass with a cloudy swirl inside" |
| 10 | Sealed Tide Tin | Core | rare | 2% (1 in 50) | sand | R: opens to teach a recipe from the bottle's pool (coins once you know them all) | Text prompt | "small dented tin box, rounded corners, barnacles, lid sealed with wax" |
| 11 | Siren's Pearl | Core | epic | 0.67% (1 in 150) | sand | C: buttons, clasps and pins for future clothing, the shell necklace (fancier), the Starlit Cloak; M; G: Juniper | Text prompt | "single round pearl, cream white, soft sheen, a faint blue shimmer" |
| 12 | Tideweaver's Silk | Core | epic | 0.67% (1 in 150) | sand | C: the cloth of every future legendary garment and the Starlit Cloak, the Rod of the Fallen Stars' line | Text prompt | "small coiled skein of fine golden-brown thread, glossy" |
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

Five shovels, one per rung from common to legendary, on today's five tiers. David (tr3-shovels): "tier 1 shovel needs to rename or like rusted shovel, 2 should be like sturdy shovel, 3 should be cooler more options, 4 is cooler too pitch some ideas". The names rise with the rarity: two plain ones, a one-word named tool at rare, a grander one at epic, a mythic title at legendary. Tiers 3 and 4 show the lane's pick; the options are below the table.

| Tier | Shovel | Rarity | Sketch | How you get it | Digs up to |
|---|---|---|---|---|---|
| 1 | **Rusted Shovel** (`shovel-basic`) | common | Short pale-wood handle with a rope-wrapped grip, a grey iron blade freckled with orange rust, a little bent at the tip and nicked on the edge. Plain colour, the rust as vertex-colour patches; wood and metal look classes. | Pim hands it over (today's taught tool). | epic |
| 2 | **Sturdy Shovel** (`shovel-mid`, was the Iron shovel) | uncommon | A thick oak handle with two iron bands and a D-grip, a broad polished iron blade with a rolled edge, a wide foot step. Heavy and honest (round 3's Sturdy look, moved down a rung). | The shop, back on the shelf now that its tier does something (today it's off sale, `HOLLOW_TOOLS`), and the gear box (`BOX_GEAR`) as today. | epic |
| 3 | **Tidecutter** (pick, `shovel-sturdy`) | rare | A sea-bronze blade with a wave-curl edge, fixed to its socket with hull rivets, on a driftwood handle wrapped in blue cord. | Crafted; the recipe is bought at the shop as today. Recipe: 2 branches, 3 Hull Rivets, 2 stone. The first shovel that can dig a legendary, made from commons, so the hunt opens early. | legendary |
| 4 | **Veilpiercer** (pick, `shovel-crystal`) | epic | A blade of clear violet crystal in a dark iron collar, on a silver-white heartwood handle; a violet shimmer runs down the edge. | Crafted; the recipe comes from a message bottle or as an epic recipe drop, as today. Recipe: 3 branches, 3 iron nuggets, 2 crystal, 1 Bleached Heartwood (the handle). | legendary |
| 5 | **Spade of the Deep** (was the Golden shovel, `shovel-gold`) | legendary | A gold blade with a wave-crest edge on a socket of dark keel iron, a handle of twisted World Tree root with thin glowing green veins, a small sun-disc where they meet. A glow part and the legendary aura (section 10), like the legendary finds. | Crafted; the recipe comes from Pim's quest chapter or a bottle, as today. Recipe: 1 Leviathan's Keel (the blade's socket), 1 Root of the World Tree (the handle), 2 gold nuggets, 3 Old Coins. Its two legendaries are dug with the rare or epic shovel, so the ladder pays for its own top rung. | Divine |

**Keys stay.** The Sturdy Shovel's name moves down to tier 2's key `shovel-mid`, and tier 3 keeps the key `shovel-sturdy` under its new name. Players never see a key, and renaming one would mean an inventory migration for nothing.

#### Tier 3 (rare, blue): four options

| # | Name | The look, in a line | What makes it feel rare |
|---|---|---|---|
| 1 | **Tidecutter** (pick) | Sea-bronze blade with a wave-curl edge, hull rivets at the socket, a driftwood handle in blue cord. | The first named shovel, and it sounds like a weapon. A cool blue glint runs along the edge on each cut, and seawater wells into the hole it opens. Keeps the Hull Rivet recipe and the sea line that ends in the Spade of the Deep. |
| 2 | **Wreckwright's Spade** | A blade cut from the buried hull's own plate, a row of rivet heads down its spine, a handle of old mast with a brass ferrule. | Salvage you made yourself; it rings like a ship's bell when it strikes something. Strong lore, a little less cool to say. |
| 3 | **Moonsilver Spade** | A pale blue-silver blade with a crescent cut through it, a lacquered navy handle. | A soft blue shine, and the crescent throws a moon-shaped patch of light on the ground. Pretty, but the moon belongs to the Tear of the Moon. |
| 4 | **Bonecarver** | A blade of pale fossil stone with ammonite spirals in it, bound to a dark wood haft. | Old and strange, a digger's tool. Reads more grim than cosy. |

**Why Tidecutter:** the coolest to say, it fits the beach and the hull salvage, and it keeps the recipe as it is.

#### Tier 4 (epic, purple): four options

| # | Name | The look, in a line | What makes it feel epic |
|---|---|---|---|
| 1 | **Veilpiercer** (pick) | A blade of clear violet crystal in a dark iron collar, a silver-white heartwood handle; the crystal hums. | Violet shimmer down the edge, and in the dig it feels the find before you reach it: the find's outline shimmers through the soil (section 13). It ties to the Eye of the Veil and keeps today's crystal recipe and icon look. |
| 2 | **Earthsplitter** | A heavy wedge blade of black stone shot with purple veins, a thick handle bound in bronze. | Each cut cracks the ground in a little star; the heaviest feel on the ladder. |
| 3 | **Duskreaver** | A long dark-steel blade, purple at the edge like the last of a sunset, flecked with tiny stars, a black wrapped handle. | A trail of violet dusk where it swings; it leans toward the Fallen Star nights. Sounds more like a weapon than a tool. |
| 4 | **Geodeheart Spade** | A blade of split geode, purple crystal teeth inside a stone rim, on heartwood. | Sparkles inside like an opened geode; but it waits on the geode round, so it's the weakest fit now. |

**Why Veilpiercer:** it sounds the grandest short of the legendary, the lore is already on the island, and it gives the epic shovel something you feel in the dig, not just a bigger number.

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

## 8. The Fallen Star series (names redone in round 4)

David (tr3-questions): "grander like rod of the fallen stars or like constallation or wtv".

**How the names work.** The rod takes David's own pattern and leads the series. Each family's finish then names one star or constellation that fits how that family fights, as "the weapon of the star": the weapon word changes with the subclass (Bow or Rifle; Blade, Shield or Wraps; Totem or Tome) and the star stays, so one name covers every subclass. The series is called the Fallen Stars; "Starfall" retires as a label. Real constellations (the Seven Sisters, the Hunter's Belt) are fine: they're stars, not people.

| Item | Option 1 | Option 2 | Option 3 | Pick | Its one-liner (the pick) |
|---|---|---|---|---|---|
| The rod | **Rod of the Fallen Stars** | Rod of the River of Stars | Starcaster | 1 | "Cast it on a clear night and the stars come down to look." |
| Arcane finish | **Staff of the Thousand Stars** | Staff of the Seven Sisters | Staff of the Burning Heavens | 1 | "Every star you can see answers to it, and a few you can't." |
| Ranger finish | **Bow of the Shooting Star** (Rifle of the Shooting Star) | Bow of the Hunter's Belt | Bow of the Comet's Tail | 1 | "It never misses. It just takes the long way, across the sky." |
| Vanguard finish | **Blade of the North Star** (Shield, Wraps of the North Star) | Blade of the Falling Sky | Blade of the Starforged Night | 1 | "The whole sky turns. The North Star holds. So does whoever carries this." |
| Warden finish | **Totem of the Morning Star** (Tome of the Morning Star) | Totem of the Guardian Stars | Totem of the Last Light | 1 | "First light up and last to leave. It keeps watch until dawn." |

**Why these picks.** The rod is David's example and names the whole series. The Arcane one is the most stars at once, the caster's sky. A shooting star is an arrow across the sky. The North Star is the one that never moves, as the Vanguard holds the line. The Morning Star watches over the night until dawn, which is what a Warden does, and it pairs with the Elder of the First Dawn in its recipe. The options in column 2 are the constellation route if David prefers it (a river of stars, the Seven Sisters, the Hunter's Belt). The cloak and the lantern keep their names unless David wants them grander too (Cloak of the Night Sky, Lantern of the Last Star).

David: "fallen star should be core crafting material like fallen star rod or weapon and is gonna be a series."

The Heart of the Fallen Star is Divine, the rarest find, and the core material of a series of Divine crafts. The Dust of the Wandering Star (epic, the same clear nights, any shovel) is the step material, so a night of digging makes progress even before the legendary shovel. One series item per content drop (principle 8), the rod first. A series finish is a Divine finish on a family's signature weapons, stats unchanged (approved).

| # | Item | What it is | Recipe sketch | Whose call |
|---|---|---|---|---|
| 1 | Rod of the Fallen Stars | A Divine rod, the first of the series | 1 Heart of the Fallen Star, 5 Dust, 1 Bleached Heartwood, 2 Tideweaver's Silk (the line) | Its stats: rod-gear |
| 2 | Staff of the Thousand Stars | The Arcane finish | 2 Hearts, 5 Dust, 1 Eye of the Veil, 1 Tear of the Moon | combat |
| 3 | Bow of the Shooting Star | The Ranger finish (bow or gun, by subclass) | 2 Hearts, 5 Dust, 1 Root of the World Tree, 1 Compass of the Far Horizon | combat |
| 4 | Blade of the North Star | The Vanguard finish (blade, shield or wraps) | 2 Hearts, 5 Dust, 1 Leviathan's Keel, 1 Stone of the Sleeping Titan | combat |
| 5 | Totem of the Morning Star | The Warden finish (totem or tome) | 2 Hearts, 5 Dust, 1 Elder of the First Dawn, 1 Sun God's Coral | combat |
| 6 | Starlit Cloak | Clothing | 1 Heart, 3 Dust, 2 Tideweaver's Silk, 1 Siren's Pearl | wardrobe |
| 7 | Star Lantern | A home decoration | 1 Heart, 2 Dust, 1 Glow Stone | furniture |

The Arcane staff took a mage crystal in round 2; with the geodes parked it takes the Arcane sand legendary instead, so it matches the other three. Every series item is Divine, gets the holographic material (section 10), and needs David's references.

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
| The Fallen Star series (later) | The rod first, then each family's finish, the cloak and the lantern, as each one comes up |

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
- **The gear** (legendary weapons, clothing, the series finishes) is the combat, wardrobe and rod-gear lanes' work. The dig only supplies the materials.

## 12. Open questions for David

Round 5's three (the second minigame, the bar's pace, condition) are on hold with the minigames. Open now (round 6, section 15):

1. **How a dig shows its progress:** the hole growing with the mound beside it (the lane's pick), the ring on the ground, or the bar over the spot?
2. **The pace:** a common in about 3.4 s at 7 clicks a second with the Rusted Shovel, draining 0.15 a second. Right, or easier for a long session of digging?
3. **How the result shows:** the find comes up out of the hole, turns there 0.75 s with a twinkle, goes to the Bag, and the shared reward card says what it was (as for every catch). The lane's pick: keep the card, it's the same one fishing and foraging use. Or only the find over the hole with its name, no card?
4. **Epic and up:** they use the same dig, one depth deeper (20 clicks, about 5 s at 7 a second), since the server rolls at the first click. The lane's pick: keep that, so a long dig is the first hint of a rare find. Or every find the same length?
5. **Walking off mid-dig:** the dig stays yours and drains; come back and carry on. The lane's pick: keep that (the server rolled it at the first click, so leaving can't lose it or reroll it). Or should a dig you leave be lost?

## 13. Digging, archaeology style (tr3-questions redo)

David (tr3-questions): "i also want to redo the gameplay for the digging, like it should be more archeology ish".

### How digging plays today

One press. With the shovel out, walk to a dig spot (a scuff of turned ground; 8 on sand and 8 on dirt, each dug once an hour) and press E or click. The Dig clip plays, sand throws, the scuff opens into a hole, the server rolls the loot with the held shovel (`digAt`, `digRoll`), and what came up rises out of the hole into the hand while the reward card pops: about 1.5 s in all (`VillageLife.tsx`, `contact` and `tryLand`). Nothing the player does changes what comes up or how: the shovel in hand is the only skill. Fishing, beside it, has a cast meter, a bite and a reel (`FishingOverlay`).

### What every loop shares

- **The roll doesn't change.** The server still rolls at the first cut, as fishing rolls at the cast, with section 6's odds and ceiling. The loop decides only how the find comes out, never what it is.
- **Depth hints that it's good.** What's down there sets the layers: a purse or an ore 1, a common 2, an uncommon or a rare 3, an epic and up 4. A long dig is the dig's heavy fish; the rarity itself stays hidden ("???" and a silhouette) until the card, as fishing hides it.
- **Condition: Pristine, Fine or Chipped.** Care sets it. A find never breaks and is never lost, so a 1 in 600 legendary can't be ruined by a slip. It shows on the card and in the bag; the museum keeps your best one and gives a pristine one a gold plaque; a Pristine find sells for a little more and a Chipped one for a little less; every recipe takes any condition (question 4). The browser reports the care and the server can't check a brush stroke, so condition must never carry more than that.
- **Where it shows.** The dig panel opens over the world, bottom centre on desktop and as a bottom sheet on a phone, in the flat kit's fishing pieces: the panel, the "???" and surface tags, the status chip, the progress gauge and the catch card. Esc stops; the spot stays open and the roll is held until the hour is out, so you can come back and finish it.
- **The time it takes is the price of a find.** 16 spots an hour: about 2 min of digging an hour with loop A, 4 with B, 1.5 with C.

### Loop A: Brush it out (the lane's pick)

- **How it feels:** a museum dig, quiet and tactile. The spade cuts in (today's clip), then you brush the layers away yourself: sand, then packed earth, then the clay the find sits in. The find shows as a dark silhouette first, then in colour where you've uncovered it. Brush too fast across it and it chips (a crack, a small tick sound, the chip "Easy! It chipped", one step of condition lost). At 85% uncovered it comes loose and lifts out; the card says what it was.
- **How long:** a purse about 2 s (one layer, two strokes), a common about 5 s, a rare about 8 s, an epic or legendary about 12 s with the Rusted Shovel; about a third quicker with the Spade of the Deep.
- **On touch:** drag a finger across the square, which fills most of the phone's width. With a mouse, hold and drag. With keys only, hold E and the brush sweeps by itself at a safe pace: slower, but it never chips, so care is about patience, not dexterity.
- **Risks:** a new kit piece to build (an erase mask on a small canvas, about 128 px, which suits the pixel finish), and the strokes must feel good (a soft sand hiss per stroke).

### Loop B: Probe, then dig

- **How it feels:** a small puzzle, a treasure hunt of hot and cold. The square is a 5 by 5 of turf tiles. You get a few probes: tap a tile and the probe rings cold (grey), warm (gold, within a tile or two) or hot (on it). Then the spade: dig the tiles around the find; a spade into a tile the find is under chips it, so you switch to the brush for those. When all its tiles are open, it lifts out. A legendary spans 2 by 2 tiles, a coin one.
- **How long:** about 4 s for a purse, 10 s for a common, up to 20 s for a legendary.
- **On touch:** taps only, the best of the three on a phone. On desktop, click a tile, keys 1 2 3 switch tools.
- **Risks:** the slowest; sixteen puzzles an hour can tire, and a purse dig feels like busywork.

### Loop C: Careful cuts

- **How it feels:** weighty and rhythmic, one button. A cut-away of the hole shows its layers with the find in the last one. Hold to press the spade in; let go in the gold for a clean cut and the layer lifts out with a thunk. Too early cuts half a layer; too deep jolts on the upper layers and chips the find on the layer above it. The last layer is the brush: three taps as a ring closes on the find.
- **How long:** a purse about 2 s, a common about 4 s, a legendary about 9 s. The fastest.
- **On touch:** hold anywhere and let go, one thumb; E on desktop.
- **Risks:** the least archaeology of the three, and a second timing meter beside the fishing cast; it tests timing more than care.

### How each loop scales with the shovel

The ceiling and odds are section 6's on every loop; this is what the better shovel changes in your hands.

| Loop | Rusted (common) | Sturdy (uncommon) | Tidecutter (rare) | Veilpiercer (epic) | Spade of the Deep (legendary) |
|---|---|---|---|---|---|
| A: brush width | 1x | 1.15x | 1.3x | 1.45x | 1.6x |
| A: how fast you can brush over the find before it chips | slow | a little faster | faster | faster, and the find's outline shimmers through the soil | fastest, the outline shimmers and the find glints when you're close |
| B: probes | 2 | 3 | 3, the warm ring reads 2 tiles | 4, and a hot tile shimmers | 5, the find's outline shows on a hot probe |
| C: the gold band | 10% | 13% | 16% | 19%, one fewer layer | 22%, one fewer layer |

### The recommendation: loop A

It's what archaeology looks like: brushing a find out of the ground, layer by layer. The find develops under your own hand, as a new fish develops on the catch card. The skill is care (slow down near the find), which suits a cosy game and works on touch, and it scales with the shovel without new rules. It borrows loop B's best idea for the top shovels: at epic and up the shovel feels the find through the soil, which is where the Veilpiercer gets its name.

**Building it waits for David's pick.** Then: soil tokens (`--ui-soil-*`) in the themes and a `DigSquare` kit piece in `components/gui/flat/`, shown in `/lab/gui` first; the dig overlay, started as `FishingOverlay` is; the server holding the roll from the first cut and recording the condition (a new column, so a migration); condition on the card, in the bag, the museum and the sell price; and the loop numbers per shovel beside the ceiling in `lib/game/tools.ts`.

### The mock frames (evidence, `specs/evidence/treasure/`)

Four still frames per loop, on desktop (960 by 540, half of 1080p) and phone (390 by 844), in the flat kit over a blurred stand-in for the world. The icons are today's finds (the Ammonite, the Trilobite as the Elder of the First Dawn, the Amber as Sunblood Amber). The dev page is `/lab/dig` (dev only, 404 in production; nothing ships).

| Shot | What it shows |
|---|---|
| `tr4-loop-a-desktop.png`, `tr4-loop-a-phone.png` | Brush it out: the spade cuts in, brushing reveals a silhouette, too fast chips it, the card with its condition |
| `tr4-loop-b-desktop.png`, `tr4-loop-b-phone.png` | Probe, then dig: three probes, cold warm hot, spade around and brush on it, the legendary card |
| `tr4-loop-c-desktop.png`, `tr4-loop-c-phone.png` | Careful cuts: hold the meter, a clean cut lifts a layer, the brush beat on the last one, the card |

## 14. Two minigames: the dig bar, then one by rarity (tr4-questions redo)

David (tr4-questions): "i think there should be a initial mini game like clicking as fast as you can to fill a dig bar, and the bar slowly decreases if not fasted enough, and 1 mini game like A for less rare and C to more rare? or variation of mien sweeper idk".

Both play in `/lab/dig` (dev only): `?game=split` or `?game=sweeper`, `?find=purse|common|uncommon|rare|epic|legendary`, `?shovel=0..4`, or the lab bar's buttons. The rules are pure functions in `web/app/lab/dig/minigames.ts`, tested in `minigames.test.ts`. Section 13's shared rules hold: the server's roll doesn't change, depth hints that it's good, condition is Pristine, Fine or Chipped and a find never breaks.

### The dig bar (every dig)

- **How it feels:** a burst. The panel opens over the spot with "Dig! As fast as you can"; every click or tap (or Space, or E) knocks the hole a little wider, with a soil burst and a small jolt of the square. The bar drains all the time, so stopping lets it fill back in; after a short pause the chip turns red: "Faster, it's filling back in!". Full, it breaks through and the second minigame starts (a purse comes straight up to its card).
- **The numbers:** a full bar is 12 + 2 x depth clicks with the Rusted Shovel (a purse 14, a common 16, a rare 18, an epic and up 20), and it drains 0.15 a second. A better shovel moves more per click (1x, 1.15x, 1.3x, 1.45x, 1.6x).

| Find | Rusted, 7 clicks a second | Rusted, 4 a second | Spade of the Deep, 7 a second |
|---|---|---|---|
| Purse | 2.9 s | 7.3 s | 1.6 s |
| Common | 3.4 s | 9.8 s | 1.9 s |
| Rare | 4.1 s | 13.5 s | 2.1 s |
| Epic, legendary | 5.0 s | 19.3 s | 2.4 s |

- **On touch:** tap anywhere on the screen, not only the square, so a thumb can't miss.
- **Risks:** sixteen digs an hour of fast tapping can tire a hand, so the bar stays short (question 2). The longer bar is the first hint of a rare find, before the second minigame says more.

### Pitch 1: brushing for the less rare, careful cuts for the rarer (the lane's pick)

- **Common and uncommon: brushing** (round 4's loop A). Drag across the square to brush the soil away; the find shows where you've uncovered it. Brush fast across the uncovered find and it chips: "Easy! It chipped", one step of condition. At 85% uncovered it comes loose. Hold E and it brushes itself at a safe pace. About 5 to 7 s.
- **Rare, epic and legendary: careful cuts** (loop C, approved). Hold to press the spade in, let go in the gold for a clean cut; too early is half a layer, too deep jolts, and too deep on the last layer chips the find. Then the brush beat: three taps as a ring closes on the find's gold ring. Two or three cuts by rarity, one fewer with the Veilpiercer and up. About 8 to 12 s.
- **Why it works:** the two feel different, so the switch itself tells you it's a good one: the moment the panel turns into a cut-away, you know a rare is down there. The rare loop is the one David approved, and it's the weightier one. Common digs stay quick and hands-on.
- **Risks:** two loops to build and tune, and the brushing needs a canvas kit piece (section 13).

### Pitch 2: the sweeper

- **How it feels:** a small logic puzzle, Minesweeper with a spade. The square is a grid of turf; the find lies under it in pieces. Spade a tile to open it: an empty tile shows how many pieces are in the eight round it, and a 0 opens its neighbours. Spade a tile a piece is under and it chips ("Clang!"); switch to the brush (the tool buttons, key 2 or a right-click) for a tile you think holds a piece: slower (0.6 s a tile) but a piece comes up whole. When every piece is up, the card.
- **By rarity:** a common is 5 by 5 with 2 pieces, an uncommon 5 by 5 with 3, a rare 6 by 6 with 4, an epic 6 by 6 with 5, a legendary 7 by 7 with 6. The first spade never lands on or next to a piece, so it always opens ground.
- **By shovel:** the Veilpiercer glints one piece through the soil at the start, the Spade of the Deep two.
- **How long:** about 6 s for a common, about 12 s for a legendary.
- **Risks:** some layouts leave a coin flip, a guess that chips through no fault of yours (the brush is the way out, but slow). Every dig is the same kind of puzzle, so it can turn into chores by the tenth dig of the hour. The numbers on a 7 by 7 are small on a phone (about 48 px a tile, enough to tap but busy).

### The pick: pitch 1

The dig bar plus brushing or cuts by rarity. It's David's own split, it keeps the approved loop C as the rare dig, and the change of loop is itself the rarity tell, the way a heavy fish feels different on the line. The sweeper is the better puzzle but the worse habit: the same grid for a purse of sea glass and a legendary, and a guess that can chip a 1 in 600 find.

**Building it waits for David's pick.** Section 13's build list holds, with the dig bar first: soil tokens (`--ui-soil-*`) and a `DigSquare` kit piece shown in `/lab/gui`, the dig overlay started as `FishingOverlay` is, the server holding the roll from the bar's first click and recording the condition (a migration), and the bar and loop numbers per shovel in `lib/game/tools.ts`. `/lab/dig` is the prototype to delete then.

### The clips (evidence, `specs/evidence/treasure/r5/`)

Headless clips of the lab page played by a bot, on desktop (960 by 540) and phone (390 by 844), each an mp4 with a webp poster frame, plus png shots. Silent: the lab has no sounds yet.

| Clip | What it shows |
|---|---|
| `tr5-bar-{desktop,phone}.mp4` | The dig bar on a purse: clicks fill it, a pause drains it ("Faster, it's filling back in!"), it breaks through, the coin card |
| `tr5-split-brush-{desktop,phone}.mp4` | Pitch 1 on a common: the bar, then brushing the Sea Glass out, one stroke too fast chips it, the card says Fine |
| `tr5-split-cuts-{desktop,phone}.mp4` | Pitch 1 on a legendary: the bar, three cuts (clean, too shallow, clean, then too deep on the last, a chip), the brush beat with one miss, the card |
| `tr5-sweep-common-{desktop,phone}.mp4` | Pitch 2 on a common: the bar, the first spade opens ground, a brushed tile, a spade into a piece chips it, the card |
| `tr5-sweep-legendary-{desktop,phone}.mp4` | Pitch 2 on a legendary with the Veilpiercer: the bar, a 7 by 7 with a glinting piece, every piece brushed up whole, a Pristine card |

## 15. Digging in the world (tr5-bar, tr5-pick redo)

David (tr5-bar): "dig bar is general for like common uncommon and rare items, but idk about this card thing, i dont need this overlay, i want the character to just dig it and maybe something small visually to show digging progress". (tr5-pick): "just do digging first no mine sweeper or any minigames yet".

Built on `game/treasure`, not shipped. It plays on the island itself (`/lab/island`, the member island too): no card, no panel.

### How it plays

- **Start:** hold the shovel at a dig spot ("Dig it up") and click (on a phone, tap the use button). The character turns to the spot and starts digging. The roll is the server's at that first click, as it was before.
- **Fill it:** every click digs a little deeper, round 5's numbers (`web/lib/game/digBar.ts`): a full dig is 12 + 2 x depth clicks with the Rusted Shovel (a purse 14, a common 16, an uncommon or rare 18, an epic and up 20), a better shovel moves more per click (1x to 1.6x), and it drains 0.15 a second all the time. About 3.4 s for a common at 7 clicks a second; at 2 a second it never gets there.
- **The character:** keeps the spade going while you keep clicking, each stroke throwing sand off the hole, quicker the faster you click (the Dig clip from 1x to 2.2x). Stop clicking and the spade rests after the stroke in hand; the dig drains.
- **Walking off:** the dig stays yours (the server rolled it already): come back and click to carry on from where it has drained to.
- **Done:** the find comes up out of the hole to about chest height, turns there for 0.75 s with a twinkle (more sparkles the rarer it is), then goes into your hand and the Bag, and the reward card says what it was, as every catch's does. The hole fills back in on the world clock as before.
- **Every rarity** uses this dig for now; a rarer find lies deeper, so it takes longer (question 4).

### Progress at the spot: three pitches, and the pick

Small and in the world, never a card (`web/components/game/peaceful/DigMark.tsx`; dev switch `?digmark=ring` or `?digmark=bar`, the hole without it).

| Pitch | How it looks | For | Against |
|---|---|---|---|
| **The hole (the pick)** | The scuff opens into a dark hole that widens with every click, and a mound of the sand or dirt grows beside it on the far side. Slow down and the hole closes and the mound sinks: the sand sliding back in. | It's the dig itself: nothing to read, no UI. The drain reads as the ground filling back in. | No exact number: you see it's nearly there, not 85%. |
| The ring | A cream ring on the ground round the spot fills clockwise over a dark track. | Exact, and it reads from any camera angle. | A HUD piece painted on the sand; on a slope it can cut into the ground. |
| The bar | A small bar floating over the spot, facing the camera. | The most exact. | Closest to the overlay David didn't want, and the smallest on a phone. |

The pick is the hole: it answers "i want the character to just dig it", and the hole you dig is the one that fills back in afterwards, so the dig and its result are one thing.

### What changed in the code

- `web/lib/game/digBar.ts` (new, tests `digBar.test.ts`): the bar's rules, moved out of `/lab/dig/minigames.ts`, which now re-exports them (its brushing, cuts and sweeper are untouched), plus the stroke pace.
- `web/components/game/peaceful/VillageLife.tsx`: a dig act stays in reach while it's under way, each click is a hit, the strokes and the drain, the find's rise; `DigMark.tsx` (new) draws the progress.
- `web/lib/game/forageLift.ts`: a lift can `hold` at the top of its rise; `DIG_RISE` in `forageFx.ts` is now 0.85 m over 0.52 s, held 0.75 s, and a dug-up find shows at twice its old size.
- `web/components/game/character/useWorldClips.ts`: a click at a dig no longer restarts the swing; `tsi:act` takes a `rate`.
- Other players don't see the hole or the mound yet (drawn on the digger's screen only); how the strokes show on their screens is not checked.

### The clips (evidence, `specs/evidence/treasure/r6/`)

Headless, signed out on `/lab/island` (the new world) at a sand dig spot with the Rusted Shovel, desktop (960 by 540, clicking the use button) and phone (390 by 844, tapping it). Each an mp4 with a webp poster, plus png shots (`-half`, `-drained`, `-deep`, `-rise`, `-card`). The bot and its runner are `digbot6.mjs` and `serve.sh` there. Silent (the browser is muted).

| Clip | What it shows |
|---|---|
| `tr6-dig-{desktop,phone}.mp4` | The pick: clicks dig the hole wider and pile the sand, a 1.6 s pause lets it slide back in, digging on to the end, the find comes up, the card |
| `tr6-rise-{desktop,phone}.mp4` | A straight dig at 7.5 clicks a second, for the find coming up out of the ground and turning there before it goes to the Bag |
| `tr6-mark-ring-{desktop,phone}.mp4` | Pitch 2, the ring, with the same pause |
| `tr6-mark-bar-{desktop,phone}.mp4` | Pitch 3, the bar, with the same pause |

## 16. The hole, the reveal and the juice (treasure round 6 review)

David's round 6 marks (2026-11-06, verbatim, the review page https://claude.ai/artifact/6f1PdpvmG9VuWPJyhBkttJ). Approved: none.
- tr6-dig (redo): "the hole needs to actually look like a hole and not a bron circle, needs to feel depth and also needs to do the quick click think when start digging it will tell you with icon to spam click, the hole should also look like a organic hole and not a perfect circle"
- tr6-mark-bar (redo): "no"
- tr6-mark-ring (approve): "the ring and the hole both"
- tr6-questions (redo): "hole with ring, as hole digs it reveals whats covered inside, shuold look like hole with depth."
- tr6-rise (redo): "it should show in the hole as you dig, and once it s out it floats out and rodatates and spales come out. make more juicy when digging and have like shake wne you get closer and you see glowing rays of light coming out"

Built on `game/treasure`, not shipped. Section 15's dig is unchanged (the clicks, the drain, the pace, walking off); this round is how it looks.

### What's new

- **The mark is the ring with the hole** (David's pick). The bar and the `?digmark=` switch are gone.
- **A real hole:** a pit with an organic outline (one of 8 seeded shapes, by where it is), walls going down and in to a floor about 0.6 m down when the dig is done, shaded light at the top to dark at the bottom, and a raised rim of turned earth round it. It widens and deepens as you click and closes up as it drains. The dirt you throw still piles beside it. After the dig the same pit fills back in on the world clock (shallower through its stages, then it closes).
- **Click fast:** from the first click, a chip over the spot (the kit's StatusChip, new `tap` tone: the icon presses quickly with a ring going out) says "Click fast" with a mouse icon, or "Tap fast" with a finger on a phone. It goes once you're digging well (past a third), and comes back whenever you stop for 0.7 s.
- **The find shows as you dig:** it lies 0.4 m down from the first click (once the roll is known). The floor comes down to it, so it shows in the pit as the dig gets deep. At the end it rises from there out of the hole, floats over it 1.1 s (up and back a little), turning, sparkles coming off it all the way (more the rarer), then goes to the Bag and the reward card says what it was.
- **Juicier:** every spade stroke shakes the camera a little, more the deeper it is (0.01 at the start to 0.07 near the end; the Screen shake setting scales it and reduced motion turns it off), and throws more sand. From just past half, light comes up out of the hole: soft shafts fanning up and out, turning slowly and flickering, brighter as it gets deeper and brighter the rarer the find; it fades as the find comes out. A bigger thump and puff when it breaks out.

### How it's drawn

The island's ground is one heightfield, so a hole can't be cut in it. The pit is drawn before the ground, then a lid over its opening that writes depth only, so the ground doesn't draw over the opening and the pit shows through; the find lying in it is drawn between the two (`web/components/game/peaceful/DigMark.tsx`, `Pit`; the shapes are `digPit` and `digRays` in `web/lib/game/digMark.ts`). Shared materials, about 7 draw calls a dig while it's under way, 3 for a hole filling in.

### Open questions (round 7)

Section 12's questions 2 to 5 (the pace, the reward card, epic and up, walking off) still stand. New:

1. **The light:** warm white for every find, brighter the rarer. Or in the find's rarity colour (blue for rare, purple for epic), which tells you what's coming before it's out?
2. **The chip's words:** "Click fast" and "Tap fast" with the icon. Or the icon alone?
3. **Other players:** they don't see the hole, the light or the find in it yet (drawn on the digger's screen only). Sync it, or fine for now?

### The clips (evidence, `specs/evidence/treasure/r7/`)

Headless, signed out on `/lab/island` (the new world) at the sand dig spot (13, 102) with the Rusted Shovel, desktop (960 by 540, clicking the use button) and phone (390 by 844, tapping it), the character standing beside the spot. Each an mp4 with a webp poster, plus png shots named by the moment. The bot and its runner are `digbot7.mjs` and `serve.sh` there (round 6's bot without `window.__dig`: it clicks until the reward event and cuts the rise and float frames from the video). Silent (the browser is muted). The roll is this browser's (signed out), so the find differs between clips.

| Evidence | What it shows |
|---|---|
| `tr7-dig-{desktop,phone}.mp4` | The dig start to finish: the chip at the first click, nine clicks, a 1.7 s pause (the pit closes up, the chip comes back), digging on to the end with the light coming up, the find rising and floating with sparkles, the card |
| `tr7-hole-{desktop,phone}.mp4` | The same dig closer (zoom 0.55), straight through, for the pit, the find in it and the light |
| `tr7-hole-*-{shallow,mid,reveal,rays}.png` | The pit at 5, 10, 14 and 17 clicks: wider and deeper, the find showing in its floor |
| `tr7-*-{rise,float}.png` | The find coming up out of the pit, then floating over it turning, sparkles off it |
| `tr7-dig-*-prompt.png`, `-prompt-close.png` | The "Click fast" (desktop) and "Tap fast" (phone) chip at the first click, and close |
| `tr7-dig-*-{half,drained}.png` | Before and after the pause: the pit closed up and the chip back |
| `tr7-dig-*-{deep,rays}.png` | Near the end: the light out of the pit |
| `tr7-*-card.png` | The reward card after the Bag |


## 17. The shovel sets the dig, the find sets the hole (treasure round 7 review)

David's round 7 marks (2026-11-06, verbatim, the review page https://claude.ai/artifact/HwaFXe7ymqdiVTWuP8VuHY). Approved: tr7-card, tr7-hole, tr7-prompt, tr7-rays, tr7-reveal, tr7-rise.
- tr7-dig (approve): "the click dig it up disappears when you start digging"
- tr7-questions (approve): "only person digging, also the difficulting of digging, how long they have to dig, how fast the whole fills up, depends on the shovel, and longer the digging ring, the deepmer visually the hole get and you can kinda feel the rarity based on how big the hole and how hard you dig for"

Built on `game/treasure`, merge-ready. Round 7's look is unchanged; only the digger sees the pit, the light and the find (as before).

### What's new

- **The prompt hides once you dig.** "Click: Dig it up" (or "Tap: Dig it up") goes at the first click. The "Click fast" chip over the spot takes over, and every click after that digs. On a phone, a tap anywhere on the world digs, and while you dig a tap doesn't walk you off. The joystick still walks you away. The prompt comes back when the find is out.
- **The shovel sets the dig.** A better shovel moves the dig further per click and the hole fills back in slower when you stop:

| Shovel tier | 1 (Rusted) | 2 (Sturdy) | 3 | 4 | 5 (Spade of the Deep) |
|---|---|---|---|---|---|
| Per click (times tier 1's) | 1 | 1.2 | 1.4 | 1.65 | 1.9 |
| Fills back in (share of the dig a second) | 15% | 12% | 10% | 8% | 6% |

- **The find sets the hole.** Each step up the rarity ladder is one more layer down, so three more clicks. The pit opens by the clicks you've dug, the same for every find, so a rare one just keeps getting wider and deeper past where a common one stops. The ring, the dirt pile, the light and the sand you throw grow with it. The find lies deeper, and the hole it leaves keeps that size while it fills in.

Seconds at 7 clicks a second, with the hole at the end (width: times a common's; depth in metres):

| Find | Clicks (tier 1, no drain) | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Hole width | Hole depth |
|---|---|---|---|---|---|---|---|---|
| Purse | 12 | 2.3 | 1.7 | 1.4 | 1.1 | 1.0 | 0.89 | 0.51 |
| Common | 15 | 3.1 | 2.3 | 1.9 | 1.6 | 1.3 | 1 | 0.62 |
| Uncommon | 18 | 4.1 | 2.9 | 2.3 | 1.9 | 1.6 | 1.11 | 0.73 |
| Rare | 21 | 5.4 | 3.6 | 2.7 | 2.1 | 1.9 | 1.22 | 0.84 |
| Epic | 24 | 7.0 | 4.3 | 3.3 | 2.6 | 2.1 | 1.33 | 0.94 |
| Legendary | 27 | (no) | (no) | 3.9 | 2.9 | 2.4 | 1.44 | 1.05 |
| Divine | 30 | 11.9 | 6.1 | 4.4 | 3.3 | 2.7 | 1.55 | 1.16 |

(Common and uncommon shovels never dig a legendary, section 6.) The numbers are `BAR`, `POWER` and `digGrowth` in `web/lib/game/digBar.ts`, and `pitWidth` and `pitDepth` in `web/lib/game/digMark.ts`.

### The clips (evidence, `specs/evidence/treasure/r8/`)

Headless, signed out on `/lab/island` at the sand dig spot (13, 102), like round 7. The server's roll is mocked per clip (Sea Glass for common, Ammonite for rare). The Spade of the Deep is mocked into the inventory (key `shovel-gold`). Desktop (960 by 540) clicks the prompt once, then the world; phone (390 by 844) taps the same way. The bot and its runner are `digbot8.mjs` and `serve.sh` there. Silent.

| Evidence | What it shows |
|---|---|
| `tr8-prompt-{desktop,phone}.mp4` | The dig start to finish: the prompt, gone at the first click, the chip, digging on with clicks or taps on the world |
| `tr8-prompt-*-{before,after,digging}.png` | The prompt before the first click, gone after it (the chip instead), and gone at 9 clicks |
| `tr8-rarity-desktop.mp4` | Common (left) and rare (right), starter shovel, same click pace: the common is out at about 3.6 s, the rare keeps digging to about 5 s |
| `tr8-rarity-ten.png` | Both at 10 clicks: the same size pit |
| `tr8-rarity-full.png` | Both at the moment the find comes out: the rare's pit, ring and light bigger and deeper |
| `tr8-tiers-desktop.mp4` | The same rare find with the tier 1 shovel (left) and the tier 5 (right): 8 clicks, a 1.7 s stop, then on to the end. Tier 5 is out about 3.4 s sooner |
| `tr8-tiers-pause.png` | Top tier 1, bottom tier 5, at 8 clicks and after the stop: tier 5 is deeper after the same clicks and barely fills back in |
| `tr8-tiers-full.png` | Both at the end: the same pit (the find sets the hole, not the shovel) |
