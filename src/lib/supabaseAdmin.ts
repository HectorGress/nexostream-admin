// Solo servidor. Usa la clave secreta (service_role) para tablas protegidas con RLS.
import { createClient } from '@supabase/supabase-js'

export function sbAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  if (!url || !key) {
    throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY (la clave secreta de Supabase) en las variables de entorno.')
  }
  return createClient(url, key, { auth: { persistSession: false } })
}
