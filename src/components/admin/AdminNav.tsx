'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { onAuthStateChanged } from 'firebase/auth'
import { CalendarDays, LayoutDashboard, Inbox, Wallet, TrendingUp, LifeBuoy, History, Send, Search, Menu, Sun, Moon, Plus, Palette, Settings } from 'lucide-react'
import { auth } from '@/lib/firebase'
import { createClient } from '@/lib/supabase'
import { llamarApi } from '@/lib/apiCliente'
import { useTema } from '@/lib/useTema'
import { MARCA_DEFECTO, obtenerMarcaLocal } from '@/lib/configPublico'
import BuscadorGlobal from '@/components/admin/BuscadorGlobal'
import VentaRapida from '@/components/admin/VentaRapida'
import ConfiguracionMarca from '@/components/admin/ConfiguracionMarca'

const ENLACES = [
  { href: '/admin/hoy', texto: 'Hoy', icono: CalendarDays },
  { href: '/admin/dashboard', texto: 'Panel', icono: LayoutDashboard },
  { href: '/admin/centro', texto: 'Centro', icono: Inbox, badge: true },
  { href: '/admin/pagos', texto: 'Pagos', icono: Wallet },
  { href: '/admin/finanzas', texto: 'Finanzas', icono: TrendingUp },
  { href: '/admin/reportes', texto: 'Reportes', icono: LifeBuoy },
  { href: '/admin/bitacora', texto: 'Bitácora', icono: History },
  { href: '/admin/telegram', texto: 'Telegram', icono: Send },
  { href: '/admin/configuracion', texto: 'Configuración', icono: Settings },
]

