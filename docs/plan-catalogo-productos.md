# Plan: catálogo de alimentos común y personalizable por hogar

Estado: **aprobado** (6/12). **Fase 1 en marcha**: la estructura y el primer bloque de la lista (fruta y verdura) van en la 0.6.18.

Es la primera de las mejoras que pidió el propietario el 6/12 para parecerse a las apps de recetas que le gustan:
1. **Catálogo de alimentos con calorías y nutrientes** (este plan).
2. Categorías y buscador de recetas, y un recetario base escrito por nosotros.
3. Recetas compartidas: privadas por defecto, con un botón para publicarlas.
4. Retos diarios y metas para ver el progreso. Se concretarán más adelante.

El catálogo va primero porque las recetas compartidas, las calorías y la lectura de tickets se apoyan en él.

## Decisiones tomadas (6/12)

| Pregunta | Decisión |
|---|---|
| ¿De dónde sale la lista? | **La escribimos nosotros**: Claude la redacta y el propietario la revisa por categorías. No se usa ninguna base de datos externa. |
| ¿Quién la tiene? | **Todos los hogares parten de la misma lista**, pero es **personal de cada hogar**: cada hogar puede cambiar un alimento o añadir nuevos, y eso solo lo ven los miembros de ese hogar. |
| ¿Calorías y nutrientes? | **Sí.** Se ven en la ficha del producto, **por receta, por ración** y en el **total del día por persona**. |
| ¿Marcas, Open Food Facts, códigos de barras? | **Ahora no.** Se deja para el futuro; el propietario lo analizará antes. |
| ¿Fusionar productos repetidos? | **Nunca solo.** Habrá una opción para que cada hogar fusione sus productos si quiere. |
| ¿Qué pasa con los productos que ya hay en cada hogar? | **Se pregunta uno a uno**: una lista para elegir a mano a qué alimento de la lista corresponde cada producto. |
| ¿Versión? | **Seguimos en 0.6.x.** La 0.7.0 llegará cuando la app tenga nombre. |

## Cómo se organiza la base de datos

La idea es **una lista común + los cambios de cada hogar encima**, sin copiar la lista entera a cada hogar. Así crece bien aunque haya muchos hogares y muchos alimentos.

```
foods                      lista común (la mantenemos nosotros)
  │  food_id
  ▼
ingredients                productos del hogar: los que usa o ha cambiado
  │                        + los que ha creado él (sin food_id)
  ▼
available_foods            vista: lo que el hogar aún puede añadir de la lista
```

### 1. `foods`: la lista común

- Una fila por alimento genérico («Leche entera», «Lentejas cocidas»).
- **Solo se escribe con migraciones.** Desde la app solo se lee (con sesión iniciada).
- Cada alimento tiene un **código fijo** (`leche-entera`). Las migraciones futuras corrigen o añaden alimentos por ese código, sin duplicar.
- Los alimentos **no se borran nunca**; si uno sobra se marca como retirado y deja de salir en las búsquedas, pero lo que ya lo usa sigue funcionando.
- Datos de cada alimento:
  - nombre, categoría (las mismas que ya usa la app) y sinónimos para buscar («patata», «papa»);
  - unidad habitual y si se compra por peso o por unidades;
  - para poder pasar cualquier cantidad a gramos: peso medio de una unidad («1 huevo ≈ 60 g»), peso del envase cuando lo haya («1 lata ≈ 400 g») y, en los líquidos, cuánto pesa 1 ml;
  - **nutrientes por 100 g**, como en las etiquetas: calorías, proteínas, hidratos, de ellos azúcares, grasas, de ellas saturadas, fibra y sal.

### 2. `ingredients`: los productos de cada hogar

Esta tabla ya existe y guarda los productos de cada hogar. Se amplía así:
- **`food_id`** (opcional) dice de qué alimento de la lista sale.
- **Las mismas columnas de datos y nutrientes que `foods`, pero vacías por defecto.** Vacío significa «lo que diga la lista común»; si el hogar escribe un valor, ese valor manda **solo para su hogar**.
  - Ejemplo: un hogar cambia las calorías de «Leche entera» porque compra una marca concreta. Ese hogar ve su número; los demás siguen viendo el de la lista.
  - Botón **«Volver al original»**: vacía los cambios y vuelve a lo de la lista.
