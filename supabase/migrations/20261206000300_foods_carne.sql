-- Lista común de alimentos: bloque «Carne» (43 alimentos).
-- Valores orientativos por 100 g de parte comestible, tal como se compra: en crudo lo
-- fresco y escurrido lo de lata. «Peso de 1 unidad» es el peso comestible medio (sin
-- hueso ni espinas); en las latas, el peso escurrido de una lata normal.
-- Se puede aplicar más de una vez: actualiza por código y no duplica.

insert into public.foods (code, name, category, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml,
  kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
select v.code, v.name, 'Carne', v.synonyms, v.default_unit::public.measurement_unit, v.unit_weight_g::numeric, v.package_weight_g::numeric, v.density_g_ml::numeric,
  v.kcal, v.protein_g, v.carbs_g, v.sugars_g, v.fat_g, v.saturated_fat_g, v.fiber_g, v.salt_g
from (values
  ('pechuga-de-pollo', 'Pechuga de pollo', array['Pechugas de pollo', 'Filetes de pollo', 'Pollo fileteado'], 'g', 200, null, null, 110, 23.10, 0, 0, 1.20, 0.30, 0, 0.11),
  ('muslos-de-pollo', 'Muslos de pollo', array['Muslo de pollo', 'Jamoncitos de pollo'], 'g', 100, null, null, 161, 18.10, 0, 0, 9.20, 2.60, 0, 0.20),
  ('contramuslos-de-pollo', 'Contramuslos de pollo', array['Contramuslo de pollo'], 'g', 90, null, null, 121, 19.70, 0, 0, 4.10, 1.00, 0, 0.24),
  ('alitas-de-pollo', 'Alitas de pollo', array['Alas de pollo', 'Alitas'], 'g', 30, null, null, 191, 17.50, 0, 0, 12.90, 3.60, 0, 0.18),
  ('pollo-entero', 'Pollo entero', array['Pollo'], 'g', null, null, null, 215, 18.60, 0, 0, 15.10, 4.30, 0, 0.18),
  ('pechuga-de-pavo', 'Pechuga de pavo', array['Filetes de pavo'], 'g', 200, null, null, 114, 23.70, 0, 0, 1.50, 0.40, 0, 0.28),
  ('pavo-en-lonchas', 'Pavo en lonchas', array['Fiambre de pavo', 'Pechuga de pavo en lonchas'], 'g', 10, null, null, 103, 18.00, 2.00, 1.50, 2.00, 0.60, 0, 1.90),
  ('carne-picada-de-ternera', 'Carne picada de ternera', array['Picada de ternera', 'Carne picada de vacuno'], 'g', null, null, null, 184, 19.00, 0, 0, 12.00, 5.00, 0, 0.15),
  ('carne-picada-mixta', 'Carne picada mixta', array['Picada mixta', 'Carne picada'], 'g', null, null, null, 239, 17.00, 0, 0, 19.00, 7.50, 0, 0.15),
  ('carne-picada-de-cerdo', 'Carne picada de cerdo', array['Picada de cerdo'], 'g', null, null, null, 263, 16.90, 0, 0, 21.20, 7.90, 0, 0.14),
  ('hamburguesas-de-ternera', 'Hamburguesas de ternera', array['Hamburguesa de ternera', 'Hamburguesas'], 'unidad', 110, null, null, 210, 16.00, 2.50, 0.50, 15.00, 6.50, 0.50, 1.40),
  ('filetes-de-ternera', 'Filetes de ternera', array['Filete de ternera', 'Ternera en filetes', 'Ternera'], 'g', 150, null, null, 120, 21.00, 0, 0, 4.00, 1.60, 0, 0.15),
  ('ternera-para-guisar', 'Ternera para guisar', array['Carne para guisar', 'Morcillo', 'Aguja de ternera'], 'g', null, null, null, 147, 20.00, 0, 0, 7.50, 3.00, 0, 0.15),
  ('solomillo-de-ternera', 'Solomillo de ternera', '{}'::text[], 'g', 180, null, null, 129, 21.00, 0, 0, 5.00, 2.00, 0, 0.13),
  ('entrecot-de-ternera', 'Entrecot de ternera', array['Entrecot', 'Chuletón'], 'g', 300, null, null, 188, 20.00, 0, 0, 12.00, 5.00, 0, 0.13),
  ('higado-de-ternera', 'Hígado de ternera', array['Hígado'], 'g', 150, null, null, 135, 20.40, 3.90, 0, 3.60, 1.20, 0, 0.17),
  ('lomo-de-cerdo', 'Lomo de cerdo', array['Cinta de lomo', 'Filetes de lomo', 'Lomo fresco'], 'g', 100, null, null, 143, 21.40, 0, 0, 5.70, 2.00, 0, 0.13),
  ('solomillo-de-cerdo', 'Solomillo de cerdo', '{}'::text[], 'g', 400, null, null, 120, 20.60, 0, 0, 3.50, 1.20, 0, 0.13),
  ('chuletas-de-cerdo', 'Chuletas de cerdo', array['Chuleta de cerdo'], 'g', 150, null, null, 172, 20.00, 0, 0, 10.20, 3.50, 0, 0.14),
  ('costillas-de-cerdo', 'Costillas de cerdo', array['Costilla de cerdo', 'Costillar'], 'g', null, null, null, 277, 15.50, 0, 0, 23.40, 7.50, 0, 0.20),
  ('carrilleras-de-cerdo', 'Carrilleras de cerdo', array['Carrilleras', 'Carrillada'], 'g', null, null, null, 161, 19.00, 0, 0, 9.50, 3.50, 0, 0.20),
  ('secreto-iberico', 'Secreto ibérico', array['Secreto', 'Presa ibérica'], 'g', null, null, null, 303, 15.00, 0, 0, 27.00, 9.50, 0, 0.15),
  ('panceta', 'Panceta', array['Panceta fresca', 'Tocino'], 'g', null, null, null, 518, 9.30, 0, 0, 53.00, 19.30, 0, 0.08),
  ('bacon', 'Bacon', array['Beicon', 'Bacon en tiras', 'Bacon ahumado'], 'g', null, null, null, 296, 15.00, 0.50, 0.50, 26.00, 10.00, 0, 2.50),
  ('conejo', 'Conejo', '{}'::text[], 'g', null, null, null, 136, 20.00, 0, 0, 5.60, 1.70, 0, 0.10),
  ('cordero', 'Cordero', array['Pierna de cordero', 'Paletilla de cordero'], 'g', null, null, null, 202, 18.00, 0, 0, 14.50, 6.50, 0, 0.15),
  ('chuletillas-de-cordero', 'Chuletillas de cordero', array['Chuletas de cordero'], 'g', 40, null, null, 230, 17.00, 0, 0, 18.00, 8.00, 0, 0.15),
  ('magret-de-pato', 'Magret de pato', array['Pato'], 'g', 300, null, null, 197, 19.00, 0, 0, 13.50, 4.50, 0, 0.20),
  ('jamon-serrano', 'Jamón serrano', array['Jamón', 'Jamón curado'], 'g', null, null, null, 241, 31.00, 0, 0, 13.00, 4.50, 0, 4.50),
  ('jamon-iberico', 'Jamón ibérico', '{}'::text[], 'g', null, null, null, 372, 30.00, 0, 0, 28.00, 9.50, 0, 4.00),
  ('jamon-cocido', 'Jamón cocido', array['Jamón york', 'Jamón de york'], 'g', 15, null, null, 107, 19.00, 1.00, 1.00, 3.00, 1.00, 0, 2.00),
  ('lomo-embuchado', 'Lomo embuchado', array['Lomo curado'], 'g', null, null, null, 250, 40.00, 1.00, 0.50, 9.50, 3.50, 0, 4.00),
  ('cecina', 'Cecina', '{}'::text[], 'g', null, null, null, 244, 38.00, 0.50, 0, 10.00, 4.00, 0, 4.50),
  ('chorizo', 'Chorizo', array['Chorizo curado'], 'g', null, null, null, 453, 24.00, 1.50, 1.00, 39.00, 14.00, 0, 3.80),
  ('chorizo-fresco', 'Chorizo fresco', array['Chorizo para cocinar'], 'unidad', 60, null, null, 304, 16.00, 1.50, 0.50, 26.00, 10.00, 0, 2.00),
  ('salchichon', 'Salchichón', '{}'::text[], 'g', null, null, null, 432, 25.00, 2.00, 1.00, 36.00, 13.00, 0, 4.00),
  ('fuet', 'Fuet', '{}'::text[], 'g', null, null, null, 467, 27.00, 2.00, 1.00, 39.00, 15.00, 0, 4.20),
  ('sobrasada', 'Sobrasada', '{}'::text[], 'g', null, null, null, 471, 15.00, 1.50, 1.00, 45.00, 16.00, 0, 2.50),
  ('mortadela', 'Mortadela', '{}'::text[], 'g', null, null, null, 307, 14.00, 2.00, 1.00, 27.00, 10.00, 0, 2.00),
  ('morcilla', 'Morcilla', array['Morcilla de Burgos'], 'g', null, null, null, 264, 10.00, 20.00, 0.50, 16.00, 6.00, 1.00, 1.60),
  ('salchichas', 'Salchichas', array['Salchicha', 'Salchichas frescas'], 'unidad', 50, null, null, 262, 14.00, 2.00, 0.50, 22.00, 8.00, 0, 1.80),
  ('salchichas-frankfurt', 'Salchichas tipo Frankfurt', array['Salchichas Frankfurt', 'Frankfurt'], 'unidad', 45, null, null, 253, 12.00, 3.00, 1.50, 21.50, 8.00, 0, 2.00),
  ('butifarra', 'Butifarra', '{}'::text[], 'g', null, null, null, 280, 15.00, 1.00, 0.50, 24.00, 9.00, 0, 1.80)
) as v(code, name, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
on conflict (code) do update set
  name = excluded.name, category = excluded.category, synonyms = excluded.synonyms, default_unit = excluded.default_unit,
  unit_weight_g = excluded.unit_weight_g, package_weight_g = excluded.package_weight_g, density_g_ml = excluded.density_g_ml,
  kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g,
  fat_g = excluded.fat_g, saturated_fat_g = excluded.saturated_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g;
