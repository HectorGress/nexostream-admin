'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Search, ShoppingCart, Plus, Minus, Trash2, Wallet, FileText, Loader2, CheckCircle2, Sparkles, X, Clock,
} from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase'
import { makeUi, Pill, toneClasses } from '@/lib/ui'
import { llamarApi } from '@/lib/apiCliente'
import { TERMINOS_PLATAFORMA_DEFECTO } from '@/lib/configNegocio'
import {
  CATEGORIAS_INDIVIDUALES,
  esCombo,
  categoriaNormalizada,
  extraerDuracionTexto,
} from '@/lib/catalogoHelpers'
import ServicioLogo from '@/components/ServicioLogo'

type ItemTienda = {
  id: number
  nombre: string
  categoria: string
  precio: number
  descripcion?: string | null
  terminos_condiciones?: string | null
  imagen_url?: string | null
  libres?: number
  semaforo?: 'disponible' | 'ultimos' | 'bajo_pedido' | 'agotado'
}

type CarritoItem = {
  id: number
  nombre: string
  precio: number
  imagen_url?: string | null
  cantidad: number
}

type Props = {
  catalogo: any[]
  saldo: number
  dark: boolean
  onAbrirRecarga: (montoFaltante?: number) => void
  onCompraExitosa: (nuevoSaldo: number, resumen?: { entregadas?: any[]; pendientes?: any[] }) => void
}

const FILTROS = ['Todas', ...CATEGORIAS_INDIVIDUALES, 'Combos'] as const