- **Productos propios**: sin `food_id`, con todos sus datos puestos por el hogar. Es lo que ahora se llama «Crear producto».
- **Ocultar**: un hogar puede ocultar un alimento de la lista que no usa, para que no le salga al buscar.
- La fila del hogar **solo se crea cuando hace falta**: al elegir el alimento por primera vez (en una receta, el menú, la despensa o la compra), al cambiarlo o al ocultarlo.
- Los **123 productos básicos** se siguen copiando a cada hogar nuevo, para que todos los tengan por defecto (decisión del 6/12). En los hogares nuevos quedan enlazados solos a la lista; en los que ya existían, se enlazan solos los que se llaman exactamente igual (0.6.24) y el resto se revisa en «Enlazar tus productos». El botón «Añadir productos básicos» se quita (0.6.22): ya no hace falta, porque todo sale al buscar.
- Sigue con RLS por hogar, como ahora.

### 3. Lo que ve cada hogar al buscar

- Los buscadores de la app (menú, recetas, despensa, compra y tickets) enseñan **los productos del hogar, como siempre, y después los alimentos de la lista que el hogar aún no tiene** (vista `available_foods`). Si el hogar ya tiene un producto con el mismo nombre, sale el suyo y no el de la lista.
- Al elegir un alimento de la lista, la función `use_food` crea su fila en `ingredients` ya enlazada. Si dos personas del hogar lo eligen a la vez, se crea una sola.
- Las pantallas que crean productos escribiendo el nombre (recetas, compra, tickets…) no cambian: **al crear un producto cuyo nombre o sinónimo es el de un alimento de la lista, queda enlazado solo** (con la categoría de la lista si no se eligió otra). Para los que ya existían, ver «Garantía» más abajo.
- Para las calorías (fase 3) habrá además una vista con los valores de cada producto: los cambios del hogar o, si no hay, los de la lista.

### Por qué así

- **Escala:** 1.000 alimentos y 10.000 hogares no son 10 millones de filas copiadas. Cada hogar guarda solo lo que usa o cambia.
- **Las correcciones llegan a todos:** si arreglamos las calorías de un alimento en la lista, les llega a todos los hogares que no lo hayan cambiado a mano.
- **Nada existente cambia de sitio:** recetas, menú, despensa, compras, consumos y tickets siguen apuntando a `ingredients` como ahora.
- **Preparado para lo que viene:**
  - las recetas compartidas pueden usar el alimento de la lista común, que existe en todos los hogares;
  - si algún día se añaden marcas, serán otra capa enlazada a `foods`, sin rehacer nada.
- **Añadir un nutriente nuevo** más adelante es una migración que añade la columna en `foods` y en `ingredients`, y la vista la recoge.

## Garantía: no se pierde nada

- Los productos actuales de cada hogar **no se borran ni se cambian de id**.
- Los productos actuales que **se llaman exactamente igual** que un alimento de la lista (sin contar mayúsculas ni tildes) **se enlazan solos** (decidido el 7/12; migración `20261207000200`, en la 0.6.24). Solo cambia el enlace: ni el nombre, ni la categoría, ni la unidad, ni la fecha de modificación. No se enlazan por sinónimo ni por parecido, ni los que el hogar dejó como propios, ni si el hogar ya tiene ese alimento enlazado con otro producto.
- El resto quedan como **productos propios** hasta que el hogar los enlace. Al enlazarlos **conservan su nombre**: si tu producto se llama «Leche» y lo enlazas a «Leche entera», lo sigues viendo como «Leche», pero con los nutrientes de la lista.
- Enlazar se puede deshacer.
- Cada alimento de la lista se enlaza **como mucho con un producto del hogar**. Si dos productos son el mismo alimento, no se juntan solos: la app lo dice y propone «Fusionar productos».
- Los valores de calorías que hoy se pueden escribir a mano en una receta **se conservan** (ver más abajo).
- Las migraciones solo añaden tablas, columnas y vistas, y se pueden aplicar sobre los datos de verdad sin borrar filas.

## Cómo se calculan las calorías y los nutrientes

Lógica en `src/lib/nutrition.ts`, con tests en Vitest.

