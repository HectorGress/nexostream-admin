import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { adminDesdeToken } from '@/lib/apiAdmin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Gestiona el estado "Canjeado / Usado" de beneficios de lealtad de clientes
export async function POST(req: Request) {
  try {
    const body = await req.json()
    const admin = await adminDesdeToken(body?.idToken)
    if (!admin) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
    }

    const db = sbAdmin()

    if (body.accion === 'listar') {
      const { data, error } = await db
        .from('canjes_lealtad')
        .select('*')
        .order('canjeado_at', { ascending: false })
      if (error) {
        return NextResponse.json({ canjes: [], tablaPendiente: true })
      }
      return NextResponse.json({ canjes: data || [], tablaPendiente: false })
    }

    if (body.accion === 'marcar') {
      const usuario_id = String(body.usuario_id || '').trim()
      const nivel_meses = Number(body.nivel_meses)
      const beneficio = String(body.beneficio || '').trim()
      const canjeado = body.canjeado !== false

      if (!usuario_id || !nivel_meses) {
        return NextResponse.json({ error: 'Faltan usuario_id o nivel_meses' }, { status: 400 })
      }

      if (canjeado) {
        const { error } = await db.from('canjes_lealtad').upsert(
          [
            {
              usuario_id,
              nivel_meses,
              beneficio,
              canjeado: true,
              admin_email: admin.email || null,
              canjeado_at: new Date().toISOString(),
            },
          ],
          { onConflict: 'usuario_id,nivel_meses' }
        )
        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      } else {
        const { error } = await db
          .from('canjes_lealtad')
          .delete()
          .eq('usuario_id', usuario_id)
          .eq('nivel_meses', nivel_meses)
        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
