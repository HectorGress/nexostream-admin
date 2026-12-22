// Solo servidor. Lo que el bot sabe hacer: avisar de solicitudes, aprobarlas, resumir el día y buscar.
import { sbAdmin } from '@/lib/supabaseAdmin'
import { configurarWebPush, enviarA } from '@/lib/pushServer'
import { esc, chatsAdmin, mensaje, foto } from '@/lib/telegram'
import { sumarMesesISO } from '@/lib/utilidades'

const aUTC = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
export const hoyMexico = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })
export const diasEntreISO = (a: string, b: string) => Math.round((aUTC(b) - aUTC(a)) / 86400000)
export const sumarDiasISO = (iso: string, d: number) => new Date(aUTC(iso) + d * 86400000).toISOString().slice(0, 10)
const fmt = (iso?: string | null) => (iso ? iso.split('-').reverse().join('/') : '—')
const dinero = (n: unknown) => '$' + Number(n || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 })

/* ───────── Solicitudes de renovación ───────── */

export function textoSolicitud(s: any) {
  return (
    `🧾 <b>Solicitud de renovación</b>\n` +
    `<b>${esc(s.cliente_nombre || 'Cliente')}</b>${s.cliente_handle ? ` (@${esc(s.cliente_handle)})` : ''}\n` +
    `${esc(s.servicio || '')} · ${s.meses} ${s.meses === 1 ? 'mes' : 'meses'} · ${dinero(s.monto)}` +
    (s.nota ? `\n“${esc(s.nota)}”` : '')
  )
}

export const tecladoSolicitud = (id: number) => ({
  inline_keyboard: [[{ text: '✅ Aprobar', callback_data: `ap:${id}` }, { text: '❌ Rechazar', callback_data: `re:${id}` }]],
})

async function enviarSolicitud(chatId: number, s: any) {
  const pie = textoSolicitud(s)
  const extra = { reply_markup: tecladoSolicitud(s.id) }
  if (s.comprobante_url) return foto(chatId, s.comprobante_url, pie, extra)
  return mensaje(chatId, pie, extra)
}

// Aviso a todos los administradores: foto del comprobante y botones para aprobar o rechazar
export async function notificarSolicitud(id: number) {
  const { data: s } = await sbAdmin().from('solicitudes_renovacion').select('*').eq('id', id).maybeSingle()
  if (!s || s.estado !== 'pendiente') return 0
  const chats = await chatsAdmin()
  await Promise.all(chats.map((c) => enviarSolicitud(c.chat_id, s)))
  return chats.length
}

export async function pendientesPara(chatId: number) {
  const { data } = await sbAdmin()
    .from('solicitudes_renovacion').select('*').eq('estado', 'pendiente').order('created_at', { ascending: true }).limit(5)
  if (!data || data.length === 0) {
    await mensaje(chatId, '✅ No hay solicitudes pendientes.')
    return
  }
  for (const s of data) await enviarSolicitud(chatId, s)
}

export async function avisarCliente(uid: string, titulo: string, cuerpo: string, url = '/cliente/dashboard') {
  try {
    configurarWebPush()
    const { data: subs } = await sbAdmin().from('push_suscripciones').select('*').eq('usuario_id', uid)
    await enviarA(subs || [], { title: titulo, body: cuerpo, url })
  } catch (e) {
    console.error('Aviso al cliente:', e)
  }
}

