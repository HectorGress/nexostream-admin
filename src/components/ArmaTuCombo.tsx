'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, MessageCircle, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { makeUi, toneClasses } from '@/lib/ui'
import { dinero } from '@/lib/extras'
import { redondear } from '@/lib/utilidades'
import { WHATSAPP_ADMIN } from '@/lib/config'
import { esCombo, esCuentaCompleta } from '@/lib/catalogoHelpers'
import {
  DESCUENTOS_PLATAFORMAS_DEFECTO,
  descuentoPorCantidadPlataformas,
  obtenerConfigNegocioLocal,
  type DescuentosPlataformas,
} from '@/lib/configNegocio'

export default function ArmaTuCombo({ catalogo, perfil, dark }: { catalogo: any[]; perfil: any; dark: boolean }) {
  const ui = makeUi(dark)
  const opciones = catalogo.filter((c) => !esCombo(c) && !esCuentaCompleta(c))
  const [sel, setSel] = useState<number[]>([])
  const [copiado, setCopiado] = useState(false)
  const [descuentos, setDescuentos] = useState<DescuentosPlataformas>(DESCUENTOS_PLATAFORMAS_DEFECTO)

  useEffect(() => {
    const sync = () => setDescuentos(obtenerConfigNegocioLocal().descuentos_plataformas)
    sync()
    window.addEventListener('nexo-config-actualizada', sync)
    return () => window.removeEventListener('nexo-config-actualizada', sync)
  }, [])

  if (opciones.length < 1) return null

  const elegidos = opciones.filter((o) => sel.includes(o.id))
  const subtotal = elegidos.reduce((t, o) => t + Number(o.precio || 0), 0)
  const pct = descuentoPorCantidadPlataformas(elegidos.length, descuentos)
  const total = redondear(subtotal * (1 - pct))
  const ahorro = redondear(subtotal - total)

  const alternar = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])

  const texto =
    `Hola, soy ${perfil?.nombre || 'cliente'}${perfil?.cliente_id ? ` (@${perfil.cliente_id})` : ''}. ` +
    `Quiero contratar: ${elegidos.map((e) => e.nombre).join(', ')}. ` +
    `Total final: ${dinero(total)} MXN${pct > 0 ? ` (con ${Math.round(pct * 100)}% de descuento por ${elegidos.length} plataforma(s))` : ''}.`

  const copiar = () => {
    navigator.clipboard.writeText(texto)
    setCopiado(true)
    toast.success('Pedido copiado para enviar por WhatsApp')
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <section className={`p-5 rounded-2xl border space-y-3 ${ui.card}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Sparkles size={18} className="text-[var(--accent-primary)]" /> Arma tu paquete con descuento
          </h2>
          <p className={`text-sm ${ui.muted}`}>
            1–2 plataformas: <strong>{descuentos.rango_1_2}%</strong> · 3–4 plataformas: <strong>{descuentos.rango_3_4}%</strong> · 5+ plataformas: <strong>{descuentos.rango_5_mas}%</strong>.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => {
          const activo = sel.includes(o.id)
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => alternar(o.id)}
              className={`px-3 py-2 rounded-xl border text-sm font-medium transition ${activo
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white'
                  : dark
                    ? 'bg-[#171719] border-[#39393C] text-[#F8F7F5] hover:bg-[#2C2C2F]'
                    : 'bg-white border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-main)]'
                }`}
            >
              {activo && <Check size={13} className="inline mr-1" />}
              {o.nombre} · ${o.precio} MXN
            </button>
          )
        })}
      </div>

      {elegidos.length > 0 && (
        <div className={`p-4 rounded-xl border space-y-1.5 ${ui.cardInner}`}>
          <div className="flex justify-between text-sm">
            <span className={ui.muted}>Subtotal ({elegidos.length} plataforma{elegidos.length === 1 ? '' : 's'})</span>
            <span>{dinero(subtotal)} MXN</span>
          </div>
          {pct > 0 && (
            <div className="flex justify-between text-sm font-medium text-[#21865B]">
              <span>Descuento aplicado ({Math.round(pct * 100)}%)</span>
              <span>-{dinero(ahorro)} MXN</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold pt-1 border-t border-[var(--border-subtle)]">
            <span>Precio final</span>
            <span className="text-[var(--accent-primary)]">{dinero(total)} MXN</span>
          </div>
        </div>
      )}

      {elegidos.length >= 1 && (
        <div className="flex flex-wrap gap-2">
          {WHATSAPP_ADMIN ? (
            <a href={`https://wa.me/${WHATSAPP_ADMIN}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" className={ui.btnPrimary}>
              <MessageCircle size={16} /> Pedir paquete
            </a>
          ) : null}
          <button type="button" onClick={copiar} className={copiado ? `${ui.btnGhost} ${toneClasses(dark, 'success')}` : ui.btnGhost}>
            {copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? 'Pedido copiado' : 'Copiar pedido'}
          </button>
        </div>
      )}
    </section>
  )
}
