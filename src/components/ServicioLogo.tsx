'use client'

import { colorServicio } from '@/lib/configExtra'

type Props = {
  servicio?: string | null
  imagenUrl?: string | null
  size?: number
  className?: string
}

function iniciales(nombre: string): string {
  const s = nombre.toLowerCase()
  if (s.includes('netflix')) return 'N'
  if (s.includes('disney')) return 'D+'
  if (s.includes('max') || s.includes('hbo')) return 'MAX'
  if (s.includes('prime') || s.includes('amazon')) return 'P'
  if (s.includes('paramount')) return 'P+'
  if (s.includes('vix')) return 'ViX'
  if (s.includes('crunchy')) return 'CR'
  if (s.includes('spotify')) return 'S'
  if (s.includes('youtube')) return 'YT'
  if (s.includes('gemini')) return 'G'
  if (s.includes('chatgpt') || s.includes('openai')) return 'AI'
  if (s.includes('claude')) return 'C'
  if (s.includes('canva')) return 'Cv'
  if (s.includes('iptv') || s.includes('smarters')) return 'TV'
  if (s.includes('fox')) return 'FOX'
  if (s.includes('apple')) return 'TV+'
  return (nombre.trim()[0] || 'N').toUpperCase()
}

// Logo / foto oficial estilizada de cada plataforma (con soporte a imagenUrl personalizada)
export default function ServicioLogo({ servicio, imagenUrl, size = 36, className = '' }: Props) {
  const url = (imagenUrl || '').trim()
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={servicio || 'Plataforma'}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-xl object-cover shrink-0 border border-[var(--border-subtle)] ${className}`}
      />
    )
  }

  const nombre = String(servicio || 'NexoStream')
  const bg = colorServicio(nombre)
  const texto = iniciales(nombre)
  const fontSize = texto.length >= 3 ? Math.max(9, Math.round(size * 0.27)) : Math.max(11, Math.round(size * 0.38))

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, backgroundColor: bg, fontSize }}
      className={`inline-flex items-center justify-center rounded-xl text-white font-extrabold tracking-tight shrink-0 shadow-xs ${className}`}
    >
      {texto}
    </span>
  )
}
