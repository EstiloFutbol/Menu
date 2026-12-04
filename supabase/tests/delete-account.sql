-- Borrar mi cuenta. Se ejecuta sobre una base de datos vacía con TODAS las migraciones.
-- * Quien está sola en su hogar: se borra el hogar con todo lo que tiene.
-- * Quien comparte hogar: los demás no pierden nada y el hogar sigue con otro responsable.
\set ON_ERROR_STOP on
grant usage on schema public to authenticated, anon;
grant all on all tables in schema public to authenticated;

alter table auth.users disable trigger before_auth_user_created_require_invite;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@prueba.es'),
  ('00000000-0000-0000-0000-00000000000b', 'beto@prueba.es'),
  ('00000000-0000-0000-0000-00000000000c', 'carla@prueba.es');
alter table auth.users enable trigger before_auth_user_created_require_invite;

-- Filas de cada tabla de datos que pertenecen a un hogar (directamente o por su fila madre).
create function public._rows_of(p_household uuid) returns bigint language sql as $$
  select (select count(*) from public.ingredients where household_id = p_household)
       + (select count(*) from public.recipes where household_id = p_household)
       + (select count(*) from public.recipe_ingredients ri join public.recipes r on r.id = ri.recipe_id where r.household_id = p_household)
       + (select count(*) from public.recipe_steps rs join public.recipes r on r.id = rs.recipe_id where r.household_id = p_household)
       + (select count(*) from public.menu_entries where household_id = p_household)
       + (select count(*) from public.menu_entry_recipes x join public.menu_entries e on e.id = x.menu_entry_id where e.household_id = p_household)
       + (select count(*) from public.menu_entry_products x join public.menu_entries e on e.id = x.menu_entry_id where e.household_id = p_household)
       + (select count(*) from public.pantry_items where household_id = p_household)
       + (select count(*) from public.shopping_lists where household_id = p_household)
       + (select count(*) from public.purchases where household_id = p_household)
       + (select count(*) from public.purchase_items x join public.purchases p on p.id = x.purchase_id where p.household_id = p_household)
       + (select count(*) from public.consumption_logs where household_id = p_household)
       + (select count(*) from public.consumption_ingredients x join public.consumption_logs l on l.id = x.consumption_log_id where l.household_id = p_household)
       + (select count(*) from public.receipt_aliases where household_id = p_household)
       + (select count(*) from public.household_settings where household_id = p_household)
       + (select count(*) from public.menu_day_notes where household_id = p_household)
       + (select count(*) from public.quick_list_items where household_id = p_household)
       + (select count(*) from public.household_members where household_id = p_household)
$$;
create table public._ids (name text primary key, id uuid, n bigint);
grant all on public._ids to authenticated;
insert into public._ids select 'hogar ' || u.email, h.id, null from auth.users u join public.households h on h.personal_for = u.id;

-- Carla, sola, usa todo: receta, menú, consumo, ticket (despensa y traducción), compra, lista y notas.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$
declare
  v_recipe uuid;
  v_entry uuid;
  v_product_row uuid;
  v_huevos uuid := (select id from public.ingredients where name = 'Huevos');
begin
  v_recipe := public.save_recipe(null, '{"name":"Tortilla","base_servings":2}',
    jsonb_build_array(jsonb_build_object('ingredient_id', v_huevos, 'name', 'Huevos', 'category', 'Huevos', 'quantity', 4, 'unit', 'unidad')), '["Batir"]');
  perform public.import_reviewed_receipt('Aldi', now(), 2.5,
    '[{"raw_name":"HUEVOS L 12","canonical_name":"Huevos","normalized_name":"huevos l 12","ingredient_id":null,"category":"Huevos","quantity":12,"unit":"unidad","total_price":2.5,"add_to_pantry":true}]');
  v_entry := public.save_menu_slot(current_date, 'comida', false,
    jsonb_build_array(jsonb_build_object('recipe_id', v_recipe, 'servings', 2)),
    jsonb_build_array(jsonb_build_object('ingredient_id', v_huevos, 'quantity', 2, 'unit', 'unidad')));
  select id into v_product_row from public.menu_entry_products where menu_entry_id = v_entry;
  perform public.complete_planned_product(v_product_row, 2, 'unidad');
  insert into public.shopping_lists (week_start) values (current_date);
  insert into public.quick_list_items (text) values ('Pan');
  insert into public.menu_day_notes (day, text) values (current_date, 'Pasta');
  insert into public.household_settings (default_servings, week_starts_on) values (2, 1);
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.consumption_logs) = 1, 'Carla no tiene consumo';
  assert (select count(*) from public.receipt_aliases) = 1, 'Carla no tiene traducción del ticket';
  assert (select count(*) from public.pantry_items where household_id = (select id from public._ids where name = 'hogar carla@prueba.es')) >= 1, 'Carla no tiene despensa';
