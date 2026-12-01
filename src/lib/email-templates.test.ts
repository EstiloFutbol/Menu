import { describe, expect, it } from 'vitest'

// Las plantillas de correo de Supabase se analizan como plantillas de Go: cualquier
// {{ … }} raro (también dentro de un comentario) hace que el correo no se envíe
// («Error sending confirmation email»). Aquí solo se permiten las formas que usamos.
const templates = import.meta.glob('../../supabase/templates/*.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const allowed = /^\{\{ (?:\.ConfirmationURL|\.Data\.[a-z_]+|if \.Data\.[a-z_]+|else|end) \}\}$/

describe('plantillas de correo', () => {
  it('existen', () => {
    expect(Object.keys(templates).length).toBeGreaterThan(0)
  })

  for (const [path, html] of Object.entries(templates)) {
    it(`${path.split('/').pop()} solo usa variables que Supabase entiende`, () => {
      const actions = html.match(/\{\{.*?\}\}/gs) ?? []
      expect(actions.length).toBeGreaterThan(0)
      expect(actions.filter((action) => !allowed.test(action))).toEqual([])
      const opened = actions.filter((action) => action.startsWith('{{ if ')).length
      expect(actions.filter((action) => action === '{{ end }}').length).toBe(opened)
    })
  }
})
