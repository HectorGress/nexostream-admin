'use client'

import { useState } from 'react'
import { Wallet, ShoppingCart, KeyRound, LifeBuoy, X, ChevronRight, ChevronLeft, Sparkles } from 'lucide-react'
import { makeUi } from '@/lib/ui'

type Props = {
  abierto: boolean
  dark: boolean
  onCerrar: (noVolverAMostrar?: boolean) => void
}

const PASOS = [
  {
    titulo: '1. Recarga tu saldo por transferencia',
    descripcion:
      'En el encabezado verás tu billetera (+ $0.00 MXN). Toca ese botón para ver la CLABE oficial, hacer tu transferencia y reportar el titular del pago.',
    detalle: 'Cuando el administrador apruebe tu transferencia, tu saldo se acreditará automáticamente en segundos.',
    icono: Wallet,
  },
  {
    titulo: '2. Carrito flotante y compra instantánea',
    descripcion:
      'Entra a la pestaña Tienda, añade los servicios o combos que quieras y abre tu carrito en el botón flotante de arriba a la derecha.',
    detalle:
      'Si hay stock disponible, recibirás tus accesos al instante en "Mis cuentas". Si un servicio dice "Bajo pedido", se entregará en un lapso máximo de 24 hrs.',
    icono: ShoppingCart,
  },
  {
    titulo: '3. Panel de Códigos y Soporte',
    descripcion:
      '¿Necesitas un código temporal para Netflix o Disney+? Entra a la pestaña Códigos para consultarlo por tu cuenta.',
    detalle:
      'Si tienes cualquier duda o falla, nuestro asistente virtual y el equipo de Soporte te atienden desde la pestaña Soporte o el botón de ayuda abajo a la derecha.',
    icono: KeyRound,
  },
]

export default function OnboardingModal({ abierto, dark, onCerrar }: Props) {
  const ui = makeUi(dark)
  const [paso, setPaso] = useState(0)

  if (!abierto) return null

  const actual = PASOS[paso]
  const Icono = actual.icono
  const esUltimo = paso === PASOS.length - 1

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl space-y-5 ${ui.modal}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4E6EA] text-[#C4123D] text-[11px] font-semibold">
            <Sparkles size={12} /> Guía rápida · Paso {paso + 1} de {PASOS.length}
          </div>
          <button type="button" onClick={() => onCerrar(false)} className={ui.iconBtn} aria-label="Cerrar guía">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#C4123D] text-white flex items-center justify-center shadow-sm">
            <Icono size={24} />
          </div>
          <h3 className="text-xl font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
            {actual.titulo}
          </h3>
          <p className="text-sm leading-relaxed">{actual.descripcion}</p>
          <div className={`p-3 rounded-xl border text-xs leading-relaxed ${ui.cardInner} ${ui.muted}`}>
            {actual.detalle}
          </div>
        </div>

        {/* Indicadores de paso */}
        <div className="flex items-center justify-center gap-2">
          {PASOS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPaso(i)}
              aria-label={`Paso ${i + 1}`}
              className={`h-2 rounded-full transition-all ${
                i === paso ? 'w-7 bg-[#C4123D]' : 'w-2 bg-slate-300 dark:bg-slate-600'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => onCerrar(true)}
            className={`text-xs font-medium hover:underline ${ui.muted}`}
          >
            No volver a mostrar
          </button>

          <div className="flex items-center gap-2">
            {paso > 0 && (
              <button type="button" onClick={() => setPaso((p) => p - 1)} className={ui.btnGhost}>
                <ChevronLeft size={15} /> Atrás
              </button>
            )}
            {esUltimo ? (
              <button
                type="button"
                onClick={() => onCerrar(false)}
                className="px-4 py-2 rounded-xl bg-[#C4123D] text-white text-sm font-semibold hover:opacity-90 transition inline-flex items-center gap-1.5"
              >
                ¡Entendido!
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPaso((p) => p + 1)}
                className="px-4 py-2 rounded-xl bg-[#C4123D] text-white text-sm font-semibold hover:opacity-90 transition inline-flex items-center gap-1.5"
              >
                Siguiente <ChevronRight size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
