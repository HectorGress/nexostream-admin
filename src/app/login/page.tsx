'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { auth } from '@/lib/firebase'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'firebase/auth'
import { createClient } from '@/lib/supabase'
import { validarCorreo } from '@/lib/cuentas'
import { useTema } from '@/lib/useTema'
import { obtenerConfigNegocioLocal } from '@/lib/configNegocio'
import LogoNexo from '@/components/LogoNexo'
import {
  Mail, Lock, LogIn, UserPlus, Sun, Moon, Eye, EyeOff, AlertCircle, Loader2, CheckCircle2, ArrowRight,
} from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isRegister, setIsRegister] = useState(false)
  const [recordarme, setRecordarme] = useState(true)
  const [aceptaLegal, setAceptaLegal] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const [isDarkMode, setIsDarkMode] = useTema()
  const [showPassword, setShowPassword] = useState(false)
  const [marca, setMarca] = useState({ nombre: 'NexoStream', logo: '' })

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const sync = () => {
      const c = obtenerConfigNegocioLocal()
      setMarca({ nombre: c.nombre_plataforma, logo: c.logo_url })
    }
    sync()
    try {
      const params = new URLSearchParams(window.location.search)
      if (params.get('motivo') === 'restringido' || params.get('next')) {
        setErrorMsg('Acceso restringido o sesión caducada. Inicia sesión de forma segura.')
      }
    } catch {
      // ignore
    }
    window.addEventListener('nexo-config-actualizada', sync)
    return () => window.removeEventListener('nexo-config-actualizada', sync)
  }, [])

  const alternarModo = () => {
    setIsRegister((v) => !v)
    setAceptaLegal(false)
    setErrorMsg('')
    setInfoMsg('')
  }

  const handleRecuperar = async () => {
    setErrorMsg('')
    setInfoMsg('')
    const correo = email.trim().toLowerCase()
    if (!validarCorreo(correo)) {
      setErrorMsg('Escribe tu correo electrónico arriba para enviarte el enlace de recuperación.')
      return
    }
    setLoading(true)
    try {
      await sendPasswordResetEmail(auth, correo)
      setInfoMsg('Te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja o spam.')
    } catch {
      setErrorMsg('No pudimos enviar el correo de recuperación. Verifica que esté bien escrito.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')

    const correo = email.trim().toLowerCase()
    if (!validarCorreo(correo)) {
      setErrorMsg('Escribe un correo electrónico válido.')
      return
    }
    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.')
      return
    }
    if (isRegister && !aceptaLegal) {
      setErrorMsg('Debes aceptar los Términos y la Política de Privacidad para crear tu cuenta.')
      return
    }

    setLoading(true)

    try {
      await setPersistence(auth, recordarme ? browserLocalPersistence : browserSessionPersistence)

      if (isRegister) {
        const userCredential = await createUserWithEmailAndPassword(auth, correo, password)
        const user = userCredential.user

        const { error: profileError } = await supabase
          .from('profiles')
          .insert([{ id: user.uid, correo: user.email, rol: 'cliente' }])

        if (profileError) {
          console.error('Error guardando el perfil en Supabase:', profileError)
        }

        const idToken = await user.getIdToken()
        await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        })
        try { sessionStorage.removeItem('nexo_onboarding_visto') } catch {}

        router.push('/cliente/dashboard')
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, correo, password)
        const user = userCredential.user

        const idToken = await user.getIdToken()
        const sessRes = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        })
        const sessJson = sessRes.ok ? await sessRes.json().catch(() => null) : null
        try { sessionStorage.removeItem('nexo_onboarding_visto') } catch {}

        let rol = sessJson?.rol
        if (!rol) {
          const { data: profile, error: fetchError } = await supabase
            .from('profiles')
            .select('rol')
            .eq('id', user.uid)
            .maybeSingle()
          if (fetchError) {
            console.error('Error consultando el rol:', fetchError)
          }
          rol = profile?.rol
        }

        let destino = rol === 'admin' ? '/admin/dashboard' : '/cliente/dashboard'
        try {
          const next = new URLSearchParams(window.location.search).get('next') || ''
          if (next.startsWith('/') && (!next.startsWith('/admin') || rol === 'admin')) {
            destino = next
          }
        } catch {
          // ignore
        }
        router.push(destino)
      }
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        setErrorMsg('El correo electrónico ya está registrado.')
      } else if (
        error.code === 'auth/invalid-credential' ||
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password'
      ) {
        setErrorMsg('Usuario o contraseña incorrectos.')
      } else if (error.code === 'auth/weak-password') {
        setErrorMsg('La contraseña debe tener al menos 6 caracteres.')
      } else if (error.code === 'auth/invalid-email') {
        setErrorMsg('Escribe un correo electrónico válido.')
      } else if (error.code === 'auth/too-many-requests') {
        setErrorMsg('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.')
      } else if (error.code === 'auth/network-request-failed') {
        setErrorMsg('Sin conexión. Revisa tu internet e inténtalo de nuevo.')
      } else if (error.code === 'auth/user-disabled') {
        setErrorMsg('Esta cuenta está deshabilitada. Contacta al administrador.')
      } else {
        setErrorMsg('Ocurrió un error. Intenta nuevamente.')
      }
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full pl-11 py-3 rounded-xl text-sm border outline-none transition duration-150 bg-[var(--bg-main)] border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-secondary)]/70 focus:ring-2 focus:ring-[var(--accent-primary)]/20 focus:border-[var(--accent-primary)]'

  const iconClass = 'absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-secondary)]'

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-[var(--bg-main)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Barra superior minimalista */}
      <div className="w-full max-w-4xl flex items-center justify-between mb-5">
        <Link href="/" className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition">
          ← Volver a la tienda
        </Link>
        <button
          type="button"
          onClick={() => setIsDarkMode(!isDarkMode)}
          className="px-3.5 py-1.5 text-xs font-medium rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] flex items-center gap-1.5 hover:opacity-90 transition"
        >
          {isDarkMode ? <Sun size={14} /> : <Moon size={14} />}
          {isDarkMode ? 'Claro' : 'Oscuro'}
        </button>
      </div>

      {/* Tarjeta dividida con panel diagonal animado */}
      <div className="relative w-full max-w-4xl rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-sm overflow-hidden md:min-h-[540px]">
        {/* Encabezado compacto móvil (<768px) */}
        <div className="md:hidden bg-[#C4123D] text-white px-6 py-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <LogoNexo size={30} logoUrl={marca.logo} nombre={marca.nombre} />
            </div>
            <div>
              <h2 className="text-lg font-extrabold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
                {isRegister ? `¡Únete a ${marca.nombre}!` : '¡Bienvenido de vuelta!'}
              </h2>
              <p className="text-xs text-white/85">
                {isRegister ? 'Crea tu cuenta en segundos' : 'Accede a tus plataformas y renovaciones'}
              </p>
            </div>
          </div>
        </div>

        {/* Contenedor del formulario (en escritorio se desliza de izquierda a derecha) */}
        <div
          className={`w-full md:w-1/2 p-6 sm:p-10 flex flex-col justify-center transition-transform duration-500 ease-in-out ${
            isRegister ? 'md:translate-x-full' : 'md:translate-x-0'
          }`}
        >
          <div className="mb-6">
            <div className="hidden md:flex items-center gap-2.5 mb-3">
              <LogoNexo size={32} logoUrl={marca.logo} nombre={marca.nombre} />
              <span className="text-sm font-bold text-[var(--text-secondary)]" style={{ fontFamily: 'var(--font-display)' }}>
                {marca.nombre}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
              {isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
            </h1>
            <p className="text-xs sm:text-sm mt-1 text-[var(--text-secondary)]">
              {isRegister ? 'Regístrate para gestionar tus cuentas y renovaciones' : 'Ingresa tus credenciales para continuar'}
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="mb-4 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div role="status" className="mb-4 p-3 rounded-xl border border-[#21865B]/30 bg-[#21865B]/10 text-[#21865B] text-xs flex items-start gap-2">
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail size={17} className={iconClass} />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu_correo@gmail.com"
                  className={`${inputClass} pr-4`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Contraseña
                </label>
                {!isRegister && (
                  <button
                    type="button"
                    onClick={handleRecuperar}
                    className="text-xs font-medium text-[#C4123D] hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock size={17} className={iconClass} />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {isRegister && (
                <p className="text-[11px] mt-1.5 text-[var(--text-secondary)]">Mínimo 6 caracteres.</p>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={recordarme}
                onChange={(e) => setRecordarme(e.target.checked)}
                className="h-4 w-4 rounded accent-[#C4123D]"
              />
              Recordarme en este dispositivo
            </label>

            {isRegister && (
              <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={aceptaLegal}
                  onChange={(e) => setAceptaLegal(e.target.checked)}
                  className="h-4 w-4 mt-0.5 rounded accent-[#C4123D] shrink-0"
                />
                <span>
                  Acepto los{' '}
                  <Link href="/terminos" target="_blank" className="text-[#C4123D] font-medium underline">
                    Términos y Condiciones
                  </Link>{' '}
                  y la{' '}
                  <Link href="/privacidad" target="_blank" className="text-[#C4123D] font-medium underline">
                    Política de Privacidad
                  </Link>.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 bg-[#C4123D] hover:opacity-90 text-white text-sm font-semibold rounded-full flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {loading ? (
                <><Loader2 size={18} className="animate-spin" /> Cargando...</>
              ) : isRegister ? (
                <><UserPlus size={18} /> Registrarse</>
              ) : (
                <><LogIn size={18} /> Iniciar sesión</>
              )}
            </button>
          </form>

          {/* Toggle en móvil */}
          <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] text-center md:hidden">
            <button
              type="button"
              onClick={alternarModo}
              className="text-xs font-semibold text-[#C4123D] hover:underline"
            >
              {isRegister ? '¿Ya tienes una cuenta? Inicia sesión' : '¿Eres cliente nuevo? Regístrate aquí'}
            </button>
          </div>
        </div>

        {/* Panel diagonal animado en escritorio (>=768px) */}
        <div
          style={{
            clipPath: isRegister
              ? 'polygon(0 0, 92% 0, 100% 100%, 0 100%)'
              : 'polygon(8% 0, 100% 0, 100% 100%, 0 100%)',
          }}
          className={`hidden md:flex flex-col justify-center items-center text-center p-10 text-white bg-[#C4123D] absolute top-0 left-0 w-1/2 h-full z-10 transition-all duration-500 ease-in-out ${
            isRegister ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="max-w-xs space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white/15 flex items-center justify-center">
              <LogoNexo size={40} logoUrl={marca.logo} nombre={marca.nombre} />
            </div>
            <h2 className="text-3xl font-extrabold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
              {isRegister ? `¡Únete a ${marca.nombre}!` : '¡Bienvenido de vuelta!'}
            </h2>
            <p className="text-sm text-white/90 leading-relaxed">
              {isRegister
                ? 'Administra tus suscripciones, consulta tus accesos en 1 clic y renueva sin complicaciones.'
                : '¿Aún no tienes cuenta? Regístrate en segundos para recibir tus accesos y beneficios por lealtad.'}
            </p>
            <button
              type="button"
              onClick={alternarModo}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border-2 border-white text-white text-sm font-semibold hover:bg-white hover:text-[#C4123D] transition"
            >
              {isRegister ? 'Iniciar sesión' : 'Registrarse'}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
