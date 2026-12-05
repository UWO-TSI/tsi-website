# Lane: treasure (what you dig up)

Worktree `.claude/worktrees/treasure`, branch `game/treasure`, cut from origin/main 98e42ab8. Agent type `uwotsi-lane`. Dev port 3478.

## Round 8: David's treasure 7 review (2026-11-06, verbatim; https://claude.ai/artifact/HwaFXe7ymqdiVTWuP8VuHY)

Approved: tr7-card, tr7-hole, tr7-prompt, tr7-rays, tr7-reveal, tr7-rise.
- tr7-dig (approve): "the click dig it up disappears when you start digging"
- tr7-questions (approve): "only person digging, also the difficulting of digging, how long they have to dig, how fast the whole fills up, depends on the shovel, and longer the digging ring, the deepmer visually the hole get and you can kinda feel the rarity based on how big the hole and how hard you dig for"

Build (coordinator):
0. Merge feat/game-default-island first (you're far behind main).
1. The "Click: Dig it up" prompt hides as soon as digging starts.
2. Only the digger sees the pit, the light and the find (as now).
3. **The shovel sets the dig:** how many clicks it takes and how fast the hole fills back in if you stop depend on the shovel's tier (better shovels dig faster and hold the hole longer).
4. **The find sets the hole:** rarer finds take longer to dig, and the longer you dig the bigger and deeper the hole gets, so you can feel the rarity coming from the size of the hole and the effort.
5. Then you're merge-ready: gates, report.

Evidence `tr8-*`: a common and a rare dig side by side, two shovel tiers side by side, the prompt hiding (clips, desktop and phone).

## Round 7: David's treasure round 6 review (2026-11-06, verbatim; https://claude.ai/artifact/6f1PdpvmG9VuWPJyhBkttJ)

Approved: none.
- tr6-dig (redo): "the hole needs to actually look like a hole and not a bron circle, needs to feel depth and also needs to do the quick click think when start digging it will tell you with icon to spam click, the hole should also look like a organic hole and not a perfect circle"
- tr6-mark-bar (redo): "no"
- tr6-mark-ring (approve): "the ring and the hole both"
- tr6-questions (redo): "hole with ring, as hole digs it reveals whats covered inside, shuold look like hole with depth."
- tr6-rise (redo): "it should show in the hole as you dig, and once it s out it floats out and rodatates and spales come out. make more juicy when digging and have like shake wne you get closer and you see glowing rays of light coming out"

Build (coordinator):
1. **The mark is the ring, with the hole** (David's pick). Delete the bar mark and every other unpicked DigMark variant, `?digmark=` and the dev `window.__dig`.
2. **A real hole:** organic, not a perfect circle, with depth (dark walls going down, a rim of turned earth), not a brown disc.
3. **Spam-click prompt:** when digging starts, an icon tells you to click quickly; each click digs.
4. **The find shows as you dig:** what's buried is revealed in the hole as it gets deeper. Once it's out, it floats up, turns, and sparkles come off it.
5. **Juicier:** the ground shakes more as you get closer, and glowing rays of light come out of the hole near the end.

Evidence `tr7-*`: the dig start to finish (clips, desktop and phone), the hole close, the prompt, the reveal, a questions card.

## Round 6: David's treasure round 5 review (2026-11-05, verbatim; https://claude.ai/artifact/85Xj1JhgB5jw1Vf1oyzh8u)

Approved: none.
- tr5-bar (redo): "dig bar is general for like common uncommon and rare items, but idk about this card thing, i dont need this overlay, i want the character to just dig it and maybe something small visually to show digging progress"
- tr5-pick (redo): "just do digging first no mine sweeper or any minigames yet"
- tr5-questions (redo), no note
- tr5-split-brush (redo): "hold off on this"
- tr5-split-cuts-card (redo), no note
- tr5-split-cuts (redo): "hold off on these ideas"
- tr5-sweep-common (redo): "hold off on this udea"
- tr5-sweep-legendary (redo), no note

Build:
1. Digging in the world, with no overlay:
   - The character digs at the spot with the shovel, in the game world.
   - Clicking or tapping fast fills the progress; it drains when you slow down (r5's bar numbers).
   - Progress shows as something small in the world, for example the hole growing, dirt piling up, or a small bar or ring at the spot. Pitch two or three of these and pick one.
   - No card or panel while digging.
2. The dig bar covers common, uncommon and rare finds. Epic and up use the same dig for now; ask on the questions card.
3. No minigames yet ("just do digging first no mine sweeper or any minigames yet"). Brushing, the cuts and the sweeper are on hold: leave their code in /lab/dig and don't extend it.
4. When the dig finishes, the find comes up out of the ground in the world. Keep the result small, show it, and put how the result shows on the questions card.
5. Condition (Pristine, Fine, Chipped) is on hold with the minigames, since nothing can chip a find without them.
6. Nothing ships until David approves. Show it in clips on desktop and phone.

## Round 5: David's treasure round 4 review (2026-11-04, verbatim; https://claude.ai/artifact/R2wR6DoWzbc1CD6QJ3GdBd)

Approved: tr4-loop-c, tr4-names, tr4-shovels.
- tr4-loop-a (redo)
- tr4-loop-b (redo)
- tr4-questions (redo): "i think there should be a initial mini game like clicking as fast as you can to fill a dig bar, and the bar slowly decreases if not fasted enough, and 1 mini game like A for less rare and C to more rare? or variation of mien sweeper idk"

Build (a pitch page again, nothing ships until David picks):
1. The first dig minigame from David's note: click (or tap) as fast as you can to fill a dig bar that drains if you're not fast enough. Prototype it playable in a lab route and show it in clips.
2. A second minigame by rarity, per his note: A's brushing for the less rare finds and C's careful cuts for the rarer ones, or a Minesweeper-like variation (B's probe grid is close). Pitch the A/C split and one Minesweeper variation side by side, with clips, and say which you'd pick.
3. Keep the approved parts as they are: C's loop, the series names, the shovel names. Round 3's calls stand (the Maker's Driver is nobody's in particular; legendaries are crafting only).

## Round 4: David's treasure round 3 review (2026-11-04, verbatim; https://claude.ai/artifact/DPY2vfZ3eKuRUV71i6zTcY)

Approved: tr3-names, tr3-odds, tr3-geodes. tr3-questions: every pick stands except the series names.
- tr3-questions (redo): "grander like rod of the fallen stars or like constallation or wtv, i also want to redo the gameplay for the digging, like it should be more archeology ish"
- tr3-shovels (redo): "tier 1 shovel needs to rename or like rusted shovel, 2 should be like sturdy shovel, 3 should be cooler more options, 4 is cooler too pitch some ideas"

Round 4 (spec and pitch; no models):
1. **Series names, grander:** the Fallen Star Rod and the four "Starfall" names, star and constellation themed (David's example: "Rod of the Fallen Stars"). Two or three options each, with your pick.
2. **Shovels:** tier 1 is the Rusted Shovel, tier 2 the Sturdy Shovel. Tiers 3 and 4: pitch three or four cooler options each (name, look in a line, what makes it feel like its rarity). Tier 5 (Spade of the Deep) stays.
3. **Digging, archaeology style:** read how digging plays today, then pitch two or three archaeology loops (brushing layers away, probing before you dig, careful excavation round the find, a find's condition depending on care), each with how it feels, how long one dig takes, how it scales with shovel rarity, and how it works on touch. Show each as a few mock frames in the game's UI kit, the cheapest evidence that lets David pick. Recommend one. Building waits for his pick.
4. Evidence ids `tr4-*`.

## Round 3: David's treasure round 2 review (2026-11-03, verbatim; https://claude.ai/artifact/XMRD15iGrcSYQDzXcUT51Q)

Approved: tr2-sand, tr2-dirt, tr2-special, tr2-star, tr2-contraband (option A: widen the tier), tr2-models. tr2-questions (approve): "make common and uncommon shovel not be able to dig legendary"
- tr2-family (redo): "it should be cooler sounding like heart of the sea or smth like that, like sun coreal and keel iron sound lame af, like sun god coral sounds cooler you get me like think that way for legendary and epic and divine should be even cooler"
- tr2-geodes (redo): "do this later"
- tr2-odds (redo): "shovel is gonna be similar to fishing rod where theres rarity, so have an esitmate for the rarity from common to legendary"

Round 3 is the list again:
1. Rename the legendary, epic and Divine finds so they sound mythic (David's examples: "heart of the sea", "sun god coral"); Divine the grandest. Show old name, new name and its one-liner.
2. Shovels get a rarity ladder like rods (common to legendary): name and sketch each, and give the odds per shovel rarity. Common and uncommon shovels can never dig a legendary.
3. Geodes are parked for later (note it).

## Round 2: David's round 1 review (2026-11-02, verbatim; https://claude.ai/artifact/M11g6fDwzN2UzVCrr2VLnw)

Approved: tr-today, tr-models.
- tr-sand (redo): "give the percentage too for the rarity, more rare core crafting ingredient, like a few more legendary item to make legendary gear for mage, marksman, and the classes, "
- tr-dirt (redo): "more rare core crafting ingredient for unique weapons gear or clothing in the future. sudo is like contraband tier, special crystals for special mage staffs"
- tr-special (redo): "fallen star should be core crafting material like fallen star rod or weapon and is gonna be a series."
- tr-odds (redo): "it should be very hard to dig out, so with starter shovel should be 1 in 600"
- tr-questions (redo): "idk what u wanna do with the compass shit, sudo should be its own catagory called contraband, need to rebuild muesum interior later, better shovel yes thats why you want better shovels, yes, geode can be cracked and have different rarity geodes. sure event find, later, basic text prompt for not improtant stuff, and give me important material that i will provide reference for, legendary and divine gear digs should have like a glow or aura to it, like a different type of material whem modeling it"

Round 2 is still the list (no models yet), rewritten:
1. Finds become the island's rare crafting ingredients: more rare and legendary core materials for future unique weapons, gear and clothing, with a few legendary ones per class (mage, marksman and the other classes in `specs/design-principles.md`), and special crystals for mage staffs.
2. The Fallen Star is a core crafting material that starts a series (a Fallen Star rod, a weapon...): sketch the series.
3. A new category, Contraband, with the Broken Sudo as its first item. Say what Contraband means in the game.
4. Geodes crack open (a recipe that outputs a find), in rarity tiers (common to rare geodes, each with its own odds of what's inside).
5. Every find shows its rarity as a percentage per dig. Odds stay hard: with a starter shovel a sand legendary is about 1 in 600; better shovels shift odds toward rarer finds (that's why you want them). Show the table per shovel tier.
6. The Founder's compass: drop it or give it a clear use; say which.
7. Modelling: plain text prompts for the minor finds; list the important materials David will send references for. Legendary and Divine finds get a glow or aura material of their own when modelled.
8. Museum interior: a rebuild later (note it); event finds later.

## David's call (main quest r3 review, 2026-11-01, r3-pop-strip, verbatim)

"i think about time we do 1 round of all dug up treasure, make like a list of like stuff that can be dug up and model it and give it rarity and purpose"

## Round 1: the list, for David's OK (no models yet)

1. **Read what exists first:** the dig spots and what they pay out today (`dig` in `DefaultIslandWorld.tsx`, the collections' buried finds in `web/lib/collections/`, `collection_species` rows with the shovel tool, the museum's finds wing, the main quest's dig step), the rarity ladder (rod-gear's, `rarityPalette`), the economy (sell prices, `lib/wallet/catalogue.ts`), crafting if any, and the lore (`specs/lore.md`). List what's already there and what's a stand-in.
2. **Write the list:** about 20 to 30 finds across the rarity ladder (most common, a few rare, one or two very rare), fitting the island and the lore (a club island: shells, sea glass, old coins, fossils, the Founder's lost things, club relics). For each: name, rarity, where it turns up (beach, grass, the ruins, by season or weather if it matters), and its purpose: sell value, museum piece, a crafting material, a quest item, a home decoration, a gift someone loves. Every find needs a reason to dig it up beyond coins.
3. **The modelling plan:** for each find, how it gets made: Meshy (image or text to 3D) then Blender for every edit, or Blender alone for simple shapes. The Meshy key isn't in the keychain yet; plan for both. Say the triangle and texture budget per find (`specs/perf/budget.md`).
4. **Nothing ships this round.** The output is `specs/treasure.md` (the list as a table, the plan) and a short report. The coordinator puts it on a review page; models come in round 2 after David's marks.

Never write the gem-to-money rate anywhere. Real names never show in game (the Founder).

## Rules

- Headless only: never open a window, tab, app or audio on David's screen; never `open`; never the Playwright MCP, the claude-in-chrome tools or the `blender` MCP tools. Blender only as `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P <script>`. Never ports 3000, 3300, 3301, 3390.
- Locks: `LANE=game/treasure /Users/DavidLiu/.claude/jobs/62203045/tmp/withlock.sh heavy|devserver|blender <cmd>`; exit 75 means retry.
- No fetched art. Commit `[build]`, never push, never bare `git stash`. No em dashes. Ponytail (`specs/lane-rules.md`).

## Status

Merge pass (2026-12-04, on top of round 8): origin/main merged in (it was 433 commits behind), the /lab/dig soil colours marked `/* world */` for the flat-only colour guard. No semantic breaks found on today's world: full tsc clean, eslint clean on the 15 changed source files (one old unused-import warning in lab/gui, not ours), vitest on digBar, digMark, forageLift, lab/dig minigames and flatOnly: 38 passed. No migrations. Headless check on today's island (sand spot 13,102 is still a dig spot): a full dig start to reward on desktop (40 clicks, the use prompt gone after the first click) and phone (39 ground taps, Sea Glass card), evidence `specs/evidence/treasure/r9/` (`digbot9.mjs`, `serve.sh`; scenario `tr9-stay`). Round 8's stay fix: with no dig, a tap on open sand walks the phone avatar 2.31 m; during the dig 39 taps on the same spot moved it 0.00 m. Head SHA: see `git log -1` on `game/treasure`.

Earlier status (round 8):

Round 8 done (2026-11-06) on `game/treasure`, merge-ready. Merged origin/main 16e7152d first (conflicts: `digMark.ts` and its test kept both main-quest's `digTwitch` and r7's pit and rays; `lab/gui` icons and VillageLife imports joined). Spec `specs/treasure.md` section 17 (David's r7 marks, the tier and rarity tables, the evidence table). Built:
- The use prompt hides while a dig is under way: VillageLife sends `tsi:digging` (true while its `digging` list isn't empty), DefaultIslandWorld drops the `[data-use]` button for a dig then and lets any canvas pointerdown (mouse or touch) apply the tool; a canvas click during a dig gets `preventDefault` in the capture phase so PlayerAvatar's tap-to-walk skips it.
- The shovel sets the dig: `POWER` and `BAR.drain` by tier in `web/lib/game/digBar.ts` (`barDrain` takes the tier now).
- The find sets the hole: `depthOf` is one step per rarity (`RARITY_RANK + 2`), `BAR.clicks = 9 + 3 * depth`; `digGrowth` (clicks dug over a common's 15) sizes the pit through `pitWidth`/`pitDepth` (`digMark.ts`), the ring, pile and rays (one group in DigMark scaled by `max(1, width)`), the sand throws, the find's depth (`buryOf` in VillageLife) and the hole left behind (`Hole.grown`).
- `/lab/dig` (on hold): drain by tier, the duplicate bar test deleted (digBar.test covers it), `CatchTag` instead of main's `ReelTags` (now biome-typed).
Evidence `specs/evidence/treasure/r8/` (table in section 17). Gates: vitest 3803 passed, 4 skipped (405 files, 2 skipped), the same with `NEXT_PUBLIC_GAME_WORLD=new`; tsc clean; eslint clean on the touched files. perf:check not run: the idle scene is unchanged (everything new mounts only during a dig). Head SHA: see `git log -1` on `game/treasure`.

Approved so far: round 7's tr7-card, tr7-hole, tr7-prompt, tr7-rays, tr7-reveal, tr7-rise, tr7-dig and tr7-questions; round 4's tr4-loop-c, tr4-names, tr4-shovels; round 6's tr6-mark-ring.

## Next

1. The coordinator merges `game/treasure` (it touches the live member island: `VillageLife.tsx`, `DigMark.tsx`, `DefaultIslandWorld.tsx`).
2. Wait for David's marks on the tr8 evidence.
3. tools.ts still names shovels "Shovel", "Iron shovel", "Sturdy shovel", "Crystal shovel", "Golden shovel"; section 6's approved names (Rusted Shovel, Sturdy Shovel, ..., Spade of the Deep) aren't in the game yet. Ask the coordinator before renaming.
4. Minigames and condition stay on hold; `/lab/dig` is their prototype. Models: as before (round 5's Next 3).

## Tools and gotchas

- Triangle counts of a GLB without the heavy lock: a 10-line JSON-chunk reader (indices count / 3) works; `npx tsx` on `lib/game/perf/glbStats.ts` fails (top-level await under cjs).
- The museum's nature room has only 6 cases (`CASES_PER_WING`), shared with shells and flowers.
- Pim and Toren hate the `nature` category; a find they should love must be named by key in `RESIDENT_GIFTS` (key wins over category).
- Mock shots of a lab page: a dev server on 3478 under the devserver lock, then a headless Playwright element screenshot per `[data-shot]` (global playwright via `createRequire("/opt/homebrew/lib/node_modules/")`), hiding `nav, nextjs-portal`. Kill the listener on 3478 after (`lsof -ti tcp:3478 -sTCP:LISTEN`). The round 4 scripts lived in the session scratchpad.
- SSR hydration: `Math.sin` hashes differ in the last digits between Node and the browser; use an integer hash (`Math.imul`) for deterministic scatter.
- Clips of `/lab/dig`: `digbot.mjs` and `clips.sh` in the coordinator scratchpad (`/private/tmp/claude-501/-Users-DavidLiu/62203045-4999-4738-af95-c4357660b05d/scratchpad/`), run as `LANE=game/treasure .../withlock.sh devserver <sp>/clips.sh <outDir> [scenario ...]`. `?clip=1` hides the lab bar and opens `window.__dig` (phase, fill, uncovered, cut, ring, sweep) for the bot. Playwright's video lags real time and starts on a dark loading screen, so the bot flashes a magenta full-screen div before playing and cuts the mp4 at the first frame after it (ffmpeg signalstats UAVG and VAVG over 170); poster frames are then the scene's own times, written with cwebp. Raw webm in `<sp>/vid/`.
- Round 6 clips of the dig on the island: `specs/evidence/treasure/r6/digbot6.mjs` and `serve.sh` (copy them to the scratchpad and run `LANE=game/treasure .../withlock.sh devserver <sp>/serve.sh <sp>/digbot6.mjs <outDir> [scenario ...]`). Signed out on `/lab/island`, the starter shovel held through `localStorage["tsi.held.v1"] = {held: "shovel:shovel-basic"}`, the look and HUD set like `specs/perf/world-bench.mjs`; wait for `window.__move.sim.current`, then `[data-use]`, then "Lighting the lamps" gone. `window.__dig` (dev) is the dig under way. Desktop clicks the use button (a canvas click asks for pointer lock headless and does nothing). The camera's stored zoom clamps; `?zoom=0.72` gets closer. Sand spot used: (13, 102); dig spots are `digSpots()` in `lib/game/islandNodes.ts` (a throwaway vitest file prints them).
- The devserver lock can be held 50 min by another lane: run the bot in the background with a retry on exit 75 and wait for the notice. Don't name an env var `DEV` for the bot (it printed nothing).
- Round 7 clips: `specs/evidence/treasure/r7/digbot7.mjs` and `serve.sh` (copy to the scratchpad; `LANE=game/treasure .../withlock.sh devserver <sp>/serve.sh <sp>/digbot7.mjs <outDir> [tr7-dig|tr7-hole]`, `CLIP_DEV=desktop|phone` for one device). No `window.__dig` any more: it clicks until `tsi:peaceful-got` and cuts the rise and float pngs from the video (the event comes 2.06 s after the find leaves the pit). Stand the character beside the spot (desktop 14.1,102.5; phone 13.3,103.1), not behind it: the camera looks down -z and the hair hides the hole.
- A mesh lying flat on the ground must wind counter-clockwise seen from above, or it's back-face culled (the pit's lid and rim were invisible until `digMark.test.ts` checked it).
- Round 8 clips: `specs/evidence/treasure/r8/digbot8.mjs` and `serve.sh` (copy to the scratchpad; `LANE=game/treasure .../withlock.sh devserver <sp>/serve.sh <sp>/digbot8.mjs <outDir> <scenario>`, one scenario per locked run, `CLIP_DEV=desktop|phone`). It mocks the server's roll (`POST /api/collections` harvest, the scenario's `find`) and, for a better shovel, `GET /api/economy/inventory` (signed out owns only the starter, so a held `shovel-gold` is dropped and `[data-use]` never shows). The first click is the use prompt; after it, desktop clicks the world at (50%, 20%) and the phone taps at (50%, 22%).
- On a phone a tap on the ground walks you there (PlayerAvatar `handleClick`, skipped when the click's default is prevented).
