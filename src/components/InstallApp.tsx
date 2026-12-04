import { useState } from 'react'
import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import { promptInstall, useInstallPlatform, type InstallPlatform } from '../lib/install'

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

// Ajustes → Instalar (la pestaña solo sale si se puede instalar y aún no está instalada).
export function InstallCard() {
  const platform = useInstallPlatform()
  const [busy, setBusy] = useState(false)
  async function install() {
    setBusy(true)
    try { await promptInstall() } finally { setBusy(false) }
  }
  if (platform === 'installed' || platform === 'none') return null
  return <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
    <h2 className="text-base font-semibold">Instalar la app</h2>
    <p className="mt-2 text-sm text-neutral-500">Ábrela desde la pantalla de inicio, a pantalla completa, como cualquier otra app. Ocupa muy poco y se actualiza sola.</p>
    {platform === 'prompt'
      ? <button type="button" disabled={busy} onClick={() => void install()} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"><Download size={17} /> Instalar la app</button>
      : <div className="mt-3"><InstallSteps platform={platform} /></div>}
  </section>
}
