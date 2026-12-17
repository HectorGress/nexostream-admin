import type { Tone } from '@/lib/cuentas'

export const toneClasses = (dark: boolean, tone: Tone) => {
  const map: Record<Tone, string> = {
    success: dark
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
      : 'bg-[#ECF7F2] text-[#21865B] border-[#A8DFC6]',
    warning: dark
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
      : 'bg-amber-50 text-amber-700 border-amber-200',
    danger: dark
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
      : 'bg-rose-50 text-rose-700 border-rose-200',
    info: dark
      ? 'bg-[#C4123D]/20 text-rose-200 border-[#C4123D]/40'
      : 'bg-[#F4E6EA] text-[#C4123D] border-[#E9C3CC]',
    neutral: dark
      ? 'bg-[#39393C]/40 text-[#B7B7B7] border-[#39393C]'
      : 'bg-[#F1EFEC] text-[#686868] border-[#E9E7E5]',
  }
  return map[tone]
}

export const Pill = ({ dark, tone, children }: { dark: boolean; tone: Tone; children: React.ReactNode }) => (
  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${toneClasses(dark, tone)}`}>
    {children}
  </span>
)

export const Skeleton = ({ dark, className = '' }: { dark: boolean; className?: string }) => (
  <div className={`animate-pulse rounded-2xl ${dark ? 'bg-[#242426]' : 'bg-[#E9E7E5]/80'} ${className}`} />
)

// Diseño minimalista oficial: borde sutil, sin sombras pesadas y acento carmesí
export const makeUi = (darkMode: boolean) => ({
  page: darkMode ? 'bg-[#171719] text-[#F8F7F5]' : 'bg-[var(--bg-main)] text-[var(--text-primary)]',
  card: darkMode ? 'bg-[#242426] border-[#39393C] rounded-2xl' : 'bg-[var(--bg-card)] border-[var(--border-subtle)] rounded-2xl',
  cardInner: darkMode ? 'bg-[#171719] border-[#39393C] rounded-xl' : 'bg-[var(--bg-main)] border-[var(--border-subtle)] rounded-xl',
  modal: darkMode ? 'bg-[#242426] border-[#39393C] text-[#F8F7F5] shadow-lg rounded-3xl' : 'bg-white border-[var(--border-subtle)] text-[#202124] shadow-lg rounded-3xl',
  muted: darkMode ? 'text-[#B7B7B7]' : 'text-[var(--text-secondary)]',
  border: darkMode ? 'border-[#39393C]' : 'border-[var(--border-subtle)]',
  thead: darkMode ? 'bg-[#1D1D1F] text-[#B7B7B7] border-[#39393C]' : 'bg-[#F8F7F5] text-[#686868] border-[var(--border-subtle)]',
  divide: darkMode ? 'divide-[#39393C]' : 'divide-[#E9E7E5]',
  rowHover: darkMode ? 'hover:bg-[#2C2C2F]' : 'hover:bg-[#F8F7F5]/70',
  input: `w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none transition duration-150 focus:ring-2 focus:ring-[var(--accent-primary)]/20 focus:border-[var(--accent-primary)] ${
    darkMode ? 'bg-[#171719] border-[#39393C] text-[#F8F7F5] placeholder-[#686868] [color-scheme:dark]' : 'bg-white border-[#E9E7E5] text-[#202124] placeholder-[#9E9D9B]'
  }`,
  btnPrimary: 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--accent-primary)] hover:opacity-90 transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed',
  btnGhost: `inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border transition active:scale-[0.98] ${
    darkMode ? 'bg-[#242426] border-[#39393C] text-[#F8F7F5] hover:bg-[#2E2E31]' : 'bg-white border-[var(--border-subtle)] text-[#202124] hover:bg-[#F8F7F5]'
  }`,
  iconBtn: `p-2 rounded-xl transition active:scale-[0.94] ${darkMode ? 'text-[#B7B7B7] hover:bg-[#2E2E31]' : 'text-[#686868] hover:bg-[#F1EFEC]'}`,
})
