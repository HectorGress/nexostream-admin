'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { auth } from '@/lib/firebase'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { createClient } from '@/lib/supabase'
import {
  getSemaforoStatus, formatearFecha, textoDias, normalizarUrl, validarClienteId
} from '@/lib/cuentas'
import type { Tone } from '@/lib/cuentas'
import {
  Sun, Moon, LogOut, Copy, Check, Landmark, Sparkles, UserRound, Crown, LifeBuoy,
  Send, Search, Inbox, SearchX, Lightbulb, Loader2, Home, Tv, Eye, EyeOff,
  ExternalLink, KeyRound, X, AtSign, AlertCircle, Receipt, Trash2, MessageCircle, AlertTriangle,
  Wallet, ShoppingBag, Plus
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import PushActivar from '@/components/PushActivar'
import AvisosBanner from '@/components/AvisosBanner'
import RenovarCliente from '@/components/RenovarCliente'
import MisPagos from '@/components/MisPagos'
import ArmaTuCombo from '@/components/ArmaTuCombo'
import GuiaSoporte from '@/components/GuiaSoporte'
import BarraDias from '@/components/BarraDias'
import ChatReporte, { CalificarReporte } from '@/components/ChatReporte'
import { notificarAdmins } from '@/lib/pushCliente'
import PrimerosPasos from '@/components/PrimerosPasos'
import NavInferior from '@/components/NavInferior'
import NivelCliente from '@/components/NivelCliente'
import EstadoServicios from '@/components/EstadoServicios'
import PedirServicio from '@/components/PedirServicio'
import ServicioPunto from '@/components/ServicioPunto'
import ServicioBadge from '@/components/ServicioBadge'
import ServicioLogo from '@/components/ServicioLogo'
import LogoNexo from '@/components/LogoNexo'
import AsistenteBot from '@/components/publico/AsistenteBot'
import ModalRecarga from '@/components/cliente/ModalRecarga'
import TiendaCliente from '@/components/cliente/TiendaCliente'
import OnboardingModal from '@/components/cliente/OnboardingModal'
import { useTema } from '@/lib/useTema'
import { makeUi } from '@/lib/ui'
import {
  CONFIG_NEGOCIO_DEFECTO,
  TERMINOS_PLATAFORMA_DEFECTO,
  obtenerConfigNegocioLocal,
  formatearTarjeta,
  type ConfigNegocio,
} from '@/lib/configNegocio'
import { claveServicio } from '@/lib/configPublico'
import {
  CATEGORIAS_INDIVIDUALES,
  esCombo,
  esCuentaCompleta,
  categoriaNormalizada,
  parsearCombo,
  extraerDuracionTexto,
} from '@/lib/catalogoHelpers'
import { toast } from 'sonner'

/* ───────────────────────── Helpers visuales ───────────────────────── */

// El título del reporte se guarda como primera línea de descripcion_problema
// (la tabla "reportes" no tiene columna "titulo")
const getTituloReporte = (rep: any) => {
  if (rep.titulo) return rep.titulo
  const desc: string = rep.descripcion_problema || rep.descripcion || ''
  if (desc.includes('\n')) return desc.split('\n')[0]
  return 'Reporte de soporte'
}

const getDescripcionReporte = (rep: any) => {
  const desc: string = rep.descripcion_problema || rep.descripcion || ''
  if (rep.titulo) return desc
  if (desc.includes('\n')) return desc.split('\n').slice(1).join('\n')
  return desc
}

const toneClasses = (dark: boolean, tone: Tone) => {
  const map: Record<Tone, string> = {
    success: dark ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: dark ? 'bg-amber-500/10 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-700 border-amber-200',
    danger: dark ? 'bg-rose-500/10 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200',
    info: dark ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border-indigo-200',
    neutral: dark ? 'bg-slate-500/10 text-slate-300 border-slate-500/30' : 'bg-slate-100 text-slate-600 border-slate-200',
  }
  return map[tone]
}

/* ───────────────────────── Componentes de UI ───────────────────────── */

const Pill = ({ dark, tone, children }: { dark: boolean; tone: Tone; children: React.ReactNode }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${toneClasses(dark, tone)}`}>
    {children}
  </span>
)

const Skeleton = ({ dark, className = '' }: { dark: boolean; className?: string }) => (
  <div className={`animate-pulse rounded-xl ${dark ? 'bg-slate-800' : 'bg-slate-200'} ${className}`} />
)

const EmptyState = ({
  dark, icon: Icon, title, text, action
}: { dark: boolean; icon: LucideIcon; title: string; text: string; action?: React.ReactNode }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-6">
    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 ${dark ? 'bg-indigo-500/10 text-indigo-300' : 'bg-indigo-50 text-indigo-600'}`}>
      <Icon size={22} />
    </div>
    <h3 className="font-semibold text-sm">{title}</h3>
    <p className={`text-xs mt-1 max-w-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{text}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
)

const KpiCard = ({
  dark, icon: Icon, label, value, hint, tone
}: { dark: boolean; icon: LucideIcon; label: string; value: number | string; hint?: string; tone: Tone }) => (
  <div className={`p-4 rounded-2xl border flex items-center gap-4 ${dark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200 shadow-sm'}`}>
    <div className={`w-11 h-11 shrink-0 rounded-xl border flex items-center justify-center ${toneClasses(dark, tone)}`}>
      <Icon size={20} />
    </div>
    <div className="min-w-0">
      <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{label}</p>
      <p className="text-2xl font-bold leading-tight">{value}</p>
      {hint && <p className={`text-[11px] ${dark ? 'text-slate-500' : 'text-slate-400'}`}>{hint}</p>}
    </div>
  </div>
)

const Field = ({ label, dark, children }: { label: string; dark: boolean; children: React.ReactNode }) => (
  <label className="block space-y-1">
    <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{label}</span>
    {children}
  </label>
)

/* ───────────────────────── Página ───────────────────────── */

export default function ClienteDashboard() {
  const [user, setUser] = useState<any>(null)
  const [catalogo, setCatalogo] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [cfgNegocio, setCfgNegocio] = useState<ConfigNegocio>(CONFIG_NEGOCIO_DEFECTO)
  const [darkMode, setDarkMode] = useTema()

  useEffect(() => {
    const syncCfg = () => setCfgNegocio(obtenerConfigNegocioLocal())
    syncCfg()
    window.addEventListener('nexo-config-actualizada', syncCfg)
    return () => window.removeEventListener('nexo-config-actualizada', syncCfg)
  }, [])
  const [tab, setTab] = useState<'inicio' | 'tienda' | 'cuentas' | 'codigos' | 'pagos' | 'soporte'>('inicio')
  const [modalRecarga, setModalRecarga] = useState(false)
  const [montoSugeridoRecarga, setMontoSugeridoRecarga] = useState<number | undefined>(undefined)
  const [pendientesStock, setPendientesStock] = useState<any[]>([])
  const [modalOnboarding, setModalOnboarding] = useState(false)

  // Perfil del cliente (nombre + ID único)
  const [perfil, setPerfil] = useState<any>(null)
  const [perfilCargado, setPerfilCargado] = useState(false)
  const [modalPerfil, setModalPerfil] = useState(false)
  const [perfilNombre, setPerfilNombre] = useState('')
  const [perfilId, setPerfilId] = useState('')
  const [perfilError, setPerfilError] = useState('')
  const [guardandoPerfil, setGuardandoPerfil] = useState(false)
  const [confirmarBaja1, setConfirmarBaja1] = useState(false)
  const [enviandoBaja, setEnviandoBaja] = useState(false)

  // Cuentas adquiridas
  const [misCuentas, setMisCuentas] = useState<any[]>([])
  const [mostrarPass, setMostrarPass] = useState<{ [key: string]: boolean }>({})
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [renovarCta, setRenovarCta] = useState<any>(null)
  const [avisoOk, setAvisoOk] = useState('')

  // Consulta de Estatus de Reportes
  const [searchCorreo, setSearchCorreo] = useState('')
  const [misReportes, setMisReportes] = useState<any[]>([])
  const [loadingConsulta, setLoadingConsulta] = useState(false)
  const [busquedaRealizada, setBusquedaRealizada] = useState(false)

  // Formulario Reporte
  const [nombreCliente, setNombreCliente] = useState('')
  const [titulo, setTitulo] = useState('')
  const [correoCuenta, setCorreoCuenta] = useState('')
  const [contrasenaCuenta, setContrasenaCuenta] = useState('')
  const [perfilReporte, setPerfilReporte] = useState('')
  const [pin, setPin] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [msg, setMsg] = useState('')

  // Referencias para la actualización en vivo (evitan datos "viejos" dentro de los listeners)
  const ultimaConsultaRef = useRef('')
  const consultarRef = useRef<((correo?: string, silencioso?: boolean) => Promise<void>) | null>(null)
  const perfilPreguntado = useRef(false)

  const router = useRouter()
  const supabase = createClient()
  const clabeKlar = '661180005957342832'

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        router.push('/login')
        return
      }
      setUser(u)
      await Promise.all([loadCatalogo(), loadPerfil(u.uid), loadMisCuentas(u.uid)])
      setLoading(false)
    })
    return () => unsub()
  }, [router])

  // Si todavía no tiene nombre + ID, se le pide una sola vez al entrar
  useEffect(() => {
    if (loading || !perfilCargado || perfilPreguntado.current) return
    perfilPreguntado.current = true
    if (perfil?.rol === 'admin') return
    if (!perfil?.cliente_id) {
      setPerfilNombre(perfil?.nombre || '')
      setModalPerfil(true)
    }
    try {
      const oculto = localStorage.getItem('nexo_onboarding_oculto') === '1'
      const vistoSesion = sessionStorage.getItem('nexo_onboarding_visto') === '1'
      if (!oculto && !vistoSesion) setModalOnboarding(true)
    } catch {
      // ignore storage errors
    }
  }, [loading, perfilCargado, perfil])

  // Actualización en vivo: precios nuevos, cuentas que el admin te envía y respuestas a tus reportes.
  // Respaldo: cada 30 s y al volver a la pestaña.
  useEffect(() => {
    const uid: string | undefined = user?.uid
    if (loading || !uid) return

    let timer: ReturnType<typeof setTimeout> | null = null
    const refrescarCatalogo = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { loadCatalogo() }, 300)
    }
    const refrescarCuentas = () => { loadMisCuentas(uid) }
    const refrescarPerfil = () => { loadPerfil(uid) }
    const refrescarReportes = () => {
      if (ultimaConsultaRef.current) consultarRef.current?.(ultimaConsultaRef.current, true)
    }

    const channel = supabase
      .channel(`cliente-sync-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'servicios_catalogo' }, refrescarCatalogo)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reportes' }, refrescarReportes)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cuentas_clientes', filter: `usuario_id=eq.${uid}` }, refrescarCuentas)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos_servicio', filter: `usuario_id=eq.${uid}` }, refrescarPerfil)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` },
        (payload: any) => {
          if (payload?.new && payload.new.saldo !== undefined) {
            setPerfil((prev: any) => (prev ? { ...prev, ...payload.new } : payload.new))
          }
          loadPerfil(uid)
        }
      )
      .subscribe()

    const refrescarTodo = () => {
      if (document.visibilityState !== 'visible') return
      loadCatalogo()
      refrescarPerfil()
      refrescarCuentas()
      refrescarReportes()
    }
    const intervalo = setInterval(refrescarTodo, 8000)
    document.addEventListener('visibilitychange', refrescarTodo)

    return () => {
      if (timer) clearTimeout(timer)
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', refrescarTodo)
      supabase.removeChannel(channel)
    }
  }, [loading, user])

  const loadCatalogo = async () => {
    const { data: cat } = await supabase.from('servicios_catalogo').select('*').eq('activo', true)
    if (cat) setCatalogo(cat)
  }

  const loadPerfil = async (uid: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('id, nombre, cliente_id, rol, saldo')
      .eq('id', uid)
      .maybeSingle()

    let saldoApi: number | null = null
    try {
      const token = await auth.currentUser?.getIdToken()
      if (token) {
        const res = await fetch('/api/cliente/wallet', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        })
        if (res.ok) {
          const json = await res.json()
          if (typeof json?.saldo === 'number') saldoApi = json.saldo
          if (Array.isArray(json?.pendientesStock)) setPendientesStock(json.pendientesStock)
        }
      }
    } catch {
      // Respaldo: usa el valor leído de Supabase directamente
    }

    if (data) {
      setPerfil(saldoApi !== null ? { ...data, saldo: saldoApi } : data)
    } else if (saldoApi !== null) {
      setPerfil({ id: uid, saldo: saldoApi })
    } else {
      setPerfil(null)
    }
    setPerfilCargado(true)
  }

  // Solo las cuentas que el administrador le envió a ESTE cliente
  const loadMisCuentas = async (uid: string) => {
    const { data, error } = await supabase
      .from('cuentas_clientes')
      .select('id, servicio, perfil_asignado, pin_perfil, correo_cuenta, contrasena_cuenta, fecha_adquisicion, fecha_vencimiento, panel_url, panel_usuario, panel_id, entregado_at, precio_suscripcion')
      .eq('usuario_id', uid)
      .order('fecha_vencimiento', { ascending: true })
    if (error) console.error('Error cargando mis cuentas:', error)
    if (data) setMisCuentas(data)
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(cfgNegocio.clabe || clabeKlar)
    setCopied(true)
    toast.success('CLABE copiada al portapapeles')
    setTimeout(() => setCopied(false), 2500)
  }

  const copiar = (texto: string, clave: string, etiqueta?: string) => {
    navigator.clipboard.writeText(texto)
    setCopiedField(clave)
    toast.success(etiqueta ? `${etiqueta} copiado` : 'Copiado al portapapeles')
    setTimeout(() => setCopiedField(null), 2000)
  }

  const copiarTodo = (c: any) => {
    let texto = `🍿 *TUS DATOS DE ACCESO* 🍿\n\n` +
      `📺 *Servicio:* ${c.servicio || 'N/A'}\n` +
      `📧 *Correo:* ${c.correo_cuenta || 'N/A'}\n` +
      `🔑 *Contraseña:* ${c.contrasena_cuenta || 'N/A'}\n` +
      `👤 *Perfil:* ${c.perfil_asignado || 'N/A'}\n` +
      `📌 *PIN:* ${c.pin_perfil || 'Sin PIN'}\n` +
      `📅 *Vencimiento:* ${formatearFecha(c.fecha_vencimiento)}\n`
    const urlPanel = normalizarUrl(c.panel_url)
    if (urlPanel) {
      texto += `\n🧩 *Panel de códigos:* ${urlPanel}\n`
      if (c.panel_usuario) texto += `👤 *Usuario del panel:* ${c.panel_usuario}\n`
      if (c.panel_id) texto += `🆔 *ID del panel:* ${c.panel_id}\n`
    }
    copiar(texto, `todo-${c.id}`, 'Resumen de cuenta')
  }

  /* ───────── Perfil: nombre + ID único ───────── */

  const abrirPerfil = () => {
    setPerfilNombre(perfil?.nombre || '')
    setPerfilId(perfil?.cliente_id || '')
    setPerfilError('')
    setConfirmarBaja1(false)
    setModalPerfil(true)
  }

  const solicitarEliminacionCuenta = async () => {
    if (!user?.uid) return
    setEnviandoBaja(true)
    const { error } = await supabase.from('reportes').insert([
      {
        usuario_id: user.uid,
        nombre_cliente: perfil?.nombre || user.email || 'Cliente',
        correo_cuenta: user.email || 'sin-correo',
        descripcion_problema:
          `SOLICITUD DE ELIMINACIÓN DE CUENTA\n` +
          `El cliente ${perfil?.nombre || ''} (@${perfil?.cliente_id || 'sin-id'}, ${user.email || ''}) solicitó eliminar su cuenta y datos asociados.`,
        estatus: 'Pendiente',
        estado: 'pendiente',
        atendido: false,
      },
    ])
    setEnviandoBaja(false)
    if (error) {
      toast.error(`No se pudo enviar la solicitud: ${error.message}`)
      return
    }
    notificarAdmins('reporte', `Solicitud de eliminación de cuenta: ${perfil?.nombre || user.email}`)
    toast.success('Solicitud de eliminación enviada. Procesaremos tu baja a la brevedad.')
    setConfirmarBaja1(false)
    setModalPerfil(false)
  }

  const handleGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.uid) return
    setPerfilError('')

    const nombre = perfilNombre.trim()
    const yaTieneId = !!perfil?.cliente_id
    const cid = (yaTieneId ? perfil.cliente_id : perfilId).trim().toLowerCase()

    if (nombre.length < 2) { setPerfilError('Escribe tu nombre (mínimo 2 caracteres).'); return }
    if (!yaTieneId && !validarClienteId(cid)) {
      setPerfilError('El ID debe tener de 4 a 20 caracteres: solo letras minúsculas, números y guion bajo (_).')
      return
    }

    setGuardandoPerfil(true)

    // ¿El ID ya lo usa otra persona?
    if (!yaTieneId) {
      const { data: existente } = await supabase
        .from('profiles')
        .select('id')
        .eq('cliente_id', cid)
        .maybeSingle()
      if (existente && existente.id !== user.uid) {
        setPerfilError('Ese ID ya está en uso. Elige otro.')
        setGuardandoPerfil(false)
        return
      }
    }

    const cambios: any = { nombre }
    if (!yaTieneId) cambios.cliente_id = cid

    let error: any = null
    if (perfil) {
      const res = await supabase.from('profiles').update(cambios).eq('id', user.uid)
      error = res.error
    } else {
      // Si por alguna razón no existía su fila de perfil, se crea como cliente
      const res = await supabase.from('profiles').insert([{ id: user.uid, correo: user.email, rol: 'cliente', ...cambios }])
      error = res.error
    }

    if (error) {
      setPerfilError(
        error.code === '23505'
          ? 'Ese ID ya está en uso. Elige otro.'
          : `No se pudo guardar tu perfil: ${error.message}`
      )
      setGuardandoPerfil(false)
      return
    }

    await loadPerfil(user.uid)
    setGuardandoPerfil(false)
    setModalPerfil(false)
  }

  /* ───────── Reportes ───────── */

  const handleCrearReporte = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!titulo || !correoCuenta || !descripcion) return

    setEnviando(true)
    setMsg('')

    // Solo columnas que existen en la tabla "reportes":
    // nombre_cliente, correo_cuenta, contrasena_cuenta, descripcion_problema,
    // perfil, pin, estatus, estado, usuario_id
    // El título se guarda como primera línea de descripcion_problema.
    const payloadReporte: any = {
      nombre_cliente: nombreCliente || perfil?.nombre || user?.email?.split('@')[0] || 'Cliente',
      correo_cuenta: correoCuenta,
      contrasena_cuenta: contrasenaCuenta || null,
      perfil: perfilReporte || null,
      pin: pin || null,
      descripcion_problema: `${titulo}\n${descripcion}`,
      estatus: 'Pendiente',
      estado: 'pendiente'
    }

    if (user?.uid) {
      payloadReporte.usuario_id = user.uid
    }

    const { data: reporteCreado, error } = await supabase
      .from('reportes')
      .insert([payloadReporte])
      .select('id')
      .single()

    if (!error) {
      if (reporteCreado?.id) {
        const contextoInicial =
          `📌 Contexto automático del ticket:\n` +
          `• Motivo: ${titulo}\n` +
          `• Correo afectado: ${correoCuenta}\n` +
          (perfilReporte ? `• Perfil: ${perfilReporte}\n` : '') +
          `\n${descripcion}`
        await supabase.from('reportes_mensajes').insert([
          {
            reporte_id: reporteCreado.id,
            autor_rol: 'cliente',
            autor_nombre: nombreCliente || perfil?.nombre || 'Cliente',
            texto: contextoInicial,
          },
        ])
      }
      notificarAdmins('reporte', `${nombreCliente || perfil?.nombre || 'Cliente'}: ${titulo}`)
      setMsg('✅ Reporte enviado con éxito. Puedes consultar su avance abajo.')
      setNombreCliente('')
      setTitulo('')
      setCorreoCuenta('')
      setContrasenaCuenta('')
      setPerfilReporte('')
      setPin('')
      setDescripcion('')
      handleConsultarEstatus(correoCuenta)
    } else {
      setMsg(`❌ Error al enviar reporte: ${error.message}`)
    }
    setEnviando(false)
  }

  const handleConsultarEstatus = async (correoBuscado?: string, silencioso: boolean = false) => {
    const queryCorreo = correoBuscado || searchCorreo
    if (!queryCorreo.trim()) return

    ultimaConsultaRef.current = queryCorreo
    if (!silencioso) setLoadingConsulta(true)
    setBusquedaRealizada(true)

    const { data } = await supabase
      .from('reportes')
      .select('*')
      .or(`correo_cuenta.ilike.%${queryCorreo.trim()}%,usuario_id.eq.${user?.uid || ''}`)
      .order('created_at', { ascending: false })

    if (data) setMisReportes(data)
    setLoadingConsulta(false)
  }
  // Siempre apunta a la versión más reciente de la función (la usan los listeners en vivo)
  consultarRef.current = handleConsultarEstatus

  // Desde "Mis cuentas": si es caída o código/PIN, crea el ticket y envía automáticamente el 1er mensaje con plataforma + correo afectado
  const reportarProblema = async (c: any, motivo: 'general' | 'caida' | 'codigo' = 'general') => {
    const plataforma = c.servicio || 'Servicio'
    const correoAfectado = c.correo_cuenta || ''
    const perfilAsig = c.perfil_asignado || 'Mi perfil'

    if (motivo === 'caida' || motivo === 'codigo') {
      const tituloAuto =
        motivo === 'caida'
          ? `Cuenta caída · ${plataforma}`
          : `Solicitar código / PIN · ${plataforma}`
      const detalleAuto =
        motivo === 'caida'
          ? `Reporto caída o error de acceso en ${plataforma} (correo: ${correoAfectado || 'N/A'}, perfil: ${perfilAsig}).`
          : `Solicito código de verificación / PIN para ${plataforma} (correo: ${correoAfectado || 'N/A'}, perfil: ${perfilAsig}).`

      setEnviando(true)
      const { data: nuevoRep, error } = await supabase
        .from('reportes')
        .insert([
          {
            usuario_id: user?.uid || null,
            nombre_cliente: perfil?.nombre || user?.email?.split('@')[0] || 'Cliente',
            correo_cuenta: correoAfectado || 'sin-correo',
            contrasena_cuenta: c.contrasena_cuenta || null,
            perfil: c.perfil_asignado || null,
            pin: c.pin_perfil || null,
            descripcion_problema: `${tituloAuto}\n${detalleAuto}`,
            estatus: 'Pendiente',
            estado: 'pendiente',
          },
        ])
        .select('id')
        .single()

      if (!error && nuevoRep?.id) {
        const primerMsg =
          `📺 Plataforma: ${plataforma}\n` +
          `📧 Correo afectado: ${correoAfectado || 'N/A'}\n` +
          `👤 Perfil: ${perfilAsig}\n\n` +
          detalleAuto
        await supabase.from('reportes_mensajes').insert([
          {
            reporte_id: nuevoRep.id,
            autor_rol: 'cliente',
            autor_nombre: perfil?.nombre || 'Cliente',
            texto: primerMsg,
          },
        ])
        notificarAdmins('reporte', `${perfil?.nombre || 'Cliente'}: ${tituloAuto}`)
        toast.success('Ticket creado con plataforma y correo afectado')
        setTab('soporte')
        await handleConsultarEstatus(correoAfectado || user?.email || ' ')
        setEnviando(false)
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }
      setEnviando(false)
    }

    setCorreoCuenta(correoAfectado)
    setContrasenaCuenta(c.contrasena_cuenta || '')
    setPerfilReporte(c.perfil_asignado || '')
    setPin(c.pin_perfil || '')
    setTitulo(`Problema con ${plataforma}`)
    setDescripcion('')
    setMsg('')
    setTab('soporte')
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /* ───────── Tokens visuales ───────── */
  const ui = makeUi(darkMode)

  /* ───────── Datos derivados ───────── */
  const combos = catalogo.filter((c) => esCombo(c))
  const completas = catalogo.filter((c) => esCuentaCompleta(c))
  const porPerfil = catalogo.filter((c) => !esCombo(c) && !esCuentaCompleta(c))
  const gruposIndividuales = CATEGORIAS_INDIVIDUALES
    .map((cat) => ({
      categoria: cat,
      items: porPerfil.filter((p) => categoriaNormalizada(p) === cat),
    }))
    .filter((g) => g.items.length > 0)
  const reportesAbiertos = misReportes.filter(r => (r.estatus || r.estado || 'pendiente').toLowerCase() !== 'resuelto').length
  const cuentasPorVencer = misCuentas.filter(c => {
    const l = getSemaforoStatus(c.fecha_vencimiento).label
    return l === 'Por Vencer' || l === 'Vencida'
  }).length
  const sinId = perfilCargado && perfil?.rol !== 'admin' && !perfil?.cliente_id

  const cuentaPrincipal = misCuentas[0] || null
  const otrasCuentas = misCuentas.slice(1)

  const obtenerTerminosServicio = (nombre?: string | null): string => {
    const s = (nombre || '').trim().toLowerCase()
    if (!s) return TERMINOS_PLATAFORMA_DEFECTO
    const cs = claveServicio(s)
    const match = catalogo.find((item) => {
      const n = String(item.nombre || '').trim().toLowerCase()
      return n === s || (cs && claveServicio(n) === cs)
    })
    return match?.terminos_condiciones || TERMINOS_PLATAFORMA_DEFECTO
  }

  const obtenerImagenServicio = (nombre?: string | null): string | null => {
    const s = (nombre || '').trim().toLowerCase()
    if (!s) return null
    const cs = claveServicio(s)
    const match = catalogo.find((item) => {
      const n = String(item.nombre || '').trim().toLowerCase()
      return n === s || (cs && claveServicio(n) === cs)
    })
    return match?.imagen_url || null
  }

  // Herramientas de "Consultar códigos" filtradas a plataformas que tiene el cliente (o generales)
  const codigosVisibles = (cfgNegocio.codigos_plataformas || []).filter((tool) => {
    if (!tool.activo || !tool.url) return false
    if (tool.general) return true
    const platTool = (tool.plataforma || '').toLowerCase()
    const claveTool = claveServicio(platTool)
    return misCuentas.some((c) => {
      const sc = String(c.servicio || '').toLowerCase()
      return sc.includes(platTool) || platTool.includes(sc) || (claveTool && claveServicio(sc) === claveTool)
    })
  })

  const tabs = [
    { id: 'inicio', name: 'Inicio', icon: Home, count: null as number | null },
    { id: 'tienda', name: 'Tienda', icon: ShoppingBag, count: null as number | null },
    { id: 'cuentas', name: 'Mis cuentas', icon: Tv, count: misCuentas.length },
    { id: 'codigos', name: 'Códigos', icon: KeyRound, count: codigosVisibles.length },
    { id: 'pagos', name: 'Mis pagos', icon: Receipt, count: null as number | null },
    { id: 'soporte', name: 'Soporte', icon: LifeBuoy, count: null as number | null },
  ] as const

  const saldoActual = Number(perfil?.saldo || 0)
  const abrirModalRecarga = (sugerido?: number) => {
    setMontoSugeridoRecarga(sugerido)
    setModalRecarga(true)
  }

  /* ───────── Carga inicial (skeleton) ───────── */
  if (loading) {
    return (
      <div className={`min-h-screen p-4 sm:p-8 ${ui.page}`}>
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex justify-between items-center gap-4">
            <div className="space-y-2">
              <Skeleton dark={darkMode} className="h-7 w-52" />
              <Skeleton dark={darkMode} className="h-4 w-64 max-w-full" />
            </div>
            <Skeleton dark={darkMode} className="h-10 w-40" />
          </div>
          <Skeleton dark={darkMode} className="h-11 w-full" />
          <Skeleton dark={darkMode} className="h-32 w-full" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} dark={darkMode} className="h-24" />)}
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <Skeleton dark={darkMode} className="h-64" />
            <Skeleton dark={darkMode} className="h-64" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen transition-colors duration-200 p-4 pb-24 sm:p-8 ${ui.page}`}>
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header Cliente + Switcher Tema */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LogoNexo size={38} logoUrl={cfgNegocio.logo_url} nombre={cfgNegocio.nombre_plataforma} />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {perfil?.nombre ? `Hola, ${perfil.nombre}` : 'Panel de cliente'}
              </h1>
              <div className={`text-sm mt-0.5 flex items-center gap-2 flex-wrap ${ui.muted}`}>
                <span>{user?.email}</span>
                {perfil?.cliente_id && (
                  <button
                    type="button"
                    onClick={() => copiar(perfil.cliente_id, 'mi-id', 'Tu ID')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold transition ${toneClasses(darkMode, 'info')}`}
                    title="Copiar mi ID"
                  >
                    <AtSign size={12} /> {perfil.cliente_id}
                    {copiedField === 'mi-id' ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Billetera / Saldo */}
            <button
              type="button"
              onClick={() => abrirModalRecarga()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-[#C4123D] bg-[#C4123D] text-white hover:opacity-90 transition tabular-nums shadow-xs"
              title="Recargar saldo por transferencia"
            >
              <Wallet size={15} />
              <span>${saldoActual.toFixed(2)} MXN</span>
              <Plus size={14} className="shrink-0" />
            </button>
            <button onClick={abrirPerfil} className={ui.btnGhost}>
              <UserRound size={16} /> <span className="hidden sm:inline">Mi perfil</span>
            </button>
            <PushActivar dark={darkMode} rol="cliente" />
            <button onClick={() => setDarkMode(!darkMode)} className={ui.btnGhost}>
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
              <span className="hidden sm:inline">{darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
            </button>
            <button
              onClick={async () => {
                await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => undefined)
                try { sessionStorage.removeItem('nexo_onboarding_visto') } catch {}
                await signOut(auth)
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border transition ${
                darkMode ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20' : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <LogOut size={16} /> Cerrar sesión
            </button>
          </div>
        </header>

        {/* Aviso: falta nombre + ID */}
        {sinId && (
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${toneClasses(darkMode, 'warning')}`}>
            <div className="flex items-start gap-3">
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">Elige tu nombre e ID</p>
                <p className="text-xs">Es lo que el administrador usa para enviarte tus cuentas sin confundirte con otro cliente.</p>
              </div>
            </div>
            <button onClick={abrirPerfil} className={ui.btnPrimary}>Completar ahora</button>
          </div>
        )}

        {/* Navegación */}
        <nav className={`hidden sm:flex overflow-x-auto gap-1 border-b ${ui.border}`}>
          {tabs.map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition ${
                  active
                    ? (darkMode ? 'border-indigo-400 text-indigo-300' : 'border-indigo-600 text-indigo-700')
                    : `border-transparent ${ui.muted} ${darkMode ? 'hover:text-slate-200' : 'hover:text-slate-800'}`
                }`}
              >
                <t.icon size={16} />
                {t.name}
                {t.count !== null && (
                  <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full border ${
                    t.id === 'cuentas' && cuentasPorVencer > 0 ? toneClasses(darkMode, 'warning') : toneClasses(darkMode, 'neutral')
                  }`}>
                    {t.count}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* ═══════════════ INICIO ═══════════════ */}
        {tab === 'inicio' && (
          <>
            <PrimerosPasos dark={darkMode} perfil={perfil} cuentas={misCuentas} onPerfil={abrirPerfil} />
            <AvisosBanner dark={darkMode} />
            <EstadoServicios dark={darkMode} />

            {/* Tarjeta de Pago Oficial (CLABE responsiva y acento #C4123D) */}
            <section className="rounded-2xl p-5 sm:p-6 text-white bg-[#C4123D] flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Landmark size={22} />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs text-white/80">Método de pago oficial</p>
                  <h2 className="text-lg font-bold">Banco: {cfgNegocio.banco}</h2>
                  <p className="text-sm text-white/90 flex items-center gap-2 flex-wrap">
                    <span>Beneficiario: <strong className="text-white">{cfgNegocio.beneficiario}</strong></span>
                    <button
                      type="button"
                      onClick={() => copiar(cfgNegocio.beneficiario, 'benef-inicio', 'Beneficiario')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-[11px] font-semibold text-white transition"
                    >
                      {copiedField === 'benef-inicio' ? <Check size={12} /> : <Copy size={12} />} Copiar
                    </button>
                  </p>
                  {cfgNegocio.instrucciones_transferencia && (
                    <p className="text-xs text-white/85 pt-0.5">{cfgNegocio.instrucciones_transferencia}</p>
                  )}
                  {perfil?.cliente_id && (
                    <p className="text-xs text-white/90 pt-0.5">Al pagar, avisa tu ID: <strong className="text-white">@{perfil.cliente_id}</strong></p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2 w-full lg:w-auto lg:min-w-[340px]">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between p-3 rounded-xl bg-white/10 border border-white/20">
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/80">CLABE interbancaria</p>
                    <p className="font-mono text-base font-semibold tracking-wider tabular-nums break-all">
                      {cfgNegocio.clabe || clabeKlar}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyToClipboard}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition shrink-0 w-full justify-center whitespace-nowrap sm:w-auto ${
                      copied ? 'bg-[#21865B] text-white' : 'bg-white text-[#C4123D] hover:bg-white/90'
                    }`}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? '¡Copiada!' : 'Copiar CLABE'}
                  </button>
                </div>
                {cfgNegocio.numero_tarjeta && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-3 py-2.5 rounded-xl bg-white/10 border border-white/20">
                    <div className="min-w-0">
                      <p className="text-[10px] text-white/80">Número de tarjeta</p>
                      <p className="font-mono text-sm font-semibold tracking-wider tabular-nums break-all">
                        {formatearTarjeta(cfgNegocio.numero_tarjeta)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copiar(cfgNegocio.numero_tarjeta, 'tarjeta-inicio', 'Número de tarjeta')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/90 text-[#C4123D] hover:bg-white transition shrink-0 w-full justify-center whitespace-nowrap sm:w-auto"
                    >
                      {copiedField === 'tarjeta-inicio' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedField === 'tarjeta-inicio' ? '¡Copiada!' : 'Copiar'}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Tarjeta Principal Estilo Micelio (Cuenta Activa) + Lista "Tus cuentas" */}
            {cuentaPrincipal && (() => {
              const est = getSemaforoStatus(cuentaPrincipal.fecha_vencimiento)
              const diasRest = est.dias ?? 0
              const progresoNodos = diasRest <= 0 ? 0 : diasRest <= 5 ? 1 : diasRest <= 15 ? 2 : diasRest <= 24 ? 3 : 4
              const etiquetaEstado = est.label === 'Estable' ? 'Activa' : est.label
              const precioRenov = Number(cuentaPrincipal.precio_suscripcion || 0)

              return (
                <section className="grid lg:grid-cols-5 gap-4">
                  {/* Tarjeta Principal */}
                  <div className={`lg:col-span-3 p-6 rounded-2xl border flex flex-col justify-between gap-5 ${ui.card}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <ServicioLogo
                          servicio={cuentaPrincipal.servicio}
                          imagenUrl={obtenerImagenServicio(cuentaPrincipal.servicio)}
                          size={44}
                        />
                        <div>
                          <p className={`text-xs ${ui.muted}`}>Suscripción principal</p>
                          <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                            {cuentaPrincipal.servicio || 'Servicio'}
                          </h2>
                        </div>
                      </div>
                      <Pill dark={darkMode} tone={est.tone}>{etiquetaEstado}</Pill>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
                          {diasRest >= 0 ? diasRest : 0}
                        </span>
                        <span className={`text-base font-medium ${ui.muted}`}>
                          {diasRest === 1 ? 'día restante' : diasRest < 0 ? `días (venció hace ${Math.abs(diasRest)}d)` : 'días restantes'}
                        </span>
                      </div>

                      {/* Cadena de nodos minimalista (grises + nodo actual en #C4123D) */}
                      <div className="flex items-center gap-1.5" aria-label="Progreso del ciclo">
                        {[0, 1, 2, 3, 4].map((nodo) => {
                          const esActual = nodo === progresoNodos
                          const pasado = nodo < progresoNodos
                          return (
                            <div key={nodo} className="flex items-center flex-1 last:flex-none">
                              <span
                                className={`w-3 h-3 rounded-full shrink-0 transition ${
                                  esActual
                                    ? 'bg-[#C4123D] ring-4 ring-[#C4123D]/20'
                                    : pasado
                                      ? (darkMode ? 'bg-[#686868]' : 'bg-[#9E9D9B]')
                                      : (darkMode ? 'bg-[#39393C]' : 'bg-[#E9E7E5]')
                                }`}
                              />
                              {nodo < 4 && (
                                <span className={`h-0.5 flex-1 mx-1 rounded-full ${darkMode ? 'bg-[#39393C]' : 'bg-[#E9E7E5]'}`} />
                              )}
                            </div>
                          )
                        })}
                      </div>
                      <p className={`text-xs ${ui.muted}`}>
                        Perfil: <strong>{cuentaPrincipal.perfil_asignado || 'Estándar'}</strong> · Vence el {formatearFecha(cuentaPrincipal.fecha_vencimiento)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRenovarCta(cuentaPrincipal)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C4123D] hover:opacity-90 transition"
                      >
                        <Receipt size={15} /> Renovar{precioRenov > 0 ? ` · $${precioRenov}` : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('cuentas')}
                        className={ui.btnGhost}
                      >
                        <Eye size={15} /> Ver acceso
                      </button>
                    </div>
                  </div>

                  {/* Lista compacta "Tus cuentas" */}
                  <div className={`lg:col-span-2 p-5 rounded-2xl border flex flex-col gap-3 ${ui.card}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm">Tus cuentas</h3>
                      <button type="button" onClick={() => setTab('cuentas')} className="text-xs font-semibold text-[#C4123D] hover:underline">
                        Ver todas ({misCuentas.length})
                      </button>
                    </div>
                    {otrasCuentas.length === 0 ? (
                      <div className={`p-4 rounded-xl border text-xs ${ui.cardInner} ${ui.muted}`}>
                        Tienes 1 cuenta activa. Puedes agregar más plataformas o combos abajo con descuento.
                      </div>
                    ) : (
                      <div className={`divide-y ${ui.divide} max-h-60 overflow-y-auto pr-1`}>
                        {otrasCuentas.map((c) => {
                          const s = getSemaforoStatus(c.fecha_vencimiento)
                          return (
                            <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ServicioLogo servicio={c.servicio} imagenUrl={obtenerImagenServicio(c.servicio)} size={32} />
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold truncate">{c.servicio || 'Servicio'}</p>
                                  <p className={`text-[11px] truncate ${ui.muted}`}>
                                    {c.perfil_asignado || 'Perfil'} · {textoDias(s.dias)}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setTab('cuentas')}
                                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${ui.cardInner}`}
                              >
                                Ver
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )
            })()}

            {/* Apartado visible "Consultar códigos" (solo plataformas contratadas o generales) */}
            {codigosVisibles.length > 0 && (
              <section className={`p-5 sm:p-6 rounded-2xl border space-y-3 ${ui.card}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold flex items-center gap-2">
                      <KeyRound size={18} className="text-[#C4123D]" /> Consultar códigos
                    </h2>
                    <p className={`text-xs ${ui.muted}`}>
                      Saca tu código de acceso o verificación tú mismo sin esperar a soporte.
                    </p>
                  </div>
                  <Pill dark={darkMode} tone="info">{codigosVisibles.length} disponible(s)</Pill>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {codigosVisibles.map((tool) => (
                    <div key={tool.id} className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${ui.cardInner}`}>
                      <div className="flex items-start gap-3">
                        <ServicioLogo servicio={tool.plataforma} size={36} />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm">{tool.titulo}</p>
                          {tool.instrucciones && (
                            <p className={`text-xs mt-1 ${ui.muted}`}>{tool.instrucciones}</p>
                          )}
                        </div>
                      </div>
                      <a
                        href={tool.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C4123D] text-white text-xs font-semibold hover:opacity-90 transition w-full sm:w-auto self-start"
                      >
                        <ExternalLink size={14} /> Obtener código ({tool.plataforma})
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* KPIs */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard
                dark={darkMode}
                icon={Tv}
                tone={cuentasPorVencer > 0 ? 'warning' : 'success'}
                label="Mis cuentas"
                value={misCuentas.length}
                hint={cuentasPorVencer > 0 ? `${cuentasPorVencer} por renovar` : 'Todo vigente'}
              />
              <KpiCard dark={darkMode} icon={Sparkles} tone="warning" label="Combos del mes" value={combos.length} hint="Ofertas activas" />
              <KpiCard dark={darkMode} icon={UserRound} tone="info" label="Planes por perfil" value={porPerfil.length} hint="1 mes de servicio" />
              <KpiCard
                dark={darkMode}
                icon={LifeBuoy}
                tone={busquedaRealizada && reportesAbiertos > 0 ? 'warning' : 'neutral'}
                label="Mis reportes"
                value={busquedaRealizada ? misReportes.length : '—'}
                hint={busquedaRealizada ? `${reportesAbiertos} abiertos` : 'Consulta en Soporte'}
              />
            </section>

            {user?.uid && <NivelCliente uid={user.uid} perfil={perfil} cuentas={misCuentas} dark={darkMode} />}
            <ArmaTuCombo catalogo={catalogo} perfil={perfil} dark={darkMode} />

            {/* Combos del mes ("Precios de muerte - Packs de Streaming Exclusivos") */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Sparkles size={18} className="text-indigo-500" /> Combos del mes · Precios de muerte
                  </h2>
                  <p className={`text-xs ${ui.muted}`}>Packs exclusivos de streaming: pídelos en 1 clic con precio promocional.</p>
                </div>
                {combos.length > 0 && <Pill dark={darkMode} tone="info">{combos.length} packs activos</Pill>}
              </div>
              {combos.length === 0 ? (
                <div className={`border rounded-2xl ${ui.card}`}>
                  <EmptyState dark={darkMode} icon={Sparkles} title="Aún no hay combos activos" text="Pronto publicaremos las ofertas del mes. Vuelve a revisar en unos días." />
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {combos.map((item) => {
                    const meta = parsearCombo(item.descripcion)
                    return (
                      <div key={item.id} className={`p-5 rounded-2xl border flex flex-col gap-3 ${ui.card}`}>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold leading-snug">{item.nombre}</h3>
                          {meta.ahorro && meta.ahorro > 0 ? (
                            <Pill dark={darkMode} tone="success">Ahorras ${meta.ahorro}</Pill>
                          ) : (
                            <Pill dark={darkMode} tone="info">Combo</Pill>
                          )}
                        </div>
                        {meta.plataformas.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {meta.plataformas.map((p) => (
                              <ServicioBadge key={p} servicio={p} dark={darkMode} />
                            ))}
                          </div>
                        ) : (
                          <p className={`text-sm ${ui.muted}`}>{item.descripcion}</p>
                        )}
                        <div className="mt-auto pt-2 flex items-end justify-between gap-2 border-t border-slate-200/50 dark:border-slate-700/50">
                          <div>
                            {meta.antes && (
                              <p className={`text-xs line-through ${ui.muted}`}>Antes ${meta.antes} MXN</p>
                            )}
                            <p className="text-[11px] opacity-70">{meta.duracion}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab('tienda')}
                            className="px-3.5 py-2 rounded-xl bg-[#C4123D] text-white text-xs font-semibold hover:opacity-90 transition"
                          >
                            Ir a Tienda
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Catálogo por categorías (solo informativo; compras únicamente en Tienda) */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">Catálogo de servicios individuales</h2>
                  <p className={`text-xs ${ui.muted}`}>Para adquirir cualquier servicio o combo, entra a la pestaña Tienda.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('tienda')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#C4123D] text-white text-xs font-semibold hover:opacity-90 transition"
                >
                  Abrir Tienda
                </button>
              </div>
              {gruposIndividuales.length === 0 ? (
                <div className={`border rounded-2xl ${ui.card}`}>
                  <EmptyState dark={darkMode} icon={UserRound} title="Sin servicios publicados" text="Cuando el administrador los publique, los verás aquí." />
                </div>
              ) : (
                <div className="grid lg:grid-cols-3 gap-5">
                  {gruposIndividuales.map((g) => (
                    <div key={g.categoria} className={`p-5 rounded-2xl border space-y-3 ${ui.card}`}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-sm uppercase tracking-wide">{g.categoria}</h3>
                        <Pill dark={darkMode} tone="neutral">{g.items.length}</Pill>
                      </div>
                      <div className={`divide-y max-h-96 overflow-y-auto pr-1 ${ui.divide}`}>
                        {g.items.map((p) => (
                          <div key={p.id} className="py-2.5 space-y-1 text-sm">
                            <div className="flex justify-between items-center gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ServicioLogo servicio={p.nombre} imagenUrl={p.imagen_url} size={30} />
                                <div className="min-w-0">
                                  <ServicioBadge servicio={p.nombre} dark={darkMode} />
                                  <p className={`text-[11px] mt-0.5 ${ui.muted}`}>{extraerDuracionTexto(p.nombre, p.descripcion)}</p>
                                </div>
                              </div>
                              <span className="text-sm font-bold text-[#C4123D] tabular-nums shrink-0">${p.precio} MXN</span>
                            </div>
                            <p className={`text-[11px] pl-10 ${ui.muted}`}>
                              {p.terminos_condiciones || TERMINOS_PLATAFORMA_DEFECTO}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {completas.length > 0 && (
              <div className={`p-5 rounded-2xl border space-y-3 ${ui.card}`}>
                <h3 className="font-semibold flex items-center gap-2"><Crown size={16} /> Cuentas completas</h3>
                {completas.length === 0 ? (
                  <EmptyState dark={darkMode} icon={Crown} title="Sin cuentas completas" text="Cuando el administrador las publique, las verás aquí." />
                ) : (
                  <div className={`divide-y max-h-72 overflow-y-auto pr-1 ${ui.divide}`}>
                    {completas.map((cc) => (
                      <div key={cc.id} className="py-2.5 flex justify-between items-center text-sm">
                        <span className="font-medium">{cc.nombre}</span>
                        <span className="font-bold text-[#C4123D] tabular-nums">${cc.precio} MXN</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              )}
            </section>
          </>
        )}

        {/* ═══════════════ TIENDA ═══════════════ */}
        {tab === 'tienda' && (
          <TiendaCliente
            catalogo={catalogo}
            saldo={saldoActual}
            dark={darkMode}
            onAbrirRecarga={(faltante) => abrirModalRecarga(faltante)}
            onCompraExitosa={async (nuevoSaldo) => {
              setPerfil((prev: any) => (prev ? { ...prev, saldo: nuevoSaldo } : prev))
              if (user?.uid) {
                await Promise.all([loadPerfil(user.uid), loadMisCuentas(user.uid)])
              }
              setTab('cuentas')
            }}
          />
        )}

        {/* ═══════════════ MIS CUENTAS ═══════════════ */}
        {tab === 'cuentas' && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Mis cuentas adquiridas</h2>
              <p className={`text-sm ${ui.muted}`}>Aquí aparecen las cuentas que el administrador te envía después de tu pago. Se actualizan solas.</p>
            </div>

            {misCuentas.length === 0 && pendientesStock.length === 0 ? (
              <div className={`border rounded-2xl ${ui.card}`}>
                <EmptyState
                  dark={darkMode}
                  icon={Inbox}
                  title="Aún no tienes cuentas asignadas"
                  text={perfil?.cliente_id
                    ? `Cuando compres en la Tienda, tu cuenta aparecerá aquí.`
                    : 'Primero elige tu nombre e ID para que el administrador pueda enviarte tus cuentas.'}
                  action={perfil?.cliente_id ? undefined : <button onClick={abrirPerfil} className={ui.btnPrimary}>Elegir mi ID</button>}
                />
              </div>
            ) : (
              <div className="grid lg:grid-cols-2 gap-4">
                {pendientesStock.map((ord) => (
                  <article key={`pend-${ord.id}`} className={`p-5 rounded-2xl border border-dashed border-[#C4123D]/60 space-y-3 ${ui.card}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <ServicioLogo servicio={ord.servicio} imagenUrl={obtenerImagenServicio(ord.servicio)} size={40} />
                        <div className="min-w-0">
                          <ServicioBadge servicio={ord.servicio} dark={darkMode} />
                          <p className={`text-xs mt-0.5 ${ui.muted}`}>Pedido #{ord.id} · Pagado con saldo</p>
                        </div>
                      </div>
                      <Pill dark={darkMode} tone="warning">En preparación</Pill>
                    </div>
                    <div className={`p-3 rounded-xl border text-xs ${ui.cardInner}`}>
                      <p className="font-semibold text-[#C4123D]">En preparación · Entrega en menos de 24 hrs</p>
                      <p className={`mt-1 ${ui.muted}`}>
                        En cuanto el administrador suba o libere un perfil de {ord.servicio}, tu acceso aparecerá aquí automáticamente.
                      </p>
                    </div>
                  </article>
                ))}
                {misCuentas.map((c) => {
                  const estado = getSemaforoStatus(c.fecha_vencimiento)
                  const etiqueta = estado.label === 'Estable' ? 'Vigente' : estado.label
                  const urlPanel = normalizarUrl(c.panel_url)
                  const visible = !!mostrarPass[c.id]

                  const fila = (label: string, valor: string, clave: string, secreto = false) => (
                    <div className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className={`text-[11px] ${ui.muted}`}>{label}</p>
                        <p className="font-mono text-sm break-all">
                          {secreto && !visible ? '••••••••••' : (valor || '—')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {secreto && (
                          <button
                            type="button"
                            onClick={() => setMostrarPass({ ...mostrarPass, [c.id]: !visible })}
                            className={ui.iconBtn}
                            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                          >
                            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        )}
                        {valor && (
                          <button
                            type="button"
                            onClick={() => copiar(valor, clave, label)}
                            className={ui.iconBtn}
                            aria-label={`Copiar ${label}`}
                          >
                            {copiedField === clave ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
                          </button>
                        )}
                      </div>
                    </div>
                  )

                  return (
                    <article key={c.id} className={`p-5 rounded-2xl border space-y-3 ${ui.card}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <ServicioLogo servicio={c.servicio} imagenUrl={obtenerImagenServicio(c.servicio)} size={40} />
                          <div className="space-y-1 min-w-0 flex-1">
                            <ServicioBadge servicio={c.servicio} dark={darkMode} />
                            <p className={`text-xs ${ui.muted}`}>{textoDias(estado.dias)} · {formatearFecha(c.fecha_vencimiento)}</p>
                            <BarraDias adquisicion={c.fecha_adquisicion} vencimiento={c.fecha_vencimiento} precio={c.precio_suscripcion} dark={darkMode} />
                          </div>
                        </div>
                        <Pill dark={darkMode} tone={estado.tone}>{etiqueta}</Pill>
                      </div>
                      <p className={`text-[11px] px-3 py-1.5 rounded-lg border ${ui.cardInner} ${ui.muted}`}>
                        <strong>Términos:</strong> {obtenerTerminosServicio(c.servicio)}
                      </p>

                      <div className={`divide-y px-3.5 rounded-xl border ${ui.cardInner} ${ui.divide}`}>
                        {fila('Correo', c.correo_cuenta || '', `correo-${c.id}`)}
                        {fila('Contraseña', c.contrasena_cuenta || '', `pass-${c.id}`, true)}
                        <div className="grid grid-cols-2 gap-3">
                          {fila('Perfil', c.perfil_asignado || '', `perfil-${c.id}`)}
                          {fila('PIN', c.pin_perfil || '', `pin-${c.id}`)}
                        </div>
                        <div className="grid grid-cols-2 gap-3 py-2">
                          <div>
                            <p className={`text-[11px] ${ui.muted}`}>Adquirida</p>
                            <p className="text-sm">{formatearFecha(c.fecha_adquisicion)}</p>
                          </div>
                          <div>
                            <p className={`text-[11px] ${ui.muted}`}>Vence</p>
                            <p className="text-sm">{formatearFecha(c.fecha_vencimiento)}</p>
                          </div>
                        </div>
                      </div>

                      {/* Panel de códigos (solo si el admin lo envió) */}
                      {urlPanel && (
                        <div className={`p-3.5 rounded-xl border space-y-1 ${toneClasses(darkMode, 'info')}`}>
                          <p className="text-sm font-semibold flex items-center gap-1.5"><KeyRound size={15} /> Panel de códigos</p>
                          <a
                            href={urlPanel}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-2 break-all"
                          >
                            <ExternalLink size={14} className="shrink-0" /> Abrir panel
                          </a>
                          {c.panel_usuario && (
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <p className="text-xs">Usuario: <span className="font-mono font-semibold break-all">{c.panel_usuario}</span></p>
                              <button type="button" onClick={() => copiar(c.panel_usuario, `pu-${c.id}`)} className={ui.iconBtn} aria-label="Copiar usuario del panel">
                                {copiedField === `pu-${c.id}` ? <Check size={15} /> : <Copy size={15} />}
                              </button>
                            </div>
                          )}
                          {c.panel_id && (
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs">ID: <span className="font-mono font-semibold break-all">{c.panel_id}</span></p>
                              <button type="button" onClick={() => copiar(c.panel_id, `pi-${c.id}`)} className={ui.iconBtn} aria-label="Copiar ID del panel">
                                {copiedField === `pi-${c.id}` ? <Check size={15} /> : <Copy size={15} />}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {(estado.label === 'Por Vencer' || estado.label === 'Vencida') && (
                        <p className={`text-xs ${ui.muted}`}>
                          Para renovar, paga por CLABE (pestaña Inicio) y avisa tu ID{perfil?.cliente_id ? ` @${perfil.cliente_id}` : ''} al administrador.
                        </p>
                      )}

                      {/* Copiado rápido en 1 clic */}
                      <div className="flex flex-wrap gap-1.5">
                        {c.correo_cuenta && (
                          <button
                            type="button"
                            onClick={() => copiar(c.correo_cuenta, `q-correo-${c.id}`, 'Correo')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                              copiedField === `q-correo-${c.id}` ? toneClasses(darkMode, 'success') : ui.cardInner
                            }`}
                          >
                            {copiedField === `q-correo-${c.id}` ? <Check size={13} /> : <Copy size={13} />} Correo
                          </button>
                        )}
                        {c.contrasena_cuenta && (
                          <button
                            type="button"
                            onClick={() => copiar(c.contrasena_cuenta, `q-pass-${c.id}`, 'Contraseña')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                              copiedField === `q-pass-${c.id}` ? toneClasses(darkMode, 'success') : ui.cardInner
                            }`}
                          >
                            {copiedField === `q-pass-${c.id}` ? <Check size={13} /> : <Copy size={13} />} Contraseña
                          </button>
                        )}
                        {c.pin_perfil && (
                          <button
                            type="button"
                            onClick={() => copiar(c.pin_perfil, `q-pin-${c.id}`, 'PIN')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                              copiedField === `q-pin-${c.id}` ? toneClasses(darkMode, 'success') : ui.cardInner
                            }`}
                          >
                            {copiedField === `q-pin-${c.id}` ? <Check size={13} /> : <Copy size={13} />} PIN
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button type="button" onClick={() => setRenovarCta(c)} className={ui.btnPrimary}>
                          <Receipt size={15} /> Renovar
                        </button>
                        <button type="button" onClick={() => copiarTodo(c)} className={ui.btnGhost}>
                          {copiedField === `todo-${c.id}` ? <Check size={15} /> : <Copy size={15} />}
                          {copiedField === `todo-${c.id}` ? '¡Copiado!' : 'Copiar todo'}
                        </button>
                        <button type="button" onClick={() => reportarProblema(c, 'caida')} className={ui.btnGhost}>
                          <AlertCircle size={15} /> Reportar caída
                        </button>
                        <button type="button" onClick={() => reportarProblema(c, 'codigo')} className={ui.btnGhost}>
                          <KeyRound size={15} /> Pedir código / PIN
                        </button>
                        {(() => {
                          const sc = String(c.servicio || '').toLowerCase()
                          const cs = claveServicio(sc)
                          const toolMatch = codigosVisibles.find((t) => {
                            if (t.general) return false
                            const pt = (t.plataforma || '').toLowerCase()
                            return sc.includes(pt) || pt.includes(sc) || (cs && claveServicio(pt) === cs)
                          })
                          if (!toolMatch) return null
                          return (
                            <a
                              href={toolMatch.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#C4123D] text-white text-xs font-semibold hover:opacity-90 transition"
                            >
                              <ExternalLink size={14} /> Consultar código
                            </a>
                          )
                        })()}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* ═══════════════ CÓDIGOS ═══════════════ */}
        {tab === 'codigos' && (
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <KeyRound size={18} className="text-[#C4123D]" /> Consultar códigos de acceso
                </h2>
                <p className={`text-xs ${ui.muted}`}>
                  Enlaces oficiales configurados para tus plataformas activas (o herramientas generales) para sacar tu código sin esperar a soporte.
                </p>
              </div>
              <Pill dark={darkMode} tone={codigosVisibles.length > 0 ? 'info' : 'neutral'}>
                {codigosVisibles.length} disponible(s)
              </Pill>
            </div>

            {codigosVisibles.length === 0 ? (
              <EmptyState
                dark={darkMode}
                icon={KeyRound}
                title="No hay enlaces de códigos activos para tus plataformas"
                text="Si necesitas un código o PIN para iniciar sesión, puedes solicitarlo en la pestaña Soporte."
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {codigosVisibles.map((tool) => (
                  <div key={tool.id} className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${ui.cardInner}`}>
                    <div className="flex items-start gap-3">
                      <ServicioLogo servicio={tool.plataforma} size={38} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm">{tool.titulo}</p>
                          {tool.general && <Pill dark={darkMode} tone="neutral">General</Pill>}
                        </div>
                        {tool.instrucciones && (
                          <p className={`text-xs mt-1 ${ui.muted}`}>{tool.instrucciones}</p>
                        )}
                      </div>
                    </div>
                    {(tool.usuario_acceso || tool.clave_acceso) && (
                      <div className={`p-3 rounded-xl border space-y-2 text-xs ${ui.card}`}>
                        {tool.usuario_acceso && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              <strong className={ui.muted}>Usuario:</strong> <span className="font-mono">{tool.usuario_acceso}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => copiar(tool.usuario_acceso!, `cod-u-${tool.id}`, 'Usuario')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-80 shrink-0"
                            >
                              {copiedField === `cod-u-${tool.id}` ? <Check size={12} /> : <Copy size={12} />} Copiar
                            </button>
                          </div>
                        )}
                        {tool.clave_acceso && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              <strong className={ui.muted}>Contraseña:</strong> <span className="font-mono">{tool.clave_acceso}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => copiar(tool.clave_acceso!, `cod-p-${tool.id}`, 'Contraseña')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-80 shrink-0"
                            >
                              {copiedField === `cod-p-${tool.id}` ? <Check size={12} /> : <Copy size={12} />} Copiar
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    <a
                      href={tool.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C4123D] text-white text-xs font-semibold hover:opacity-90 transition w-full sm:w-auto self-start"
                    >
                      <ExternalLink size={14} /> Abrir panel ({tool.plataforma})
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ═══════════════ SOPORTE ═══════════════ */}
        {tab === 'pagos' && user?.uid && (
          <MisPagos uid={user.uid} cuentas={misCuentas} perfil={perfil} dark={darkMode} />
        )}

        {tab === 'soporte' && (
          <>
            {codigosVisibles.length > 0 && (
              <section className={`p-5 sm:p-6 rounded-2xl border space-y-3 ${ui.card}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold flex items-center gap-2">
                      <KeyRound size={17} className="text-[#C4123D]" /> ¿Necesitas un código de acceso?
                    </h2>
                    <p className={`text-xs ${ui.muted}`}>
                      Antes de abrir un ticket, puedes consultar tu código al instante aquí:
                    </p>
                  </div>
                  <Pill dark={darkMode} tone="info">{codigosVisibles.length} disponible(s)</Pill>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {codigosVisibles.map((tool) => (
                    <div key={`sop-${tool.id}`} className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${ui.cardInner}`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ServicioLogo servicio={tool.plataforma} size={32} />
                        <div className="min-w-0">
                          <p className="font-semibold text-xs sm:text-sm truncate">{tool.titulo}</p>
                          <p className={`text-[11px] truncate ${ui.muted}`}>{tool.plataforma}</p>
                        </div>
                      </div>
                      <a
                        href={tool.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#C4123D] text-white text-xs font-semibold hover:opacity-90 transition shrink-0"
                      >
                        <ExternalLink size={13} /> Abrir
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <GuiaSoporte dark={darkMode} />

            {/* Formulario Completo de Reportes */}
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
              <div>
                <h2 className="text-lg font-semibold">Generar reporte de fallas</h2>
                <p className={`text-sm ${ui.muted}`}>Cuéntanos qué pasa con tu cuenta y te responderemos aquí mismo.</p>
              </div>

              {msg && (
                <div className={`p-3 rounded-xl border text-sm ${toneClasses(darkMode, msg.startsWith('✅') ? 'success' : 'danger')}`}>
                  {msg}
                </div>
              )}

              <form onSubmit={handleCrearReporte} className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field dark={darkMode} label="Tu nombre completo">
                    <input
                      type="text"
                      placeholder={perfil?.nombre ? `Ej. ${perfil.nombre}` : 'Ej. Juan Pérez'}
                      value={nombreCliente}
                      onChange={(e) => setNombreCliente(e.target.value)}
                      className={ui.input}
                    />
                  </Field>

                  <Field dark={darkMode} label="Título del problema *">
                    <input
                      type="text"
                      required
                      placeholder="Ej. Sin acceso / Perfil bloqueado"
                      value={titulo}
                      onChange={(e) => setTitulo(e.target.value)}
                      className={ui.input}
                    />
                  </Field>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <Field dark={darkMode} label="Correo de la cuenta *">
                    <input
                      type="email"
                      required
                      placeholder="cuenta@ejemplo.com"
                      value={correoCuenta}
                      onChange={(e) => setCorreoCuenta(e.target.value)}
                      className={ui.input}
                    />
                  </Field>
                  <Field dark={darkMode} label="Contraseña de la cuenta">
                    <input
                      type="text"
                      placeholder="Contraseña actual"
                      value={contrasenaCuenta}
                      onChange={(e) => setContrasenaCuenta(e.target.value)}
                      className={ui.input}
                    />
                  </Field>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <Field dark={darkMode} label="Perfil asignado (si aplica)">
                    <input
                      type="text"
                      placeholder="Ej. Perfil 1 / Nombre"
                      value={perfilReporte}
                      onChange={(e) => setPerfilReporte(e.target.value)}
                      className={ui.input}
                    />
                  </Field>
                  <Field dark={darkMode} label="PIN del perfil (si aplica)">
                    <input
                      type="text"
                      placeholder="Ej. 1234"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      className={ui.input}
                    />
                  </Field>
                </div>

                <Field dark={darkMode} label="Descripción de la falla *">
                  <textarea
                    required
                    rows={3}
                    placeholder="Explica qué mensaje muestra la pantalla o qué sucede al intentar acceder..."
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    className={ui.input}
                  />
                </Field>

                <button type="submit" disabled={enviando} className={ui.btnPrimary}>
                  {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  {enviando ? 'Enviando...' : 'Enviar reporte al administrador'}
                </button>
              </form>
            </section>

            {/* Consultar Estatus */}
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
              <div>
                <h2 className="text-lg font-semibold">Consultar estatus de reportes</h2>
                <p className={`text-sm ${ui.muted}`}>Escribe el correo de tu cuenta. Las respuestas del administrador se actualizan solas.</p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.muted}`} />
                  <input
                    type="email"
                    placeholder="Ingresa tu correo de cuenta para consultar"
                    value={searchCorreo}
                    onChange={(e) => setSearchCorreo(e.target.value)}
                    className={`${ui.input} pl-10`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleConsultarEstatus()}
                  className={ui.btnPrimary}
                >
                  {loadingConsulta ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                  {loadingConsulta ? 'Buscando...' : 'Consultar estatus'}
                </button>
              </div>

              {loadingConsulta && (
                <div className="space-y-3 pt-1">
                  {[0, 1].map((i) => <Skeleton key={i} dark={darkMode} className="h-24 w-full" />)}
                </div>
              )}

              {!loadingConsulta && busquedaRealizada && (
                misReportes.length > 0 ? (
                  <div className="space-y-3 pt-1">
                    {misReportes.map((rep) => {
                      const estatusStr = (rep.estatus || rep.estado || 'Pendiente').toLowerCase()
                      const tone: Tone = estatusStr === 'resuelto' ? 'success' : estatusStr === 'en proceso' ? 'info' : 'warning'
                      return (
                        <div key={rep.id} className={`p-4 border rounded-xl flex flex-col sm:flex-row justify-between items-start gap-3 ${ui.cardInner}`}>
                          <div className="space-y-1 min-w-0">
                            <h4 className="font-semibold text-sm">{getTituloReporte(rep)}</h4>
                            <p className={`text-xs font-mono ${darkMode ? 'text-indigo-300' : 'text-indigo-700'}`}>
                              Cuenta: {rep.correo_cuenta} {(rep.perfil || rep.perfil_asignado) && `| Perfil: ${rep.perfil || rep.perfil_asignado}`} {(rep.pin || rep.pin_perfil) && `(PIN: ${rep.pin || rep.pin_perfil})`}
                            </p>
                            <p className={`text-sm mt-1 whitespace-pre-line ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>{getDescripcionReporte(rep)}</p>

                            {rep.solucion && (
                              <div className={`p-3 rounded-lg border text-sm mt-2 flex gap-2 ${toneClasses(darkMode, 'info')}`}>
                                <Lightbulb size={16} className="shrink-0 mt-0.5" />
                                <span><strong>Respuesta del administrador:</strong> {rep.solucion}</span>
                              </div>
                            )}
                            <ChatReporte reporteId={rep.id} rol="cliente" nombre={perfil?.nombre || 'Cliente'} dark={darkMode} />
                            <CalificarReporte reporte={rep} rol="cliente" dark={darkMode} />
                          </div>
                          <Pill dark={darkMode} tone={tone}>{rep.estatus || rep.estado || 'Pendiente'}</Pill>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <EmptyState
                    dark={darkMode}
                    icon={SearchX}
                    title="No encontramos reportes con ese correo"
                    text="Revisa que esté escrito igual que en tu cuenta, o envía un reporte nuevo arriba."
                  />
                )
              )}

              {!loadingConsulta && !busquedaRealizada && (
                <EmptyState
                  dark={darkMode}
                  icon={Inbox}
                  title="Aquí verás tus reportes"
                  text="Consulta con el correo de tu cuenta para ver su estado y la respuesta del administrador."
                />
              )}
            </section>
          </>
        )}
        {/* Footer / Pie de página con Redes Sociales, Soporte y Reporte de falla */}
        <footer className={`mt-8 p-5 sm:p-6 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${ui.card}`}>
          <div className="space-y-1">
            <p className="text-sm font-bold" style={{ fontFamily: 'var(--font-display)' }}>
              Síguenos y revisa nuestras referencias
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {cfgNegocio.redes_sociales?.facebook && (
                <a
                  href={cfgNegocio.redes_sociales.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${ui.cardInner} hover:border-[#C4123D]`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.77l-.44 2.89h-2.33v6.99A10 10 0 0 0 22 12Z" />
                  </svg>
                  Facebook
                </a>
              )}
              {cfgNegocio.redes_sociales?.instagram && (
                <a
                  href={cfgNegocio.redes_sociales.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${ui.cardInner} hover:border-[#C4123D]`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  Instagram
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cfgNegocio.redes_sociales?.whatsapp && (
              <a
                href={cfgNegocio.redes_sociales.whatsapp.startsWith('http') ? cfgNegocio.redes_sociales.whatsapp : `https://wa.me/${cfgNegocio.redes_sociales.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className={ui.btnGhost}
              >
                <MessageCircle size={15} /> Soporte WhatsApp
              </a>
            )}
            {cfgNegocio.redes_sociales?.telegram && (
              <a
                href={cfgNegocio.redes_sociales.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className={ui.btnGhost}
              >
                <Send size={15} /> Telegram
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setTab('soporte')
                if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#C4123D] text-white hover:opacity-90 transition"
            >
              <AlertTriangle size={14} /> Una cuenta falló
            </button>
          </div>
        </footer>
      </div>

      {/* ═══════════════ MODAL: Mi perfil (nombre + ID único) ═══════════════ */}
      <NavInferior tab={tab} setTab={setTab} dark={darkMode} />

      {renovarCta && user?.uid && (
        <RenovarCliente
          cuenta={renovarCta}
          uid={user.uid}
          perfil={perfil}
          dark={darkMode}
          onClose={() => setRenovarCta(null)}
          onDone={(texto: string) => {
            setRenovarCta(null)
            setAvisoOk(texto)
            setTab('pagos')
            setTimeout(() => setAvisoOk(''), 6000)
          }}
        />
      )}

      {avisoOk && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[60] max-w-sm px-4 py-3 rounded-xl border text-sm shadow-lg ${darkMode ? 'bg-slate-800' : 'bg-white'} ${toneClasses(darkMode, 'success')}`}
        >
          {avisoOk}
        </div>
      )}

      {modalPerfil && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 z-50 overflow-y-auto">
          <div className={`border w-full max-w-md p-6 rounded-2xl shadow-2xl space-y-4 my-8 ${ui.modal}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-lg">{perfil?.cliente_id ? 'Mi perfil' : 'Elige tu nombre e ID'}</h3>
                <p className={`text-xs ${ui.muted}`}>
                  {perfil?.cliente_id
                    ? 'Tu ID no se puede cambiar. Si necesitas otro, pídeselo al administrador.'
                    : 'El administrador te encontrará por tu ID, así no se confunde con otro cliente.'}
                </p>
              </div>
              <button type="button" onClick={() => setModalPerfil(false)} className={ui.iconBtn} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGuardarPerfil} className="space-y-3">
              <Field dark={darkMode} label="Tu nombre *">
                <input
                  type="text"
                  required
                  maxLength={40}
                  placeholder="Ej. Paula"
                  value={perfilNombre}
                  onChange={(e) => setPerfilNombre(e.target.value)}
                  className={ui.input}
                />
              </Field>

              <Field dark={darkMode} label="Tu ID único *">
                <div className="relative">
                  <AtSign size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.muted}`} />
                  <input
                    type="text"
                    required
                    maxLength={20}
                    autoComplete="off"
                    placeholder="paula23"
                    value={perfil?.cliente_id || perfilId}
                    disabled={!!perfil?.cliente_id}
                    onChange={(e) => setPerfilId(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    className={`${ui.input} pl-10 disabled:opacity-70`}
                  />
                </div>
                <span className={`block text-[11px] ${ui.muted}`}>4 a 20 caracteres: letras minúsculas, números y guion bajo.</span>
              </Field>

              {perfilError && (
                <div role="alert" className={`p-3 rounded-xl border text-sm ${toneClasses(darkMode, 'danger')}`}>{perfilError}</div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setModalPerfil(false)} className={ui.btnGhost}>
                  {perfil?.cliente_id ? 'Cerrar' : 'Más tarde'}
                </button>
                <button type="submit" disabled={guardandoPerfil} className={ui.btnPrimary}>
                  {guardandoPerfil && <Loader2 size={16} className="animate-spin" />}
                  Guardar
                </button>
              </div>
            </form>

            {/* Zona de privacidad: Solicitar eliminación de cuenta */}
            <div className={`pt-4 border-t ${ui.border} space-y-2`}>
              {!confirmarBaja1 ? (
                <button
                  type="button"
                  onClick={() => setConfirmarBaja1(true)}
                  className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1.5"
                >
                  <Trash2 size={13} /> Solicitar eliminación de mi cuenta
                </button>
              ) : (
                <div className={`p-3 rounded-xl border space-y-2 ${toneClasses(darkMode, 'danger')}`}>
                  <p className="text-xs font-semibold">¿Seguro que deseas solicitar la eliminación permanente de tu cuenta y datos?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={enviandoBaja}
                      onClick={solicitarEliminacionCuenta}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      {enviandoBaja && <Loader2 size={12} className="animate-spin" />}
                      Confirmar eliminación
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmarBaja1(false)}
                      className="px-3 py-1.5 rounded-lg border border-current text-xs font-medium"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ModalRecarga
        abierto={modalRecarga}
        onCerrar={() => setModalRecarga(false)}
        cfg={cfgNegocio}
        dark={darkMode}
        montoSugerido={montoSugeridoRecarga}
        onEnviado={() => {
          if (user?.uid) loadPerfil(user.uid)
        }}
      />

      <OnboardingModal
        abierto={modalOnboarding}
        dark={darkMode}
        onCerrar={(noVolver) => {
          setModalOnboarding(false)
          try {
            sessionStorage.setItem('nexo_onboarding_visto', '1')
            if (noVolver) localStorage.setItem('nexo_onboarding_oculto', '1')
          } catch {
            // ignore
          }
        }}
      />

      <AsistenteBot onIrASoporte={() => setTab('soporte')} />
    </div>
  )
}
