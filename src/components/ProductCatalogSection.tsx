import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Link2, Merge, PackagePlus, Pencil, RotateCcw, Search, Trash2, Unlink, X } from 'lucide-react'
import { friendlyError } from '../lib/errors'
import { foodKeywords, loadAllFoods, suggestFood, type ListFood } from '../lib/foods'
import {
  basisLabel, changedFromList, effectiveFacts, emptyFacts, factKeys, factsProblems, factsToSave, formatFact,
  nutrientFields, pickFacts, weightFields, type FactKey, type NutritionBasis, type ProductFacts,
} from '../lib/nutrition'
import { parseNumberInput, sanitizeNumberInput } from '../lib/numbers'
import { SearchSelect, type SearchOption } from './SearchSelect'
import { supabase } from '../lib/supabase'
import { isQuietRefresh, useRefreshOnReturn } from '../lib/refresh'

const units = ['g', 'kg', 'ml', 'l', 'unidad', 'cucharada', 'cucharadita', 'taza', 'lata', 'paquete'] as const
const categories = ['Fruta y verdura', 'Carne', 'Pescado y marisco', 'Lácteos y huevos', 'Panadería', 'Despensa', 'Congelados', 'Bebidas', 'Salsas y condimentos', 'Otros'] as const

type Unit = (typeof units)[number]
type Ingredient = {
  id: string
  name: string
  category: string | null
  default_unit: Unit | null
  // Alimento de la lista común del que sale (si está enlazado).
  food_id: string | null
  // Cuándo se decidió dejarlo como propio («Enlazar tus productos» ya no lo propone).
  food_link_dismissed_at: string | null
  // Lo que el hogar ha cambiado (enlazado) o sus propios datos (sin enlazar).
  facts: ProductFacts
}

type FactInputs = Record<FactKey, string>

type ProductForm = {
  name: string
  category: string
  defaultUnit: Unit
  foodId: string
  facts: FactInputs
  basis: NutritionBasis
}

const ingredientColumns = `id,name,category,default_unit,food_id,food_link_dismissed_at,nutrition_basis,${factKeys.join(',')}`

const factsToInputs = (facts: ProductFacts): FactInputs =>
  Object.fromEntries(factKeys.map((key) => [key, formatFact(facts[key])])) as FactInputs

function inputsToFacts(form: ProductForm): ProductFacts {
  const facts = emptyFacts()
  for (const key of factKeys) facts[key] = parseNumberInput(form.facts[key])
  facts.nutrition_basis = form.basis
  return facts
}

const emptyForm = (): ProductForm => ({
  name: '',
  category: 'Despensa',
  defaultUnit: 'unidad',
  foodId: '',
  facts: factsToInputs(emptyFacts()),
  basis: '100g',
})

