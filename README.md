# Menu

Aplicación personal para planificar la alimentación semanal, gestionar recetas, controlar la compra y mantener una despensa útil y conectada con el consumo real.

## Estado actual

El proyecto ya supera el MVP inicial y está organizado en cuatro áreas principales:

- **Menú**: planificación semanal con desayuno, almuerzo, comida, merienda y cena.
- **Recetas**: recetas con raciones, ingredientes, cantidades, pasos e información nutricional.
- **Compra**: lista de compra y registro/histórico de compras y precios.
- **Despensa**: inventario con cantidad exacta o estado rápido.

La aplicación permite combinar varias recetas en una comida, añadir productos directos sin necesidad de convertirlos en receta, marcar comidas fuera y registrar el consumo real.

## Flujo funcional

El objetivo del producto es conectar estas cuatro áreas:

1. Se planifica la semana en el menú.
2. Las recetas y productos planificados determinan las necesidades de compra.
3. La despensa permite descontar existencias conocidas.
4. Al completar una receta o producto se confirma el consumo real.
5. El consumo descuenta automáticamente de la despensa cuando las unidades son compatibles.
6. Las compras pueden incorporarse a la despensa y conservarse en un histórico de precios.

## Funcionalidades actuales

### Menú

- Cinco franjas diarias: desayuno, almuerzo, comida, merienda y cena.
- Varias recetas por franja.
- Productos directos por franja, elegidos entre lo que hay en la despensa.
- Añadir una receta o producto a varias franjas a la vez en una sola operación; las franjas marcadas como `Comida fuera` se omiten.
- Resumen semanal desplegable.
- Raciones y cantidades configurables.
- Opción `Comida fuera`.
- Navegación entre semanas.
- Escritorio: cuadrícula semanal compacta de 7 días × 5 comidas para reducir el scroll.
- Móvil: selector de los siete días y vista compacta de un único día.
- Confirmación individual del consumo de recetas y productos.
- Histórico de consumo asociado a cada entrada planificada.
- Las entradas ya consumidas quedan protegidas para evitar dobles descuentos o cambios retrospectivos.
- Una franja completada puede reabrirse para añadir nuevos consumos posteriores.
- Se puede volver a añadir la misma receta o producto en una misma franja como una nueva entrada independiente y consumirla por separado.
- Al añadir algo nuevo a una franja completada, la comida vuelve a quedar pendiente hasta completar las nuevas entradas.

### Recetas

- Nombre y descripción.
- Tiempo de preparación.
- Raciones base.
- Ingredientes, cantidades, unidades y notas.
- Pasos de preparación.
- Información nutricional por ración: calorías, proteína, hidratos, fibra, grasa y azúcar.
- Guardado atómico: la receta, sus ingredientes y sus pasos se guardan en una sola transacción.

### Compra

