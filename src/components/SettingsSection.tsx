import { FormEvent, useEffect, useState } from 'react'
import { friendlyError } from '../lib/errors'
import { MEAL_IDS, saveMode, saveSettings, useSettings, type AppMode, type MealId } from '../lib/settings'
import type { WeekStart } from '../lib/domain'
import { NumberInput } from './NumberInput'
import { backupFileName, buildBackup, countRows, EXPORT_TABLES, type ExportRow, type ExportTables } from '../lib/export'
import { validateNewPassword } from '../lib/password'
import { supabase } from '../lib/supabase'
import HouseholdSettings from './HouseholdSettings'
import { forgetHouseholdMembers, useHouseholds } from '../lib/household'
import { pendingInviteCode } from '../lib/invites'
import changelogText from '../../CHANGELOG.md?raw'
import { formatChangelogDate, parseChangelog } from '../lib/changelog'
import { HelpCircle } from 'lucide-react'
import { requestTutorial, resetTutorials, useRequestedTab, useTutorial } from '../lib/tutorial'
import { TUTORIALS, tutorialsForMode } from '../lib/tutorials'
import { PasswordInput } from './PasswordInput'
import { InstallCard } from './InstallApp'
import { useInstallPlatform } from '../lib/install'
import { canSendFeedback, FEEDBACK_KINDS, FEEDBACK_MAX, sendFeedback, type FeedbackKind } from '../lib/feedback'
import { deleteMyAccount, deletePlan, deletePlanText, DELETE_CONFIRMATION, isDeleteConfirmed } from '../lib/account'

const changelog = parseChangelog(changelogText)
const buildDate = new Date(__APP_BUILD_DATE__)
const builtAt = Number.isNaN(buildDate.getTime()) ? '' : buildDate.toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

type Tab = 'cuenta' | 'hogar' | 'preferencias' | 'instalar'

// Pestaña abierta, para no perderla si la sección se vuelve a montar (por ejemplo al cambiar de hogar).
let lastTab: Tab = 'cuenta'
type Notice = { kind: 'ok' | 'error'; text: string } | null

const PAGE_SIZE = 1000
const TABLE_LABELS: Record<string, string> = {
  ingredients: 'ingredientes', recipes: 'recetas', recipe_ingredients: 'ingredientes de recetas', recipe_steps: 'pasos de recetas',
  menu_entries: 'menú', menu_entry_recipes: 'recetas del menú', menu_entry_products: 'productos del menú',
  pantry_items: 'despensa', shopping_lists: 'listas de la compra', shopping_items: 'artículos de la compra',
  purchases: 'compras', purchase_items: 'artículos comprados', consumption_logs: 'consumos', consumption_ingredients: 'ingredientes consumidos',
  receipt_aliases: 'alias de tickets', user_settings: 'preferencias de la cuenta', household_settings: 'preferencias del hogar', menu_day_notes: 'menú sencillo', quick_list_items: 'lista sencilla',
}

const card = 'rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm'
const inputClass = 'w-full rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-marca'
const buttonClass = 'rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50'

