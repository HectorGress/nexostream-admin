'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'

const LIMITE_MS = 30 * 60 * 1000 // 30 minutos de inactividad

export default function InactivityGuard() {
  const pathname = usePathname()
  const router = useRouter()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const protegida = pathname?.startsWith('/admin') || pathname?.startsWith('/cliente')
    if (!protegida) return

    const cerrarPorInactividad = async () => {
      try {
        await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => undefined)
        sessionStorage.removeItem('nexo_onboarding_visto')
        await signOut(auth).catch(() => undefined)
      } finally {
        router.replace(`/login?next=${encodeURIComponent(pathname || '/cliente/dashboard')}&motivo=restringido`)
      }
    }

    const reiniciar = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(cerrarPorInactividad, LIMITE_MS)
    }

    const eventos = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const
    eventos.forEach((ev) => window.addEventListener(ev, reiniciar, { passive: true }))
    reiniciar()

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      eventos.forEach((ev) => window.removeEventListener(ev, reiniciar))
    }
  }, [pathname, router])

  return null
}
