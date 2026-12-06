import { NextResponse } from 'next/server'
import { sb } from '@/lib/pushServer'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { claveServicio } from '@/lib/configPublico'
import { perfilesPorDefecto } from '@/lib/extras'
import {
  CATEGORIAS_INDIVIDUALES,
  esCombo,
  categoriaNormalizada,
} from '@/lib/catalogoHelpers'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type EstadoSemaforo = 'disponible' | 'ultimos' | 'bajo_pedido' | 'agotado'

const CLAVES_BAJO_PEDIDO = new Set(['gemini', 'chatgpt', 'claude', 'canva', 'youtube', 'spotify', 'iptv', 'fox'])

export async function GET() {
  try {
    let db: any
    try { db = sbAdmin() } catch { db = sb() }

    const [mRes, cRes, kRes] = await Promise.all([
      db.from('cuentas_madre').select('id, servicio, fecha_vencimiento, max_perfiles'),
      db.from('cuentas_clientes').select('id, cuenta_madre_id'),
      db.from('servicios_catalogo').select('id, nombre, categoria, precio, descripcion, activo').eq('activo', true).order('id', { ascending: true }),
    ])

    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })

    // Perfiles ocupados actuales por cuenta madre
    const ocupadosPorMadre: Record<string, number> = {}
    ;(cRes.data || []).forEach((x: any) => {
      if (x.cuenta_madre_id != null && x.cuenta_madre_id !== '') {
        const key = String(x.cuenta_madre_id)
        ocupadosPorMadre[key] = (ocupadosPorMadre[key] || 0) + 1
      }
    })

    // Cupos libres reales y conteo de cuentas madre activas por clave de plataforma
    const libresPorClave: Record<string, number> = {}
    const madresPorClave: Record<string, number> = {}

    ;(mRes.data || []).forEach((x: any) => {
      const clave = claveServicio(x.servicio)
      if (!clave) return
      const activa = !x.fecha_vencimiento || x.fecha_vencimiento >= hoy
      if (!activa) return

      madresPorClave[clave] = (madresPorClave[clave] || 0) + 1
      const max = Number(x.max_perfiles) || perfilesPorDefecto(x.servicio)
      const enUso = ocupadosPorMadre[String(x.id)] || 0
      const disp = Math.max(0, max - enUso)
      libresPorClave[clave] = (libresPorClave[clave] || 0) + disp
    })

    // Mapa resumido (compatibilidad)
    const disponibilidad: Record<string, string> = {}
    Object.entries(libresPorClave).forEach(([k, n]) => {
      disponibilidad[k] = n <= 0 ? 'agotado' : n === 1 ? 'pocos' : 'disponible'
    })

    const catalogo = kRes.data || []
    const combos = catalogo.filter((i: any) => esCombo(i))
    const individualesRaw = catalogo.filter((i: any) => !esCombo(i))

    const individuales = individualesRaw.map((item: any) => {
      const cat = categoriaNormalizada(item)
      const clave = claveServicio(item.nombre)
      const tieneMadres = clave ? (madresPorClave[clave] || 0) > 0 : false
      const libres = clave ? (libresPorClave[clave] || 0) : 0
      const esBajoPedido =
        cat === 'IA y Herramientas' ||
        (clave ? CLAVES_BAJO_PEDIDO.has(clave) : false)

      let semaforo: EstadoSemaforo
      let etiqueta: string

      if (libres >= 2) {
        semaforo = 'disponible'
        etiqueta = `Disponible · ${libres} disponibles`
      } else if (libres === 1) {
        semaforo = 'ultimos'
        etiqueta = 'Últimos lugares · 1 disponible'
      } else if (!tieneMadres && esBajoPedido) {
        semaforo = 'bajo_pedido'
        etiqueta = 'Disponible bajo pedido'
      } else if (!tieneMadres) {
        semaforo = 'bajo_pedido'
        etiqueta = 'Disponible bajo pedido'
      } else {
        semaforo = 'agotado'
        etiqueta = 'Agotado'
      }

      return {
        ...item,
        categoria_grupo: cat,
        clave,
        libres,
        semaforo,
        etiqueta,
      }
    })

    const ordenGrupos = [...CATEGORIAS_INDIVIDUALES, 'Cuentas completas']
    const categorias = ordenGrupos
      .map((nombre) => ({
        nombre,
        items: individuales.filter((i: any) => i.categoria_grupo === nombre),
      }))
      .filter((g) => g.items.length > 0)

    return NextResponse.json(
      {
        disponibilidad,
        combos,
        categorias,
        totalServicios: individuales.length,
        totalCombos: combos.length,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  } catch (e: any) {
    return NextResponse.json(
      { disponibilidad: {}, combos: [], categorias: [], error: e?.message || 'Error' },
      { status: 500 }
    )
  }
}