- **Cada línea de una receta o del menú** se pasa a gramos:
  - g y kg, directo;
  - ml y l, con lo que pesa 1 ml de ese alimento (1 g si no se sabe);
  - cucharada, cucharadita y taza, a ml (15, 5 y 240) y de ahí a gramos;
  - unidad, con el peso medio de una unidad;
  - lata y paquete, con el peso del envase.
  - Si falta el dato, esa línea queda **sin contar** y se avisa: «Aproximado: falta el peso de 1 unidad de "Pan de molde"».
- **Receta:** total de la receta y **por ración** (total ÷ raciones de la receta).
  - Si la receta tiene calorías escritas a mano (se puede desde hace tiempo), **mandan las escritas** y se marcan «escritas a mano». Hay un botón **«Usar el cálculo»** para pasar al cálculo automático.
- **Total del día, por persona:** se suma **una ración de cada receta** de las comidas del día.
  - Los productos sueltos de una comida (por ejemplo, «Pan, 200 g») se reparten entre las raciones de siempre del hogar (Ajustes → Preferencias).
  - Las comidas fuera de casa no se cuentan y se indica: «Comida fuera: sin contar».
- Se dice siempre que son **valores aproximados**.

## Fases

Cada fase va en una o varias PR, con su versión 0.6.x y su entrada en el CHANGELOG.

### Fase 1: la lista y el buscador

- ✅ Migración con `foods`, las columnas nuevas de `ingredients`, la vista `available_foods`, la función `use_food` y el enlace automático de los productos nuevos (0.6.18).
- ✅ Primer bloque: fruta y verdura, 96 alimentos (0.6.18).
- ✅ Segundo bloque: carne (43) y pescado y marisco (34) (0.6.19).
- ✅ Tercer bloque: lácteos y huevos (29) y panadería (16) (0.6.20).
- ✅ Cuarto bloque: despensa (67) y salsas y condimentos (27) (0.6.21).
- ✅ Último bloque: congelados (12) y bebidas (22) (0.6.22). **La lista está completa: 346 alimentos.**
- La lista se escribe **por bloques de categorías, una PR por bloque**: frutas y verduras; carnes y pescados; lácteos y huevos; legumbres, cereales y pasta; despensa seca y conservas; bebidas; etc.
  - En cada PR el propietario ve el bloque como una tabla legible (nombre, sinónimos, unidad, pesos y nutrientes) y pide cambios antes de mergear.
  - Los nutrientes son valores orientativos del alimento tal como se suele comprar (crudo, salvo que el nombre diga otra cosa, como «Garbanzos cocidos»).
- ✅ Los buscadores de la app ofrecen también la lista común, con sinónimos (0.6.18).
- «Crear producto» se mantiene para los productos propios del hogar.
- Tests:
  - SQL: la lista no se puede cambiar desde la app; los cambios de un hogar no se ven en otro; crear la fila del hogar dos veces a la vez deja una sola; nada se borra;
  - Vitest: buscador con sinónimos.

### Fase 2: enlazar y personalizar

- **Pantalla «Enlazar tus productos»** (Despensa → Productos):
  - una lista con cada producto del hogar que no está enlazado;
  - para cada uno sale una **sugerencia** por parecido del nombre, pero **no se aplica sola**: la confirmas tú o eliges otro;
  - los que no tengan equivalente se dejan como propios.
  - ✅ Hecho en la 0.6.24, como se decidió el 7/12: un aviso arriba de Despensa → Productos («Tienes N productos sin enlazar · Revisar») abre la lista, con «Enlazar», «Elegir otro» y «Dejar como propio» en cada uno.
  - Lo que se deja como propio no vuelve a salir: se apunta en `ingredients.food_link_dismissed_at` (migración `20261207000100`, que solo añade la columna). Quitar el enlace desde la ficha cuenta igual.
  - Solo salen los productos que tienen sugerencia (decidido el 7/12, 0.6.26): los que no se parecen a nada de la lista son productos distintos y revisarlos sería una tarea innecesaria. Si más adelante se añade a la lista un alimento que se les parece, saldrán.
  - La sugerencia (`suggestFood`) es el alimento que se llama igual o, si no, el nombre de la lista más largo que está entero dentro del nombre del producto, sin importar plurales. Solo se proponen alimentos que el hogar no tiene ya enlazados.
