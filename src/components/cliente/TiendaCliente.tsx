'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Search, ShoppingCart, Plus, Minus, Trash2, Wallet, FileText, Loader2, CheckCircle2, Sparkles,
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
  }

  const cambiarCantCarrito = (id: number, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((x) => (x.id === id ? { ...x, cantidad: x.cantidad + delta } : x))
        .filter((x) => x.cantidad > 0)
    )
  }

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
      onCompraExitosa(Number(res.nuevoSaldo ?? Math.max(0, saldo - totalCarrito)), { entregadas, pendientes })
      if (entregadas.length > 0 && pendientes.length === 0) {
        toast.success('¡Compra lista! Tu cuenta ya está disponible en "Mis cuentas".')
      } else if (entregadas.length > 0 && pendientes.length > 0) {
        toast.success(`¡${entregadas.length} cuenta(s) lista(s) en "Mis cuentas"! ${pendientes.length} quedó pendiente de asignación.`)
      } else {
        toast.success('¡Compra pagada con tu saldo! Quedó pendiente de asignación; te avisaremos en cuanto esté lista.')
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
    if (info.semaforo === 'agotado') return { texto: 'Agotado', tone: 'danger' as const }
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

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {/* Catálogo */}
        <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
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

        {/* Carrito */}
        <aside className={`p-5 rounded-2xl border space-y-4 lg:sticky lg:top-6 ${ui.card}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-base flex items-center gap-2" style={{ fontFamily: 'var(--font-display)' }}>
              <ShoppingCart size={18} className="text-[#C4123D]" /> Tu carrito
            </h3>
            <Pill dark={dark} tone="neutral">{carrito.reduce((s, i) => s + i.cantidad, 0)} art.</Pill>
          </div>

          <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${ui.cardInner}`}>
            <span className={`text-xs flex items-center gap-1.5 ${ui.muted}`}>
              <Wallet size={14} className="text-[#C4123D]" /> Tu saldo
            </span>
            <span className="font-bold text-sm tabular-nums">${saldo.toFixed(2)} MXN</span>
          </div>

          {carrito.length === 0 ? (
            <p className={`text-xs py-6 text-center ${ui.muted}`}>
              Añade servicios o combos del catálogo para pagarlos con tu saldo.
            </p>
          ) : (
            <>
              <div className={`divide-y max-h-64 overflow-y-auto pr-1 ${ui.divide}`}>
                {carrito.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ServicioLogo servicio={c.nombre} imagenUrl={c.imagen_url} size={28} />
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

              <div className={`pt-3 border-t space-y-3 ${ui.border}`}>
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
                      onClick={() => onAbrirRecarga(faltante)}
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
    </section>
  )
}
