import { describe, expect, it } from 'vitest'
import { changedFromList, effectiveFacts, emptyFacts, factsProblems, factsToSave, formatFact, pickFacts, type ProductFacts } from './nutrition'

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
