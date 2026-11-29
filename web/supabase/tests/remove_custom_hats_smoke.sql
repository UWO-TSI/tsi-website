-- 20261129120000_remove_custom_hats. Throwaway local Postgres after every migration (supabase_stub.sql first).
-- Never Supabase. The in-house hats' shop rows and the straw hat's starter recipe are gone; the Roblox hats stay.
\set ON_ERROR_STOP 1
DO $$
BEGIN
  ASSERT (SELECT count(*) FROM shop_items WHERE slug IN ('wear-acc-sunhat', 'wear-acc-cap', 'acc-straw-hat')) = 0, 'the three hat rows are gone';
  ASSERT (SELECT count(*) FROM shop_items WHERE catalogue_ref IN ('acc_sunhat', 'acc_cap', 'acc_straw_hat', 'acc_witch_hat')) = 0, 'nothing points at a deleted hat';
  ASSERT (SELECT count(*) FROM crafting_recipes WHERE id = 'acc-straw-hat' OR output_item = 'acc-straw-hat') = 0, 'the straw hat recipe is gone';
  ASSERT (SELECT count(*) FROM crafting_recipes WHERE id IN ('furn-campfire', 'furn-study-chair') AND 'starter' = ANY (sources)) = 2, 'the other starter recipes stay';
  ASSERT (SELECT count(*) FROM shop_items WHERE slug = 'wear-acc-cowboy-hat') = 1, 'a Roblox hat stays';
  RAISE NOTICE 'remove custom hats ok';
END $$;
