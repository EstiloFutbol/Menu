import type { MeasurementUnit } from './domain'

// Ficha de un producto: nutrientes por 100 g (o 100 ml) y pesos para pasar
// cantidades a gramos. Un producto enlazado a la lista común toma los valores de
// la lista; los que cambie el hogar se guardan en el propio producto (columnas de
// ingredients) y mandan sobre los de la lista. Vacío en el producto = «lo de la
// lista». Un producto propio (sin enlazar) guarda ahí sus valores sin más.
// Ver docs/plan-catalogo-productos.md.

export type NutritionBasis = '100g' | '100ml'

export const nutrientFields = [
  { key: 'kcal', label: 'Energía', unit: 'kcal', decimals: 1, max: 900, sub: false },
  { key: 'protein_g', label: 'Proteínas', unit: 'g', decimals: 2, max: 100, sub: false },
  { key: 'carbs_g', label: 'Hidratos de carbono', unit: 'g', decimals: 2, max: 100, sub: false },
  { key: 'sugars_g', label: 'de los cuales, azúcares', unit: 'g', decimals: 2, max: 100, sub: true },
  { key: 'fat_g', label: 'Grasas', unit: 'g', decimals: 2, max: 100, sub: false },
  { key: 'saturated_fat_g', label: 'de las cuales, saturadas', unit: 'g', decimals: 2, max: 100, sub: true },
  { key: 'fiber_g', label: 'Fibra', unit: 'g', decimals: 2, max: 100, sub: false },
  { key: 'salt_g', label: 'Sal', unit: 'g', decimals: 2, max: 100, sub: false },
] as const

export const weightFields = [
  { key: 'unit_weight_g', label: 'Una unidad pesa', unit: 'g', decimals: 2, max: 999999 },
  { key: 'package_weight_g', label: 'Un envase pesa', unit: 'g', decimals: 2, max: 999999 },
] as const

export type NutrientKey = (typeof nutrientFields)[number]['key']
export type WeightKey = (typeof weightFields)[number]['key']
export type FactKey = NutrientKey | WeightKey

export const factKeys: FactKey[] = [...nutrientFields.map((field) => field.key), ...weightFields.map((field) => field.key)]

// Lo que guarda una fila (de foods o de ingredients). En ingredients todo puede
// estar vacío.
export type ProductFacts = { [key in FactKey]: number | null } & { nutrition_basis: NutritionBasis | null }

export const emptyFacts = (): ProductFacts => ({
  ...Object.fromEntries(factKeys.map((key) => [key, null])) as { [key in FactKey]: null },
  nutrition_basis: null,
})

// Saca de una fila solo las columnas de la ficha. PostgREST puede devolver los
// numeric como texto: se pasan a número.
export function pickFacts(row: { [key: string]: unknown }): ProductFacts {
  const facts = emptyFacts()
  for (const key of factKeys) {
    const value = row[key]
    const number = value === null || value === undefined || value === '' ? null : Number(value)
    facts[key] = number !== null && Number.isFinite(number) ? number : null
  }
  facts.nutrition_basis = row.nutrition_basis === '100ml' || row.nutrition_basis === '100g' ? row.nutrition_basis : null
  return facts
}

// Lo que vale de verdad: lo del producto y, si está vacío, lo de la lista.
export function effectiveFacts(own: ProductFacts, food: ProductFacts | null): ProductFacts {
  const result = emptyFacts()
  for (const key of factKeys) result[key] = own[key] ?? food?.[key] ?? null
  result.nutrition_basis = own.nutrition_basis ?? food?.nutrition_basis ?? null
  return result
}

// Qué guardar en el producto a partir de lo que hay en la ficha. Si está enlazado,
// solo lo que sea distinto de la lista (lo igual queda vacío, para que le lleguen
// las correcciones de la lista). Si es propio, todo; y la base solo si hay algún
// nutriente, para no guardar «por 100 g» en un producto sin datos.
export function factsToSave(values: ProductFacts, food: ProductFacts | null): ProductFacts {
  const result = emptyFacts()
  for (const key of factKeys) {
    const value = values[key]
    result[key] = food && value !== null && food[key] !== null && sameNumber(value, food[key]) ? null : value
  }
  if (food) {
    const foodBasis = food.nutrition_basis ?? '100g'
    result.nutrition_basis = values.nutrition_basis && values.nutrition_basis !== foodBasis ? values.nutrition_basis : null
  } else {
    const hasNutrients = nutrientFields.some((field) => values[field.key] !== null)
    result.nutrition_basis = hasNutrients ? values.nutrition_basis ?? '100g' : null
  }
  return result
}

// Los datos de la lista que el hogar ha cambiado en este producto.
export function changedFromList(values: ProductFacts, food: ProductFacts | null): Array<FactKey | 'nutrition_basis'> {
  if (!food) return []
  const saved = factsToSave(values, food)
  const changed: Array<FactKey | 'nutrition_basis'> = factKeys.filter((key) => saved[key] !== null)
  if (saved.nutrition_basis !== null) changed.push('nutrition_basis')
  return changed
}