export default function ProductCatalogSection() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([])
  const [foods, setFoods] = useState<ListFood[]>([])
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Ingredient | null>(null)
  const [form, setForm] = useState<ProductForm>(emptyForm())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Fusionar un producto con otro: todo lo suyo pasa al destino y el origen se borra.
  const [merging, setMerging] = useState<{ source: Ingredient; reason: string | null } | null>(null)
  const [mergeQuery, setMergeQuery] = useState('')
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [mergeSaving, setMergeSaving] = useState(false)
  const [mergeError, setMergeError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // «Enlazar tus productos»: ventana abierta, producto en el que se está eligiendo otro
  // alimento (y cuál), y producto que se está guardando.
  const [reviewing, setReviewing] = useState(false)
  const [reviewPicking, setReviewPicking] = useState<{ productId: string; foodId: string } | null>(null)
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null)
  const [reviewError, setReviewError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!supabase) return
    if (!isQuietRefresh()) setLoading(true)
    setError(null)
    const [{ data, error: loadError }, foodList] = await Promise.all([
      supabase.from('ingredients').select(ingredientColumns).order('name'),
      loadAllFoods(),
    ])

    if (loadError) {
      setError(friendlyError(loadError, 'No se pudo cargar el catálogo.'))
      setLoading(false)
      return
    }

    setIngredients(((data ?? []) as unknown as Array<Omit<Ingredient, 'facts'> & Record<string, unknown>>).map((row) => ({
      id: row.id, name: row.name, category: row.category, default_unit: row.default_unit, food_id: row.food_id ?? null,
      food_link_dismissed_at: row.food_link_dismissed_at ?? null,
      facts: pickFacts(row),
    })))
    setFoods(foodList)
    setLoading(false)
  }, [])

  const foodsById = useMemo(() => new Map(foods.map((food) => [food.id, food])), [foods])
  // Qué producto del hogar tiene ya enlazado cada alimento (uno como mucho).
  const linkedProductByFood = useMemo(() => new Map(ingredients.filter((item) => item.food_id).map((item) => [item.food_id as string, item])), [ingredients])
  const formFood = form.foodId ? foodsById.get(form.foodId) ?? null : null
  const formValues = inputsToFacts(form)
  const changedKeys = changedFromList(formValues, formFood?.facts ?? null)
  // «Enlazar tus productos»: los productos sin enlazar que nadie ha dejado como propios,
  // con una sugerencia que hay que confirmar. Si la lista no se pudo cargar, no se ofrece.
  const linkableFoods = useMemo(() => foods.filter((food) => !linkedProductByFood.has(food.id)), [foods, linkedProductByFood])
  const pendingLinks = useMemo(() => foods.length
    ? ingredients.filter((item) => !item.food_id && !item.food_link_dismissed_at)
    : [], [foods.length, ingredients])
  const reviewRows = useMemo(() => pendingLinks
    .map((product) => ({ product, suggestion: suggestFood(linkableFoods, product.name) }))
    // Primero los que tienen sugerencia.
    .sort((a, b) => Number(!a.suggestion) - Number(!b.suggestion) || a.product.name.localeCompare(b.product.name, 'es')),
  [pendingLinks, linkableFoods])
  const linkableOptions = useMemo<SearchOption[]>(() => linkableFoods.map((food) => ({ value: food.id, label: food.name, hint: food.category, keywords: foodKeywords(food) })), [linkableFoods])

  const foodOptions = useMemo<SearchOption[]>(() => foods.map((food) => {
    const linked = linkedProductByFood.get(food.id)
    return {
      value: food.id,
      label: food.name,
      hint: linked && linked.id !== editing?.id ? `ya es «${linked.name}»` : food.category,
      pinHint: Boolean(linked && linked.id !== editing?.id),
      keywords: foodKeywords(food),
    }
  }), [foods, linkedProductByFood, editing])

  useEffect(() => { void load() }, [load])
  useRefreshOnReturn(load)

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase()
    if (!value) return ingredients
    return ingredients.filter((ingredient) =>
      [ingredient.name, ingredient.category ?? '', ingredient.default_unit ?? '']
        .some((text) => text.toLowerCase().includes(value))
    )
  }, [ingredients, query])

  const grouped = useMemo(() => {
    const groups = new Map<string, Ingredient[]>()
    filtered.forEach((ingredient) => {
      const category = ingredient.category ?? 'Otros'
      groups.set(category, [...(groups.get(category) ?? []), ingredient])
    })
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b, 'es'))
  }, [filtered])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm())
    setError(null)
    setFormOpen(true)
  }

  function openEdit(ingredient: Ingredient) {
    const food = ingredient.food_id ? foodsById.get(ingredient.food_id) ?? null : null
    const values = effectiveFacts(ingredient.facts, food?.facts ?? null)
    setEditing(ingredient)
    setForm({
      name: ingredient.name,
      category: ingredient.category ?? 'Otros',
      defaultUnit: ingredient.default_unit ?? 'unidad',
      foodId: ingredient.food_id ?? '',
      facts: factsToInputs(values),
      basis: values.nutrition_basis ?? '100g',
    })
    setError(null)
    setFormOpen(true)
  }

  // Enlazar con un alimento de la lista: la ficha pasa a tener sus valores.
  function chooseFood(foodId: string) {
    const food = foodsById.get(foodId)
    if (!food || foodId === form.foodId) return
    const linked = linkedProductByFood.get(foodId)
    if (linked && linked.id !== editing?.id) {
      setError(`«${food.name}» ya está enlazado con tu producto «${linked.name}». Si son el mismo producto, fusiónalos (botón de fusionar en la lista de productos).`)
      return
    }
    setError(null)
    setForm((current) => ({ ...current, foodId, facts: factsToInputs(food.facts), basis: food.facts.nutrition_basis ?? '100g' }))
  }

  // Quitar el enlace: se quedan los valores que hay ahora, como datos propios.
  function unlinkFood() {
    setForm((current) => ({ ...current, foodId: '' }))
  }

  function restoreFromList() {
    if (!formFood) return
    setForm((current) => ({ ...current, facts: factsToInputs(formFood.facts), basis: formFood.facts.nutrition_basis ?? '100g' }))
  }

  function setFactInput(key: FactKey, raw: string, decimals: number) {
    setForm((current) => ({ ...current, facts: { ...current.facts, [key]: sanitizeNumberInput(raw, decimals) } }))
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return

    const name = form.name.trim()
    if (!name) {
      setError('Indica un nombre para el producto.')
      return
    }

    const values = inputsToFacts(form)
    const problems = factsProblems(values)
    if (problems.length) {
      setError(problems.join(' '))
      return
    }

    setSaving(true)
    setError(null)

    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError || !authData.user) {
      setError('No se pudo identificar tu usuario.')
      setSaving(false)
      return
    }

    const payload = {
      name,
      category: form.category,
      default_unit: form.defaultUnit,
      food_id: form.foodId || null,
      ...factsToSave(values, formFood?.facts ?? null),
      // Quitar el enlace a mano cuenta como «Dejar como propio»: no se vuelve a proponer.
      ...(editing ? { food_link_dismissed_at: form.foodId ? null : editing.food_id ? new Date().toISOString() : editing.food_link_dismissed_at } : {}),
    }

    const result = editing
      ? await supabase.from('ingredients').update(payload).eq('id', editing.id)
      : await supabase.from('ingredients').insert({ ...payload, user_id: authData.user.id })

    setSaving(false)

    if (result.error) {
      setError(friendlyError(result.error, 'No se pudo guardar el producto.', {
        duplicate: /food/.test(result.error.message ?? '')
          ? 'Ese alimento de la lista ya está enlazado con otro de tus productos. Si son el mismo, fusiónalos.'
          : 'Ya existe un producto con ese nombre.',
      }))
      return
    }

    setFormOpen(false)
    setEditing(null)
    await load()
  }

  // Enlazar un producto desde la revisión. Conserva su nombre, categoría y unidad.
  async function linkProduct(product: Ingredient, foodId: string) {
    if (!supabase) return
    setReviewBusyId(product.id)
    setReviewError(null)
    const { error: linkError } = await supabase.from('ingredients').update({ food_id: foodId, food_link_dismissed_at: null }).eq('id', product.id)
    setReviewBusyId(null)
    if (linkError) {
      setReviewError(friendlyError(linkError, 'No se pudo enlazar el producto.', { duplicate: 'Ese alimento ya está enlazado con otro de tus productos. Si son el mismo, fusiónalos.' }))
      await load()
      return
    }
    setIngredients((current) => current.map((item) => item.id === product.id ? { ...item, food_id: foodId, food_link_dismissed_at: null } : item))
    setReviewPicking(null)
  }

  async function keepOwn(product: Ingredient) {
    if (!supabase) return
    setReviewBusyId(product.id)
    setReviewError(null)
    const dismissedAt = new Date().toISOString()
    const { error: keepError } = await supabase.from('ingredients').update({ food_link_dismissed_at: dismissedAt }).eq('id', product.id)
    setReviewBusyId(null)
    if (keepError) {
      setReviewError(friendlyError(keepError, 'No se pudo guardar.'))
      return
    }
    setIngredients((current) => current.map((item) => item.id === product.id ? { ...item, food_link_dismissed_at: dismissedAt } : item))
    setReviewPicking(null)
  }

  async function deleteProduct(ingredient: Ingredient) {
    if (!supabase) return
    if (!window.confirm(`¿Eliminar “${ingredient.name}” del catálogo?`)) return

    setDeletingId(ingredient.id)
    setError(null)
    setNotice(null)
    const { error: deleteError } = await supabase.rpc('delete_unused_ingredient', {
      p_ingredient_id: ingredient.id,
    })
    setDeletingId(null)

    if (deleteError) {
      // Tiene histórico: en vez de un error, se ofrece fusionarlo con otro producto.
      if (/ya tiene uso/i.test(deleteError.message ?? '')) {
        openMerge(ingredient, `«${ingredient.name}» se ha usado en recetas, menú, compras o consumos, así que no se puede borrar sin perder ese histórico. Si es un duplicado, fusiónalo con el producto bueno.`)
        return
      }
      setError(friendlyError(deleteError, 'No se pudo eliminar el producto.'))
      return
    }

    await load()
  }

  function openMerge(source: Ingredient, reason: string | null = null) {
    setMerging({ source, reason })
    // Se propone el producto cuyo nombre más se parece («Lomo salmón noruego» → «Salmón»).
    const words = source.name.toLocaleLowerCase('es').split(/\s+/).filter((word) => word.length > 2)
    const suggestion = ingredients.find((item) => item.id !== source.id && words.some((word) => item.name.toLocaleLowerCase('es').includes(word)))
    setMergeTargetId(suggestion?.id ?? '')
    setMergeQuery('')
    setMergeError(null)
  }

  async function mergeProducts() {
    if (!supabase || !merging || !mergeTargetId) return
    const target = ingredients.find((item) => item.id === mergeTargetId)
    setMergeSaving(true)
    setMergeError(null)
    const { error: mergeFailure } = await supabase.rpc('merge_ingredients', { p_source_id: merging.source.id, p_target_id: mergeTargetId })
    setMergeSaving(false)
    if (mergeFailure) {
      setMergeError(/merge_ingredients/.test(mergeFailure.message ?? '') && /function|schema cache/i.test(mergeFailure.message ?? '')
        ? 'Falta aplicar en Supabase la migración 20261122000100_merge_ingredients.sql.'
        : friendlyError(mergeFailure, 'No se pudieron fusionar los productos.'))
      return
    }
    setNotice(`«${merging.source.name}» se ha fusionado con «${target?.name ?? ''}». Sus recetas, compras y despensa están ahora en «${target?.name ?? ''}».`)
    setMerging(null)
    await load()
  }

  const mergeCandidates = useMemo(() => {
    if (!merging) return []
    const value = mergeQuery.trim().toLocaleLowerCase('es')
    return ingredients
      .filter((item) => item.id !== merging.source.id)
      .filter((item) => !value || item.name.toLocaleLowerCase('es').includes(value))
      .slice(0, 50)
  }, [ingredients, merging, mergeQuery])

  if (formOpen) {
    return <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-500">Catálogo de productos</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-950">{editing ? 'Editar producto' : 'Crear producto'}</h2>
        </div>
        <button type="button" onClick={() => setFormOpen(false)} className="rounded-2xl border border-neutral-200 bg-white p-2.5 text-neutral-600 shadow-sm" aria-label="Cerrar">
          <X size={19} />
        </button>
      </div>

      <form onSubmit={saveProduct} className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-4">
          <label className="text-sm font-medium text-neutral-700">
            Nombre
            <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Ej. Arroz basmati" className="mt-2 w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-neutral-400" />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-neutral-700">
              Categoría
              <select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} className="mt-2 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm">
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>

            <label className="text-sm font-medium text-neutral-700">
              Unidad habitual
              <select value={form.defaultUnit} onChange={(event) => setForm((current) => ({ ...current, defaultUnit: event.target.value as Unit }))} className="mt-2 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm">
                {units.map((unit) => <option key={unit}>{unit}</option>)}
              </select>
            </label>
          </div>
        </div>

        <section className="mt-6 border-t border-neutral-100 pt-5">
          <h3 className="text-sm font-semibold text-neutral-800">Lista común de alimentos</h3>
          {foods.length ? <>
            <div className="mt-2">
              <SearchSelect
                value={form.foodId}
                options={foodOptions}
                onChange={chooseFood}
                label="Alimento de la lista común"
                placeholder="Sin enlazar (producto propio)"
                searchPlaceholder="Buscar en la lista común"
              />
            </div>
            {formFood
              ? <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 text-xs leading-5 text-neutral-500">
                    <Link2 size={13} className="mr-1 inline align-[-2px]" />
                    Enlazado con «{formFood.name}»: los nutrientes y pesos salen de la lista. Si cambias alguno, el cambio es solo para tu hogar.
                  </p>
                  <button type="button" onClick={unlinkFood} className="flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-medium text-neutral-600 hover:bg-neutral-100"><span className="flex items-center gap-1.5 text-xs"><Unlink size={13} /> Quitar enlace</span></button>
                </div>
              : <p className="mt-2 text-xs leading-5 text-neutral-500">Producto propio. Enlázalo con un alimento de la lista para que tenga sus nutrientes, o escríbelos tú (los tienes en la etiqueta).</p>}
          </> : <p className="mt-2 text-xs leading-5 text-neutral-500">No se ha podido cargar la lista común. Puedes escribir los nutrientes a mano.</p>}
        </section>

        <section className="mt-6 border-t border-neutral-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-neutral-800">
              Nutrientes por{' '}
              <select value={form.basis} onChange={(event) => setForm((current) => ({ ...current, basis: event.target.value as NutritionBasis }))} aria-label="Nutrientes por" className="rounded-lg border border-neutral-200 bg-white px-1.5 py-0.5 text-sm font-semibold">
                <option value="100g">{basisLabel('100g')}</option>
                <option value="100ml">{basisLabel('100ml')}</option>
              </select>
            </h3>
            {formFood && changedKeys.length > 0 && <button type="button" onClick={restoreFromList} className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-medium text-neutral-600 hover:bg-neutral-100"><span className="flex items-center gap-1.5 text-xs"><RotateCcw size={13} /> Volver al original</span></button>}
          </div>
          {formFood && changedKeys.length > 0 && <p className="mt-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-xs leading-5 text-amber-800">
            Has cambiado {changedKeys.length === 1 ? '1 dato' : `${changedKeys.length} datos`} de la lista, solo para tu hogar. Debajo de cada uno ves el de la lista.
          </p>}
          <div className="mt-3 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
            {nutrientFields.map((field) => <FactRow key={field.key} field={field} value={form.facts[field.key]} listValue={formFood?.facts[field.key] ?? null} changed={changedKeys.includes(field.key)} onChange={(raw) => setFactInput(field.key, raw, field.decimals)} />)}
          </div>

          <h3 className="mt-5 text-sm font-semibold text-neutral-800">Pesos</h3>
          <p className="mt-1 text-xs leading-5 text-neutral-500">Para pasar a gramos lo que se apunta en unidades o envases (por ejemplo, «2 unidades» o «1 paquete») al calcular las calorías.</p>
          <div className="mt-3 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
            {weightFields.map((field) => <FactRow key={field.key} field={field} value={form.facts[field.key]} listValue={formFood?.facts[field.key] ?? null} changed={changedKeys.includes(field.key)} onChange={(raw) => setFactInput(field.key, raw, field.decimals)} />)}
          </div>
        </section>

        {editing && <p className="mt-4 rounded-2xl bg-neutral-50 px-4 py-3 text-xs leading-5 text-neutral-500">Los cambios de nombre, categoría o unidad habitual se reflejarán en toda la app porque el producto conserva su identificador.</p>}
        {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <button type="submit" disabled={saving} className="mt-5 rounded-2xl bg-marca px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear producto'}
        </button>
      </form>
    </div>
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-neutral-500">Catálogo</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-950">Productos creados</h2>
        <p className="mt-2 text-sm text-neutral-500">Gestiona todos los productos disponibles, estén o no actualmente en tu despensa.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button data-tour="productos-nuevo" onClick={openCreate} className="flex items-center gap-2 rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white">
          <PackagePlus size={17} /> Nuevo producto
        </button>
      </div>
    </div>

    {!loading && pendingLinks.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
      <p className="min-w-0 flex-1 text-sm text-amber-900">
        <Link2 size={15} className="mr-1.5 inline align-[-3px]" />
        Tienes <strong>{pendingLinks.length === 1 ? '1 producto' : `${pendingLinks.length} productos`} sin enlazar</strong> con la lista común. Enlazados tienen calorías y nutrientes.
      </p>
      <button type="button" onClick={() => { setReviewing(true); setReviewPicking(null); setReviewError(null) }} className="shrink-0 rounded-2xl bg-marca px-4 py-2 font-medium text-white"><span className="text-sm">Revisar</span></button>
    </div>}

    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-sm">
        <p className="text-xs text-neutral-400">Productos creados</p>
        <p className="mt-1 text-2xl font-semibold">{ingredients.length}</p>
      </div>
      <div className="rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-sm">
        <p className="text-xs text-neutral-400">Categorías</p>
        <p className="mt-1 text-2xl font-semibold">{new Set(ingredients.map((ingredient) => ingredient.category ?? 'Otros')).size}</p>
      </div>
    </div>

    <div data-tour="productos-buscar" className="relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={17} />
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, categoría o unidad" className="w-full rounded-2xl border border-neutral-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm outline-none focus:border-neutral-400" />
    </div>


    {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

    {reviewing && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && !reviewBusyId && setReviewing(false)}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-neutral-500">Lista común de alimentos</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">Enlazar tus productos</h2>
          </div>
          <button type="button" onClick={() => setReviewing(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-neutral-400 hover:bg-neutral-100" aria-label="Cerrar"><X size={19} /></button>
        </div>
        <p className="mt-3 text-sm text-neutral-600">Enlazar no cambia el nombre ni nada de lo que ya tienes: el producto solo gana las calorías y los nutrientes del alimento. Lo que dejes como propio no vuelve a salir aquí (se puede enlazar después desde su ficha).</p>
        {reviewError && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{reviewError}</p>}
        {reviewRows.length === 0
          ? <div className="mt-5 rounded-2xl bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
              <Check size={16} className="mr-1.5 inline align-[-3px]" /> Ya has revisado todos tus productos.
            </div>
          : <div className="mt-4 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
              {reviewRows.map(({ product, suggestion }) => {
                const picking = reviewPicking?.productId === product.id ? reviewPicking : null
                const chosen = picking?.foodId ? linkableFoods.find((food) => food.id === picking.foodId) : picking ? undefined : suggestion
                const busy = reviewBusyId === product.id
                return <article key={product.id} className="px-4 py-3">
                  <p className="text-sm font-medium text-neutral-900">{product.name} <span className="font-normal text-neutral-400">· {product.category ?? 'Otros'}</span></p>
                  {picking
                    ? <div className="mt-2">
                        <SearchSelect
                          value={picking.foodId}
                          options={linkableOptions}
                          onChange={(foodId) => setReviewPicking({ productId: product.id, foodId })}
                          label={`Alimento para ${product.name}`}
                          placeholder="Elige un alimento de la lista"
                          searchPlaceholder="Buscar en la lista común"
                        />
                      </div>
                    : <p className="mt-1 text-xs text-neutral-500">{suggestion ? <>Sugerencia: <strong className="text-neutral-800">{suggestion.name}</strong></> : 'Sin sugerencia en la lista.'}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {chosen && <button type="button" disabled={busy} onClick={() => void linkProduct(product, chosen.id)} className="rounded-xl bg-marca px-3 py-1.5 font-medium text-white disabled:opacity-50">
                      <span className="text-xs">Enlazar con «{chosen.name}»</span>
                    </button>}
                    {!picking && <button type="button" disabled={busy} onClick={() => setReviewPicking({ productId: product.id, foodId: '' })} className="rounded-xl border border-neutral-200 px-3 py-1.5 font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50">
                      <span className="text-xs">{suggestion ? 'Elegir otro' : 'Elegir'}</span>
                    </button>}
                    {picking && <button type="button" disabled={busy} onClick={() => setReviewPicking(null)} className="rounded-xl border border-neutral-200 px-3 py-1.5 font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50">
                      <span className="text-xs">Cancelar</span>
                    </button>}
                    <button type="button" disabled={busy} onClick={() => void keepOwn(product)} className="rounded-xl px-3 py-1.5 font-medium text-neutral-500 hover:bg-neutral-100 disabled:opacity-50">
                      <span className="text-xs">Dejar como propio</span>
                    </button>
                  </div>
                </article>
              })}
            </div>}
        <div className="mt-5 flex justify-end">
          <button type="button" onClick={() => setReviewing(false)} className="rounded-2xl px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">{reviewRows.length ? 'Seguir más tarde' : 'Cerrar'}</button>
        </div>
      </div>
    </div>}
    {notice && <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

    {merging && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && !mergeSaving && setMerging(null)}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-neutral-500">Fusionar producto</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">{merging.source.name}</h2>
          </div>
          <button type="button" disabled={mergeSaving} onClick={() => setMerging(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-neutral-400 hover:bg-neutral-100" aria-label="Cerrar"><X size={19} /></button>
        </div>
        {merging.reason && <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{merging.reason}</p>}
        <p className="mt-4 text-sm text-neutral-600">Elige el producto con el que se queda. Todo lo de «{merging.source.name}» (recetas, menú, lista de la compra, compras, despensa y traducciones de tickets) pasará a ese producto y «{merging.source.name}» se borrará. Los próximos tickets con ese nombre irán directamente al producto elegido.</p>
        <div className="relative mt-4">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
          <input value={mergeQuery} onChange={(event) => setMergeQuery(event.target.value)} placeholder="Buscar producto" className="w-full rounded-xl border border-neutral-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-neutral-400" />
        </div>
        <div className="mt-2 max-h-64 divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200">
          {mergeCandidates.length ? mergeCandidates.map((item) => <label key={item.id} className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm ${mergeTargetId === item.id ? 'bg-neutral-100' : 'hover:bg-neutral-50'}`}>
            <input type="radio" name="merge-target" checked={mergeTargetId === item.id} onChange={() => setMergeTargetId(item.id)} />
            <span className="min-w-0 flex-1 truncate font-medium text-neutral-900">{item.name}</span>
            <span className="shrink-0 text-xs text-neutral-400">{item.category ?? 'Otros'}</span>
          </label>) : <p className="px-3 py-4 text-sm text-neutral-400">No hay productos que coincidan.</p>}
        </div>
        {mergeError && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{mergeError}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={mergeSaving} onClick={() => setMerging(null)} className="rounded-2xl px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">Cancelar</button>
          <button type="button" disabled={mergeSaving || !mergeTargetId} onClick={() => void mergeProducts()} className="rounded-2xl bg-marca px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40">
            {mergeSaving ? 'Fusionando…' : `Fusionar con «${ingredients.find((item) => item.id === mergeTargetId)?.name ?? '…'}»`}
          </button>
        </div>
      </div>
    </div>}

    {loading ? <div className="rounded-3xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500 shadow-sm">Cargando productos…</div>
      : filtered.length === 0 ? <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
          <PackagePlus className="mx-auto text-neutral-300" size={32} />
          <h3 className="mt-4 text-lg font-semibold">{ingredients.length ? 'No hay resultados' : 'Todavía no hay productos'}</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">Crea productos aquí y después podrás utilizarlos en despensa, recetas, menú y tickets.</p>
          {!ingredients.length && <button onClick={openCreate} className="mt-5 rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white">Crear producto</button>}
        </div>
      : <div data-tour="productos-lista" className="grid items-start gap-4 xl:grid-cols-2">
          {grouped.map(([category, categoryItems]) => <section key={category} className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50 px-4 py-3">
              <h3 className="text-sm font-semibold text-neutral-800">{category}</h3>
              <span className="rounded-full bg-white px-2 py-0.5 text-xs text-neutral-400">{categoryItems.length}</span>
            </div>
            <div className="divide-y divide-neutral-100">
              {categoryItems.map((ingredient) => <article key={ingredient.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-900">{ingredient.name}</p>
                  <p className="mt-0.5 text-xs text-neutral-400">Unidad habitual: {ingredient.default_unit ?? 'sin definir'}{ingredient.food_id ? ' · en la lista común' : ''}</p>
                </div>
                <div className="flex shrink-0">
                  <button onClick={() => openEdit(ingredient)} className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700" aria-label={`Editar ${ingredient.name}`}>
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => openMerge(ingredient)} className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700" aria-label={`Fusionar ${ingredient.name} con otro producto`} title="Fusionar con otro producto">
                    <Merge size={15} />
                  </button>
                  <button disabled={deletingId === ingredient.id} onClick={() => void deleteProduct(ingredient)} className="rounded-lg p-2 text-neutral-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-40" aria-label={`Eliminar ${ingredient.name}`}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>)}
            </div>
          </section>)}
        </div>}
  </div>
}

// Una fila de la ficha: nombre, valor y, si el hogar lo ha cambiado, el de la lista.
function FactRow({ field, value, listValue, changed, onChange }: {
  field: { key: FactKey; label: string; unit: string; sub?: boolean }
  value: string
  listValue: number | null
  changed: boolean
  onChange: (raw: string) => void
}) {
  return <label className={`flex items-center gap-3 px-4 py-2 text-sm ${field.sub ? 'pl-8 text-neutral-500' : 'text-neutral-700'}`}>
    <span className="min-w-0 flex-1">
      {field.label.charAt(0).toLocaleUpperCase('es') + field.label.slice(1)}
      {changed && <span className="block text-xs text-amber-700">En la lista: {listValue === null ? 'sin dato' : `${formatFact(listValue)} ${field.unit}`}</span>}
    </span>
    <span className="flex shrink-0 items-center gap-1.5">
      <input value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" placeholder="—" className={`w-20 rounded-xl border px-2.5 py-1.5 text-right text-sm outline-none focus:border-neutral-400 ${changed ? 'border-amber-300 bg-amber-50' : 'border-neutral-200'}`} />
      <span className="w-8 text-xs text-neutral-400">{field.unit}</span>
    </span>
  </label>
}
