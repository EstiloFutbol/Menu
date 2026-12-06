# Plan: catálogo fijo de alimentos genéricos

Estado: **aprobado en lo principal** (6/12). Falta una pregunta pequeña al final, que no frena la fase 1.

Es la primera de las mejoras que pidió el propietario el 6/12 para parecerse a las apps de recetas que le gustan:
1. **Catálogo fijo de alimentos** (este plan).
2. Categorías y buscador de recetas, y un recetario base escrito por nosotros.
3. Recetas compartidas: privadas por defecto, con un botón para publicarlas.
4. Retos diarios y metas para ver el progreso. Se concretarán más adelante.

El catálogo va primero porque las recetas compartidas y la lectura de tickets se apoyan en él: una receta publicada tiene que usar alimentos que existan en todos los hogares.

## Decisiones tomadas (6/12)

| Pregunta | Decisión |
|---|---|
| ¿De dónde sale la lista? | **La escribimos nosotros**: Claude la redacta y el propietario la revisa por categorías. No se usa ninguna base de datos externa. |
| ¿Marcas, Open Food Facts, códigos de barras? | **Ahora no.** Se deja para el futuro; el propietario lo analizará antes. |
| ¿Calorías y nutrientes? | **Sí**, en cada alimento genérico. |
| ¿Fusionar productos repetidos? | **Nunca solo.** Se añade una opción para que cada hogar fusione sus productos si quiere. |
| ¿Qué pasa con los productos que ya hay en cada hogar? | **Se pregunta uno a uno**: una lista para elegir a mano a qué alimento genérico corresponde cada producto. |
| ¿Versión? | **Seguimos en 0.6.x.** La 0.7.0 llegará cuando la app tenga nombre. |

## Garantía: no se pierde nada

- Los productos actuales de cada hogar (`ingredients`) **no se borran ni se cambian de id**. Recetas, menú, despensa, compras, consumos y traducciones de tickets siguen apuntando a ellos.
- Enlazar un producto a un genérico solo añade el enlace (`ingredients.food_id`). Se puede deshacer.
- Si dos productos del hogar se enlazan al mismo genérico (por ejemplo, «Leche» y «Leche entera»), **siguen separados**. Solo se juntan si alguien del hogar usa «Fusionar productos» (fase 2).
- Las migraciones solo añaden tablas y columnas, y se pueden aplicar sobre los datos de verdad sin borrar filas.

## Fase 1: lista fija de alimentos genéricos

### La tabla

- Tabla nueva **`foods`**, **común a todos los hogares**. La leen todos con sesión; nadie la cambia desde la app; se rellena con migraciones.
- Cada alimento lleva:
  - nombre, categoría (las mismas que ya usa la app) y sinónimos para buscar («patata», «papa»);
  - unidad habitual y si se compra por peso o por unidades;
  - peso medio de una unidad, cuando tenga sentido («1 huevo ≈ 60 g»), para poder calcular nutrientes de lo que se apunta en unidades;
  - **nutrientes por 100 g** (o 100 ml en los líquidos), como en las etiquetas: calorías, proteínas, hidratos, de ellos azúcares, grasas, de ellas saturadas, fibra y sal.
- **Unos 800–1.000 alimentos**, en español de España. No se copia la lista de ninguna otra app.

### Cómo se escribe y se revisa la lista

- Va **por bloques de categorías**, una PR por bloque (por ejemplo: frutas y verduras; carnes y pescados; lácteos y huevos; despensa seca; etc.).
- En cada PR, el propietario ve el bloque como una tabla legible: nombre, sinónimos, unidad y nutrientes. Lo que quiera cambiar se cambia antes de mergear.
- Los nutrientes son **valores orientativos** de cada alimento tal como se suele comprar (crudo, salvo que el nombre diga otra cosa, como «Garbanzos cocidos»). La app lo dirá así: «Valores aproximados por 100 g».

### Enlazar los productos de cada hogar

- `ingredients.food_id` (opcional) enlaza cada producto del hogar con su genérico.
- **Pantalla «Enlazar tus productos»** (Despensa → Productos):
  - una lista con cada producto del hogar que no está enlazado;
  - para cada uno eliges el genérico con el buscador de siempre. Sale una **sugerencia** por parecido del nombre, pero **no se aplica sola**: la confirmas tú;
  - los que no tengan genérico se pueden dejar como **«propio del hogar»**, y se puede pedir que se añada a la lista (con «Enviar comentarios»).
- **A partir de entonces**, al elegir un producto en recetas, menú, despensa o compra, se busca en la lista fija. Si el hogar aún no lo tiene, se crea su fila en `ingredients` ya enlazada. «Crear producto» se sustituye por «Pedir que se añada».

### Dónde se ven los nutrientes al principio

- En la ficha de cada producto enlazado: la tabla por 100 g.
- Lo demás (totales por receta, por día o por semana) queda para cuando la lista esté completa; ver la pregunta al final.

### Tests

- SQL: la lista no se puede cambiar desde la app y enlazar no borra nada.
- Vitest: buscador con sinónimos y sugerencias.

## Fase 2: «Fusionar productos»

- Opción en Despensa → Productos: eliges **el producto que se queda** y **el que desaparece**.
- Antes de confirmar se enseña qué va a pasar, en lenguaje sencillo:
  - «Las 3 recetas, 2 comidas del menú y 5 compras que usan "Leche" pasarán a usar "Leche entera"»;
  - «En la despensa tendrás 1,5 l (1 l + 0,5 l)».
  - Si los dos productos usan unidades distintas (por ejemplo, litros y bricks), se pide la cantidad final en lugar de sumar.
- Al confirmar, una función SQL lo hace todo **en una sola transacción**: mueve todas las referencias al producto que se queda, suma cantidades donde coincidan (despensa, recetas, menú) y guarda el nombre antiguo como traducción de tickets, para que los tickets sigan reconociéndolo. Solo entonces borra el producto que desaparece.
- Solo puede fusionar alguien del hogar, y solo productos de su hogar.
- Se avisa de que **no se puede deshacer**.
- Tests SQL: conserva cantidades y referencias, no toca otros hogares y falla entera si algo va mal.

## Fase 3: tickets

- Al leer un ticket, cada línea se intenta emparejar con:
  1. las traducciones ya guardadas del hogar (como ahora);
  2. los genéricos, por parecido del nombre y sus sinónimos.
- Lo encontrado se **propone** para confirmar con un toque. Así se ataca lo de que un ticket cueste 5 minutos (Aldi y otras tiendas).

## Para el futuro (no ahora)

Lo analizará el propietario antes de decidir nada:
- productos de marca y fuentes externas, como Open Food Facts;
- escáner de códigos de barras.

## Lo que no cambia

- RLS por hogar en todo lo de cada hogar. La tabla común `foods` solo se lee desde la app y se escribe por migraciones.
- Las imágenes de tickets no se guardan nunca.
- El modo sencillo no usa productos, así que no le afecta.
- Cada PR que cambie la app sube solo el último número de la versión (0.6.x).

## Pregunta pendiente (no frena la fase 1)

1. Cuando la lista esté completa, ¿dónde quieres ver calorías y nutrientes además de la ficha del producto? Por ejemplo: total por ración de cada receta, total de cada día del menú o resumen de la semana.
