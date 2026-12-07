import { describe, expect, it } from 'vitest'
import { changedFromList, dayNutrition, effectiveFacts, emptyFacts, factsProblems, factsToSave, formatFact, formatNutrient, lineAmount, missingText, pickFacts, recipeNutrition, sumNutrition, type NutritionProfile, type ProductFacts } from './nutrition'

const leche: ProductFacts = {
  ...emptyFacts(),
  kcal: 46, protein_g: 3.1, carbs_g: 4.7, sugars_g: 4.7, fat_g: 1.6, saturated_fat_g: 1, fiber_g: 0, salt_g: 0.13,
  package_weight_g: 1030, nutrition_basis: '100ml',
}

describe('ficha del producto', () => {
  it('lee las filas aunque los números lleguen como texto', () => {
    const facts = pickFacts({ kcal: '46.0', protein_g: 3.1, fat_g: null, nutrition_basis: '100ml' })
    expect(facts.kcal).toBe(46)
    expect(facts.protein_g).toBe(3.1)
    expect(facts.fat_g).toBeNull()
    expect(facts.unit_weight_g).toBeNull()
    expect(facts.nutrition_basis).toBe('100ml')
    expect(pickFacts({ nutrition_basis: 'otra' }).nutrition_basis).toBeNull()
  })

  it('lo vacío del producto toma el valor de la lista', () => {
    const own = { ...emptyFacts(), kcal: 50 }
    const facts = effectiveFacts(own, leche)
    expect(facts.kcal).toBe(50)
    expect(facts.protein_g).toBe(3.1)
    expect(facts.nutrition_basis).toBe('100ml')
    expect(effectiveFacts(own, null).protein_g).toBeNull()
  })

  it('de un producto enlazado solo guarda lo que cambia el hogar', () => {
    const values = { ...leche, kcal: 50, unit_weight_g: 250 }
    const saved = factsToSave(values, leche)
    expect(saved.kcal).toBe(50)
    expect(saved.unit_weight_g).toBe(250)
    expect(saved.protein_g).toBeNull()
    expect(saved.nutrition_basis).toBeNull()
    expect(changedFromList(values, leche)).toEqual(['kcal', 'unit_weight_g'])
    // Volver al original = dejar los valores de la lista: no se guarda nada.
    expect(changedFromList(leche, leche)).toEqual([])
    expect(Object.values(factsToSave(leche, leche)).every((value) => value === null)).toBe(true)
  })

  it('guarda el cambio de base solo si es distinto de la lista', () => {
    expect(factsToSave({ ...leche, nutrition_basis: '100g' }, leche).nutrition_basis).toBe('100g')
    expect(changedFromList({ ...leche, nutrition_basis: '100g' }, leche)).toEqual(['nutrition_basis'])
  })

  it('de un producto propio lo guarda todo, y la base solo si hay nutrientes', () => {
    const values = { ...emptyFacts(), kcal: 120, nutrition_basis: '100g' as const }
    expect(factsToSave(values, null)).toMatchObject({ kcal: 120, nutrition_basis: '100g' })
    expect(factsToSave({ ...emptyFacts(), unit_weight_g: 30, nutrition_basis: '100g' }, null)).toMatchObject({ unit_weight_g: 30, nutrition_basis: null })
    expect(factsToSave({ ...emptyFacts(), kcal: 0 }, null).nutrition_basis).toBe('100g')
  })

  it('avisa de valores imposibles', () => {
    expect(factsProblems(leche)).toEqual([])
    expect(factsProblems({ ...leche, sugars_g: 5 })).toEqual(['Los azúcares no pueden ser más que los hidratos de carbono.'])
    expect(factsProblems({ ...leche, saturated_fat_g: 2 })).toEqual(['Las grasas saturadas no pueden ser más que las grasas.'])
    expect(factsProblems({ ...leche, kcal: 1000 })).toEqual(['Energía: como mucho 900 kcal.'])
    expect(factsProblems({ ...leche, protein_g: 101 })).toEqual(['Proteínas: como mucho 100 g.'])
    expect(factsProblems({ ...leche, unit_weight_g: 0 })).toEqual(['Una unidad pesa: tiene que ser más de 0 g.'])
  })

  it('escribe los números como en España', () => {
    expect(formatFact(2.5)).toBe('2,5')
    expect(formatFact(1030)).toBe('1030')
    expect(formatFact(null)).toBe('')
  })
})

