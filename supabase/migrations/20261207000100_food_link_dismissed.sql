-- «Enlazar tus productos» (fase 2 de docs/plan-catalogo-productos.md).
--
-- Los productos que el hogar decide dejar como propios («Dejar como propio») no se
-- vuelven a proponer para enlazar con la lista común. Se apunta cuándo se decidió;
-- vacío = aún sin revisar. Enlazarlo después a mano sigue siendo posible.
--
-- Solo añade una columna vacía: no cambia ni borra ninguna fila. Se puede aplicar
-- más de una vez. La seguridad por hogar (RLS) de ingredients ya la cubre.
begin;

alter table public.ingredients
  add column if not exists food_link_dismissed_at timestamptz;

commit;