export default function TiendaCliente({ catalogo, saldo, dark, onAbrirRecarga, onCompraExitosa }: Props) {
  const ui = makeUi(dark)
  const [busqueda, setBusqueda] = useState('')
  const [catActiva, setCatActiva] = useState<string>('Todas')
  const [stockMap, setStockMap] = useState<Record<number, { libres: number; semaforo: ItemTienda['semaforo'] }>>({})
  const [cantidades, setCantidades] = useState<Record<number, number>>({})
  const [terminosAbiertos, setTerminosAbiertos] = useState<Record<number, boolean>>({})
  const [carrito, setCarrito] = useState<CarritoItem[]>([])
  const [carritoAbierto, setCarritoAbierto] = useState(false)
  const [modalBajoPedido, setModalBajoPedido] = useState<{ servicios: string[] } | null>(null)
  const [pagando, setPagando] = useState(false)

  const cargarDisponibilidad = useCallback(() => {
    fetch('/api/publico/disponibilidad', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        const map: Record<number, { libres: number; semaforo: ItemTienda['semaforo'] }> = {}
        ;(j?.categorias || []).forEach((g: any) => {
          ;(g.items || []).forEach((i: any) => {
            if (i.id != null) map[Number(i.id)] = { libres: Number(i.libres || 0), semaforo: i.semaforo }
          })
        })
        ;(j?.combos || []).forEach((c: any) => {
          if (c.id != null) map[Number(c.id)] = { libres: 1, semaforo: 'bajo_pedido' }
        })
        setStockMap(map)
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    cargarDisponibilidad()
    const supabase = createClient()
    const canal = supabase
      .channel('tienda-stock-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cuentas_madre' }, cargarDisponibilidad)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cuentas_clientes' }, cargarDisponibilidad)
      .subscribe()
    return () => {
      supabase.removeChannel(canal)
    }
  }, [cargarDisponibilidad])

  const itemsVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return (catalogo || []).filter((item: any) => {
      const esC = esCombo(item)
      const grupo = esC ? 'Combos' : categoriaNormalizada(item)
      if (catActiva !== 'Todas' && grupo !== catActiva) return false
      if (!q) return true
      return (
        String(item.nombre || '').toLowerCase().includes(q) ||
        String(item.descripcion || '').toLowerCase().includes(q) ||
        grupo.toLowerCase().includes(q)
      )
    })
  }, [catalogo, busqueda, catActiva])

  const getCant = (id: number) => cantidades[id] || 1
  const setCant = (id: number, val: number) =>
    setCantidades((prev) => ({ ...prev, [id]: Math.max(1, Math.min(10, val)) }))

  const anadirAlCarrito = (item: any) => {
    const cant = getCant(item.id)
    setCarrito((prev) => {
      const existe = prev.find((x) => x.id === item.id)
      if (existe) {
        return prev.map((x) => (x.id === item.id ? { ...x, cantidad: x.cantidad + cant } : x))
      }
      return [
        ...prev,
        {
          id: item.id,
          nombre: item.nombre,
          precio: Number(item.precio) || 0,
          imagen_url: item.imagen_url || null,
          cantidad: cant,
        },
      ]
    })
    toast.success(`${cant}× ${item.nombre} añadido al carrito`)
    setCarritoAbierto(true)
  }

  const cambiarCantCarrito = (id: number, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((x) => (x.id === id ? { ...x, cantidad: x.cantidad + delta } : x))
        .filter((x) => x.cantidad > 0)
    )
  }

  const totalArticulos = carrito.reduce((s, i) => s + i.cantidad, 0)
  const totalCarrito = carrito.reduce((t, i) => t + i.precio * i.cantidad, 0)
  const alcanzaSaldo = saldo >= totalCarrito && totalCarrito > 0
  const faltante = Math.max(10, Math.ceil((totalCarrito - saldo) * 100) / 100)

  const pagarConSaldo = async () => {
    if (!alcanzaSaldo) return
    setPagando(true)
    try {
      const res = await llamarApi('/api/cliente/wallet', {
        accion: 'comprar',
        items: carrito.map((i) => ({ id: i.id, nombre: i.nombre, precio: i.precio, cantidad: i.cantidad })),
      })
      const entregadas = Array.isArray(res.entregadas) ? res.entregadas : []
      const pendientes = Array.isArray(res.pendientes) ? res.pendientes : []
      setCarrito([])
      setCarritoAbierto(false)
      onCompraExitosa(Number(res.nuevoSaldo ?? Math.max(0, saldo - totalCarrito)), { entregadas, pendientes })
      if (entregadas.length > 0 && pendientes.length === 0) {
        toast.success('¡Compra lista! Tu cuenta ya está disponible en "Mis cuentas".')
      } else if (pendientes.length > 0) {
        setModalBajoPedido({ servicios: pendientes.map((p: any) => String(p.servicio || 'Servicio')) })
        toast.success('Tu pedido fue recibido. Se entregará en un lapso máximo de 24 hrs.')
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se pudo completar la compra.')
    } finally {
      setPagando(false)
    }
  }

  const badgeStock = (item: any) => {
    const info = stockMap[Number(item.id)]
    if (!info) return { texto: 'Disponible', tone: 'success' as const }
    if (info.libres > 0 && (info.semaforo === 'disponible' || info.semaforo === 'ultimos')) {
      return {
        texto: `Quedan ${info.libres}`,
        tone: info.libres === 1 ? ('warning' as const) : ('success' as const),
      }
    }
    return { texto: 'Bajo pedido', tone: 'info' as const }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
            Tienda de servicios y combos
          </h2>
          <p className={`text-xs ${ui.muted}`}>
            Agrega plataformas al carrito y paga al instante con el saldo de tu billetera.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.muted}`} />
          <input
            type="text"
            placeholder="Buscar servicios..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className={`${ui.input} pl-10`}
          />
        </div>
      </div>

      {/* Filtro por categoría */}
      <div className="flex flex-wrap gap-2">
        {FILTROS.map((cat) => {
          const activa = catActiva === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCatActiva(cat)}
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition ${
                activa
                  ? 'bg-[#C4123D] border-[#C4123D] text-white'
                  : ui.btnGhost
              }`}
            >
              {cat}
            </button>
          )
        })}
      </div>

      {/* Botón circular flotante del carrito arriba a la derecha */}
      <button
        type="button"
        onClick={() => setCarritoAbierto(true)}
        aria-label="Abrir carrito"
        className={`fixed top-20 right-4 sm:right-6 z-40 w-13 h-13 rounded-full border-2 border-[#C4123D] shadow-lg flex items-center justify-center transition hover:scale-105 active:scale-95 ${
          dark ? 'bg-[#242426] text-white' : 'bg-white text-[#202124]'
        }`}
      >
        <ShoppingCart size={20} className="text-[#C4123D]" />
        <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-[#C4123D] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow">
          {totalArticulos}
        </span>
      </button>

      {/* Catálogo ancho completo */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {itemsVisibles.length === 0 ? (
            <div className={`sm:col-span-2 p-8 rounded-2xl border text-center ${ui.card}`}>
              <p className="text-sm font-semibold">No encontramos servicios con ese filtro</p>
              <p className={`text-xs mt-1 ${ui.muted}`}>Prueba con otro nombre o selecciona Todas las categorías.</p>
            </div>
          ) : (
            itemsVisibles.map((item: any) => {
              const st = badgeStock(item)
              const cant = getCant(item.id)
              const verTerminos = !!terminosAbiertos[item.id]
              const dur = extraerDuracionTexto(item.nombre, item.descripcion)

              return (
                <article key={item.id} className={`p-4 rounded-2xl border flex flex-col gap-3 ${ui.card}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ServicioLogo servicio={item.nombre} imagenUrl={item.imagen_url} size={38} />
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm truncate">{item.nombre}</h3>
                        <p className={`text-[11px] ${ui.muted}`}>{dur}</p>
                      </div>
                    </div>
                    <Pill dark={dark} tone={st.tone}>{st.texto}</Pill>
                  </div>

                  {item.descripcion && (
                    <p className={`text-xs leading-relaxed ${ui.muted}`}>{item.descripcion}</p>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xl font-extrabold text-[#C4123D] tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>
                      ${Number(item.precio || 0)} <span className={`text-xs font-normal ${ui.muted}`}>MXN</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setTerminosAbiertos((p) => ({ ...p, [item.id]: !verTerminos }))}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C4123D] hover:underline"
                    >
                      <FileText size={12} /> {verTerminos ? 'Ocultar términos' : 'Ver términos'}
                    </button>
                  </div>

                  {verTerminos && (
                    <div className={`p-2.5 rounded-xl border text-[11px] leading-relaxed ${ui.cardInner} ${ui.muted}`}>
                      {item.terminos_condiciones || TERMINOS_PLATAFORMA_DEFECTO}
                    </div>
                  )}

                  {/* Selector (- 1 +) y botón Añadir */}
                  <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)]">
                    <div className={`inline-flex items-center rounded-xl border ${ui.cardInner}`}>
                      <button
                        type="button"
                        onClick={() => setCant(item.id, cant - 1)}
                        className="p-2 hover:opacity-75"
                        aria-label="Disminuir cantidad"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="px-2.5 text-xs font-bold tabular-nums">{cant}</span>
                      <button
                        type="button"
                        onClick={() => setCant(item.id, cant + 1)}
                        className="p-2 hover:opacity-75"
                        aria-label="Aumentar cantidad"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => anadirAlCarrito(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-[#C4123D] hover:opacity-90 transition"
                    >
                      <ShoppingCart size={14} /> Añadir
                    </button>
                  </div>
                </article>
              )
            })
          )}
      </div>

      {/* Drawer lateral del carrito */}
      {carritoAbierto && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex justify-end"
          onClick={() => setCarritoAbierto(false)}
        >
          <aside
            className={`w-full max-w-md h-full p-5 sm:p-6 border-l shadow-2xl flex flex-col gap-4 overflow-y-auto ${ui.modal}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-lg flex items-center gap-2" style={{ fontFamily: 'var(--font-display)' }}>
                <ShoppingCart size={19} className="text-[#C4123D]" /> Tu carrito
                <Pill dark={dark} tone="neutral">{totalArticulos} art.</Pill>
              </h3>
              <button type="button" onClick={() => setCarritoAbierto(false)} className={ui.iconBtn} aria-label="Cerrar carrito">
                <X size={18} />
              </button>
            </div>

            <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${ui.cardInner}`}>
              <span className={`text-xs flex items-center gap-1.5 ${ui.muted}`}>
                <Wallet size={14} className="text-[#C4123D]" /> Tu saldo
              </span>
              <span className="font-bold text-sm tabular-nums">${saldo.toFixed(2)} MXN</span>
            </div>

            {carrito.length === 0 ? (
              <p className={`text-xs py-10 text-center ${ui.muted}`}>
                Añade servicios o combos del catálogo para pagarlos con tu saldo.
              </p>
            ) : (
              <>
                <div className={`divide-y flex-1 overflow-y-auto pr-1 ${ui.divide}`}>
                  {carrito.map((c) => (
                    <div key={c.id} className="py-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ServicioLogo servicio={c.nombre} imagenUrl={c.imagen_url} size={32} />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{c.nombre}</p>
                          <p className={`text-[11px] tabular-nums ${ui.muted}`}>
                            {c.cantidad} × ${c.precio} = <strong>${(c.cantidad * c.precio).toFixed(2)}</strong>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => cambiarCantCarrito(c.id, -1)} className={ui.iconBtn} aria-label="Quitar uno">
                          <Minus size={12} />
                        </button>
                        <button type="button" onClick={() => cambiarCantCarrito(c.id, 1)} className={ui.iconBtn} aria-label="Sumar uno">
                          <Plus size={12} />
                        </button>
                        <button type="button" onClick={() => cambiarCantCarrito(c.id, -c.cantidad)} className={`${ui.iconBtn} text-rose-500`} aria-label="Eliminar">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className={`pt-4 border-t space-y-3 ${ui.border}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Total</span>
                    <span className="text-xl font-extrabold text-[#C4123D] tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>
                      ${totalCarrito.toFixed(2)} MXN
                    </span>
                  </div>

                  {alcanzaSaldo ? (
                    <button
                      type="button"
                      disabled={pagando}
                      onClick={pagarConSaldo}
                      className="w-full py-3 px-4 rounded-xl bg-[#C4123D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition disabled:opacity-50"
                    >
                      {pagando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                      Pagar con saldo (${totalCarrito.toFixed(2)})
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <div className={`p-2.5 rounded-xl border text-xs ${toneClasses(dark, 'warning')}`}>
                        Te faltan <strong>${(totalCarrito - saldo).toFixed(2)} MXN</strong> en tu billetera para completar esta compra.
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCarritoAbierto(false)
                          onAbrirRecarga(faltante)
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-[#C4123D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition"
                      >
                        <Sparkles size={15} /> Recargar saldo (${faltante.toFixed(2)}+)
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* Modal inmediato al comprar un producto "Bajo pedido" */}
      {modalBajoPedido && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl space-y-4 ${ui.modal}`}>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F4E6EA] text-[#C4123D] flex items-center justify-center shrink-0">
                <Clock size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                  Tu pedido fue recibido
                </h3>
                <p className={`text-sm mt-1 ${ui.muted}`}>
                  Se entregará en un lapso máximo de <strong>24 hrs</strong>.
                </p>
              </div>
            </div>
            <div className={`p-3 rounded-xl border text-xs ${ui.cardInner}`}>
              <p className="font-semibold mb-1">En preparación:</p>
              <p className={ui.muted}>{modalBajoPedido.servicios.join(', ')}</p>
            </div>
            <p className={`text-xs ${ui.muted}`}>
              Ya puedes ver tu lugar reservado en <strong>Mis cuentas</strong>. Te notificaremos en cuanto quede asignado.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setModalBajoPedido(null)}
                className="px-5 py-2.5 rounded-xl bg-[#C4123D] text-white text-sm font-semibold hover:opacity-90 transition"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
