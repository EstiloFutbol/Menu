-- Registro de errores propio (fase B del early access). Sin servicios externos.
--
-- * app_errors: fallos inesperados de la app, agrupados. Un mismo fallo (mismo
--   mensaje, mismo sitio y misma versión) no crea filas nuevas: suma `count` y
--   actualiza `last_seen`.
-- * SIN datos personales: no se guarda quién ni desde dónde. La app ya quita
--   correos y números largos del texto antes de enviarlo, y aquí se recorta.
-- * Nadie puede leer ni escribir la tabla directamente: solo se añade con
--   log_app_error(), también sin sesión (los fallos de la pantalla de entrar).
-- * Para que no se pueda llenar la base de datos (se puede llamar sin sesión):
--   como mucho 100 fallos distintos por hora entre todos y 1000 guardados en total
--   (unos pocos MB). Los que llevan 90 días sin repetirse se borran solos.
-- * Los lee el parte diario del centro de mando con la API de Supabase.

create table if not exists public.app_errors (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null,
  message text not null,
  place text,
  stack text,
  app_version text,
  count int not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (fingerprint)
);
create index if not exists app_errors_last_seen_idx on public.app_errors (last_seen);
create index if not exists app_errors_first_seen_idx on public.app_errors (first_seen);

alter table public.app_errors enable row level security;
revoke all on public.app_errors from public, anon, authenticated;

create or replace function public.log_app_error(p_message text, p_place text default null, p_stack text default null, p_app_version text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_message text := left(coalesce(nullif(trim(p_message), ''), 'Error sin mensaje'), 300);
  v_place text := left(nullif(trim(p_place), ''), 40);
  v_version text := left(nullif(trim(p_app_version), ''), 20);
  v_fingerprint text := md5(v_message || '|' || coalesce(v_place, '') || '|' || coalesce(v_version, ''));
begin
  update public.app_errors set count = count + 1, last_seen = now() where fingerprint = v_fingerprint;
  if found then return; end if;
  if (select count(*) from public.app_errors where first_seen > now() - interval '1 hour') >= 100 then return; end if;
  delete from public.app_errors where last_seen < now() - interval '90 days';
  if (select count(*) from public.app_errors) >= 1000 then return; end if;
  insert into public.app_errors (fingerprint, message, place, stack, app_version)
  values (v_fingerprint, v_message, v_place, left(nullif(trim(p_stack), ''), 2000), v_version)
  on conflict (fingerprint) do update set count = public.app_errors.count + 1, last_seen = now();
end;
$$;

revoke execute on function public.log_app_error(text, text, text, text) from public;
grant execute on function public.log_app_error(text, text, text, text) to anon, authenticated;