end $$;

-- Ana invita a Beto a su hogar personal; los dos añaden una receta.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public._ids values ('codigo', null, null);
do $$ begin
  update public._ids set name = 'codigo:' || (public.create_app_invite('household')).code where name = 'codigo';
  perform public.save_recipe(null, '{"name":"Lentejas de Ana","base_servings":2}', '[]', '["Cocer"]');
end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  perform public.join_household((select substr(name, 8) from public._ids where name like 'codigo:%'));
  assert public.current_household_id() = (select id from public._ids where name = 'hogar ana@prueba.es'), 'Beto no está en el hogar de Ana';
  perform public.save_recipe(null, '{"name":"Arroz de Beto","base_servings":2}', '[]', '["Hervir"]');
end $$;
reset role;
update public._ids set n = public._rows_of(id) where name like 'hogar %';
do $$ begin
  assert (select n from public._ids where name = 'hogar carla@prueba.es') > 15, 'Carla tiene pocos datos para la prueba';
end $$;

-- 1. Sin sesión no se puede, y desde fuera (anon) ni siquiera se puede llamar.
set role anon;
do $$ begin
  perform public.delete_my_account();
  raise exception 'anon pudo borrar una cuenta';
exception when insufficient_privilege then null;
end $$;
reset role;
set role authenticated;
reset request.jwt.claim.sub;
do $$ begin
  perform public.delete_my_account();
  raise exception 'se pudo borrar sin sesión';
exception when raise_exception then
  if sqlerrm <> 'Authentication required' then raise; end if;
end $$;
reset role;

-- 2. Carla borra su cuenta: su hogar desaparece entero y nadie más pierde nada.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$
declare v_result jsonb := public.delete_my_account();
begin
  assert v_result = '{"deleted_households": 1, "kept_households": 0}'::jsonb, format('resultado de Carla: %s', v_result);
end $$;
reset role;
do $$
declare v_carla uuid := (select id from public._ids where name = 'hogar carla@prueba.es');
begin
  assert not exists (select 1 from auth.users where email = 'carla@prueba.es'), 'la cuenta de Carla sigue';
  assert not exists (select 1 from public.households where id = v_carla), 'el hogar de Carla sigue';
  assert public._rows_of(v_carla) = 0, 'quedan datos del hogar de Carla';
  assert not exists (select 1 from public.user_settings where user_id = '00000000-0000-0000-0000-00000000000c'), 'quedan las preferencias de Carla';
  assert public._rows_of((select id from public._ids where name = 'hogar ana@prueba.es')) = (select n from public._ids where name = 'hogar ana@prueba.es'), 'el hogar de Ana ha cambiado';
  assert public._rows_of((select id from public._ids where name = 'hogar beto@prueba.es')) = (select n from public._ids where name = 'hogar beto@prueba.es'), 'el hogar de Beto ha cambiado';
end $$;

-- 3. Ana borra su cuenta: su hogar (compartido con Beto) se queda para él, con todo.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
declare v_result jsonb := public.delete_my_account();
begin
  assert v_result = '{"deleted_households": 0, "kept_households": 1}'::jsonb, format('resultado de Ana: %s', v_result);
end $$;
reset role;
do $$
declare v_ana uuid := (select id from public._ids where name = 'hogar ana@prueba.es');
begin
  assert not exists (select 1 from auth.users where email = 'ana@prueba.es'), 'la cuenta de Ana sigue';
  assert (select personal_for from public.households where id = v_ana) is null, 'el hogar sigue marcado como personal de Ana';
  assert (select role from public.household_members where household_id = v_ana and user_id = '00000000-0000-0000-0000-00000000000b') = 'owner', 'Beto no es el responsable';
  -- Solo baja la fila de Ana en household_members; ningún dato.
  assert public._rows_of(v_ana) = (select n from public._ids where name = 'hogar ana@prueba.es') - 1, 'se han perdido datos del hogar compartido';
  assert (select user_id from public.recipes where name = 'Lentejas de Ana') is null, 'la receta de Ana sigue a su nombre';
  assert public._rows_of((select id from public._ids where name = 'hogar beto@prueba.es')) = (select n from public._ids where name = 'hogar beto@prueba.es'), 'el hogar personal de Beto ha cambiado';
end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  assert public.current_household_id() = (select id from public._ids where name = 'hogar ana@prueba.es'), 'Beto ya no ve el hogar';
  assert (select count(*) from public.recipes where name in ('Lentejas de Ana', 'Arroz de Beto')) = 2, 'Beto no ve las recetas del hogar';
  perform public.rename_household(public.current_household_id(), 'Casa de Beto');
end $$;
reset role;

select 'OK: borrar la cuenta borra lo que era solo suyo y no quita nada a los demás' as resultado;
