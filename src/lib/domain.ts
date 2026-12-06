export type MeasurementUnit = 'g' | 'kg' | 'ml' | 'l' | 'unidad' | 'cucharada' | 'cucharadita' | 'taza' | 'lata' | 'paquete'

export type PantryVisibilityItem = {
  quantity: number | null
  status: 'tengo' | 'queda_poco' | 'no_tengo' | null
}

export function convertCompatibleQuantity(quantity: number, from: MeasurementUnit, to: MeasurementUnit) {
  if (from === to) return quantity
  if (from === 'g' && to === 'kg') return quantity / 1000
  if (from === 'kg' && to === 'g') return quantity * 1000
  if (from === 'ml' && to === 'l') return quantity / 1000
  if (from === 'l' && to === 'ml') return quantity * 1000
  return null
}

export function shouldShowPantryItem(item: PantryVisibilityItem) {
  if (item.quantity !== null) return item.quantity > 0
  return item.status !== 'no_tengo'
}

// Cuánto hay de un producto en la despensa, para verlo al planificar el menú.
// 'hint' es para la lista de productos («tienes 500 g») y 'line' para debajo del producto elegido.
export type PantryStockRow = PantryVisibilityItem & { unit: MeasurementUnit | null }
const countUnits: MeasurementUnit[] = ['unidad', 'cucharada', 'cucharadita', 'taza', 'lata', 'paquete']

export function formatPantryAmount(quantity: number, unit: MeasurementUnit | null) {
  if (!unit) return formatQuantity(quantity)
  const word = quantity !== 1 && countUnits.includes(unit) ? (unit === 'unidad' ? 'unidades' : `${unit}s`) : unit
  return `${formatQuantity(quantity)} ${word}`
}

// toShopping: si lo que falte irá a la lista de la compra (solo lo planificado a partir de mañana).
export function pantryStockText(row: PantryStockRow | undefined, kind: 'hint' | 'line', toShopping = true): string {
  if (!row || !shouldShowPantryItem(row)) return kind === 'hint' ? '' : toShopping ? 'No está en tu despensa: irá a la lista de la compra.' : 'No está en tu despensa.'
  if (row.quantity !== null) return kind === 'hint' ? `tienes ${formatPantryAmount(row.quantity, row.unit)}` : `En tu despensa: ${formatPantryAmount(row.quantity, row.unit)}.`
  if (row.status === 'queda_poco') return kind === 'hint' ? 'queda poco' : 'En tu despensa: queda poco.'
  return kind === 'hint' ? 'tienes' : 'En tu despensa: sí, sin cantidad apuntada.'
}

export type WeekStart = 0 | 1

// weekStartsOn: 1 = lunes (por defecto), 0 = domingo.
export function startOfWeek(date: Date, weekStartsOn: WeekStart = 1) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  result.setDate(result.getDate() - weekdayIndex(result, weekStartsOn))
  return result
}

// Posición (0-6) del día dentro de su semana según el día en que empieza.
export function weekdayIndex(date: Date, weekStartsOn: WeekStart = 1) {
  return (date.getDay() - weekStartsOn + 7) % 7
}

const WEEKDAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

// Nombres de los 7 días en el orden de la semana elegida.
export function weekdayNames(weekStartsOn: WeekStart = 1) {
  return Array.from({ length: 7 }, (_, index) => WEEKDAY_NAMES[(index + weekStartsOn) % 7])
}

export function addDays(date: Date, days: number) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  result.setDate(result.getDate() + days)
  return result
}

export function localDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export type PantryStock = {
  quantity: number | null
  unit: MeasurementUnit | null
  status: 'tengo' | 'queda_poco' | 'no_tengo' | null
}

export type PlannedLine = { ingredientId: string; quantity: number; unit: MeasurementUnit }
export type AggregatedNeed = { ingredientId: string; baseUnit: MeasurementUnit; needed: number }
export type NeedComparison = { have: number | null; missing: number; pantryCheckRequired: boolean }

// Peso y volumen se normalizan a g y ml; el resto de unidades se mantiene.
export function toBaseQuantity(quantity: number, unit: MeasurementUnit): { quantity: number; unit: MeasurementUnit } {
  if (unit === 'kg') return { quantity: quantity * 1000, unit: 'g' }
  if (unit === 'l') return { quantity: quantity * 1000, unit: 'ml' }
  return { quantity, unit }
}

export function areUnitsCompatible(a: MeasurementUnit, b: MeasurementUnit) {
  return toBaseQuantity(1, a).unit === toBaseQuantity(1, b).unit
}

