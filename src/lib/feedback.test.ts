import { describe, expect, it, vi } from 'vitest'

const insert = vi.fn()
vi.mock('./supabase', () => ({ supabase: { from: (table: string) => ({ insert: (row: unknown) => insert(table, row) }) } }))

const { canSendFeedback, cleanFeedback, sendFeedback } = await import('./feedback')

describe('enviar comentarios', () => {
  it('limpia espacios y líneas vacías de sobra', () => {
    expect(cleanFeedback('  Hola  \r\n\r\n\r\n\r\nque tal \n')).toBe('Hola\n\nque tal')
  })

  it('no deja enviar vacío ni más de 2000 caracteres', () => {
    expect(canSendFeedback('   \n ')).toBe(false)
    expect(canSendFeedback('a'.repeat(2000))).toBe(true)
    expect(canSendFeedback('a'.repeat(2001))).toBe(false)
  })

  it('guarda el tipo, el texto limpio y la versión, sin pedir la fila de vuelta', async () => {
    insert.mockResolvedValueOnce({ error: null })
    await sendFeedback('idea', '  Poder repetir la semana  ')
    expect(insert).toHaveBeenCalledWith('feedback', { kind: 'idea', message: 'Poder repetir la semana', app_version: __APP_VERSION__ })
  })

  it('si la base de datos lo rechaza, lanza el error', async () => {
    insert.mockResolvedValueOnce({ error: { message: 'Too many feedback messages' } })
    await expect(sendFeedback('fallo', 'Otra vez')).rejects.toEqual({ message: 'Too many feedback messages' })
    await expect(sendFeedback('otro', '   ')).rejects.toThrow('Escribe tu comentario')
  })
})
