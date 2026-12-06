import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { adminDesdeToken } from '@/lib/apiAdmin'
import { tg, chatsAdmin, avisarAdmins } from '@/lib/telegram'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Acciones del panel /admin/telegram (solo administradores)
export async function POST(req: Request) {
  try {
    const body = await req.json()
    const admin = await adminDesdeToken(body?.idToken)
    if (!admin) return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })

    const token = process.env.TELEGRAM_BOT_TOKEN
    const secreto = process.env.TELEGRAM_WEBHOOK_SECRET
    const db = sbAdmin()

    if (body.accion === 'estado') {
      const out: any = { tokenOk: !!token, secretOk: !!secreto, bot: null, webhook: null, vinculados: [] }
      if (token) {
        const me = await tg('getMe', {})
        if (me.ok) out.bot = { username: me.result.username, nombre: me.result.first_name }
        else out.errorToken = me.description
        const wh = await tg('getWebhookInfo', {})
        if (wh.ok) out.webhook = { url: wh.result.url || '', pendientes: wh.result.pending_update_count || 0, error: wh.result.last_error_message || '' }
      }
      const { data } = await db.from('telegram_admins').select('chat_id, nombre, email, created_at').order('created_at')
      out.vinculados = data || []
      return NextResponse.json(out)
    }

    if (!token || !secreto) {
      return NextResponse.json({ error: 'Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_WEBHOOK_SECRET en las variables de entorno.' }, { status: 400 })
    }

    if (body.accion === 'configurar') {
      const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || ''
      if (!host || /localhost|127\.0\.0\.1|^192\.168\.|^10\./.test(host)) {
        return NextResponse.json({ error: 'Telegram necesita una dirección pública. Haz este paso desde tu página publicada (https), no desde localhost.' }, { status: 400 })
      }
      const r = await tg('setWebhook', {
        url: `https://${host}/api/telegram`,
        secret_token: secreto,
        allowed_updates: ['message', 'callback_query'],
        drop_pending_updates: true,
      })
      if (!r.ok) return NextResponse.json({ error: r.description || 'Telegram no aceptó el webhook.' }, { status: 400 })
      return NextResponse.json({ ok: true })
    }

    if (body.accion === 'vincular') {
      const me = await tg('getMe', {})
      if (!me.ok) return NextResponse.json({ error: me.description || 'El token del bot no es válido.' }, { status: 400 })
      await db.from('telegram_codigos').delete().lt('expira', new Date().toISOString())
      const codigo = randomBytes(12).toString('hex')
      await db.from('telegram_codigos').insert([{
        codigo, firebase_uid: admin.uid, email: admin.email || null,
        expira: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      }])
      return NextResponse.json({ enlace: `https://t.me/${me.result.username}?start=${codigo}` })
    }

    if (body.accion === 'probar') {
      const n = await avisarAdmins('🔔 Prueba desde el panel: si ves esto, los avisos de Telegram funcionan.')
      const total = (await chatsAdmin()).length
      return NextResponse.json({ enviados: n, total })
    }

    if (body.accion === 'notificar') {
      const texto = String(body.mensaje || '').trim()
      if (!texto) return NextResponse.json({ error: 'Mensaje vacío.' }, { status: 400 })
      const n = await avisarAdmins(texto.slice(0, 3500))
      const total = (await chatsAdmin()).length
      return NextResponse.json({ enviados: n, total })
    }

    if (body.accion === 'desvincular') {
      await db.from('telegram_admins').delete().eq('chat_id', Number(body.chat_id))
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 })
  }
}
