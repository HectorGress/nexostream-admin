'use client'

import { useEffect, useState } from 'react'
import { KeyRound, Plus, Trash2, Save, Loader2, ExternalLink, Globe } from 'lucide-react'
import { toast } from 'sonner'
import { makeUi, toneClasses } from '@/lib/ui'
import { llamarApi } from '@/lib/apiCliente'
import {
  CONFIG_NEGOCIO_DEFECTO,
  obtenerConfigNegocioLocal,
  guardarConfigNegocioLocal,
  type ConfigNegocio,
  type HerramientaCodigo,
} from '@/lib/configNegocio'
import ServicioLogo from '@/components/ServicioLogo'

export default function CodigosAdmin({ dark }: { dark: boolean }) {
  const ui = makeUi(dark)
  const [cfg, setCfg] = useState<ConfigNegocio>(CONFIG_NEGOCIO_DEFECTO)
  const [lista, setLista] = useState<HerramientaCodigo[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    const local = obtenerConfigNegocioLocal()
    setCfg(local)
    setLista(local.codigos_plataformas || [])
    fetch('/api/configuracion', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j?.config) {
          setCfg(j.config)
          setLista(j.config.codigos_plataformas || [])
          guardarConfigNegocioLocal(j.config)
        }
      })
      .catch(() => undefined)
      .finally(() => setCargando(false))
  }, [])

  const agregar = () => {
    setLista((prev) => [
      ...prev,
      {
        id: `codigo-${Date.now()}`,
        plataforma: 'Netflix',
        titulo: 'Consultar código de acceso',
        url: '',
        instrucciones: 'Ingresa el correo de tu cuenta y copia el código temporal.',
        general: false,
        activo: true,
      },
    ])
  }

  const actualizarItem = <K extends keyof HerramientaCodigo>(idx: number, campo: K, valor: HerramientaCodigo[K]) => {
    setLista((prev) => prev.map((item, i) => (i === idx ? { ...item, [campo]: valor } : item)))
  }

  const eliminar = (idx: number) => {
    setLista((prev) => prev.filter((_, i) => i !== idx))
  }

  const guardar = async () => {
    setGuardando(true)
    const nextCfg: ConfigNegocio = { ...cfg, codigos_plataformas: lista }
    try {
      const res = await llamarApi('/api/configuracion', { config: nextCfg })
      const finalCfg = res?.config || nextCfg
      setCfg(finalCfg)
      setLista(finalCfg.codigos_plataformas || [])
      guardarConfigNegocioLocal(finalCfg)
      toast.success('Herramientas de códigos guardadas y sincronizadas')
    } catch (e: any) {
      guardarConfigNegocioLocal(nextCfg)
      toast.warning(e?.message || 'Guardado localmente. Verifica la tabla configuracion_negocio en Supabase.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-base flex items-center gap-2">
            <KeyRound size={18} className="text-[var(--accent-primary)]" /> Herramientas para consultar códigos
          </h2>
          <p className={`text-xs mt-0.5 ${ui.muted}`}>
            Agrega enlaces e instrucciones (Netflix, Disney+, etc.). Cada cliente verá solo los de las plataformas que tiene contratadas o los marcados como generales.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={agregar} className={ui.btnGhost}>
            <Plus size={15} /> Agregar plataforma
          </button>
          <button type="button" onClick={guardar} disabled={guardando || cargando} className={ui.btnPrimary}>
            {guardando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Guardar
          </button>
        </div>
      </div>

      {cargando ? (
        <p className={`text-xs ${ui.muted}`}>Cargando herramientas…</p>
      ) : lista.length === 0 ? (
        <div className={`p-6 rounded-xl border text-center space-y-2 ${ui.cardInner}`}>
          <p className="text-sm font-medium">Aún no hay enlaces de códigos configurados</p>
          <p className={`text-xs ${ui.muted}`}>Agrega enlaces para Netflix, Disney+ u otra plataforma para que tus clientes consulten códigos por sí mismos.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {lista.map((item, idx) => (
            <div key={item.id} className={`p-4 rounded-xl border space-y-3 ${ui.cardInner}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ServicioLogo servicio={item.plataforma} size={32} />
                  <div>
                    <p className="text-sm font-semibold">{item.plataforma || 'Plataforma'}</p>
                    <p className={`text-[11px] ${ui.muted}`}>{item.general ? 'Visible para todos los clientes' : 'Solo clientes con esta plataforma'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.general}
                      onChange={(e) => actualizarItem(idx, 'general', e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    General
                  </label>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.activo}
                      onChange={(e) => actualizarItem(idx, 'activo', e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    Activo
                  </label>
                  <button type="button" onClick={() => eliminar(idx)} className={`${ui.iconBtn} text-rose-500`} aria-label="Eliminar">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={`text-xs font-medium ${ui.muted}`}>Plataforma</span>
                  <input
                    type="text"
                    value={item.plataforma}
                    onChange={(e) => actualizarItem(idx, 'plataforma', e.target.value)}
                    placeholder="Ej. Netflix, Disney+"
                    className={ui.input}
                  />
                </label>
                <label className="block space-y-1">
                  <span className={`text-xs font-medium ${ui.muted}`}>Título visible al cliente</span>
                  <input
                    type="text"
                    value={item.titulo}
                    onChange={(e) => actualizarItem(idx, 'titulo', e.target.value)}
                    placeholder="Ej. Consultar código de hogar Netflix"
                    className={ui.input}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className={`text-xs font-medium ${ui.muted}`}>URL de la herramienta / panel de códigos</span>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={item.url}
                    onChange={(e) => actualizarItem(idx, 'url', e.target.value)}
                    placeholder="https://tu-herramienta-codigos.com"
                    className={ui.input}
                  />
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${ui.btnGhost} shrink-0`}
                      title="Probar enlace"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </label>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={`text-xs font-medium ${ui.muted}`}>Usuario de acceso (opcional)</span>
                  <input
                    type="text"
                    value={item.usuario_acceso || ''}
                    onChange={(e) => actualizarItem(idx, 'usuario_acceso', e.target.value)}
                    placeholder="Si el panel externo pide usuario"
                    className={ui.input}
                  />
                </label>
                <label className="block space-y-1">
                  <span className={`text-xs font-medium ${ui.muted}`}>Contraseña de acceso (opcional)</span>
                  <input
                    type="text"
                    value={item.clave_acceso || ''}
                    onChange={(e) => actualizarItem(idx, 'clave_acceso', e.target.value)}
                    placeholder="Si el panel externo pide contraseña"
                    className={ui.input}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className={`text-xs font-medium ${ui.muted}`}>Instrucciones breves para el cliente</span>
                <textarea
                  rows={2}
                  value={item.instrucciones}
                  onChange={(e) => actualizarItem(idx, 'instrucciones', e.target.value)}
                  placeholder="Ej. Escribe el correo de tu cuenta y presiona Obtener código."
                  className={ui.input}
                />
              </label>

              {!item.url && (
                <p className={`text-[11px] flex items-center gap-1.5 ${toneClasses(dark, 'warning')} px-2.5 py-1.5 rounded-lg border`}>
                  <Globe size={12} /> Agrega una URL válida para que este botón aparezca en el Panel de Cliente.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