- Lista de compra generada a partir de necesidades planificadas, incluidos los productos directos del menú.
- Lo que ya se ha consumido no vuelve a pedirse.
- Regenerar la lista solo sustituye los ítems generados pendientes; se conservan los añadidos a mano y los ya comprados.
- Descuento de existencias conocidas de la despensa.
- Aviso cuando un producto requiere revisión manual de despensa.
- Productos manuales con autocompletado desde el catálogo.
- Si se escribe un producto nuevo al añadirlo manualmente, se crea automáticamente en el catálogo y queda vinculado a la lista.
- Confirmación de productos comprados.
- Opción de incorporar compras a la despensa.
- Histórico de compras.
- Tienda, fecha, total, descuentos y método de pago.
- Detalle de líneas de compra, cantidades, precios y precio de referencia.
- Importación de tickets desde foto con OCR ejecutado en el navegador.
- Importación del ticket digital de Mercadona subiendo el PDF que llega por correo; el texto se extrae directamente del PDF, sin OCR.
- Creación de tickets vacíos para introducir manualmente tienda, fecha, total y líneas de producto, eligiendo cada producto del catálogo.
- Preprocesado local de la imagen (reescalado, contraste y binarización adaptativa) y OCR multipase.
- Lectores específicos para los tickets de Mercadona, Consum y Aldi; el resto de tiendas usa un lector genérico.
- Las distintas lecturas de una foto se combinan: si un precio sale dudoso, se elige la combinación que cuadra con el total del ticket.
- Aviso cuando la suma de las líneas no coincide con el total leído.
- Panel "Ver texto leído" para revisar y copiar el texto que ha reconocido el OCR.
- La imagen del ticket no se almacena ni en Supabase ni en la aplicación: se usa únicamente durante el OCR y se descarta inmediatamente después.
- Revisión obligatoria antes de guardar: tienda, fecha, total, conceptos, cantidades, unidades y precios.
- “Traducción” de conceptos abreviados del ticket a alimentos del catálogo.
- Memoria de equivalencias: las traducciones confirmadas se reutilizan en tickets posteriores.
- Selección individual de qué productos se añaden a la despensa.
- La importación registra también el ticket y sus líneas en el histórico de compras.
- Los tickets del histórico se pueden abrir y eliminar.
- El borrado de un ticket importado revierte de forma transaccional las cantidades que ese ticket añadió a la despensa.
- El borrado de una línea individual también revierte su efecto de despensa cuando existe un movimiento registrado.

### Despensa

- Productos vinculados al catálogo de ingredientes.
- Control por cantidad exacta y unidad.
- Control alternativo por estado: `tengo`, `queda poco` o `no tengo`.
- Los productos con cantidad `0` o estado `no tengo` no se muestran en la vista principal.
- Resumen rápido del inventario y productos con pocas existencias.
- Agrupación por categorías.
- Diseño compacto para lectura rápida tanto en escritorio como en móvil.
- Vista interna de catálogo con todos los productos creados, aunque no tengan existencias.
- Búsqueda por nombre, categoría o unidad habitual.
- Creación y edición de productos desde Despensa.
- Eliminación segura de productos no utilizados; si ya forman parte de recetas, menú, compras o consumos, se conserva el producto para proteger el histórico.
- Notas opcionales.
- Actualización automática al registrar consumos compatibles.

### Campos numéricos

Todos los campos numéricos aceptan coma o punto decimal y limitan los decimales según su tipo: cantidades y dinero con 2, nutrición con 1, y raciones, minutos y envases como enteros. La base de datos guarda los valores con esa misma precisión.

## Próximas líneas de evolución

- Ampliar la cobertura de tests a las operaciones de Supabase y a los componentes.
- Seguir automatizando el flujo Menú → Compra → Despensa → Consumo.
- Mejorar la generación y ajuste automático de la lista de compra.
- Seguir ampliando el reconocimiento de formatos de ticket y sugerencias de equivalencias a partir de tickets reales.
- Futuro: sugerencias de menú y recetas según despensa, preferencias, coste y nutrición.

## Stack

- React 19
- Vite 7
- TypeScript 5.9
- Tailwind CSS 4
- Supabase: PostgreSQL + Auth + RLS + funciones SQL
- PWA
- GitHub Pages
- Vitest
- Tesseract.js para OCR local de tickets
- pdf.js para leer los tickets en PDF
- GitHub Actions y Dependabot

## Estructura principal

```text
src/
  components/        UI y flujos principales
  lib/               cliente Supabase y lógica compartida
    domain.ts          unidades, semanas, necesidades de compra y despensa
    numbers.ts         reglas de los campos numéricos
    errors.ts          mensajes de error comprensibles
    receipt.ts         lector genérico de tickets
    mercadona.ts       ticket de Mercadona (PDF y foto)
    store-receipts.ts  tickets de Consum y Aldi
    receipt-merge.ts   combinación de varias lecturas OCR
    receipt-image.ts   preprocesado de la imagen
    receipt-pdf.ts     extracción del texto de un PDF
    __fixtures__/      textos OCR reales usados en los tests
scripts/
  copy-ocr-assets.mjs  copia los ficheros del OCR a public/ocr
supabase/
  migrations/        fuente de verdad del esquema de base de datos
.github/
  workflows/         CI y despliegue
  dependabot.yml     actualizaciones automáticas de dependencias
```

