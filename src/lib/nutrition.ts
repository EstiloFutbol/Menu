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
