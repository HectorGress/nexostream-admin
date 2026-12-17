'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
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
  Mail, Lock, LogIn, UserPlus, Sun, Moon, Eye, EyeOff, AlertCircle, Loader2, CheckCircle2,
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
    window.addEventListener('nexo-config-actualizada', sync)
    return () => window.removeEventListener('nexo-config-actualizada', sync)
  }, [])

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
        // 1. Crear el usuario en Firebase Authentication
        const userCredential = await createUserWithEmailAndPassword(auth, correo, password)
        const user = userCredential.user

        // 2. Mapear el perfil en la tabla 'profiles' de Supabase
        const { error: profileError } = await supabase
          .from('profiles')
          .insert([{ id: user.uid, correo: user.email, rol: 'cliente' }])

        if (profileError) {
          console.error('Error guardando el perfil en Supabase:', profileError)
        }

        router.push('/cliente/dashboard')
      } else {
        // 1. Autenticar con Firebase Auth
        const userCredential = await signInWithEmailAndPassword(auth, correo, password)
        const user = userCredential.user

        // 2. Obtener el rol del usuario desde la tabla 'profiles' de Supabase
        const { data: profile, error: fetchError } = await supabase
          .from('profiles')
          .select('rol')
          .eq('id', user.uid)
          .maybeSingle()

        if (fetchError) {
          console.error('Error consultando el rol:', fetchError)
        }

        if (profile?.rol === 'admin') {
          router.push('/admin/dashboard')
        } else {
          router.push('/cliente/dashboard')
        }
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
      <div className="w-full max-w-md flex items-center justify-between mb-6">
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

      {/* Tarjeta principal minimalista */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="w-full max-w-md p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
      >
        {/* Logotipo N arriba */}
        <div className="flex flex-col items-center mb-7 text-center">
          <LogoNexo size={52} logoUrl={marca.logo} nombre={marca.nombre} className="mb-4" />
          <h1 className="text-2xl font-extrabold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
            {isRegister ? 'Crea tu cuenta' : '¡Bienvenido de vuelta!'}
          </h1>
          <p className="text-sm mt-1.5 text-[var(--text-secondary)]">
            {isRegister ? `Regístrate en ${marca.nombre} para gestionar tus accesos` : `Ingresa a tu cuenta de ${marca.nombre}`}
          </p>
        </div>

        {/* Mensajes */}
        {errorMsg && (
          <div role="alert" className="mb-5 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div role="status" className="mb-5 p-3 rounded-xl border border-[#21865B]/30 bg-[#21865B]/10 text-[#21865B] text-xs flex items-start gap-2">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* Formulario */}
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
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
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

          {/* Recordarme */}
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={recordarme}
              onChange={(e) => setRecordarme(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--accent-primary)]"
            />
            Recordarme en este dispositivo
          </label>

          {/* Casilla legal desmarcada por defecto en modo registro */}
          {isRegister && (
            <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={aceptaLegal}
                onChange={(e) => setAceptaLegal(e.target.checked)}
                className="h-4 w-4 mt-0.5 rounded accent-[var(--accent-primary)] shrink-0"
              />
              <span>
                Acepto los{' '}
                <Link href="/terminos" target="_blank" className="text-[var(--accent-primary)] font-medium underline">
                  Términos y Condiciones
                </Link>{' '}
                y la{' '}
                <Link href="/privacidad" target="_blank" className="text-[var(--accent-primary)] font-medium underline">
                  Política de Privacidad
                </Link>.
              </span>
            </label>
          )}

          {/* Botón tipo píldora en #C4123D */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-6 bg-[var(--accent-primary)] hover:opacity-90 text-white text-sm font-semibold rounded-full flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed mt-2"
          >
            {loading ? (
              <><Loader2 size={18} className="animate-spin" /> Cargando...</>
            ) : isRegister ? (
              <><UserPlus size={18} /> Crear cuenta</>
            ) : (
              <><LogIn size={18} /> Iniciar sesión</>
            )}
          </button>
        </form>

        {/* Toggle Login / Registro */}
        <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister)
              setAceptaLegal(false)
              setErrorMsg('')
              setInfoMsg('')
            }}
            className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            {isRegister
              ? '¿Ya tienes una cuenta? Inicia sesión'
              : '¿Eres cliente nuevo? Crea tu cuenta'}
          </button>
        </div>
      </motion.div>
    </div>
  )
}