## Base de datos

La base de datos se gestiona exclusivamente mediante migraciones en:

```text
supabase/migrations/
```

Las migraciones deben ser suficientes para crear un proyecto Supabase vacío desde cero. No se mantiene un `schema.sql` paralelo como segunda fuente de verdad.

Las tablas usan Row Level Security para aislar los datos de cada usuario.

La migración incremental `20260904000100_repeat_consumption.sql` adapta una base existente para que cada receta planificada tenga identidad propia en el histórico de consumo. Esto permite repetir una misma receta varias veces dentro de una comida sin confundir los consumos anteriores.

La migración `20260904000200_security_drift_fix.sql` alinea instalaciones existentes con la configuración de seguridad actual: las operaciones de consumo directo se ejecutan con los permisos del usuario autenticado y las funciones auxiliares fijan explícitamente su `search_path`.

La migración `20260918000100_receipt_import.sql` añade las equivalencias de conceptos de ticket y la operación transaccional de importación revisada. No existe ningún campo de base de datos destinado a imágenes de tickets. La foto solo se utiliza como entrada temporal del OCR en el navegador; al terminar se descarta y únicamente se guardan los datos estructurados que el usuario confirma.

La migración `20260918000200_reversible_ticket_delete.sql` registra el efecto real de cada línea importada sobre la despensa y añade operaciones transaccionales para borrar líneas o tickets completos revirtiendo primero ese efecto. Los tickets importados antes de esta migración no tienen metadatos suficientes para reconstruir con seguridad un movimiento de despensa pasado, por lo que solo se revierten automáticamente los movimientos registrados a partir de esta versión.

La migración `20260922000100_safe_product_delete.sql` añade el borrado seguro del catálogo de productos. Solo permite eliminar definitivamente productos que no estén referenciados por recetas, planificación, compras o consumos; antes de borrar elimina su posible fila de despensa y equivalencias de ticket.

La migración `20261012000100_add_to_menu_slots.sql` añade la operación que inserta recetas y productos en varias franjas del menú en una sola transacción. Crea las franjas que no existen, conserva lo que ya hay en cada una y omite las marcadas como `Comida fuera`.

La migración `20261012000200_shopping_regenerate.sql` distingue los ítems de la lista generados desde el menú de los añadidos a mano. Así, regenerar la lista solo sustituye los generados pendientes.

La migración `20261012000300_atomic_saves.sql` añade `save_recipe` y `save_menu_slot`, que guardan una receta o una franja completa en una sola transacción: o se guarda todo o no se guarda nada.

La migración `20261012000400_numeric_precision.sql` ajusta la precisión de las columnas numéricas: cantidades y dinero con 2 decimales, precio de referencia (€/kg, €/l) con 2, nutrición con 1 y envases enteros. Redondea los datos existentes.

La migración `20261012000500_security_hardening.sql` refuerza el aislamiento entre usuarios. Las políticas exigen que cualquier fila referenciada (ingrediente, receta, entrada del menú) pertenezca al mismo usuario. Además, las funciones SQL solo pueden ejecutarlas usuarios con sesión iniciada.

La migración `20261119000100_user_settings.sql` añade `user_settings`, con las preferencias de planificación de cada usuario (raciones por defecto, día de inicio de semana y franjas visibles) protegidas por RLS. Hay que aplicarla en Supabase; sin ella la app usa los valores por defecto.

La migración `20261122000100_merge_ingredients.sql` añade `merge_ingredients`, que fusiona un producto del catálogo con otro en una sola transacción: recetas (sumando cantidades si la receta ya tenía el destino con la misma unidad), menú, lista de la compra, compras, consumos, despensa (sumando con conversión g↔kg y ml↔l) y traducciones de tickets pasan al destino, se crea una traducción con el nombre del origen y el origen se borra. Si algo no se puede sumar, no cambia nada. Hay que aplicarla en Supabase.

