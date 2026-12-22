import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { tg, mensaje, esc } from '@/lib/telegram'
import {
  aprobarSolicitud, rechazarSolicitud, pendientesPara, resumenHoy, buscarTexto, resolverRecargaTelegram,
} from '@/lib/telegramLogic'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const AYUDA =
  '🤖 <b>NexoStream</b>\n\n' +
  '/hoy — resumen del día\n' +
  '/pendientes — solicitudes de renovación por revisar\n' +
  '/buscar texto — busca un cliente o cuenta madre\n' +
  '/ayuda — este mensaje\n\n' +
  'Las solicitudes nuevas te llegan solas, con el comprobante y botones para aprobar o rechazar.'

async function manejar(update: any) {
  const db = sbAdmin()

  // Botones "Aprobar" / "Rechazar"
  if (update.callback_query) {
    const cq = update.callback_query
    const chatId = cq.message?.chat?.id
    const { data: adm } = await db.from('telegram_admins').select('nombre, email').eq('chat_id', chatId).maybeSingle()
    if (!adm) { await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'No estás vinculado.', show_alert: true }); return }

    const [accion, idTxt] = String(cq.data || '').split(':')
    const id = Number(idTxt)
    const quien = adm.email || adm.nombre || `Telegram ${chatId}`

    if (id && (accion === 'aprobar_recarga' || accion === 'rechazar_recarga')) {
      const esAprobar = accion === 'aprobar_recarga'
      await tg('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: esAprobar ? 'Aprobando recarga…' : 'Rechazando recarga…',
      })
      const r = await resolverRecargaTelegram(id, esAprobar ? 'aprobada' : 'rechazada', quien)
      if (cq.message?.message_id) {
        const editado = await tg('editMessageText', {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: r.texto,
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [] },
        })
        if (!editado.ok) {
          await tg('editMessageReplyMarkup', {
            chat_id: chatId,
            message_id: cq.message.message_id,
            reply_markup: { inline_keyboard: [] },
          })
          await mensaje(chatId, r.texto)
        }
      } else {
        await mensaje(chatId, r.texto)
      }
      return
    }

    if (!id || (accion !== 'ap' && accion !== 're')) { await tg('answerCallbackQuery', { callback_query_id: cq.id }); return }

    await tg('answerCallbackQuery', { callback_query_id: cq.id, text: accion === 'ap' ? 'Aprobando…' : 'Rechazando…' })
    const r = accion === 'ap' ? await aprobarSolicitud(id, quien) : await rechazarSolicitud(id, quien)
    if (r.ok) {
      // Quita los botones del mensaje original para que nadie los toque dos veces
      await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } })
    }
    await mensaje(chatId, r.texto)
    return
  }

  const msg = update.message
  if (!msg?.text) return
  const chatId: number = msg.chat.id
  const texto: string = msg.text.trim()
  const [cmdRaw, ...resto] = texto.split(/\s+/)
  const cmd = cmdRaw.split('@')[0].toLowerCase()
  const arg = resto.join(' ')

  // Vincular este chat con un administrador (enlace generado desde el panel)
  if (cmd === '/start' && arg) {
    const { data: cod } = await db.from('telegram_codigos').select('*').eq('codigo', arg).maybeSingle()
    if (!cod || new Date(cod.expira).getTime() < Date.now()) {
      await mensaje(chatId, 'Ese enlace ya venció. Genera uno nuevo desde el panel (Telegram → Vincular mi cuenta).')
      return
    }
    await db.from('telegram_admins').upsert([{
      chat_id: chatId,
      nombre: msg.from?.first_name || null,
      firebase_uid: cod.firebase_uid,
      email: cod.email,
    }], { onConflict: 'chat_id' })
    await db.from('telegram_codigos').delete().eq('codigo', arg)
    await mensaje(chatId, `✅ Listo, ${esc(msg.from?.first_name || 'administrador')}. Ya recibirás los avisos aquí.\n\n${AYUDA}`)
    return
  }

  const { data: adm } = await db.from('telegram_admins').select('chat_id').eq('chat_id', chatId).maybeSingle()
  if (!adm) {
    await mensaje(chatId, 'Este bot es solo para los administradores de NexoStream. Vincula tu cuenta desde el panel: Telegram → Vincular mi cuenta.')
    return
  }

  if (cmd === '/hoy') await mensaje(chatId, await resumenHoy())
  else if (cmd === '/pendientes') await pendientesPara(chatId)
  else if (cmd === '/buscar') await mensaje(chatId, await buscarTexto(arg))
  else await mensaje(chatId, AYUDA)
}

export async function POST(req: Request) {
  const secreto = process.env.TELEGRAM_WEBHOOK_SECRET
  if (!secreto || req.headers.get('x-telegram-bot-api-secret-token') !== secreto) {
    return new Response('No autorizado', { status: 401 })
  }
  try {
    await manejar(await req.json())
  } catch (e) {
    console.error('Telegram:', e)
  }
  // Siempre 200 para que Telegram no reintente el mismo mensaje
  return NextResponse.json({ ok: true })
}
