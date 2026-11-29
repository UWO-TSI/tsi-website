-- Remove the in-house hats (David, 2026-11-29, face-hair page 3: "remove all custom hats such as sunhat hap straw hat
-- witch hat, delete them from the game and all traces of it"). The sun hat, cap and straw hat are gone from the
-- character catalogue (the witch hat was a Halloween closet piece with no row), so their shop rows, the straw hat's
-- starter recipe and anything pointing at them go too. The Roblox hats are untouched.
-- Checked on prod 2026-11-29: no member owns any of these (member_inventory) and no saved look wears one.
-- Idempotent. Never edits an applied seed: those stay as history, and the generated seeds do not delete rows.
--
-- Every FK into the rows deleted here:
--   shop_items.id   <- member_inventory.item_id, player_inventory.item_id (ON DELETE CASCADE), merch_reservations (RESTRICT, merch only)
--   shop_items.slug <- crafting_recipes.output_item (no cascade: the recipe goes first)
--   crafting_recipes.id <- member_recipes (ON DELETE CASCADE), craft_log (no cascade: its rows go first)
-- Ledger rows name an item in plain text (no FK) and stay as history.

DELETE FROM craft_log WHERE recipe_id = 'acc-straw-hat';
DELETE FROM member_recipes WHERE recipe_id = 'acc-straw-hat';
DELETE FROM crafting_recipes WHERE id = 'acc-straw-hat';

DELETE FROM member_inventory WHERE item_id IN (SELECT id FROM shop_items WHERE slug IN ('wear-acc-sunhat', 'wear-acc-cap', 'acc-straw-hat'));
DELETE FROM shop_items WHERE slug IN ('wear-acc-sunhat', 'wear-acc-cap', 'acc-straw-hat');
