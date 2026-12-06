-- Catálogo de alimentos (fase 1 de docs/plan-catalogo-productos.md).
--
-- * foods: lista común de alimentos genéricos, igual para todos los hogares. Solo
--   se escribe con migraciones; desde la app solo se lee.
-- * ingredients (los productos de cada hogar) gana food_id, que dice de qué
--   alimento de la lista sale, y las mismas columnas de pesos y nutrientes que
--   foods, vacías: vacío = «lo que diga la lista»; un valor = cambio solo para ese
--   hogar.
-- * available_foods: los alimentos de la lista que el hogar aún no tiene, para
--   ofrecerlos al buscar.
-- * use_food: empieza a usar un alimento de la lista (crea el producto del hogar
--   ya enlazado, una sola vez).
-- * Al crear un producto cuyo nombre (o sinónimo) es el de un alimento de la
--   lista, se enlaza solo. Los productos que ya existían NO se tocan: se enlazan a
--   mano, uno a uno (fase 2).
--
-- Solo añade tabla, columnas, vista, funciones y un disparador: no cambia ni borra
-- ninguna fila existente. Se puede aplicar más de una vez.

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  -- Código fijo para que las migraciones futuras corrijan o añadan sin duplicar.
  code text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (btrim(name) <> ''),
  category text not null,
  synonyms text[] not null default '{}',
  default_unit public.measurement_unit not null,
  -- Para pasar cualquier cantidad a gramos: peso comestible medio de una unidad,
  -- peso del envase y cuánto pesa 1 ml.
  unit_weight_g numeric(8,2) check (unit_weight_g > 0),
  package_weight_g numeric(8,2) check (package_weight_g > 0),
  density_g_ml numeric(5,3) check (density_g_ml > 0),
  -- Nutrientes por 100 g (o por 100 ml), como en las etiquetas.
  nutrition_basis text not null default '100g' check (nutrition_basis in ('100g', '100ml')),
  kcal numeric(6,1) check (kcal >= 0),
  protein_g numeric(6,2) check (protein_g >= 0),
  carbs_g numeric(6,2) check (carbs_g >= 0),
  sugars_g numeric(6,2) check (sugars_g >= 0),
  fat_g numeric(6,2) check (fat_g >= 0),
  saturated_fat_g numeric(6,2) check (saturated_fat_g >= 0),
  fiber_g numeric(6,2) check (fiber_g >= 0),
  salt_g numeric(6,2) check (salt_g >= 0),
  -- Los alimentos no se borran nunca: si uno sobra, se retira y deja de ofrecerse.
  retired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint foods_sugars_within_carbs check (sugars_g is null or carbs_g is null or sugars_g <= carbs_g),
  constraint foods_saturated_within_fat check (saturated_fat_g is null or fat_g is null or saturated_fat_g <= fat_g)
);

create unique index if not exists foods_normalized_name_key on public.foods (public.normalize_receipt_name(name));
create index if not exists foods_category_idx on public.foods (category);

drop trigger if exists foods_set_updated_at on public.foods;
create trigger foods_set_updated_at
before update on public.foods
for each row execute function public.set_updated_at();

alter table public.foods enable row level security;
drop policy if exists "read foods" on public.foods;
create policy "read foods" on public.foods for select to authenticated using (true);
revoke all on public.foods from anon, authenticated;
grant select on public.foods to authenticated;

-- Productos de cada hogar ------------------------------------------------------

alter table public.ingredients
  add column if not exists food_id uuid references public.foods(id) on delete restrict,
  add column if not exists unit_weight_g numeric(8,2) check (unit_weight_g > 0),
  add column if not exists package_weight_g numeric(8,2) check (package_weight_g > 0),
  add column if not exists density_g_ml numeric(5,3) check (density_g_ml > 0),
  add column if not exists nutrition_basis text check (nutrition_basis in ('100g', '100ml')),
  add column if not exists kcal numeric(6,1) check (kcal >= 0),
  add column if not exists protein_g numeric(6,2) check (protein_g >= 0),
  add column if not exists carbs_g numeric(6,2) check (carbs_g >= 0),
  add column if not exists sugars_g numeric(6,2) check (sugars_g >= 0),
  add column if not exists fat_g numeric(6,2) check (fat_g >= 0),
  add column if not exists saturated_fat_g numeric(6,2) check (saturated_fat_g >= 0),
  add column if not exists fiber_g numeric(6,2) check (fiber_g >= 0),
  add column if not exists salt_g numeric(6,2) check (salt_g >= 0);

