import { sbAdmin } from '@/lib/supabaseAdmin'
import { sb } from '@/lib/pushServer'
import { CONFIG_NEGOCIO_DEFECTO, normalizarConfigNegocio, type ConfigNegocio } from '@/lib/configNegocio'

export async function obtenerConfigNegocioServidor(): Promise<ConfigNegocio> {
  try {
    let db: any
    try { db = sbAdmin() } catch { db = sb() }

    const { data, error } = await db
      .from('configuracion_negocio')
      .select('*')
      .eq('id', 1)
      .maybeSingle()

    if (error || !data) return CONFIG_NEGOCIO_DEFECTO
    return normalizarConfigNegocio(data)
  } catch {
    return CONFIG_NEGOCIO_DEFECTO
  }
}

export function nombreAppPwa(cfg: ConfigNegocio): string {
  const n = (cfg.nombre_plataforma || '').trim()
  if (!n || n.toLowerCase() === 'nexostream') return 'Panel Cliente'
  return n
}

export function fondoHexPwa(estilo: ConfigNegocio['estilo_fondo']): string {
  if (estilo === 'oscuro') return '#14110e'
  if (estilo === 'blanco') return '#ffffff'
  return '#faf6ef'
}

export function logoHttpValido(url?: string | null): string | null {
  const u = (url || '').trim()
  if (!u) return null
  if (/^https?:\/\//i.test(u) || u.startsWith('/')) return u
  return null
}
