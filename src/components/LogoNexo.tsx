'use client'

type Props = {
  size?: number
  logoUrl?: string | null
  nombre?: string
  className?: string
}

// Isotipo geométrico "N" (Nexo conectado) en #C4123D, o logo personalizado si existe
export default function LogoNexo({ size = 32, logoUrl, nombre = 'NexoStream', className = '' }: Props) {
  const url = (logoUrl || '').trim()
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={nombre}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-xl object-cover shrink-0 border border-[var(--border-subtle)] ${className}`}
      />
    )
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      aria-label={nombre}
      className={`shrink-0 ${className}`}
    >
      <rect width="256" height="256" rx="56" fill="var(--accent-primary, #C4123D)" />
      <path
        d="M68 188V68L188 188V68"
        stroke="#FFFFFF"
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="68" cy="68" r="14" fill="#FFFFFF" />
      <circle cx="188" cy="188" r="14" fill="#FFFFFF" />
      <circle cx="188" cy="68" r="14" fill="#C5A66A" />
    </svg>
  )
}