export async function aprobarSolicitud(id: number, quien: string): Promise<{ ok: boolean; texto: string }> {
  const db = sbAdmin()
  // Se "toma" la solicitud primero: si otro administrador ya la atendió, aquí se detiene
  const { data: s } = await db
    .from('solicitudes_renovacion')
    .update({ estado: 'aprobada', revisado_por: quien, revisado_at: new Date().toISOString() })
    .eq('id', id).eq('estado', 'pendiente').select('*').maybeSingle()
  if (!s) {
    const { data: actual } = await db.from('solicitudes_renovacion').select('estado, revisado_por').eq('id', id).maybeSingle()
    return { ok: false, texto: actual ? `Esa solicitud ya estaba ${actual.estado}${actual.revisado_por ? ` (${actual.revisado_por})` : ''}.` : 'No encontré la solicitud.' }
  }

  const volver = () => db.from('solicitudes_renovacion').update({ estado: 'pendiente', revisado_por: null, revisado_at: null }).eq('id', id)

  const { data: cta } = await db.from('cuentas_clientes').select('id, nombre_completo, servicio, fecha_vencimiento').eq('id', s.cuenta_id).maybeSingle()
  if (!cta) { await volver(); return { ok: false, texto: 'La cuenta de esa solicitud ya no existe.' } }

  const hoy = hoyMexico()
  const vigente = !!cta.fecha_vencimiento && cta.fecha_vencimiento >= hoy
  const base: string = vigente ? cta.fecha_vencimiento : hoy
  const nuevo = sumarMesesISO(base, s.meses)

  const { error } = await db.from('cuentas_clientes').update({ fecha_vencimiento: nuevo }).eq('id', cta.id)
  if (error) { await volver(); return { ok: false, texto: `No se pudo renovar: ${error.message}` } }

  await db.from('pagos').insert([{
    cliente_id: cta.id,
    cliente_nombre: cta.nombre_completo || s.cliente_nombre || 'Sin nombre',
    servicio: s.servicio,
    monto: Number(s.monto) || 0,
    dias: diasEntreISO(base, nuevo),
    nuevo_vencimiento: nuevo,
    nota: `Renovación por comprobante (${s.meses} ${s.meses === 1 ? 'mes' : 'meses'})`,
    admin_email: quien,
  }])
  await db.from('bitacora').insert([{
    admin_email: quien,
    accion: 'renovar',
    entidad: 'cliente',
    detalle: `${cta.nombre_completo || s.cliente_nombre} (${s.servicio}) +${s.meses} mes(es), vence ${fmt(nuevo)} · ${dinero(s.monto)} · aprobado desde Telegram`,
  }])
  await avisarCliente(s.usuario_id, 'Renovación aprobada ✅', `Tu ${s.servicio || 'cuenta'} ahora vence el ${fmt(nuevo)}.`)

  return { ok: true, texto: `✅ Aprobada por ${esc(quien)}: ${esc(cta.nombre_completo || s.cliente_nombre)} (${esc(s.servicio)}) ahora vence el ${fmt(nuevo)}.` }
}

export async function rechazarSolicitud(id: number, quien: string): Promise<{ ok: boolean; texto: string }> {
  const db = sbAdmin()
  const motivo = 'No pudimos validar tu pago. Revisa tu comprobante y vuelve a intentarlo.'
  const { data: s } = await db
    .from('solicitudes_renovacion')
    .update({ estado: 'rechazada', motivo, revisado_por: quien, revisado_at: new Date().toISOString() })
    .eq('id', id).eq('estado', 'pendiente').select('*').maybeSingle()
  if (!s) {
    const { data: actual } = await db.from('solicitudes_renovacion').select('estado, revisado_por').eq('id', id).maybeSingle()
    return { ok: false, texto: actual ? `Esa solicitud ya estaba ${actual.estado}${actual.revisado_por ? ` (${actual.revisado_por})` : ''}.` : 'No encontré la solicitud.' }
  }
  await db.from('bitacora').insert([{
    admin_email: quien, accion: 'editar', entidad: 'cliente',
    detalle: `Rechazó la solicitud de ${s.cliente_nombre || 'cliente'} (${s.servicio}) desde Telegram`,
  }])
  await avisarCliente(s.usuario_id, 'No pudimos validar tu pago', motivo)
  return { ok: true, texto: `❌ Rechazada por ${esc(quien)}: ${esc(s.cliente_nombre || 'cliente')} (${esc(s.servicio)}).` }
}

/* ───────── Resumen del día y búsqueda ───────── */

const lista = (arr: any[], max = 8) => {
  const t = arr.slice(0, max).map((c) => `${esc(c.nombre_completo || 'Sin nombre')} — ${esc(c.servicio || '')}${c.perfil_asignado ? ' ' + esc(c.perfil_asignado) : ''}`)
  return t.join('; ') + (arr.length > max ? `; +${arr.length - max} más` : '')
}

