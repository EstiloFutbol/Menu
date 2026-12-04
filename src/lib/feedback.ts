import { supabase } from './supabase'

// Enviar comentarios: se guardan en la tabla feedback, que la app solo puede llenar
// (no leer). Los nuevos salen en el parte diario del centro de mando.

export type FeedbackKind = 'idea' | 'fallo' | 'otro'

export const FEEDBACK_KINDS: Array<{ id: FeedbackKind; label: string; placeholder: string }> = [
  { id: 'idea', label: 'Una idea', placeholder: '¿Qué te gustaría que hiciera la app?' },
  { id: 'fallo', label: 'Algo no funciona', placeholder: '¿Qué estabas haciendo y qué ha pasado?' },
  { id: 'otro', label: 'Otra cosa', placeholder: 'Cuéntanos lo que quieras.' },
]

export const FEEDBACK_MAX = 2000

// Texto que se puede enviar: sin espacios de sobra y con un límite razonable.
export function cleanFeedback(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

export function canSendFeedback(text: string): boolean {
  const clean = cleanFeedback(text)
  return clean.length > 0 && clean.length <= FEEDBACK_MAX
}

export async function sendFeedback(kind: FeedbackKind, text: string): Promise<void> {
  if (!supabase) throw new Error('Supabase no está configurado')
  const message = cleanFeedback(text)
  if (!canSendFeedback(message)) throw new Error('Escribe tu comentario (máximo 2000 caracteres).')
  // Sin .select(): la app no puede leer la tabla, solo añadir.
  const { error } = await supabase.from('feedback').insert({ kind, message, app_version: __APP_VERSION__ })
  if (error) throw error
}
