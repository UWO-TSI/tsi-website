# Lane: remove-hats

Branch `game/remove-hats`, cut from main. Worktree `.claude/worktrees/remove-hats`. Agent type: uwotsi-lane-light.

## The order (David, 2026-11-29, face-hair page 3, verbatim)

"remove all custom hats such as sunhat hap straw hatwitch hat, delete them from the game and all traces of it"

## Scope

Delete our in-house modelled hats from the whole game. These are not the Roblox accessories:
- the sun hat (`acc_sunhat`);
- the cap (`acc_cap`);
- the straw hat (`acc_straw_hat`);
- the witch hat (`acc_witch_hat`, the Halloween event item).

Also find any other in-house modelled hat; `art/characters/accessories/build_accessories.py` builds them.
- List each extra one in your report with why you judged it in-house, and delete it too.
- Keep every Roblox accessory: bear hood, crew visor, cowboy hat, woven hat, drawn top hat, propeller cap, red band straw hat, monkey ears, cat ears and so on. If you're unsure which kind a hat is, ask the coordinator.

Prod, checked by the coordinator on 2026-11-29: no member owns any of these hats (`member_inventory`), and no saved look wears one (`profiles.avatar_config.look.acc.head`).

## Delete

- The meshes: `art/characters/accessories/accessory/acc_*.glb`, the lod1 copies, and `web/public/assets/characters/v6/...`.
- Their build code in `build_accessories.py`.
- Their entries in both catalogues (`art/characters/character_catalog.json` and `web/data/characters/character_catalog.json`) and in `lod.json`.
- Every code reference: the creator categories, the shop, `costumes`, the Halloween event, look presets, resident looks (`residentRoster.ts`, `cafe.ts` and so on), the hat-cut and `hidesBackHair` data for them, and the lab pages.
- Tests: update the ones that name them (`look.test.ts`, `creatorCategories.test.ts`, `costumes.test.ts`, `ownership.test.ts` and others), so nothing references a deleted id.
- The database: one new migration, `web/supabase/migrations/YYYYMMDDHHMMSS_remove_custom_hats.sql`, timestamped after the newest file there.
  - It deletes these hats' `shop_items` rows, and any rows referencing them that the schema has: check every FK to `shop_items` first.
  - Never edit an applied migration. The old seed migrations stay as history.
  - The coordinator applies the migration on staging and prod after review. Don't apply it yourself.
- If the Halloween event offers the witch hat as its reward, swap in an existing Roblox accessory as the event reward (cat ears are already an event piece) and say which.

Leave these alone: `specs/evidence/**` (old evidence text is history), `archive/`, `references/` and `art/**/source/`.

## Done when

- `git grep -iE "acc_sunhat|acc_cap\b|acc_straw_hat\b|acc_witch_hat"` finds matches only in `web/supabase/migrations/` (applied history plus the new migration), `specs/evidence/` and `archive/`.
- `cd web && npx tsc --noEmit` is clean.
- `npx vitest run lib/game components/game lib/wallet` has no new failures. The 3 RodAura failures predate this lane.
- The creator, the shop and a resident render without errors in a headless shot of `/lab/avatar`.

Commit, then report to the coordinator (SendMessage to "main") with:
- the list of what was deleted;
- the migration file;
- the test results.

Then stop. The coordinator reviews, merges to main and applies the migration.