function NoticeText({ notice }: { notice: Notice }) {
  if (!notice) return null
  return <p role={notice.kind === 'error' ? 'alert' : 'status'} className={`mt-3 text-sm ${notice.kind === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{notice.text}</p>
}

// Tu nombre: así te ven en las invitaciones («Jose te invita a su hogar») y en tu hogar.
function NameCard() {
  const [name, setName] = useState('')
  const [saved, setSaved] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  useEffect(() => {
    let active = true
    void supabase?.from('user_settings').select('*').maybeSingle().then(({ data }) => {
      const value = ((data as { display_name?: string | null } | null)?.display_name ?? '').trim()
      if (active) { setName(value); setSaved(value) }
    })
    return () => { active = false }
  }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    const clean = name.trim()
    if (clean.length > 40) { setNotice({ kind: 'error', text: 'El nombre puede tener como mucho 40 caracteres.' }); return }
    setSaving(true); setNotice(null)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const userId = sessionData.session?.user.id
      if (!userId) throw new Error('Tu sesión ha caducado. Vuelve a iniciar sesión.')
      const { error } = await supabase.from('user_settings').upsert({ user_id: userId, display_name: clean || null })
      if (error) throw /display_name/.test(error.message) ? new Error('Falta aplicar en Supabase la migración 20261202000100_display_name.sql.') : error
      setSaved(clean)
      forgetHouseholdMembers()
      setNotice({ kind: 'ok', text: clean ? `Listo: te verán como «${clean}».` : 'Listo: se usará el nombre de tu correo.' })
    } catch (error) {
      setNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido guardar el nombre.') })
    } finally { setSaving(false) }
  }

  return <section className={card}>
    <h2 className="text-base font-semibold">Tu nombre</h2>
    <p className="mt-2 text-sm text-neutral-500">Así te verán las personas de tu hogar y quien reciba tus invitaciones («{name.trim() || 'Jose'} te invita a su hogar»).</p>
    <form onSubmit={save} className="mt-3 flex gap-2">
      <input aria-label="Tu nombre" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Por ejemplo, Jose" className={inputClass} />
      <button type="submit" disabled={saving || name.trim() === saved} className="shrink-0 rounded-2xl bg-marca px-4 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Guardando…' : 'Guardar'}</button>
    </form>
    <NoticeText notice={notice} />
  </section>
}

function AccountTab() {
  const [email, setEmail] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [saving, setSaving] = useState(false)
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null)
  const [sessionNotice, setSessionNotice] = useState<Notice>(null)
  const [updating, setUpdating] = useState(false)
  const [updateNotice, setUpdateNotice] = useState<Notice>(null)

  const [exporting, setExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState<string | null>(null)
  const [exportCounts, setExportCounts] = useState<Record<string, number> | null>(null)
  const [exportNotice, setExportNotice] = useState<Notice>(null)

  useEffect(() => {
    let active = true
    supabase?.auth.getUser().then(({ data }) => { if (active) setEmail(data.user?.email ?? null) })
    return () => { active = false }
  }, [])

  async function signOut(global: boolean) {
    if (!supabase) return
    if (global && !window.confirm('¿Cerrar sesión en todos los dispositivos? Tendrás que volver a iniciar sesión en cada uno.')) return
    setSessionNotice(null)
    const { error } = global ? await supabase.auth.signOut({ scope: 'global' }) : await supabase.auth.signOut()
    if (error) setSessionNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido cerrar la sesión.') })
  }

  async function exportData() {
    if (!supabase) return
    setExporting(true)
    setExportNotice(null)
    setExportCounts(null)
    try {
      const tables: ExportTables = {}
      for (const name of EXPORT_TABLES) {
        setExportProgress(`Exportando ${TABLE_LABELS[name] ?? name}…`)
        const rows: ExportRow[] = []
        for (let from = 0; ; from += PAGE_SIZE) {
          const { data, error } = await supabase.from(name).select('*').order(name === 'user_settings' ? 'user_id' : name === 'household_settings' ? 'household_id' : 'id').range(from, from + PAGE_SIZE - 1)
          // Tabla de una migración todavía sin aplicar: se exporta vacía en vez de fallar.
          if (error && (error.code === 'PGRST205' || error.code === '42P01')) break
          if (error) throw error
          rows.push(...((data ?? []) as ExportRow[]))
          if (!data || data.length < PAGE_SIZE) break
        }
        tables[name] = rows
      }
      const backup = buildBackup(tables)
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = backupFileName()
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setExportCounts(countRows(backup.tables))
      setExportNotice({ kind: 'ok', text: 'Copia descargada.' })
    } catch (error) {
      setExportNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido exportar los datos.') })
    } finally {
      setExporting(false)
      setExportProgress(null)
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    const invalid = validateNewPassword(password, repeat)
    if (invalid) { setPasswordNotice({ kind: 'error', text: invalid }); return }
    setSaving(true)
    setPasswordNotice(null)
    const { error } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (error) { setPasswordNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido cambiar la contraseña.') }); return }
    setPassword('')
    setRepeat('')
    setPasswordNotice({ kind: 'ok', text: 'Contraseña actualizada correctamente.' })
  }

  // update() solo comprueba si hay versión nueva: hay que esperar a que el service
  // worker nuevo se instale y tome el control antes de recargar, o se recargaría la antigua.
  async function checkUpdates() {
    setUpdating(true)
    setUpdateNotice(null)
    const worker = navigator.serviceWorker
    const registration = await worker?.getRegistration().catch(() => undefined)
    if (!worker || !registration) { window.location.reload(); return }

    const takenOver = new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 10000)
      worker.addEventListener('controllerchange', () => { window.clearTimeout(timer); resolve() }, { once: true })
    })
    try {
      await registration.update()
    } catch {
      setUpdating(false)
      setUpdateNotice({ kind: 'error', text: 'No se ha podido comprobar. Revisa la conexión.' })
      return
    }
    if (!registration.installing && !registration.waiting) {
      setUpdating(false)
      setUpdateNotice({ kind: 'ok', text: 'Ya tienes la última versión.' })
      return
    }
    await takenOver
    window.location.reload()
  }

  return (
    <div className="space-y-4">
      <NameCard />

      <FeedbackCard />

      <section className={card}>
        <h2 className="text-base font-semibold">Sesión</h2>
        <p className="mt-2 text-sm text-neutral-500">Correo: <span className="font-medium text-neutral-900">{email ?? '—'}</span></p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => signOut(false)} className={buttonClass}>Cerrar sesión</button>
          <button type="button" onClick={() => signOut(true)} className={buttonClass}>Cerrar sesión en todos los dispositivos</button>
        </div>
        <NoticeText notice={sessionNotice} />
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold">Cambiar contraseña</h2>
        <form onSubmit={changePassword} className="mt-3 space-y-3">
          <label className="block text-sm text-neutral-600">Contraseña nueva
            <PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm text-neutral-600">Repite la contraseña
            <PasswordInput autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <button type="submit" disabled={saving} className="rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Guardando…' : 'Cambiar contraseña'}</button>
        </form>
        <NoticeText notice={passwordNotice} />
      </section>

      <section data-tour="cuenta-copia" className={card}>
        <h2 className="text-base font-semibold">Copia de seguridad</h2>
        <p className="mt-2 text-sm text-neutral-500">Descarga un archivo JSON con todos los datos del hogar que estás viendo. No se sube a ningún sitio.</p>
        <button type="button" onClick={exportData} disabled={exporting} className={`${buttonClass} mt-4`}>{exporting ? 'Exportando…' : 'Descargar mis datos'}</button>
        {exportProgress && <p role="status" className="mt-3 text-sm text-neutral-500">{exportProgress}</p>}
        <NoticeText notice={exportNotice} />
        {exportCounts && (
          <ul className="mt-2 space-y-0.5 text-sm text-neutral-600">
            {Object.entries(exportCounts).map(([name, n]) => <li key={name}>{TABLE_LABELS[name] ?? name}: <span className="font-medium text-neutral-900">{n}</span></li>)}
          </ul>
        )}
      </section>

      <section data-tour="cuenta-sobre" className={card}>
        <h2 className="text-base font-semibold">Sobre la app</h2>
        <p className="mt-2 text-sm text-neutral-500">Versión <span className="font-medium text-neutral-900">{__APP_VERSION__}</span>{builtAt && <> · publicada el {builtAt}</>}{__APP_COMMIT__ && <span className="text-neutral-400"> ({__APP_COMMIT__})</span>}</p>
        {/* La licencia AGPL pide ofrecer el código a quien usa la app por internet. */}
        <p className="mt-2 text-sm text-neutral-500">Menu es software libre (licencia AGPL-3.0). <a href="https://github.com/EstiloFutbol/Menu" target="_blank" rel="noreferrer" className="font-medium text-neutral-700 underline underline-offset-2">Ver el código fuente</a></p>
        <button type="button" onClick={checkUpdates} disabled={updating} className={`${buttonClass} mt-4`}>{updating ? 'Buscando…' : 'Buscar actualizaciones'}</button>
        <NoticeText notice={updateNotice} />
        {changelog.length > 0 && <div className="mt-5 border-t border-neutral-100 pt-4">
          <h3 className="text-sm font-semibold text-neutral-900">Novedades de la {changelog[0].version}{changelog[0].date && <span className="font-normal text-neutral-400"> · {formatChangelogDate(changelog[0].date)}</span>}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-600">{changelog[0].changes.map((change) => <li key={change}>{change}</li>)}</ul>
          {changelog.length > 1 && <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium text-neutral-500">Versiones anteriores</summary>
            {changelog.slice(1).map((entry) => <div key={entry.version} className="mt-3">
              <p className="font-medium text-neutral-800">{entry.version}{entry.date && <span className="font-normal text-neutral-400"> · {formatChangelogDate(entry.date)}</span>}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-neutral-600">{entry.changes.map((change) => <li key={change}>{change}</li>)}</ul>
            </div>)}
          </details>}
        </div>}
      </section>

      <DeleteAccountCard />
    </div>
  )
}

// Enviar comentarios: ideas, fallos u otra cosa. Llegan al parte diario del propietario.
function FeedbackCard() {
  const [kind, setKind] = useState<FeedbackKind>('idea')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const current = FEEDBACK_KINDS.find((option) => option.id === kind) ?? FEEDBACK_KINDS[0]

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!canSendFeedback(text)) return
    setSending(true)
    setNotice(null)
    try {
      await sendFeedback(kind, text)
      setText('')
      setNotice({ kind: 'ok', text: 'Enviado. ¡Gracias! Lo leeremos pronto.' })
    } catch (error) {
      setNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido enviar. Inténtalo de nuevo.') })
    } finally {
      setSending(false)
    }
  }

  return <section className={card}>
    <h2 className="text-base font-semibold">Enviar comentarios</h2>
    <p className="mt-2 text-sm text-neutral-500">Cuéntanos qué mejorarías, qué echas en falta o qué no funciona. Lo leemos todo.</p>
    <form onSubmit={send} className="mt-3">
      <div role="radiogroup" aria-label="Tipo de comentario" className="flex flex-wrap gap-2">
        {FEEDBACK_KINDS.map((option) => <button key={option.id} type="button" role="radio" aria-checked={kind === option.id} onClick={() => setKind(option.id)} className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${kind === option.id ? 'border-marca bg-marca text-white' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'}`}>{option.label}</button>)}
      </div>
      <label className="mt-3 block text-sm text-neutral-600"><span className="sr-only">Tu comentario</span>
        <textarea value={text} onChange={(event) => { setText(event.target.value); if (notice?.kind === 'ok') setNotice(null) }} rows={4} maxLength={FEEDBACK_MAX + 200} placeholder={current.placeholder} className={`${inputClass} resize-y`} />
      </label>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button type="submit" disabled={sending || !canSendFeedback(text)} className="rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{sending ? 'Enviando…' : 'Enviar'}</button>
        {text.length > FEEDBACK_MAX - 200 && <span className={`text-xs ${text.length > FEEDBACK_MAX ? 'text-red-600' : 'text-neutral-400'}`}>{text.length}/{FEEDBACK_MAX}</span>}
      </div>
    </form>
    <NoticeText notice={notice} />
  </section>
}

