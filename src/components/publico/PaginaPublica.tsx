'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, MessageCircle, ChevronDown, Loader2, Check, Flame, Sparkles } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { WHATSAPP_ADMIN } from '@/lib/config'
import { SERVICIOS } from '@/lib/configExtra'
import { PUBLICO, PASOS, BENEFICIOS, PREGUNTAS, claveServicio } from '@/lib/configPublico'
import { CONFIG_NEGOCIO_DEFECTO, obtenerConfigNegocioLocal } from '@/lib/configNegocio'
import {
  CATEGORIAS_INDIVIDUALES,
  esCombo,
  categoriaNormalizada,
  parsearCombo,
  extraerDuracionTexto,
} from '@/lib/catalogoHelpers'
import ServicioPunto from '@/components/ServicioPunto'
import ServicioBadge from '@/components/ServicioBadge'
import EstadoServicios from '@/components/EstadoServicios'

const ORDEN_GRUPOS = [...CATEGORIAS_INDIVIDUALES, 'Cuentas completas']

const wa = (texto: string) => `https://wa.me/${WHATSAPP_ADMIN}?text=${encodeURIComponent(texto)}`

export default function PaginaPublica() {
  const [catalogo, setCatalogo] = useState<any[] | null>(null)
  const [disp, setDisp] = useState<Record<string, string>>({})
  const [marca, setMarca] = useState({ nombre: CONFIG_NEGOCIO_DEFECTO.nombre_plataforma, logo: '' })
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [servicio, setServicio] = useState('')
  const [trampa, setTrampa] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const syncMarca = () => {
      const c = obtenerConfigNegocioLocal()
      setMarca({ nombre: c.nombre_plataforma, logo: c.logo_url })
    }
    syncMarca()
    window.addEventListener('nexo-config-actualizada', syncMarca)
    const supabase = createClient()
    const cargarCatalogo = () => {
      supabase
        .from('servicios_catalogo')
        .select('id, nombre, categoria, precio, descripcion')
        .eq('activo', true)
        .order('id', { ascending: true })
        .then(({ data }: any) => setCatalogo(data || []))
    }
    cargarCatalogo()
    const canal = supabase
      .channel('publico-catalogo-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'servicios_catalogo' }, cargarCatalogo)
      .subscribe()

    fetch('/api/publico/disponibilidad', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setDisp(j.disponibilidad || {}))
      .catch(() => undefined)
    return () => {
      window.removeEventListener('nexo-config-actualizada', syncMarca)
      supabase.removeChannel(canal)
    }
  }, [])

  const combos = (catalogo || []).filter((i) => esCombo(i))
  const individuales = (catalogo || []).filter((i) => !esCombo(i))
  const grupos = ORDEN_GRUPOS
    .map((cat) => ({
      id: cat,
      titulo: cat,
      items: individuales.filter((i) => categoriaNormalizada(i) === cat),
    }))
    .filter((g) => g.items.length > 0)

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const r = await fetch('/api/publico/interesado', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, telefono, servicio, web: trampa }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'No pudimos guardar tus datos.')
      setListo(true)
    } catch (err: any) {
      setError(err?.message || 'No pudimos guardar tus datos.')
    }
    setEnviando(false)
  }

  const boton = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition active:scale-[0.98]'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Encabezado */}
      <header className="sticky top-0 z-30 backdrop-blur bg-slate-50/90 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-5 h-14 flex items-center justify-between">
          <a href="#inicio" className="flex items-center gap-2">
            {marca.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={marca.logo} alt={marca.nombre} className="w-7 h-7 rounded-md object-cover" />
            ) : (
              <span className="w-7 h-7 rounded-md bg-indigo-600 text-white text-sm font-bold flex items-center justify-center" style={{ fontFamily: 'var(--font-display)' }}>
                {(marca.nombre[0] || 'N').toUpperCase()}
              </span>
            )}
            <span className="font-semibold" style={{ fontFamily: 'var(--font-display)' }}>{marca.nombre}</span>
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <a href="#combos" className="hover:text-slate-900 font-medium">Combos del Mes</a>
            <a href="#precios" className="hover:text-slate-900">Servicios</a>
            <a href="#como-funciona" className="hover:text-slate-900">Cómo funciona</a>
            <a href="#preguntas" className="hover:text-slate-900">Preguntas</a>
          </nav>
          <Link href="/login" className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium hover:bg-white">Entrar</Link>
        </div>
      </header>

      {/* Portada */}
      <section id="inicio" className="max-w-6xl mx-auto px-5 pt-14 pb-20 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <h1 className="text-5xl md:text-6xl leading-[1.02]">{PUBLICO.titular}</h1>
          <p className="mt-5 text-lg text-slate-600 max-w-lg">{PUBLICO.subtitulo}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#precios" className={`${boton} bg-indigo-600 text-white hover:bg-indigo-700`}>Ver servicios y precios <ArrowRight size={16} /></a>
            {WHATSAPP_ADMIN ? (
              <a href={wa('Hola, quiero información de sus servicios.')} target="_blank" rel="noopener noreferrer" className={`${boton} border border-slate-300 hover:bg-white`}>
                <MessageCircle size={16} /> Escríbenos
              </a>
            ) : (
              <a href="#contacto" className={`${boton} border border-slate-300 hover:bg-white`}>Que me contacten</a>
            )}
          </div>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            {SERVICIOS.slice(0, 6).map((s) => (
              <span key={s} className="inline-flex items-center gap-2"><ServicioPunto servicio={s} /> {s}</span>
            ))}
          </div>
        </div>

        {/* Así se ve el panel del cliente */}
        <div className="relative max-w-sm mx-auto lg:ml-auto w-full">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 rotate-[1.5deg] shadow-sm">
            <p className="text-xs text-slate-500">Así se ve tu panel</p>
            <p className="mt-3 flex items-center gap-2 font-semibold"><ServicioPunto servicio="Netflix" /> Netflix</p>
            <div className="mt-3 flex items-end gap-2">
              <span className="text-6xl font-bold tabular-nums leading-none" style={{ fontFamily: 'var(--font-display)' }}>12</span>
              <span className="text-sm text-slate-500 pb-1.5">días</span>
            </div>
            <div className="mt-3 h-2 rounded-full bg-slate-200 overflow-hidden"><div className="h-full w-2/5 rounded-full bg-emerald-600" /></div>
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3"><p className="text-slate-500">Perfil</p><p className="font-mono font-semibold">P2</p></div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3"><p className="text-slate-500">PIN</p><p className="font-mono font-semibold">••••</p></div>
            </div>
            <div className="mt-4 rounded-lg bg-indigo-600 text-white text-center text-sm font-semibold py-2.5">Renovar</div>
          </div>
          <div className="absolute -bottom-5 -left-3 rounded-xl bg-slate-900 text-white px-4 py-3 text-sm shadow-lg -rotate-2 flex items-center gap-2">
            <Check size={16} className="text-emerald-400" /> Renovación aprobada
          </div>
        </div>
      </section>

      {/* Combos del Mes destacados */}
      {combos.length > 0 && (
        <section id="combos" className="max-w-6xl mx-auto px-5 pb-16">
          <div className="rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-amber-50/60 p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-600 text-white text-xs font-semibold">
                  <Flame size={13} /> Precios de muerte · Combos del Mes
                </span>
                <h2 className="text-3xl md:text-4xl mt-2">Packs de Streaming Exclusivos</h2>
                <p className="text-slate-600 mt-1">Combina tus plataformas favoritas en un solo pago mensual y ahorra desde el primer mes.</p>
              </div>
              <span className="text-xs font-semibold text-indigo-700 bg-indigo-100 px-3 py-1.5 rounded-full">
                {combos.length} packs promocionales activos
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {combos.map((c) => {
                const meta = parsearCombo(c.descripcion)
                return (
                  <div key={c.id || c.nombre} className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col shadow-xs hover:shadow-md transition">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-base leading-snug">{c.nombre}</h3>
                      {meta.ahorro && meta.ahorro > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
                          <Sparkles size={11} /> Ahorras ${meta.ahorro}
                        </span>
                      )}
                    </div>

                    {meta.plataformas.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {meta.plataformas.map((p) => (
                          <ServicioBadge key={p} servicio={p} dark={false} />
                        ))}
                      </div>
                    ) : (
                      c.descripcion && <p className="text-sm text-slate-600 mt-2">{c.descripcion}</p>
                    )}

                    <div className="mt-auto pt-5 flex items-end justify-between gap-3">
                      <div>
                        {meta.antes && (
                          <p className="text-xs text-slate-400 line-through">Individual: ${meta.antes} MXN</p>
                        )}
                        <p className="text-2xl font-bold text-indigo-700" style={{ fontFamily: 'var(--font-display)' }}>
                          ${c.precio}<span className="text-sm font-normal text-slate-500"> MXN / mes</span>
                        </p>
                      </div>
                      {WHATSAPP_ADMIN ? (
                        <a
                          href={wa(`Hola, quiero el combo "${c.nombre}" ($${c.precio} MXN / mes).`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shrink-0"
                        >
                          Pedir combo
                        </a>
                      ) : (
                        <a
                          href="#contacto"
                          onClick={() => setServicio(c.nombre)}
                          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shrink-0"
                        >
                          Pedir combo
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* Servicios y precios */}
      <section id="precios" className="bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-5 py-16 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-3xl md:text-4xl">Servicios individuales</h2>
              <p className="text-slate-600 mt-1">Streaming, música y herramientas IA al mejor precio. Si no hay lugar ahora, te avisamos.</p>
            </div>
            <EstadoServicios dark={false} />
          </div>

          {catalogo === null ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-32 rounded-xl bg-slate-100 animate-pulse" />)}
            </div>
          ) : grupos.length === 0 ? (
            <p className="text-slate-600">Estamos preparando el catálogo. Mientras tanto, déjanos tus datos abajo y te contactamos.</p>
          ) : (
            grupos.map((g) => (
              <div key={g.id} className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">{g.titulo}</h3>
                  <span className="text-xs text-slate-500">{g.items.length} opciones</span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {g.items.map((i) => {
                    const clave = claveServicio(i.nombre)
                    const estado = clave ? disp[clave] : undefined
                    const duracion = extraerDuracionTexto(i.nombre, i.descripcion)
                    return (
                      <div key={i.id || i.nombre} className="rounded-xl border border-slate-200 bg-slate-50 p-5 flex flex-col">
                        <div className="flex items-center justify-between gap-2">
                          <ServicioBadge servicio={i.nombre} dark={false} />
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                            {duracion}
                          </span>
                        </div>
                        {i.descripcion && <p className="text-sm text-slate-600 mt-2">{i.descripcion}</p>}
                        <div className="mt-auto pt-4 flex items-end justify-between gap-3">
                          <div>
                            <p className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                              ${i.precio}<span className="text-sm font-normal text-slate-500"> MXN</span>
                            </p>
                            {estado && (
                              <p className={`text-xs font-medium mt-0.5 ${estado === 'agotado' ? 'text-rose-600' : estado === 'pocos' ? 'text-amber-700' : 'text-emerald-700'}`}>
                                {estado === 'agotado' ? 'Sin lugar por ahora' : estado === 'pocos' ? 'Quedan pocos' : 'Disponible'}
                              </p>
                            )}
                          </div>
                          {WHATSAPP_ADMIN ? (
                            <a href={wa(`Hola, quiero ${i.nombre} ($${i.precio} MXN).`)} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700">Pedir</a>
                          ) : (
                            <a href="#contacto" onClick={() => setServicio(i.nombre)} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700">Pedir</a>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="max-w-6xl mx-auto px-5 py-16">
        <h2 className="text-3xl md:text-4xl">Cómo funciona</h2>
        <div className="mt-8 grid md:grid-cols-3 gap-8">
          {PASOS.map((p) => (
            <div key={p.n}>
              <p className="text-6xl font-bold text-indigo-600/90 leading-none" style={{ fontFamily: 'var(--font-display)' }}>{p.n}</p>
              <h3 className="mt-3 text-lg font-semibold">{p.titulo}</h3>
              <p className="mt-1 text-slate-600">{p.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Beneficios */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-5 py-16">
          <h2 className="text-3xl md:text-4xl">Pensado para que no te preocupes</h2>
          <div className="mt-8 grid sm:grid-cols-2 gap-x-10 gap-y-7">
            {BENEFICIOS.map((b) => (
              <div key={b.titulo} className="border-l-2 border-indigo-600 pl-4">
                <h3 className="font-semibold">{b.titulo}</h3>
                <p className="text-slate-600 mt-1">{b.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Preguntas */}
      <section id="preguntas" className="max-w-3xl mx-auto px-5 py-16">
        <h2 className="text-3xl md:text-4xl">Preguntas frecuentes</h2>
        <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
          {PREGUNTAS.map((q) => (
            <details key={q.p} className="group py-4">
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-medium">
                {q.p}
                <ChevronDown size={18} className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-slate-600">{q.r}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Contacto */}
      <section id="contacto" className="bg-slate-900 text-slate-100">
        <div className="max-w-6xl mx-auto px-5 py-16 grid md:grid-cols-2 gap-10 items-start">
          <div>
            <h2 className="text-3xl md:text-4xl text-white">¿Prefieres que te contactemos?</h2>
            <p className="mt-3 text-slate-300">Déjanos tu nombre y tu WhatsApp y te escribimos con lo que necesitas. Sin compromiso.</p>
            {WHATSAPP_ADMIN && (
              <a href={wa('Hola, quiero información de sus servicios.')} target="_blank" rel="noopener noreferrer" className={`${boton} mt-6 bg-white text-slate-900 hover:bg-slate-100`}>
                <MessageCircle size={16} /> O escríbenos directo
              </a>
            )}
          </div>

          {listo ? (
            <div className="rounded-2xl border border-slate-700 p-6">
              <p className="text-lg font-semibold flex items-center gap-2"><Check className="text-emerald-400" /> ¡Gracias, {nombre.split(' ')[0]}!</p>
              <p className="mt-1 text-slate-300">Recibimos tus datos. Te escribimos pronto por WhatsApp.</p>
            </div>
          ) : (
            <form onSubmit={enviar} className="space-y-3">
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder="Tu nombre" className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-400 outline-none focus:border-indigo-400" />
              <input value={telefono} onChange={(e) => setTelefono(e.target.value)} required type="tel" inputMode="numeric" placeholder="Tu WhatsApp (10 dígitos)" className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-400 outline-none focus:border-indigo-400" />
              <select value={servicio} onChange={(e) => setServicio(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white outline-none focus:border-indigo-400">
                <option value="">¿Qué te interesa? (opcional)</option>
                {Array.from(new Set((catalogo || []).map((i) => i.nombre as string))).map((n) => <option key={n} value={n}>{n}</option>)}
                <option value="Otro">Otro</option>
              </select>
              {/* Campo trampa para bots: las personas no lo ven */}
              <input value={trampa} onChange={(e) => setTrampa(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
              {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
              <button type="submit" disabled={enviando} className={`${boton} w-full bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-60`}>
                {enviando && <Loader2 size={16} className="animate-spin" />} Quiero que me contacten
              </button>
            </form>
          )}
        </div>
      </section>

      <footer className="max-w-6xl mx-auto px-5 py-8 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <p>© {new Date().getFullYear()} NexoStream</p>
        <Link href="/login" className="hover:text-slate-900">Entrar a mi panel</Link>
      </footer>
    </div>
  )
}
