-- Catálogo de alimentos (lista común). Se ejecuta sobre una base de datos vacía con
-- TODAS las migraciones. Permisos como en Supabase: authenticated puede todo en las
-- tablas y lo que limita es la seguridad por filas (RLS).
\set ON_ERROR_STOP on
grant usage on schema public to authenticated, anon;
grant all on all tables in schema public to authenticated;

alter table auth.users disable trigger before_auth_user_created_require_invite;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'fran@prueba.es'),
  ('00000000-0000-0000-0000-0000000000f2', 'gema@prueba.es');
alter table auth.users enable trigger before_auth_user_created_require_invite;

-- 0. Los datos de la lista están bien (como superusuario).
do $$ begin
  if (select count(*) from public.foods) < 90 then raise exception 'faltan alimentos en la lista'; end if;
  if exists (select 1 from public.foods where kcal is null or protein_g is null or carbs_g is null or sugars_g is null
      or fat_g is null or saturated_fat_g is null or fiber_g is null or salt_g is null) then
    raise exception 'hay alimentos sin nutrientes';
  end if;
  if exists (select 1 from public.foods where default_unit = 'unidad' and unit_weight_g is null) then
    raise exception 'hay alimentos por unidades sin peso de una unidad';
  end if;
  -- Ningún sinónimo es el nombre o sinónimo de otro alimento.
  if exists (
    select 1 from (
      select f.id, public.normalize_receipt_name(n) as k from public.foods f, unnest(f.synonyms || f.name) n
    ) t group by k having count(distinct id) > 1
  ) then raise exception 'hay sinónimos repetidos entre alimentos'; end if;
  -- Los productos básicos de las categorías que ya están en la lista están con el mismo
  -- nombre, la misma categoría y la misma unidad.
  if exists (
    select 1 from public.basic_ingredient_catalog() b
    where b.category in (select category from public.foods)
      and not exists (select 1 from public.foods f where f.name = b.name and f.category = b.category and f.default_unit = b.default_unit)
  ) then raise exception 'falta algún producto básico en la lista: %', (
    select string_agg(b.name, ', ') from public.basic_ingredient_catalog() b
    where b.category in (select category from public.foods)
      and not exists (select 1 from public.foods f where f.name = b.name and f.category = b.category and f.default_unit = b.default_unit));
  end if;
  if (select count(distinct category) from public.foods) < 3 then raise exception 'faltan categorías en la lista'; end if;
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
do $$
declare
  v_mango uuid := (select id from public.foods where code = 'mango');
  v_first public.ingredients;
  v_second public.ingredients;
  v_row public.ingredients;
begin
  -- 1. Se puede leer la lista, pero no cambiarla.
  if (select count(*) from public.foods) < 90 then raise exception 'no se puede leer la lista'; end if;
  begin
    insert into public.foods (code, name, category, default_unit) values ('inventado', 'Inventado', 'Otros', 'g');
    raise exception 'se pudo añadir un alimento a la lista';
  exception when insufficient_privilege then null;
  end;
  update public.foods set kcal = 0 where code = 'mango';
  if (select kcal from public.foods where code = 'mango') = 0 then raise exception 'se pudo cambiar un alimento de la lista'; end if;
  delete from public.foods where code = 'mango';
  if not exists (select 1 from public.foods where code = 'mango') then raise exception 'se pudo borrar un alimento de la lista'; end if;

  -- 2. Los productos básicos de una cuenta nueva quedan enlazados a la lista.
  if (select f.code from public.ingredients i join public.foods f on f.id = i.food_id where i.name = 'Tomate') is distinct from 'tomate' then
    raise exception 'el tomate básico no quedó enlazado';
  end if;
  -- Y los que ya tiene no se ofrecen otra vez.
  if exists (select 1 from public.available_foods where code = 'tomate') then raise exception 'se ofrece un alimento que ya está en el hogar'; end if;
  if not exists (select 1 from public.available_foods where code = 'mango') then raise exception 'no se ofrece el mango'; end if;

  -- 3. Usar un alimento de la lista lo añade una sola vez.
  v_first := public.use_food(v_mango);
  v_second := public.use_food(v_mango);
  if v_first.id is distinct from v_second.id then raise exception 'usar dos veces creó dos productos'; end if;
  if v_first.name <> 'Mango' or v_first.category <> 'Fruta y verdura' or v_first.default_unit <> 'unidad' or v_first.food_id <> v_mango then
    raise exception 'el mango se creó mal: %', row_to_json(v_first);
  end if;
  if (select count(*) from public.ingredients where food_id = v_mango) <> 1 then raise exception 'hay mangos repetidos'; end if;
  if exists (select 1 from public.available_foods where code = 'mango') then raise exception 'se sigue ofreciendo el mango'; end if;

  -- 4. Crear un producto con el nombre (o un sinónimo) de un alimento lo enlaza y le pone su categoría.
  insert into public.ingredients (name, category) values ('clementinas', 'Otros') returning * into v_row;
  if v_row.food_id is distinct from (select id from public.foods where code = 'mandarina') or v_row.category <> 'Fruta y verdura' or v_row.default_unit <> 'unidad' then
    raise exception 'las clementinas no se enlazaron: %', row_to_json(v_row);
  end if;
  if v_row.name <> 'clementinas' then raise exception 'se cambió el nombre del producto'; end if;
  -- La categoría que elige la persona se respeta.
  insert into public.ingredients (name, category) values ('Moras', 'Congelados') returning * into v_row;
  if v_row.food_id is null or v_row.category <> 'Congelados' then raise exception 'no se respetó la categoría elegida'; end if;
  -- Si el alimento ya está en el hogar, el producto nuevo queda propio (sin enlazar).
  insert into public.ingredients (name, category) values ('Papas', 'Fruta y verdura') returning * into v_row;
  if v_row.food_id is not null then raise exception 'se enlazó dos veces el mismo alimento'; end if;
  -- Un nombre que no está en la lista queda propio.
  insert into public.ingredients (name, category) values ('Salsa de la abuela', 'Otros') returning * into v_row;
  if v_row.food_id is not null then raise exception 'se enlazó un producto que no está en la lista'; end if;
  -- «Dejar como propio» se apunta en el producto.
  update public.ingredients set food_link_dismissed_at = now() where id = v_row.id;
  if (select food_link_dismissed_at from public.ingredients where id = v_row.id) is null then raise exception 'no se pudo dejar como propio'; end if;
