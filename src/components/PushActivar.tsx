'use client'

import { useEffect, useState } from 'react'
import { Bell, BellOff, BellRing } from 'lucide-react'
import { toast } from 'sonner'
import { auth } from '@/lib/firebase'
import { createClient } from '@/lib/supabase'
import { makeUi, toneClasses } from '@/lib/ui'
import { estadoPush, activarPush, esIPhone } from '@/lib/push'
import type { EstadoPush } from '@/lib/push'

export default function PushActivar({ dark, rol }: { dark: boolean; rol: 'admin' | 'cliente' }) {
  const ui = makeUi(dark)
  const [estado, setEstado] = useState<EstadoPush | null>(null)
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    estadoPush().then(setEstado).catch(() => setEstado('no-soportado'))
  }, [])

  if (estado === null) return null

  const desactivar = async () => {
    setCargando(true)
    try {
      const reg = await navigator.serviceWorker?.getRegistration('/sw.js')
      const sub = await reg?.pushManager?.getSubscription()
      const endpoint = sub?.endpoint
      if (sub) await sub.unsubscribe()
      if (auth.currentUser?.uid) {
        const supabase = createClient()
        if (endpoint) {
          await supabase
            .from('push_suscripciones')
            .delete()
            .eq('usuario_id', auth.currentUser.uid)
            .eq('endpoint', endpoint)
        }
        try {
          await supabase.from('profiles').update({ avisos_activos: false }).eq('id', auth.currentUser.uid)
        } catch {
          // columna opcional
        }
      }
      setEstado('inactivo')
      toast.success('Avisos desactivados en este dispositivo')
    } catch {
      toast.error('No se pudieron desactivar los avisos')
    } finally {
      setCargando(false)
    }
  }

  if (estado === 'activo') {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold ${toneClasses(dark, 'success')}`}>
          <BellRing size={14} /> <span className="hidden sm:inline">Avisos activos</span>
        </span>
        <button
          type="button"
          onClick={desactivar}
          disabled={cargando}
          className={ui.iconBtn}
          title="Desactivar avisos en este dispositivo"
          aria-label="Desactivar avisos"
        >
          <BellOff size={15} />
        </button>
      </div>
    )
  }

  const activar = async () => {
    const uid = auth.currentUser?.uid
    if (!uid) return
    if (estado === 'no-soportado') {
      toast.info(
        esIPhone()
          ? 'En iPhone: abre en Safari, toca Compartir → "Agregar a pantalla de inicio", abre la app y vuelve a tocar este botón.'
          : 'Este navegador no permite notificaciones.'
      )
      return
    }
    if (estado === 'bloqueado') {
      toast.error('Bloqueaste las notificaciones. Actívalas desde el candado junto a la dirección.')
      return
    }
    setCargando(true)
    try {
      await activarPush(uid, rol)
      try {
        const supabase = createClient()
        await supabase.from('profiles').update({ avisos_activos: true }).eq('id', uid)
      } catch {
        // columna opcional
      }
      setEstado('activo')
      toast.success('Avisos activados correctamente')
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo activar.')
    }
    setCargando(false)
  }

  return (
    <button onClick={activar} disabled={cargando} className={ui.btnGhost} title="Recibir avisos en este dispositivo">
      <Bell size={16} className={cargando ? 'animate-pulse' : ''} />
      <span className="hidden sm:inline">Activar avisos</span>
    </button>
  )
}
