import { supabase } from './supabase'

// Registro de errores propio: los fallos inesperados se guardan, agrupados y SIN datos
// personales, con log_app_error() (ver la migración 20261204000300). Los lee el parte
// diario del centro de mando. Si guardar el fallo falla, no se hace nada más: nunca
// debe molestar a quien usa la app ni entrar en bucle.

const MAX_PER_PAGE = 10
const sent = new Set<string>()
let sentCount = 0

// Quita del texto lo que podría identificar a alguien o a sus datos.
export function scrubText(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[correo]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/(https?:\/\/[^\s?#)]+)[?#][^\s)]*/g, '$1')
    .replace(/https?:\/\/[^\s/)]+\/(Menu\/)?/g, '')
    .replace(/\d{6,}/g, '[n]')
}

export function describeError(cause: unknown): { message: string; stack: string | null } {
  if (cause instanceof Error) return { message: `${cause.name && cause.name !== 'Error' ? `${cause.name}: ` : ''}${cause.message}`, stack: cause.stack ?? null }
  if (typeof cause === 'string') return { message: cause, stack: null }
  if (cause && typeof cause === 'object' && 'message' in cause && typeof (cause as { message: unknown }).message === 'string') {
    return { message: (cause as { message: string }).message, stack: null }
  }
  return { message: 'Error sin mensaje', stack: null }
}

// Ruido que no es un fallo de la app: sin conexión, navegador o extensiones.
const IGNORED = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /Failed to fetch|Load failed|NetworkError|network request failed/i,
  /AbortError|The operation was aborted|signal is aborted/i,
]

export function shouldIgnore(message: string): boolean {
  return IGNORED.some((pattern) => pattern.test(message))
}

export async function reportError(cause: unknown, place: string): Promise<void> {
  try {
    const { message, stack } = describeError(cause)
    if (shouldIgnore(message)) return
    const clean = scrubText(message).slice(0, 300)
    const key = `${place}|${clean}`
    if (sent.has(key) || sentCount >= MAX_PER_PAGE || !supabase) return
    sent.add(key)
    sentCount += 1
    await supabase.rpc('log_app_error', {
      p_message: clean,
      p_place: place,
      p_stack: stack ? scrubText(stack).slice(0, 2000) : null,
      p_app_version: __APP_VERSION__,
    })
  } catch {
    // Sin conexión o sin permiso: se pierde este aviso y ya está.
  }
}

let installed = false

// Fallos que nadie ha recogido: errores de JavaScript y promesas rechazadas.
export function installErrorLog(target: Pick<Window, 'addEventListener'> = window): void {
  if (installed) return
  installed = true
  target.addEventListener('error', (event) => { void reportError((event as ErrorEvent).error ?? (event as ErrorEvent).message, 'global') })
  target.addEventListener('unhandledrejection', (event) => { void reportError((event as PromiseRejectionEvent).reason, 'promesa') })
}

// Solo para los tests.
export function resetErrorLog(): void {
  sent.clear()
  sentCount = 0
  installed = false
}
