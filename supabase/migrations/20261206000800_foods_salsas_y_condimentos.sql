-- Lista común de alimentos: bloque «Salsas y condimentos» (27 alimentos).
-- Valores orientativos por 100 g, o por 100 ml en vinagres y salsa de soja. En las
-- especias, «cuánto pesa 1 ml» sirve para pasar cucharaditas a gramos.
-- Se puede aplicar más de una vez: actualiza por código y no duplica.

insert into public.foods (code, name, category, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis,
  kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
select v.code, v.name, 'Salsas y condimentos', v.synonyms, v.default_unit::public.measurement_unit, v.unit_weight_g::numeric, v.package_weight_g::numeric, v.density_g_ml::numeric, v.nutrition_basis,
  v.kcal, v.protein_g, v.carbs_g, v.sugars_g, v.fat_g, v.saturated_fat_g, v.fiber_g, v.salt_g
from (values
  ('sal', 'Sal', array['Sal fina', 'Sal gorda'], 'g', null, null, 1.20, '100g', 0, 0, 0, 0, 0, 0, 0, 100.00),
  ('pimienta-negra', 'Pimienta negra', array['Pimienta', 'Pimienta molida'], 'g', null, null, 0.46, '100g', 251, 10.40, 38.70, 0.60, 3.30, 1.40, 25.30, 0.05),
  ('pimenton-dulce', 'Pimentón dulce', array['Pimentón', 'Paprika'], 'cucharadita', null, null, 0.46, '100g', 282, 14.10, 19.90, 10.30, 12.90, 2.10, 34.90, 0.17),
  ('pimenton-picante', 'Pimentón picante', '{}'::text[], 'cucharadita', null, null, 0.46, '100g', 282, 14.10, 19.90, 10.30, 12.90, 2.10, 34.90, 0.17),
  ('comino-molido', 'Comino molido', array['Comino'], 'cucharadita', null, null, 0.42, '100g', 375, 17.80, 33.70, 2.30, 22.30, 1.50, 10.50, 0.42),
  ('oregano', 'Orégano', array['Orégano seco'], 'cucharadita', null, null, 0.20, '100g', 265, 9.00, 26.30, 4.10, 4.30, 1.60, 42.50, 0.04),
  ('tomillo', 'Tomillo', array['Tomillo seco'], 'cucharadita', null, null, 0.28, '100g', 276, 9.10, 26.90, 1.70, 7.40, 2.70, 37.00, 0.14),
  ('romero-seco', 'Romero seco', '{}'::text[], 'cucharadita', null, null, 0.24, '100g', 331, 4.90, 21.50, 0, 15.20, 7.40, 42.60, 0.13),
  ('perejil-seco', 'Perejil seco', '{}'::text[], 'cucharadita', null, null, 0.10, '100g', 292, 26.60, 23.70, 7.30, 5.50, 1.40, 26.70, 1.13),
  ('hierbas-provenzales', 'Hierbas provenzales', '{}'::text[], 'cucharadita', null, null, 0.20, '100g', 270, 9.00, 25.00, 3.00, 5.00, 2.00, 38.00, 0.10),
  ('laurel', 'Laurel', array['Hoja de laurel', 'Hojas de laurel'], 'unidad', 0.20, null, null, '100g', 313, 7.60, 48.70, 0, 8.40, 2.30, 26.30, 0.06),
  ('canela', 'Canela', array['Canela molida', 'Canela en polvo'], 'cucharadita', null, null, 0.52, '100g', 247, 4.00, 27.50, 2.20, 1.20, 0.30, 53.10, 0.03),
  ('nuez-moscada', 'Nuez moscada', '{}'::text[], 'cucharadita', null, null, 0.44, '100g', 525, 5.80, 28.50, 28.50, 36.30, 25.90, 20.80, 0.04),
  ('curry', 'Curry', array['Curry en polvo'], 'cucharadita', null, null, 0.40, '100g', 325, 14.30, 2.80, 2.80, 14.00, 2.30, 53.20, 0.13),
  ('curcuma', 'Cúrcuma', '{}'::text[], 'cucharadita', null, null, 0.60, '100g', 312, 9.70, 44.40, 3.20, 3.30, 1.80, 22.70, 0.07),
  ('jengibre-molido', 'Jengibre molido', array['Jengibre en polvo'], 'cucharadita', null, null, 0.36, '100g', 335, 9.00, 57.50, 3.40, 4.20, 2.60, 14.10, 0.07),
  ('ajo-en-polvo', 'Ajo en polvo', array['Ajo molido', 'Ajo granulado'], 'cucharadita', null, null, 0.62, '100g', 331, 16.60, 63.40, 2.40, 0.70, 0.20, 9.00, 0.15),
  ('cayena', 'Cayena', array['Guindilla seca', 'Pimienta de cayena'], 'cucharadita', null, null, 0.36, '100g', 318, 12.00, 29.40, 10.30, 17.30, 3.30, 27.20, 0.08),
  ('azafran', 'Azafrán', '{}'::text[], 'g', null, null, 0.14, '100g', 310, 11.40, 61.50, 0, 5.90, 1.60, 3.90, 0.37),
  ('vinagre', 'Vinagre', array['Vinagre de vino'], 'ml', null, null, 1.01, '100ml', 19, 0, 0.30, 0, 0, 0, 0, 0.02),
  ('vinagre-balsamico', 'Vinagre balsámico', array['Vinagre de Módena'], 'ml', null, null, 1.06, '100ml', 88, 0.50, 17.00, 15.00, 0, 0, 0, 0.06),
  ('salsa-de-soja', 'Salsa de soja', array['Soja'], 'ml', null, null, 1.15, '100ml', 61, 9.30, 5.60, 0.50, 0.70, 0.10, 0.90, 15.80),
  ('mostaza', 'Mostaza', array['Mostaza de Dijon'], 'g', null, null, null, '100g', 144, 7.00, 4.00, 2.50, 10.50, 0.70, 3.00, 5.50),
  ('mayonesa', 'Mayonesa', array['Mahonesa'], 'g', null, null, 0.93, '100g', 685, 1.00, 1.50, 1.00, 75.00, 6.00, 0, 1.30),
  ('ketchup', 'Ketchup', '{}'::text[], 'g', null, null, 1.10, '100g', 112, 1.30, 25.80, 22.80, 0.10, 0, 0.30, 2.30),
  ('salsa-barbacoa', 'Salsa barbacoa', array['Barbacoa'], 'g', null, null, 1.10, '100g', 168, 0.80, 40.00, 33.00, 0.60, 0.10, 0.90, 2.00),
  ('salsa-pesto', 'Salsa pesto', array['Pesto'], 'g', null, null, null, '100g', 452, 5.00, 6.00, 4.00, 45.00, 6.00, 1.50, 2.50)
) as v(code, name, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis, kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
on conflict (code) do update set
  name = excluded.name, category = excluded.category, synonyms = excluded.synonyms, default_unit = excluded.default_unit,
  unit_weight_g = excluded.unit_weight_g, package_weight_g = excluded.package_weight_g, density_g_ml = excluded.density_g_ml, nutrition_basis = excluded.nutrition_basis,
  kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g,
  fat_g = excluded.fat_g, saturated_fat_g = excluded.saturated_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g;
