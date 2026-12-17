import type { MetadataRoute } from 'next'
import {
  obtenerConfigNegocioServidor,
  nombreAppPwa,
  fondoHexPwa,
  logoHttpValido,
} from '@/lib/configNegocioServer'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// Manifiesto PWA dinámico: lee nombre, color e icono desde configuracion_negocio en Supabase
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const cfg = await obtenerConfigNegocioServidor()
  const nombre = nombreAppPwa(cfg)
  const logo = logoHttpValido(cfg.logo_url)

  const icons: MetadataRoute.Manifest['icons'] = logo
    ? [
        { src: logo, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: logo, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ]
    : [
        { src: '/logo-nexo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ]

  return {
    name: nombre,
    short_name: nombre,
    description: 'Portal de cuentas, renovaciones y soporte',
    start_url: '/cliente/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: fondoHexPwa(cfg.estilo_fondo),
    theme_color: cfg.color_principal || '#C4123D',
    icons,
  }
}
