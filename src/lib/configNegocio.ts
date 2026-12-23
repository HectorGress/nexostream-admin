import { NEGOCIO_NOMBRE, PAGO } from '@/lib/config'
import { aplicarColorMarcaCSS, guardarMarcaLocal, obtenerMarcaLocal, type PlantillasMarca } from '@/lib/configPublico'

export type EstiloFondo = 'crema' | 'blanco' | 'oscuro'

export type DescuentosPlataformas = {
  rango_1_2: number
  rango_3_4: number
  rango_5_mas: number
}

export type NivelLealtad = {
  meses: number
  nombre: string
  beneficio: string
  uso_unico: boolean
  activo: boolean
}

export type HerramientaCodigo = {
  id: string
  plataforma: string
  titulo: string
  url: string
  instrucciones: string
  usuario_acceso?: string
  clave_acceso?: string
  general: boolean
  activo: boolean
}

export type RedesSociales = {
  facebook: string
  instagram: string
  whatsapp: string
  telegram: string
}

export type ConfigNegocio = {
  banco: string
  clabe: string
  numero_tarjeta: string
  beneficiario: string
  instrucciones_transferencia: string
  nombre_plataforma: string
  logo_url: string
  color_principal: string
  estilo_fondo: EstiloFondo
  plantillas: Partial<PlantillasMarca>
  descuentos_plataformas: DescuentosPlataformas
  beneficios_lealtad: NivelLealtad[]
  codigos_plataformas: HerramientaCodigo[]
  redes_sociales: RedesSociales
}

export const DESCUENTOS_PLATAFORMAS_DEFECTO: DescuentosPlataformas = {
  rango_1_2: 5,
  rango_3_4: 10,
  rango_5_mas: 15,
}

export const BENEFICIOS_LEALTAD_DEFECTO: NivelLealtad[] = [
  { meses: 3, nombre: 'Bronce (3 meses)', beneficio: '1 cuenta gratis', uso_unico: true, activo: true },
  { meses: 6, nombre: 'Plata (6 meses)', beneficio: 'Reembolso del 50% en cualquier compra (uso único)', uso_unico: true, activo: true },
  { meses: 9, nombre: 'Oro (9 meses)', beneficio: '100% de reembolso + 1 cuenta gratis', uso_unico: true, activo: true },
]

export const CODIGOS_PLATAFORMAS_DEFECTO: HerramientaCodigo[] = [
  {
    id: 'netflix-codigos',
    plataforma: 'Netflix',
    titulo: 'Consultar código de hogar / inicio Netflix',
    url: '',
    instrucciones: 'Ingresa el correo de tu cuenta Netflix y copia el código de 4 dígitos o enlace de actualización.',
    general: false,
    activo: true,
  },
  {
    id: 'disney-codigos',
    plataforma: 'Disney+',
    titulo: 'Consultar código de acceso Disney+',
    url: '',
    instrucciones: 'Introduce el correo de tu cuenta Disney+ para obtener tu código temporal de 6 dígitos.',
    general: false,
    activo: true,
  },
]

export const REDES_SOCIALES_DEFECTO: RedesSociales = {
  facebook: 'https://facebook.com',
  instagram: 'https://instagram.com',
  whatsapp: '',
  telegram: '',
}

export const TERMINOS_PLATAFORMA_DEFECTO = 'Garantía de 30 días · 1 dispositivo por perfil · Sujeto a cambios'

export const CONFIG_NEGOCIO_STORAGE_KEY = 'nexo_config_negocio_v1'