// Borrar mi cuenta (RGPD y Google Play). Explica antes qué se borra y qué se queda.
function DeleteAccountCard() {
  const { households } = useHouseholds()
  const [open, setOpen] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const plan = deletePlan(households)

  async function remove(event: FormEvent) {
    event.preventDefault()
    if (!isDeleteConfirmed(confirmation)) return
    setDeleting(true)
    setNotice(null)
    try {
      await deleteMyAccount()
    } catch (error) {
      setDeleting(false)
      setNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido borrar la cuenta. No se ha borrado nada.') })
    }
  }

  return <section className={card}>
    <h2 className="text-base font-semibold">Borrar mi cuenta</h2>
    <p className="mt-2 text-sm text-neutral-500">Si quieres guardar tus datos, descarga antes la copia de seguridad.</p>
    {!open
      ? <button type="button" onClick={() => setOpen(true)} className="mt-4 rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50">Borrar mi cuenta…</button>
      : <form onSubmit={remove} className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4">
        <ul className="list-disc space-y-1 pl-5 text-sm text-red-900">{deletePlanText(plan).map((line) => <li key={line}>{line}</li>)}</ul>
        <label className="mt-4 block text-sm text-red-900">Para confirmar, escribe <strong>{DELETE_CONFIRMATION}</strong>
          <input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" autoCapitalize="characters" className="mt-1 w-full rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-red-500" />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" disabled={deleting || !isDeleteConfirmed(confirmation)} className="rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{deleting ? 'Borrando…' : 'Borrar mi cuenta para siempre'}</button>
          <button type="button" disabled={deleting} onClick={() => { setOpen(false); setConfirmation(''); setNotice(null) }} className={buttonClass}>Cancelar</button>
        </div>
      </form>}
    <NoticeText notice={notice} />
  </section>
}

