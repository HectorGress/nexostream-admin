'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Landmark, Palette, Save, Loader2, Upload, Trash2, Copy, Check,
  RotateCcw, Sun, Moon, Sparkles, Database, MessageSquareText, Percent, Award, Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAdminGuard } from '@/lib/useAdminGuard'
import { useTema } from '@/lib/useTema'
import { makeUi, toneClasses } from '@/lib/ui'
import { llamarApi } from '@/lib/apiCliente'
import { auth } from '@/lib/firebase'
import {
  CONFIG_NEGOCIO_DEFECTO,
  obtenerConfigNegocioLocal,
  guardarConfigNegocioLocal,
  aplicarTemaGlobalCSS,
  formatearTarjeta,
  type ConfigNegocio,
  type EstiloFondo,
} from '@/lib/configNegocio'
import { PLANTILLAS_DEFECTO, aplicarPlantilla, type TipoPlantilla } from '@/lib/mensajeCliente'
import CodigosAdmin from '@/components/admin/CodigosAdmin'

const COLORES_PRESET = [
  { nombre: 'Nexo Carmesí', hex: '#C4123D' },
  { nombre: 'Terracota', hex: '#b9441d' },
  { nombre: 'Índigo', hex: '#4f46e5' },
  { nombre: 'Esmeralda', hex: '#21865B' },
  { nombre: 'Azul real', hex: '#2563eb' },
  { nombre: 'Ámbar', hex: '#d97706' },
  { nombre: 'Violeta', hex: '#7c3aed' },
  { nombre: 'Grafito', hex: '#334155' },
]

const FONDOS: { id: EstiloFondo; titulo: string; desc: string; previewBg: string; previewCard: string; previewText: string }[] = [
  { id: 'crema', titulo: 'Crema', desc: 'Papel cálido suave', previewBg: '#faf6ef', previewCard: '#fffdf9', previewText: '#1f1a16' },
  { id: 'blanco', titulo: 'Blanco Puro', desc: 'Limpio y minimalista', previewBg: '#ffffff', previewCard: '#f8fafc', previewText: '#0f172a' },
  { id: 'oscuro', titulo: 'Modo Oscuro', desc: 'Tinta profunda global', previewBg: '#14110e', previewCard: '#26211c', previewText: '#f5f0e8' },
]

const VARIABLES = ['{cliente}', '{plataforma}', '{correo}', '{clave}', '{perfil}', '{pin}', '{vencimiento}', '{banco}', '{clabe}', '{beneficiario}', '{negocio}']

const SQL_TABLA = `create table if not exists public.configuracion_negocio (
  id integer primary key default 1 check (id = 1),
  banco text not null default 'Klar',
  clabe text not null default '661180005957342832',
  numero_tarjeta text not null default '',
  beneficiario text not null default 'Hector Gress Angeles',
  instrucciones_transferencia text not null default '',
  nombre_plataforma text not null default 'NexoStream',
  logo_url text not null default '',
  color_principal text not null default '#C4123D',
  estilo_fondo text not null default 'crema' check (estilo_fondo in ('crema', 'blanco', 'oscuro')),
  plantillas jsonb not null default '{}'::jsonb,
  descuentos_plataformas jsonb not null default '{"rango_1_2":5,"rango_3_4":10,"rango_5_mas":15}'::jsonb,
  beneficios_lealtad jsonb not null default '[{"meses":3,"nombre":"Bronce (3 meses)","beneficio":"1 cuenta gratis","uso_unico":true,"activo":true},{"meses":6,"nombre":"Plata (6 meses)","beneficio":"Reembolso del 50% en cualquier compra (uso único)","uso_unico":true,"activo":true},{"meses":9,"nombre":"Oro (9 meses)","beneficio":"100% de reembolso + 1 cuenta gratis","uso_unico":true,"activo":true}]'::jsonb,
  codigos_plataformas jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.configuracion_negocio add column if not exists descuentos_plataformas jsonb not null default '{"rango_1_2":5,"rango_3_4":10,"rango_5_mas":15}'::jsonb;
alter table public.configuracion_negocio add column if not exists beneficios_lealtad jsonb not null default '[{"meses":3,"nombre":"Bronce (3 meses)","beneficio":"1 cuenta gratis","uso_unico":true,"activo":true},{"meses":6,"nombre":"Plata (6 meses)","beneficio":"Reembolso del 50% en cualquier compra (uso único)","uso_unico":true,"activo":true},{"meses":9,"nombre":"Oro (9 meses)","beneficio":"100% de reembolso + 1 cuenta gratis","uso_unico":true,"activo":true}]'::jsonb;
alter table public.configuracion_negocio add column if not exists codigos_plataformas jsonb not null default '[]'::jsonb;
alter table public.configuracion_negocio enable row level security;
create policy "configuracion_negocio_select_public" on public.configuracion_negocio for select using (true);
insert into public.configuracion_negocio (id) values (1) on conflict (id) do nothing;`

