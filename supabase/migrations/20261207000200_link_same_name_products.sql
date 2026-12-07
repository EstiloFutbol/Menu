-- Enlaza solos los productos que ya existían y se llaman exactamente igual que un
-- alimento de la lista común (sin tener en cuenta mayúsculas, tildes ni signos):
-- tu «Tomate» pasa a ser el Tomate de la lista. Decidido el 7/12.
--
-- * Solo por nombre, nunca por sinónimo ni parecido: eso se revisa a mano en
--   «Enlazar tus productos».
-- * Solo pone food_id. No cambia el nombre, la categoría, la unidad ni ningún otro
--   dato, y no toca la fecha de modificación del producto.
-- * No toca los productos que el hogar dejó como propios, ni enlaza un alimento que
--   el hogar ya tiene enlazado con otro producto. Si un hogar tuviera dos productos
--   con ese nombre, se enlaza el más antiguo.
--
-- No borra ninguna fila. Se puede aplicar más de una vez (la segunda no hace nada).
begin;

alter table public.ingredients disable trigger ingredients_set_updated_at;

with candidates as (
  select distinct on (i.household_id, f.id) i.id as ingredient_id, f.id as food_id
  from public.ingredients i
  join public.foods f
    on f.retired_at is null
   and public.normalize_receipt_name(f.name) = public.normalize_receipt_name(i.name)
  where i.food_id is null
    and i.food_link_dismissed_at is null
    and not exists (
      select 1 from public.ingredients linked
      where linked.household_id = i.household_id and linked.food_id = f.id
    )
  order by i.household_id, f.id, i.created_at, i.id
)
update public.ingredients i
set food_id = c.food_id
from candidates c
where i.id = c.ingredient_id;

alter table public.ingredients enable trigger ingredients_set_updated_at;

commit;