end $$;

-- 5. Un producto propio con el mismo nombre que un alimento (como los de antes del
--    catálogo) tapa al de la lista y no se enlaza solo.
reset role;
update public.ingredients set food_id = null
where name = 'Kiwi' and household_id = (select id from public.households where personal_for = '00000000-0000-0000-0000-0000000000f2');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f2';
do $$
declare
  v_kiwi_food uuid := (select id from public.foods where code = 'kiwi');
  v_kiwi uuid := (select id from public.ingredients where name = 'Kiwi');
  v_row public.ingredients;
  v_count integer;
begin
  -- Otro hogar no puede tocar lo que decidió Fran.
  update public.ingredients set food_link_dismissed_at = null where name = 'Salsa de la abuela';
  get diagnostics v_count = row_count;
  if v_count <> 0 then raise exception 'se cambió un producto de otro hogar'; end if;

  if exists (select 1 from public.available_foods where code = 'kiwi') then raise exception 'se ofrece el kiwi aunque el hogar ya tiene el suyo'; end if;
  v_row := public.use_food(v_kiwi_food);
  if v_row.id <> v_kiwi then raise exception 'no se devolvió el kiwi del hogar'; end if;
  if (select food_id from public.ingredients where id = v_kiwi) is not null then raise exception 'se enlazó solo un producto que ya existía'; end if;

  -- 6. Cada hogar ve solo lo suyo: el mango de Fran no está aquí y se le sigue ofreciendo.
  if exists (select 1 from public.ingredients where name in ('Mango', 'clementinas')) then raise exception 'se ven productos de otro hogar'; end if;
  if not exists (select 1 from public.available_foods where code = 'mango') then raise exception 'no se ofrece el mango a otro hogar'; end if;

  -- 7. Un alimento que no existe o está retirado no se puede usar.
  begin
    perform public.use_food(gen_random_uuid());
    raise exception 'se usó un alimento inexistente';
  exception when raise_exception then
    if sqlerrm <> 'Food not found' then raise; end if;
  end;
end $$;

-- 8. Sin sesión no se puede usar la lista.
reset request.jwt.claim.sub;
do $$ begin
  perform public.use_food((select id from public.foods where code = 'mango'));
  raise exception 'se usó la lista sin sesión';
exception when raise_exception then
  if sqlerrm <> 'Authentication required' then raise; end if;
end $$;
reset role;

-- 9. Enlazar los que se llaman igual (migración 20261207000200), aplicada otra vez sobre
--    productos de antes de la lista: enlaza el Kiwi de Gema sin cambiarle nada más, pero
--    no el Pomelo que Fran dejó como propio ni su «patata», porque ya tiene la Patata.
insert into public.ingredients (household_id, name, category) values
  ((select id from public.households where personal_for = '00000000-0000-0000-0000-0000000000f1'), 'Pomelo', 'Fruta y verdura'),
  ((select id from public.households where personal_for = '00000000-0000-0000-0000-0000000000f1'), 'patata', 'Fruta y verdura');
update public.ingredients set food_id = null, food_link_dismissed_at = now() where name = 'Pomelo';
create temporary table antes as select id, updated_at, name, category, default_unit from public.ingredients where name = 'Kiwi'
  and household_id = (select id from public.households where personal_for = '00000000-0000-0000-0000-0000000000f2');
\ir ../migrations/20261207000200_link_same_name_products.sql
do $$ begin
  if (select f.code from public.ingredients i join public.foods f on f.id = i.food_id join antes a on a.id = i.id) is distinct from 'kiwi' then
    raise exception 'el kiwi que ya existía no se enlazó';
  end if;
  if exists (select 1 from public.ingredients i join antes a on a.id = i.id
      where (i.updated_at, i.name, i.category, i.default_unit) is distinct from (a.updated_at, a.name, a.category, a.default_unit)) then
    raise exception 'al enlazar el kiwi cambió algo más';
  end if;
  if exists (select 1 from public.ingredients where name in ('Pomelo', 'patata') and food_id is not null) then
    raise exception 'se enlazó un producto dejado como propio o un alimento que el hogar ya tenía';
  end if;
end $$;

select 'OK: la lista común de alimentos se lee pero no se cambia, no duplica nada y cada hogar ve solo lo suyo';
