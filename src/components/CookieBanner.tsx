'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Cookie } from 'lucide-react'

const STORAGE_KEY = 'nexo_cookies_consent_v1'

export default function CookieBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (!saved) setVisible(true)
    } catch {
      // ignore storage errors
    }
  }, [])

  if (!visible) return null

  const responder = (tipo: 'todas' | 'esenciales') => {
    try {
      window.localStorage.setItem(STORAGE_KEY, tipo)
    } catch {
      // ignore storage errors
    }
    setVisible(false)
  }

  return (
    <div
      role="dialog"
      aria-label="Aviso de cookies"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-[65] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] p-4 shadow-md"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
          <Cookie size={16} />
        </div>
        <div className="space-y-2.5 text-xs">
          <p className="leading-relaxed text-[var(--text-secondary)]">
            Usamos cookies esenciales para tu sesión y preferencias de tema. Consulta nuestra{' '}
            <Link href="/privacidad" className="text-[var(--accent-primary)] font-medium underline underline-offset-2">
              Política de Privacidad
            </Link>.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => responder('todas')}
              className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white font-semibold hover:opacity-90 transition"
            >
              Aceptar
            </button>
            <button
              type="button"
              onClick={() => responder('esenciales')}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-main)] transition"
            >
              Solo esenciales
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