export async function textoVencimientos(): Promise<{ texto: string; hay: boolean }> {
  const db = sbAdmin()
  const hoy = hoyMexico()
  const { data } = await db
    .from('cuentas_clientes')
    .select('nombre_completo, servicio, perfil_asignado, fecha_vencimiento')
    .gte('fecha_vencimiento', sumarDiasISO(hoy, -1))
    .lte('fecha_vencimiento', sumarDiasISO(hoy, 3))
  const c = (data || []).map((x: any) => ({ ...x, dias: diasEntreISO(hoy, x.fecha_vencimiento) }))
  const grupo = (f: (d: number) => boolean) => c.filter((x: any) => f(x.dias))
  const ayer = grupo((d) => d === -1)
  const hoyL = grupo((d) => d === 0)
  const manana = grupo((d) => d === 1)
  const prox = grupo((d) => d >= 2)

  const partes: string[] = []
  if (hoyL.length) partes.push(`⏰ <b>Vencen hoy (${hoyL.length})</b>\n${lista(hoyL)}`)
  if (manana.length) partes.push(`🔜 <b>Mañana (${manana.length})</b>\n${lista(manana)}`)
  if (prox.length) partes.push(`📆 <b>En 2–3 días (${prox.length})</b>\n${lista(prox)}`)
  if (ayer.length) partes.push(`⚠️ <b>Vencieron ayer (${ayer.length})</b>\n${lista(ayer)}`)
  return { texto: partes.join('\n\n'), hay: partes.length > 0 }
}

export async function resumenHoy(): Promise<string> {
  const db = sbAdmin()
  const [venc, sol, rep, ped, int] = await Promise.all([
    textoVencimientos(),
    db.from('solicitudes_renovacion').select('id', { count: 'exact', head: true }).eq('estado', 'pendiente'),
    db.from('reportes').select('id', { count: 'exact', head: true }).eq('atendido', false),
    db.from('pedidos_servicio').select('id', { count: 'exact', head: true }).eq('estado', 'nuevo'),
    db.from('interesados').select('id', { count: 'exact', head: true }).eq('estado', 'nuevo'),
  ])
  const fecha = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Mexico_City' })
  return (
    `📅 <b>${esc(fecha)}</b>\n\n` +
    (venc.hay ? venc.texto + '\n\n' : 'No vence nada en los próximos 3 días 🎉\n\n') +
    `🧾 Solicitudes: <b>${sol.count || 0}</b> · 🆘 Reportes: <b>${rep.count || 0}</b>\n` +
    `🛒 Pedidos: <b>${ped.count || 0}</b> · 🙋 Interesados: <b>${int.count || 0}</b>`
  )
}

export async function buscarTexto(q: string): Promise<string> {
  const limpio = q.replace(/[,()%*\\]/g, ' ').trim()
  if (limpio.length < 2) return 'Escribe al menos 2 letras. Ejemplo: /buscar paula'
  const db = sbAdmin()
  const hoy = hoyMexico()
  const [cli, mad] = await Promise.all([
    db.from('cuentas_clientes').select('nombre_completo, servicio, perfil_asignado, correo_cuenta, fecha_vencimiento')
      .or(`nombre_completo.ilike.%${limpio}%,correo_cuenta.ilike.%${limpio}%`).limit(6),
    db.from('cuentas_madre').select('servicio, correo, proveedor, fecha_vencimiento')
      .or(`correo.ilike.%${limpio}%,proveedor.ilike.%${limpio}%`).limit(3),
  ])
  const lineas: string[] = []
  for (const c of cli.data || []) {
    const d = diasEntreISO(hoy, c.fecha_vencimiento)
    const estado = d < 0 ? `venció hace ${-d} d` : d === 0 ? 'vence hoy' : `vence en ${d} d`
    lineas.push(`👤 <b>${esc(c.nombre_completo)}</b> · ${esc(c.servicio)} ${esc(c.perfil_asignado || '')}\n    ${esc(c.correo_cuenta || '')} · ${fmt(c.fecha_vencimiento)} (${estado})`)
  }
  for (const m of mad.data || []) {
    lineas.push(`🗄️ <b>${esc(m.correo)}</b> · ${esc(m.servicio)} · ${esc(m.proveedor || '')}\n    vence ${fmt(m.fecha_vencimiento)}`)
  }
  return lineas.length ? lineas.join('\n\n') : `No encontré nada con “${esc(limpio)}”.`
}

/* ───────── Recargas de saldo por transferencia ───────── */

export function textoRecarga(r: any) {
  return (
    `💳 <b>Nueva recarga de saldo por transferencia</b>\n\n` +
    `👤 <b>Cliente:</b> ${esc(r.cliente_nombre || 'Cliente')}${r.cliente_handle ? ` (@${esc(r.cliente_handle)})` : ''}\n` +
    `💵 <b>Monto:</b> ${dinero(r.monto)} MXN\n` +
    `🏦 <b>Titular del pago:</b> ${esc(r.titular_pago || 'N/A')}\n` +
    `🆔 <b>ID recarga:</b> #${r.id}`
  )
}