// Avisos antes de guardar (la base de datos también lo comprueba).
export function factsProblems(values: ProductFacts): string[] {
  const problems: string[] = []
  for (const field of [...nutrientFields, ...weightFields]) {
    const value = values[field.key]
    if (value !== null && value > field.max) problems.push(`${capitalize(field.label)}: como mucho ${formatFact(field.max)} ${field.unit}.`)
  }
  if (values.sugars_g !== null && values.carbs_g !== null && values.sugars_g > values.carbs_g) {
    problems.push('Los azúcares no pueden ser más que los hidratos de carbono.')
  }
  if (values.saturated_fat_g !== null && values.fat_g !== null && values.saturated_fat_g > values.fat_g) {
    problems.push('Las grasas saturadas no pueden ser más que las grasas.')
  }
  for (const field of weightFields) {
    if (values[field.key] === 0) problems.push(`${capitalize(field.label)}: tiene que ser más de 0 g.`)
  }
  return problems
}

// 2.5 → «2,5»; 77 → «77».
export function formatFact(value: number | null): string {
  if (value === null) return ''
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2, useGrouping: false }).format(value)
}

export function basisLabel(basis: NutritionBasis | null): string {
  return basis === '100ml' ? '100 ml' : '100 g'
}

function sameNumber(a: number, b: number | null) {
  return b !== null && Math.abs(a - b) < 0.0001
}

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase('es') + text.slice(1)
}

// ---------------------------------------------------------------------------
// Cálculo de calorías y nutrientes (fase 3). Siempre son valores aproximados.


export type Totals = Record<NutrientKey, number>

// Lo que hace falta de un producto para calcular: sus valores de verdad (los del
// hogar o, si no, los de la lista) y cuánto pesa 1 ml.
export type NutritionProfile = { name: string; facts: ProductFacts; density: number | null }

export type NutritionLine = { profile: NutritionProfile | null | undefined; name?: string; quantity: number; unit: MeasurementUnit }

export type MissingReason = 'sin-datos' | 'sin-peso-unidad' | 'sin-peso-envase'
export type MissingLine = { name: string; reason: MissingReason }
export type NutritionResult = { totals: Totals; missing: MissingLine[]; counted: number }

// Medidas de cocina en ml.
const kitchenMl: Partial<Record<MeasurementUnit, number>> = { ml: 1, l: 1000, cucharada: 15, cucharadita: 5, taza: 240 }

export const zeroTotals = (): Totals => Object.fromEntries(nutrientFields.map((field) => [field.key, 0])) as Totals

// Cuánto es una línea en gramos y en ml. null + motivo si falta un peso.
export function lineAmount(quantity: number, unit: MeasurementUnit, profile: NutritionProfile): { grams: number; ml: number } | MissingReason {
  const density = profile.density ?? 1
  const ml = kitchenMl[unit]
  if (ml !== undefined) return { ml: quantity * ml, grams: quantity * ml * density }
  let grams: number
  if (unit === 'g') grams = quantity
  else if (unit === 'kg') grams = quantity * 1000
  else if (unit === 'unidad') {
    if (!profile.facts.unit_weight_g) return 'sin-peso-unidad'
    grams = quantity * profile.facts.unit_weight_g
  } else {
    if (!profile.facts.package_weight_g) return 'sin-peso-envase'
    grams = quantity * profile.facts.package_weight_g
  }
  return { grams, ml: grams / density }
}

// Suma las líneas que se pueden contar. Una línea cuenta si su producto tiene al
// menos las calorías; los demás nutrientes que falten cuentan como 0.
export function sumNutrition(lines: NutritionLine[]): NutritionResult {
  const totals = zeroTotals()
  const missing: MissingLine[] = []
  let counted = 0
  for (const line of lines) {
    const name = line.profile?.name ?? line.name ?? 'Producto'
    if (!line.profile || line.profile.facts.kcal === null) {
      missing.push({ name, reason: 'sin-datos' })
      continue
    }
    const amount = lineAmount(line.quantity, line.unit, line.profile)
    if (typeof amount === 'string') {
      missing.push({ name, reason: amount })
      continue
    }
    const factor = (line.profile.facts.nutrition_basis === '100ml' ? amount.ml : amount.grams) / 100
    for (const field of nutrientFields) totals[field.key] += (line.profile.facts[field.key] ?? 0) * factor
    counted++
  }
  return { totals, missing, counted }
}

export function scaleTotals(totals: Partial<Totals>, factor: number): Partial<Totals> {
  return Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, (value ?? 0) * factor])) as Partial<Totals>
}

