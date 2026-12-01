-- Correo de confirmación con la invitación: el correo que llega al crear la cuenta
-- puede decir quién te invita y a qué hogar («Ana te invita a «Casa»»).
--
-- * app_invite_info(código): para la pantalla de registro (sin sesión). Si el código
--   vale, dice de qué tipo es, el hogar y quién invita. Solo lo sabe quien tiene el código.
-- * La app manda esos datos al crear la cuenta y Supabase los usa en el correo.
--   Como la app los podría falsear, el trigger que exige invitación comprueba que
--   coinciden con los de verdad: si no, rechaza el alta. Así el correo nunca dice
--   un hogar o una persona que no son.
-- * No modifica ningún dato existente.

begin;

-- Nombre corto de quien invita: lo que va antes de la @ de su correo, con mayúscula.
create or replace function public.invite_inviter_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select nullif(initcap(left(split_part(coalesce(u.email, ''), '@', 1), 40)), '')
  from auth.users u where u.id = p_user_id
$$;

create or replace function public.app_invite_info(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select jsonb_build_object(
      'valid', true,
      'kind', i.kind,
      'household_name', h.name,
      'inviter_name', public.invite_inviter_name(i.created_by))
    from public.app_invites i
    left join public.households h on h.id = i.household_id
    where i.code = public.normalize_invite_code(p_code)
      and i.used_at is null and i.revoked_at is null and i.expires_at > now()
  ), jsonb_build_object('valid', false))
$$;

-- Toda cuenta nueva necesita un código válido, que se marca como usado. Además, los
-- datos del correo (hogar y quién invita), si vienen, tienen que ser los de verdad.
create or replace function public.require_app_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := public.normalize_invite_code(new.raw_user_meta_data->>'invite_code');
  v_invite public.app_invites;
  v_household text;
  v_inviter text;
begin
  if v_code = '' then raise exception 'Invite code required'; end if;
  select * into v_invite from public.app_invites where code = v_code for update;
  if not found or v_invite.used_at is not null or v_invite.revoked_at is not null or v_invite.expires_at <= now() then
    raise exception 'Invalid invite code';
  end if;
  select name into v_household from public.households where id = v_invite.household_id;
  v_inviter := public.invite_inviter_name(v_invite.created_by);
  if (new.raw_user_meta_data ? 'household_name' and new.raw_user_meta_data->>'household_name' is distinct from v_household)
     or (new.raw_user_meta_data ? 'inviter_name' and new.raw_user_meta_data->>'inviter_name' is distinct from v_inviter) then
    raise exception 'Invalid invite code';
  end if;
  update public.app_invites set used_by = new.id, used_email = new.email, used_at = now() where code = v_code;
  return new;
end;
$$;

revoke execute on function public.invite_inviter_name(uuid) from public, anon, authenticated;
revoke execute on function public.app_invite_info(text) from public;
grant execute on function public.app_invite_info(text) to anon, authenticated;

commit;