export const CONFIG_NEGOCIO_DEFECTO: ConfigNegocio = {
  banco: PAGO.banco,
  clabe: PAGO.clabe,
  numero_tarjeta: '',
  beneficiario: PAGO.titular,
  instrucciones_transferencia: 'Coloca tu ID o nombre en el concepto y sube tu comprobante desde tu panel.',
  nombre_plataforma: NEGOCIO_NOMBRE,
  logo_url: '',
  color_principal: '#C4123D',
  estilo_fondo: 'crema',
  plantillas: {},
  descuentos_plataformas: { ...DESCUENTOS_PLATAFORMAS_DEFECTO },
  beneficios_lealtad: BENEFICIOS_LEALTAD_DEFECTO.map((b) => ({ ...b })),
  codigos_plataformas: CODIGOS_PLATAFORMAS_DEFECTO.map((c) => ({ ...c })),
  redes_sociales: { ...REDES_SOCIALES_DEFECTO },
}

function numPorcentaje(v: any, def: number): number {
  const n = Number(v)
  if (isNaN(n) || n < 0 || n > 100) return def
  return n
}

export function normalizarConfigNegocio(raw: any): ConfigNegocio {
  const fondo = raw?.estilo_fondo
  const estilo_fondo: EstiloFondo = fondo === 'blanco' || fondo === 'oscuro' || fondo === 'crema' ? fondo : 'crema'
  const color = typeof raw?.color_principal === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color_principal)
    ? raw.color_principal
    : CONFIG_NEGOCIO_DEFECTO.color_principal

  const descRaw = raw?.descuentos_plataformas || {}
  const descuentos_plataformas: DescuentosPlataformas = {
    rango_1_2: numPorcentaje(descRaw.rango_1_2, DESCUENTOS_PLATAFORMAS_DEFECTO.rango_1_2),
    rango_3_4: numPorcentaje(descRaw.rango_3_4, DESCUENTOS_PLATAFORMAS_DEFECTO.rango_3_4),
    rango_5_mas: numPorcentaje(descRaw.rango_5_mas, DESCUENTOS_PLATAFORMAS_DEFECTO.rango_5_mas),
  }

  const lealtadRaw = Array.isArray(raw?.beneficios_lealtad) && raw.beneficios_lealtad.length > 0
    ? raw.beneficios_lealtad
    : BENEFICIOS_LEALTAD_DEFECTO

  const beneficios_lealtad: NivelLealtad[] = lealtadRaw.map((b: any, idx: number) => ({
    meses: Math.max(1, Number(b?.meses) || BENEFICIOS_LEALTAD_DEFECTO[idx]?.meses || 3),
    nombre: String(b?.nombre || BENEFICIOS_LEALTAD_DEFECTO[idx]?.nombre || `Nivel ${idx + 1}`).trim(),
    beneficio: String(b?.beneficio || BENEFICIOS_LEALTAD_DEFECTO[idx]?.beneficio || '').trim(),
    uso_unico: typeof b?.uso_unico === 'boolean' ? b.uso_unico : true,
    activo: typeof b?.activo === 'boolean' ? b.activo : true,
  })).sort((a: NivelLealtad, b: NivelLealtad) => a.meses - b.meses)

  const codigosRaw = Array.isArray(raw?.codigos_plataformas)
    ? raw.codigos_plataformas
    : CODIGOS_PLATAFORMAS_DEFECTO

  const codigos_plataformas: HerramientaCodigo[] = codigosRaw.map((c: any, idx: number) => ({
    id: String(c?.id || `codigo-${idx + 1}`).trim(),
    plataforma: String(c?.plataforma || 'General').trim(),
    titulo: String(c?.titulo || `Consultar código ${c?.plataforma || ''}`).trim(),
    url: String(c?.url || '').trim(),
    instrucciones: String(c?.instrucciones || '').trim(),
    usuario_acceso: String(c?.usuario_acceso || '').trim(),
    clave_acceso: String(c?.clave_acceso || '').trim(),
    general: typeof c?.general === 'boolean' ? c.general : false,
    activo: typeof c?.activo === 'boolean' ? c.activo : true,
  }))

  const redesRaw = raw?.redes_sociales || {}
  const redes_sociales: RedesSociales = {
    facebook: typeof redesRaw.facebook === 'string' ? redesRaw.facebook.trim() : REDES_SOCIALES_DEFECTO.facebook,
    instagram: typeof redesRaw.instagram === 'string' ? redesRaw.instagram.trim() : REDES_SOCIALES_DEFECTO.instagram,
    whatsapp: typeof redesRaw.whatsapp === 'string' ? redesRaw.whatsapp.trim() : '',
    telegram: typeof redesRaw.telegram === 'string' ? redesRaw.telegram.trim() : '',
  }

  return {
    banco: typeof raw?.banco === 'string' && raw.banco.trim() ? raw.banco.trim() : CONFIG_NEGOCIO_DEFECTO.banco,
    clabe: typeof raw?.clabe === 'string' ? raw.clabe.replace(/\D/g, '').slice(0, 18) : CONFIG_NEGOCIO_DEFECTO.clabe,
    numero_tarjeta: typeof raw?.numero_tarjeta === 'string' ? raw.numero_tarjeta.replace(/\D/g, '').slice(0, 16) : '',
    beneficiario: typeof raw?.beneficiario === 'string' && raw.beneficiario.trim() ? raw.beneficiario.trim() : CONFIG_NEGOCIO_DEFECTO.beneficiario,
    instrucciones_transferencia:
      typeof raw?.instrucciones_transferencia === 'string'
        ? raw.instrucciones_transferencia.trim()
        : CONFIG_NEGOCIO_DEFECTO.instrucciones_transferencia,
    nombre_plataforma:
      typeof raw?.nombre_plataforma === 'string' && raw.nombre_plataforma.trim()
        ? raw.nombre_plataforma.trim()
        : CONFIG_NEGOCIO_DEFECTO.nombre_plataforma,
    logo_url: typeof raw?.logo_url === 'string' ? raw.logo_url.trim() : '',
    color_principal: color,
    estilo_fondo,
    plantillas: raw?.plantillas && typeof raw.plantillas === 'object' ? raw.plantillas : {},
    descuentos_plataformas,
    beneficios_lealtad,
    codigos_plataformas,
    redes_sociales,
  }
}