export function missingText(item: MissingLine): string {
  if (item.reason === 'sin-peso-unidad') return `falta el peso de 1 unidad de «${item.name}»`
  if (item.reason === 'sin-peso-envase') return `falta el peso del envase de «${item.name}»`
  return `«${item.name}» no tiene calorías (enlázalo con la lista común o escríbelas en su ficha)`
}

// Valores de una receta por ración. Si la receta tiene valores escritos a mano,
// mandan esos; si no, se calculan con sus ingredientes.
export type RecipeNutritionInput = {
  base_servings: number
  calories_per_serving?: number | null
  protein_g_per_serving?: number | null
  carbs_g_per_serving?: number | null
  fiber_g_per_serving?: number | null
  fat_g_per_serving?: number | null
  sugar_g_per_serving?: number | null
}

export type RecipeNutrition = {
  source: 'manual' | 'calculated' | 'none'
  perServing: Partial<Totals>
  // Solo en el cálculo: el total de la receta y lo que no se ha podido contar.
  total: Totals | null
  missing: MissingLine[]
}

export function manualPerServing(recipe: RecipeNutritionInput): Partial<Totals> | null {
  const pairs: Array<[NutrientKey, number | null | undefined]> = [
    ['kcal', recipe.calories_per_serving], ['protein_g', recipe.protein_g_per_serving], ['carbs_g', recipe.carbs_g_per_serving],
    ['sugars_g', recipe.sugar_g_per_serving], ['fat_g', recipe.fat_g_per_serving], ['fiber_g', recipe.fiber_g_per_serving],
  ]
  const values = pairs.filter(([, value]) => value !== null && value !== undefined && Number.isFinite(Number(value)))
  return values.length ? Object.fromEntries(values.map(([key, value]) => [key, Number(value)])) as Partial<Totals> : null
}

export function calculatedRecipe(lines: NutritionLine[], servings: number): RecipeNutrition {
  const result = sumNutrition(lines)
  if (!result.counted) return { source: 'none', perServing: {}, total: null, missing: result.missing }
  return { source: 'calculated', perServing: scaleTotals(result.totals, 1 / (servings > 0 ? servings : 1)), total: result.totals, missing: result.missing }
}

export function recipeNutrition(recipe: RecipeNutritionInput, lines: NutritionLine[]): RecipeNutrition {
  const manual = manualPerServing(recipe)
  if (manual) return { source: 'manual', perServing: manual, total: null, missing: [] }
  return calculatedRecipe(lines, Number(recipe.base_servings))
}

// Total de un día por persona: una ración de cada receta y, de los productos sueltos,
// la parte de una persona (la cantidad entre las raciones de siempre del hogar).
export type DayMeal = {
  meal: string
  eatingOut: boolean
  recipes: Array<{ name: string; nutrition: RecipeNutrition }>
  products: NutritionLine[]
}

export type DayNutrition = {
  totals: Partial<Totals>
  meals: Array<{ meal: string; kcal: number | null; eatingOut: boolean }>
  // Lo que no se ha podido contar, ya explicado.
  notes: string[]
  hasData: boolean
}

export function dayNutrition(meals: DayMeal[], householdServings: number): DayNutrition {
  const totals: Partial<Totals> = {}
  const notes: string[] = []
  const shares = householdServings > 0 ? householdServings : 1
  let hasData = false
  const add = (values: Partial<Totals>) => {
    for (const [key, value] of Object.entries(values) as Array<[NutrientKey, number | undefined]>) {
      if (value !== undefined) totals[key] = (totals[key] ?? 0) + value
    }
  }
  const mealRows = meals.map((meal) => {
    if (meal.eatingOut) {
      notes.push(`${meal.meal} fuera: sin contar.`)
      return { meal: meal.meal, kcal: null, eatingOut: true }
    }
    let kcal: number | null = null
    for (const recipe of meal.recipes) {
      if (recipe.nutrition.source === 'none' || recipe.nutrition.perServing.kcal === undefined) {
        notes.push(`«${recipe.name}» no tiene calorías.`)
        continue
      }
      if (recipe.nutrition.missing.length) notes.push(`En «${recipe.name}», ${recipe.nutrition.missing.map(missingText).join('; ')}.`)
      add(recipe.nutrition.perServing)
      kcal = (kcal ?? 0) + recipe.nutrition.perServing.kcal
      hasData = true
    }
    if (meal.products.length) {
      const products = sumNutrition(meal.products)
      for (const item of products.missing) notes.push(`${capitalize(missingText(item))}.`)
      if (products.counted) {
        const share = scaleTotals(products.totals, 1 / shares)
        add(share)
        kcal = (kcal ?? 0) + (share.kcal ?? 0)
        hasData = true
      }
    }
    return { meal: meal.meal, kcal, eatingOut: false }
  })
  return { totals, meals: mealRows, notes: [...new Set(notes)], hasData }
}

// «1.850», «25,4».
export function formatNutrient(key: NutrientKey, value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: key === 'kcal' ? 0 : 1, minimumFractionDigits: 0 }).format(value)
}
