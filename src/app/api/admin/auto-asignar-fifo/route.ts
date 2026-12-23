import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { adminDesdeToken } from '@/lib/apiAdmin'
import { claveServicio } from '@/lib/configPublico'
import { perfilesPorDefecto, siguientePerfilLibre, sumarDiasISO } from '@/lib/extras'
import { avisarCliente } from '@/lib/telegramLogic'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function diasPorServicio(nombre: string): number {
  if (/12\s*m(?:eses)?\b|anual/i.test(nombre)) return 365
  if (/6\s*m(?:eses)?\b/i.test(nombre)) return 180
  if (/3\s*m(?:eses)?\b/i.test(nombre)) return 90
  return 30
}

// Busca órdenes en estado 'pendiente_stock' (FIFO: más antigua primero) y las asigna
// automáticamente cuando el admin agrega una cuenta madre o libera un perfil.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const admin = await adminDesdeToken(body?.idToken)
    if (!admin) {
      return NextResponse.json({ error: 'Solo administradores.' }, { status: 403 })
    }

    const db = sbAdmin()
    const { data: ordenes, error: errOrd } = await db
      .from('pedidos_servicio')
      .select('id, usuario_id, cliente_nombre, cliente_handle, servicio, precio, created_at')
      .eq('estado', 'pendiente_stock')
      .order('created_at', { ascending: true })

    if (errOrd) {
      return NextResponse.json({ error: errOrd.message }, { status: 500 })
    }
    if (!ordenes || ordenes.length === 0) {
      return NextResponse.json({ ok: true, asignadas: 0, detalles: [] })
    }

    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })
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

    const detalles: { pedidoId: number; cliente: string; servicio: string; correo: string; perfil: string }[] = []

    for (const ord of ordenes as any[]) {
      const claveOrd = claveServicio(ord.servicio)
      const candidatas = madres
        .filter((m) => {
          const activa = !m.fecha_vencimiento || m.fecha_vencimiento >= hoy
          if (!activa) return false
          const claveMadre = claveServicio(m.servicio)
          const coincide = claveOrd
            ? claveMadre === claveOrd
            : String(m.servicio || '').trim().toLowerCase() === String(ord.servicio || '').trim().toLowerCase()
          if (!coincide) return false
          const max = Number(m.max_perfiles) || perfilesPorDefecto(m.servicio)
          return (conteoPorMadre[String(m.id)] || 0) < max
        })
        .sort((a, b) => String(b.fecha_vencimiento || '').localeCompare(String(a.fecha_vencimiento || '')))

      for (const madre of candidatas) {
        const mid = String(madre.id)
        const max = Number(madre.max_perfiles) || perfilesPorDefecto(madre.servicio)
        const { count: ocupadosAhora } = await db
          .from('cuentas_clientes')
          .select('id', { count: 'exact', head: true })
          .eq('cuenta_madre_id', madre.id)

        if ((ocupadosAhora || 0) >= max) {
          conteoPorMadre[mid] = ocupadosAhora || max
          continue
        }

        // Toma atómicamente el pedido pendiente_stock para evitar doble asignación
        const { data: tomado } = await db
          .from('pedidos_servicio')
          .update({ estado: 'entregada' })
          .eq('id', ord.id)
          .eq('estado', 'pendiente_stock')
          .select('id')
          .maybeSingle()

        if (!tomado) break

        const usados = usadosPorMadre[mid] || []
        const perfilNombre = siguientePerfilLibre(usados)
        const dias = diasPorServicio(String(ord.servicio || ''))
        const vence = sumarDiasISO(hoy, dias)

        const { error: errIns } = await db.from('cuentas_clientes').insert([
          {
            nombre_completo: ord.cliente_nombre || 'Cliente',
            servicio: ord.servicio,
            perfil_asignado: perfilNombre,
            pin_perfil: '',
            correo_cuenta: madre.correo,
            contrasena_cuenta: madre.contrasena,
            fecha_adquisicion: hoy,
            fecha_vencimiento: vence,
            cuenta_madre_id: madre.id,
            precio_suscripcion: Number(ord.precio) || 0,
            usuario_id: ord.usuario_id || null,
            entregado_at: new Date().toISOString(),
          },
        ])

        if (errIns) {
          // Revierte estado si falló el insert
          await db.from('pedidos_servicio').update({ estado: 'pendiente_stock' }).eq('id', ord.id)
          continue
        }

        conteoPorMadre[mid] = (ocupadosAhora || 0) + 1
        usadosPorMadre[mid] = [...usados, perfilNombre]
        detalles.push({
          pedidoId: ord.id,
          cliente: ord.cliente_nombre || 'Cliente',
          servicio: ord.servicio,
          correo: madre.correo,
          perfil: perfilNombre,
        })

        if (ord.usuario_id) {
          await avisarCliente(
            ord.usuario_id,
            '¡Tu pedido ya está listo! 🎉',
            `${ord.servicio} (${perfilNombre}) ya se asignó automáticamente. Entra a Mis cuentas para ver tus datos de acceso.`,
            '/cliente/dashboard'
          )
        }
        break
      }
    }

    return NextResponse.json({ ok: true, asignadas: detalles.length, detalles })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
