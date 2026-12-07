import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { formatNutrient, missingText, nutrientFields, type DayNutrition, type RecipeNutrition, type Totals } from '../lib/nutrition'

// Piezas para enseñar calorías y nutrientes (fase 3 de docs/plan-catalogo-productos.md).

const mainNutrients = [
  { key: 'kcal', label: 'kcal' },
  { key: 'protein_g', label: 'proteínas' },
  { key: 'carbs_g', label: 'hidratos' },
  { key: 'fat_g', label: 'grasas' },
] as const

// Calorías, proteínas, hidratos y grasas en cuatro columnas.
export function MainNutrients({ values }: { values: Partial<Totals> }) {
  return <div className="grid grid-cols-4 gap-2 text-sm">
    {mainNutrients.map((item) => <div key={item.key}>
      <p className="font-semibold">{formatNutrient(item.key, values[item.key])}{item.key !== 'kcal' && values[item.key] !== undefined ? ' g' : ''}</p>
      <p className="text-xs text-neutral-400">{item.label}</p>
    </div>)}
  </div>
}

// La tabla completa: por ración y, si se ha calculado, de toda la receta.
export function NutrientTable({ perServing, total }: { perServing: Partial<Totals>; total?: Partial<Totals> | null }) {
  return <table className="w-full text-xs">
    <thead>
      <tr className="text-neutral-400">
        <th className="py-1 text-left font-medium" />
        <th className="py-1 text-right font-medium">Por ración</th>
        {total && <th className="py-1 text-right font-medium">Toda la receta</th>}
      </tr>
    </thead>
    <tbody className="divide-y divide-neutral-100">
      {nutrientFields.map((field) => <tr key={field.key} className={field.sub ? 'text-neutral-400' : 'text-neutral-700'}>
        <td className={`py-1 ${field.sub ? 'pl-3' : ''}`}>{field.label.charAt(0).toLocaleUpperCase('es') + field.label.slice(1)}</td>
        <td className="py-1 text-right tabular-nums">{perServing[field.key] === undefined ? '—' : `${formatNutrient(field.key, perServing[field.key])} ${field.unit}`}</td>
        {total && <td className="py-1 text-right tabular-nums">{total[field.key] === undefined ? '—' : `${formatNutrient(field.key, total[field.key])} ${field.unit}`}</td>}
      </tr>)}
    </tbody>
  </table>
}

export function MissingNotes({ nutrition }: { nutrition: RecipeNutrition }) {
  if (!nutrition.missing.length) return null
  return <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
    <p className="font-medium">Aproximado: no se han contado {nutrition.missing.length === 1 ? '1 ingrediente' : `${nutrition.missing.length} ingredientes`}.</p>
    <ul className="mt-1 list-disc pl-4">{nutrition.missing.map((item, index) => <li key={index}>{missingText(item)}</li>)}</ul>
  </div>
}

// Bloque «Por ración» de la tarjeta de una receta.
export function RecipeNutritionSummary({ nutrition }: { nutrition: RecipeNutrition }) {
  const [open, setOpen] = useState(false)
  return <div className="mt-4 border-t border-neutral-100 pt-4">
    <div className="flex items-baseline justify-between gap-2">
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Por ración</p>
      {nutrition.source === 'manual' && <p className="text-[11px] text-neutral-400">escrito a mano</p>}
      {nutrition.source === 'calculated' && <p className="text-[11px] text-neutral-400">≈ calculado{nutrition.missing.length ? ', faltan datos' : ''}</p>}
    </div>
    {nutrition.source === 'none'
      ? <p className="mt-2 text-xs leading-5 text-neutral-400">Sin calorías: enlaza sus productos con la lista común (Despensa → Productos) o escríbelas en la receta.</p>
      : <>
          <div className="mt-2"><MainNutrients values={nutrition.perServing} /></div>
          <button type="button" onClick={() => setOpen(!open)} className="mt-2 font-medium text-neutral-600 underline decoration-neutral-300 underline-offset-2"><span className="text-xs">{open ? 'Ver menos' : 'Ver más'}</span></button>
          {open && <div className="mt-2 space-y-2">
            <NutrientTable perServing={nutrition.perServing} total={nutrition.total} />
            <MissingNotes nutrition={nutrition} />
          </div>}
        </>}
  </div>
}

// Línea del total del día por persona, debajo del día en el menú. Al pulsarla se ve
// lo de cada comida, los principales nutrientes y lo que no se ha podido contar.
export function DayNutritionLine({ day }: { day: DayNutrition }) {
  const [open, setOpen] = useState(false)
  if (!day.hasData && !day.notes.length) return null
  return <div className="border-b border-neutral-100 px-4 py-2.5">
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 text-left">
      <span className="text-sm text-neutral-700">
        {day.hasData ? <><strong className="font-semibold">≈ {formatNutrient('kcal', day.totals.kcal)} kcal</strong> por persona</> : <span className="text-neutral-400">Sin calorías este día</span>}
        {day.notes.length > 0 && day.hasData && <span className="text-xs text-neutral-400"> · aproximado</span>}
      </span>
      <ChevronDown size={15} className={`shrink-0 text-neutral-400 ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div className="mt-2 space-y-2">
      {day.hasData && <MainNutrients values={day.totals} />}
      <ul className="space-y-0.5 text-xs text-neutral-500">
        {day.meals.filter((meal) => meal.kcal !== null).map((meal) => <li key={meal.meal} className="flex justify-between gap-2"><span>{meal.meal}</span><span className="tabular-nums">≈ {formatNutrient('kcal', meal.kcal ?? undefined)} kcal</span></li>)}
      </ul>
      {day.notes.length > 0 && <ul className="list-disc space-y-0.5 rounded-xl bg-amber-50 py-2 pl-7 pr-3 text-xs leading-5 text-amber-800">{day.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
      <p className="text-[11px] leading-4 text-neutral-400">Una ración de cada receta y, de los productos sueltos, su cantidad entre las raciones de siempre del hogar. Valores aproximados.</p>
    </div>}
  </div>
}

// Versión corta para la tabla de la semana (ordenador).
export function DayNutritionCell({ day }: { day: DayNutrition }) {
  if (!day.hasData) return <p className="text-[11px] text-neutral-300">{day.notes.length ? 'Sin datos' : ''}</p>
  return <div title={day.notes.join('\n') || undefined}>
    <p className="text-xs font-semibold text-neutral-700">≈ {formatNutrient('kcal', day.totals.kcal)} kcal{day.notes.length ? '*' : ''}</p>
    <p className="mt-0.5 text-[11px] leading-4 text-neutral-400">P {formatNutrient('protein_g', day.totals.protein_g)} · H {formatNutrient('carbs_g', day.totals.carbs_g)} · G {formatNutrient('fat_g', day.totals.fat_g)} g</p>
  </div>
}
