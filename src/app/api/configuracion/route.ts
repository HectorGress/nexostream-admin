import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { sb } from '@/lib/pushServer'
import { adminDesdeToken } from '@/lib/apiAdmin'
import { CONFIG_NEGOCIO_DEFECTO, normalizarConfigNegocio } from '@/lib/configNegocio'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    let db: any
    try { db = sbAdmin() } catch { db = sb() }

    const { data, error } = await db
      .from('configuracion_negocio')
      .select('*')
      .eq('id', 1)
      .maybeSingle()

    if (error || !data) {
      return NextResponse.json({
        config: CONFIG_NEGOCIO_DEFECTO,
        fuente: 'defecto',
        tablaPendiente: !!error && /relation|does not exist|schema cache/i.test(error.message || ''),
      })
    }

    return NextResponse.json({
      config: normalizarConfigNegocio(data),
      fuente: 'supabase',
      tablaPendiente: false,
    })
  } catch {
    return NextResponse.json({
      config: CONFIG_NEGOCIO_DEFECTO,
      fuente: 'defecto',
      tablaPendiente: false,
    })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const admin = await adminDesdeToken(body?.idToken)
    if (!admin) {
      return NextResponse.json({ error: 'Solo administradores pueden guardar la configuración.' }, { status: 403 })
    }

    const config = normalizarConfigNegocio(body?.config || {})
    if (config.clabe && config.clabe.length !== 18) {
      return NextResponse.json({ error: 'La CLABE interbancaria debe tener exactamente 18 dígitos.' }, { status: 400 })
    }
    if (config.numero_tarjeta && config.numero_tarjeta.length !== 16) {
      return NextResponse.json({ error: 'El número de tarjeta debe tener 16 dígitos (o déjalo vacío).' }, { status: 400 })
    }

    const db = sbAdmin()
    const payload = {
      id: 1,
      ...config,
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await db
      .from('configuracion_negocio')
      .upsert([payload], { onConflict: 'id' })
      .select('*')
      .single()

    if (error) {
      const tablaFaltante = /relation|does not exist|schema cache/i.test(error.message || '')
      return NextResponse.json(
        {
          error: tablaFaltante
            ? 'La tabla configuracion_negocio aún no existe en Supabase. Ejecuta el SQL incluido en esta pantalla.'
            : error.message,
          tablaPendiente: tablaFaltante,
        },
        { status: tablaFaltante ? 404 : 500 }
      )
    }

    return NextResponse.json({ ok: true, config: normalizarConfigNegocio(data) })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error al guardar configuración' }, { status: 500 })
  }
}
