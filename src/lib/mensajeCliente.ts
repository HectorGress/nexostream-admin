import { formatearFecha } from '@/lib/cuentas'
import { obtenerMarcaLocal } from '@/lib/configPublico'
import { obtenerConfigNegocioLocal, formatearTarjeta } from '@/lib/configNegocio'

export type TipoPlantilla = 'entrega' | 'renovacion' | 'cambioClave'

export const PLANTILLAS_DEFECTO: Record<TipoPlantilla, string> = {
  entrega:
    '🍿 *TUS DATOS DE ACCESO* 🍿\n\n' +
    'Hola {cliente} 👋\n' +
    '📺 *Servicio:* {plataforma}\n' +
    '📧 *Correo:* {correo}\n' +
    '🔑 *Contraseña:* {clave}\n' +
    '👤 *Perfil:* {perfil}\n' +
    '📌 *PIN:* {pin}\n' +
    '📅 *Vencimiento:* {vencimiento}\n\n' +
    '¡Gracias por tu preferencia en {negocio}!',
  renovacion:
    '✅ *RENOVACIÓN CONFIRMADA*\n\n' +
    'Hola {cliente}, tu suscripción de *{plataforma}* fue renovada con éxito.\n' +
    '👤 *Perfil:* {perfil}\n' +
    '📅 *Nuevo vencimiento:* {vencimiento}\n\n' +
    '¡Gracias por seguir con {negocio}!',
  cambioClave:
    '🔄 *ACTUALIZACIÓN DE TU CUENTA*\n\n' +
    'Hola {cliente}, actualizamos los datos de tu cuenta de *{plataforma}*:\n\n' +
    '📧 *Correo:* {correo}\n' +
    '🔑 *Nueva contraseña:* {clave}\n' +
    '👤 *Perfil:* {perfil}\n' +
    '📌 *PIN:* {pin}\n' +
    '📅 *Vencimiento:* {vencimiento}\n\n' +
    'Por favor inicia sesión con estos datos nuevos. — {negocio}',
}

export function aplicarPlantilla(plantilla: string, c: any, negocio?: string): string {
  const marca = obtenerMarcaLocal()
  const cfg = obtenerConfigNegocioLocal()
  const nombreNegocio = negocio || cfg.nombre_plataforma || marca.nombre || 'NexoStream'
  const mapa: Record<string, string> = {
    '{cliente}': c?.nombre_completo || c?.nombre || 'Cliente',
    '{plataforma}': c?.servicio || c?.plataforma || 'N/A',
    '{correo}': c?.correo_cuenta || c?.correo || 'N/A',
    '{clave}': c?.contrasena_cuenta || c?.contrasena || 'N/A',
    '{perfil}': c?.perfil_asignado || 'N/A',
    '{pin}': c?.pin_perfil || 'Sin PIN',
    '{vencimiento}': formatearFecha(c?.fecha_vencimiento),
    '{banco}': cfg.banco || 'Klar',
    '{clabe}': cfg.clabe || '',
    '{tarjeta}': formatearTarjeta(cfg.numero_tarjeta) || '',
    '{beneficiario}': cfg.beneficiario || '',
    '{instrucciones}': cfg.instrucciones_transferencia || '',
    '{negocio}': nombreNegocio,
  }
  return Object.entries(mapa).reduce(
    (acc, [k, v]) => acc.split(k).join(v),
    plantilla
  )
}

// Mensaje con los datos de acceso, listo para WhatsApp
export function mensajeDatos(c: any): string {
  const marca = obtenerMarcaLocal()
  const tpl = marca.plantillas?.entrega || PLANTILLAS_DEFECTO.entrega
  return aplicarPlantilla(tpl, c, marca.nombre)
}

export function mensajeRenovacion(c: any): string {
  const marca = obtenerMarcaLocal()
  const tpl = marca.plantillas?.renovacion || PLANTILLAS_DEFECTO.renovacion
  return aplicarPlantilla(tpl, c, marca.nombre)
}

export function mensajeCambioClave(c: any): string {
  const marca = obtenerMarcaLocal()
  const tpl = marca.plantillas?.cambioClave || PLANTILLAS_DEFECTO.cambioClave
  return aplicarPlantilla(tpl, c, marca.nombre)
}

// Abre el chat del cliente si hay teléfono; si no, WhatsApp deja elegir el contacto
export function enlaceWhatsApp(telefono: string | null | undefined, texto: string): string {
  const tel = String(telefono || '').replace(/\D/g, '')
  const numero = tel.length === 10 ? '52' + tel : tel
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}
