import { useSyncExternalStore } from 'react'

// Instalar la app (PWA). En Android y en Chrome/Edge de ordenador el navegador avisa con
// `beforeinstallprompt` y la app puede abrir su ventana de instalar con un botón. En iPhone
// y iPad no existe: hay que explicar «Compartir → Añadir a pantalla de inicio».

export type InstallPlatform = 'installed' | 'prompt' | 'ios' | 'android' | 'none'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

export type DeviceInfo = { standalone: boolean; userAgent: string; maxTouchPoints: number; hasPrompt: boolean; installed: boolean }

export function detectPlatform(device: DeviceInfo): InstallPlatform {
  if (device.standalone || device.installed) return 'installed'
  if (device.hasPrompt) return 'prompt'
  const ua = device.userAgent
  // iPadOS se presenta como un Mac, pero con pantalla táctil.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && device.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'none'
}

let deferred: InstallEvent | null = null
let installed = false
let state: InstallPlatform = 'none'
const listeners = new Set<() => void>()

function standalone(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(display-mode: standalone)').matches === true || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function refresh() {
  state = detectPlatform({
    standalone: standalone(),
    userAgent: typeof navigator === 'undefined' ? '' : navigator.userAgent,
    maxTouchPoints: typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints ?? 0,
    hasPrompt: deferred !== null,
    installed,
  })
  listeners.forEach((listener) => listener())
}

// Hay que escuchar desde el arranque: el navegador avisa una sola vez, muy pronto.
export function initInstall(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // sin la barra del navegador: lo ofrece la app
    deferred = event as InstallEvent
    refresh()
  })
  window.addEventListener('appinstalled', () => { installed = true; deferred = null; refresh() })
  refresh()
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferred
  if (!event) return 'unavailable'
  // El aviso solo se puede usar una vez.
  deferred = null
  await event.prompt()
  const { outcome } = await event.userChoice
  if (outcome === 'accepted') installed = true
  refresh()
  return outcome
}

export function useInstallPlatform(): InstallPlatform {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener) }, () => state, () => state)
}

// El aviso del móvil se puede cerrar y no vuelve a salir (en este navegador).
const HIDDEN_KEY = 'menu-instalar-oculto'

export function installBannerHidden(): boolean {
  try { return localStorage.getItem(HIDDEN_KEY) === '1' } catch { return false }
}

export function hideInstallBanner(): void {
  try { localStorage.setItem(HIDDEN_KEY, '1') } catch { /* sin almacenamiento: volverá a salir */ }
}
