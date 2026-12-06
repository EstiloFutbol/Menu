# Plan: catálogo fijo de productos (genéricos + marcas de Open Food Facts)

Estado: **propuesta**, pendiente de que la revise el propietario. No hay nada programado.

Es la primera de las mejoras que pidió el 6/12 para parecerse a las apps de recetas que le gustan:
1. **Catálogo fijo de productos** (este plan).
2. Categorías y buscador de recetas, y un recetario base escrito por nosotros.
3. Recetas compartidas: privadas por defecto, con un botón para publicarlas.
4. Retos diarios y metas para ver el progreso. Se concretarán más adelante.

El catálogo va primero porque las recetas compartidas y la lectura de tickets se apoyan en él: una receta publicada tiene que usar productos que existan en todos los hogares.

## Decisiones tomadas (6/12)

| Pregunta | Decisión |
|---|---|
| ¿Qué catálogo? | **Open Food Facts**, con marcas. |
| ¿Cómo se organiza? | **Dos niveles: genéricos + marcas.** Recetas, menú y despensa usan alimentos **genéricos** de una lista fija («Salmón», «Leche entera»). Los productos **de marca** de Open Food Facts aparecen al escanear o leer tickets, cada uno enlazado a su genérico. |
| ¿Cómo se traen los datos de Open Food Facts? | **Búsqueda en directo**: la app pregunta a Open Food Facts al buscar o escanear y guarda en nuestra base de datos solo los productos que se usan. |
| ¿Escáner de código de barras? | **Sí**, con la cámara del móvil. La imagen no se guarda nunca, igual que con los tickets. |
| ¿Qué pasa con los productos que ya hay en cada hogar? | **Se le pregunta uno a uno**: una lista para elegir a mano a qué alimento genérico corresponde cada producto. |

## Garantía: no se pierde nada

- Los productos actuales de cada hogar (`ingredients`) **no se borran ni se cambian de id**. Recetas, menú, despensa, compras, consumos y traducciones de tickets siguen apuntando a ellos.
- Enlazar un producto a un genérico solo añade el enlace (`ingredients.food_id`). Se puede deshacer.
- Si dos productos del hogar se enlazan al mismo genérico (por ejemplo, «Leche» y «Leche entera»), **no se fusionan solos**. Se ofrece fusionarlos y, si se acepta, se suman en la despensa y se cambian las referencias en una sola transacción, con su test en `supabase/tests/`.
- Las migraciones solo añaden tablas y columnas, y se pueden aplicar sobre los datos de verdad sin borrar filas.

## Fase 1: lista fija de alimentos genéricos

- Tabla nueva **`foods`**, **común a todos los hogares**:
  - nombre, categoría, unidad habitual, sinónimos para buscar («patata», «papa») y si se compra por peso o por unidades;
  - la leen todos con sesión; nadie la cambia desde la app;
  - se rellena con una migración de datos.
- **Unos 800–1.000 alimentos**, escritos por nosotros en español de España, con las mismas categorías que ya usa la app. No se copia la lista de ninguna otra app.
- `ingredients.food_id` (opcional) enlaza cada producto del hogar con su genérico.
- **Pantalla «Enlazar tus productos»** (Despensa → Productos):
  - una lista con cada producto del hogar que no está enlazado;
  - para cada uno eliges el genérico con el buscador de siempre. Sale una **sugerencia** por parecido del nombre, pero **no se aplica sola**: la confirmas tú, como pediste;
  - los que no tengan genérico se pueden dejar como **«propio del hogar»**, y se pide que se añada a la lista (con «Enviar comentarios»).
- **A partir de entonces**, al elegir un producto en recetas, menú, despensa o compra, se busca en la lista fija. Si el hogar aún no lo tiene, se crea su fila en `ingredients` ya enlazada. «Crear producto» se sustituye por «Pedir que se añada».
- Tests:
  - SQL: la lista no se puede cambiar desde la app, enlazar no borra nada y fusionar conserva cantidades y referencias;
  - Vitest: buscador con sinónimos y sugerencias.

## Fase 2: productos de marca (Open Food Facts)

- Tabla nueva **`branded_products`**, común, con los productos de marca que alguien ha usado:
  - código de barras, nombre, marca, cantidad del envase («500 g»), enlace a la foto, fecha de consulta;
  - `food_id`: su genérico.
- **Búsqueda en directo** desde el navegador a la API pública de Open Food Facts, por nombre o por código. Es gratis y no necesita clave.
- Al elegir uno, se guarda en `branded_products` con una función SQL que valida los datos y limita cuántos se guardan por persona y día. El genérico se **propone** a partir de las categorías de Open Food Facts y lo confirmas tú; la confirmación queda para todos.
- **Dónde se usa**:
  - al añadir a la despensa o a la lista («Leche entera — Hacendado 1 l»), la cantidad sale del envase;
  - en el historial de compras, para ver precios por marca.
  - Las recetas siguen con genéricos.
- **Licencia y avisos**:
  - los datos de Open Food Facts son ODbL: se cita en Ajustes → Cuenta → Sobre la app, y nuestra copia de esos productos queda con la misma licencia;
  - las fotos son CC BY-SA y se cargan desde su web, así que hay que permitir `images.openfoodfacts.org` en la CSP;
  - la política de privacidad tendrá que decir que las búsquedas de productos van a Open Food Facts (sin datos de la cuenta).
- **Sin conexión**: el buscador de marcas no funciona. Todo lo demás sí, porque los genéricos están en nuestra base de datos.

## Fase 3: escáner de códigos de barras

- Botón **«Escanear»** en la despensa y en la lista de la compra (y quizá en el menú).
- Lee el código con la cámara, en el móvil:
  - en Android, con el lector del navegador (`BarcodeDetector`);
  - en iPhone, Safari no lo tiene, así que hace falta una librería, por ejemplo ZXing.
  - Las imágenes no salen del móvil ni se guardan.
- Con el código se busca primero en `branded_products` y, si no está, en Open Food Facts. Si tampoco está, se puede añadir buscando el genérico a mano.

## Fase 4: tickets

- Al leer un ticket, cada línea se intenta emparejar con:
  1. las traducciones ya guardadas del hogar (como ahora);
  2. los productos de marca ya usados por cualquier hogar, por nombre abreviado y tienda;
  3. los genéricos, por parecido del nombre.
- Lo encontrado se **propone** para confirmar con un toque. Así se ataca lo de que un ticket cueste 5 minutos (Aldi y otras tiendas).

## Lo que no cambia

- RLS por hogar en todo lo de cada hogar. Las tablas comunes (`foods`, `branded_products`) solo se leen desde la app; se escriben por migraciones o por funciones SQL que validan.
- Las imágenes de tickets y de la cámara no se guardan nunca.
- El modo sencillo no usa productos, así que no le afecta.

## Preguntas abiertas

1. ¿Te vale que la lista de genéricos la escribamos nosotros (Claude la redacta y tú la revisas por categorías), o prefieres partir de una fuente oficial como la base española de alimentos BEDCA? Habría que mirar su licencia.
2. ¿Quieres **calorías y nutrientes**? Open Food Facts los trae para las marcas; para los genéricos haría falta una fuente aparte. Si no, lo dejamos fuera.
3. Fusionar productos del hogar que acaben en el mismo genérico: ¿se ofrece fusionarlos, o prefieres que sigan separados?
4. Si el plan te vale, la versión que marque el catálogo terminado, ¿sube a la **0.7.0**?
