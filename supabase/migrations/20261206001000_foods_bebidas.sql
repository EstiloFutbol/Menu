-- Lista común de alimentos: bloque «Bebidas» (22 alimentos).
-- Valores orientativos por 100 ml, como en sus etiquetas. «Peso de 1 unidad»: una
-- lata o un botellín, para poder calcular. Las calorías de las bebidas con alcohol
-- incluyen las del alcohol.
-- Se puede aplicar más de una vez: actualiza por código y no duplica.

insert into public.foods (code, name, category, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis,
  kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
select v.code, v.name, 'Bebidas', v.synonyms, v.default_unit::public.measurement_unit, v.unit_weight_g::numeric, v.package_weight_g::numeric, v.density_g_ml::numeric, v.nutrition_basis,
  v.kcal, v.protein_g, v.carbs_g, v.sugars_g, v.fat_g, v.saturated_fat_g, v.fiber_g, v.salt_g
from (values
  ('agua', 'Agua', array['Agua mineral'], 'l', null, null, 1.00, '100ml', 0, 0, 0, 0, 0, 0, 0, 0),
  ('agua-con-gas', 'Agua con gas', array['Soda'], 'l', null, null, 1.00, '100ml', 0, 0, 0, 0, 0, 0, 0, 0.05),
  ('bebida-vegetal', 'Bebida vegetal', array['Bebida de avena', 'Leche de avena'], 'l', null, null, 1.03, '100ml', 45, 0.80, 7.00, 4.00, 1.50, 0.20, 0.80, 0.10),
  ('bebida-de-soja', 'Bebida de soja', array['Leche de soja'], 'l', null, null, 1.03, '100ml', 39, 3.30, 2.50, 2.50, 1.80, 0.30, 0.50, 0.10),
  ('bebida-de-almendras', 'Bebida de almendras', array['Leche de almendras'], 'l', null, null, 1.03, '100ml', 24, 0.50, 3.00, 3.00, 1.10, 0.10, 0.30, 0.10),
  ('bebida-de-arroz', 'Bebida de arroz', array['Leche de arroz'], 'l', null, null, 1.03, '100ml', 50, 0.10, 10.00, 4.00, 1.00, 0.10, 0.10, 0.10),
  ('zumo-de-naranja', 'Zumo de naranja', '{}'::text[], 'l', null, null, 1.04, '100ml', 43, 0.70, 9.50, 9.00, 0.20, 0, 0.30, 0),
  ('zumo-de-manzana', 'Zumo de manzana', '{}'::text[], 'l', null, null, 1.04, '100ml', 46, 0.10, 11.00, 10.00, 0.10, 0, 0.20, 0),
  ('horchata', 'Horchata', '{}'::text[], 'l', null, null, 1.04, '100ml', 72, 0.50, 13.00, 11.00, 2.00, 0.30, 0.10, 0.05),
  ('gazpacho', 'Gazpacho', '{}'::text[], 'l', null, null, 1.00, '100ml', 45, 0.80, 3.50, 3.00, 3.00, 0.40, 0.80, 0.70),
  ('refresco-de-cola', 'Refresco de cola', array['Cola'], 'unidad', 345, null, 1.04, '100ml', 42, 0, 10.60, 10.60, 0, 0, 0, 0.01),
  ('refresco-de-cola-sin-azucar', 'Refresco de cola sin azúcar', array['Cola zero', 'Cola light'], 'unidad', 333, null, 1.00, '100ml', 0.30, 0, 0, 0, 0, 0, 0, 0.02),
  ('refresco-de-naranja', 'Refresco de naranja', '{}'::text[], 'unidad', 343, null, 1.04, '100ml', 40, 0, 9.50, 9.50, 0, 0, 0, 0.02),
  ('refresco-de-limon', 'Refresco de limón', '{}'::text[], 'unidad', 343, null, 1.04, '100ml', 40, 0, 9.50, 9.50, 0, 0, 0, 0.02),
  ('tonica', 'Tónica', array['Agua tónica'], 'unidad', 206, null, 1.03, '100ml', 34, 0, 8.40, 8.40, 0, 0, 0, 0.03),
  ('cerveza', 'Cerveza', array['Caña', 'Lata de cerveza'], 'unidad', 333, null, 1.01, '100ml', 43, 0.50, 3.50, 0.20, 0, 0, 0, 0.01),
  ('cerveza-sin-alcohol', 'Cerveza sin alcohol', array['Cerveza 0,0'], 'unidad', 333, null, 1.01, '100ml', 21, 0.30, 4.50, 2.50, 0, 0, 0, 0.01),
  ('vino-tinto', 'Vino tinto', '{}'::text[], 'ml', null, null, 0.99, '100ml', 85, 0.10, 2.60, 0.60, 0, 0, 0, 0.01),
  ('vino-blanco', 'Vino blanco', '{}'::text[], 'ml', null, null, 0.99, '100ml', 82, 0.10, 2.60, 1.00, 0, 0, 0, 0.01),
  ('vino-rosado', 'Vino rosado', '{}'::text[], 'ml', null, null, 0.99, '100ml', 80, 0.10, 2.50, 1.00, 0, 0, 0, 0.01),
  ('cava', 'Cava', array['Champán'], 'ml', null, null, 0.99, '100ml', 76, 0.20, 1.50, 1.00, 0, 0, 0, 0.01),
  ('brandy', 'Brandy', array['Coñac'], 'ml', null, null, 0.95, '100ml', 231, 0, 0, 0, 0, 0, 0, 0)
) as v(code, name, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis, kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
on conflict (code) do update set
  name = excluded.name, category = excluded.category, synonyms = excluded.synonyms, default_unit = excluded.default_unit,
  unit_weight_g = excluded.unit_weight_g, package_weight_g = excluded.package_weight_g, density_g_ml = excluded.density_g_ml, nutrition_basis = excluded.nutrition_basis,
  kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g,
  fat_g = excluded.fat_g, saturated_fat_g = excluded.saturated_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g;