- ✅ **Ficha del producto** (0.6.23): es el «Editar» de siempre (el lápiz), ampliado. Decidido el 7/12:
  - enlace con la lista común (elegir, cambiar o «Quitar enlace», que conserva los valores como propios);
  - nutrientes por 100 g o 100 ml y pesos (una unidad y un envase). En un producto enlazado se guarda solo lo que el hogar cambia; cada dato cambiado enseña el de la lista y hay un «Volver al original»;
  - en los productos propios los nutrientes se escriben a mano (de la etiqueta).
- ~~Ocultar alimentos de la lista que no usas~~: descartado (7/12).

### Fase 3: calorías en recetas y en el menú ✅ (0.6.25)

- En cada receta: total y por ración, con los avisos de lo que falte. Decidido el 7/12: en la tarjeta, calorías, proteínas, hidratos y grasas por ración, con «Ver más» para la tabla completa (por ración y de toda la receta) y los avisos.
- En el menú: total de cada día por persona. Decidido el 7/12: una línea debajo del día («≈ 1.850 kcal por persona») que al pulsarla enseña cada comida, los principales nutrientes y lo que no se ha podido contar; en el ordenador, una fila «Por persona» en la tabla de la semana.
- Cálculo en `src/lib/nutrition.ts` (`sumNutrition`, `recipeNutrition`, `dayNutrition`), con los datos de `loadNutritionProfiles()` (`src/lib/foods.ts`): sin migraciones ni vista nueva, se combina en la app lo del hogar y lo de la lista.
- Las comidas planificadas que están ocultas en Preferencias (por ejemplo, un desayuno) también cuentan.

### Fase 4: «Fusionar productos»

**Ya existe** desde noviembre (Despensa → Productos → Fusionar, función `merge_ingredients`): mueve recetas, menú, despensa, compras, consumos y traducciones de tickets al producto que se queda y suma cantidades. Lo que falta:
- que el producto que se queda herede el enlace a la lista si solo lo tenía el que desaparece;
- revisar el aviso previo para que diga, como abajo, qué va a pasar.

Lo que se pidió en su momento, como referencia:
- Opción en Despensa → Productos: eliges **el producto que se queda** y **el que desaparece**.
- Antes de confirmar se enseña qué va a pasar, en lenguaje sencillo:
  - «Las 3 recetas, 2 comidas del menú y 5 compras que usan "Leche" pasarán a usar "Leche entera"»;
  - «En la despensa tendrás 1,5 l (1 l + 0,5 l)».
  - Si los dos productos usan unidades distintas (por ejemplo, litros y bricks), se pide la cantidad final en lugar de sumar.
- Al confirmar, una función SQL lo hace todo **en una sola transacción**:
  - mueve todas las referencias al producto que se queda;
  - suma cantidades donde coincidan (despensa, recetas, menú);
  - guarda el nombre antiguo como traducción de tickets, para que los tickets lo sigan reconociendo;
  - solo entonces borra el producto que desaparece.
- Solo puede fusionar alguien del hogar, y solo productos de su hogar.
- Se avisa de que **no se puede deshacer**.
- Tests SQL: conserva cantidades y referencias, no toca otros hogares y falla entera si algo va mal.

### Fase 5: tickets

- Al leer un ticket, cada línea se intenta emparejar con:
  1. las traducciones ya guardadas del hogar (como ahora);
  2. los productos del hogar y la lista común, por parecido del nombre y sus sinónimos.
- Lo encontrado se **propone** para confirmar con un toque. Así se ataca lo de que un ticket cueste 5 minutos (Aldi y otras tiendas).

## Para el futuro (no ahora)

Lo analizará el propietario antes de decidir nada:
- productos de marca y fuentes externas, como Open Food Facts;
- escáner de códigos de barras.

## Lo que no cambia

- RLS por hogar en todo lo de cada hogar. La tabla común `foods` solo se lee desde la app y se escribe con migraciones.
- Las imágenes de tickets no se guardan nunca.
- El modo sencillo no usa productos, así que no le afecta.
- Cada PR que cambie la app sube solo el último número de la versión (0.6.x).
