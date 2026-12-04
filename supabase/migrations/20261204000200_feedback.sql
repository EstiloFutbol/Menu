-- Enviar comentarios desde la app (fase B del early access).
--
-- * feedback: lo que escribe cada persona en Ajustes → Cuenta → Enviar comentarios.
-- * Desde la app solo se puede AÑADIR (nadie lee los de nadie, ni los suyos).
--   Los lee el parte diario del centro de mando con la API de Supabase.
-- * Como mucho 10 al día por persona, para que nadie pueda llenar la tabla.
-- * Si se borra la cuenta, se borran también sus comentarios.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'otro' check (kind in ('idea', 'fallo', 'otro')),
  message text not null check (length(trim(message)) between 1 and 2000),
  app_version text check (length(app_version) <= 20)
);
create index if not exists feedback_created_at_idx on public.feedback (created_at);
create index if not exists feedback_user_idx on public.feedback (user_id, created_at);

alter table public.feedback enable row level security;
drop policy if exists "feedback_insert_own" on public.feedback;
create policy "feedback_insert_own" on public.feedback
  for insert to authenticated with check (user_id = auth.uid());

revoke all on public.feedback from anon;
revoke select, update, delete on public.feedback from authenticated;
grant insert on public.feedback to authenticated;

create or replace function public.feedback_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.feedback where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many feedback messages';
  end if;
  new.created_at := now();
  return new;
end;
$$;
revoke execute on function public.feedback_rate_limit() from public, anon, authenticated;

drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit before insert on public.feedback
  for each row execute function public.feedback_rate_limit();
