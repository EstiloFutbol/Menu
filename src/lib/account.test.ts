import { describe, expect, it, vi } from 'vitest'
import type { Household } from './household'

const rpc = vi.fn()
const signOut = vi.fn()
vi.mock('./supabase', () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args), auth: { signOut: (...args: unknown[]) => signOut(...args) } } }))

// En los tests no hay navegador: un sessionStorage mínimo.
const stored = new Map<string, string>()
vi.stubGlobal('sessionStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v), removeItem: (k: string) => stored.delete(k) })

const { deleteMyAccount, deletePlan, deletePlanText, isDeleteConfirmed, takeAccountDeletedNotice } = await import('./account')

const home = (name: string, memberCount: number, role: Household['role'] = 'owner'): Household => ({ id: name, name, isPersonal: false, role, memberCount, isCurrent: false })

describe('borrar la cuenta', () => {
  it('pide escribir BORRAR, sin importar mayúsculas ni espacios', () => {
    expect(isDeleteConfirmed(' borrar ')).toBe(true)
    expect(isDeleteConfirmed('BORRA')).toBe(false)
    expect(isDeleteConfirmed('')).toBe(false)
  })

  it('separa los hogares que se borran de los compartidos, como la base de datos', () => {
    const plan = deletePlan([home('Mi casa', 1), home('Familia', 3, 'member')])
    expect(plan.deleted.map((h) => h.name)).toEqual(['Mi casa'])
    expect(plan.kept.map((h) => h.name)).toEqual(['Familia'])
  })

  it('explica qué se borra y qué se queda', () => {
    expect(deletePlanText(deletePlan([home('Mi casa', 1)]))).toEqual([
      'Se borrará tu hogar «Mi casa» con todo lo que tiene: recetas, menú, compras, despensa y tickets.',
      'Tu correo, tu nombre, tus preferencias y los comentarios que hayas enviado se borran. No se puede deshacer.',
    ])
    const shared = deletePlanText(deletePlan([home('Casa', 2)]))
    expect(shared[0]).toBe('En «Casa», que compartes, lo que has añadido se queda para los demás, sin tu nombre. Pasará a ser responsable quien lleve más tiempo.')
    expect(deletePlanText(deletePlan([home('Casa', 2, 'member')]))[0]).not.toContain('responsable')
  })

  it('espera a la base de datos y luego cierra la sesión; si falla, no cierra nada', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'fallo' } })
    await expect(deleteMyAccount()).rejects.toEqual({ message: 'fallo' })
    expect(signOut).not.toHaveBeenCalled()
    expect(takeAccountDeletedNotice()).toBe(false)

    rpc.mockResolvedValueOnce({ data: { deleted_households: 1, kept_households: 0 }, error: null })
    signOut.mockRejectedValueOnce(new Error('la cuenta ya no existe'))
    await deleteMyAccount()
    expect(rpc).toHaveBeenLastCalledWith('delete_my_account')
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(takeAccountDeletedNotice()).toBe(true)
    expect(takeAccountDeletedNotice()).toBe(false)
  })
})
