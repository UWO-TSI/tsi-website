# Lane: treasure (what you dig up)

Worktree `.claude/worktrees/treasure`, branch `game/treasure`, cut from origin/main 98e42ab8. Agent type `uwotsi-lane`. Dev port 3478.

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

Not started.
