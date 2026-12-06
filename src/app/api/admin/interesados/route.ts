import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { adminDesdeToken } from '@/lib/apiAdmin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Lista y administra a los interesados de la página pública (solo administradores)
export async function POST(req: Request) {
  try {
    const body = await req.json()
    const admin = await adminDesdeToken(body?.idToken)
    if (!admin) return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
    const db = sbAdmin()

    if (body.accion === 'listar') {
      const { data } = await db.from('interesados').select('*').order('created_at', { ascending: false }).limit(200)
      return NextResponse.json({ filas: data || [] })
    }
    if (body.accion === 'contar') {
      const { count } = await db.from('interesados').select('id', { count: 'exact', head: true }).eq('estado', 'nuevo')
      return NextResponse.json({ nuevos: count || 0 })
    }
    if (body.accion === 'estado') {
      const estado = body.estado === 'nuevo' ? 'nuevo' : 'contactado'
      await db.from('interesados').update({ estado }).eq('id', Number(body.id))
      return NextResponse.json({ ok: true })
    }
    if (body.accion === 'borrar') {
      await db.from('interesados').delete().eq('id', Number(body.id))
      return NextResponse.json({ ok: true })
    }
    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 })
  }
}
