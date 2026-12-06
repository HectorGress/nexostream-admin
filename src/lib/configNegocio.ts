import { NEGOCIO_NOMBRE, PAGO } from '@/lib/config'
import { aplicarColorMarcaCSS, guardarMarcaLocal, obtenerMarcaLocal, type PlantillasMarca } from '@/lib/configPublico'

export type EstiloFondo = 'crema' | 'blanco' | 'oscuro'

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
}

export const CONFIG_NEGOCIO_STORAGE_KEY = 'nexo_config_negocio_v1'

export const CONFIG_NEGOCIO_DEFECTO: ConfigNegocio = {
  banco: PAGO.banco,
  clabe: PAGO.clabe,
  numero_tarjeta: '',
  beneficiario: PAGO.titular,
  instrucciones_transferencia: 'Coloca tu ID o nombre en el concepto y sube tu comprobante desde tu panel.',
  nombre_plataforma: NEGOCIO_NOMBRE,
  logo_url: '',
  color_principal: '#b9441d',
  estilo_fondo: 'crema',
  plantillas: {},
}

export function normalizarConfigNegocio(raw: any): ConfigNegocio {
  const fondo = raw?.estilo_fondo
  const estilo_fondo: EstiloFondo = fondo === 'blanco' || fondo === 'oscuro' || fondo === 'crema' ? fondo : 'crema'
  const color = typeof raw?.color_principal === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color_principal)
    ? raw.color_principal
    : CONFIG_NEGOCIO_DEFECTO.color_principal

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
  }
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
  root.setAttribute('data-fondo', fondo)

  if (fondo === 'blanco') {
    root.style.setProperty('--background', '#ffffff')
    root.style.setProperty('--foreground', '#0f172a')
    root.style.setProperty('--color-white', '#ffffff')
    root.style.setProperty('--color-slate-50', '#f8fafc')
    root.style.setProperty('--color-slate-100', '#f1f5f9')
    root.style.setProperty('--color-slate-200', '#e2e8f0')
    root.style.setProperty('--color-slate-300', '#cbd5e1')
  } else if (fondo === 'oscuro') {
    root.style.setProperty('--background', '#14110e')
    root.style.setProperty('--foreground', '#f5f0e8')
    root.style.setProperty('--color-white', '#26211c')
    root.style.setProperty('--color-slate-50', '#181411')
    root.style.setProperty('--color-slate-100', '#231e19')
    root.style.setProperty('--color-slate-200', '#383028')
    root.style.setProperty('--color-slate-300', '#50463b')
  } else {
    // Crema (tema cálido original)
    root.style.setProperty('--background', '#faf6ef')
    root.style.setProperty('--foreground', '#1f1a16')
    root.style.setProperty('--color-white', '#fffdf9')
    root.style.setProperty('--color-slate-50', '#faf6ef')
    root.style.setProperty('--color-slate-100', '#f3ede3')
    root.style.setProperty('--color-slate-200', '#e7dfd1')
    root.style.setProperty('--color-slate-300', '#d3c8b6')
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