La migración `20261123000100_undo_consumption.sql` permite deshacer un consumo del menú con `undo_consumption`. Al completar una receta o un producto, ahora se guarda lo realmente descontado de la despensa (`pantry_deducted_quantity` y `pantry_deducted_unit`, nunca más de lo que había). Al deshacer, se devuelve exactamente eso (nada si no se descontó nada), se borra el consumo y la franja vuelve a quedar pendiente. Los consumos anteriores a la migración devuelven la cantidad consumida apuntada. Hay que aplicarla en Supabase.

La migración `20261124000100_basic_ingredients.sql` añade el catálogo de productos básicos (`basic_ingredient_catalog`, unos 120 productos con categoría y unidad habitual). `seed_basic_ingredients` añade a una cuenta los que le falten, sin duplicar los que ya tiene con el mismo nombre (sin mayúsculas ni tildes) ni los que tiene con un nombre más concreto que empieza igual. Al aplicarla los reciben las cuentas existentes, y un trigger en `auth.users` se los da a cada cuenta nueva. Desde la app, `add_basic_ingredients` añade los que falten a la cuenta con sesión iniciada. Hay que aplicarla en Supabase.

La migración `20261125000100_copy_menu_week.sql` añade `copy_menu_week`, que copia en una sola transacción todas las franjas de una semana a otra (mismo día y comida), con sus recetas y productos como pendientes. Con `p_replace` quita antes lo pendiente de la semana de destino, conservando siempre lo consumido. «Comida fuera» solo se copia a franjas vacías, y las franjas de destino que son «Comida fuera» no reciben nada; ambos casos se devuelven en `skipped`. Hay que aplicarla en Supabase.

La migración `20261125000200_app_invites.sql` añade las invitaciones a la app (`app_invites`).
- Cada usuario crea códigos con `create_app_invite`: como mucho 5 activos, de un solo uso y con caducidad a los 7 días. Los anula con `revoke_app_invite`.
- La pantalla de registro comprueba el código con `check_app_invite`, que solo devuelve si es válido.
- **Toda cuenta nueva necesita un código válido.** El trigger `before_auth_user_created_require_invite` en `auth.users` rechaza el alta sin él y marca el código como usado en la misma operación.
- Para que funcione hay que activar en Supabase *Authentication → Sign In / Providers → Allow new users to sign up*, siempre **después** de aplicar la migración.
- Las cuentas creadas desde el panel de Supabase también necesitan código. Si hiciera falta crear una a mano, se desactiva el trigger un momento con `alter table auth.users disable trigger before_auth_user_created_require_invite;` y se vuelve a activar con `enable trigger`.

La migración `20261125000300_households.sql` es la **fase 1 del modo hogar** (ver `docs/plan-hogar-y-modo-sencillo.md`). Los datos pasan a pertenecer a un hogar en vez de a un usuario:
- Tablas nuevas: `households` (con `personal_for` para el hogar personal de cada cuenta) y `household_members`. Además, `user_settings.active_household_id`.
- `current_household_id()` devuelve el hogar activo si el usuario sigue siendo miembro; si no, su hogar personal.
- Las 8 tablas con dueño reciben `household_id`, relleno con el hogar personal del dueño y con valor por defecto `current_household_id()`.
- `user_id` queda como «quién lo hizo»: borrar una cuenta lo deja a `null` y no borra datos.
- Las restricciones únicas y las políticas RLS pasan de usuario a hogar, y las funciones de la app filtran por el hogar actual.
- Cada cuenta nueva recibe su hogar personal con los productos básicos.
- Por fuera no cambia nada. **Antes de aplicarla en Supabase, descarga la copia de seguridad de cada cuenta** (Ajustes → Copia de seguridad).

