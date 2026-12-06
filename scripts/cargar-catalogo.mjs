import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function cargarEnvLocal() {
  const ruta = path.resolve(process.cwd(), '.env.local')
  if (!fs.existsSync(ruta)) {
    throw new Error('No se encontró .env.local en la raíz del proyecto.')
  }
  const env = {}
  for (const linea of fs.readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const l = linea.trim()
    if (!l || l.startsWith('#')) continue
    const idx = l.indexOf('=')
    if (idx === -1) continue
    const k = l.slice(0, idx).trim()
    const v = l.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '')
    env[k] = v
  }
  return env
}

export const CATALOGO_COMPLETO = [
  // A) Streaming
  { nombre: 'Netflix', categoria: 'Streaming', precio: 80, descripcion: '1 mes · Perfil individual con PIN propio' },
  { nombre: 'Disney+', categoria: 'Streaming', precio: 55, descripcion: '1 mes · Perfil individual con acceso completo' },
  { nombre: 'HBO Max', categoria: 'Streaming', precio: 50, descripcion: '1 mes · Perfil individual con acceso completo' },
  { nombre: 'Prime Video', categoria: 'Streaming', precio: 45, descripcion: '1 mes · Perfil individual con acceso completo' },
  { nombre: 'Paramount+', categoria: 'Streaming', precio: 45, descripcion: '1 mes · Perfil individual con acceso completo' },
  { nombre: 'Vix', categoria: 'Streaming', precio: 40, descripcion: '1 mes · Perfil individual Premium' },
  { nombre: 'Crunchyroll', categoria: 'Streaming', precio: 40, descripcion: '1 mes · Perfil individual Mega Fan' },
  { nombre: 'IPTV Smarters', categoria: 'Streaming', precio: 50, descripcion: '1 mes · TV en vivo, películas y series' },
  { nombre: 'FOX One', categoria: 'Streaming', precio: 50, descripcion: '1 mes · Deportes y entretenimiento en vivo' },
  { nombre: 'Apple TV', categoria: 'Streaming', precio: 55, descripcion: '1 mes · Perfil individual con catálogo original' },

  // A) Música
  { nombre: 'Spotify 1M', categoria: 'Música', precio: 75, descripcion: '1 mes · Plan Premium sin anuncios' },
  { nombre: 'Spotify 3M', categoria: 'Música', precio: 160, descripcion: '3 meses · Plan Premium sin anuncios' },
  { nombre: 'Spotify 12M', categoria: 'Música', precio: 520, descripcion: '12 meses · Plan Premium anual sin anuncios' },
  { nombre: 'YouTube Invitación', categoria: 'Música', precio: 45, descripcion: '1 mes · YouTube Premium + YouTube Music por invitación' },
  { nombre: 'YouTube Familiar', categoria: 'Música', precio: 80, descripcion: '1 mes · Plan Familiar YouTube Premium + Music' },

  // A) IA y Herramientas
  { nombre: 'Gemini 12M', categoria: 'IA y Herramientas', precio: 240, descripcion: '12 meses · Google Gemini Advanced + herramientas IA' },
  { nombre: 'ChatGPT 1M', categoria: 'IA y Herramientas', precio: 75, descripcion: '1 mes · ChatGPT Plus con modelos avanzados' },
  { nombre: 'Claude', categoria: 'IA y Herramientas', precio: 100, descripcion: '1 mes · Claude Pro con modelos avanzados' },
  { nombre: 'Canva 1M', categoria: 'IA y Herramientas', precio: 35, descripcion: '1 mes · Canva Pro con funciones premium' },
  { nombre: 'Canva 12M', categoria: 'IA y Herramientas', precio: 180, descripcion: '12 meses · Canva Pro anual completo' },

  // B) Combos del Mes ("Precios de muerte - Packs de Streaming Exclusivos")
  {
    nombre: 'El Grinch de las Pantallas',
    categoria: 'combo',
    precio: 170,
    descripcion: 'Incluye: Netflix + Disney+ + HBO Max · 1 mes · Antes $185 · Ahorras $15',
  },
  {
    nombre: 'Pesadilla en el Sillón',
    categoria: 'combo',
    precio: 105,
    descripcion: 'Incluye: Prime Video + Paramount+ + Vix · 1 mes · Antes $130 · Ahorras $25',
  },
  {
    nombre: 'El Apocalipsis Streamer',
    categoria: 'combo',
    precio: 150,
    descripcion: 'Incluye: Netflix + Vix + HBO Max · 1 mes · Antes $170 · Ahorras $20',
  },
  {
    nombre: 'La Banda Sonora Macabra',
    categoria: 'combo',
    precio: 120,
    descripcion: 'Incluye: Disney+ + Crunchyroll + Paramount+ · 1 mes · Antes $140 · Ahorras $20',
  },
  {
    nombre: 'Susurros de Ultratumba',
    categoria: 'combo',
    precio: 160,
    descripcion: 'Incluye: Paramount+ + Vix + Disney+ + HBO Max · 1 mes · Antes $190 · Ahorras $30',
  },
  {
    nombre: 'El Ritual Maratónico',
    categoria: 'combo',
    precio: 210,
    descripcion: 'Incluye: Spotify 1M + FOX One + YouTube Invitación + Netflix · 1 mes · Antes $250 · Ahorras $40',
  },
]

async function main() {
  const env = cargarEnvLocal()
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY
  if (!url || !key) {
    throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local')
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } })

  const { data: existentes, error: errSel } = await supabase
    .from('servicios_catalogo')
    .select('id, nombre, categoria, precio, descripcion, activo')

  if (errSel) {
    throw new Error(`Error leyendo servicios_catalogo: ${errSel.message}`)
  }

  const porNombre = new Map()
  for (const row of existentes || []) {
    const k = String(row.nombre || '').trim().toLowerCase()
    if (k && !porNombre.has(k)) porNombre.set(k, row)
  }

  let actualizados = 0
  let insertados = 0

  for (const item of CATALOGO_COMPLETO) {
    const clave = item.nombre.trim().toLowerCase()
    const previo = porNombre.get(clave)

    if (previo) {
      const { error } = await supabase
        .from('servicios_catalogo')
        .update({
          nombre: item.nombre,
          categoria: item.categoria,
          precio: item.precio,
          descripcion: item.descripcion,
          activo: true,
        })
        .eq('id', previo.id)
      if (error) throw new Error(`Error actualizando "${item.nombre}": ${error.message}`)
      actualizados++
    } else {
      const { error } = await supabase
        .from('servicios_catalogo')
        .insert([{ ...item, activo: true }])
      if (error) throw new Error(`Error insertando "${item.nombre}": ${error.message}`)
      insertados++
    }
  }

  console.log(`✅ Catálogo sincronizado en Supabase: ${insertados} insertados, ${actualizados} actualizados (${CATALOGO_COMPLETO.length} procesados).`)
}

main().catch((err) => {
  console.error('❌', err.message || err)
  process.exit(1)
})
