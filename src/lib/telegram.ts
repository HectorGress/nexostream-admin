// Solo servidor. Envío de mensajes por el bot de Telegram.
import { sbAdmin } from '@/lib/supabaseAdmin'

export const telegramConfigurado = () => !!process.env.TELEGRAM_BOT_TOKEN

export const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export async function tg(metodo: string, cuerpo: Record<string, unknown>) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${metodo}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
  const j = await r.json().catch(() => ({}))
  return j as { ok: boolean; result?: any; description?: string }
}

export async function chatsAdmin(): Promise<{ chat_id: number; nombre: string | null }[]> {
  const { data } = await sbAdmin().from('telegram_admins').select('chat_id, nombre')
  return (data as any[]) || []
}

// Si Telegram dice que el chat ya no existe o bloqueó el bot, se quita de la lista
async function limpiarSiMuerto(chatId: number, descripcion?: string) {
  if (descripcion && /blocked|chat not found|deactivated|kicked/i.test(descripcion)) {
    await sbAdmin().from('telegram_admins').delete().eq('chat_id', chatId)
  }
}

export async function mensaje(chatId: number, texto: string, extra: Record<string, unknown> = {}) {
  const r = await tg('sendMessage', {
    chat_id: chatId, text: texto.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true, ...extra,
  })
  if (!r.ok) await limpiarSiMuerto(chatId, r.description)
  return r
}

// Mensaje para todos los administradores vinculados. Devuelve a cuántos llegó.
export async function avisarAdmins(texto: string, extra: Record<string, unknown> = {}) {
  if (!telegramConfigurado()) return 0
  const chats = await chatsAdmin()
  let n = 0
  await Promise.all(chats.map(async (c) => { if ((await mensaje(c.chat_id, texto, extra)).ok) n++ }))
  return n
}

export async function foto(chatId: number, url: string, pie: string, extra: Record<string, unknown> = {}) {
  const r = await tg('sendPhoto', { chat_id: chatId, photo: url, caption: pie.slice(0, 1000), parse_mode: 'HTML', ...extra })
  if (!r.ok) {
    await limpiarSiMuerto(chatId, r.description)
    // Si Telegram no pudo traer la imagen, se manda el texto con el enlace
    return mensaje(chatId, `${pie}\n\n<a href="${esc(url)}">Ver comprobante</a>`, extra)
  }
  return r
}