export function descuentoPorCantidadPlataformas(
  cantidad: number,
  descuentos: DescuentosPlataformas = DESCUENTOS_PLATAFORMAS_DEFECTO
): number {
  if (cantidad <= 0) return 0
  if (cantidad <= 2) return (descuentos.rango_1_2 || 0) / 100
  if (cantidad <= 4) return (descuentos.rango_3_4 || 0) / 100
  return (descuentos.rango_5_mas || 0) / 100
}

export function obtenerConfigNegocioLocal(): ConfigNegocio {
  if (typeof window === 'undefined') return CONFIG_NEGOCIO_DEFECTO
  try {
    const raw = window.localStorage.getItem(CONFIG_NEGOCIO_STORAGE_KEY)
    if (raw) return normalizarConfigNegocio(JSON.parse(raw))
    const marca = obtenerMarcaLocal()
    return normalizarConfigNegocio({
      ...CONFIG_NEGOCIO_DEFECTO,
      nombre_plataforma: marca.nombre,
      color_principal: marca.colorPrincipal,
      logo_url: marca.logoUrl,
      plantillas: marca.plantillas,
    })
  } catch {
    return CONFIG_NEGOCIO_DEFECTO
  }
}

export function aplicarTemaGlobalCSS(cfg: Pick<ConfigNegocio, 'color_principal' | 'estilo_fondo'>) {
  if (typeof document === 'undefined') return
  aplicarColorMarcaCSS(cfg.color_principal)

  const root = document.documentElement
  const fondo = cfg.estilo_fondo || 'crema'
  const accent = cfg.color_principal && /^#[0-9a-fA-F]{6}$/.test(cfg.color_principal) ? cfg.color_principal : '#C4123D'
  root.setAttribute('data-fondo', fondo)
  root.style.setProperty('--accent-primary', accent)

  if (fondo === 'blanco') {
    root.style.setProperty('--bg-main', '#FFFFFF')
    root.style.setProperty('--bg-card', '#FFFFFF')
    root.style.setProperty('--text-primary', '#202124')
    root.style.setProperty('--text-secondary', '#686868')
    root.style.setProperty('--border-subtle', '#E9E7E5')
    root.style.setProperty('--background', '#FFFFFF')
    root.style.setProperty('--foreground', '#202124')
    root.style.setProperty('--color-white', '#FFFFFF')
    root.style.setProperty('--color-slate-50', '#FFFFFF')
    root.style.setProperty('--color-slate-100', '#F8F7F5')
    root.style.setProperty('--color-slate-200', '#E9E7E5')
    root.style.setProperty('--color-slate-300', '#D8D5D1')
  } else if (fondo === 'oscuro') {
    root.style.setProperty('--bg-main', '#171719')
    root.style.setProperty('--bg-card', '#242426')
    root.style.setProperty('--text-primary', '#F8F7F5')
    root.style.setProperty('--text-secondary', '#B7B7B7')
    root.style.setProperty('--border-subtle', '#39393C')
    root.style.setProperty('--background', '#171719')
    root.style.setProperty('--foreground', '#F8F7F5')
    root.style.setProperty('--color-white', '#242426')
    root.style.setProperty('--color-slate-50', '#171719')
    root.style.setProperty('--color-slate-100', '#242426')
    root.style.setProperty('--color-slate-200', '#39393C')
    root.style.setProperty('--color-slate-300', '#4A4A4F')
  } else {
    // Crema (Warm Off-White oficial #F8F7F5)
    root.style.setProperty('--bg-main', '#F8F7F5')
    root.style.setProperty('--bg-card', '#FFFFFF')
    root.style.setProperty('--text-primary', '#202124')
    root.style.setProperty('--text-secondary', '#686868')
    root.style.setProperty('--border-subtle', '#E9E7E5')
    root.style.setProperty('--background', '#F8F7F5')
    root.style.setProperty('--foreground', '#202124')
    root.style.setProperty('--color-white', '#FFFFFF')
    root.style.setProperty('--color-slate-50', '#F8F7F5')
    root.style.setProperty('--color-slate-100', '#F1EFEC')
    root.style.setProperty('--color-slate-200', '#E9E7E5')
    root.style.setProperty('--color-slate-300', '#D8D5D1')
  }
}

