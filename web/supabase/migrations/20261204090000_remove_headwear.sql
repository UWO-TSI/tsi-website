-- Remove the bandage blindfold, the flower crown and the crystal circlet (David, 2026-12-04, face-hair page 3: "delete the
-- blind fold", "delete flower crown and circlet"). Their meshes, catalogue entries, crafting recipes and shop rows are gone
-- from the game, so the database rows go too.
-- Checked on prod 2026-12-04: no member owns any of them (member_inventory) and no saved look wears one.
-- Idempotent. Never edits an applied migration or seed; the generated seeds do not delete rows.
--
-- The slugs: wear-acc-bandage-blindfold (the blindfold's 100-Gem shop row), acc-flower-crown and acc-crystal-circlet (the
-- crafted items, also recipe ids), card-acc-flower-crown (the flower crown's 300-coin recipe card).
--
-- Every FK into the rows deleted here:
--   shop_items.id   <- member_inventory.item_id, player_inventory.item_id (ON DELETE CASCADE), merch_reservations (RESTRICT, merch only)
--   shop_items.slug <- crafting_recipes.output_item (no cascade: the recipes go first)
--   crafting_recipes.id <- member_recipes (ON DELETE CASCADE), craft_log (no cascade: its rows go first)
-- Ledger rows name an item in plain text (no FK) and stay as history.
-- club_goals.event -> rewards is plain JSON (no FK): the spring picnic goal gave the flower crown, and its seed now gives the
-- picnic blanket alone (20261204081844_catalogue_seed.sql); the last statement drops the crown from any copy an admin edited.

DELETE FROM craft_log WHERE recipe_id IN ('acc-flower-crown', 'acc-crystal-circlet');
DELETE FROM member_recipes WHERE recipe_id IN ('acc-flower-crown', 'acc-crystal-circlet');
DELETE FROM crafting_recipes WHERE id IN ('acc-flower-crown', 'acc-crystal-circlet');

DELETE FROM member_inventory WHERE item_id IN (SELECT id FROM shop_items WHERE slug IN
  ('wear-acc-bandage-blindfold', 'acc-flower-crown', 'acc-crystal-circlet', 'card-acc-flower-crown'));
DELETE FROM player_inventory WHERE item_id IN (SELECT id FROM shop_items WHERE slug IN
  ('wear-acc-bandage-blindfold', 'acc-flower-crown', 'acc-crystal-circlet', 'card-acc-flower-crown'));
DELETE FROM shop_items WHERE slug IN ('wear-acc-bandage-blindfold', 'acc-flower-crown', 'acc-crystal-circlet', 'card-acc-flower-crown');

UPDATE club_goals
   SET event = jsonb_set(event, '{rewards}', COALESCE((SELECT jsonb_agg(r) FROM jsonb_array_elements(event -> 'rewards') AS r
                                                        WHERE r <> '"acc-flower-crown"'::jsonb), '[]'::jsonb))
 WHERE jsonb_typeof(event -> 'rewards') = 'array' AND event -> 'rewards' ? 'acc-flower-crown';
