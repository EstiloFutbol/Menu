import type { Session } from '@supabase/supabase-js'
import { MailCheck } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { clearPendingInviteCode, formatInviteCode, inviteCodeFromUrl, inviteInfoFromRpc, inviteMessage, normalizeInviteCode, savePendingInviteCode, signupInviteData, type InviteInfo } from '../lib/invites'
import { validateNewPassword } from '../lib/password'
import { PasswordInput } from './PasswordInput'
import { Logo } from './Logo'
import { takeAccountDeletedNotice } from '../lib/account'

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Crear cuenta: solo con el código de invitación de alguien que ya usa la app.
  // Un enlace de invitación (?invitacion=CODIGO) abre directamente el registro con el código escrito.
  const [mode, setMode] = useState<'login' | 'signup'>(() => (inviteCodeFromUrl(window.location.href) ? 'signup' : 'login'))
  const [inviteCode, setInviteCode] = useState(() => formatInviteCode(inviteCodeFromUrl(window.location.href) ?? ''))
  const [repeatPassword, setRepeatPassword] = useState('')
  const [signupEmail, setSignupEmail] = useState<string | null>(null)
  // Quién invita y a qué hogar, para decirlo en la pantalla y en el correo de confirmación.
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null)
  // Tras borrar la cuenta se vuelve aquí: se avisa una vez de que está hecho.
  const [accountDeleted, setAccountDeleted] = useState(false)

  useEffect(() => {
    const code = normalizeInviteCode(inviteCode)
    if (mode !== 'signup' || code.length !== 8 || !supabase) { setInviteInfo(null); return }
    let active = true
    void supabase.rpc('app_invite_info', { p_code: code }).then(({ data }) => { if (active) setInviteInfo(inviteInfoFromRpc(data)) })
    return () => { active = false }
  }, [inviteCode, mode])

  useEffect(() => {
    // Se quita el código de la barra de direcciones para que no se quede en el historial.
    // Si ya tiene cuenta, el código se guarda para ofrecerle unirse al hogar desde Ajustes → Hogar.
    const url = new URL(window.location.href)
    const code = inviteCodeFromUrl(url.toString())
    if (code) savePendingInviteCode(code)
    if (url.searchParams.has('invitacion')) {
      url.searchParams.delete('invitacion')
      window.history.replaceState(null, '', url.toString())
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession && takeAccountDeletedNotice()) setAccountDeleted(true)
      setLoading(false)
    })

    return () => data.subscription.unsubscribe()
  }, [])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return

    setSubmitting(true)
    setError(null)

    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password })

    if (loginError) {
      setError('No se ha podido iniciar sesión. Revisa el correo y la contraseña.')
    }

    setSubmitting(false)
  }

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const code = normalizeInviteCode(inviteCode)
    if (code.length !== 8) { setError('El código de invitación tiene 8 letras y números, por ejemplo K7MQ-2PXA.'); return }
    const passwordError = validateNewPassword(password, repeatPassword)
    if (passwordError) { setError(passwordError); return }

    setSubmitting(true)
    setError(null)
    // Se comprueba el código antes para dar un mensaje claro; la base de datos lo vuelve a comprobar al crear la cuenta.
    const { data: infoData, error: checkError } = await supabase.rpc('app_invite_info', { p_code: code })
    const info = inviteInfoFromRpc(infoData)
    if (checkError || !info) {
      setError(checkError ? 'Ahora mismo no se pueden crear cuentas nuevas.' : 'El código de invitación no es válido, ha caducado o ya se usó.')
      setSubmitting(false)
      return
    }
    const { data, error: signupError } = await supabase.auth.signUp({
      email,
      password,
      // Los datos de la invitación van al correo de confirmación; la base de datos comprueba que son los de verdad.
      options: { data: signupInviteData(code, info), emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString() },
    })
    setSubmitting(false)
    if (signupError) { setError(friendlyError(signupError, 'No se pudo crear la cuenta.')); return }
    // El código ya está usado: no hay que ofrecer unirse con él al entrar.
    clearPendingInviteCode()
    // Con la confirmación por correo activada no hay sesión todavía: hay que confirmar el correo.
    if (!data.session) setSignupEmail(email)
  }

  function switchMode(next: 'login' | 'signup') {
    setMode(next)
    setError(null)
    setPassword('')
    setRepeatPassword('')
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f7f5] px-4">
        <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-7 shadow-sm">
          <h1 className="text-2xl font-semibold tracking-tight">Falta conectar Supabase</h1>
          <p className="mt-3 text-sm leading-6 text-neutral-500">
            Configura VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY para poder usar Menu.
          </p>
        </div>
      </main>
    )
  }

  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-[#f7f7f5] text-sm text-neutral-500">Cargando…</div>
  }

  if (!session) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f7f5] px-4">
        <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-7 shadow-sm">
          <Logo size={48} />
          <h1 className="mt-6 text-3xl font-semibold tracking-tight">Menu</h1>
          <p className="mt-2 text-sm leading-6 text-neutral-500">Tu planificación semanal, recetas, compra y despensa.</p>
          {accountDeleted && <p role="status" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Tu cuenta se ha borrado. Gracias por haber usado Menu.</p>}

          {signupEmail ? (
            <div className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <MailCheck size={20} className="text-emerald-700" />
              <p className="mt-2 font-medium">Cuenta creada. Falta confirmar el correo.</p>
              <p className="mt-1 text-emerald-800">Te hemos enviado un correo a <strong>{signupEmail}</strong>. Ábrelo y pulsa el enlace para confirmar la cuenta; después entra aquí con tu correo y contraseña.</p>
              <button type="button" onClick={() => { setSignupEmail(null); switchMode('login') }} className="mt-3 font-medium text-emerald-800 underline underline-offset-2">Ir a entrar</button>
            </div>
          ) : mode === 'signup' ? (
          <form onSubmit={handleSignup} className="mt-7 space-y-4">
            {inviteInfo
              ? <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{inviteMessage(inviteInfo)}</p>
              : <p className="rounded-2xl bg-neutral-50 px-4 py-3 text-sm text-neutral-600">Para crear una cuenta necesitas el código de invitación de alguien que ya usa Menu.</p>}
            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Código de invitación</span>
              <input
                required
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
                placeholder="K7MQ-2PXA"
                className="mt-1.5 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 font-mono text-sm tracking-wider outline-none transition focus:border-neutral-400"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Correo electrónico</span>
              <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-neutral-400" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Contraseña</span>
              <PasswordInput autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-neutral-400" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Repite la contraseña</span>
              <PasswordInput autoComplete="new-password" required value={repeatPassword} onChange={(event) => setRepeatPassword(event.target.value)} className="mt-1.5 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-neutral-400" />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button type="submit" disabled={submitting} className="w-full rounded-2xl bg-marca px-4 py-3 text-sm font-medium text-white transition hover:bg-marca-oscuro disabled:opacity-60">
              {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
            </button>
            <button type="button" onClick={() => switchMode('login')} className="w-full text-sm font-medium text-neutral-500 hover:text-neutral-800">Ya tengo cuenta: entrar</button>
          </form>
          ) : (
          <form onSubmit={handleLogin} className="mt-7 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Correo electrónico</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-neutral-400"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-neutral-700">Contraseña</span>
              <PasswordInput
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-neutral-400"
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-2xl bg-marca px-4 py-3 text-sm font-medium text-white transition hover:bg-marca-oscuro disabled:opacity-60"
            >
              {submitting ? 'Entrando…' : 'Entrar'}
            </button>
            <button type="button" onClick={() => switchMode('signup')} className="w-full text-sm font-medium text-neutral-500 hover:text-neutral-800">¿Tienes una invitación? Crear cuenta</button>
          </form>
          )}
        </div>
      </main>
    )
  }

  return children
}