const MEAL_LABELS: Record<MealId, string> = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', comida: 'Comida', merienda: 'Merienda', cena: 'Cena' }

const MODES: Array<{ id: AppMode; title: string; text: string }> = [
  { id: 'completo', title: 'Completo', text: 'Menú por comidas con recetas y productos, lista de la compra calculada, tickets y despensa.' },
  { id: 'sencillo', title: 'Sencillo', text: 'Solo Menú, Compra y Ajustes: un texto por día y una lista de la compra escrita a mano.' },
]

// El modo es del hogar y solo cambia lo que se ve: se puede ir y volver sin perder nada.
function ModeCard() {
  const { settings, ready } = useSettings()
  const { current } = useHouseholds()
  const [saving, setSaving] = useState<AppMode | null>(null)
  const [notice, setNotice] = useState<Notice>(null)

  async function choose(mode: AppMode) {
    if (mode === settings.mode) return
    setSaving(mode); setNotice(null)
    try {
      await saveMode(mode)
      setNotice({ kind: 'ok', text: mode === 'sencillo' ? 'Modo sencillo activado. Lo del modo completo sigue guardado y se ve, sin poder cambiarlo, debajo de cada día y en Compra.' : 'Modo completo activado. Lo escrito en el modo sencillo se ve como nota de cada día en el menú y como «Apuntado a mano» en la lista.' })
    } catch (error) {
      setNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido cambiar el modo.') })
    } finally { setSaving(null) }
  }

  return <section data-tour="pref-modo" className={card}>
    <h2 className="text-base font-semibold">Modo de la app</h2>
    <p className="mt-1 text-sm text-neutral-500">Es del hogar: todas las personas de «{current?.name ?? 'tu hogar'}» ven la app igual. Puedes cambiar cuando quieras: no se pierde nada.</p>
    <div role="radiogroup" aria-label="Modo de la app" className="mt-4 grid gap-2 sm:grid-cols-2">
      {MODES.map((mode) => {
        const active = settings.mode === mode.id
        return <button key={mode.id} type="button" role="radio" aria-checked={active} disabled={!ready || saving !== null} onClick={() => void choose(mode.id)} className={`rounded-2xl border p-4 text-left transition disabled:opacity-60 ${active ? 'border-marca bg-neutral-50' : 'border-neutral-200 hover:bg-neutral-50'}`}>
          <span className="flex items-center justify-between text-sm font-semibold text-neutral-900">{mode.title}{active && <span className="text-xs font-medium text-emerald-700">En uso</span>}{saving === mode.id && <span className="text-xs font-normal text-neutral-500">Cambiando…</span>}</span>
          <span className="mt-1 block text-xs text-neutral-500">{mode.text}</span>
        </button>
      })}
    </div>
    <NoticeText notice={notice} />
  </section>
}

