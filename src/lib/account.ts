import type { Household } from './household'
import { supabase } from './supabase'

// Borrar mi cuenta. Lo hace la función delete_my_account() de la base de datos, en una
// sola transacción: los hogares en los que estás solo se borran enteros; en los
// compartidos, los demás no pierden nada (ver la migración 20261204000100).

export const DELETE_CONFIRMATION = 'BORRAR'

export function isDeleteConfirmed(text: string): boolean {
  return text.trim().toLocaleUpperCase('es') === DELETE_CONFIRMATION
}

export type DeletePlan = { deleted: Household[]; kept: Household[] }

// Qué pasará con cada hogar: el mismo criterio que la función de la base de datos.
export function deletePlan(households: Household[]): DeletePlan {
  return {
    deleted: households.filter((household) => household.memberCount <= 1),
    kept: households.filter((household) => household.memberCount > 1),
  }
}

const names = (households: Household[]) => households.map((household) => `«${household.name}»`).join(', ')

// Frases para explicar, antes de confirmar, qué se borra y qué se queda.
export function deletePlanText(plan: DeletePlan): string[] {
  const lines: string[] = []
  if (plan.deleted.length) {
    lines.push(plan.deleted.length === 1
      ? `Se borrará tu hogar ${names(plan.deleted)} con todo lo que tiene: recetas, menú, compras, despensa y tickets.`
      : `Se borrarán tus hogares ${names(plan.deleted)} con todo lo que tienen: recetas, menú, compras, despensa y tickets.`)
  }
  if (plan.kept.length) {
    lines.push(`En ${names(plan.kept)}, que compartes, lo que has añadido se queda para los demás, sin tu nombre.${plan.kept.some((household) => household.role === 'owner') ? ' Pasará a ser responsable quien lleve más tiempo.' : ''}`)
  }
  lines.push('Tu correo, tu nombre, tus preferencias y los comentarios que hayas enviado se borran. No se puede deshacer.')
  return lines
}

const DELETED_KEY = 'menu-cuenta-borrada'

// Borra la cuenta y cierra la sesión en este dispositivo. Lanza el error si falla:
// en ese caso no se ha borrado nada.
export async function deleteMyAccount(): Promise<void> {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw error
  try { sessionStorage.setItem(DELETED_KEY, '1') } catch { /* sin almacenamiento: solo no se ve el aviso */ }
  // La cuenta ya no existe: el servidor puede rechazar el cierre, pero la sesión local se borra igual.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
}

// Para avisar en la pantalla de entrar, una sola vez, de que la cuenta se ha borrado.
export function takeAccountDeletedNotice(): boolean {
  try {
    const deleted = sessionStorage.getItem(DELETED_KEY) === '1'
    sessionStorage.removeItem(DELETED_KEY)
    return deleted
  } catch {
    return false
  }
}
