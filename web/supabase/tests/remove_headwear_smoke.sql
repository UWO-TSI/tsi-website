-- 20261204090000_remove_headwear. Throwaway local Postgres after every migration (supabase_stub.sql first).
-- Never Supabase. The bandage blindfold, flower crown and crystal circlet are gone: shop rows, recipes, the recipe card.
-- Matches on name fragments, so this file names none of the deleted ids.
\set ON_ERROR_STOP 1
DO $$
BEGIN
  ASSERT (SELECT count(*) FROM shop_items WHERE slug ~ '(blindfold|flower-crown|crystal-circlet)' OR catalogue_ref ~ '(blindfold|flower_crown|crystal_circlet|flower-crown)') = 0, 'no shop row for the three pieces or the recipe card';
  ASSERT (SELECT count(*) FROM crafting_recipes WHERE id ~ '(flower-crown|crystal-circlet)' OR output_item ~ '(flower-crown|crystal-circlet)') = 0, 'the two recipes are gone';
  ASSERT (SELECT count(*) FROM crafting_recipes WHERE id IN ('acc-shell-necklace', 'outfit-koi-kimono')) = 2, 'the other crafted wearables stay';
  ASSERT NOT EXISTS (SELECT 1 FROM club_goals WHERE event::text ~ 'flower-crown'), 'no goal still gives the crown';
  ASSERT (SELECT event -> 'rewards' FROM club_goals WHERE slug = 'spring-picnic') = '["furn-beach-towel"]'::jsonb, 'the spring picnic gives the blanket alone';
  ASSERT (SELECT count(*) FROM shop_items WHERE slug = 'wear-acc-cowboy-hat') = 1, 'a Roblox hat stays';
  RAISE NOTICE 'remove headwear ok';
END $$;