// Ayuda: volver a ver cualquier tutorial. Al pulsar «Ver», la app va a esa pestaña y lo empieza.
function HelpCard() {
  const { settings } = useSettings()
  const [notice, setNotice] = useState<Notice>(null)
  const [resetting, setResetting] = useState(false)

  async function reset() {
    setResetting(true); setNotice(null)
    try { await resetTutorials(); setNotice({ kind: 'ok', text: 'Hecho: cada tutorial volverá a salir la primera vez que entres en su pestaña.' }) }
    catch (error) { setNotice({ kind: 'error', text: friendlyError(error, 'No se ha podido.') }) }
    finally { setResetting(false) }
  }

  return <section data-tour="pref-ayuda" className={card}>
    <h2 className="flex items-center gap-2 text-base font-semibold"><HelpCircle size={18} className="text-neutral-500" /> Ayuda</h2>
    <p className="mt-1 text-sm text-neutral-500">Tutoriales de cada pestaña. Pulsa «Ver» para verlo otra vez.</p>
    <ul className="mt-3 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
      {tutorialsForMode(settings.mode).map((id) => <li key={id} className="flex items-center justify-between gap-3 px-4 py-2.5">
        <span className="text-sm text-neutral-800">{TUTORIALS[id].title}</span>
        <button type="button" onClick={() => requestTutorial(id)} className="rounded-xl border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50">Ver</button>
      </li>)}
    </ul>
    <button type="button" onClick={() => void reset()} disabled={resetting} className={`${buttonClass} mt-3`}>{resetting ? 'Un momento…' : 'Volver a mostrarlos todos al entrar'}</button>
    <NoticeText notice={notice} />
  </section>
}

