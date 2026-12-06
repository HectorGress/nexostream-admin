'use client'

import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { aplicarColorMarcaCSS, obtenerMarcaLocal } from '@/lib/configPublico'

export default function BrandProvider() {
  useEffect(() => {
    const aplicar = () => {
      const m = obtenerMarcaLocal()
      aplicarColorMarcaCSS(m.colorPrincipal)
    }
    aplicar()
    window.addEventListener('nexo-marca-actualizada', aplicar)
    window.addEventListener('storage', aplicar)
    return () => {
      window.removeEventListener('nexo-marca-actualizada', aplicar)
      window.removeEventListener('storage', aplicar)
    }
  }, [])

  return <Toaster richColors position="bottom-right" />
}
