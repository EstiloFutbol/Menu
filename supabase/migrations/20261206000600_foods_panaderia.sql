-- Lista común de alimentos: bloque «Panadería» (16 alimentos).
-- Valores orientativos por 100 g. «Peso de 1 unidad»: una barra, una rebanada de pan
-- de molde, una tortilla, una oblea…; «peso del envase»: el paquete normal.
-- Se puede aplicar más de una vez: actualiza por código y no duplica.

insert into public.foods (code, name, category, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis,
  kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
select v.code, v.name, 'Panadería', v.synonyms, v.default_unit::public.measurement_unit, v.unit_weight_g::numeric, v.package_weight_g::numeric, v.density_g_ml::numeric, v.nutrition_basis,
  v.kcal, v.protein_g, v.carbs_g, v.sugars_g, v.fat_g, v.saturated_fat_g, v.fiber_g, v.salt_g
from (values
  ('pan', 'Pan', array['Barra de pan', 'Pan blanco', 'Baguette'], 'unidad', 250, null, null, '100g', 262, 8.50, 52.00, 2.50, 1.60, 0.30, 3.00, 1.30),
  ('pan-integral', 'Pan integral', array['Barra integral'], 'unidad', 250, null, null, '100g', 243, 9.50, 41.00, 3.00, 3.00, 0.50, 7.00, 1.10),
  ('pan-de-molde', 'Pan de molde', array['Pan de molde blanco'], 'paquete', 28, 450, null, '100g', 260, 8.50, 46.00, 5.00, 4.00, 0.50, 3.00, 1.10),
  ('pan-de-molde-integral', 'Pan de molde integral', '{}'::text[], 'paquete', 28, 450, null, '100g', 246, 10.00, 39.00, 4.00, 4.00, 0.50, 7.00, 1.00),
  ('pan-rallado', 'Pan rallado', '{}'::text[], 'g', null, null, null, '100g', 362, 11.00, 72.00, 4.00, 2.50, 0.50, 4.00, 1.40),
  ('pan-tostado', 'Pan tostado', array['Tostadas', 'Biscotes'], 'g', 9, null, null, '100g', 399, 12.00, 72.00, 5.00, 6.00, 1.00, 4.50, 1.20),
  ('picos', 'Picos', array['Picos de pan', 'Regañás'], 'g', null, null, null, '100g', 416, 11.00, 70.00, 2.00, 9.50, 1.50, 3.50, 1.80),
  ('pan-de-hamburguesa', 'Pan de hamburguesa', array['Panecillos de hamburguesa'], 'unidad', 60, null, null, '100g', 274, 9.00, 48.00, 6.00, 4.50, 0.80, 2.50, 1.10),
  ('pan-de-perrito', 'Pan de perrito', array['Panecillos de perrito'], 'unidad', 55, null, null, '100g', 274, 9.00, 48.00, 6.00, 4.50, 0.80, 2.50, 1.10),
  ('pan-de-pita', 'Pan de pita', array['Pita'], 'unidad', 70, null, null, '100g', 271, 9.00, 55.00, 1.50, 1.20, 0.20, 2.20, 1.10),
  ('tortillas-de-trigo', 'Tortillas de trigo', array['Tortillas mexicanas', 'Wraps'], 'paquete', 40, 320, null, '100g', 307, 8.50, 50.00, 2.50, 7.50, 3.00, 3.00, 1.30),
  ('cruasan', 'Cruasán', array['Croissant', 'Cruasanes'], 'unidad', 50, null, null, '100g', 406, 8.00, 45.00, 10.00, 21.00, 12.00, 2.50, 1.00),
  ('magdalenas', 'Magdalenas', array['Magdalena'], 'unidad', 30, null, null, '100g', 441, 6.00, 52.00, 28.00, 23.00, 3.00, 1.20, 0.60),
  ('masa-de-pizza', 'Masa de pizza', array['Masa de pizza fresca'], 'paquete', null, 260, null, '100g', 287, 7.00, 48.00, 2.50, 7.00, 3.00, 2.00, 1.30),
  ('masa-de-hojaldre', 'Masa de hojaldre', array['Hojaldre'], 'paquete', null, 230, null, '100g', 398, 5.50, 37.00, 1.50, 25.00, 12.00, 1.50, 1.00),
  ('obleas-para-empanadillas', 'Obleas para empanadillas', array['Masa de empanadillas'], 'paquete', 16, 330, null, '100g', 289, 8.00, 52.00, 1.50, 5.00, 2.00, 2.00, 1.20)
) as v(code, name, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis, kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
on conflict (code) do update set
  name = excluded.name, category = excluded.category, synonyms = excluded.synonyms, default_unit = excluded.default_unit,
  unit_weight_g = excluded.unit_weight_g, package_weight_g = excluded.package_weight_g, density_g_ml = excluded.density_g_ml, nutrition_basis = excluded.nutrition_basis,
  kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g,
  fat_g = excluded.fat_g, saturated_fat_g = excluded.saturated_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g;
