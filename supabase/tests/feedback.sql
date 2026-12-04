-- Enviar comentarios. Se ejecuta sobre una base de datos vacía con TODAS las migraciones,
-- antes que ninguna otra prueba (sin dar permisos de más a authenticated).
\set ON_ERROR_STOP on
grant usage on schema public to authenticated, anon;
alter table auth.users disable trigger before_auth_user_created_require_invite;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'dani@prueba.es'),
  ('00000000-0000-0000-0000-0000000000e1', 'eva@prueba.es');
alter table auth.users enable trigger before_auth_user_created_require_invite;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
do $$ begin
  -- 1. Se puede añadir; la fecha la pone la base de datos.
  insert into public.feedback (kind, message, app_version, created_at) values ('idea', 'Ver la despensa en el menú', '0.6.13', '2020-01-01');
  -- 2. Pero no leer, ni cambiar, ni borrar (tampoco lo propio).
  begin
    perform count(*) from public.feedback;
    raise exception 'se pudieron leer los comentarios';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.feedback;
    raise exception 'se pudieron borrar los comentarios';
  exception when insufficient_privilege then null;
  end;
  -- 3. No se puede enviar en nombre de otra persona.
  begin
    insert into public.feedback (user_id, message) values ('00000000-0000-0000-0000-0000000000e1', 'Suplantación');
    raise exception 'se pudo enviar en nombre de otra persona';
  exception when insufficient_privilege then null;
  end;
  -- 4. Ni vacío, ni demasiado largo, ni de un tipo inventado.
  begin
    insert into public.feedback (message) values ('   ');
    raise exception 'se aceptó un comentario vacío';
  exception when check_violation then null;
  end;
  begin
    insert into public.feedback (message) values (repeat('a', 2001));
    raise exception 'se aceptó un comentario de 2001 caracteres';
  exception when check_violation then null;
  end;
  begin
    insert into public.feedback (kind, message) values ('spam', 'Hola');
    raise exception 'se aceptó un tipo inventado';
  exception when check_violation then null;
  end;
  -- 5. Como mucho 10 al día.
  for i in 2..10 loop
    insert into public.feedback (kind, message) values ('otro', 'Comentario ' || i);
  end loop;
  begin
    insert into public.feedback (message) values ('El undécimo');
    raise exception 'se aceptó el comentario 11 del día';
  exception when raise_exception then
    if sqlerrm <> 'Too many feedback messages' then raise; end if;
  end;
end $$;
reset role;

-- 6. Desde fuera (anon) no se puede enviar nada.
set role anon;
do $$ begin
  insert into public.feedback (message) values ('Anónimo');
  raise exception 'anon pudo enviar un comentario';
exception when insufficient_privilege then null;
end $$;
reset role;

do $$ begin
  assert (select count(*) from public.feedback) = 10, 'no hay 10 comentarios';
  assert (select created_at from public.feedback where message = 'Ver la despensa en el menú') > now() - interval '1 minute', 'se aceptó una fecha inventada';
  assert (select user_id from public.feedback where message = 'Ver la despensa en el menú') = '00000000-0000-0000-0000-0000000000d1', 'el comentario no es de Dani';
  -- 7. Al borrar la cuenta se borran sus comentarios.
  delete from auth.users where id = '00000000-0000-0000-0000-0000000000d1';
  assert (select count(*) from public.feedback) = 0, 'quedan comentarios de una cuenta borrada';
  delete from auth.users where id = '00000000-0000-0000-0000-0000000000e1';
end $$;

select 'OK: los comentarios solo se pueden enviar (no leer), de uno mismo y con límite' as resultado;
