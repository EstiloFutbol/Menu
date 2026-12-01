-- Nombre visible de cada persona («Jose»), para las invitaciones («Jose te invita a su
-- hogar»), el correo de confirmación y «consumido por Jose». Si no lo ha puesto, se usa
-- como hasta ahora lo que va antes de la @ de su correo.
-- * user_settings.display_name: vacío al principio. Lo pone cada uno en Ajustes → Cuenta.
-- * No modifica ningún dato existente.

begin;

alter table public.user_settings
  add column if not exists display_name text check (display_name is null or length(trim(display_name)) between 1 and 40);

-- Nombre de una persona: el que ha puesto o, si no, lo de antes de la @ con mayúscula.
create or replace function public.invite_inviter_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select nullif(trim(s.display_name), '') from public.user_settings s where s.user_id = p_user_id),
    (select nullif(initcap(left(split_part(coalesce(u.email, ''), '@', 1), 40)), '') from auth.users u where u.id = p_user_id)
  )
$$;

-- Personas de un hogar con su nombre visible. Es una función nueva: household_member_list
-- se deja tal cual para no cambiar una función ya publicada (la app pasa a usar esta).
create or replace function public.household_people(p_household_id uuid)
returns table (user_id uuid, email text, display_name text, role text, joined_at timestamptz, is_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, u.email::text, public.invite_inviter_name(m.user_id), m.role, m.joined_at, m.user_id = auth.uid()
  from public.household_members m
  left join auth.users u on u.id = m.user_id
  where m.household_id = p_household_id
    and exists (select 1 from public.household_members me where me.household_id = p_household_id and me.user_id = auth.uid())
  order by m.role = 'owner' desc, m.joined_at
$$;

revoke execute on function public.household_people(uuid) from public, anon;
grant execute on function public.household_people(uuid) to authenticated;

commit;
