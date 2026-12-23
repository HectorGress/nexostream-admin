import { NextResponse, type NextRequest } from 'next/server'

const COOKIE_NAME = 'nexo_session'

function secretKey() {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VAPID_PRIVATE_KEY ||
    'nexo-stream-fallback-secret-change-me'
  )
}

function base64UrlToUint8(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4)
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

async function verificarCookie(valor: string): Promise<{ uid: string; rol: string; exp: number } | null> {
  const partes = valor.split('.')
  if (partes.length !== 2) return null
  const [payloadB64, firmaB64] = partes
  if (!payloadB64 || !firmaB64) return null

  try {
    const enc = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(secretKey()),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    )
    const sigBytes = base64UrlToUint8(firmaB64)
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      enc.encode(payloadB64)
    )
    if (!ok) return null

    const jsonStr = new TextDecoder().decode(base64UrlToUint8(payloadB64))
    const parsed = JSON.parse(jsonStr)
    if (!parsed?.uid || !parsed?.exp || Date.now() > Number(parsed.exp)) return null
    return parsed
  } catch {
    return null
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const esAdmin = pathname.startsWith('/admin')
  const esCliente = pathname.startsWith('/cliente')
  if (!esAdmin && !esCliente) return NextResponse.next()

  const cookie = req.cookies.get(COOKIE_NAME)?.value || ''
  const sesion = cookie ? await verificarCookie(cookie) : null

  if (!sesion || (esAdmin && sesion.rol !== 'admin')) {
    const loginUrl = new URL('/login', req.url)
    loginUrl.searchParams.set('next', pathname)
    loginUrl.searchParams.set('motivo', 'restringido')
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*', '/cliente/:path*'],
}
