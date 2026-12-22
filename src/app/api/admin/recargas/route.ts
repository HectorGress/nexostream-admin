import { NextResponse } from 'next/server'
import { adminDesdeToken } from '@/lib/apiAdmin'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { configurarWebPush, enviarA } from '@/lib/pushServer'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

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
        .from('recargas_saldo')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)

      if (error) {
        const faltaTabla = /relation|does not exist|schema cache/i.test(error.message || '')
        return NextResponse.json({ recargas: [], tablaPendiente: faltaTabla })
      }
      return NextResponse.json({ recargas: data || [], tablaPendiente: false })
    }

    if (body.accion === 'resolver') {
      const id = Number(body.id)
      const estado = body.estado === 'aprobada' ? 'aprobada' : 'rechazada'
      if (!id) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

      const { data: recarga, error: errRec } = await db
        .from('recargas_saldo')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (errRec || !recarga) {
        return NextResponse.json({ error: 'No se encontró la recarga.' }, { status: 404 })
      }
      if (recarga.estado !== 'pendiente') {
        return NextResponse.json({ error: 'Esta recarga ya fue procesada anteriormente.' }, { status: 400 })
      }

      const { error: errUpdRec } = await db
        .from('recargas_saldo')
        .update({
          estado,
          admin_email: admin.email || null,
          resuelto_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('estado', 'pendiente')

      if (errUpdRec) {
        return NextResponse.json({ error: errUpdRec.message }, { status: 500 })
      }

      if (estado === 'aprobada') {
        const { data: perfil } = await db
          .from('profiles')
          .select('saldo')
          .eq('id', recarga.usuario_id)
          .maybeSingle()

        const saldoActual = Number(perfil?.saldo || 0)
        const nuevoSaldo = Math.round((saldoActual + Number(recarga.monto || 0)) * 100) / 100

        const { error: errSaldo } = await db
          .from('profiles')
          .update({ saldo: nuevoSaldo })
          .eq('id', recarga.usuario_id)

        if (errSaldo) {
          return NextResponse.json({ error: `No se pudo acreditar el saldo: ${errSaldo.message}` }, { status: 500 })
        }

        await db.from('pagos').insert([
          {
            cliente_nombre: recarga.cliente_nombre || 'Cliente',
            servicio: 'Recarga de saldo',
            monto: Number(recarga.monto || 0),
            dias: 0,
            admin_email: admin.email || null,
            nota: `Recarga aprobada · Titular: ${recarga.titular_pago}`,
          },
        ])
      }

      // Avisar al cliente por Web Push si tiene suscripción
      try {
        configurarWebPush()
        const { data: subs } = await db
          .from('push_suscripciones')
          .select('*')
          .eq('usuario_id', recarga.usuario_id)
        if (subs && subs.length > 0) {
          await enviarA(subs, {
            title: estado === 'aprobada' ? 'Saldo acreditado ✅' : 'Recarga rechazada',
            body:
              estado === 'aprobada'
                ? `Se acreditaron $${Number(recarga.monto).toFixed(2)} MXN a tu billetera.`
                : 'No pudimos verificar tu transferencia. Contáctanos en soporte.',
            url: '/cliente/dashboard',
          })
        }
      } catch {
        // Push opcional
      }

      return NextResponse.json({ ok: true, estado })
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