La migración `20261126000100_household_sharing.sql` es la **fase 2 del modo hogar**: compartir el hogar con otras cuentas.
- Invitaciones a un hogar: `create_app_invite('household')` crea un código para el hogar actual (solo su responsable). Con `create_app_invite()` o `'app'`, la cuenta nueva solo tiene su hogar personal. `app_invites.household_id` dice a qué hogar invita.
- Quien crea su cuenta con una invitación a un hogar entra directamente en él. Quien ya tiene cuenta se une con `join_household(código)`.
- `switch_household(id)` cambia el hogar que se ve; `my_households()` y `household_member_list(id)` dan los datos de Ajustes → Hogar.
- `leave_household(id, copiar)` sale de un hogar (nunca del personal). Con `copiar`, antes lleva al hogar personal las recetas, compras y traducciones de tickets que añadió esa persona, con sus productos y sin repetirlos (`copy_my_data_to_personal`). Las compras copiadas no tocan la despensa.
- `remove_household_member(hogar, persona)` y `rename_household(hogar, nombre)`, solo para el responsable. Si sale el responsable de un hogar que no es personal, pasa a serlo quien lleve más tiempo.
- **Ninguna función borra datos**: lo que alguien añadió se queda en el hogar para los demás.
- Las preferencias de planificación pasan a `household_settings` (una fila por hogar), copiadas de las de cada cuenta. `user_settings` se queda con el hogar activo y conserva sus columnas antiguas.

La migración `20261127000100_simple_mode.sql` es la **fase 3: modo sencillo**.
- `household_settings.mode`: `completo` o `sencillo`, del hogar. Cambiarlo solo cambia qué se muestra.
- `menu_day_notes`: un texto por día y hogar (único por `household_id, day`), con autor y fecha de cambio.
- `quick_list_items`: la lista escrita a mano (texto, marcado y posición).
- `copy_day_notes(semana_origen, semana_destino)` copia los días con texto solo a los días vacíos de la otra semana.
- Las dos tablas tienen `household_id` y RLS por hogar desde el principio. La migración no modifica ninguna fila existente: las cuentas siguen en modo completo.

La migración `20261128000100_realtime.sql` es la **fase 4: cambios en vivo**. Añade las tablas compartidas a la publicación `supabase_realtime` (sin tocar datos y saltando las que ya estén). La app (`src/lib/realtime.ts`) escucha los cambios del hogar actual y recarga lo que se ve sin «Cargando…» (`refreshForRemoteChange` en `src/lib/refresh.ts`). No recarga si hay cambios sin guardar; si la app está en segundo plano, recarga al volver. Realtime respeta la seguridad: cada persona solo recibe cambios de filas de su hogar. En el plan gratuito de Supabase basta con aplicar la migración.

La migración `20261129000100_tutorials.sql` guarda en `user_settings.tutorials_seen` qué tutoriales ha visto o saltado cada persona (`mark_tutorial_seen`, `reset_tutorials`). Empieza vacía también para las cuentas que ya existían. Los textos están en `src/lib/tutorials.ts`. Cada paso señala un elemento con `data-tour="…"`, y un test comprueba que todos existen.

La migración `20261201000100_invite_email_info.sql` permite que el correo de confirmación diga quién invita y a qué hogar:
- `app_invite_info(código)` devuelve, sin sesión, el tipo de invitación, el hogar y quién invita, si el código vale.
- La app manda esos datos al crear la cuenta (`household_name`, `inviter_name`, `invite_kind` y `lang`).
- El trigger `require_app_invite` rechaza el alta si no coinciden con los de verdad, así que el correo nunca dice algo falso.

**Plantilla del correo**: `supabase/templates/confirmar-cuenta.html`. Se pega en Supabase → Authentication → Emails → **Confirm signup**, con el asunto «Confirma tu correo para entrar en Menu». El repo es la copia buena de la plantilla: si se cambia, se cambia aquí y se vuelve a pegar. Supabase analiza todo el archivo como plantilla de Go, también los comentarios: un `{{ … }}` que no sea una de nuestras variables hace que el correo no se envíe. Un test (`src/lib/email-templates.test.ts`) lo comprueba.

