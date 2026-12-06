import { NextResponse } from 'next/server'
import { sb } from '@/lib/pushServer'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { claveServicio } from '@/lib/configPublico'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Dice solo "disponible", "pocos" o "agotado" por servicio (nunca cuentas, correos ni cantidades exactas)
export async function GET() {
  try {
    let db: any
    try { db = sbAdmin() } catch { db = sb() }

    const [m, c] = await Promise.all([
      db.from('cuentas_madre').select('id, servicio, fecha_vencimiento, max_perfiles'),
      db.from('cuentas_clientes').select('cuenta_madre_id'),
    ])
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })

    const ocupados: Record<string, number> = {}
    ;(c.data || []).forEach((x: any) => { if (x.cuenta_madre_id) ocupados[x.cuenta_madre_id] = (ocupados[x.cuenta_madre_id] || 0) + 1 })

    const libres: Record<string, number> = {}
    ;(m.data || []).forEach((x: any) => {
      const clave = claveServicio(x.servicio)
      if (!clave) return
      libres[clave] = libres[clave] || 0
      if (x.fecha_vencimiento && x.fecha_vencimiento >= hoy) libres[clave] += Math.max(0, (x.max_perfiles || 5) - (ocupados[x.id] || 0))
    })

    const disponibilidad: Record<string, string> = {}
    Object.entries(libres).forEach(([k, n]) => { disponibilidad[k] = n <= 0 ? 'agotado' : n <= 2 ? 'pocos' : 'disponible' })

    return NextResponse.json({ disponibilidad }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } })
  } catch {
    return NextResponse.json({ disponibilidad: {} })
  }
}
