// Solo servidor. Avisa a los administradores por notificación del celular y por Telegram.
import { sb, configurarWebPush, enviarA } from '@/lib/pushServer'
import { avisarAdmins, esc } from '@/lib/telegram'

export async function avisarAdminsTodo(o: { titulo: string; cuerpo: string; url?: string; html?: string }) {
  let web = 0
  let telegram = 0
  try {
    configurarWebPush()
    const { data: subs } = await sb().from('push_suscripciones').select('*').eq('rol', 'admin')
    web = (await enviarA(subs || [], { title: o.titulo, body: o.cuerpo, url: o.url })).enviados
  } catch (e) {
    console.error('Aviso web:', e)
  }
  try {
    telegram = await avisarAdmins(o.html || `<b>${esc(o.titulo)}</b>\n${esc(o.cuerpo)}`)
  } catch (e) {
    console.error('Aviso Telegram:', e)
  }
  return { web, telegram }
}