La migración `20261202000100_display_name.sql` añade el nombre visible de cada persona: `user_settings.display_name`, que se cambia en Ajustes → Cuenta → Tu nombre.
- Si está vacío, se usa lo que va antes de la @ del correo.
- Lo usan las invitaciones (`invite_inviter_name`) y la nueva `household_people()`, que devuelve las personas del hogar con su nombre. `household_member_list` se deja tal cual.

La migración `20261204000100_delete_account.sql` añade `delete_my_account()`, para **Ajustes → Cuenta → Borrar mi cuenta** (lo piden el RGPD y Google Play). Todo va en una transacción:
- Los hogares en los que la persona está sola se borran con todos sus datos.
- En los compartidos, los demás no pierden nada: lo que añadió se queda sin autor (`user_id` a null). Si era la responsable, pasa a serlo quien lleve más tiempo, y si era su hogar personal, se queda como un hogar normal.
- Al final se borra la cuenta (`auth.users`), y con ella sus preferencias, invitaciones y su sitio en cada hogar.

La migración `20261204000200_feedback.sql` añade la tabla `feedback` para **Ajustes → Cuenta → Enviar comentarios**:
- Desde la app solo se puede **añadir** (con RLS, y cada uno en su nombre). Nadie puede leer los comentarios, ni los suyos.
- Como mucho 10 al día por persona (trigger `feedback_rate_limit`). La fecha la pone la base de datos.
- Si se borra la cuenta, se borran sus comentarios.
- Los lee el parte diario del centro de mando, con la API de Supabase.

La migración `20261204000300_app_errors.sql` añade el **registro de errores** propio, sin servicios externos:
- `app_errors` guarda los fallos inesperados **agrupados**: el mismo mensaje en el mismo sitio y con la misma versión suma `count`.
- **Sin datos personales**: no guarda quién ni desde dónde. `src/lib/error-log.ts` quita correos, tokens, ids, números largos y direcciones antes de enviar.
- Solo se escribe con `log_app_error()`, también sin sesión (fallos en la pantalla de entrar). Nadie puede leer la tabla desde la app.
- Topes para que nadie la llene: 100 fallos nuevos por hora y 1000 en total. Los que llevan 90 días sin repetirse se borran solos.
- La app recoge los errores de JavaScript y las promesas rechazadas sin recoger (`installErrorLog`), y si una pantalla falla al dibujarse muestra «Algo ha fallado» con un botón de recargar (`ErrorBoundary`). Ignora el ruido: sin conexión, `ResizeObserver` y peticiones canceladas. Como mucho 10 avisos por página.
- Los lee el parte diario del centro de mando.

### Instalar la app

La app es una PWA y se puede instalar en el móvil o el ordenador (`src/lib/install.ts` y `src/components/InstallApp.tsx`):
- Donde el navegador lo permite (Chrome, Edge, Android), se guarda el aviso `beforeinstallprompt` y la app ofrece su propio botón **Instalar**.
- En iPhone y iPad no hay botón posible: se explican los pasos (Compartir → Añadir a pantalla de inicio). En Android sin aviso, los pasos con el menú del navegador.
- Sale en **Ajustes → Cuenta → Instalar la app** y, en el móvil, en un aviso encima de cada sección que se puede cerrar para siempre (`localStorage`, clave `menu-instalar-oculto`).
- Si ya está instalada (se abre a pantalla completa) o en un ordenador sin opción de instalar, no sale nada.

### Probar las migraciones

