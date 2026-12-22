import { NextResponse } from 'next/server'
import { verificarToken, sb, configurarWebPush, enviarA } from '@/lib/pushServer'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { avisarAdminsTodo } from '@/lib/avisos'
import { notificarRecargaTelegram } from '@/lib/telegramLogic'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  try {
    const auth = req.headers.get('authorization') || ''
    const idToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    const user = await verificarToken(idToken)
    if (!user) {
      return NextResponse.json({ error: 'Tu sesión no es válida.' }, { status: 401 })
    }

    const db = sbAdmin()
    const { data: perfil, error } = await db
      .from('profiles')
      .select('id, saldo')
      .eq('id', user.uid)
      .maybeSingle()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(
      { ok: true, id: user.uid, saldo: Number(perfil?.saldo || 0) },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    )
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error interno' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const user = await verificarToken(String(body?.idToken || ''))
    if (!user) {
      return NextResponse.json({ error: 'Tu sesión no es válida. Vuelve a iniciar sesión.' }, { status: 401 })
    }

    const db = sbAdmin()

    if (body.accion === 'recargar') {
      const monto = Number(body.monto)
      const titular = String(body.titular_pago || '').trim()
      if (isNaN(monto) || monto < 10) {
        return NextResponse.json({ error: 'El monto mínimo de recarga es $10.00 MXN.' }, { status: 400 })
      }
      if (titular.length < 3) {
        return NextResponse.json({ error: 'Escribe el nombre completo del titular que envió el pago.' }, { status: 400 })
      }

      const { data: perfil } = await db
        .from('profiles')
        .select('nombre, cliente_id')
        .eq('id', user.uid)
        .maybeSingle()

      const { data: recarga, error } = await db
        .from('recargas_saldo')
        .insert([
          {
            usuario_id: user.uid,
            cliente_nombre: perfil?.nombre || user.email || 'Cliente',
            cliente_handle: perfil?.cliente_id || null,
            titular_pago: titular,
            monto: Math.round(monto * 100) / 100,
            estado: 'pendiente',
          },
        ])
        .select('*')
        .single()

      if (error) {
        const faltaTabla = /relation|does not exist|schema cache/i.test(error.message || '')
        return NextResponse.json(
          {
            error: faltaTabla
              ? 'Falta crear la tabla recargas_saldo en Supabase (ejecuta supabase/billetera_y_recargas.sql).'
              : error.message,
          },
          { status: faltaTabla ? 400 : 500 }
        )
      }

      // Notifica por Telegram con botones inline "✅ Aprobar recarga" / "❌ Rechazar"
      await notificarRecargaTelegram(recarga).catch(() => 0)

      // Notifica también por Web Push a los administradores
      try {
        configurarWebPush()
        const { data: subs } = await sb().from('push_suscripciones').select('*').eq('rol', 'admin')
        if (subs && subs.length > 0) {
          await enviarA(subs, {
            title: 'Nueva recarga por verificar 💳',
            body: `${perfil?.nombre || user.email} · $${monto.toFixed(2)} MXN · Titular: ${titular}`,
            url: '/admin/pagos',
          })
        }
      } catch {
        // Push opcional
      }

      return NextResponse.json({ ok: true, recarga })
    }

    if (body.accion === 'comprar') {
      const itemsRaw = Array.isArray(body.items) ? body.items : []
      if (itemsRaw.length === 0) {
        return NextResponse.json({ error: 'Tu carrito está vacío.' }, { status: 400 })
      }

      const { data: catalogo } = await db
        .from('servicios_catalogo')
        .select('id, nombre, precio, activo')
        .eq('activo', true)

      const porId = new Map<number, { nombre: string; precio: number }>()
      ;(catalogo || []).forEach((s: any) => {
        porId.set(Number(s.id), { nombre: String(s.nombre), precio: Number(s.precio) || 0 })
      })

      const itemsValidados: { nombre: string; precio: number; cantidad: number }[] = []
      let total = 0

      for (const it of itemsRaw) {
        const cantidad = Math.max(1, Math.min(20, Math.floor(Number(it.cantidad) || 1)))
        const cat = it.id != null ? porId.get(Number(it.id)) : null
        const nombre = cat ? cat.nombre : String(it.nombre || '').trim()
        const precio = cat ? cat.precio : Number(it.precio)
        if (!nombre || isNaN(precio) || precio <= 0) continue
        itemsValidados.push({ nombre, precio, cantidad })
        total += precio * cantidad
      }

      total = Math.round(total * 100) / 100
      if (itemsValidados.length === 0 || total <= 0) {
        return NextResponse.json({ error: 'No hay artículos válidos en el carrito.' }, { status: 400 })
      }

      const { data: perfil, error: errPerfil } = await db
        .from('profiles')
        .select('id, nombre, cliente_id, saldo')
        .eq('id', user.uid)
        .maybeSingle()

      if (errPerfil) {
        return NextResponse.json({ error: errPerfil.message }, { status: 500 })
      }

      const saldoActual = Number(perfil?.saldo || 0)
      if (saldoActual < total) {
        return NextResponse.json(
          { error: `Saldo insuficiente. Tienes $${saldoActual.toFixed(2)} MXN y el total es $${total.toFixed(2)} MXN.`, insuficiente: true },
          { status: 400 }
        )
      }

      const nuevoSaldo = Math.round((saldoActual - total) * 100) / 100
      const { error: errUpd } = await db
        .from('profiles')
        .update({ saldo: nuevoSaldo })
        .eq('id', user.uid)

      if (errUpd) {
        return NextResponse.json({ error: `No se pudo descontar el saldo: ${errUpd.message}` }, { status: 500 })
      }

      // Crear pedidos en pedidos_servicio y registrar pago en pagos
      const pedidos = itemsValidados.map((i) => ({
        usuario_id: user.uid,
        cliente_nombre: perfil?.nombre || user.email || 'Cliente',
        cliente_handle: perfil?.cliente_id || null,
        servicio: i.cantidad > 1 ? `${i.nombre} (x${i.cantidad})` : i.nombre,
        precio: Math.round(i.precio * i.cantidad * 100) / 100,
      }))

      await db.from('pedidos_servicio').insert(pedidos)

      await db.from('pagos').insert([
        {
          cliente_nombre: perfil?.nombre || user.email || 'Cliente',
          servicio: itemsValidados.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ').slice(0, 120),
          monto: total,
          dias: 30,
          nota: 'Compra en Tienda con saldo de billetera',
        },
      ])

      await avisarAdminsTodo({
        titulo: 'Compra en Tienda pagada con saldo 🛒',
        cuerpo: `${perfil?.nombre || user.email} · ${itemsValidados.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')} · $${total.toFixed(2)} MXN`,
        url: '/admin/centro',
      })

      return NextResponse.json({ ok: true, nuevoSaldo, total })
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
