import { auth } from '@/lib/firebase'

// Llama a una ruta /api del panel mandando el token de Firebase (para rutas solo de administradores)
export async function llamarApi(ruta: string, cuerpo: Record<string, unknown>) {
  const idToken = await auth.currentUser?.getIdToken()
  if (!idToken) throw new Error('Tu sesión no es válida. Vuelve a iniciar sesión.')
  const r = await fetch(ruta, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, ...cuerpo }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Algo salió mal.')
  return j
}