`npm run test:db` levanta un PostgreSQL 16 temporal (necesita `initdb`, `pg_ctl` y `psql`; ruta configurable con `PG_BIN`) y hace lo siguiente:
1. Aplica las migraciones anteriores al hogar y crea datos de dos cuentas con `supabase/tests/households-before.sql`.
2. Aplica la fase 1 del hogar y guarda una huella de todos los datos (`supabase/tests/sharing-before.sql`), como están hoy en producción.
3. Aplica dos veces todas las migraciones posteriores (fase 2 del hogar, modo sencillo…) y ejecuta `supabase/tests/sharing-upgrade.sql`: las cuentas que ya existen conservan exactamente las mismas filas con el mismo contenido en todas las tablas, siguen en su hogar personal viendo sus datos y con sus preferencias, y sus invitaciones sin usar siguen valiendo.
4. Aplica el resto y ejecuta `supabase/tests/households-after.sql`: no se pierde ninguna fila, cada hogar ve solo lo suyo, todas las funciones siguen funcionando, hogar compartido, cuentas nuevas y borrado de cuentas.
5. En otra base de datos vacía aplica todas las migraciones y ejecuta `supabase/tests/household-sharing.sql`: invitar, unirse, cambiar de hogar, salir con y sin copia, quitar a alguien, cuentas nuevas con invitación, el modo sencillo (notas, lista, copiar semana y aislamiento entre hogares), que cambiar de modo varias veces no toca ningún otro dato, y que nada de eso baje el número de filas de ninguna tabla.
6. En una tercera base de datos vacía ejecuta `supabase/tests/app-errors.sql` (el registro de errores agrupa, recorta, limita y no se puede leer), `supabase/tests/feedback.sql` (los comentarios solo se pueden añadir, en nombre propio y con límite) y `supabase/tests/delete-account.sql`: borrar la cuenta de alguien que está sola deja su hogar sin ninguna fila, y la de alguien que comparte hogar no quita nada a los demás. Sin sesión, o sin haber entrado, no se puede.

### Preparación de las fotos de tickets

Antes del OCR, `src/lib/receipt-pixels.ts` prepara la foto. El mismo código lo usan la app y el banco de pruebas.

1. Busca el ticket: es la zona clara conectada que contiene el centro de la foto.
2. Toma sus cuatro esquinas, con un pequeño margen.
3. Lo aplana a un rectángulo de 1800 px de ancho con una homografía, lo que corrige el giro y la perspectiva.

Si no distingue el ticket del fondo, deja la foto como está. Después lee tres versiones: enfocada, con contraste y en blanco y negro adaptativo. `receipt-merge.ts` decide cada precio por mayoría de lecturas y usa el total del ticket solo para desempatar.

## Desarrollo local

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Antes de `dev` y de `build` se ejecuta `scripts/copy-ocr-assets.mjs`. El script copia a `public/ocr/` el worker de Tesseract, el motor WebAssembly y el modelo de español, que vienen del paquete `@tesseract.js-data/spa`. Así la app los sirve desde su propio dominio. La carpeta se genera en cada build y no se versiona. Estos ficheros pesan unos 10 MB y no entran en la caché offline de la PWA: se descargan al leer el primer ticket.

Variables necesarias:

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Nunca se deben subir credenciales reales al repositorio.

## Tests

Ejecutar la suite completa:

```bash
npm test
```

Modo interactivo durante desarrollo:

```bash
npm run test:watch
```

Los tests (38 casos) cubren la lógica que no depende de la interfaz:

- Dominio: conversión de unidades, visibilidad de la despensa, semanas, suma de necesidades, comparación con la despensa y escalado de recetas.
- Campos numéricos: entrada con coma o punto, decimales, rangos y redondeo.
- Mensajes de error de Supabase traducidos a texto comprensible.
- Tickets: lector genérico, PDF y foto de Mercadona, Consum, Aldi, combinación de lecturas y fechas.

Los tests de tickets usan textos OCR reales guardados en `src/lib/__fixtures__/`. Cuando un ticket nuevo se lee mal, conviene añadir su texto como fixture y un test que lo cubra.

### Banco de pruebas del OCR