export const tecladoRecarga = (id: number) => ({
  inline_keyboard: [
    [
      { text: '✅ Aprobar recarga', callback_data: `aprobar_recarga:${id}` },
      { text: '❌ Rechazar', callback_data: `rechazar_recarga:${id}` },
    ],
  ],
})

export async function notificarRecargaTelegram(r: any) {
  if (!r?.id) return 0
  const chats = await chatsAdmin()
  if (chats.length === 0) return 0
  const txt = textoRecarga(r)
  const extra = { reply_markup: tecladoRecarga(r.id) }
  let enviados = 0
  await Promise.all(
    chats.map(async (c) => {
      if ((await mensaje(c.chat_id, txt, extra)).ok) enviados++
    })
  )
  return enviados
}

export async function resolverRecargaTelegram(
  id: number,
  estado: 'aprobada' | 'rechazada',
  quien: string
): Promise<{ ok: boolean; texto: string }> {
  const db = sbAdmin()

  // Toma atómicamente la recarga pendiente para evitar doble acreditación
  const { data: rec } = await db
    .from('recargas_saldo')
    .update({
      estado,
      admin_email: quien,
      resuelto_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('estado', 'pendiente')
    .select('*')
    .maybeSingle()

  if (!rec) {
    const { data: actual } = await db
      .from('recargas_saldo')
      .select('estado, admin_email')
      .eq('id', id)
      .maybeSingle()
    return {
      ok: false,
      texto: actual
        ? `Esta recarga (#${id}) ya estaba ${actual.estado}${actual.admin_email ? ` (${actual.admin_email})` : ''}.`
        : `No encontré la recarga #${id}.`,
    }
  }

  if (estado === 'aprobada') {
    const { data: perfil } = await db
      .from('profiles')
      .select('saldo')
      .eq('id', rec.usuario_id)
      .maybeSingle()

    const saldoActual = Number(perfil?.saldo || 0)
    const nuevoSaldo = Math.round((saldoActual + Number(rec.monto || 0)) * 100) / 100

    const { error: errSaldo } = await db
      .from('profiles')
      .update({ saldo: nuevoSaldo })
      .eq('id', rec.usuario_id)

    if (errSaldo) {
      await db
        .from('recargas_saldo')
        .update({ estado: 'pendiente', admin_email: null, resuelto_at: null })
        .eq('id', id)
      return { ok: false, texto: `Error al acreditar saldo: ${errSaldo.message}` }
    }

    await db.from('pagos').insert([
      {
        cliente_nombre: rec.cliente_nombre || 'Cliente',
        servicio: 'Recarga de saldo',
        monto: Number(rec.monto || 0),
        dias: 0,
        admin_email: quien,
        nota: `Recarga aprobada desde Telegram · Titular: ${rec.titular_pago}`,
      },
    ])

    await avisarCliente(
      rec.usuario_id,
      'Saldo acreditado ✅',
      `Se acreditaron $${Number(rec.monto).toFixed(2)} MXN a tu billetera.`
    )

    return {
      ok: true,
      texto:
        `✅ <b>Recarga #${id} APROBADA</b>\n\n` +
        `👤 ${esc(rec.cliente_nombre || 'Cliente')}${rec.cliente_handle ? ` (@${esc(rec.cliente_handle)})` : ''}\n` +
        `💵 ${dinero(rec.monto)} MXN acreditados · Nuevo saldo: ${dinero(nuevoSaldo)}\n` +
        `👮 Por: ${esc(quien)}`,
    }
  }

  await avisarCliente(
    rec.usuario_id,
    'Recarga rechazada',
    'No pudimos verificar tu transferencia. Contáctanos en soporte.'
  )

  return {
    ok: true,
    texto:
      `❌ <b>Recarga #${id} RECHAZADA</b>\n\n` +
      `👤 ${esc(rec.cliente_nombre || 'Cliente')}${rec.cliente_handle ? ` (@${esc(rec.cliente_handle)})` : ''}\n` +
      `💵 ${dinero(rec.monto)} MXN · Titular: ${esc(rec.titular_pago)}\n` +
      `👮 Por: ${esc(quien)}`,
  }
}
