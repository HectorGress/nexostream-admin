'use client'

import { useState } from 'react'
import { X, Copy, Check, Landmark, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { makeUi, toneClasses } from '@/lib/ui'
import { llamarApi } from '@/lib/apiCliente'
import type { ConfigNegocio } from '@/lib/configNegocio'

type Props = {
  abierto: boolean
  onCerrar: () => void
  cfg: ConfigNegocio
  dark: boolean
  montoSugerido?: number
  onEnviado: () => void
}

export default function ModalRecarga({ abierto, onCerrar, cfg, dark, montoSugerido, onEnviado }: Props) {
  const ui = makeUi(dark)
  const [monto, setMonto] = useState(() => (montoSugerido && montoSugerido >= 10 ? String(montoSugerido) : ''))
  const [titular, setTitular] = useState('')
  const [copiadoClabe, setCopiadoClabe] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  if (!abierto) return null

  const copiarClabe = () => {
    const val = cfg.clabe || ''
    if (!val) return
    navigator.clipboard.writeText(val)
    setCopiadoClabe(true)
    toast.success('CLABE copiada al portapapeles')
    setTimeout(() => setCopiadoClabe(false), 2000)
  }

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const montoNum = Number(monto)
    if (isNaN(montoNum) || montoNum < 10) {
      setError('El monto mínimo de recarga es $10.00 MXN.')
      return
    }
    if (titular.trim().length < 3) {
      setError('Escribe el nombre completo del titular que envió el pago.')
      return
    }

    setEnviando(true)
    try {
      await llamarApi('/api/cliente/wallet', {
        accion: 'recargar',
        monto: montoNum,
        titular_pago: titular.trim(),
      })
      toast.success('Recarga enviada como Pendiente. La acreditaremos al verificar tu transferencia.')
      setMonto('')
      setTitular('')
      onEnviado()
      onCerrar()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la recarga.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 z-[80] overflow-y-auto">
      <form onSubmit={enviar} className={`border w-full max-w-md p-6 rounded-3xl space-y-4 my-8 ${ui.modal}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-lg" style={{ fontFamily: 'var(--font-display)' }}>
              Recarga por Transferencia
            </h3>
            <p className={`text-xs ${ui.muted}`}>
              Transfiere a nuestra cuenta oficial y registra tu pago para acreditar tu saldo.
            </p>
          </div>
          <button type="button" onClick={onCerrar} className={ui.iconBtn} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        {/* Datos bancarios desde Admin > Configuración */}
        <div className={`p-4 rounded-2xl border space-y-2.5 ${ui.cardInner}`}>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Landmark size={15} className="text-[#C4123D]" />
            <span>Banco: {cfg.banco}</span>
          </div>
          <p className={`text-xs ${ui.muted}`}>
            Beneficiario: <strong className="text-[var(--text-primary)]">{cfg.beneficiario}</strong>
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pt-1">
            <div className="min-w-0">
              <p className={`text-[10px] uppercase tracking-wide ${ui.muted}`}>CLABE</p>
              <p className="font-mono text-sm font-bold tabular-nums break-all">{cfg.clabe}</p>
            </div>
            <button
              type="button"
              onClick={copiarClabe}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border shrink-0 w-full sm:w-auto whitespace-nowrap ${
                copiadoClabe ? toneClasses(dark, 'success') : ui.btnGhost
              }`}
            >
              {copiadoClabe ? <Check size={14} /> : <Copy size={14} />}
              {copiadoClabe ? 'Copiada' : 'Copiar'}
            </button>
          </div>
        </div>

        <label className="block space-y-1">
          <span className={`text-xs font-semibold ${ui.muted}`}>¿Cuánto transferiste? (MXN) *</span>
          <input
            type="number"
            min="10"
            step="0.01"
            required
            placeholder="Ej. 150.00 (mínimo $10.00)"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className={ui.input}
          />
        </label>

        <div className="space-y-1.5">
          <label className="block space-y-1">
            <span className={`text-xs font-semibold ${ui.muted}`}>Nombre del titular que envió el pago *</span>
            <input
              type="text"
              required
              placeholder="Ej. Juan Pérez López"
              value={titular}
              onChange={(e) => setTitular(e.target.value)}
              className={ui.input}
            />
          </label>
          <p className={`text-[11px] flex items-start gap-1.5 p-2.5 rounded-xl border ${toneClasses(dark, 'warning')}`}>
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>Si el nombre no coincide con el pago, no podremos verificarlo.</span>
          </p>
        </div>

        {error && (
          <div role="alert" className={`p-3 rounded-xl border text-xs ${toneClasses(dark, 'danger')}`}>
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
          <button type="button" onClick={onCerrar} className={ui.btnGhost}>
            Cancelar
          </button>
          <button
            type="submit"
            disabled={enviando}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C4123D] hover:opacity-90 transition disabled:opacity-50"
          >
            {enviando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            Pago realizado, verificar
          </button>
        </div>
      </form>
    </div>
  )
}