`npm run bench:ocr` pasa fotos reales de tickets por el mismo preprocesado y el mismo Tesseract que la app y las compara con lo que de verdad dice cada ticket. Así se mide si un cambio mejora la lectura antes de llevarlo a la app.

- Las fotos van en `tickets-privados/` (ignorada por git: son datos personales y nunca se suben).
- Por cada foto `<nombre>.jpg` puede haber un `<nombre>.verdad.json` con la tienda, el total y las líneas reales: `{ "tienda": "Mercadona", "total": 23.45, "lineas": [{ "nombre": "LECHE SEMI", "precio": 0.89 }] }`.
- El resultado muestra, línea a línea, qué se leyó bien y un resumen: líneas reconocidas, precios correctos, líneas que sobran y si cuadra el total. Los textos del OCR quedan en `tickets-privados/salida/`.

Las funciones SQL no tienen tests automáticos. Se prueban en un Postgres local antes de cada migración.

## Build

```bash
npm run build
```

El build copia los ficheros del OCR, ejecuta TypeScript y genera la aplicación de producción con Vite. El `index.html` generado incluye una política de seguridad de contenido (CSP). Esa política solo permite ejecutar código de la propia app y conectarse a ella misma y al proyecto de Supabase indicado en `VITE_SUPABASE_URL`. La CSP no se aplica en `npm run dev`.

## CI y despliegue

Los pull requests ejecutan tests y build antes de integrarse.

`.github/workflows/deploy-pages.yml` publica la aplicación en GitHub Pages cuando se actualiza `main`.

El flujo de publicación realiza:

1. Instalación de dependencias con `npm ci`, usando las versiones exactas de `package-lock.json`.
2. Tests.
3. Build.
4. Publicación en GitHub Pages.

Secrets necesarios en GitHub:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Las migraciones de Supabase forman parte del código versionado, pero deben estar aplicadas también en la base de datos utilizada por producción cuando incorporan cambios de esquema o funciones SQL.

Dependabot propone cada semana actualizaciones de npm y cada mes actualizaciones de las GitHub Actions.

## Seguridad

- Cada tabla tiene Row Level Security por `user_id`. Las referencias entre tablas también se comprueban, de modo que nadie puede enlazar sus filas con datos de otro usuario.
- Las funciones SQL se ejecutan con los permisos del usuario (`security invoker`), fijan su `search_path` y comprueban `auth.uid()`. Solo el rol `authenticated` puede ejecutarlas.
- La app solo usa la clave publicable de Supabase. Nunca se debe usar la clave de servicio en el frontend.
- El registro público de usuarios debe estar desactivado en Supabase (Authentication → Sign In / Providers → "Allow new users to sign up").
- Las imágenes y los PDF de los tickets solo se procesan en el navegador y no se guardan en ningún sitio.
- La CSP y el OCR servido desde el propio dominio evitan cargar código de terceros en tiempo de ejecución.

## Estrategia de desarrollo

Los cambios se desarrollan en ramas de trabajo y se integran en **`desarrollo`** mediante pull request; ahí pasan los tests y el build. Para sacar versión, una PR `desarrollo → main`.

**Mergear en `main` no publica.** La app se publica cada noche a las 4:00 (hora de España) desde el centro de mando, que es privado. Primero hace una copia cifrada de la base de datos, después ensaya las migraciones nuevas sobre una copia de los datos de verdad, luego las aplica y por último publica. Para un arreglo urgente sin migraciones: Actions → «Test, build and deploy» → Run workflow en `main`. Las migraciones ya no se ejecutan a mano en el SQL Editor.

## Licencia

Menu es software libre: puedes usarlo, estudiarlo, modificarlo y compartirlo bajo los términos de la [GNU Affero General Public License v3.0 o posterior](LICENSE) (AGPL-3.0-or-later).

Si publicas una versión modificada y la ofreces a otras personas por internet, tienes que ofrecerles también su código fuente. La app enlaza al suyo en Ajustes → Cuenta → Sobre la app.
