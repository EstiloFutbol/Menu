import { describe, expect, it } from 'vitest'
import { catalogFoodId, catalogValue, findFoodByName, foodKeywords, foodSearchText, suggestFood, withProduct } from './foods'
import { rankBySearch } from './search'

const patata = { name: 'Patata', synonyms: ['Patatas', 'Papa', 'Papas'] }
const platano = { name: 'Plátano', synonyms: ['Plátanos', 'Banana'] }
const papaya = { name: 'Papaya', synonyms: [] }

describe('lista común en los buscadores', () => {
  it('distingue los alimentos de la lista de los productos del hogar', () => {
    const value = catalogValue('123')
    expect(catalogFoodId(value)).toBe('123')
    expect(catalogFoodId('0b6f1c9e-producto-del-hogar')).toBeNull()
  })

  it('busca también por sinónimos', () => {
    expect(foodKeywords(patata)).toBe('Patatas Papa Papas')
    expect(foodKeywords(papaya)).toBeUndefined()
    expect(rankBySearch([platano, patata, papaya], 'papa', foodSearchText).map((food) => food.name)).toEqual(['Papaya', 'Patata'])
    expect(rankBySearch([platano, patata], 'banana', foodSearchText).map((food) => food.name)).toEqual(['Plátano'])
  })
})

describe('findFoodByName', () => {
  const foods = [platano, patata, papaya]
  it('encuentra por nombre sin tildes ni mayúsculas', () => {
    expect(findFoodByName(foods, '  PLATANO ')).toBe(platano)
  })
  it('encuentra por sinónimo', () => {
    expect(findFoodByName(foods, 'papas')).toBe(patata)
  })
  it('prefiere el nombre al sinónimo', () => {
    const conflicting = [{ name: 'Lima', synonyms: [] }, { name: 'Limón', synonyms: ['Lima ácida'] }]
    expect(findFoodByName(conflicting, 'lima')?.name).toBe('Lima')
  })
  it('no encuentra lo que solo se parece', () => {
    expect(findFoodByName(foods, 'pata')).toBeUndefined()
    expect(findFoodByName(foods, '')).toBeUndefined()
  })
})

describe('withProduct', () => {
  it('añade ordenado por nombre y sin repetir', () => {
    const list = [{ id: 'a', name: 'Arroz' }, { id: 'c', name: 'Cebolla' }]
    expect(withProduct(list, { id: 'b', name: 'Berenjena' }).map((item) => item.id)).toEqual(['a', 'b', 'c'])
    expect(withProduct(list, { id: 'a', name: 'Arroz' })).toHaveLength(2)
  })
})

describe('suggestFood', () => {
  const foods = [
    { name: 'Tomate', synonyms: ['Tomates'] },
    { name: 'Tomate cherry', synonyms: ['Tomates cherry'] },
    { name: 'Salmón', synonyms: [] },
    { name: 'Limón', synonyms: ['Limones'] },
    { name: 'Leche', synonyms: ['Leche semidesnatada'] },
    { name: 'Pan de molde', synonyms: [] },
  ]
  const suggest = (name: string) => suggestFood(foods, name)?.name

  it('primero el que se llama igual', () => {
    expect(suggest('tomates')).toBe('Tomate')
    expect(suggest('Leche semidesnatada')).toBe('Leche')
  })
  it('si no, el nombre que está dentro del producto, el más largo', () => {
    expect(suggest('Lomo de salmón noruego')).toBe('Salmón')
    expect(suggest('Tomates cherry pera')).toBe('Tomate cherry')
    expect(suggest('Limones de Valencia')).toBe('Limón')
    expect(suggest('Pan de molde integral')).toBe('Pan de molde')
  })
  it('solo palabras enteras', () => {
    expect(suggest('Salmonete')).toBeUndefined()
    expect(suggest('Panceta')).toBeUndefined()
    expect(suggest('Salsa de la abuela')).toBeUndefined()
    expect(suggest('')).toBeUndefined()
  })
})
