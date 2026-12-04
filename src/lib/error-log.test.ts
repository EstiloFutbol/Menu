import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
vi.mock('./supabase', () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }))

const { describeError, installErrorLog, reportError, resetErrorLog, scrubText, shouldIgnore } = await import('./error-log')

beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ data: null, error: null }); resetErrorLog() })

describe('registro de errores', () => {
  it('quita correos, tokens, ids, números largos y direcciones', () => {
    expect(scrubText('No existe ana.garcia+menu@correo.es')).toBe('No existe [correo]')
    expect(scrubText('token eyJhbGciOi.eyJzdWIiOi.abc-_123 caducado')).toBe('token [token] caducado')
    expect(scrubText('Receta 5f0c1e2a-1b2c-4d3e-8f9a-0b1c2d3e4f5a no encontrada')).toBe('Receta [id] no encontrada')
    expect(scrubText('Ticket 1234567890 roto, 12 líneas')).toBe('Ticket [n] roto, 12 líneas')
    expect(scrubText('at f (https://estilofutbol.github.io/Menu/assets/index-a1b2.js?v=3:1:200)')).toBe('at f (assets/index-a1b2.js)')
  })

  it('saca el mensaje de cualquier cosa que se lance', () => {
    expect(describeError(new TypeError('x is undefined')).message).toBe('TypeError: x is undefined')
    expect(describeError(new Error('Algo')).message).toBe('Algo')
    expect(describeError('texto')).toEqual({ message: 'texto', stack: null })
    expect(describeError({ message: 'de Supabase', code: 'P0001' }).message).toBe('de Supabase')
    expect(describeError(42).message).toBe('Error sin mensaje')
  })

  it('no guarda lo que no es un fallo de la app', () => {
    expect(shouldIgnore('TypeError: Failed to fetch')).toBe(true)
    expect(shouldIgnore('ResizeObserver loop completed with undelivered notifications.')).toBe(true)
    expect(shouldIgnore('TypeError: x is undefined')).toBe(false)
  })

  it('envía el fallo limpio, con el sitio y la versión, y una sola vez', async () => {
    await reportError(new Error('Sin despensa para ana@correo.es'), 'pantalla')
    await reportError(new Error('Sin despensa para ana@correo.es'), 'pantalla')
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('log_app_error', expect.objectContaining({ p_message: 'Sin despensa para [correo]', p_place: 'pantalla', p_app_version: __APP_VERSION__ }))
  })

  it('como mucho 10 por página, y si guardar falla no pasa nada', async () => {
    rpc.mockRejectedValueOnce(new Error('sin conexión'))
    for (let i = 0; i < 15; i++) await reportError(new Error(`Fallo ${i}`), 'global')
    expect(rpc).toHaveBeenCalledTimes(10)
  })

  it('recoge los errores y promesas que nadie ha recogido', async () => {
    const listeners: Record<string, (event: unknown) => void> = {}
    installErrorLog({ addEventListener: (type: string, fn: (event: unknown) => void) => { listeners[type] = fn } } as unknown as Window)
    listeners.error({ error: new Error('Explota') })
    listeners.unhandledrejection({ reason: new Error('Promesa rota') })
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(2))
    expect(rpc.mock.calls.map((call) => [call[1].p_message, call[1].p_place])).toEqual([['Explota', 'global'], ['Promesa rota', 'promesa']])
  })
})
