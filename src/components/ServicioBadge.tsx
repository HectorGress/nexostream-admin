'use client'

import { colorServicio } from '@/lib/configExtra'

function estiloPlataforma(nombre?: string | null, dark = false): { bg: string; text: string; border: string; dot: string } {
  const s = (nombre || '').toLowerCase()
  if (s.includes('netflix')) {
    return dark
      ? { bg: 'bg-red-500/15', text: 'text-red-300', border: 'border-red-500/35', dot: '#e50914' }
      : { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', dot: '#e50914' }
  }
  if (s.includes('disney')) {
    return dark
      ? { bg: 'bg-blue-500/15', text: 'text-blue-300', border: 'border-blue-500/35', dot: '#2563eb' }
      : { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', dot: '#1d4ed8' }
  }
  if (s.includes('max') || s.includes('hbo')) {
    return dark
      ? { bg: 'bg-purple-500/15', text: 'text-purple-300', border: 'border-purple-500/35', dot: '#9333ea' }
      : { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', dot: '#7c3aed' }
  }
  if (s.includes('prime') || s.includes('amazon')) {
    return dark
      ? { bg: 'bg-sky-500/15', text: 'text-sky-300', border: 'border-sky-500/35', dot: '#38bdf8' }
      : { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', dot: '#0284c7' }
  }
  if (s.includes('spotify')) {
    return dark
      ? { bg: 'bg-green-500/15', text: 'text-green-300', border: 'border-green-500/35', dot: '#22c55e' }
      : { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200', dot: '#16a34a' }
  }
  if (s.includes('vix') || s.includes('crunchy')) {
    return dark
      ? { bg: 'bg-orange-500/15', text: 'text-orange-300', border: 'border-orange-500/35', dot: '#fb923c' }
      : { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', dot: '#ea580c' }
  }
  if (s.includes('canva')) {
    return dark
      ? { bg: 'bg-cyan-500/15', text: 'text-cyan-300', border: 'border-cyan-500/35', dot: '#22d3ee' }
      : { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200', dot: '#0891b2' }
  }
  if (s.includes('chatgpt') || s.includes('openai')) {
    return dark
      ? { bg: 'bg-emerald-500/15', text: 'text-emerald-300', border: 'border-emerald-500/35', dot: '#10b981' }
      : { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: '#059669' }
  }
  const dot = colorServicio(nombre)
  return dark
    ? { bg: 'bg-slate-700/60', text: 'text-slate-200', border: 'border-slate-600', dot }
    : { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200', dot }
}

export default function ServicioBadge({ servicio, dark = false }: { servicio?: string | null; dark?: boolean }) {
  const est = estiloPlataforma(servicio, dark)
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${est.bg} ${est.text} ${est.border}`}>
      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: est.dot }} aria-hidden="true" />
      {servicio || 'Sin servicio'}
    </span>
  )
}
