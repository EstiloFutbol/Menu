import { ChevronLeft, Clock3, FileUp, LoaderCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { friendlyError } from '../lib/errors'
import { guessCategory, matchCatalogName, parseRecipeText } from '../lib/recipe-import'
import { supabase } from '../lib/supabase'
import { matchesSearch, rankBySearch } from '../lib/search'
import { emptyProfiles, findFoodByName, foodSearchText, loadAvailableFoods, loadNutritionProfiles, type CatalogFood, type NutritionProfiles } from '../lib/foods'
import { calculatedRecipe, recipeNutrition, type NutritionLine, type RecipeNutrition } from '../lib/nutrition'
import { MainNutrients, MissingNotes, RecipeNutritionSummary } from './NutritionBits'
import { useTutorial } from '../lib/tutorial'
import { NumberInput } from './NumberInput'
import { setLeaveGuard } from '../lib/leave-guard'
import { UnsavedChangesDialog } from './UnsavedChangesDialog'
import { isQuietRefresh, useRefreshOnReturn } from '../lib/refresh'

const units = ['g', 'kg', 'ml', 'l', 'unidad', 'cucharada', 'cucharadita', 'taza', 'lata', 'paquete'] as const
const categories = [
  'Fruta y verdura',
  'Carne',
  'Pescado y marisco',
  'Lácteos y huevos',
  'Panadería',
  'Despensa',
  'Congelados',
  'Bebidas',
  'Salsas y condimentos',
  'Otros',
] as const

type Unit = (typeof units)[number]

type Ingredient = {
  id: string
  name: string
  category: string | null
  default_unit: Unit | null
}

type RecipeIngredient = {
  id: string
  quantity: number
  unit: Unit
  notes: string | null
  ingredient: Ingredient
}

type RecipeStep = {
  id: string
  step_number: number
  instruction: string
}

type Recipe = {
  id: string
  name: string
  description: string | null
  preparation_minutes: number | null
  base_servings: number
  calories_per_serving: number | null
  protein_g_per_serving: number | null
  carbs_g_per_serving: number | null
  fiber_g_per_serving: number | null
  fat_g_per_serving: number | null
  sugar_g_per_serving: number | null
  recipe_ingredients: RecipeIngredient[]
  recipe_steps: RecipeStep[]
}

type IngredientDraft = {
  ingredientId: string
  name: string
  category: string
  quantity: string
  unit: Unit
  notes: string
  isNew: boolean
}

type FormState = {
  name: string
  description: string
  preparationMinutes: string
  servings: string
  calories: string
  protein: string
  carbs: string
  fiber: string
  fat: string
  sugar: string
  ingredients: IngredientDraft[]
  steps: string[]
}

const emptyForm = (): FormState => ({
  name: '',
  description: '',
  preparationMinutes: '',
  servings: '1',
  calories: '',
  protein: '',
  carbs: '',
  fiber: '',
  fat: '',
  sugar: '',
  ingredients: [],
  steps: [''],
})

const numberOrNull = (value: string) => (value.trim() === '' ? null : Number(value))

// Lo que se puede elegir al escribir un ingrediente: los productos del hogar y,
// después, los alimentos de la lista común que el hogar aún no tiene.
type IngredientChoice = { key: string; name: string; category: string | null; default_unit: Unit | null; search: string; product?: Ingredient }

function IngredientEditor({
  value,
  ingredients,
  foods,
  onChange,
  onRemove,
}: {
  value: IngredientDraft
  ingredients: Ingredient[]
  foods: CatalogFood[]
  onChange: (next: IngredientDraft) => void
  onRemove: () => void
}) {
  const [showMatches, setShowMatches] = useState(false)
  const choices = useMemo<IngredientChoice[]>(() => [
    ...ingredients.map((item) => ({ key: item.id, name: item.name, category: item.category, default_unit: item.default_unit, search: item.name, product: item })),
    ...foods.map((food) => ({ key: `lista-${food.id}`, name: food.name, category: food.category, default_unit: food.default_unit, search: foodSearchText(food) })),
  ], [ingredients, foods])
  // Sin tener en cuenta tildes ni mayúsculas, y primero lo que empieza por lo escrito.
  const matches = useMemo(() => rankBySearch(choices, value.name, (item) => item.search).slice(0, 8), [choices, value.name])

  // Un alimento de la lista común se guarda por su nombre: al guardar la receta se
  // crea el producto del hogar, ya enlazado a la lista.
  const selectIngredient = (choice: IngredientChoice) => {
    onChange({
      ...value,
      ingredientId: choice.product?.id ?? '',
      name: choice.name,
      category: choice.category ?? 'Otros',
      unit: choice.default_unit ?? value.unit,
      isNew: false,
    })
    setShowMatches(false)
  }

  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(120px,0.8fr)_minmax(110px,0.8fr)_auto]">
        <div className="relative">
          <label className="mb-1.5 block text-xs font-medium text-neutral-500">Ingrediente</label>
          <input
            value={value.name}
            onFocus={() => setShowMatches(true)}
            onChange={(event) => {
              const name = event.target.value
              const exact = ingredients.find((item) => item.name.toLocaleLowerCase('es') === name.trim().toLocaleLowerCase('es'))
              const food = exact ? undefined : findFoodByName(foods, name)
              onChange({
                ...value,
                name,
                ingredientId: exact?.id ?? '',
                category: exact?.category ?? food?.category ?? value.category,
                unit: exact?.default_unit ?? food?.default_unit ?? value.unit,
                isNew: !exact && !food,
              })
              setShowMatches(true)
            }}
            placeholder="Buscar o escribir, p. ej. Arroz basmati"
            className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-neutral-400"
          />
          <Search size={15} className="pointer-events-none absolute left-3 top-[2.45rem] text-neutral-400" />
          {showMatches && value.name.trim() && (
            <div className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-neutral-200 bg-white p-1 shadow-lg">
              {matches.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectIngredient(item)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-neutral-50"
                >
                  <span>{item.name}</span>
                  <span className="text-xs text-neutral-400">{item.category ?? 'Sin categoría'}</span>
                </button>
              ))}
              {!matches.some((item) => item.name.toLocaleLowerCase('es') === value.name.trim().toLocaleLowerCase('es')) && (
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setShowMatches(false)}
                  className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  + Crear “{value.name.trim()}”
                </button>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-neutral-500">Cantidad</label>
          <NumberInput
            kind="quantity"
            value={value.quantity}
            onValueChange={(input) => onChange({ ...value, quantity: input })}
            className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-neutral-400"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-neutral-500">Unidad</label>
          <select
            value={value.unit}
            onChange={(event) => onChange({ ...value, unit: event.target.value as Unit })}
            className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-neutral-400"
          >
            {units.map((unit) => <option key={unit}>{unit}</option>)}
          </select>
        </div>

        <button type="button" onClick={onRemove} className="mt-6 grid h-10 w-10 place-items-center rounded-xl text-neutral-400 hover:bg-white hover:text-red-500">
          <Trash2 size={17} />
        </button>
      </div>

      {value.isNew && value.name.trim() && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-neutral-500">Categoría de compra</label>
            <select
              value={value.category}
              onChange={(event) => onChange({ ...value, category: event.target.value })}
              className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-neutral-400"
            >
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-neutral-500">Nota opcional</label>
            <input
              value={value.notes}
              onChange={(event) => onChange({ ...value, notes: event.target.value })}
              placeholder="Ej. sin piel"
              className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-neutral-400"
            />
          </div>
        </div>
      )}
      {!value.isNew && (
        <div className="mt-3">
          <label className="mb-1.5 block text-xs font-medium text-neutral-500">Nota opcional</label>
          <input
            value={value.notes}
            onChange={(event) => onChange({ ...value, notes: event.target.value })}
            placeholder="Ej. bien escurrido"
            className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-neutral-400"
          />
        </div>
      )}
    </div>
  )
}

