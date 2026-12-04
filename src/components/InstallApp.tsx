import { useState } from 'react'
import { Download, EllipsisVertical, Share, SquarePlus, X } from 'lucide-react'
import { hideInstallBanner, installBannerHidden, promptInstall, useInstallPlatform, type InstallPlatform } from '../lib/install'

// Pasos para instalar a mano: en iPhone y iPad (no hay botón posible) y en Android
// cuando el navegador no ofrece instalar.
function InstallSteps({ platform }: { platform: InstallPlatform }) {
  const icon = 'mx-0.5 inline-block align-[-3px]'
  if (platform === 'ios') return <ol className="list-decimal space-y-1 pl-5 text-sm text-neutral-600">
    <li>Pulsa el botón <strong>Compartir</strong> <Share size={16} className={icon} aria-hidden /> (en Safari está abajo en el iPhone y arriba en el iPad).</li>
    <li>Elige <strong>Añadir a pantalla de inicio</strong> <SquarePlus size={16} className={icon} aria-hidden />. Si no lo ves, desliza la lista hacia arriba.</li>
    <li>Pulsa <strong>Añadir</strong>. La app aparecerá con las demás.</li>
  </ol>
  return <ol className="list-decimal space-y-1 pl-5 text-sm text-neutral-600">
    <li>Abre el menú del navegador <EllipsisVertical size={16} className={icon} aria-hidden /> (arriba a la derecha).</li>
    <li>Elige <strong>Instalar app</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>
    <li>Confirma. La app aparecerá con las demás.</li>
  </ol>
}

function useInstallAction() {
  const platform = useInstallPlatform()
  const [busy, setBusy] = useState(false)
  async function install() {
    setBusy(true)
    try { await promptInstall() } finally { setBusy(false) }
  }
  return { platform, busy, install }
}

// Ajustes → Cuenta: siempre que se pueda instalar y aún no esté instalada.
export function InstallCard() {
  const { platform, busy, install } = useInstallAction()
  if (platform === 'installed' || platform === 'none') return null
  return <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
    <h2 className="text-base font-semibold">Instalar la app</h2>
    <p className="mt-2 text-sm text-neutral-500">Ábrela desde la pantalla de inicio, a pantalla completa, como cualquier otra app. Ocupa muy poco y se actualiza sola.</p>
    {platform === 'prompt'
      ? <button type="button" disabled={busy} onClick={() => void install()} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"><Download size={17} /> Instalar la app</button>
      : <div className="mt-3"><InstallSteps platform={platform} /></div>}
  </section>
}

// Aviso en el móvil, encima de cada sección, hasta que se instala o se cierra.
export function InstallBanner() {
  const { platform, busy, install } = useInstallAction()
  const [hidden, setHidden] = useState(installBannerHidden)
  const [open, setOpen] = useState(false)
  if (hidden || platform === 'installed' || platform === 'none') return null
  const close = () => { hideInstallBanner(); setHidden(true) }
  return <div role="region" aria-label="Instalar la app" className="mb-4 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm lg:hidden">
    <div className="flex items-center gap-2">
      <p className="min-w-0 flex-1 text-sm font-medium text-neutral-800">Instala la app en tu móvil</p>
      {platform === 'prompt'
        ? <button type="button" disabled={busy} onClick={() => void install()} className="shrink-0 rounded-xl bg-marca px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">Instalar</button>
        : <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="shrink-0 rounded-xl border border-neutral-200 px-3 py-1.5 text-sm font-medium text-neutral-700">{open ? 'Ocultar' : 'Cómo'}</button>}
      <button type="button" onClick={close} aria-label="No volver a mostrar" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-neutral-400 hover:bg-neutral-100"><X size={16} /></button>
    </div>
    {open && platform !== 'prompt' && <div className="mt-3"><InstallSteps platform={platform} /></div>}
  </div>
}