describe('cálculo de calorías', () => {
  const profile = (name: string, facts: Partial<ProductFacts>, density: number | null = null): NutritionProfile => ({ name, facts: { ...emptyFacts(), nutrition_basis: '100g', ...facts }, density })
  const arroz = profile('Arroz', { kcal: 354, protein_g: 6.7, carbs_g: 79, fat_g: 0.6, package_weight_g: 1000 })
  const huevo = profile('Huevos', { kcal: 141, protein_g: 12.4, fat_g: 9.9, unit_weight_g: 55 })
  const aceite = profile('Aceite de oliva', { kcal: 899, fat_g: 99.9 }, 0.92)
  const lecheMl = profile('Leche', { ...leche }, 1.03)
  const pan = profile('Pan de molde', { kcal: 265 })
  const salsa = profile('Salsa de la abuela', {})

  it('pasa cada unidad a gramos (o ml)', () => {
    expect(lineAmount(2, 'kg', arroz)).toEqual({ grams: 2000, ml: 2000 })
    expect(lineAmount(2, 'unidad', huevo)).toEqual({ grams: 110, ml: 110 })
    expect(lineAmount(1, 'paquete', arroz)).toEqual({ grams: 1000, ml: 1000 })
    expect(lineAmount(2, 'cucharada', aceite)).toEqual({ ml: 30, grams: 30 * 0.92 })
    expect(lineAmount(1, 'unidad', pan)).toBe('sin-peso-unidad')
    expect(lineAmount(1, 'lata', pan)).toBe('sin-peso-envase')
  })

  it('suma lo que se puede contar y dice lo que falta', () => {
    const result = sumNutrition([
      { profile: arroz, quantity: 200, unit: 'g' },
      { profile: huevo, quantity: 2, unit: 'unidad' },
      { profile: pan, quantity: 2, unit: 'unidad' },
      { profile: salsa, quantity: 50, unit: 'g' },
      { profile: null, name: 'Algo sin guardar', quantity: 1, unit: 'g' },
    ])
    expect(result.counted).toBe(2)
    expect(result.totals.kcal).toBeCloseTo(708 + 155.1)
    expect(result.totals.protein_g).toBeCloseTo(13.4 + 13.64)
    expect(result.missing).toEqual([
      { name: 'Pan de molde', reason: 'sin-peso-unidad' },
      { name: 'Salsa de la abuela', reason: 'sin-datos' },
      { name: 'Algo sin guardar', reason: 'sin-datos' },
    ])
    expect(missingText(result.missing[0])).toBe('falta el peso de 1 unidad de «Pan de molde»')
  })

  it('usa los ml si los nutrientes son por 100 ml', () => {
    // 1 l de leche = 1000 ml = 460 kcal, aunque pese 1030 g.
    expect(sumNutrition([{ profile: lecheMl, quantity: 1, unit: 'l' }]).totals.kcal).toBeCloseTo(460)
    // 1 envase de 1030 g = 1000 ml.
    expect(sumNutrition([{ profile: lecheMl, quantity: 1, unit: 'paquete' }]).totals.kcal).toBeCloseTo(460)
  })

  it('en una receta mandan los valores escritos a mano', () => {
    const lines = [{ profile: arroz, quantity: 400, unit: 'g' as const }]
    const calculated = recipeNutrition({ base_servings: 4 }, lines)
    expect(calculated.source).toBe('calculated')
    expect(calculated.perServing.kcal).toBeCloseTo(354)
    expect(calculated.total?.kcal).toBeCloseTo(1416)
    const manual = recipeNutrition({ base_servings: 4, calories_per_serving: 500, protein_g_per_serving: 20 }, lines)
    expect(manual).toEqual({ source: 'manual', perServing: { kcal: 500, protein_g: 20 }, total: null, missing: [] })
    expect(recipeNutrition({ base_servings: 2 }, [{ profile: salsa, quantity: 1, unit: 'g' }]).source).toBe('none')
  })

  it('total del día por persona: una ración de cada receta y la parte de los productos', () => {
    const lentejas = recipeNutrition({ base_servings: 4 }, [{ profile: arroz, quantity: 400, unit: 'g' }])
    const sinDatos = recipeNutrition({ base_servings: 2 }, [{ profile: salsa, quantity: 1, unit: 'g' }])
    const day = dayNutrition([
      { meal: 'Desayuno', eatingOut: false, recipes: [], products: [{ profile: huevo, quantity: 4, unit: 'unidad' }, { profile: pan, quantity: 1, unit: 'unidad' }] },
      { meal: 'Comida', eatingOut: false, recipes: [{ name: 'Arroz blanco', nutrition: lentejas }, { name: 'Salsa', nutrition: sinDatos }], products: [] },
      { meal: 'Cena', eatingOut: true, recipes: [], products: [] },
    ], 2)
    expect(day.hasData).toBe(true)
    expect(day.meals[0].kcal).toBeCloseTo(155.1)
    expect(day.meals[1].kcal).toBeCloseTo(354)
    expect(day.meals[2]).toEqual({ meal: 'Cena', kcal: null, eatingOut: true })
    expect(day.totals.kcal).toBeCloseTo(509.1)
    expect(day.notes).toEqual(['Falta el peso de 1 unidad de «Pan de molde».', '«Salsa» no tiene calorías.', 'Cena fuera: sin contar.'])
    expect(formatNutrient('kcal', 1850.4)).toBe('1850')
    expect(formatNutrient('protein_g', 25.44)).toBe('25,4')
  })
})