function PreferencesTab() {
  const { settings, loadError } = useSettings()
  const { current } = useHouseholds()
  const [servings, setServings] = useState(String(settings.defaultServings))
  const [weekStartsOn, setWeekStartsOn] = useState<WeekStart>(settings.weekStartsOn)
  const [meals, setMeals] = useState<MealId[]>(settings.visibleMeals)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  // Cuando llegan las preferencias guardadas se reflejan en el formulario.
  useEffect(() => {
    setServings(String(settings.defaultServings))
    setWeekStartsOn(settings.weekStartsOn)
    setMeals(settings.visibleMeals)
  }, [settings])

  const toggleMeal = (id: MealId) => setMeals((current) => {
    if (current.includes(id)) return current.length > 1 ? current.filter((item) => item !== id) : current
    return MEAL_IDS.filter((item) => item === id || current.includes(item))
  })

  async function save(event: FormEvent) {
    event.preventDefault()
    const value = Number(servings)
    if (!Number.isInteger(value) || value < 1 || value > 20) { setNotice({ kind: 'error', text: 'Las raciones deben ser un número entero de 1 a 20.' }); return }
    if (!meals.length) { setNotice({ kind: 'error', text: 'Deja al menos una comida marcada.' }); return }
    setSaving(true)
    setNotice(null)
    try {
      await saveSettings({ ...settings, defaultServings: value, weekStartsOn, visibleMeals: meals })
      setNotice({ kind: 'ok', text: 'Preferencias guardadas.' })
    } catch (error) {
      setNotice({ kind: 'error', text: friendlyError(error, 'No se han podido guardar las preferencias.') })
    } finally { setSaving(false) }
  }

  return (
    <div className="space-y-4">
    <ModeCard />
    <section data-tour="pref-planificacion" className={card}>
      <h2 className="text-base font-semibold">Planificación</h2>
      <p className="mt-1 text-sm text-neutral-500">Son del hogar: valen para todas las personas de «{current?.name ?? 'tu hogar'}».</p>
      {loadError && <p role="alert" className="mt-2 text-sm text-red-600">{loadError}</p>}
      <form onSubmit={save} className="mt-3 space-y-4">
        <label className="block text-sm text-neutral-600">Raciones por defecto
          <NumberInput kind="packages" value={servings} onValueChange={setServings} className={`${inputClass} mt-1`} />
        </label>
        <fieldset>
          <legend className="text-sm text-neutral-600">La semana empieza en</legend>
          <div className="mt-1 flex gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="week-start" checked={weekStartsOn === 1} onChange={() => setWeekStartsOn(1)} /> Lunes</label>
            <label className="flex items-center gap-2"><input type="radio" name="week-start" checked={weekStartsOn === 0} onChange={() => setWeekStartsOn(0)} /> Domingo</label>
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-sm text-neutral-600">Comidas que se muestran en el menú</legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {MEAL_IDS.map((id) => <label key={id} className="flex items-center gap-2"><input type="checkbox" checked={meals.includes(id)} onChange={() => toggleMeal(id)} /> {MEAL_LABELS[id]}</label>)}
          </div>
          <p className="mt-1 text-xs text-neutral-400">Al menos una. Lo ya planificado en comidas ocultas no se borra.</p>
        </fieldset>
        <button type="submit" disabled={saving} className="rounded-2xl bg-marca px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Guardando…' : 'Guardar preferencias'}</button>
      </form>
      <NoticeText notice={notice} />
    </section>
    <HelpCard />
    </div>
  )
}

