import type { MeasurementUnit } from './domain'
import { effectiveFacts, factKeys, pickFacts, type NutritionProfile, type ProductFacts } from './nutrition'
import { normalizeSearch } from './search'
import { supabase } from './supabase'

// Lista común de alimentos (tabla foods): la misma para todos los hogares y solo de
// lectura. Al buscar un producto se ofrecen también los alimentos de la lista que el
// hogar aún no tiene (vista available_foods). Al elegir uno, use_food crea el
// producto del hogar ya enlazado y a partir de ahí se usa como cualquier otro.
// Ver docs/plan-catalogo-productos.md.

export type CatalogFood = {
  id: string
  code: string
  name: string
  category: string
  synonyms: string[]
  default_unit: MeasurementUnit
}

export type HouseholdProduct = { id: string; name: string; category: string | null; default_unit: MeasurementUnit | null }

// Los alimentos de la lista van en los buscadores con este prefijo, para no
// confundirlos con los productos del hogar.
const CATALOG_PREFIX = 'lista:'

export function catalogValue(foodId: string): string {
  return CATALOG_PREFIX + foodId
}

export function catalogFoodId(value: string): string | null {
  return value.startsWith(CATALOG_PREFIX) ? value.slice(CATALOG_PREFIX.length) : null
}

// Palabras extra para encontrar un alimento: «papa» encuentra «Patata».
export function foodKeywords(food: Pick<CatalogFood, 'synonyms'>): string | undefined {
  return food.synonyms.length ? food.synonyms.join(' ') : undefined
}

export function foodSearchText(food: Pick<CatalogFood, 'name' | 'synonyms'>): string {
  return [food.name, ...food.synonyms].join(' ')
}

// El alimento de la lista que se llama exactamente así (o tiene ese sinónimo), sin
// tener en cuenta mayúsculas ni tildes. Primero por nombre.
export function findFoodByName<T extends Pick<CatalogFood, 'name' | 'synonyms'>>(foods: T[], name: string): T | undefined {
  const wanted = normalizeSearch(name)
  if (!wanted) return undefined
  return foods.find((food) => normalizeSearch(food.name) === wanted)
    ?? foods.find((food) => food.synonyms.some((synonym) => normalizeSearch(synonym) === wanted))
}

// Los alimentos de la lista que el hogar aún no tiene. Si algo falla, la app sigue
// funcionando igual que antes, solo con los productos del hogar.
export async function loadAvailableFoods(): Promise<CatalogFood[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('available_foods').select('id,code,name,category,synonyms,default_unit').order('name')
  if (error) return []
  return (data ?? []) as CatalogFood[]
}

// Toda la lista (sin los retirados), con nutrientes y pesos, para la ficha de los
// productos. Si algo falla, la ficha funciona sin la lista.
export type ListFood = CatalogFood & { facts: ProductFacts }

export async function loadAllFoods(): Promise<ListFood[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('foods')
    .select(`id,code,name,category,synonyms,default_unit,nutrition_basis,${factKeys.join(',')}`)
    .is('retired_at', null)
    .order('name')
  if (error) return []
  return ((data ?? []) as unknown as Array<CatalogFood & Record<string, unknown>>).map((row) => ({
    id: row.id, code: row.code, name: row.name, category: row.category, synonyms: row.synonyms ?? [], default_unit: row.default_unit,
    facts: pickFacts(row),
  }))
}

// Empieza a usar un alimento de la lista: devuelve el producto del hogar (nuevo o el
// que ya tenía).
export async function startUsingFood(foodId: string): Promise<HouseholdProduct> {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { data, error } = await supabase.rpc('use_food', { p_food_id: foodId }).single()
  if (error || !data) throw error ?? new Error('No se pudo añadir el alimento.')
  const row = data as HouseholdProduct
  return { id: row.id, name: row.name, category: row.category, default_unit: row.default_unit }
}

