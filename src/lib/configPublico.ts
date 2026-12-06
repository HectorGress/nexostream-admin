// Textos y datos de la página pública. Cambia aquí lo que quieras que diga.

export const PUBLICO = {
  titular: 'Tus plataformas favoritas, sin complicarte.',
  subtitulo:
    'Perfiles de streaming y herramientas digitales con soporte real. Pagas, te mandamos tus datos y listo. Si algo falla, lo resolvemos por el mismo chat.',
}

export const PASOS = [
  { n: '1', titulo: 'Elige y pide', texto: 'Escoge tu servicio en la lista y pídelo por WhatsApp o déjanos tus datos para que te contactemos.' },
  { n: '2', titulo: 'Paga y recibe', texto: 'Haces tu pago y te mandamos tu correo, contraseña, perfil y PIN. También los ves en tu panel.' },
  { n: '3', titulo: 'Disfruta y renueva fácil', texto: 'Te avisamos antes de que venza y renuevas desde tu panel con un botón, sin escribir a nadie.' },
]

export const BENEFICIOS = [
  { titulo: 'Panel propio', texto: 'Tus cuentas, fechas de vencimiento y pagos en un solo lugar, desde el celular.' },
  { titulo: 'Avisos a tiempo', texto: 'Te llega una notificación días antes de que venza para que no te quedes sin servicio.' },
  { titulo: 'Soporte con conversación', texto: 'Reportas un problema y te respondemos ahí mismo. Sin perderte en chats.' },
  { titulo: 'Descuentos por quedarte', texto: 'Pagas varios meses por adelantado y ahorras. Entre más tiempo, mejores beneficios.' },
]

// Revisa estas respuestas y ajústalas a tus condiciones reales.
export const PREGUNTAS = [
  { p: '¿Cómo funciona?', r: 'Eliges tu servicio, haces tu pago y te enviamos tus datos de acceso: correo, contraseña, perfil y PIN. También los encuentras en tu panel de cliente.' },
  { p: '¿Cómo pago?', r: 'Por transferencia. Al hacer tu pedido te damos los datos. Cuando pagues, sube tu comprobante desde tu panel o mándalo por WhatsApp.' },
  { p: '¿Qué incluye un perfil?', r: 'Un perfil dentro de una cuenta compartida, protegido con su propio PIN, para que lo uses tú.' },
  { p: '¿Qué hago si algo falla?', r: 'Entra a tu panel, ve a Soporte y cuéntanos qué pasa. Te respondemos ahí mismo y revisamos tu cuenta.' },
  { p: '¿Cómo renuevo?', r: 'Desde tu panel con el botón Renovar: eliges 1, 3 o 6 meses, subes tu comprobante y listo. Si pagas varios meses juntos, tienes descuento.' },
  { p: '¿Me avisan antes de que venza?', r: 'Sí. Activa los avisos en tu panel y te llega una notificación unos días antes.' },
  { p: '¿Puedo cambiar la contraseña o el PIN?', r: 'Mejor no: la cuenta se comparte con otras personas. Si necesitas cambiar algo, escríbenos y lo vemos.' },
]

// Servicio "canónico" a partir del nombre que escribas en el catálogo
const REGLAS: [string, string[]][] = [
  ['netflix', ['netflix']],
  ['disney', ['disney']],
  ['max', ['max', 'hbo']],
  ['prime', ['prime', 'amazon']],
  ['vix', ['vix']],
  ['spotify', ['spotify']],
  ['paramount', ['paramount']],
  ['apple', ['apple']],
  ['crunchyroll', ['crunchy']],
  ['iptv', ['iptv', 'smarters']],
  ['fox', ['fox']],
  ['youtube', ['youtube']],
  ['canva', ['canva']],
  ['gemini', ['gemini']],
  ['chatgpt', ['chatgpt', 'openai']],
  ['claude', ['claude']],
]

export function claveServicio(nombre?: string | null): string | null {
  const s = (nombre || '').toLowerCase()
  for (const [clave, palabras] of REGLAS) if (palabras.some((p) => s.includes(p))) return clave
  return null
}

/* ───────────── Personalización de marca y plantillas ───────────── */

export type PlantillasMarca = {
  entrega: string
  renovacion: string
  cambioClave: string
}

export type MarcaConfig = {
  nombre: string
  colorPrincipal: string
  logoUrl: string
  plantillas: Partial<PlantillasMarca>
}

export const MARCA_STORAGE_KEY = 'nexo_marca_v1'

export const MARCA_DEFECTO: MarcaConfig = {
  nombre: 'NexoStream',
  colorPrincipal: '#b9441d',
  logoUrl: '',
  plantillas: {},
}

export function obtenerMarcaLocal(): MarcaConfig {
  if (typeof window === 'undefined') return MARCA_DEFECTO
  try {
    const raw = window.localStorage.getItem(MARCA_STORAGE_KEY)
    if (!raw) return MARCA_DEFECTO
    const parsed = JSON.parse(raw)
    return {
      nombre: typeof parsed?.nombre === 'string' && parsed.nombre.trim() ? parsed.nombre : MARCA_DEFECTO.nombre,
      colorPrincipal:
        typeof parsed?.colorPrincipal === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.colorPrincipal)
          ? parsed.colorPrincipal
          : MARCA_DEFECTO.colorPrincipal,
      logoUrl: typeof parsed?.logoUrl === 'string' ? parsed.logoUrl : '',
      plantillas: parsed?.plantillas && typeof parsed.plantillas === 'object' ? parsed.plantillas : {},
    }
  } catch {
    return MARCA_DEFECTO
  }
}

function ajustarBrilloHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return hex
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const calc = (c: number) =>
    factor >= 0
      ? Math.min(255, Math.round(c + (255 - c) * factor))
      : Math.max(0, Math.round(c * (1 + factor)))
  return `#${[calc(r), calc(g), calc(b)].map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

export function aplicarColorMarcaCSS(hex?: string | null) {
  if (typeof document === 'undefined') return
  const color = hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : MARCA_DEFECTO.colorPrincipal
  const root = document.documentElement
  const c50 = ajustarBrilloHex(color, 0.9)
  const c100 = ajustarBrilloHex(color, 0.78)
  const c200 = ajustarBrilloHex(color, 0.58)
  const c300 = ajustarBrilloHex(color, 0.36)
  const c400 = ajustarBrilloHex(color, 0.18)
  const c500 = ajustarBrilloHex(color, 0.08)
  const c600 = color
  const c700 = ajustarBrilloHex(color, -0.18)
  const c800 = ajustarBrilloHex(color, -0.34)
  const c900 = ajustarBrilloHex(color, -0.48)

  root.style.setProperty('--brand-primary', c600)
  root.style.setProperty('--brand-primary-hover', c700)
  root.style.setProperty('--brand-primary-soft', c50)

  const niveles: [string, string][] = [
    ['50', c50], ['100', c100], ['200', c200], ['300', c300], ['400', c400],
    ['500', c500], ['600', c600], ['700', c700], ['800', c800], ['900', c900],
  ]
  for (const [n, val] of niveles) {
    root.style.setProperty(`--color-indigo-${n}`, val)
    root.style.setProperty(`--color-blue-${n}`, val)
  }
}

export function guardarMarcaLocal(cfg: MarcaConfig) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(MARCA_STORAGE_KEY, JSON.stringify(cfg))
    aplicarColorMarcaCSS(cfg.colorPrincipal)
    window.dispatchEvent(new CustomEvent('nexo-marca-actualizada', { detail: cfg }))
  } catch {
    // ignore storage errors
  }
}