function SettingsSection() {
  // Con un enlace de invitación pendiente se abre directamente «Hogar» para unirse.
  const [chosen, setTabState] = useState<Tab>(() => (pendingInviteCode() ? 'hogar' : lastTab))
  const setTab = (next: Tab) => { lastTab = next; setTabState(next) }
  // «Instalar» solo sale si se puede instalar y aún no está instalada.
  const platform = useInstallPlatform()
  const canInstall = platform !== 'installed' && platform !== 'none'
  const tab: Tab = chosen === 'instalar' && !canInstall ? 'cuenta' : chosen
  const tabs: Array<{ id: Tab; label: string }> = [{ id: 'cuenta', label: 'Cuenta' }, { id: 'hogar', label: 'Hogar' }, { id: 'preferencias', label: 'Preferencias' }, ...(canInstall ? [{ id: 'instalar' as const, label: 'Instalar' }] : [])]
  // Tutorial de cada pestaña la primera vez (o el pedido desde Ayuda, en su pestaña).
  useRequestedTab('ajustes', (next) => setTab(next as Tab))
  useTutorial('ajustes-cuenta', tab === 'cuenta')
  useTutorial('ajustes-hogar', tab === 'hogar')
  useTutorial('ajustes-preferencias', tab === 'preferencias')

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
      <div data-tour="ajustes-pestanas" role="tablist" aria-label="Secciones de ajustes" className="mt-4 flex gap-1 rounded-2xl border border-neutral-200 bg-white p-1">
        {tabs.map(({ id, label }) => (
          <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex-auto whitespace-nowrap rounded-xl px-1 py-2 text-sm font-medium transition sm:flex-1 sm:px-3 ${tab === id ? 'bg-marca text-white' : 'text-neutral-600 hover:bg-neutral-50'}`}><span className="max-[359px]:text-[13px]">{label}</span></button>
        ))}
      </div>
      <div className="mt-4">
        {tab === 'cuenta' ? <AccountTab /> : tab === 'hogar' ? <HouseholdSettings /> : tab === 'instalar' ? <InstallCard /> : <PreferencesTab />}
      </div>
    </div>
  )
}

export default SettingsSection