// Añade un producto a la lista local, ordenada por nombre, sin repetirlo.
export function withProduct<T extends { id: string; name: string }>(products: T[], product: T): T[] {
  return [...products.filter((item) => item.id !== product.id), product].sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

// Sugerencia para enlazar un producto del hogar con la lista (pantalla «Enlazar tus
// productos»). Nunca se aplica sola: solo se propone.
//  1. El alimento que se llama igual (o tiene ese sinónimo).
//  2. Si no, el alimento cuyo nombre o sinónimo está entero dentro del nombre del
//     producto, palabra a palabra y sin importar plurales: «Lomo de salmón noruego» →
//     Salmón; «Tomates cherry» → Tomate cherry antes que Tomate (gana el más largo).
// foods: solo los que se pueden enlazar (los que el hogar aún no tiene enlazados).
export function suggestFood<T extends Pick<CatalogFood, 'name' | 'synonyms'>>(foods: T[], productName: string): T | undefined {
  const exact = findFoodByName(foods, productName)
  if (exact) return exact
  const productWords = searchWords(productName)
  if (!productWords.length) return undefined
  let best: { food: T; length: number } | undefined
  for (const food of foods) {
    for (const text of [food.name, ...food.synonyms]) {
      const words = searchWords(text)
      if (!words.length || !containsWords(productWords, words)) continue
      const length = words.join(' ').length
      if (!best || length > best.length) best = { food, length }
    }
  }
  return best?.food
}

// Palabras sin tildes ni mayúsculas, en singular aproximado («tomates» → «tomate»,
// «limones» → «limon»). Se quitan «de», «del», «la»… para que «Lomo de salmón» encuentre «Salmón».
const fillerWords = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'en', 'y', 'al'])
function searchWords(text: string): string[] {
  return normalizeSearch(text).replace(/[^a-z0-9ñ ]/g, ' ').split(' ')
    .filter((word) => word && !fillerWords.has(word))
    .map(singular)
}

function singular(word: string): string {
  if (word.length > 4 && /[^aeiou]es$/.test(word)) return word.slice(0, -2)
  if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1)
  return word
}

function containsWords(haystack: string[], needle: string[]): boolean {
  for (let start = 0; start + needle.length <= haystack.length; start++) {
    if (needle.every((word, index) => haystack[start + index] === word)) return true
  }
  return false
}

// Lo necesario para calcular calorías: para cada producto del hogar, sus valores
// (los del hogar o, si no, los de la lista) y, para los alimentos de la lista aún
// sin usar, los suyos (por nombre, para recetas con ingredientes aún sin guardar).
// Si algo falla, no hay cálculo (la app sigue igual).
export type NutritionProfiles = { byProduct: Map<string, NutritionProfile>; foodByName: (name: string) => NutritionProfile | undefined }

export const emptyProfiles = (): NutritionProfiles => ({ byProduct: new Map(), foodByName: () => undefined })

export async function loadNutritionProfiles(): Promise<NutritionProfiles> {
  if (!supabase) return emptyProfiles()
  const columns = `nutrition_basis,density_g_ml,${factKeys.join(',')}`
  const [products, foods] = await Promise.all([
    supabase.from('ingredients').select(`id,name,food_id,${columns}`),
    supabase.from('foods').select(`id,name,synonyms,retired_at,${columns}`),
  ])
  if (products.error || foods.error) return emptyProfiles()
  type Row = Record<string, unknown> & { id: string; name: string; density_g_ml: unknown }
  const density = (value: unknown) => (value === null || value === undefined || !Number(value) ? null : Number(value))
  const foodRows = (foods.data ?? []) as unknown as Array<Row & { synonyms: string[] | null; retired_at: string | null }>
  const foodsById = new Map(foodRows.map((row) => [row.id, row]))
  const byProduct = new Map<string, NutritionProfile>()
  for (const row of (products.data ?? []) as unknown as Array<Row & { food_id: string | null }>) {
    const food = row.food_id ? foodsById.get(row.food_id) : undefined
    byProduct.set(row.id, {
      name: row.name,
      facts: effectiveFacts(pickFacts(row), food ? pickFacts(food) : null),
      density: density(row.density_g_ml) ?? (food ? density(food.density_g_ml) : null),
    })
  }
  const active = foodRows.filter((row) => !row.retired_at).map((row) => ({ name: row.name, synonyms: row.synonyms ?? [], row }))
  return {
    byProduct,
    foodByName: (name) => {
      const match = findFoodByName(active, name)
      return match ? { name, facts: pickFacts(match.row), density: density(match.row.density_g_ml) } : undefined
    },
  }
}