// Suma lo planificado por producto y unidad base. Un mismo producto en unidades
// incompatibles (por ejemplo g y unidad) queda en dos necesidades separadas.
export function aggregateNeeds(lines: PlannedLine[]): AggregatedNeed[] {
  const needs = new Map<string, AggregatedNeed>()
  for (const line of lines) {
    const base = toBaseQuantity(line.quantity, line.unit)
    const key = `${line.ingredientId}:${base.unit}`
    const current = needs.get(key)
    needs.set(key, { ingredientId: line.ingredientId, baseUnit: base.unit, needed: (current?.needed ?? 0) + base.quantity })
  }
  return Array.from(needs.values())
}

// Compara una necesidad con la despensa. `have` es null cuando no se puede saber cuánto hay
// (despensa por estado o en una unidad incompatible); en ese caso hay que revisar la despensa.
export function compareNeedWithPantry(need: AggregatedNeed, pantry: PantryStock | undefined): NeedComparison {
  if (!pantry) return { have: 0, missing: need.needed, pantryCheckRequired: false }
  if (pantry.quantity != null && pantry.unit) {
    if (!areUnitsCompatible(pantry.unit, need.baseUnit)) return { have: null, missing: need.needed, pantryCheckRequired: true }
    const have = toBaseQuantity(Number(pantry.quantity), pantry.unit).quantity
    return { have, missing: Math.max(0, need.needed - have), pantryCheckRequired: false }
  }
  if (pantry.status === 'tengo' || pantry.status === 'queda_poco') return { have: null, missing: need.needed, pantryCheckRequired: true }
  return { have: 0, missing: need.needed, pantryCheckRequired: false }
}

export type PlanEntryForNeeds = {
  planned_date?: string
  is_eating_out?: boolean
  menu_entry_recipes?: Array<{
    id: string
    servings: number
    recipe: { base_servings: number; recipe_ingredients?: Array<{ ingredient_id: string; quantity: number; unit: MeasurementUnit }> } | null
  }>
  menu_entry_products?: Array<{ id: string; ingredient_id: string; quantity: number; unit: MeasurementUnit }>
  consumption_logs?: Array<{ menu_entry_recipe_id: string | null; menu_entry_product_id: string | null }>
}

// Lo que el menú aún necesita: ingredientes de recetas (escalados por raciones) y productos directos.
// Lo ya consumido se omite porque al completarlo ya se descontó de la despensa.
// Con `today` (AAAA-MM-DD), solo cuenta lo planificado a partir de mañana: lo de hoy y días
// pasados no va a la lista de la compra (se está apuntando lo que se come, no planificando).
export function pendingPlannedLines(entries: PlanEntryForNeeds[], today?: string): PlannedLine[] {
  const lines: PlannedLine[] = []
  for (const entry of entries) {
    if (entry.is_eating_out) continue
    if (today && entry.planned_date && entry.planned_date <= today) continue
    const consumedRecipeRows = new Set(entry.consumption_logs?.map((log) => log.menu_entry_recipe_id).filter(Boolean))
    const consumedProductRows = new Set(entry.consumption_logs?.map((log) => log.menu_entry_product_id).filter(Boolean))

    for (const planned of entry.menu_entry_recipes ?? []) {
      if (consumedRecipeRows.has(planned.id) || !planned.recipe || !Number(planned.recipe.base_servings)) continue
      const scale = Number(planned.servings) / Number(planned.recipe.base_servings)
      for (const item of planned.recipe.recipe_ingredients ?? []) {
        lines.push({ ingredientId: item.ingredient_id, quantity: Number(item.quantity) * scale, unit: item.unit })
      }
    }

    for (const product of entry.menu_entry_products ?? []) {
      if (consumedProductRows.has(product.id)) continue
      lines.push({ ingredientId: product.ingredient_id, quantity: Number(product.quantity), unit: product.unit })
    }
  }
  return lines
}

// Inversa de toBaseQuantity para mostrar: 1500 g se muestra como 1,5 kg.
export function fromBaseQuantity(quantity: number, unit: MeasurementUnit): { quantity: number; unit: MeasurementUnit } {
  if (unit === 'g' && quantity >= 1000) return { quantity: quantity / 1000, unit: 'kg' }
  if (unit === 'ml' && quantity >= 1000) return { quantity: quantity / 1000, unit: 'l' }
  return { quantity, unit }
}

export function formatQuantity(value: number, maximumFractionDigits = 2) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits }).format(value)
}

export function formatBaseQuantity(quantity: number, unit: MeasurementUnit) {
  const display = fromBaseQuantity(quantity, unit)
  return `${formatQuantity(display.quantity)} ${display.unit}`
}

export function formatWeekRange(start: Date) {
  const formatter = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
  return `${formatter.format(start)} – ${formatter.format(addDays(start, 6))}`
}