export default function RecipesSection() {
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [ingredients, setIngredients] = useState<Ingredient[]>([])
  const [foods, setFoods] = useState<CatalogFood[]>([])
  // Para calcular calorías y nutrientes con los ingredientes.
  const [profiles, setProfiles] = useState<NutritionProfiles>(emptyProfiles)
  const [mode, setMode] = useState<'list' | 'form'>('list')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Importar una receta desde un documento o un texto pegado.
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [importNotice, setImportNotice] = useState<{ source: string; unread: string[]; newCount: number; duplicate: boolean } | null>(null)
  // Formulario tal como se abrió, para saber si hay cambios sin guardar.
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(emptyForm()))
  const [confirmBack, setConfirmBack] = useState(false)

  const loadData = useCallback(async () => {
    if (!supabase) return
    if (!isQuietRefresh()) setLoading(true)
    setError(null)
    const [{ data: recipeData, error: recipeError }, { data: ingredientData, error: ingredientError }, available] = await Promise.all([
      supabase
        .from('recipes')
        .select('*, recipe_ingredients(id, quantity, unit, notes, ingredient:ingredients(id, name, category, default_unit)), recipe_steps(id, step_number, instruction)')
        .order('name'),
      supabase.from('ingredients').select('id, name, category, default_unit').order('name'),
      loadAvailableFoods(),
    ])
    // Las calorías no frenan la carga de las recetas.
    void loadNutritionProfiles().then(setProfiles)

    if (recipeError || ingredientError) {
      setError(friendlyError(recipeError ?? ingredientError, 'No se pudieron cargar los datos.'))
    } else {
      const normalized = ((recipeData ?? []) as unknown as Recipe[]).map((recipe) => ({
        ...recipe,
        recipe_ingredients: [...(recipe.recipe_ingredients ?? [])],
        recipe_steps: [...(recipe.recipe_steps ?? [])].sort((a, b) => a.step_number - b.step_number),
      }))
      setRecipes(normalized)
      setIngredients((ingredientData ?? []) as Ingredient[])
      setFoods(available)
    }
    setLoading(false)
  }, [])

  useEffect(() => { void loadData() }, [loadData])
  useRefreshOnReturn(loadData)
  useTutorial('recetas', !loading && mode === 'list' && !importOpen)

  const filteredRecipes = recipes.filter((recipe) => matchesSearch(recipe.name, search))

  const nutritionById = useMemo(() => new Map<string, RecipeNutrition>(recipes.map((recipe) => [recipe.id, recipeNutrition(recipe,
    recipe.recipe_ingredients.map((item) => ({
      profile: profiles.byProduct.get(item.ingredient.id), name: item.ingredient.name, quantity: Number(item.quantity), unit: item.unit,
    })))])), [recipes, profiles])

  // En el formulario: el cálculo con los ingredientes tal como están ahora.
  const formCalculation = useMemo(() => {
    const lines: NutritionLine[] = form.ingredients
      .filter((item) => item.name.trim() && Number(item.quantity) > 0)
      .map((item) => ({
        profile: (item.ingredientId ? profiles.byProduct.get(item.ingredientId) : undefined) ?? profiles.foodByName(item.name),
        name: item.name.trim(), quantity: Number(item.quantity), unit: item.unit,
      }))
    return calculatedRecipe(lines, Number(form.servings) || 1)
  }, [form.ingredients, form.servings, profiles])
  const formHasManual = [form.calories, form.protein, form.carbs, form.fiber, form.fat, form.sugar].some((value) => value.trim() !== '')

  const startCreate = () => {
    setEditingId(null)
    setForm(emptyForm())
    setSavedSnapshot(JSON.stringify(emptyForm()))
    setError(null)
    setMode('form')
  }

  const startEdit = (recipe: Recipe) => {
    setEditingId(recipe.id)
    const loaded: FormState = {
      name: recipe.name,
      description: recipe.description ?? '',
      preparationMinutes: recipe.preparation_minutes?.toString() ?? '',
      servings: recipe.base_servings.toString(),
      calories: recipe.calories_per_serving?.toString() ?? '',
      protein: recipe.protein_g_per_serving?.toString() ?? '',
      carbs: recipe.carbs_g_per_serving?.toString() ?? '',
      fiber: recipe.fiber_g_per_serving?.toString() ?? '',
      fat: recipe.fat_g_per_serving?.toString() ?? '',
      sugar: recipe.sugar_g_per_serving?.toString() ?? '',
      ingredients: recipe.recipe_ingredients.map((item) => ({
        ingredientId: item.ingredient.id,
        name: item.ingredient.name,
        category: item.ingredient.category ?? 'Otros',
        quantity: item.quantity.toString(),
        unit: item.unit,
        notes: item.notes ?? '',
        isNew: false,
      })),
      steps: recipe.recipe_steps.length ? recipe.recipe_steps.map((step) => step.instruction) : [''],
    }
    setForm(loaded)
    setSavedSnapshot(JSON.stringify(loaded))
    setError(null)
    setMode('form')
  }

  // Rellena el formulario con la receta leída; nada se guarda hasta pulsar «Guardar».
  const applyImport = (text: string, source: string) => {
    const parsed = parseRecipeText(text)
    if (!parsed.name && !parsed.ingredients.length) {
      setImportError('No he encontrado una receta en ese texto. Comprueba que tenga un apartado «Ingredientes».')
      return
    }
    const drafts: IngredientDraft[] = []
    for (const item of parsed.ingredients) {
      const match = matchCatalogName(item.name, ingredients)
      const draft: IngredientDraft = match
        ? { ingredientId: match.item.id, name: match.item.name, category: match.item.category ?? 'Otros', quantity: String(item.quantity), unit: item.unit, notes: [match.extra, item.notes].filter(Boolean).join(', '), isNew: false }
        : { ingredientId: '', name: item.name, category: guessCategory(item.name), quantity: String(item.quantity), unit: item.unit, notes: item.notes, isNew: true }
      // El mismo alimento dos veces con la misma unidad (p. ej. «Tomate maduro» y «Tomate rallado»): se suman.
      const same = drafts.find((other) => other.unit === draft.unit && other.name.toLocaleLowerCase('es') === draft.name.toLocaleLowerCase('es'))
      if (same) {
        same.quantity = String(Math.round((Number(same.quantity) + Number(draft.quantity)) * 100) / 100)
        same.notes = [same.notes, draft.notes].filter(Boolean).join('; ')
      } else drafts.push(draft)
    }
    setEditingId(null)
    setForm({
      ...emptyForm(),
      name: parsed.name,
      description: parsed.description,
      preparationMinutes: parsed.preparationMinutes?.toString() ?? '',
      servings: parsed.servings?.toString() ?? '1',
      ingredients: drafts,
      steps: parsed.steps.length ? parsed.steps : [''],
    })
    setImportNotice({
      source,
      unread: parsed.unread,
      newCount: drafts.filter((item) => item.isNew).length,
      duplicate: recipes.some((recipe) => recipe.name.toLocaleLowerCase('es') === parsed.name.toLocaleLowerCase('es')),
    })
    setSavedSnapshot(JSON.stringify(emptyForm()))
    setImportOpen(false)
    setImportText('')
    setImportError(null)
    setError(null)
    setMode('form')
  }

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImporting(true)
    setImportError(null)
    try {
      const lower = file.name.toLowerCase()
      let text: string
      if (lower.endsWith('.docx')) {
        const { extractDocxText } = await import('../lib/recipe-docx')
        text = await extractDocxText(await file.arrayBuffer())
      } else if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const { extractPdfText } = await import('../lib/receipt-pdf')
        text = await extractPdfText(file)
      } else if (lower.endsWith('.doc')) {
        throw new Error('Los .doc antiguos no se pueden leer. Guárdalo como .docx o PDF, o copia y pega el texto.')
      } else {
        text = await file.text()
      }
      if (!text.trim()) throw new Error('El archivo no tiene texto. Si es un PDF escaneado, copia y pega el texto.')
      applyImport(text, file.name)
    } catch (cause) {
      setImportError(friendlyError(cause, 'No se pudo leer el archivo.'))
    } finally {
      setImporting(false)
    }
  }

  const saveRecipe = async (event: FormEvent) => {
    event.preventDefault()
    await persistRecipe()
  }

  // Guarda la receta del formulario. Devuelve false si falta algo o falla el guardado.
  const persistRecipe = async (): Promise<boolean> => {
    if (!supabase) return false
    const invalid = (message: string) => { setError(message); return false }
    if (!form.name.trim()) return invalid('La receta necesita un nombre.')
    if (Number(form.servings) <= 0) return invalid('Las raciones deben ser mayores que cero.')
    if (form.ingredients.some((item) => !item.name.trim() || Number(item.quantity) <= 0)) return invalid('Revisa los ingredientes y sus cantidades.')
    const ingredientKeys = form.ingredients.map((item) => `${item.ingredientId || item.name.trim().toLocaleLowerCase('es')}:${item.unit}`)
    const repeated = form.ingredients.find((_, index) => ingredientKeys.indexOf(ingredientKeys[index]) !== index)
    if (repeated) return invalid(`“${repeated.name.trim()}” aparece dos veces con la misma unidad. Júntalo en una sola línea.`)

    setSaving(true)
    setError(null)

    // Todo se guarda en una sola transacción (función save_recipe): si algo falla, la receta queda como estaba.
    const recipe = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      preparation_minutes: numberOrNull(form.preparationMinutes),
      base_servings: Number(form.servings),
      calories_per_serving: numberOrNull(form.calories),
      protein_g_per_serving: numberOrNull(form.protein),
      carbs_g_per_serving: numberOrNull(form.carbs),
      fiber_g_per_serving: numberOrNull(form.fiber),
      fat_g_per_serving: numberOrNull(form.fat),
      sugar_g_per_serving: numberOrNull(form.sugar),
    }
    const ingredientRows = form.ingredients.map((item) => ({
      ingredient_id: item.ingredientId || null,
      name: item.name.trim(),
      category: item.category || 'Otros',
      quantity: Number(item.quantity),
      unit: item.unit,
      notes: item.notes.trim() || null,
    }))
    const steps = form.steps.map((step) => step.trim()).filter(Boolean)

    const { error: saveError } = await supabase.rpc('save_recipe', {
      p_recipe_id: editingId,
      p_recipe: recipe,
      p_ingredients: ingredientRows,
      p_steps: steps,
    })
    if (saveError) {
      setError(friendlyError(saveError, 'No se pudo guardar la receta.', { duplicate: 'Hay un ingrediente repetido con la misma unidad. Júntalos en una sola línea.' }))
      setSaving(false)
      return false
    }

    setSaving(false)
    setLeaveGuard(null)
    setMode('list')
    setImportNotice(null)
    setForm(emptyForm())
    setSavedSnapshot(JSON.stringify(emptyForm()))
    setEditingId(null)
    await loadData()
    return true
  }

  const leaveForm = () => {
    setLeaveGuard(null)
    setConfirmBack(false)
    setMode('list')
    setImportNotice(null)
  }

  // Cambios sin guardar: se avisa al cambiar de sección, al volver a la lista y al cerrar la página.
  const dirty = mode === 'form' && JSON.stringify(form) !== savedSnapshot
  const guardName = form.name.trim() ? `la receta «${form.name.trim()}»` : 'la receta'
  useEffect(() => {
    if (!dirty) { setLeaveGuard(null); return }
    setLeaveGuard({ what: guardName, save: persistRecipe })
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  })
  useEffect(() => () => setLeaveGuard(null), [])

  const deleteRecipe = async (recipe: Recipe) => {
    if (!supabase || !window.confirm(`¿Eliminar “${recipe.name}”?`)) return
    const { error: deleteError } = await supabase.from('recipes').delete().eq('id', recipe.id)
    if (deleteError) setError(friendlyError(deleteError, 'No se pudo eliminar la receta.', { inUse: 'No se puede eliminar porque esta receta está en el menú. Quítala antes del menú.' }))
    else await loadData()
  }

  if (mode === 'form') {
    return (
      <form onSubmit={saveRecipe} className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => { if (dirty) setConfirmBack(true); else leaveForm() }} className="grid h-10 w-10 place-items-center rounded-xl border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50">
              <ChevronLeft size={19} />
            </button>
            <div>
              <p className="text-sm font-medium text-neutral-500">Recetas</p>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">{editingId ? 'Editar receta' : importNotice ? 'Receta importada' : 'Nueva receta'}</h1>
            </div>
          </div>
          <button disabled={saving} className="rounded-2xl bg-marca px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>

        {error && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {confirmBack && <UnsavedChangesDialog guard={{ what: guardName, save: persistRecipe }} onStay={() => setConfirmBack(false)} onLeave={leaveForm} />}

        {importNotice && (
          <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <p>Receta leída de «{importNotice.source}». Revisa ingredientes, cantidades y pasos antes de guardar; nada se guarda hasta pulsar «Guardar».</p>
            {importNotice.newCount > 0 && <p className="text-emerald-800">{importNotice.newCount === 1 ? '1 ingrediente no está' : `${importNotice.newCount} ingredientes no están`} en tu catálogo: se {importNotice.newCount === 1 ? 'creará' : 'crearán'} al guardar con la categoría indicada.</p>}
            {importNotice.duplicate && <p className="font-medium text-amber-800">Ya tienes una receta con este nombre: al guardar se creará otra.</p>}
            {importNotice.unread.length > 0 && <div className="text-amber-800"><p className="font-medium">No se han podido leer como ingredientes (añádelos a mano si hace falta):</p><ul className="mt-1 list-disc pl-5">{importNotice.unread.map((line) => <li key={line}>{line}</li>)}</ul></div>}
          </div>
        )}

        <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold">Información básica</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium">Nombre</label>
              <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 outline-none focus:border-neutral-400" />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium">Descripción</label>
              <textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="w-full resize-none rounded-xl border border-neutral-200 px-3.5 py-2.5 outline-none focus:border-neutral-400" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Tiempo de preparación (min)</label>
              <NumberInput kind="minutes" value={form.preparationMinutes} onValueChange={(input) => setForm({ ...form, preparationMinutes: input })} className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 outline-none focus:border-neutral-400" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Raciones base</label>
              <NumberInput kind="servings" required value={form.servings} onValueChange={(input) => setForm({ ...form, servings: input })} className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 outline-none focus:border-neutral-400" />
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Ingredientes</h2>
              <p className="mt-1 text-sm text-neutral-500">Las cantidades corresponden a las raciones base.</p>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, ingredients: [...form.ingredients, { ingredientId: '', name: '', category: 'Otros', quantity: '', unit: 'g', notes: '', isNew: true }] })}
              className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-sm font-medium hover:bg-neutral-50"
            >
              <Plus size={16} /> Añadir
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {form.ingredients.length === 0 && <p className="rounded-2xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-400">Añade los ingredientes de la receta.</p>}
            {form.ingredients.map((item, index) => (
              <IngredientEditor
                key={index}
                value={item}
                ingredients={ingredients}
                foods={foods}
                onChange={(next) => setForm({ ...form, ingredients: form.ingredients.map((current, itemIndex) => itemIndex === index ? next : current) })}
                onRemove={() => setForm({ ...form, ingredients: form.ingredients.filter((_, itemIndex) => itemIndex !== index) })}
              />
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Pasos</h2>
            <button type="button" onClick={() => setForm({ ...form, steps: [...form.steps, ''] })} className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-sm font-medium hover:bg-neutral-50"><Plus size={16} /> Paso</button>
          </div>
          <div className="mt-4 space-y-3">
            {form.steps.map((step, index) => (
              <div key={index} className="flex gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neutral-100 text-sm font-semibold text-neutral-500">{index + 1}</span>
                <textarea
                  rows={2}
                  value={step}
                  onChange={(event) => setForm({ ...form, steps: form.steps.map((current, stepIndex) => stepIndex === index ? event.target.value : current) })}
                  className="min-h-10 flex-1 resize-y rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-400"
                />
                {form.steps.length > 1 && <button type="button" onClick={() => setForm({ ...form, steps: form.steps.filter((_, stepIndex) => stepIndex !== index) })} className="grid h-10 w-10 place-items-center rounded-xl text-neutral-400 hover:bg-neutral-50 hover:text-red-500"><X size={17} /></button>}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-semibold">Información nutricional</h2>
            <p className="mt-1 text-sm text-neutral-500">Por ración. Si lo dejas vacío, se calcula con los ingredientes.</p>
          </div>
          <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Calculado con los ingredientes (aprox.)</p>
              {formHasManual && formCalculation.source === 'calculated' && <button type="button" onClick={() => setForm({ ...form, calories: '', protein: '', carbs: '', fiber: '', fat: '', sugar: '' })} className="rounded-xl bg-marca px-3 py-1.5 font-medium text-white"><span className="text-xs">Usar el cálculo</span></button>}
            </div>
            {formCalculation.source === 'calculated'
              ? <div className="mt-2"><MainNutrients values={formCalculation.perServing} /></div>
              : <p className="mt-2 text-xs leading-5 text-neutral-500">Aún no se puede calcular: ningún ingrediente tiene calorías{form.ingredients.length ? '' : ' (añade ingredientes)'}.</p>}
            {formHasManual && <p className="mt-2 text-xs leading-5 text-amber-800">Ahora mandan los valores escritos a mano (abajo). Con «Usar el cálculo» se vacían y la receta usa el cálculo.</p>}
            {formCalculation.missing.length > 0 && <div className="mt-2"><MissingNotes nutrition={formCalculation} /></div>}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3">
            {[
              ['Calorías', 'calories', 'kcal'], ['Proteínas', 'protein', 'g'], ['Carbohidratos', 'carbs', 'g'],
              ['Fibra', 'fiber', 'g'], ['Grasas', 'fat', 'g'], ['Azúcar', 'sugar', 'g'],
            ].map(([label, key, suffix]) => (
              <label key={key} className="text-sm font-medium">
                {label}
                <div className="mt-1.5 flex items-center rounded-xl border border-neutral-200 bg-white pr-3 focus-within:border-neutral-400">
                  <NumberInput
                    kind="nutrition"
                    value={form[key as keyof Pick<FormState, 'calories' | 'protein' | 'carbs' | 'fiber' | 'fat' | 'sugar'>] as string}
                    onValueChange={(input) => setForm({ ...form, [key]: input })}
                    className="min-w-0 flex-1 rounded-xl px-3.5 py-2.5 outline-none"
                  />
                  <span className="text-xs text-neutral-400">{suffix}</span>
                </div>
              </label>
            ))}
          </div>
        </section>
      </form>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-neutral-500">Tu colección</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-neutral-950">Recetas</h1>
        </div>
        <div className="flex gap-2">
          <button data-tour="recetas-importar" onClick={() => { setImportOpen(true); setImportError(null) }} className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 sm:flex-none">
            <FileUp size={17} /> Importar receta
          </button>
          <button data-tour="recetas-nueva" onClick={startCreate} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white hover:bg-marca-oscuro sm:flex-none">
            <Plus size={17} /> Nueva receta
          </button>
        </div>
      </div>

      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && !importing && setImportOpen(false)}>
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Importar receta</h2>
                <p className="mt-1 text-sm text-neutral-500">Sube un documento (Word .docx, PDF o texto) o pega la receta. Se lee en tu dispositivo y podrás revisarla antes de guardar.</p>
              </div>
              <button type="button" disabled={importing} onClick={() => setImportOpen(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-neutral-400 hover:bg-neutral-100" aria-label="Cerrar"><X size={19} /></button>
            </div>
            <label className={`mt-5 flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-marca px-5 py-3 text-sm font-semibold text-white ${importing ? 'opacity-60' : ''}`}>
              {importing ? <><LoaderCircle className="animate-spin" size={18} /> Leyendo…</> : <><FileUp size={18} /> Elegir documento</>}
              <input type="file" disabled={importing} accept=".docx,.pdf,.txt,.md,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => void importFile(event)} className="hidden" />
            </label>
            <div className="my-4 flex items-center gap-3 text-xs text-neutral-400"><span className="h-px flex-1 bg-neutral-200" />o pega el texto<span className="h-px flex-1 bg-neutral-200" /></div>
            <textarea rows={8} value={importText} onChange={(event) => setImportText(event.target.value)} placeholder={'Nombre de la receta\nPara 2 personas\n\nIngredientes\n400 g de alubias cocidas\n1 cebolla\n\nPreparación\n1. Pica la cebolla…'} className="w-full rounded-2xl border border-neutral-200 px-3.5 py-3 text-sm outline-none focus:border-neutral-400" />
            {importError && <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{importError}</div>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" disabled={importing} onClick={() => setImportOpen(false)} className="rounded-2xl px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">Cancelar</button>
              <button type="button" disabled={importing || !importText.trim()} onClick={() => applyImport(importText, 'el texto pegado')} className="rounded-2xl bg-marca px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40">Leer receta</button>
            </div>
          </div>
        </div>
      )}

      <div data-tour="recetas-buscar" className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={17} />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar receta…" className="w-full rounded-2xl border border-neutral-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-neutral-400" />
      </div>

      {error && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-400">Cargando recetas…</div>
      ) : filteredRecipes.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center shadow-sm">
          <ChefIcon />
          <h2 className="mt-4 text-lg font-semibold">{recipes.length ? 'No hay coincidencias' : 'Todavía no tienes recetas'}</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-neutral-500">{recipes.length ? 'Prueba con otro nombre.' : 'Crea tu primera receta para empezar a planificar el menú semanal.'}</p>
          {!recipes.length && <button onClick={startCreate} className="mt-5 rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white">Crear primera receta</button>}
        </div>
      ) : (
        <div data-tour="recetas-lista" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRecipes.map((recipe) => (
            <article key={recipe.id} className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-neutral-900">{recipe.name}</h2>
                  {recipe.description && <p className="mt-1 line-clamp-2 text-sm leading-5 text-neutral-500">{recipe.description}</p>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(recipe)} className="grid h-9 w-9 place-items-center rounded-xl text-neutral-400 hover:bg-neutral-50 hover:text-neutral-700" aria-label="Editar"><Pencil size={16} /></button>
                  <button onClick={() => void deleteRecipe(recipe)} className="grid h-9 w-9 place-items-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600" aria-label="Eliminar"><Trash2 size={16} /></button>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 text-xs text-neutral-500">
                <span className="rounded-full bg-neutral-100 px-2.5 py-1">{recipe.base_servings} raciones</span>
                {recipe.preparation_minutes !== null && <span className="flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1"><Clock3 size={12} /> {recipe.preparation_minutes} min</span>}
                <span className="rounded-full bg-neutral-100 px-2.5 py-1">{recipe.recipe_ingredients.length} ingredientes</span>
              </div>
              <RecipeNutritionSummary nutrition={nutritionById.get(recipe.id) ?? recipeNutrition(recipe, [])} />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function ChefIcon() {
  return <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-neutral-100 text-xl">🍳</div>
}
