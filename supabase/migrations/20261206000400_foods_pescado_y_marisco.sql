-- Lista común de alimentos: bloque «Pescado y marisco» (34 alimentos).
-- Valores orientativos por 100 g de parte comestible, tal como se compra: en crudo lo
-- fresco y escurrido lo de lata. «Peso de 1 unidad» es el peso comestible medio (sin
-- hueso ni espinas); en las latas, el peso escurrido de una lata normal.
-- Se puede aplicar más de una vez: actualiza por código y no duplica.

insert into public.foods (code, name, category, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml,
  kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
select v.code, v.name, 'Pescado y marisco', v.synonyms, v.default_unit::public.measurement_unit, v.unit_weight_g::numeric, v.package_weight_g::numeric, v.density_g_ml::numeric,
  v.kcal, v.protein_g, v.carbs_g, v.sugars_g, v.fat_g, v.saturated_fat_g, v.fiber_g, v.salt_g
from (values
  ('salmon', 'Salmón', array['Salmón fresco', 'Lomos de salmón'], 'g', 125, null, null, 208, 20.40, 0, 0, 13.40, 3.10, 0, 0.15),
  ('salmon-ahumado', 'Salmón ahumado', '{}'::text[], 'g', null, null, null, 178, 22.00, 0, 0, 10.00, 2.00, 0, 3.00),
  ('merluza', 'Merluza', array['Lomos de merluza', 'Pescadilla'], 'g', 125, null, null, 75, 17.00, 0, 0, 0.80, 0.20, 0, 0.25),
  ('bacalao', 'Bacalao', array['Bacalao fresco', 'Lomos de bacalao'], 'g', 125, null, null, 82, 17.80, 0, 0, 0.70, 0.10, 0, 0.14),
  ('bacalao-desalado', 'Bacalao desalado', '{}'::text[], 'g', null, null, null, 80, 18.00, 0, 0, 0.60, 0.10, 0, 1.20),
  ('rape', 'Rape', '{}'::text[], 'g', null, null, null, 76, 14.50, 0, 0, 1.50, 0.30, 0, 0.05),
  ('lenguado', 'Lenguado', '{}'::text[], 'g', null, null, null, 79, 17.00, 0, 0, 1.20, 0.30, 0, 0.20),
  ('panga', 'Panga', '{}'::text[], 'g', 150, null, null, 83, 15.00, 0, 0, 2.50, 0.70, 0, 0.20),
  ('dorada', 'Dorada', '{}'::text[], 'unidad', 200, null, null, 121, 20.00, 0, 0, 4.50, 1.20, 0, 0.20),
  ('lubina', 'Lubina', '{}'::text[], 'unidad', 200, null, null, 97, 18.40, 0, 0, 2.00, 0.50, 0, 0.17),
  ('rodaballo', 'Rodaballo', '{}'::text[], 'g', null, null, null, 91, 16.00, 0, 0, 3.00, 0.80, 0, 0.30),
  ('trucha', 'Trucha', '{}'::text[], 'unidad', 200, null, null, 141, 20.80, 0, 0, 6.20, 1.80, 0, 0.13),
  ('emperador', 'Emperador', array['Pez espada'], 'g', 150, null, null, 144, 19.70, 0, 0, 6.70, 1.80, 0, 0.20),
  ('atun-fresco', 'Atún fresco', array['Atún rojo'], 'g', 150, null, null, 109, 24.40, 0, 0, 0.50, 0.20, 0, 0.11),
  ('bonito', 'Bonito', array['Bonito del norte fresco'], 'g', 150, null, null, 141, 24.00, 0, 0, 5.00, 1.50, 0, 0.10),
  ('caballa', 'Caballa', '{}'::text[], 'g', null, null, null, 205, 18.60, 0, 0, 13.90, 3.30, 0, 0.23),
  ('jurel', 'Jurel', array['Chicharro'], 'g', null, null, null, 117, 19.00, 0, 0, 4.50, 1.30, 0, 0.20),
  ('sardinas', 'Sardinas', array['Sardina', 'Sardinas frescas'], 'g', 50, null, null, 152, 20.00, 0, 0, 8.00, 2.50, 0, 0.25),
  ('boquerones', 'Boquerones', array['Boquerón', 'Anchoas frescas'], 'g', null, null, null, 130, 20.00, 0, 0, 5.50, 1.50, 0, 0.25),
  ('atun-en-lata', 'Atún en lata', array['Atún en aceite', 'Lata de atún', 'Atún en conserva'], 'lata', null, 52, null, 199, 25.00, 0, 0, 11.00, 2.00, 0, 1.00),
  ('atun-al-natural', 'Atún al natural', '{}'::text[], 'lata', null, 52, null, 109, 25.00, 0, 0, 1.00, 0.30, 0, 1.00),
  ('sardinas-en-lata', 'Sardinas en lata', array['Sardinillas', 'Sardinas en aceite'], 'lata', null, 85, null, 208, 24.00, 0, 0, 12.50, 2.50, 0, 1.00),
  ('anchoas-en-aceite', 'Anchoas en aceite', array['Anchoas'], 'lata', null, 30, null, 202, 28.00, 0, 0, 10.00, 2.00, 0, 12.00),
  ('mejillones-en-escabeche', 'Mejillones en escabeche', '{}'::text[], 'lata', null, 69, null, 179, 17.00, 3.00, 0.50, 11.00, 2.00, 0, 1.50),
  ('berberechos', 'Berberechos', array['Berberechos al natural'], 'lata', null, 63, null, 55, 11.00, 1.50, 0, 0.50, 0.10, 0, 1.80),
  ('gambas', 'Gambas', array['Gamba', 'Gambas peladas'], 'g', null, null, null, 85, 20.10, 0, 0, 0.50, 0.10, 0, 0.30),
  ('langostinos', 'Langostinos', array['Langostino'], 'g', null, null, null, 89, 20.00, 0, 0, 1.00, 0.20, 0, 0.60),
  ('mejillones', 'Mejillones', array['Mejillón'], 'g', null, null, null, 86, 11.90, 3.70, 0, 2.20, 0.40, 0, 0.72),
  ('almejas', 'Almejas', array['Almeja', 'Chirlas'], 'g', null, null, null, 86, 14.70, 3.00, 0, 1.00, 0.10, 0, 1.50),
  ('navajas', 'Navajas', array['Navaja'], 'g', null, null, null, 73, 14.00, 2.00, 0, 1.00, 0.20, 0, 1.00),
  ('calamares', 'Calamares', array['Calamar', 'Chipirones'], 'g', null, null, null, 92, 15.60, 3.10, 0, 1.40, 0.40, 0, 0.11),
  ('sepia', 'Sepia', array['Choco'], 'g', null, null, null, 79, 16.20, 0.80, 0, 0.70, 0.10, 0, 0.93),
  ('pulpo', 'Pulpo', '{}'::text[], 'g', null, null, null, 82, 14.90, 2.20, 0, 1.00, 0.20, 0, 0.58),
  ('surimi', 'Surimi', array['Palitos de cangrejo', 'Palitos de surimi'], 'g', 15, null, null, 104, 7.50, 14.00, 4.00, 2.00, 0.20, 0, 1.70)
) as v(code, name, synonyms, default_unit, unit_weight_g, package_weight_g, density_g_ml, kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, fiber_g, salt_g)
on conflict (code) do update set
  name = excluded.name, category = excluded.category, synonyms = excluded.synonyms, default_unit = excluded.default_unit,
  unit_weight_g = excluded.unit_weight_g, package_weight_g = excluded.package_weight_g, density_g_ml = excluded.density_g_ml,
  kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g,
  fat_g = excluded.fat_g, saturated_fat_g = excluded.saturated_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g;
