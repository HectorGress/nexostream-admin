'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { X, Loader2, Dices, Copy, Check, MessageCircle, AlertTriangle, RefreshCw } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { makeUi, toneClasses } from '@/lib/ui'
import {
  generarPin, siguientePerfilLibre, perfilesPorDefecto, diasHasta, diasEntre, hoyLocalISO, dinero,
  registrarBitacora, registrarPago,
} from '@/lib/extras'
import { estaPendiente } from '@/lib/deshacer'
import { sumarMesesISO, redondear } from '@/lib/utilidades'
import { DESCUENTO_MESES } from '@/lib/config'
import { formatearFecha } from '@/lib/cuentas'
import { mensajeDatos, enlaceWhatsApp } from '@/lib/mensajeCliente'
import { notificarUsuario } from '@/lib/pushCliente'
import { buscarPrecioCatalogo, esCombo } from '@/lib/catalogoHelpers'
import { claveServicio } from '@/lib/configPublico'
import ServicioPunto from '@/components/ServicioPunto'

type Inicial = { nombre?: string; telefono?: string; servicio?: string }
type Props = { abierto: boolean; onCerrar: () => void; dark: boolean; inicial?: Inicial | null }

// Venta en pocos toques: elige el servicio y el sistema escoge la cuenta, el perfil y el PIN
export default function VentaRapida({ abierto, onCerrar, dark, inicial }: Props) {
  const ui = makeUi(dark)
  const supabase = createClient()

  const [datos, setDatos] = useState<{ madres: any[]; clientes: any[]; catalogo: any[] } | null>(null)
  const [paso, setPaso] = useState<'form' | 'listo'>('form')
  const [servicio, setServicio] = useState('')
  const [meses, setMeses] = useState(1)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [handle, setHandle] = useState('')
  const [unitario, setUnitario] = useState('')
  const [monto, setMonto] = useState('')
  const [madreId, setMadreId] = useState<number | null>(null)
  const [perfil, setPerfil] = useState('')
  const [pin, setPin] = useState('')
  const [creando, setCreando] = useState(false)
  const [actualizando, setActualizando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState<any>(null)
  const [copiado, setCopiado] = useState(false)
  const montoTocado = useRef(false)

  const reiniciar = () => {
    setPaso('form')
    setServicio('')
    setMeses(1)
    setNombre(inicial?.nombre || '')
    setTelefono(inicial?.telefono || '')
    setHandle('')
    setMadreId(null)
    setPin(generarPin())
    setError('')
    setResultado(null)
    setCopiado(false)
    montoTocado.current = false
  }

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setActualizando(true)
    const [m, c, k] = await Promise.all([
      supabase.from('cuentas_madre').select('id, servicio, correo, contrasena, fecha_vencimiento, max_perfiles'),
      supabase.from('cuentas_clientes').select('id, cuenta_madre_id, perfil_asignado'),
      supabase.from('servicios_catalogo').select('nombre, categoria, precio').eq('activo', true),
    ])
    const madresActivas = (m.data || []).filter((x: any) => !estaPendiente('cuentas_madre', x.id))
    const clientesActivos = (c.data || []).filter((x: any) => !estaPendiente('cuentas_clientes', x.id))
    setDatos({ madres: madresActivas, clientes: clientesActivos, catalogo: k.data || [] })
    if (!silencioso) setActualizando(false)
  }, [supabase])

  useEffect(() => {
    if (!abierto) return
    setDatos(null)
    reiniciar()
    cargar()

    let timer: ReturnType<typeof setTimeout> | null = null
    const refrescar = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { cargar(true) }, 200)
    }

    const canal = supabase
      .channel('venta-rapida-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cuentas_clientes' }, refrescar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cuentas_madre' }, refrescar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'servicios_catalogo' }, refrescar)
      .subscribe()

    const alEventoLocal = () => refrescar()
    const alVolver = () => { if (document.visibilityState === 'visible') refrescar() }
    window.addEventListener('nexo-inventario-actualizado', alEventoLocal)
    document.addEventListener('visibilitychange', alVolver)

    return () => {
      if (timer) clearTimeout(timer)
      supabase.removeChannel(canal)
      window.removeEventListener('nexo-inventario-actualizado', alEventoLocal)
      document.removeEventListener('visibilitychange', alVolver)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto])

  const hoy = hoyLocalISO()
  const vence = sumarMesesISO(hoy, meses)

  // Inventario dinámico en tiempo real: cupo total de cada cuenta madre menos perfiles activos asignados
  const { ocupados, usados, servicios } = useMemo(() => {
    const ocupados: Record<string, number> = {}
    const usados: Record<string, string[]> = {}
    ;(datos?.clientes || []).forEach((c) => {
      if (c.cuenta_madre_id == null || c.cuenta_madre_id === '') return
      const key = String(c.cuenta_madre_id)
      ocupados[key] = (ocupados[key] || 0) + 1
      ;(usados[key] ||= []).push(c.perfil_asignado || '')
    })
    const libresPorServicio: Record<string, { libres: number; soloVencidas: boolean; vigentes: number; precioCatalogo: number | null }> = {}

    // 1. Agrega primero todos los servicios individuales del catálogo (con su precio configurado)
    ;(datos?.catalogo || []).filter((k) => !esCombo(k)).forEach((k) => {
      const s = String(k.nombre || '').trim()
      if (!s) return
      if (!libresPorServicio[s]) {
        libresPorServicio[s] = { libres: 0, soloVencidas: false, vigentes: 0, precioCatalogo: Number(k.precio) || null }
      }
    })

    // 2. Suma cupos libres reales de cada cuenta madre
    ;(datos?.madres || []).forEach((m) => {
      const sMadre = (m.servicio || 'Sin nombre').trim()
      const cupoTotal = Number(m.max_perfiles) || perfilesPorDefecto(sMadre)
      const enUso = ocupados[String(m.id)] || 0
      const disp = Math.max(0, cupoTotal - enUso)
      const claveMadre = claveServicio(sMadre)

      // Busca si ya existe en el catálogo por nombre exacto o clave canónica (ej. "Max / HBO Max" <-> "HBO Max")
      let destinoNombre = sMadre
      if (!libresPorServicio[destinoNombre] && claveMadre) {
        const coinc = Object.keys(libresPorServicio).find((k) => claveServicio(k) === claveMadre)
        if (coinc) destinoNombre = coinc
      }
      if (!libresPorServicio[destinoNombre]) {
        libresPorServicio[destinoNombre] = {
          libres: 0,
          soloVencidas: false,
          vigentes: 0,
          precioCatalogo: buscarPrecioCatalogo(datos?.catalogo || [], sMadre),
        }
      }
      if (disp > 0) {
        libresPorServicio[destinoNombre].libres += disp
        if (diasHasta(m.fecha_vencimiento) >= 0) {
          libresPorServicio[destinoNombre].vigentes += disp
        }
      }
    })

    const servicios = Object.entries(libresPorServicio)
      .map(([nombre, info]) => ({
        nombre,
        libres: info.libres,
        precioCatalogo: info.precioCatalogo,
        soloVencidas: info.libres > 0 && info.vigentes === 0,
      }))
      .sort((a, b) => Number(b.libres > 0) - Number(a.libres > 0) || a.nombre.localeCompare(b.nombre))
    return { ocupados, usados, servicios }
  }, [datos])

  // Servicio elegido por defecto (o el que pidió quien llamó); si el actual se quedó sin cupo, re-selecciona
  useEffect(() => {
    if (!datos) return
    const actualValido = servicio && servicios.some((s) => s.nombre === servicio && s.libres > 0)
    if (actualValido) return
    const pedido = (inicial?.servicio || '').toLowerCase()
    const coincide = pedido
      ? servicios.find((s) => s.libres > 0 && (s.nombre.toLowerCase().includes(pedido) || pedido.includes(s.nombre.toLowerCase().split(/[\s/]+/)[0])))
      : null
    const primero = coincide || servicios.find((s) => s.libres > 0)
    if (primero) setServicio(primero.nombre)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos, servicios])

  // Cuentas madre con perfil libre (incluye vencidas con alerta visual). Vigentes primero, luego vencidas.
  const candidatas = useMemo(() => {
    const claveSel = claveServicio(servicio)
    return (datos?.madres || [])
      .filter((m) => {
        const sm = (m.servicio || 'Sin nombre').trim()
        if (sm.toLowerCase() === servicio.trim().toLowerCase()) return true
        return !!claveSel && claveServicio(sm) === claveSel
      })
      .map((m) => {
        const max = Number(m.max_perfiles) || perfilesPorDefecto(m.servicio)
        const enUso = ocupados[String(m.id)] || 0
        const vencida = diasHasta(m.fecha_vencimiento) < 0
        return {
          ...m,
          max,
          enUso,
          vencida,
          libres: Math.max(0, max - enUso),
          cubre: !vencida && (m.fecha_vencimiento || '') >= vence,
        }
      })
      .filter((m) => m.libres > 0)
      .sort(
        (a, b) =>
          Number(a.vencida) - Number(b.vencida) ||
          Number(b.cubre) - Number(a.cubre) ||
          a.libres - b.libres ||
          (b.fecha_vencimiento || '').localeCompare(a.fecha_vencimiento || '')
      )
  }, [datos, servicio, ocupados, vence])

  const madre = candidatas.find((m) => m.id === madreId) || candidatas[0] || null

  // Perfil sugerido según la cuenta elegida
  useEffect(() => {
    if (madre) setPerfil(siguientePerfilLibre(usados[String(madre.id)] || []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [madre?.id, servicio, datos])

  // Precio por mes según el catálogo (autocompletado exacto para Streaming, Música, IA y perfil)
  useEffect(() => {
    if (!datos || !servicio) return
    const precio = buscarPrecioCatalogo(datos.catalogo || [], servicio)
    setUnitario(precio !== null ? String(precio) : '')
    montoTocado.current = false
  }, [datos, servicio])

  useEffect(() => {
    if (montoTocado.current) return
    const u = Number(unitario)
    setMonto(u > 0 ? String(redondear(u * meses * (1 - (DESCUENTO_MESES[meses] || 0)))) : '')
  }, [unitario, meses])

  const crear = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (nombre.trim().length < 2) { setError('Escribe el nombre del cliente.'); return }
    if (!madre) { setError('No hay una cuenta madre con perfil libre para este servicio.'); return }
    if (!perfil.trim()) { setError('El perfil no puede quedar vacío.'); return }
    const montoNum = Number(monto || 0)
    if (isNaN(montoNum) || montoNum < 0) { setError('El monto debe ser un número mayor o igual a 0.'); return }

    setCreando(true)

    // Verificación en tiempo real antes de insertar para evitar sobreventa
    const { count: ocupadosAhora } = await supabase
      .from('cuentas_clientes')
      .select('id', { count: 'exact', head: true })
      .eq('cuenta_madre_id', madre.id)
    const cupoMax = Number(madre.max_perfiles) || perfilesPorDefecto(madre.servicio)
    if ((ocupadosAhora || 0) >= cupoMax) {
      setError('Esa cuenta madre se acaba de llenar. Actualizamos la disponibilidad, elige otra cuenta.')
      setCreando(false)
      cargar()
      return
    }

    let perfilApp: any = null
    const id = handle.trim().toLowerCase().replace(/^@/, '')
    if (id) {
      const { data } = await supabase.from('profiles').select('id, nombre, cliente_id').eq('cliente_id', id).maybeSingle()
      if (!data) { setError(`No encontré el ID @${id}. Revisa que esté bien escrito o déjalo vacío.`); setCreando(false); return }
      perfilApp = data
    }

    const tel = telefono.replace(/\D/g, '')
    const fila = {
      nombre_completo: nombre.trim(),
      servicio,
      perfil_asignado: perfil.trim(),
      pin_perfil: pin.trim(),
      correo_cuenta: madre.correo,
      contrasena_cuenta: madre.contrasena,
      fecha_adquisicion: hoy,
      fecha_vencimiento: vence,
      cuenta_madre_id: madre.id,
      precio_suscripcion: Number(unitario) || 0,
      telefono: tel || null,
      ...(perfilApp ? { usuario_id: perfilApp.id, entregado_at: new Date().toISOString() } : {}),
    }

    const { data: nuevo, error: err } = await supabase.from('cuentas_clientes').insert([fila]).select('id').single()
    if (err || !nuevo) { setError(err?.message || 'No se pudo crear la venta.'); setCreando(false); return }

    if (montoNum > 0) {
      await registrarPago({
        clienteId: nuevo.id, nombre: fila.nombre_completo, servicio, monto: montoNum,
        dias: diasEntre(hoy, vence), nuevoVencimiento: vence, nota: 'Pago inicial',
      })
    }
    await registrarBitacora('crear', 'cliente', `Venta rápida: ${fila.nombre_completo} (${servicio}, ${fila.perfil_asignado}) · ${dinero(montoNum)}`)
    if (perfilApp) notificarUsuario(perfilApp.id, 'Tu cuenta ya está lista 🎉', `${servicio}: entra a Mis cuentas para ver tus datos.`)

    setResultado({ ...fila, id: nuevo.id })
    setPaso('listo')
    setCreando(false)
    window.dispatchEvent(new Event('nexo-inventario-actualizado'))
    cargar(true)
  }

  if (!abierto) return null

  const mensaje = resultado ? mensajeDatos(resultado) : ''
  const sinStock = datos && !madre

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 z-[75] overflow-y-auto">
      <div className={`border w-full max-w-lg p-6 rounded-2xl shadow-2xl space-y-4 my-8 ${ui.modal}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-lg">{paso === 'form' ? 'Venta rápida' : 'Venta lista'}</h3>
            <p className={`text-xs ${ui.muted}`}>
              {paso === 'form' ? 'Elige el servicio: la cuenta, el perfil y el PIN se arman solos.' : 'Manda estos datos a tu cliente.'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {paso === 'form' && (
              <button
                type="button"
                onClick={() => cargar()}
                disabled={actualizando}
                className={ui.iconBtn}
                title="Actualizar cupos en tiempo real"
                aria-label="Actualizar cupos"
              >
                <RefreshCw size={16} className={actualizando ? 'animate-spin' : ''} />
              </button>
            )}
            <button type="button" onClick={onCerrar} className={ui.iconBtn} aria-label="Cerrar"><X size={18} /></button>
          </div>
        </div>

        {!datos ? (
          <p className={`text-sm py-6 text-center ${ui.muted}`}>Cargando inventario…</p>
        ) : paso === 'listo' ? (
          <>
            <div className={`p-4 rounded-xl border text-sm whitespace-pre-line ${ui.cardInner}`}>{mensaje.replace(/\*/g, '')}</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { navigator.clipboard.writeText(mensaje); setCopiado(true); setTimeout(() => setCopiado(false), 2000) }}
                className={ui.btnPrimary}
              >
                {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Copiado' : 'Copiar mensaje'}
              </button>
              <a href={enlaceWhatsApp(resultado?.telefono, mensaje)} target="_blank" rel="noopener noreferrer" className={ui.btnGhost}>
                <MessageCircle size={16} /> WhatsApp
              </a>
              <button type="button" onClick={reiniciar} className={ui.btnGhost}>Otra venta</button>
            </div>
            <p className={`text-xs ${ui.muted}`}>
              Vence el {formatearFecha(vence)}. {resultado?.usuario_id ? 'Ya le aparece en su panel y le avisamos al celular.' : 'Si luego se registra en la app, envíale la cuenta desde el Panel.'}
            </p>
          </>
        ) : (
          <form onSubmit={crear} className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold">1. Servicio</p>
              <div className="flex flex-wrap gap-2">
                {servicios.map((s) => (
                  <button
                    key={s.nombre}
                    type="button"
                    disabled={s.libres === 0}
                    onClick={() => { setServicio(s.nombre); setMadreId(null) }}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition disabled:opacity-40 ${
                      servicio === s.nombre ? 'bg-indigo-600 border-indigo-600 text-white' : (dark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700')
                    }`}
                  >
                    <ServicioPunto servicio={s.nombre} /> {s.nombre}
                    {s.precioCatalogo != null && (
                      <span className={`text-[11px] font-semibold ${servicio === s.nombre ? 'text-indigo-100' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        ${s.precioCatalogo}
                      </span>
                    )}
                    <span className={`text-xs ${servicio === s.nombre ? 'text-indigo-100' : ui.muted}`}>
                      ({s.libres}{s.soloVencidas ? ' ⚠️' : ''})
                    </span>
                  </button>
                ))}
                {servicios.length === 0 && <p className={`text-sm ${ui.muted}`}>Todavía no tienes cuentas madre registradas.</p>}
              </div>
            </div>

            {sinStock && servicio && (
              <div className={`p-3 rounded-xl border text-sm ${toneClasses(dark, 'warning')}`}>
                No hay cuentas madre con perfil libre para {servicio}. Registra otra o libera un perfil.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Nombre del cliente *</span>
                <input required className={ui.input} value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </label>
              <label className="block space-y-1">
                <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>WhatsApp (opcional)</span>
                <input type="tel" placeholder="10 dígitos" className={ui.input} value={telefono} onChange={(e) => setTelefono(e.target.value)} />
              </label>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold">2. Tiempo y cobro</p>
              <div className="flex gap-2">
                {Object.keys(DESCUENTO_MESES).map(Number).sort((a, b) => a - b).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => { setMeses(m); montoTocado.current = false }}
                    className={`px-3 py-1.5 rounded-lg border text-sm font-semibold ${
                      meses === m ? 'bg-indigo-600 border-indigo-600 text-white' : (dark ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600')
                    }`}
                  >
                    {m} {m === 1 ? 'mes' : 'meses'}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Precio por mes</span>
                  <input type="number" min="0" step="0.01" className={ui.input} value={unitario} onChange={(e) => { setUnitario(e.target.value); montoTocado.current = false }} />
                </label>
                <label className="block space-y-1">
                  <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Monto cobrado</span>
                  <input type="number" min="0" step="0.01" className={ui.input} value={monto} onChange={(e) => { setMonto(e.target.value); montoTocado.current = true }} />
                </label>
              </div>
            </div>

            {madre && (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold">3. Cuenta, perfil y PIN</p>
                <select className={ui.input} value={madre.id} onChange={(e) => setMadreId(Number(e.target.value))}>
                  {candidatas.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.vencida ? '⚠️ VENCIDA · ' : ''}
                      {m.correo} · {m.libres} libre(s) ({m.enUso}/{m.max}) · {m.vencida ? 'venció' : 'vence'} {formatearFecha(m.fecha_vencimiento)}
                    </option>
                  ))}
                </select>
                {madre.vencida ? (
                  <div className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${toneClasses(dark, 'warning')}`}>
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <span>
                      <strong>⚠️ Cuenta vencida - requiere renovar proveedor</strong> (venció el {formatearFecha(madre.fecha_vencimiento)}). Puedes asignar este perfil libre y luego renovar la cuenta madre en el panel.
                    </span>
                  </div>
                ) : !madre.cubre && (
                  <p className={`text-xs flex items-start gap-1.5 ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    Esta cuenta vence el {formatearFecha(madre.fecha_vencimiento)}, antes que este cliente ({formatearFecha(vence)}). Renueva la cuenta madre a tiempo o elige otra.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Perfil</span>
                    <input className={ui.input} value={perfil} onChange={(e) => setPerfil(e.target.value)} />
                  </label>
                  <label className="block space-y-1">
                    <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>PIN</span>
                    <span className="flex gap-2">
                      <input className={`${ui.input} font-mono`} value={pin} onChange={(e) => setPin(e.target.value)} />
                      <button type="button" onClick={() => setPin(generarPin())} className={ui.iconBtn} aria-label="Generar PIN nuevo"><Dices size={18} /></button>
                    </span>
                  </label>
                </div>
              </div>
            )}

            <label className="block space-y-1">
              <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>ID del cliente en la app (opcional)</span>
              <input className={ui.input} placeholder="@paula23: así ya le aparece en su panel" value={handle} onChange={(e) => setHandle(e.target.value)} />
            </label>

            {error && <div role="alert" className={`p-3 rounded-xl border text-sm ${toneClasses(dark, 'danger')}`}>{error}</div>}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onCerrar} className={ui.btnGhost}>Cancelar</button>
              <button type="submit" disabled={creando || !madre} className={ui.btnPrimary}>
                {creando && <Loader2 size={16} className="animate-spin" />} Crear venta
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
