'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bot, Send, X, UserCheck, Sparkles, Loader2, Check } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { auth } from '@/lib/firebase'
import { onAuthStateChanged } from 'firebase/auth'
import {
  BENEFICIOS_LEALTAD_DEFECTO,
  DESCUENTOS_PLATAFORMAS_DEFECTO,
  obtenerConfigNegocioLocal,
} from '@/lib/configNegocio'

type Msg = {
  id: string
  autor: 'bot' | 'user'
  texto: string
}

const CHIPS = [
  '¿Cómo recargo saldo?',
  '¿Cómo compro en la Tienda?',
  '¿Qué significa "Bajo pedido"?',
  '¿Dónde saco mis códigos (Netflix/Disney+)?',
  '¿Qué incluye la garantía?',
  'Hablar con un asesor humano',
]

export default function AsistenteBot({ onIrASoporte }: { onIrASoporte?: () => void }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [logueado, setLogueado] = useState(false)
  const [mensajes, setMensajes] = useState<Msg[]>([
    {
      id: 'init',
      autor: 'bot',
      texto: '¡Hola! Soy el asistente de NexoStream. Elige una pregunta rápida o escribe tu duda.',
    },
  ])
  const [input, setInput] = useState('')
  const [mostrarFormularioAsesor, setMostrarFormularioAsesor] = useState(false)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [duda, setDuda] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviadoOk, setEnviadoOk] = useState(false)
  const [errorForm, setErrorForm] = useState('')
  const finRef = useRef<HTMLDivElement | null>(null)
  const seqRef = useRef(0)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setLogueado(!!u))
    return () => unsub()
  }, [])

  useEffect(() => {
    if (abierto) finRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [mensajes, abierto, mostrarFormularioAsesor])

  const responder = (pregunta: string) => {
    const q = pregunta.toLowerCase()
    const cfg = obtenerConfigNegocioLocal()
    const desc = cfg.descuentos_plataformas || DESCUENTOS_PLATAFORMAS_DEFECTO
    const lealtad = (cfg.beneficios_lealtad || BENEFICIOS_LEALTAD_DEFECTO).filter((l) => l.activo)

    if (q.includes('asesor') || q.includes('humano') || q.includes('comprar') && q.includes('hablar')) {
      if (logueado) {
        if (onIrASoporte) {
          onIrASoporte()
          setAbierto(false)
          return
        }
        router.push('/cliente/dashboard')
        setAbierto(false)
        return
      }
      setMostrarFormularioAsesor(true)
      return 'Con gusto te conecto con un asesor humano. Déjanos tu nombre, WhatsApp y consulta aquí abajo y te respondemos en breve.'
    }

    if (q.includes('recarg') || q.includes('saldo') || q.includes('billetera') || q.includes('transfer')) {
      return `Recargar tu saldo es muy sencillo:\n1) Toca el botón "+ $XX.XX MXN" en la barra superior de tu Panel de Cliente.\n2) Copia la CLABE (${cfg.banco} · ${cfg.clabe}) a nombre de ${cfg.beneficiario}.\n3) Ingresa el monto (mínimo $10 MXN) y el nombre del titular que envió el pago.\n4) Al aprobarse tu transferencia, tu saldo se actualiza al instante.`
    }

    if (q.includes('bajo pedido') || q.includes('24 hr') || q.includes('preparaci')) {
      return 'Cuando un servicio aparece como "Bajo pedido", puedes pagarlo con tu saldo igual que cualquier otro producto. Tu lugar queda reservado en "Mis cuentas" como "En preparación" y se entrega automáticamente en un lapso máximo de 24 hrs.'
    }

    if (q.includes('código') || q.includes('codigo') || q.includes('netflix') || q.includes('disney')) {
      return 'Para consultar códigos temporales (Netflix, Disney+, etc.), abre la pestaña "Códigos" en tu Panel de Cliente o entra a "Mis cuentas" y toca "Consultar código". Ahí verás los enlaces oficiales y credenciales de acceso si aplican.'
    }

    if (q.includes('tienda') || q.includes('carrito') || q.includes('combo') || q.includes('compro')) {
      return 'Para comprar cualquier servicio o combo:\n1) Inicia sesión en tu Panel de Cliente y entra a la pestaña "Tienda".\n2) Añade tus servicios al carrito (puedes abrirlo en el ícono circular de arriba a la derecha).\n3) Paga con tu saldo de billetera: si hay stock, recibes tus accesos al instante en "Mis cuentas".'
    }

    if (q.includes('garant')) {
      return 'Todas nuestras cuentas vigentes tienen garantía total durante el periodo contratado. Si una cuenta falla o pide código de verificación, lo reportas en 1 clic desde tu panel y nuestro equipo lo resuelve o reubica tu perfil sin costo adicional.'
    }

    if (q.includes('panel')) {
      return 'En tu Panel de Cliente tienes:\n• Billetera arriba (+ $XX.XX MXN) para recargar saldo.\n• Tienda con carrito flotante para compras al instante.\n• Mis cuentas para copiar accesos en 1 clic.\n• Códigos para sacar verificaciones tú mismo.'
    }

    if (q.includes('descuento') || q.includes('antig') || q.includes('beneficio') || q.includes('lealtad')) {
      const listaLealtad = lealtad.map((l) => `• ${l.meses} meses: ${l.beneficio}`).join('\n')
      return (
        `Descuentos actuales por cantidad de plataformas:\n` +
        `• 1 a 2 plataformas: ${desc.rango_1_2}%\n` +
        `• 3 a 4 plataformas: ${desc.rango_3_4}%\n` +
        `• 5 o más plataformas: ${desc.rango_5_mas}%\n\n` +
        `Programa de lealtad por antigüedad:\n${listaLealtad}`
      )
    }

    return 'Puedo ayudarte con dudas sobre recargas de saldo, compras en la Tienda, envíos "Bajo pedido" (máx. 24 hrs), Panel de Códigos o garantía. Si prefieres atención directa, toca "Hablar con un asesor humano".'
  }

  const enviarMensaje = (textoUsuario: string) => {
    const t = textoUsuario.trim()
    if (!t) return
    seqRef.current += 1
    const idUser = `u-${seqRef.current}`
    const respuesta = responder(t)
    const nuevos: Msg[] = [{ id: idUser, autor: 'user', texto: t }]
    if (typeof respuesta === 'string') {
      seqRef.current += 1
      nuevos.push({ id: `b-${seqRef.current}`, autor: 'bot', texto: respuesta })
    }
    setMensajes((prev) => [...prev, ...nuevos])
    setInput('')
  }

  const enviarInteresado = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorForm('')
    setEnviando(true)
    try {
      const r = await fetch('/api/publico/interesado', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(),
          telefono: telefono.trim(),
          servicio: duda.trim() ? `Asesor: ${duda.trim().slice(0, 80)}` : 'Consulta con asesor',
        }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'No se pudo enviar tu solicitud.')
      setEnviadoOk(true)
      setMostrarFormularioAsesor(false)
      seqRef.current += 1
      setMensajes((prev) => [
        ...prev,
        { id: `b-${seqRef.current}`, autor: 'bot', texto: '¡Listo! Un asesor humano recibió tus datos y te escribirá por WhatsApp pronto.' },
      ])
    } catch (err: unknown) {
      setErrorForm(err instanceof Error ? err.message : 'Error al enviar tus datos.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      {/* Botón flotante esquina inferior derecha */}
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={abierto ? 'Cerrar asistente' : 'Abrir asistente virtual'}
        className="fixed bottom-20 md:bottom-5 right-5 z-[70] w-13 h-13 rounded-full bg-[var(--accent-primary)] text-white shadow-lg flex items-center justify-center transition hover:scale-105 active:scale-95"
      >
        {abierto ? <X size={22} /> : <Bot size={22} />}
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#21865B] border-2 border-white"
        />
      </button>

      <AnimatePresence>
        {abierto && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-36 md:bottom-20 right-4 left-4 sm:left-auto sm:right-5 sm:w-[370px] z-[70] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xl overflow-hidden flex flex-col max-h-[75vh]"
          >
            {/* Header del Bot */}
            <div className="px-4 py-3 bg-[var(--accent-primary)] text-white space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#21865B] ring-2 ring-white/40" />
                  <span className="font-bold text-sm" style={{ fontFamily: 'var(--font-display)' }}>Asistente NexoStream</span>
                </div>
                <button type="button" onClick={() => setAbierto(false)} className="p-1 rounded-lg hover:bg-white/15" aria-label="Cerrar">
                  <X size={16} />
                </button>
              </div>
              {/* Aviso de IA obligatorio */}
              <p className="text-[11px] text-white/90 flex items-center gap-1">
                <Sparkles size={11} className="shrink-0" />
                Asistente virtual con IA · Puedes pedir hablar con un asesor humano en cualquier momento
              </p>
            </div>

            {/* Historial */}
            <div className="p-3.5 space-y-2.5 overflow-y-auto flex-1 bg-[var(--bg-main)]">
              {mensajes.map((m) => (
                <div key={m.id} className={`flex ${m.autor === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${
                      m.autor === 'user'
                        ? 'bg-[var(--accent-primary)] text-white rounded-br-sm'
                        : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-bl-sm'
                    }`}
                  >
                    {m.texto}
                  </div>
                </div>
              ))}

              {/* Chips rápidos */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {CHIPS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => enviarMensaje(c)}
                    className="text-[11px] font-medium px-2.5 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition text-left"
                  >
                    {c}
                  </button>
                ))}
              </div>

              {/* Formulario de asesor humano (solo visitantes no logueados) */}
              {mostrarFormularioAsesor && !enviadoOk && (
                <form onSubmit={enviarInteresado} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <UserCheck size={14} className="text-[#21865B]" /> Conectar con asesor humano
                  </p>
                  <input
                    type="text"
                    required
                    placeholder="Tu nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs border border-[var(--border-subtle)] bg-[var(--bg-main)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Tu WhatsApp (10 dígitos)"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs border border-[var(--border-subtle)] bg-[var(--bg-main)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                  <input
                    type="text"
                    placeholder="¿En qué te podemos ayudar?"
                    value={duda}
                    onChange={(e) => setDuda(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs border border-[var(--border-subtle)] bg-[var(--bg-main)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                  {errorForm && <p className="text-[11px] text-rose-600">{errorForm}</p>}
                  <button
                    type="submit"
                    disabled={enviando}
                    className="w-full py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    {enviando ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                    Enviar a un asesor
                  </button>
                </form>
              )}

              <div ref={finRef} />
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                enviarMensaje(input)
              }}
              className="p-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escribe tu pregunta…"
                className="flex-1 px-3 py-2 rounded-xl text-xs border border-[var(--border-subtle)] bg-[var(--bg-main)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Enviar"
                className="px-3 py-2 rounded-xl bg-[var(--accent-primary)] text-white disabled:opacity-40"
              >
                <Send size={14} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
