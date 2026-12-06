import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabaseAdmin'
import { avisarAdminsTodo } from '@/lib/avisos'
import { esc } from '@/lib/telegram'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Límite sencillo por dirección (se reinicia si el servidor se reinicia)
const intentos = new Map<string, number[]>()

export async function POST(req: Request) {
  try {
    const ip = (req.headers.get('x-forwarded-for') || 'x').split(',')[0].trim()
    const ahora = Date.now()
    const recientes = (intentos.get(ip) || []).filter((t) => ahora - t < 3600_000)
    if (recientes.length >= 4) {
      return NextResponse.json({ error: 'Demasiados intentos. Prueba de nuevo más tarde o escríbenos por WhatsApp.' }, { status: 429 })
    }

    const body = await req.json()
    if (body?.web) return NextResponse.json({ ok: true }) // campo trampa para bots

    const nombre = String(body?.nombre || '').trim().slice(0, 60)
    const telefono = String(body?.telefono || '').replace(/\D/g, '').slice(0, 15)
    const servicio = String(body?.servicio || '').trim().slice(0, 60)
    if (nombre.length < 2) return NextResponse.json({ error: 'Escribe tu nombre.' }, { status: 400 })
    if (telefono.length < 10) return NextResponse.json({ error: 'Escribe tu WhatsApp a 10 dígitos.' }, { status: 400 })

    recientes.push(ahora)
    intentos.set(ip, recientes)

    const { error } = await sbAdmin().from('interesados').insert([{ nombre, telefono, servicio: servicio || null }])
    if (error) throw new Error(error.message)

    await avisarAdminsTodo({
      titulo: 'Nuevo interesado',
      cuerpo: `${nombre} · ${servicio || 'sin servicio'}`,
      url: '/admin/centro',
      html: `🙋 <b>Nuevo interesado</b>\n${esc(nombre)} · ${esc(servicio || 'sin servicio')}\n📱 ${esc(telefono)}`,
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Interesado:', e)
    return NextResponse.json({ error: 'No pudimos guardar tus datos. Escríbenos por WhatsApp.' }, { status: 500 })
  }
}
