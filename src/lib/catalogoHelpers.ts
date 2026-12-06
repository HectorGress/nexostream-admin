// Helpers para agrupar el catálogo por categoría y extraer metadatos de combos

export const CATEGORIAS_INDIVIDUALES = ['Streaming', 'Música', 'IA y Herramientas'] as const

export function esCombo(item: { categoria?: string | null }): boolean {
  const c = String(item?.categoria || '').trim().toLowerCase()
  return c === 'combo' || c === 'combos' || c.includes('combo')
}

export function esCuentaCompleta(item: { categoria?: string | null }): boolean {
  const c = String(item?.categoria || '').trim().toLowerCase()
  return c === 'completa' || c === 'cuenta completa'
}

export function categoriaNormalizada(item: { categoria?: string | null; nombre?: string | null }): string {
  const c = String(item?.categoria || '').trim()
  const cl = c.toLowerCase()
  if (cl === 'combo' || cl === 'combos') return 'combo'
  if (cl === 'streaming') return 'Streaming'
  if (cl === 'música' || cl === 'musica') return 'Música'
  if (cl === 'ia y herramientas' || cl === 'ia' || cl === 'herramientas') return 'IA y Herramientas'
  if (cl === 'completa') return 'Cuentas completas'

  // Compatibilidad con registros anteriores guardados como "perfil"
  const n = String(item?.nombre || '').toLowerCase()
  if (n.includes('spotify') || n.includes('youtube')) return 'Música'
  if (n.includes('gemini') || n.includes('chatgpt') || n.includes('claude') || n.includes('canva')) return 'IA y Herramientas'
  return 'Streaming'
}

export function parsearCombo(descripcion?: string | null): {
  plataformas: string[]
  antes: number | null
  ahorro: number | null
  duracion: string
} {
  const txt = String(descripcion || '')
  const incMatch = txt.match(/Incluye:\s*([^·\n]+)/i)
  const plataformas = incMatch
    ? incMatch[1].split('+').map((p) => p.trim()).filter(Boolean)
    : []
  const antesMatch = txt.match(/Antes\s*\$?\s*(\d+(?:\.\d+)?)/i)
  const ahorroMatch = txt.match(/Ahorras?\s*\$?\s*(\d+(?:\.\d+)?)/i)
  const durMatch = txt.match(/(\d+\s*mes(?:es)?)/i)

  return {
    plataformas,
    antes: antesMatch ? Number(antesMatch[1]) : null,
    ahorro: ahorroMatch ? Number(ahorroMatch[1]) : null,
    duracion: durMatch ? durMatch[1] : '1 mes',
  }
}

export function extraerDuracionTexto(nombre?: string | null, descripcion?: string | null): string {
  const fuente = `${nombre || ''} ${descripcion || ''}`
  if (/12\s*m(?:eses)?\b/i.test(fuente)) return '12 meses'
  if (/3\s*m(?:eses)?\b/i.test(fuente)) return '3 meses'
  return '1 mes'
}

export function buscarPrecioCatalogo(catalogo: any[], servicioNombre: string): number | null {
  const s = (servicioNombre || '').trim().toLowerCase()
  if (!s || !catalogo?.length) return null

  const individuales = catalogo.filter((k) => !esCombo(k))
  // 1. Coincidencia exacta
  const exacta = individuales.find((k) => String(k.nombre || '').trim().toLowerCase() === s)
  if (exacta) return Number(exacta.precio)

  // 2. Coincidencia por palabra clave (ej. "Max / HBO Max" -> "HBO Max", "Spotify" -> "Spotify 1M")
  const tokens = s.replace(/\+/g, '').split(/[\s/]+/).filter((t) => t.length >= 2)
  const porToken = individuales.find((k) => {
    const kn = String(k.nombre || '').toLowerCase().replace(/\+/g, '')
    return tokens.some((t) => kn.includes(t))
  })
  if (porToken) return Number(porToken.precio)

  return null
}
