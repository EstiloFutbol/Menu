-- Borrar mi cuenta (lo piden el RGPD y Google Play).
--
-- delete_my_account() borra la cuenta de quien la llama, en una sola transacción:
-- * Hogares en los que está solo: se borra el hogar con todo lo que tiene.
-- * Hogares compartidos: los demás no pierden nada. Lo que añadió se queda y deja
--   de constar quién lo hizo (user_id pasa a null). Si era el responsable, pasa a
--   serlo quien lleve más tiempo. Si era su hogar personal, se queda para los demás
--   como un hogar normal (personal_for pasa a null).
-- * Al final se borra la cuenta (auth.users): con ella se van sus preferencias,
--   sus invitaciones y su sitio en cada hogar.
-- Devuelve cuántos hogares se han borrado y cuántos se han quedado para otros.

create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_household record;
  v_deleted int := 0;
  v_kept int := 0;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  for v_household in
    select m.household_id, m.role,
           exists (select 1 from public.household_members o where o.household_id = m.household_id and o.user_id <> v_user_id) as shared
      from public.household_members m
     where m.user_id = v_user_id
     for update of m
  loop
    if v_household.shared then
      delete from public.household_members where household_id = v_household.household_id and user_id = v_user_id;
      if v_household.role = 'owner' and not exists (select 1 from public.household_members where household_id = v_household.household_id and role = 'owner') then
        update public.household_members set role = 'owner'
        where (household_id, user_id) = (select household_id, user_id from public.household_members
                                         where household_id = v_household.household_id order by joined_at limit 1);
      end if;
      v_kept := v_kept + 1;
    else
      -- En orden, por las claves que impiden borrar recetas y productos en uso.
      delete from public.consumption_logs where household_id = v_household.household_id;
      delete from public.menu_entries where household_id = v_household.household_id;
      delete from public.shopping_lists where household_id = v_household.household_id;
      delete from public.purchases where household_id = v_household.household_id;
      delete from public.pantry_items where household_id = v_household.household_id;
      delete from public.receipt_aliases where household_id = v_household.household_id;
      delete from public.menu_day_notes where household_id = v_household.household_id;
      delete from public.quick_list_items where household_id = v_household.household_id;
      delete from public.recipes where household_id = v_household.household_id;
      delete from public.ingredients where household_id = v_household.household_id;
      -- household_members, household_settings y app_invites se borran con el hogar.
      delete from public.households where id = v_household.household_id;
      v_deleted := v_deleted + 1;
    end if;
  end loop;

  delete from auth.users where id = v_user_id;
  return jsonb_build_object('deleted_households', v_deleted, 'kept_households', v_kept);
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