export function guardarConfigNegocioLocal(cfg: ConfigNegocio) {
  if (typeof window === 'undefined') return
  const norm = normalizarConfigNegocio(cfg)
  try {
    window.localStorage.setItem(CONFIG_NEGOCIO_STORAGE_KEY, JSON.stringify(norm))
    guardarMarcaLocal({
      nombre: norm.nombre_plataforma,
      colorPrincipal: norm.color_principal,
      logoUrl: norm.logo_url,
      plantillas: norm.plantillas,
    })
    aplicarTemaGlobalCSS(norm)
    window.dispatchEvent(new CustomEvent('nexo-config-actualizada', { detail: norm }))
  } catch {
    // ignore storage errors
  }
}

export async function cargarConfigNegocioRemota(): Promise<ConfigNegocio> {
  try {
    const r = await fetch('/api/configuracion', { cache: 'no-store' })
    if (!r.ok) return obtenerConfigNegocioLocal()
    const j = await r.json()
    if (j?.config) {
      const norm = normalizarConfigNegocio(j.config)
      guardarConfigNegocioLocal(norm)
      return norm
    }
  } catch {
    // fallback to local
  }
  return obtenerConfigNegocioLocal()
}

export function formatearTarjeta(num?: string | null): string {
  const d = String(num || '').replace(/\D/g, '')
  if (!d) return ''
  return d.replace(/(\d{4})(?=\d)/g, '$1 ')
}
