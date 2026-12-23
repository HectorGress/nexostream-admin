'use client'

import { useEffect } from 'react'
import { Toaster } from 'sonner'
import InactivityGuard from '@/components/InactivityGuard'
import { createClient } from '@/lib/supabase'
import {
  aplicarTemaGlobalCSS,
  cargarConfigNegocioRemota,
  guardarConfigNegocioLocal,
  normalizarConfigNegocio,
  obtenerConfigNegocioLocal,
} from '@/lib/configNegocio'

export default function BrandProvider() {
  useEffect(() => {
    // 1. Aplica de inmediato la configuración local para evitar parpadeo
    aplicarTemaGlobalCSS(obtenerConfigNegocioLocal())

    // 2. Carga la configuración global desde Supabase (/api/configuracion)
    cargarConfigNegocioRemota()

    // 3. Escucha cambios en vivo desde Supabase Realtime y eventos locales
    const supabase = createClient()
    const canal = supabase
      .channel('configuracion-negocio-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'configuracion_negocio' },
        (payload: any) => {
          if (payload?.new) {
            guardarConfigNegocioLocal(normalizarConfigNegocio(payload.new))
          } else {
            cargarConfigNegocioRemota()
          }
        }
      )
      .subscribe()

    const aplicarLocal = () => aplicarTemaGlobalCSS(obtenerConfigNegocioLocal())
    window.addEventListener('nexo-config-actualizada', aplicarLocal)
    window.addEventListener('nexo-marca-actualizada', aplicarLocal)
    window.addEventListener('storage', aplicarLocal)

    return () => {
      supabase.removeChannel(canal)
      window.removeEventListener('nexo-config-actualizada', aplicarLocal)
      window.removeEventListener('nexo-marca-actualizada', aplicarLocal)
      window.removeEventListener('storage', aplicarLocal)
    }
  }, [])

  return (
    <>
      <InactivityGuard />
      <Toaster richColors position="bottom-right" />
    </>
  )
}
