-- Lista común de alimentos: bloque «Congelados» (12 alimentos).
-- Valores orientativos por 100 g, tal como salen del congelador (sin cocinar).
-- «Peso de 1 unidad»: una croqueta, una varita, un nugget, una pizza…
-- Se puede aplicar más de una vez: actualiza por código y no duplica.

insert into public.foods (code, name, category, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis,
  kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
select v.code, v.name, 'Congelados', v.synonyms, v.default_unit::public.measurement_unit, v.unit_weight_g::numeric, v.package_weight_g::numeric, v.density_g_ml::numeric, v.nutrition_basis,
  v.kcal, v.protein_g, v.carbs_g, v.sugars_g, v.fat_g, v.saturated_fat_g, v.fiber_g, v.salt_g
from (values
  ('guisantes-congelados', 'Guisantes congelados', '{}'::text[], 'g', null, null, null, '100g', 77, 5.20, 9.10, 5.00, 0.40, 0.10, 4.50, 0.27),
  ('verduras-congeladas', 'Verduras congeladas', array['Menestra', 'Menestra de verduras', 'Verduras para salteado'], 'g', null, null, null, '100g', 45, 2.50, 6.00, 3.00, 0.40, 0.10, 3.50, 0.10),
  ('espinacas-congeladas', 'Espinacas congeladas', '{}'::text[], 'g', null, null, null, '100g', 25, 3.00, 1.20, 0.50, 0.50, 0.10, 2.90, 0.20),
  ('judias-verdes-congeladas', 'Judías verdes congeladas', '{}'::text[], 'g', null, null, null, '100g', 30, 1.80, 4.00, 2.00, 0.20, 0, 3.00, 0.01),
  ('brocoli-congelado', 'Brócoli congelado', '{}'::text[], 'g', null, null, null, '100g', 28, 2.80, 2.50, 1.50, 0.30, 0.10, 3.00, 0.06),
  ('frutos-rojos-congelados', 'Frutos rojos congelados', array['Frutas del bosque congeladas'], 'g', null, null, null, '100g', 45, 1.00, 7.00, 6.00, 0.40, 0, 4.50, 0),
  ('patatas-prefritas', 'Patatas prefritas congeladas', array['Patatas prefritas', 'Patatas para freír congeladas'], 'g', null, null, null, '100g', 152, 2.50, 23.00, 0.50, 5.00, 0.50, 2.50, 0.10),
  ('croquetas', 'Croquetas congeladas', array['Croquetas'], 'unidad', 30, null, null, '100g', 223, 6.00, 22.00, 2.00, 12.00, 3.00, 1.50, 1.20),
  ('varitas-de-merluza', 'Varitas de merluza', array['Palitos de pescado', 'Varitas de pescado'], 'unidad', 25, null, null, '100g', 203, 12.00, 18.00, 1.50, 9.00, 1.00, 1.00, 0.80),
  ('nuggets-de-pollo', 'Nuggets de pollo', array['Nuggets'], 'unidad', 18, null, null, '100g', 261, 15.00, 16.00, 1.00, 15.00, 2.50, 1.00, 1.20),
  ('pizza-congelada', 'Pizza congelada', array['Pizza'], 'unidad', 350, null, null, '100g', 242, 10.00, 28.00, 3.00, 9.50, 4.00, 2.00, 1.20),
  ('helado', 'Helado', array['Helado de vainilla'], 'g', null, null, null, '100g', 201, 3.50, 24.00, 21.00, 10.00, 6.50, 0.50, 0.15)
) as v(code, name, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis, kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
on conflict (code) do update set
  name = excluded.name, category = excluded.category, synonyms = excluded.synonyms, default_unit = excluded.default_unit,
  unit_weight_g = excluded.unit_weight_g, package_weight_g = excluded.package_weight_g, density_g_ml = excluded.density_g_ml, nutrition_basis = excluded.nutrition_basis,
  kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g,
  fat_g = excluded.fat_g, saturated_fat_g = excluded.saturated_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g;
