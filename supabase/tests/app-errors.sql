-- Registro de errores. Se ejecuta sobre una base de datos vacía con TODAS las migraciones,
-- antes que ninguna otra prueba (sin dar permisos de más a authenticated).
\set ON_ERROR_STOP on
grant usage on schema public to authenticated, anon;

-- 1. Se puede apuntar un fallo sin sesión y con sesión, pero no leer ni escribir la tabla.
set role anon;
do $$ begin
  perform public.log_app_error('TypeError: x is undefined', 'global', 'at f (assets/index.js:1:2)', '0.6.14');
  begin
    perform count(*) from public.app_errors;
    raise exception 'anon pudo leer los errores';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.app_errors (fingerprint, message) values ('x', 'y');
    raise exception 'anon pudo escribir directamente';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
do $$ begin
  -- 2. El mismo fallo no crea otra fila: suma.
  perform public.log_app_error('TypeError: x is undefined', 'global', 'otra pila', '0.6.14');
  begin
    perform count(*) from public.app_errors;
    raise exception 'authenticated pudo leer los errores';
  exception when insufficient_privilege then null;
  end;
  -- 3. Otra versión u otro sitio sí es otro fallo.
  perform public.log_app_error('TypeError: x is undefined', 'global', null, '0.6.15');
  perform public.log_app_error('TypeError: x is undefined', 'pantalla', null, '0.6.14');
  -- 4. Textos vacíos o enormes se recortan.
  perform public.log_app_error('   ', null, repeat('s', 3000), null);
  perform public.log_app_error(repeat('m', 500), repeat('p', 100), null, repeat('v', 50));
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.app_errors) = 5, format('hay %s filas en vez de 5', (select count(*) from public.app_errors));
  assert (select count from public.app_errors where message = 'TypeError: x is undefined' and place = 'global' and app_version = '0.6.14') = 2, 'el fallo repetido no suma';
  assert (select stack from public.app_errors where message = 'TypeError: x is undefined' and app_version = '0.6.14' and place = 'global') = 'at f (assets/index.js:1:2)', 'la pila cambió al repetirse';
  assert exists (select 1 from public.app_errors where message = 'Error sin mensaje' and length(stack) = 2000), 'no se recortó la pila o el mensaje vacío';
  assert exists (select 1 from public.app_errors where length(message) = 300 and length(place) = 40 and length(app_version) = 20), 'no se recortaron mensaje, sitio o versión';
  -- 5. Los que llevan 90 días sin repetirse se borran solos.
  update public.app_errors set first_seen = now() - interval '100 days', last_seen = now() - interval '100 days' where message = 'Error sin mensaje';
end $$;
select public.log_app_error('Otro fallo', 'global', null, '0.6.14');
do $$ begin
  assert not exists (select 1 from public.app_errors where message = 'Error sin mensaje'), 'no se borró el fallo viejo';
end $$;
-- 6. Como mucho 100 fallos nuevos por hora: el 101 se descarta, pero los ya apuntados siguen sumando.
select public.log_app_error('Fallo ' || i, 'global', null, '0.6.14') from generate_series(1, 120) as i;
select public.log_app_error('TypeError: x is undefined', 'global', null, '0.6.14');
do $$ begin
  assert (select count(*) from public.app_errors where first_seen > now() - interval '1 hour') = 100, format('hay %s fallos nuevos en una hora', (select count(*) from public.app_errors where first_seen > now() - interval '1 hour'));
  assert (select count from public.app_errors where message = 'TypeError: x is undefined' and place = 'global' and app_version = '0.6.14') = 3, 'pasado el límite, un fallo conocido dejó de sumar';
end $$;
-- 7. Y como mucho 1000 guardados en total.
update public.app_errors set first_seen = now() - interval '2 hours';
insert into public.app_errors (fingerprint, message, first_seen) select 'viejo' || i, 'Viejo ' || i, now() - interval '2 hours' from generate_series(1, 1000 - (select count(*) from public.app_errors)) as i;
select public.log_app_error('Uno más', 'global', null, '0.6.14');
do $$ begin
  assert (select count(*) from public.app_errors) = 1000, format('hay %s fallos guardados', (select count(*) from public.app_errors));
end $$;
delete from public.app_errors;

select 'OK: el registro de errores agrupa, recorta, limita y nadie puede leerlo desde la app' as resultado;

-- Permisos de RPC: check_app_invite y set_updated_by ya no se pueden llamar; app_invite_info sigue valiendo sin sesión.
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'public.check_app_invite(text)', 'execute'), 'anon puede llamar check_app_invite';
  assert not has_function_privilege('authenticated', 'public.check_app_invite(text)', 'execute'), 'authenticated puede llamar check_app_invite';
  assert not has_function_privilege('authenticated', 'public.set_updated_by()', 'execute'), 'authenticated puede llamar set_updated_by';
  assert has_function_privilege('anon', 'public.app_invite_info(text)', 'execute'), 'anon ya no puede comprobar una invitación al registrarse';
  assert exists (select 1 from pg_proc where proname = 'set_updated_by' and proconfig::text like '%search_path=public%'), 'set_updated_by sin search_path fijo';
end $$;
