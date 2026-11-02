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

Round 1 done (2026-11-01): `specs/treasure.md` written and committed (listed in `specs/INDEX.md`). It holds what exists today (8 buried finds, all primitive stand-ins with no references; ores, gem and coin purse), 28 finds (8 existing, 18 new, 2 event) with rarity, where, purpose and model route, the proposed odds change, the two-version plan with budgets, and 10 open questions. No code or models changed. Waiting on David's marks via the coordinator's review page. Head SHA: see `git log -1` on `game/treasure`.

## Next

1. Wait for David's marks on `specs/treasure.md` section 5 (the list, Founder's things, the sudo's tier, the museum room, odds, recipes, references, the Meshy key).
2. Round 2: models only for the finds he keeps, the 8 existing stand-ins first. References first (design bible, Models 1). Script `art/treasure/build_finds.py` (Blender alone) plus Meshy for the 7 organic finds; high-def under `game/forage/hd/`, low-poly at the current path; extend `HIGH_DEF` in `lib/game/world/active.ts`; add the two budget rows; `pack-glbs.mjs`; re-render icons.
3. Data and odds (roster rows, seeds, the moment-aware `relicsOf`, gifts, recipes) only after the models, or as its own lane.

## Tools and gotchas

- Triangle counts of a GLB without the heavy lock: a 10-line JSON-chunk reader (indices count / 3) works; `npx tsx` on `lib/game/perf/glbStats.ts` fails (top-level await under cjs).
- The museum's nature room has only 6 cases (`CASES_PER_WING`), shared with shells and flowers.
- Pim and Toren hate the `nature` category; a find they should love must be named by key in `RESIDENT_GIFTS` (key wins over category).