export default function AdminNav() {
  const pathname = usePathname() || ''
  const [dark, setDark] = useTema()
  const [buscar, setBuscar] = useState(false)
  const [venta, setVenta] = useState(false)
  const [ventaInicial, setVentaInicial] = useState<any>(null)
  const [marcaOpen, setMarcaOpen] = useState(false)
  const [marca, setMarca] = useState(MARCA_DEFECTO)
  const [mas, setMas] = useState(false)
  const [pendientes, setPendientes] = useState(0)

  useEffect(() => {
    const cargarMarca = () => setMarca(obtenerMarcaLocal())
    cargarMarca()
    window.addEventListener('nexo-marca-actualizada', cargarMarca)
    window.addEventListener('nexo-config-actualizada', cargarMarca)
    return () => {
      window.removeEventListener('nexo-marca-actualizada', cargarMarca)
      window.removeEventListener('nexo-config-actualizada', cargarMarca)
    }
  }, [])

  useEffect(() => {
    const supabase = createClient()
    let activo = true
    const contar = async () => {
      const [a, b] = await Promise.all([
        supabase.from('solicitudes_renovacion').select('id', { count: 'exact', head: true }).eq('estado', 'pendiente'),
        supabase.from('pedidos_servicio').select('id', { count: 'exact', head: true }).eq('estado', 'nuevo'),
      ])
      let interesados = 0
      try { interesados = (await llamarApi('/api/admin/interesados', { accion: 'contar' })).nuevos || 0 } catch { /* sin clave aún */ }
      if (activo) setPendientes((a.count || 0) + (b.count || 0) + interesados)
    }
    const baja = onAuthStateChanged(auth, (u) => { if (u) contar() })
    const canal = supabase
      .channel('admin-nav')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes_renovacion' }, contar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos_servicio' }, contar)
      .subscribe()
    const t = setInterval(() => { if (document.visibilityState === 'visible') contar() }, 60000)
    return () => { activo = false; baja(); clearInterval(t); supabase.removeChannel(canal) }
  }, [])

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setBuscar((v) => !v)
      }
    }
    const alVender = (e: Event) => {
      setVentaInicial((e as CustomEvent).detail || null)
      setVenta(true)
    }
    window.addEventListener('keydown', alTeclear)
    window.addEventListener('nexo-venta', alVender)
    return () => {
      window.removeEventListener('keydown', alTeclear)
      window.removeEventListener('nexo-venta', alVender)
    }
  }, [])

  useEffect(() => { setMas(false) }, [pathname])

  const abrirVenta = () => { setVentaInicial(null); setVenta(true) }
  const activo = (href: string) => pathname === href || pathname.startsWith(href + '/')
  const fondo = dark ? 'bg-slate-900/95 border-slate-700 text-slate-100' : 'bg-slate-50/95 border-slate-200 text-slate-900'
  const chip = (a: boolean) =>
    a ? (dark ? 'bg-slate-700 text-white' : 'bg-slate-900 text-white') : (dark ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-200/60')

  const Badge = ({ n }: { n: number }) =>
    n > 0 ? (
      <span className="ml-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold inline-flex items-center justify-center">{n}</span>
    ) : null

  const principales = ENLACES.slice(0, 4)
  const resto = ENLACES.slice(4)

  return (
    <>
      {/* Escritorio: barra superior */}
      <header className={`hidden md:flex sticky top-0 z-40 items-center gap-2 px-4 lg:px-6 h-12 border-b backdrop-blur ${fondo}`}>
        <Link href="/admin/hoy" className="flex items-center gap-2 mr-2 shrink-0">
          {marca.logoUrl ? (
            <img src={marca.logoUrl} alt={marca.nombre} className="w-6 h-6 rounded-md object-cover" />
          ) : (
            <span className="w-6 h-6 rounded-md bg-indigo-600 text-white text-xs font-bold flex items-center justify-center" style={{ fontFamily: 'var(--font-display)' }}>
              {(marca.nombre[0] || 'N').toUpperCase()}
            </span>
          )}
          <span className="hidden lg:inline font-semibold text-sm" style={{ fontFamily: 'var(--font-display)' }}>{marca.nombre}</span>
        </Link>
        <nav className="flex items-center gap-0.5 overflow-x-auto min-w-0">
          {ENLACES.map((e) => (
            <Link key={e.href} href={e.href} className={`px-2.5 py-1.5 rounded-md text-sm font-medium inline-flex items-center whitespace-nowrap ${chip(activo(e.href))}`}>
              {e.texto}{e.badge && <Badge n={pendientes} />}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <button type="button" onClick={abrirVenta} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700">
            <Plus size={15} /> <span className="hidden xl:inline">Venta rápida</span><span className="xl:hidden">Venta</span>
          </button>
          <button
            type="button"
            onClick={() => setBuscar(true)}
            className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs ${dark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-600 hover:bg-white'}`}
            aria-label="Buscar"
          >
            <Search size={14} /> <span className="hidden xl:inline">Buscar</span> <kbd className="hidden xl:inline text-[10px] opacity-70">Ctrl K</kbd>
          </button>
          <button type="button" onClick={() => setMarcaOpen(true)} className={`p-2 rounded-md ${chip(false)}`} title="Personalizar marca y plantillas" aria-label="Personalizar marca y plantillas">
            <Palette size={16} />
          </button>
          <button type="button" onClick={() => setDark(!dark)} className={`p-2 rounded-md ${chip(false)}`} aria-label="Cambiar modo claro u oscuro">
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Celular: botón de venta y barra inferior */}
      <button
        type="button"
        onClick={abrirVenta}
        className="md:hidden fixed bottom-20 right-4 z-40 w-12 h-12 rounded-full bg-indigo-600 text-white shadow-lg flex items-center justify-center active:scale-95"
        aria-label="Venta rápida"
      >
        <Plus size={22} />
      </button>

      <nav className={`md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur grid grid-cols-5 ${fondo}`}>
        {principales.map((e) => (
          <Link key={e.href} href={e.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium relative ${activo(e.href) ? (dark ? 'text-indigo-300' : 'text-indigo-700') : (dark ? 'text-slate-400' : 'text-slate-500')}`}>
            <e.icono size={20} />
            {e.texto}
            {e.badge && pendientes > 0 && (
              <span className="absolute top-1 right-[28%] min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">{pendientes}</span>
            )}
          </Link>
        ))}
        <button type="button" onClick={() => setMas(!mas)} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          <Menu size={20} /> Más
        </button>
      </nav>

      {mas && (
        <div className="md:hidden fixed inset-0 z-50" onClick={() => setMas(false)}>
          <div className={`absolute bottom-16 right-3 w-56 rounded-xl border shadow-xl p-2 ${dark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => { setMas(false); setBuscar(true) }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left">
              <Search size={16} /> Buscar
            </button>
            {resto.map((e) => (
              <Link key={e.href} href={e.href} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm">
                <e.icono size={16} /> {e.texto}
              </Link>
            ))}
            <button type="button" onClick={() => { setMas(false); setMarcaOpen(true) }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left">
              <Palette size={16} /> Marca y plantillas
            </button>
            <button type="button" onClick={() => setDark(!dark)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left">
              {dark ? <Sun size={16} /> : <Moon size={16} />} {dark ? 'Modo claro' : 'Modo oscuro'}
            </button>
          </div>
        </div>
      )}

      <BuscadorGlobal abierto={buscar} onCerrar={() => setBuscar(false)} dark={dark} />
      <VentaRapida abierto={venta} onCerrar={() => setVenta(false)} dark={dark} inicial={ventaInicial} />
      <ConfiguracionMarca abierto={marcaOpen} onCerrar={() => setMarcaOpen(false)} dark={dark} />
    </>
  )
}
