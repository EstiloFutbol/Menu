-- Lista común de alimentos: bloque «Lácteos y huevos» (29 alimentos).
-- Valores orientativos por 100 g, o por 100 ml en la leche y la nata (como en sus
-- etiquetas). «Peso de 1 unidad»: un huevo sin cáscara, un yogur, una loncha, una
-- cucharada de mantequilla…
-- Se puede aplicar más de una vez: actualiza por código y no duplica.

insert into public.foods (code, name, category, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis,
  kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
select v.code, v.name, 'Lácteos y huevos', v.synonyms, v.default_unit::public.measurement_unit, v.unit_weight_g::numeric, v.package_weight_g::numeric, v.density_g_ml::numeric, v.nutrition_basis,
  v.kcal, v.protein_g, v.carbs_g, v.sugars_g, v.fat_g, v.saturated_fat_g, v.fiber_g, v.salt_g
from (values
  ('huevos', 'Huevos', array['Huevo', 'Huevos camperos'], 'unidad', 55, null, null, '100g', 143, 12.60, 0.70, 0.40, 9.50, 3.10, 0, 0.36),
  ('claras-de-huevo', 'Claras de huevo', array['Claras', 'Claras pasteurizadas'], 'g', 33, null, null, '100g', 52, 10.90, 0.70, 0.70, 0.20, 0, 0, 0.41),
  ('leche', 'Leche', array['Leche semidesnatada'], 'l', null, null, 1.03, '100ml', 46, 3.10, 4.70, 4.70, 1.60, 1.00, 0, 0.13),
  ('leche-entera', 'Leche entera', '{}'::text[], 'l', null, null, 1.03, '100ml', 64, 3.10, 4.70, 4.70, 3.60, 2.40, 0, 0.13),
  ('leche-desnatada', 'Leche desnatada', '{}'::text[], 'l', null, null, 1.03, '100ml', 35, 3.20, 4.80, 4.80, 0.30, 0.20, 0, 0.13),
  ('leche-sin-lactosa', 'Leche sin lactosa', array['Leche semidesnatada sin lactosa'], 'l', null, null, 1.03, '100ml', 46, 3.20, 4.80, 4.80, 1.50, 1.00, 0, 0.13),
  ('leche-condensada', 'Leche condensada', '{}'::text[], 'g', null, null, null, '100g', 322, 7.50, 55.00, 55.00, 8.00, 5.00, 0, 0.25),
  ('nata-para-cocinar', 'Nata para cocinar', array['Nata líquida para cocinar'], 'ml', null, null, 1.00, '100ml', 190, 2.50, 3.50, 3.50, 18.00, 12.00, 0, 0.10),
  ('nata-para-montar', 'Nata para montar', array['Nata líquida para montar'], 'ml', null, null, 1.00, '100ml', 335, 2.00, 3.00, 3.00, 35.00, 23.00, 0, 0.08),
  ('mantequilla', 'Mantequilla', '{}'::text[], 'g', 10, null, null, '100g', 743, 0.70, 0.60, 0.60, 82.00, 52.00, 0, 0.05),
  ('margarina', 'Margarina', '{}'::text[], 'g', 10, null, null, '100g', 542, 0, 0.50, 0.50, 60.00, 20.00, 0, 0.50),
  ('yogur-natural', 'Yogur natural', array['Yogures naturales', 'Yogur'], 'unidad', 125, null, null, '100g', 62, 3.50, 4.70, 4.70, 3.20, 2.10, 0, 0.13),
  ('yogur-natural-azucarado', 'Yogur natural azucarado', '{}'::text[], 'unidad', 125, null, null, '100g', 88, 3.20, 13.00, 13.00, 2.60, 1.70, 0, 0.12),
  ('yogur-desnatado', 'Yogur desnatado', array['Yogur natural desnatado', 'Yogur 0%'], 'unidad', 125, null, null, '100g', 40, 4.30, 5.50, 5.50, 0.10, 0.10, 0, 0.14),
  ('yogur-griego', 'Yogur griego', array['Yogur estilo griego'], 'unidad', 125, null, null, '100g', 131, 3.50, 4.50, 4.50, 11.00, 7.00, 0, 0.12),
  ('kefir', 'Kéfir', '{}'::text[], 'g', null, null, null, '100g', 56, 3.30, 4.00, 4.00, 3.00, 2.00, 0, 0.10),
  ('queso-fresco', 'Queso fresco', array['Queso de Burgos'], 'g', 250, null, null, '100g', 177, 12.00, 3.00, 3.00, 13.00, 9.00, 0, 1.00),
  ('queso-fresco-batido', 'Queso fresco batido', array['Queso batido'], 'g', null, null, null, '100g', 47, 8.00, 3.50, 3.50, 0.10, 0.10, 0, 0.10),
  ('requeson', 'Requesón', array['Queso cottage'], 'g', null, null, null, '100g', 98, 11.00, 3.50, 3.50, 4.50, 3.00, 0, 0.60),
  ('queso-de-untar', 'Queso de untar', array['Queso crema'], 'g', null, null, null, '100g', 247, 6.00, 4.00, 4.00, 23.00, 15.00, 0, 0.80),
  ('mozzarella', 'Mozzarella', array['Mozzarella fresca', 'Queso mozzarella'], 'g', 125, null, null, '100g', 247, 18.00, 1.00, 1.00, 19.00, 13.00, 0, 0.50),
  ('queso-tierno', 'Queso tierno', '{}'::text[], 'g', null, null, null, '100g', 326, 22.00, 1.00, 1.00, 26.00, 17.00, 0, 1.50),
  ('queso-semicurado', 'Queso semicurado', '{}'::text[], 'g', null, null, null, '100g', 372, 25.00, 0.50, 0.50, 30.00, 19.00, 0, 1.60),
  ('queso-curado', 'Queso curado', array['Queso manchego', 'Manchego'], 'g', null, null, null, '100g', 407, 27.00, 0.50, 0.50, 33.00, 21.00, 0, 1.80),
  ('queso-en-lonchas', 'Queso en lonchas', array['Lonchas de queso', 'Queso gouda', 'Queso edam'], 'g', 20, null, null, '100g', 345, 25.00, 0.50, 0.50, 27.00, 18.00, 0, 1.80),
  ('queso-rallado', 'Queso rallado', '{}'::text[], 'g', null, null, null, '100g', 378, 26.00, 1.00, 0.50, 30.00, 19.00, 0, 1.80),
  ('queso-parmesano', 'Queso parmesano', array['Parmesano', 'Grana Padano'], 'g', null, null, null, '100g', 393, 33.00, 0, 0, 29.00, 19.00, 0, 1.60),
  ('queso-de-cabra', 'Queso de cabra', array['Rulo de cabra'], 'g', null, null, null, '100g', 301, 18.00, 1.00, 1.00, 25.00, 17.00, 0, 1.50),
  ('queso-azul', 'Queso azul', array['Roquefort', 'Gorgonzola'], 'g', null, null, null, '100g', 347, 21.00, 0.50, 0.50, 29.00, 19.00, 0, 3.00)
) as v(code, name, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, nutrition_basis, kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
on conflict (code) do update set
  name = excluded.name, category = excluded.category, synonyms = excluded.synonyms, default_unit = excluded.default_unit,
  unit_weight_g = excluded.unit_weight_g, package_weight_g = excluded.package_weight_g, density_g_ml = excluded.density_g_ml, nutrition_basis = excluded.nutrition_basis,
  kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g,
  fat_g = excluded.fat_g, saturated_fat_g = excluded.saturated_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g;
