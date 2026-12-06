'use client'

import { useEffect, useState } from 'react'
import { Inbox, MessageCircle, UserPlus, Check, Trash2 } from 'lucide-react'
import { llamarApi } from '@/lib/apiCliente'
import { makeUi, Pill, Skeleton } from '@/lib/ui'
import { enlaceWhatsApp } from '@/lib/mensajeCliente'
import ServicioPunto from '@/components/ServicioPunto'

// Personas que dejaron sus datos en la página pública
export default function InteresadosAdmin({ dark }: { dark: boolean }) {
  const ui = makeUi(dark)
  const [filas, setFilas] = useState<any[]>([])
  const [ver, setVer] = useState<'nuevo' | 'contactado'>('nuevo')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = async () => {
    try {
      const j = await llamarApi('/api/admin/interesados', { accion: 'listar' })
      setFilas(j.filas || [])
      setError('')
    } catch (e: any) {
      setError(e?.message || 'No se pudo cargar.')
    }
    setCargando(false)
  }

  useEffect(() => {
    cargar()
    const t = setInterval(() => { if (document.visibilityState === 'visible') cargar() }, 20000)
    return () => clearInterval(t)
  }, [])

  const cambiar = async (id: number, estado: 'nuevo' | 'contactado') => {
    await llamarApi('/api/admin/interesados', { accion: 'estado', id, estado }).catch((e) => alert(e.message))
    cargar()
  }
  const borrar = async (id: number) => {
    if (!confirm('¿Borrar a esta persona de la lista?')) return
    await llamarApi('/api/admin/interesados', { accion: 'borrar', id }).catch((e) => alert(e.message))
    cargar()
  }
  const hacerVenta = (f: any) =>
    window.dispatchEvent(new CustomEvent('nexo-venta', { detail: { nombre: f.nombre, telefono: f.telefono, servicio: f.servicio } }))

  const visibles = filas.filter((f) => f.estado === ver)
  const nNuevos = filas.filter((f) => f.estado === 'nuevo').length
  const chip = (a: boolean) =>
    `px-3 py-1 rounded-full text-xs font-semibold border transition ${
      a ? 'bg-indigo-600 border-indigo-600 text-white' : (dark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600')
    }`

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button type="button" className={chip(ver === 'nuevo')} onClick={() => setVer('nuevo')}>Nuevos ({nNuevos})</button>
        <button type="button" className={chip(ver === 'contactado')} onClick={() => setVer('contactado')}>Contactados</button>
      </div>

      {error && (
        <div role="alert" className={`p-3 rounded-xl border text-sm ${dark ? 'bg-rose-500/10 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
          {error}
        </div>
      )}

      {cargando ? (
        <Skeleton dark={dark} className="h-24 w-full" />
      ) : visibles.length === 0 ? (
        <div className={`border rounded-2xl flex flex-col items-center text-center py-14 px-6 ${ui.card}`}>
          <Inbox size={26} className={ui.muted} />
          <p className="font-semibold text-sm mt-2">{ver === 'nuevo' ? 'No hay interesados nuevos' : 'Todavía no has contactado a nadie'}</p>
          <p className={`text-xs mt-1 ${ui.muted}`}>Cuando alguien deje sus datos en tu página pública, aparecerá aquí y te llegará un aviso.</p>
        </div>
      ) : (
        visibles.map((f) => {
          const texto = `Hola ${String(f.nombre).split(' ')[0]}, soy de NexoStream. Vi que te interesa ${f.servicio || 'uno de nuestros servicios'}. ¿Te lo preparo?`
          return (
            <div key={f.id} className={`p-4 border rounded-xl flex flex-wrap items-center gap-3 ${ui.card}`}>
              <div className="flex-1 min-w-[200px] space-y-0.5">
                <p className="font-semibold">{f.nombre}</p>
                <p className="text-sm flex items-center gap-2">
                  {f.servicio ? <><ServicioPunto servicio={f.servicio} /> {f.servicio}</> : <span className={ui.muted}>Sin servicio elegido</span>}
                  <span className={`font-mono text-xs ${ui.muted}`}>{f.telefono}</span>
                </p>
                <p className={`text-xs ${ui.muted}`}>{new Date(f.created_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <a href={enlaceWhatsApp(f.telefono, texto)} target="_blank" rel="noopener noreferrer" className={ui.btnGhost}><MessageCircle size={15} /> WhatsApp</a>
                <button type="button" onClick={() => hacerVenta(f)} className={ui.btnPrimary}><UserPlus size={15} /> Hacer venta</button>
                {f.estado === 'nuevo' ? (
                  <button type="button" onClick={() => cambiar(f.id, 'contactado')} className={ui.btnGhost}><Check size={15} /> Contactado</button>
                ) : (
                  <Pill dark={dark} tone="success">Contactado</Pill>
                )}
                <button type="button" onClick={() => borrar(f.id)} className={`p-2 rounded-lg ${dark ? 'text-rose-300 hover:bg-rose-500/10' : 'text-rose-600 hover:bg-rose-50'}`} aria-label="Borrar"><Trash2 size={16} /></button>
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}