-- Un alimento de la lista, como mucho una vez por hogar.
create unique index if not exists ingredients_household_food_key on public.ingredients (household_id, food_id) where food_id is not null;
create index if not exists ingredients_household_normalized_name_idx on public.ingredients (household_id, public.normalize_receipt_name(name));

-- Alimento de la lista que corresponde a un nombre: primero por nombre y, si no,
-- por sinónimo. Sin tener en cuenta mayúsculas, tildes ni signos.
create or replace function public.food_for_name(p_name text)
returns uuid
language sql
stable
set search_path = public
as $$
  select f.id
  from public.foods f
  where f.retired_at is null
    and (public.normalize_receipt_name(f.name) = public.normalize_receipt_name(p_name)
      or exists (select 1 from unnest(f.synonyms) s where public.normalize_receipt_name(s) = public.normalize_receipt_name(p_name)))
  order by (public.normalize_receipt_name(f.name) = public.normalize_receipt_name(p_name)) desc, f.name
  limit 1
$$;

-- Al crear un producto (desde cualquier pantalla o función), si su nombre es el de
-- un alimento de la lista que el hogar aún no tiene, queda enlazado y toma de la
-- lista la categoría (si no tenía o era «Otros») y la unidad (si no tenía).
create or replace function public.link_new_ingredient_to_food()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_food public.foods%rowtype;
begin
  if new.food_id is null then
    select * into v_food from public.foods where id = public.food_for_name(new.name);
    if found and not exists (
      select 1 from public.ingredients i where i.household_id = new.household_id and i.food_id = v_food.id
    ) then
      new.food_id := v_food.id;
      if new.category is null or new.category = 'Otros' then new.category := v_food.category; end if;
      if new.default_unit is null then new.default_unit := v_food.default_unit; end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ingredients_link_food on public.ingredients;
create trigger ingredients_link_food
before insert on public.ingredients
for each row execute function public.link_new_ingredient_to_food();

-- Lo que el hogar puede añadir de la lista: lo que aún no tiene enlazado ni tiene
-- ya con el mismo nombre (si ya tienes tu «Tomate», sale el tuyo y no el de la lista).
create or replace view public.available_foods
with (security_invoker = true)
as
select f.id, f.code, f.name, f.category, f.synonyms, f.default_unit
from public.foods f
where f.retired_at is null
  and not exists (
    select 1 from public.ingredients i
    where i.household_id = public.current_household_id() and i.food_id = f.id
  )
  and not exists (
    select 1 from public.ingredients i
    where i.household_id = public.current_household_id()
      and public.normalize_receipt_name(i.name) = public.normalize_receipt_name(f.name)
  );

revoke all on public.available_foods from anon, authenticated;
grant select on public.available_foods to authenticated;

-- Empezar a usar un alimento de la lista: devuelve el producto del hogar. Si ya lo
-- tenía (enlazado o con el mismo nombre) devuelve ese, sin cambiarlo; si no, lo
-- crea enlazado. Si dos personas del hogar lo eligen a la vez, se crea uno solo.
create or replace function public.use_food(p_food_id uuid)
returns public.ingredients
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_household_id uuid := public.current_household_id();
  v_food public.foods%rowtype;
  v_row public.ingredients%rowtype;
begin
  if auth.uid() is null or v_household_id is null then raise exception 'Authentication required'; end if;
  select * into v_food from public.foods where id = p_food_id and retired_at is null;
  if not found then raise exception 'Food not found'; end if;

  for attempt in 1..2 loop
    select * into v_row from public.ingredients
    where household_id = v_household_id and food_id = p_food_id;
    if found then return v_row; end if;
    select * into v_row from public.ingredients
    where household_id = v_household_id and public.normalize_receipt_name(name) = public.normalize_receipt_name(v_food.name)
    order by created_at
    limit 1;
    if found then return v_row; end if;

    insert into public.ingredients (household_id, user_id, name, category, default_unit, food_id)
    values (v_household_id, auth.uid(), v_food.name, v_food.category, v_food.default_unit, p_food_id)
    on conflict do nothing
    returning * into v_row;
    if v_row.id is not null then return v_row; end if;
  end loop;
  raise exception 'Could not use food';
end;
$$;

revoke execute on function public.food_for_name(text) from public, anon;
revoke execute on function public.link_new_ingredient_to_food() from public, anon, authenticated;
revoke execute on function public.use_food(uuid) from public, anon;
grant execute on function public.food_for_name(text) to authenticated;
grant execute on function public.use_food(uuid) to authenticated;
