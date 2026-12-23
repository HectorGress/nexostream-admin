import { NextResponse } from 'next/server'
import { createHmac } from 'crypto'
import { verificarToken } from '@/lib/pushServer'
import { sbAdmin } from '@/lib/supabaseAdmin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COOKIE_NAME = 'nexo_session'

function secretKey() {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VAPID_PRIVATE_KEY ||
    'nexo-stream-fallback-secret-change-me'
  )
}

function signPayload(payloadB64: string): string {
  return createHmac('sha256', secretKey()).update(payloadB64).digest('base64url')
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const idToken = String(body?.idToken || '')
    const user = await verificarToken(idToken)
    if (!user) {
      return NextResponse.json({ error: 'Token inválido o expirado.' }, { status: 401 })
    }

    const db = sbAdmin()
    const { data: perfil } = await db
      .from('profiles')
      .select('rol')
      .eq('id', user.uid)
      .maybeSingle()

    const rol = perfil?.rol === 'admin' ? 'admin' : 'cliente'
    const exp = Date.now() + 12 * 60 * 60 * 1000 // 12 horas máximo
    const payloadB64 = Buffer.from(JSON.stringify({ uid: user.uid, rol, exp })).toString('base64url')
    const firma = signPayload(payloadB64)
    const token = `${payloadB64}.${firma}`

    const res = NextResponse.json({ ok: true, rol })
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 12 * 60 * 60,
    })
    return res
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error de sesión' }, { status: 500 })
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
  return res
}
