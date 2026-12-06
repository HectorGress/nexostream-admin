import { NextResponse } from 'next/server'
import { sb, configurarWebPush, enviarA, verificarToken } from '@/lib/pushServer'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { avisarAdmins, esc, telegramConfigurado } from '@/lib/telegram'
import { notificarSolicitud } from '@/lib/telegramLogic'

export const runtime = 'nodejs'

// Lo que un cliente puede avisarle a los administradores (textos fijos, no se pueden inventar)
const EVENTOS: Record<string, { titulo: string; url: string; emoji: string }> = {
  solicitud: { titulo: 'Nueva solicitud de renovación', url: '/admin/centro', emoji: '🧾' },
  reporte: { titulo: 'Nuevo reporte de soporte', url: '/admin/dashboard', emoji: '🆘' },
  mensaje: { titulo: 'Nuevo mensaje de un cliente', url: '/admin/dashboard', emoji: '💬' },
  pedido: { titulo: 'Un cliente pidió un servicio', url: '/admin/centro', emoji: '🛒' },
}

const rutaSegura = (u: unknown, defecto: string) => {
  const s = String(u || '')
  return s.startsWith('/') && !s.startsWith('//') ? s : defecto
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const usuario = await verificarToken(String(body?.idToken || ''))
    if (!usuario) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    // Cliente -> administradores (notificación del celular + Telegram)
    if (body.modo === 'admins') {
      const ev = EVENTOS[String(body.evento)]
      if (!ev) return NextResponse.json({ error: 'Evento no válido' }, { status: 400 })
      const detalle = String(body.detalle || '').slice(0, 100)

      let r = { enviados: 0, fallidos: 0 }
      try {
        configurarWebPush()
        const { data: subs } = await sb().from('push_suscripciones').select('*').eq('rol', 'admin')
        r = await enviarA(subs || [], { title: ev.titulo, body: detalle, url: ev.url })
      } catch (e) {
        console.error('Push:', e)
      }

      let telegram = 0
      if (telegramConfigurado()) {
        try {
          const refId = Number(body.refId)
          let listo = false
          if (body.evento === 'solicitud' && refId) {
            // Solo si la solicitud es de quien la está avisando
            const { data: sol } = await sbAdmin().from('solicitudes_renovacion').select('usuario_id').eq('id', refId).maybeSingle()
            if (sol && sol.usuario_id === usuario.uid) { telegram = await notificarSolicitud(refId); listo = true }
          }
          if (!listo) telegram = await avisarAdmins(`${ev.emoji} <b>${esc(ev.titulo)}</b>\n${esc(detalle)}`)
        } catch (e) {
          console.error('Telegram:', e)
        }
      }
      return NextResponse.json({ ...r, telegram })
    }

    // Administrador -> un cliente
    if (body.modo === 'usuario') {
      configurarWebPush()
      const { data: perfil } = await sb().from('profiles').select('rol').eq('id', usuario.uid).maybeSingle()
      if (perfil?.rol !== 'admin') return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })

      const uid = String(body.uid || '')
      if (!uid) return NextResponse.json({ error: 'Falta el destinatario' }, { status: 400 })

      const { data: subs } = await sb().from('push_suscripciones').select('*').eq('usuario_id', uid)
      const r = await enviarA(subs || [], {
        title: String(body.titulo || 'Aviso').slice(0, 80),
        body: String(body.cuerpo || '').slice(0, 140),
        url: rutaSegura(body.url, '/cliente/dashboard'),
      })
      return NextResponse.json(r)
    }

    return NextResponse.json({ error: 'Modo no válido' }, { status: 400 })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 })
  }
}
