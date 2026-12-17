'use client'

import { useCallback, useEffect, useState } from 'react'

const CLAVE = 'nexo-tema'

function aplicarAttrTema(oscuro: boolean) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-theme', oscuro ? 'dark' : 'light')
  if (oscuro) root.classList.add('dark')
  else root.classList.remove('dark')
}

// Igual que useState(false) para el modo oscuro, pero recuerda la elección en todas las páginas
export function useTema(): [boolean, (v: boolean | ((p: boolean) => boolean)) => void] {
  const [oscuro, setOscuro] = useState(false)

  useEffect(() => {
    try {
      const esOscuro = localStorage.getItem(CLAVE) === 'oscuro'
      setOscuro(esOscuro)
      aplicarAttrTema(esOscuro)
    } catch { /* sin almacenamiento */ }
    const alCambiar = (e: StorageEvent) => {
      if (e.key === CLAVE) {
        const esOscuro = e.newValue === 'oscuro'
        setOscuro(esOscuro)
        aplicarAttrTema(esOscuro)
      }
    }
    const alAvisar = () => {
      try {
        const esOscuro = localStorage.getItem(CLAVE) === 'oscuro'
        setOscuro(esOscuro)
        aplicarAttrTema(esOscuro)
      } catch { /* nada */ }
    }
    window.addEventListener('storage', alCambiar)
    window.addEventListener('nexo-tema', alAvisar)
    return () => {
      window.removeEventListener('storage', alCambiar)
      window.removeEventListener('nexo-tema', alAvisar)
    }
  }, [])

  const cambiar = useCallback((v: boolean | ((p: boolean) => boolean)) => {
    setOscuro((prev) => {
      const nuevo = typeof v === 'function' ? v(prev) : v
      try { localStorage.setItem(CLAVE, nuevo ? 'oscuro' : 'claro') } catch { /* nada */ }
      aplicarAttrTema(nuevo)
      return nuevo
    })
    setTimeout(() => window.dispatchEvent(new Event('nexo-tema')), 0)
  }, [])

  return [oscuro, cambiar]
}
