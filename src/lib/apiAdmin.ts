// Solo servidor: confirma que quien llama es un administrador (token de Firebase + rol en profiles).
import { verificarToken } from '@/lib/pushServer'
import { sbAdmin } from '@/lib/supabaseAdmin'

export async function adminDesdeToken(idToken: unknown): Promise<{ uid: string; email?: string } | null> {
  const u = await verificarToken(String(idToken || ''))
  if (!u) return null
  const { data } = await sbAdmin().from('profiles').select('rol').eq('id', u.uid).maybeSingle()
  return data?.rol === 'admin' ? u : null
}
