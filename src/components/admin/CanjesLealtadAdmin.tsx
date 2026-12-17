'use client'

import { useCallback, useEffect, useState } from 'react'
import { Award, CheckCircle2, Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase'
import { makeUi, Pill } from '@/lib/ui'
import { llamarApi } from '@/lib/apiCliente'
import { mesesDesde } from '@/lib/configExtra'
import {
  BENEFICIOS_LEALTAD_DEFECTO,
  obtenerConfigNegocioLocal,
  type NivelLealtad,
} from '@/lib/configNegocio'

type Elegible = {
  uid: string
  nombre: string
  handle: string
  meses: number
  nivel: NivelLealtad
  canjeado: boolean
}

export default function CanjesLealtadAdmin({ dark }: { dark: boolean }) {
  const ui = makeUi(dark)
  const [elegibles, setElegibles] = useState<Elegible[]>([])
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState<string | null>(null)
  const [tablaPendiente, setTablaPendiente] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    const supabase = createClient()
    const cfg = obtenerConfigNegocioLocal()
    const niveles = (cfg.beneficios_lealtad || BENEFICIOS_LEALTAD_DEFECTO).filter((n) => n.activo && n.uso_unico)

    const [{ data: ctas }, { data: profs }, canjesRes] = await Promise.all([
      supabase.from('cuentas_clientes').select('usuario_id, fecha_adquisicion').not('usuario_id', 'is', null),
      supabase.from('profiles').select('id, nombre, cliente_id'),
      llamarApi('/api/admin/lealtad', { accion: 'listar' }).catch(() => ({ canjes: [], tablaPendiente: true })),
    ])

    setTablaPendiente(!!canjesRes?.tablaPendiente)

    const perfilPorId: Record<string, { id: string; nombre?: string | null; cliente_id?: string | null }> = {}
    ;(profs || []).forEach((p: { id: string; nombre?: string | null; cliente_id?: string | null }) => { perfilPorId[p.id] = p })

    const primeraFecha: Record<string, string> = {}
    ;(ctas || []).forEach((c: { usuario_id?: string | null; fecha_adquisicion?: string | null }) => {
      if (!c.usuario_id || !c.fecha_adquisicion) return
      if (!primeraFecha[c.usuario_id] || c.fecha_adquisicion < primeraFecha[c.usuario_id]) {
        primeraFecha[c.usuario_id] = c.fecha_adquisicion
      }
    })

    const canjeMap = new Set<string>()
    ;(canjesRes?.canjes || []).forEach((r: { usuario_id: string; nivel_meses: number; canjeado?: boolean }) => {
      if (r.canjeado) canjeMap.add(`${r.usuario_id}:${r.nivel_meses}`)
    })

    const lista: Elegible[] = []
    Object.entries(primeraFecha).forEach(([uid, fecha]) => {
      const m = mesesDesde(fecha)
      const p = perfilPorId[uid]
      niveles.forEach((niv) => {
        if (m >= niv.meses) {
          lista.push({
            uid,
            nombre: p?.nombre || 'Cliente',
            handle: p?.cliente_id ? `@${p.cliente_id}` : uid.slice(0, 6),
            meses: m,
            nivel: niv,
            canjeado: canjeMap.has(`${uid}:${niv.meses}`),
          })
        }
      })
    })

    lista.sort((a, b) => Number(a.canjeado) - Number(b.canjeado) || b.meses - a.meses)
    setElegibles(lista)
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const alternarCanje = async (item: Elegible) => {
    const key = `${item.uid}:${item.nivel.meses}`
    setProcesando(key)
    try {
      await llamarApi('/api/admin/lealtad', {
        accion: 'marcar',
        usuario_id: item.uid,
        nivel_meses: item.nivel.meses,
        beneficio: item.nivel.beneficio,
        canjeado: !item.canjeado,
      })
      toast.success(item.canjeado ? 'Beneficio marcado como disponible nuevamente' : 'Beneficio marcado como Canjeado / Usado')
      await cargar()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'No se pudo actualizar el canje')
    } finally {
      setProcesando(null)
    }
  }

  return (
    <section className={`p-5 rounded-2xl border space-y-3 ${ui.card}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold flex items-center gap-2">
            <Award size={18} className="text-[var(--accent-primary)]" /> Beneficios de lealtad por canjear
          </h2>
          <p className={`text-xs ${ui.muted}`}>
            Clientes con antigüedad suficiente para beneficios de uso único (3, 6 y 9 meses).
          </p>
        </div>
        <Pill dark={dark} tone="info">{elegibles.filter((e) => !e.canjeado).length} pendientes</Pill>
      </div>

      {tablaPendiente && (
        <p className={`text-xs ${ui.muted}`}>
          Ejecuta el SQL actualizado de <code className="font-mono">supabase/configuracion_negocio.sql</code> para guardar el registro de canjes (<code className="font-mono">canjes_lealtad</code>).
        </p>
      )}

      {cargando ? (
        <p className={`text-xs ${ui.muted}`}>Revisando antigüedad de clientes…</p>
      ) : elegibles.length === 0 ? (
        <p className={`text-xs ${ui.muted}`}>Ningún cliente ha alcanzado aún los niveles configurados.</p>
      ) : (
        <div className={`divide-y max-h-80 overflow-y-auto pr-1 ${ui.divide}`}>
          {elegibles.map((item) => {
            const key = `${item.uid}:${item.nivel.meses}`
            const busy = procesando === key
            return (
              <div key={key} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm">{item.nombre}</span>
                    <span className={`text-xs font-mono ${ui.muted}`}>{item.handle}</span>
                    <Pill dark={dark} tone={item.canjeado ? 'neutral' : 'success'}>
                      {item.nivel.nombre} · {item.meses}m
                    </Pill>
                  </div>
                  <p className={`text-xs mt-0.5 ${ui.muted}`}>{item.nivel.beneficio}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => alternarCanje(item)}
                  className={item.canjeado ? ui.btnGhost : ui.btnPrimary}
                >
                  {busy ? <Loader2 size={14} className="animate-spin" /> : item.canjeado ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
                  {item.canjeado ? 'Canjeado (revertir)' : 'Marcar como canjeado'}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
