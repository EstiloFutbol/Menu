import type { MeasurementUnit } from './domain'
import { factKeys, pickFacts, type ProductFacts } from './nutrition'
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
