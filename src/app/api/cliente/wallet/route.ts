import { NextResponse } from 'next/server'
import { verificarToken, sb, configurarWebPush, enviarA } from '@/lib/pushServer'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { avisarAdminsTodo } from '@/lib/avisos'
import { notificarRecargaTelegram, avisarCliente } from '@/lib/telegramLogic'
import { claveServicio } from '@/lib/configPublico'
import { esCombo, parsearCombo } from '@/lib/catalogoHelpers'
import { perfilesPorDefecto, siguientePerfilLibre, sumarDiasISO } from '@/lib/extras'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function diasPorServicio(nombre: string, descripcion?: string | null): number {
  const fuente = `${nombre} ${descripcion || ''}`
  if (/12\s*m(?:eses)?\b|anual/i.test(fuente)) return 365
  if (/6\s*m(?:eses)?\b/i.test(fuente)) return 180
  if (/3\s*m(?:eses)?\b/i.test(fuente)) return 90
  return 30
}

export async function GET(req: Request) {
  try {
    const auth = req.headers.get('authorization') || ''
    const idToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    const user = await verificarToken(idToken)
    if (!user) {
      return NextResponse.json({ error: 'Tu sesión no es válida.' }, { status: 401 })
    }

    const db = sbAdmin()
    const [perfRes, pendRes] = await Promise.all([
      db.from('profiles').select('id, saldo').eq('id', user.uid).maybeSingle(),
      db
        .from('pedidos_servicio')
        .select('id, servicio, precio, estado, created_at')
        .eq('usuario_id', user.uid)
        .eq('estado', 'pendiente_stock')
        .order('created_at', { ascending: true }),
    ])

    if (perfRes.error) {
      return NextResponse.json({ error: perfRes.error.message }, { status: 500 })
    }

    return NextResponse.json(
      {
        ok: true,
        id: user.uid,
        saldo: Number(perfRes.data?.saldo || 0),
        pendientesStock: pendRes.data || [],
      },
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
        .select('id, nombre, precio, activo, categoria, descripcion')
        .eq('activo', true)

      const porId = new Map<number, { nombre: string; precio: number; categoria?: string | null; descripcion?: string | null }>()
      ;(catalogo || []).forEach((s: any) => {
        porId.set(Number(s.id), {
          nombre: String(s.nombre),
          precio: Number(s.precio) || 0,
          categoria: s.categoria ?? null,
          descripcion: s.descripcion ?? null,
        })
      })

      const itemsValidados: {
        nombre: string
        precio: number
        cantidad: number
        categoria?: string | null
        descripcion?: string | null
      }[] = []
      let total = 0

      for (const it of itemsRaw) {
        const cantidad = Math.max(1, Math.min(20, Math.floor(Number(it.cantidad) || 1)))
        const cat = it.id != null ? porId.get(Number(it.id)) : null
        const nombre = cat ? cat.nombre : String(it.nombre || '').trim()
        const precio = cat ? cat.precio : Number(it.precio)
        if (!nombre || isNaN(precio) || precio <= 0) continue
        itemsValidados.push({
          nombre,
          precio,
          cantidad,
          categoria: cat?.categoria ?? null,
          descripcion: cat?.descripcion ?? null,
        })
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
      const { data: cobrado, error: errUpd } = await db
        .from('profiles')
        .update({ saldo: nuevoSaldo })
        .eq('id', user.uid)
        .gte('saldo', total)
        .select('saldo')
        .maybeSingle()

      if (errUpd) {
        return NextResponse.json({ error: `No se pudo descontar el saldo: ${errUpd.message}` }, { status: 500 })
      }
      if (!cobrado) {
        return NextResponse.json(
          { error: 'Tu saldo cambió durante la operación. Intenta de nuevo.', insuficiente: true },
          { status: 409 }
        )
      }

      const nombreCliente = perfil?.nombre || user.email || 'Cliente'
      const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })

      // Expande combos o cantidades en unidades individuales a asignar
      const unidades: { servicio: string; precio: number; dias: number }[] = []
      for (const item of itemsValidados) {
        const dias = diasPorServicio(item.nombre, item.descripcion)
        if (esCombo({ categoria: item.categoria })) {
          const plats = parsearCombo(item.descripcion).plataformas
          if (plats.length > 0) {
            const precioUnit = Math.round((item.precio / plats.length) * 100) / 100
            for (let q = 0; q < item.cantidad; q++) {
              for (const p of plats) {
                unidades.push({ servicio: p, precio: precioUnit, dias })
              }
            }
            continue
          }
        }
        for (let q = 0; q < item.cantidad; q++) {
          unidades.push({ servicio: item.nombre, precio: item.precio, dias })
        }
      }

      // Consulta inventario actual de cuentas madre y perfiles ya asignados
      const [mRes, cRes] = await Promise.all([
        db
          .from('cuentas_madre')
          .select('id, servicio, correo, contrasena, fecha_vencimiento, max_perfiles')
          .order('fecha_vencimiento', { ascending: false }),
        db.from('cuentas_clientes').select('id, cuenta_madre_id, perfil_asignado'),
      ])

      const madres = (mRes.data || []) as any[]
      const usadosPorMadre: Record<string, string[]> = {}
      const conteoPorMadre: Record<string, number> = {}
      ;(cRes.data || []).forEach((c: any) => {
        if (c.cuenta_madre_id == null || c.cuenta_madre_id === '') return
        const k = String(c.cuenta_madre_id)
        conteoPorMadre[k] = (conteoPorMadre[k] || 0) + 1
        if (!usadosPorMadre[k]) usadosPorMadre[k] = []
        if (c.perfil_asignado) usadosPorMadre[k].push(String(c.perfil_asignado))
      })

      const entregadas: { servicio: string; correo: string; perfil: string; vence: string }[] = []
      const pendientes: { servicio: string; precio: number }[] = []

      for (const u of unidades) {
        const claveBuscada = claveServicio(u.servicio)
        const candidatas = madres
          .filter((m) => {
            const activa = !m.fecha_vencimiento || m.fecha_vencimiento >= hoy
            if (!activa) return false
            const claveMadre = claveServicio(m.servicio)
            const coincide = claveBuscada
              ? claveMadre === claveBuscada
              : String(m.servicio || '').trim().toLowerCase() === u.servicio.trim().toLowerCase()
            if (!coincide) return false
            const max = Number(m.max_perfiles) || perfilesPorDefecto(m.servicio)
            return (conteoPorMadre[String(m.id)] || 0) < max
          })
          .sort((a, b) => String(b.fecha_vencimiento || '').localeCompare(String(a.fecha_vencimiento || '')))

        let asignada = false
        for (const madre of candidatas) {
          const mid = String(madre.id)
          const max = Number(madre.max_perfiles) || perfilesPorDefecto(madre.servicio)
          // Verificación en BD en tiempo real antes de insertar para evitar sobreventa
          const { count: ocupadosAhora } = await db
            .from('cuentas_clientes')
            .select('id', { count: 'exact', head: true })
            .eq('cuenta_madre_id', madre.id)

          if ((ocupadosAhora || 0) >= max) {
            conteoPorMadre[mid] = ocupadosAhora || max
            continue
          }

          const usados = usadosPorMadre[mid] || []
          const perfilNombre = siguientePerfilLibre(usados)
          const vence = sumarDiasISO(hoy, u.dias)

          const fila = {
            nombre_completo: nombreCliente,
            servicio: u.servicio,
            perfil_asignado: perfilNombre,
            pin_perfil: '',
            correo_cuenta: madre.correo,
            contrasena_cuenta: madre.contrasena,
            fecha_adquisicion: hoy,
            fecha_vencimiento: vence,
            cuenta_madre_id: madre.id,
            precio_suscripcion: u.precio,
            usuario_id: user.uid,
            entregado_at: new Date().toISOString(),
          }

          const { error: errIns } = await db.from('cuentas_clientes').insert([fila])
          if (!errIns) {
            conteoPorMadre[mid] = (ocupadosAhora || 0) + 1
            usadosPorMadre[mid] = [...usados, perfilNombre]
            entregadas.push({
              servicio: u.servicio,
              correo: madre.correo,
              perfil: perfilNombre,
              vence,
            })
            asignada = true
            break
          }
        }

        if (!asignada) {
          pendientes.push({ servicio: u.servicio, precio: u.precio })
        }
      }

      // Si algún producto no tuvo stock libre, se guarda como pedido pendiente_stock (FIFO)
      if (pendientes.length > 0) {
        const pedidos = pendientes.map((p) => ({
          usuario_id: user.uid,
          cliente_nombre: nombreCliente,
          cliente_handle: perfil?.cliente_id || null,
          servicio: p.servicio,
          precio: p.precio,
          estado: 'pendiente_stock',
        }))
        await db.from('pedidos_servicio').insert(pedidos)
      }

      await db.from('pagos').insert([
        {
          cliente_nombre: nombreCliente,
          servicio: itemsValidados.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ').slice(0, 120),
          monto: total,
          dias: 30,
          nota:
            entregadas.length > 0 && pendientes.length === 0
              ? 'Compra en Tienda con saldo · Entrega automática'
              : entregadas.length > 0
                ? 'Compra en Tienda con saldo · Entrega parcial automática'
                : 'Compra en Tienda con saldo · Pendiente de asignación',
        },
      ])

      const handleTxt = perfil?.cliente_id ? ` (@${perfil.cliente_id})` : ''
      const partesMsg: string[] = [`${nombreCliente}${handleTxt} · $${total.toFixed(2)} MXN`]
      if (entregadas.length > 0) {
        partesMsg.push(
          `✅ Entregado automático: ${entregadas.map((e) => `${e.servicio} → ${e.correo} (${e.perfil})`).join(', ')}`
        )
      }
      if (pendientes.length > 0) {
        partesMsg.push(
          `⏳ Pendiente por falta de stock: ${pendientes.map((p) => p.servicio).join(', ')}`
        )
      }

      await avisarAdminsTodo({
        titulo:
          pendientes.length === 0
            ? 'Compra en Tienda · Entrega automática ✅'
            : entregadas.length > 0
              ? 'Compra en Tienda · Entrega parcial ⚠️'
              : 'Compra en Tienda · Pendiente por stock ⏳',
        cuerpo: partesMsg.join('\n'),
        url: pendientes.length > 0 ? '/admin/centro' : '/admin/dashboard',
      })

      if (entregadas.length > 0) {
        const lista = entregadas.map((e) => `${e.servicio} (${e.perfil})`).join(', ')
        const msgCliente =
          pendientes.length === 0
            ? `Ya puedes ver tus datos de acceso en Mis cuentas: ${lista}.`
            : `Entregado en Mis cuentas: ${lista}. Pendiente de asignación: ${pendientes.map((p) => p.servicio).join(', ')}.`
        await avisarCliente(user.uid, '¡Tu cuenta ya está lista! 🎉', msgCliente, '/cliente/dashboard')
      } else {
        await avisarCliente(
          user.uid,
          'Compra recibida ⏳',
          `Recibimos tu pago por ${pendientes.map((p) => p.servicio).join(', ')}. En breve te asignamos tu acceso.`,
          '/cliente/dashboard'
        )
      }

      return NextResponse.json({
        ok: true,
        nuevoSaldo: Number(cobrado.saldo ?? nuevoSaldo),
        total,
        entregadas,
        pendientes,
      })
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
