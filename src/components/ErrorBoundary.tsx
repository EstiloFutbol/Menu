import { Component, type ReactNode } from 'react'
import { reportError } from '../lib/error-log'

// Si una pantalla falla al dibujarse, en vez de quedarse en blanco se explica y se
// ofrece recargar. El fallo se guarda en el registro de errores (sin datos personales).
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    void reportError(error, 'pantalla')
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f7f5] px-4">
        <div role="alert" className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-7 shadow-sm">
          <h1 className="text-2xl font-semibold tracking-tight">Algo ha fallado</h1>
          <p className="mt-2 text-sm leading-6 text-neutral-500">Lo hemos apuntado para arreglarlo. Lo que ya habías guardado está a salvo: recarga la página para seguir.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 w-full rounded-2xl bg-marca px-4 py-3 text-sm font-medium text-white">Recargar</button>
        </div>
      </main>
    )
  }
}