export default function ConfiguracionAdminPage() {
  const autorizado = useAdminGuard()
  const [dark] = useTema()
  const ui = makeUi(dark)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [cfg, setCfg] = useState<ConfigNegocio>(CONFIG_NEGOCIO_DEFECTO)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [subiendoLogo, setSubiendoLogo] = useState(false)
  const [tablaPendiente, setTablaPendiente] = useState(false)
  const [copiadoSql, setCopiadoSql] = useState(false)
  const [tipoTpl, setTipoTpl] = useState<TipoPlantilla>('entrega')

  useEffect(() => {
    if (!autorizado) return
    const local = obtenerConfigNegocioLocal()
    setCfg(local)
    fetch('/api/configuracion', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j?.config) {
          setCfg(j.config)
          guardarConfigNegocioLocal(j.config)
        }
        setTablaPendiente(!!j?.tablaPendiente)
      })
      .catch(() => undefined)
      .finally(() => setCargando(false))
  }, [autorizado])

  if (!autorizado) {
    return (
      <div className={`min-h-screen p-8 flex items-center justify-center ${ui.page}`}>
        <Loader2 className="animate-spin text-indigo-500" size={28} />
      </div>
    )
  }

  const actualizar = <K extends keyof ConfigNegocio>(campo: K, valor: ConfigNegocio[K]) => {
    setCfg((prev) => {
      const next = { ...prev, [campo]: valor }
      if (campo === 'color_principal' || campo === 'estilo_fondo') {
        aplicarTemaGlobalCSS({ color_principal: next.color_principal, estilo_fondo: next.estilo_fondo })
      }
      return next
    })
  }

  const subirLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { toast.error('Elige una imagen PNG (recomendado 512×512 px).'); return }
    if (f.size > 2 * 1024 * 1024) { toast.error('El icono debe pesar menos de 2 MB.'); return }

    setSubiendoLogo(true)
    try {
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) throw new Error('Inicia sesión como administrador para subir el icono.')

      const form = new FormData()
      form.append('idToken', idToken)
      form.append('file', f)

      const res = await fetch('/api/configuracion/logo', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'No se pudo subir el icono.')

      const siguiente = { ...cfg, logo_url: data.url }
      setCfg(siguiente)
      guardarConfigNegocioLocal(siguiente)
      if (data.tablaPendiente) setTablaPendiente(true)
      toast.success('Icono PNG subido a Supabase Storage y vinculado a la PWA')
    } catch (err: any) {
      toast.error(err?.message || 'Error al subir el icono')
    } finally {
      setSubiendoLogo(false)
    }
  }

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cfg.clabe && cfg.clabe.length !== 18) {
      toast.error('La CLABE interbancaria debe tener exactamente 18 dígitos.')
      return
    }
    if (cfg.numero_tarjeta && cfg.numero_tarjeta.length !== 16) {
      toast.error('El número de tarjeta debe tener 16 dígitos (o déjalo vacío).')
      return
    }

    setGuardando(true)
    try {
      const res = await llamarApi('/api/configuracion', { config: cfg })
      const finalCfg = res?.config || cfg
      setCfg(finalCfg)
      guardarConfigNegocioLocal(finalCfg)
      setTablaPendiente(false)
      toast.success('Configuración global guardada y aplicada para todos los usuarios')
    } catch (err: any) {
      // Guardamos localmente para no perder cambios aunque falte crear la tabla en Supabase
      guardarConfigNegocioLocal(cfg)
      const msg = err?.message || 'No se pudo guardar en Supabase'
      if (/configuracion_negocio|tabla/i.test(msg)) {
        setTablaPendiente(true)
        toast.warning('Guardado en este navegador. Crea la tabla configuracion_negocio en Supabase para sincronizarla globalmente.')
      } else {
        toast.error(msg)
      }
    } finally {
      setGuardando(false)
    }
  }

  const restablecer = () => {
    setCfg(CONFIG_NEGOCIO_DEFECTO)
    aplicarTemaGlobalCSS(CONFIG_NEGOCIO_DEFECTO)
    toast.info('Valores restaurados (presiona Guardar para confirmar)')
  }

  const plantillaActual = cfg.plantillas?.[tipoTpl] || PLANTILLAS_DEFECTO[tipoTpl]
  const actualizarPlantilla = (texto: string) => {
    setCfg((prev) => ({
      ...prev,
      plantillas: { ...prev.plantillas, [tipoTpl]: texto },
    }))
  }

  const insertarVariable = (v: string) => {
    actualizarPlantilla(`${plantillaActual}${plantillaActual.endsWith(' ') || plantillaActual.endsWith('\n') ? '' : ' '}${v}`)
  }

  const vistaPreviaTpl = aplicarPlantilla(
    plantillaActual,
    {
      nombre_completo: 'Sofía Ramírez',
      servicio: 'Netflix Premium',
      correo_cuenta: 'cuenta@ejemplo.com',
      contrasena_cuenta: 'Nexo2026*',
      perfil_asignado: 'Perfil 2',
      pin_perfil: '4821',
      fecha_vencimiento: '2026-12-31',
    },
    cfg.nombre_plataforma
  )

  return (
    <div className={`min-h-screen p-4 sm:p-8 pb-24 md:pb-10 ${ui.page}`}>
      <form onSubmit={guardar} className="max-w-5xl mx-auto space-y-6">
        {/* Encabezado */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Configuración del negocio</h1>
            <p className={`text-sm mt-1 ${ui.muted}`}>
              Administra datos bancarios, identidad visual y tema global en tiempo real para clientes, portada y administradores.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={restablecer} className={ui.btnGhost}>
              <RotateCcw size={15} /> Restablecer
            </button>
            <button type="submit" disabled={guardando || cargando} className={ui.btnPrimary}>
              {guardando ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Guardar configuración
            </button>
          </div>
        </div>

        {/* Aviso si falta crear la tabla en Supabase */}
        {tablaPendiente && (
          <div className={`p-4 rounded-2xl border space-y-3 ${toneClasses(dark, 'warning')}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold flex items-center gap-2">
                  <Database size={16} /> Falta crear la tabla <code className="font-mono">configuracion_negocio</code> en Supabase
                </p>
                <p className="text-xs opacity-90">
                  Copia y ejecuta este SQL en <strong>Supabase → SQL Editor</strong> para activar la sincronización global para todos los usuarios.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(SQL_TABLA)
                  setCopiadoSql(true)
                  toast.success('SQL copiado al portapapeles')
                  setTimeout(() => setCopiadoSql(false), 2000)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/90 text-slate-900 shrink-0"
              >
                {copiadoSql ? <Check size={14} /> : <Copy size={14} />}
                {copiadoSql ? 'Copiado' : 'Copiar SQL'}
              </button>
            </div>
            <pre className="text-[11px] font-mono p-3 rounded-xl bg-black/15 overflow-x-auto">{SQL_TABLA}</pre>
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          {/* ─── 1. Datos Bancarios ─── */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
            <div className="flex items-center gap-2.5">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${toneClasses(dark, 'info')}`}>
                <Landmark size={18} />
              </div>
              <div>
                <h2 className="font-semibold text-base">Datos bancarios</h2>
                <p className={`text-xs ${ui.muted}`}>Se muestran en el portal del cliente, modal de renovación y cobros por WhatsApp.</p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Banco *</span>
                <input
                  type="text"
                  required
                  placeholder="Ej. Klar, BBVA, Nu, Mercado Pago"
                  value={cfg.banco}
                  onChange={(e) => actualizar('banco', e.target.value)}
                  className={ui.input}
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Número CLABE (18 dígitos) *</span>
                  <span className={`text-[11px] font-mono ${cfg.clabe.length === 18 ? 'text-emerald-500 font-semibold' : ui.muted}`}>
                    {cfg.clabe.length}/18
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={18}
                  required
                  placeholder="661180005957342832"
                  value={cfg.clabe}
                  onChange={(e) => actualizar('clabe', e.target.value.replace(/\D/g, '').slice(0, 18))}
                  className={`${ui.input} font-mono tracking-wider`}
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Número de tarjeta (opcional, 16 dígitos)</span>
                  {cfg.numero_tarjeta && (
                    <span className={`text-[11px] font-mono ${cfg.numero_tarjeta.length === 16 ? 'text-emerald-500 font-semibold' : ui.muted}`}>
                      {cfg.numero_tarjeta.length}/16
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="4152 3138 0000 0000"
                  value={formatearTarjeta(cfg.numero_tarjeta)}
                  onChange={(e) => actualizar('numero_tarjeta', e.target.value.replace(/\D/g, '').slice(0, 16))}
                  className={`${ui.input} font-mono tracking-wider`}
                />
              </label>

              <label className="block space-y-1">
                <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Beneficiario / Titular *</span>
                <input
                  type="text"
                  required
                  placeholder="Nombre completo del titular"
                  value={cfg.beneficiario}
                  onChange={(e) => actualizar('beneficiario', e.target.value)}
                  className={ui.input}
                />
              </label>

              <label className="block space-y-1">
                <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Instrucciones de transferencia</span>
                <textarea
                  rows={3}
                  placeholder="Ej. Escribe tu ID en el concepto y sube tu captura en el panel."
                  value={cfg.instrucciones_transferencia}
                  onChange={(e) => actualizar('instrucciones_transferencia', e.target.value)}
                  className={ui.input}
                />
              </label>
            </div>
          </section>

          {/* ─── 2. Apariencia Global ─── */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
            <div className="flex items-center gap-2.5">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${toneClasses(dark, 'info')}`}>
                <Palette size={18} />
              </div>
              <div>
                <h2 className="font-semibold text-base">Apariencia global</h2>
                <p className={`text-xs ${ui.muted}`}>Se aplica en tiempo real en toda la plataforma mediante variables CSS.</p>
              </div>
            </div>

            <div className="space-y-4">
              <label className="block space-y-1">
                <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Nombre de la plataforma</span>
                <input
                  type="text"
                  required
                  value={cfg.nombre_plataforma}
                  onChange={(e) => actualizar('nombre_plataforma', e.target.value)}
                  placeholder="NexoStream"
                  className={ui.input}
                />
              </label>

              <div className="space-y-2">
                <span className={`block text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Icono de la App (PWA) y Logo</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cfg.logo_url}
                    onChange={(e) => actualizar('logo_url', e.target.value)}
                    placeholder="https://... o sube un PNG a Supabase Storage"
                    className={ui.input}
                  />
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={subirLogo} className="hidden" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={subiendoLogo}
                    className={`${ui.btnGhost} shrink-0`}
                  >
                    {subiendoLogo ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                    {subiendoLogo ? 'Subiendo...' : 'Subir PNG'}
                  </button>
                  {cfg.logo_url && (
                    <button type="button" onClick={() => actualizar('logo_url', '')} className={`${ui.iconBtn} shrink-0 text-rose-500`} aria-label="Quitar logo">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <p className={`text-[11px] ${ui.muted}`}>
                  Recomendado para Android, iOS y PC: sube un archivo <strong>PNG cuadrado de 512×512 px</strong>. Se guarda en el bucket público <code className="font-mono">branding</code> y actualiza el icono de la app instalable.
                </p>
                <div className={`p-3 rounded-xl border flex items-center gap-3 ${ui.cardInner}`}>
                  {cfg.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cfg.logo_url} alt={cfg.nombre_plataforma} className="w-9 h-9 rounded-lg object-cover border border-black/10" />
                  ) : (
                    <span className="w-9 h-9 rounded-lg text-white font-bold flex items-center justify-center text-sm" style={{ backgroundColor: cfg.color_principal }}>
                      {(cfg.nombre_plataforma[0] || 'N').toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{cfg.nombre_plataforma || 'NexoStream'}</p>
                    <p className={`text-xs ${ui.muted}`}>Vista previa de tu marca</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className={`block text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Color principal (accent color)</span>
                <div className="flex flex-wrap items-center gap-2">
                  {COLORES_PRESET.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => actualizar('color_principal', c.hex)}
                      className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-105 ${
                        cfg.color_principal.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-slate-900 dark:border-white scale-110 ring-2 ring-offset-2 ring-indigo-500'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.nombre}
                      aria-label={c.nombre}
                    />
                  ))}
                  <label className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono cursor-pointer ${ui.cardInner}`}>
                    <input
                      type="color"
                      value={cfg.color_principal}
                      onChange={(e) => actualizar('color_principal', e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                    <span>{cfg.color_principal}</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <span className={`block text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Estilo de fondo global</span>
                <div className="grid grid-cols-3 gap-2.5">
                  {FONDOS.map((f) => {
                    const activo = cfg.estilo_fondo === f.id
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => actualizar('estilo_fondo', f.id)}
                        className={`p-3 rounded-xl border text-left transition space-y-2 ${
                          activo ? 'border-indigo-600 ring-2 ring-indigo-500/30' : ui.border
                        }`}
                        style={{ backgroundColor: f.previewBg, color: f.previewText }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="w-6 h-4 rounded border border-black/10" style={{ backgroundColor: f.previewCard }} />
                          {f.id === 'oscuro' ? <Moon size={14} /> : f.id === 'blanco' ? <Sun size={14} /> : <Sparkles size={14} />}
                        </div>
                        <div>
                          <p className="text-xs font-bold leading-tight">{f.titulo}</p>
                          <p className="text-[10px] opacity-75">{f.desc}</p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ─── 3. Descuentos y Programa de Lealtad ─── */}
        <section className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${ui.card}`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${toneClasses(dark, 'info')}`}>
              <Percent size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-base">Descuentos y Programa de Lealtad</h2>
              <p className={`text-xs ${ui.muted}`}>
                Ajusta los descuentos por cantidad de plataformas y los beneficios por antigüedad visibles para tus clientes en tiempo real.
              </p>
            </div>
          </div>

          {/* A) Descuentos por cantidad de plataformas */}
          <div className={`p-4 rounded-xl border space-y-3 ${ui.cardInner}`}>
            <p className="text-sm font-semibold">Descuentos por cantidad de plataformas (%)</p>
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className={`text-xs font-medium ${ui.muted}`}>De 1 a 2 plataformas (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={cfg.descuentos_plataformas.rango_1_2}
                  onChange={(e) =>
                    actualizar('descuentos_plataformas', {
                      ...cfg.descuentos_plataformas,
                      rango_1_2: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                    })
                  }
                  className={ui.input}
                />
              </label>
              <label className="block space-y-1">
                <span className={`text-xs font-medium ${ui.muted}`}>De 3 a 4 plataformas (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={cfg.descuentos_plataformas.rango_3_4}
                  onChange={(e) =>
                    actualizar('descuentos_plataformas', {
                      ...cfg.descuentos_plataformas,
                      rango_3_4: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                    })
                  }
                  className={ui.input}
                />
              </label>
              <label className="block space-y-1">
                <span className={`text-xs font-medium ${ui.muted}`}>De 5 plataformas en adelante (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={cfg.descuentos_plataformas.rango_5_mas}
                  onChange={(e) =>
                    actualizar('descuentos_plataformas', {
                      ...cfg.descuentos_plataformas,
                      rango_5_mas: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                    })
                  }
                  className={ui.input}
                />
              </label>
            </div>
          </div>

          {/* B) Beneficios por antigüedad */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <Award size={16} className="text-[var(--accent-primary)]" /> Beneficios por antigüedad / lealtad
              </p>
              <button
                type="button"
                onClick={() =>
                  actualizar('beneficios_lealtad', [
                    ...cfg.beneficios_lealtad,
                    { meses: 12, nombre: 'Diamante (12 meses)', beneficio: 'Beneficio personalizado', uso_unico: true, activo: true },
                  ])
                }
                className={ui.btnGhost}
              >
                <Plus size={14} /> Agregar nivel
              </button>
            </div>

            <div className="space-y-3">
              {cfg.beneficios_lealtad.map((niv, idx) => (
                <div key={idx} className={`p-4 rounded-xl border grid sm:grid-cols-12 gap-3 items-end ${ui.cardInner}`}>
                  <label className="sm:col-span-2 block space-y-1">
                    <span className={`text-xs font-medium ${ui.muted}`}>Meses</span>
                    <input
                      type="number"
                      min={1}
                      value={niv.meses}
                      onChange={(e) => {
                        const copia = [...cfg.beneficios_lealtad]
                        copia[idx] = { ...niv, meses: Math.max(1, Number(e.target.value) || 1) }
                        actualizar('beneficios_lealtad', copia)
                      }}
                      className={ui.input}
                    />
                  </label>
                  <label className="sm:col-span-3 block space-y-1">
                    <span className={`text-xs font-medium ${ui.muted}`}>Nombre del nivel</span>
                    <input
                      type="text"
                      value={niv.nombre}
                      onChange={(e) => {
                        const copia = [...cfg.beneficios_lealtad]
                        copia[idx] = { ...niv, nombre: e.target.value }
                        actualizar('beneficios_lealtad', copia)
                      }}
                      className={ui.input}
                    />
                  </label>
                  <label className="sm:col-span-4 block space-y-1">
                    <span className={`text-xs font-medium ${ui.muted}`}>Beneficio</span>
                    <input
                      type="text"
                      value={niv.beneficio}
                      onChange={(e) => {
                        const copia = [...cfg.beneficios_lealtad]
                        copia[idx] = { ...niv, beneficio: e.target.value }
                        actualizar('beneficios_lealtad', copia)
                      }}
                      className={ui.input}
                    />
                  </label>
                  <div className="sm:col-span-3 flex items-center justify-between gap-2 pb-1">
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={niv.uso_unico}
                        onChange={(e) => {
                          const copia = [...cfg.beneficios_lealtad]
                          copia[idx] = { ...niv, uso_unico: e.target.checked }
                          actualizar('beneficios_lealtad', copia)
                        }}
                        className="h-4 w-4 accent-[var(--accent-primary)]"
                      />
                      Uso único
                    </label>
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={niv.activo}
                        onChange={(e) => {
                          const copia = [...cfg.beneficios_lealtad]
                          copia[idx] = { ...niv, activo: e.target.checked }
                          actualizar('beneficios_lealtad', copia)
                        }}
                        className="h-4 w-4 accent-[var(--accent-primary)]"
                      />
                      Activo
                    </label>
                    {cfg.beneficios_lealtad.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          actualizar(
                            'beneficios_lealtad',
                            cfg.beneficios_lealtad.filter((_, i) => i !== idx)
                          )
                        }
                        className={`${ui.iconBtn} text-rose-500`}
                        aria-label="Eliminar nivel"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── 4. Plantillas de mensajes WhatsApp ─── */}
        <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${toneClasses(dark, 'info')}`}>
                <MessageSquareText size={18} />
              </div>
              <div>
                <h2 className="font-semibold text-base">Plantillas de mensajes WhatsApp</h2>
                <p className={`text-xs ${ui.muted}`}>Personaliza entrega, renovación y cambio de clave usando variables dinámicas.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['entrega', 'Entrega'],
                  ['renovacion', 'Renovación'],
                  ['cambioClave', 'Cambio de clave'],
                ] as [TipoPlantilla, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTipoTpl(id)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                    tipoTpl === id ? 'bg-indigo-600 border-indigo-600 text-white' : ui.cardInner
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {VARIABLES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => insertarVariable(v)}
                className={`px-2 py-1 rounded-md border font-mono text-[11px] hover:border-indigo-500 transition ${ui.cardInner}`}
              >
                {v}
              </button>
            ))}
          </div>

            <div className="grid md:grid-cols-2 gap-4">
              <textarea
                rows={7}
                value={plantillaActual}
                onChange={(e) => actualizarPlantilla(e.target.value)}
                className={`${ui.input} font-mono text-xs`}
              />
              <div className={`p-4 rounded-xl border text-xs whitespace-pre-line ${ui.cardInner}`}>
                <p className={`text-[11px] font-semibold uppercase tracking-wide mb-2 ${ui.muted}`}>Vista previa</p>
                {vistaPreviaTpl.replace(/\*/g, '')}
              </div>
            </div>
          </section>

        {/* ─── 5. Redes sociales y enlaces de soporte ─── */}
        <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${ui.card}`}>
          <div>
            <h2 className="font-semibold text-base">Redes sociales y soporte (Footer del Portal Cliente)</h2>
            <p className={`text-xs ${ui.muted}`}>
              Se muestran en el pie de página del portal con la invitación “Síguenos y revisa nuestras referencias”.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className={`text-xs font-medium ${ui.muted}`}>Facebook (URL)</span>
              <input
                type="url"
                placeholder="https://facebook.com/tu-pagina"
                value={cfg.redes_sociales.facebook}
                onChange={(e) => actualizar('redes_sociales', { ...cfg.redes_sociales, facebook: e.target.value })}
                className={ui.input}
              />
            </label>
            <label className="block space-y-1">
              <span className={`text-xs font-medium ${ui.muted}`}>Instagram (URL)</span>
              <input
                type="url"
                placeholder="https://instagram.com/tu-cuenta"
                value={cfg.redes_sociales.instagram}
                onChange={(e) => actualizar('redes_sociales', { ...cfg.redes_sociales, instagram: e.target.value })}
                className={ui.input}
              />
            </label>
            <label className="block space-y-1">
              <span className={`text-xs font-medium ${ui.muted}`}>WhatsApp Soporte (URL o número con lada)</span>
              <input
                type="text"
                placeholder="https://wa.me/521..."
                value={cfg.redes_sociales.whatsapp}
                onChange={(e) => actualizar('redes_sociales', { ...cfg.redes_sociales, whatsapp: e.target.value })}
                className={ui.input}
              />
            </label>
            <label className="block space-y-1">
              <span className={`text-xs font-medium ${ui.muted}`}>Telegram Soporte (URL)</span>
              <input
                type="url"
                placeholder="https://t.me/tu_soporte"
                value={cfg.redes_sociales.telegram}
                onChange={(e) => actualizar('redes_sociales', { ...cfg.redes_sociales, telegram: e.target.value })}
                className={ui.input}
              />
            </label>
          </div>
        </section>
      </form>

      {/* Módulo de Códigos por Plataforma (también disponible en /admin/centro) */}
      <CodigosAdmin dark={dark} />
    </div>
  )
}
