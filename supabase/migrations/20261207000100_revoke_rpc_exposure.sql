-- Seguridad: menos funciones expuestas por RPC (avisos WARN de Supabase).
-- Solo cambia permisos y el search_path de una función; no toca datos.
-- Todo o nada: si algo fallara a mitad, no se aplica ningún cambio.
begin;

-- check_app_invite no la llama la app (el registro usa app_invite_info), así que
-- no tiene por qué poder llamarse por RPC ni sin sesión. La función sigue existiendo.
revoke execute on function public.check_app_invite(text) from public, anon, authenticated;

-- set_updated_by es solo de triggers: no hace falta EXECUTE para que el trigger la use.
-- Además se fija su search_path para que no dependa del de quien escribe.
alter function public.set_updated_by() set search_path = public;
revoke execute on function public.set_updated_by() from public, anon, authenticated;

-- Se quedan expuestas a propósito:
--  · app_invite_info (anon + authenticated): la pantalla de registro la llama antes de tener sesión.
--  · log_app_error (anon + authenticated): apunta fallos también antes de iniciar sesión.
--  · resto de funciones de hogares e invitaciones: solo authenticated, y la app las llama por RPC.

commit;
