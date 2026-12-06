'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Palette, Upload, RotateCcw, Save, Sparkles, MessageSquareText, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { makeUi } from '@/lib/ui'
import {
  MARCA_DEFECTO,
  obtenerMarcaLocal,
  guardarMarcaLocal,
  aplicarColorMarcaCSS,
  type MarcaConfig,
} from '@/lib/configPublico'
import {
  PLANTILLAS_DEFECTO,
  aplicarPlantilla,
  type TipoPlantilla,
} from '@/lib/mensajeCliente'

type Props = {
  abierto: boolean
  onCerrar: () => void
  dark: boolean
}

const COLORES_PRESET = [
  { nombre: 'Terracota', hex: '#b9441d' },
  { nombre: 'Índigo', hex: '#4f46e5' },
  { nombre: 'Esmeralda', hex: '#059669' },
  { nombre: 'Azul real', hex: '#2563eb' },
  { nombre: 'Vino', hex: '#be123c' },
  { nombre: 'Ámbar', hex: '#d97706' },
  { nombre: 'Violeta', hex: '#7c3aed' },
  { nombre: 'Grafito', hex: '#334155' },
]

const VARIABLES = ['{cliente}', '{plataforma}', '{correo}', '{clave}', '{perfil}', '{pin}', '{vencimiento}', '{negocio}']

const EJEMPLO_CLIENTE = {
  nombre_completo: 'Sofía Ramírez',
  servicio: 'Netflix Premium',
  correo_cuenta: 'cuenta@ejemplo.com',
  contrasena_cuenta: 'Nexo2026*',
  perfil_asignado: 'Perfil 2',
  pin_perfil: '4821',
  fecha_vencimiento: '2026-12-31',
}

export default function ConfiguracionMarca({ abierto, onCerrar, dark }: Props) {
  const ui = makeUi(dark)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [seccion, setSeccion] = useState<'marca' | 'plantillas'>('marca')
  const [tipoTpl, setTipoTpl] = useState<TipoPlantilla>('entrega')

  const [nombre, setNombre] = useState(MARCA_DEFECTO.nombre)
  const [color, setColor] = useState(MARCA_DEFECTO.colorPrincipal)
  const [logoUrl, setLogoUrl] = useState('')
  const [plantillas, setPlantillas] = useState<Record<TipoPlantilla, string>>({
    entrega: PLANTILLAS_DEFECTO.entrega,
    renovacion: PLANTILLAS_DEFECTO.renovacion,
    cambioClave: PLANTILLAS_DEFECTO.cambioClave,
  })

  useEffect(() => {
    if (!abierto) return
    const actual = obtenerMarcaLocal()
    setNombre(actual.nombre || MARCA_DEFECTO.nombre)
    setColor(actual.colorPrincipal || MARCA_DEFECTO.colorPrincipal)
    setLogoUrl(actual.logoUrl || '')
    setPlantillas({
      entrega: actual.plantillas?.entrega || PLANTILLAS_DEFECTO.entrega,
      renovacion: actual.plantillas?.renovacion || PLANTILLAS_DEFECTO.renovacion,
      cambioClave: actual.plantillas?.cambioClave || PLANTILLAS_DEFECTO.cambioClave,
    })
  }, [abierto])

  if (!abierto) return null

  const alCambiarColor = (hex: string) => {
    setColor(hex)
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      aplicarColorMarcaCSS(hex)
    }
  }

  const subirLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    if (!archivo.type.startsWith('image/')) {
      toast.error('Selecciona un archivo de imagen válido (PNG, JPG, WebP o SVG).')
      return
    }
    if (archivo.size > 400 * 1024) {
      toast.error('El logo debe pesar menos de 400 KB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result)
        toast.success('Logo cargado. Guarda los cambios para aplicarlo.')
      }
    }
    reader.readAsDataURL(archivo)
    e.target.value = ''
  }

  const insertarVariable = (v: string) => {
    setPlantillas((prev) => ({
      ...prev,
      [tipoTpl]: `${prev[tipoTpl]}${prev[tipoTpl].endsWith(' ') || prev[tipoTpl].endsWith('\n') ? '' : ' '}${v}`,
    }))
  }

  const guardar = () => {
    const cfg: MarcaConfig = {
      nombre: nombre.trim() || MARCA_DEFECTO.nombre,
      colorPrincipal: /^#[0-9a-fA-F]{6}$/.test(color) ? color : MARCA_DEFECTO.colorPrincipal,
      logoUrl: logoUrl.trim(),
      plantillas,
    }
    guardarMarcaLocal(cfg)
    toast.success('Personalización de marca y plantillas guardada')
    onCerrar()
  }

  const restablecerTodo = () => {
    setNombre(MARCA_DEFECTO.nombre)
    setColor(MARCA_DEFECTO.colorPrincipal)
    setLogoUrl('')
    setPlantillas({ ...PLANTILLAS_DEFECTO })
    aplicarColorMarcaCSS(MARCA_DEFECTO.colorPrincipal)
    toast.info('Valores restaurados (presiona Guardar para confirmar)')
  }

  const vistaPrevia = aplicarPlantilla(plantillas[tipoTpl], EJEMPLO_CLIENTE, nombre.trim() || MARCA_DEFECTO.nombre)

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 z-[80] overflow-y-auto">
      <div className={`border w-full max-w-2xl p-6 rounded-2xl shadow-2xl space-y-5 my-8 ${ui.modal}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-lg flex items-center gap-2">
              <Palette size={18} className="text-indigo-500" />
              Personalización de marca y mensajes
            </h3>
            <p className={`text-xs ${ui.muted}`}>
              Ajusta tu identidad visual y las plantillas dinámicas para WhatsApp y notificaciones.
            </p>
          </div>
          <button type="button" onClick={onCerrar} className={ui.iconBtn} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        {/* Pestañas */}
        <div className={`grid grid-cols-2 p-1 rounded-xl border ${ui.cardInner}`}>
          <button
            type="button"
            onClick={() => setSeccion('marca')}
            className={`inline-flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition ${
              seccion === 'marca' ? 'bg-indigo-600 text-white shadow-sm' : ui.muted
            }`}
          >
            <Sparkles size={15} /> Identidad y color
          </button>
          <button
            type="button"
            onClick={() => setSeccion('plantillas')}
            className={`inline-flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition ${
              seccion === 'plantillas' ? 'bg-indigo-600 text-white shadow-sm' : ui.muted
            }`}
          >
            <MessageSquareText size={15} /> Plantillas de mensajes
          </button>
        </div>

        {seccion === 'marca' ? (
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Nombre del negocio</span>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. NexoStream"
                className={ui.input}
              />
            </label>

            <div className="space-y-2">
              <span className={`block text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Color principal</span>
              <div className="flex flex-wrap items-center gap-2">
                {COLORES_PRESET.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => alCambiarColor(c.hex)}
                    className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-105 ${
                      color.toLowerCase() === c.hex.toLowerCase()
                        ? 'border-slate-900 dark:border-white scale-110 ring-2 ring-offset-2 ring-indigo-500'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.nombre}
                    aria-label={`Color ${c.nombre}`}
                  />
                ))}
                <label className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono cursor-pointer ${ui.cardInner}`}>
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : MARCA_DEFECTO.colorPrincipal}
                    onChange={(e) => alCambiarColor(e.target.value)}
                    className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                  <span>{color}</span>
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <span className={`block text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Logo (URL o archivo de imagen)</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://... o sube una imagen"
                  className={ui.input}
                />
                <input ref={fileRef} type="file" accept="image/*" onChange={subirLogo} className="hidden" />
                <button type="button" onClick={() => fileRef.current?.click()} className={`${ui.btnGhost} shrink-0`}>
                  <Upload size={15} /> Subir
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className={`${ui.iconBtn} shrink-0 text-rose-500`}
                    title="Quitar logo"
                    aria-label="Quitar logo"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>

              {/* Vista previa de la marca */}
              <div className={`p-3.5 rounded-xl border flex items-center gap-3 ${ui.cardInner}`}>
                {logoUrl ? (
                  <img src={logoUrl} alt={nombre} className="w-9 h-9 rounded-lg object-cover border border-black/10" />
                ) : (
                  <span
                    className="w-9 h-9 rounded-lg text-white font-bold flex items-center justify-center text-sm"
                    style={{ backgroundColor: color }}
                  >
                    {(nombre.trim()[0] || 'N').toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{nombre.trim() || MARCA_DEFECTO.nombre}</p>
                  <p className={`text-xs ${ui.muted}`}>Vista previa en barra superior y mensajes</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['entrega', 'Entrega de cuenta'],
                  ['renovacion', 'Renovación'],
                  ['cambioClave', 'Cambio de clave'],
                ] as [TipoPlantilla, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTipoTpl(id)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                    tipoTpl === id
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : dark
                        ? 'bg-slate-900 border-slate-700 text-slate-300'
                        : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Variables disponibles (clic para insertar)</span>
                <button
                  type="button"
                  onClick={() => setPlantillas((p) => ({ ...p, [tipoTpl]: PLANTILLAS_DEFECTO[tipoTpl] }))}
                  className={`text-xs underline underline-offset-2 ${ui.muted}`}
                >
                  Restaurar esta plantilla
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VARIABLES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => insertarVariable(v)}
                    className={`px-2 py-1 rounded-md border font-mono text-[11px] transition hover:border-indigo-500 ${ui.cardInner}`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={6}
              value={plantillas[tipoTpl]}
              onChange={(e) => setPlantillas((p) => ({ ...p, [tipoTpl]: e.target.value }))}
              className={`${ui.input} font-mono text-xs`}
            />

            <div className="space-y-1">
              <span className={`text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>Vista previa</span>
              <div className={`p-3.5 rounded-xl border text-xs whitespace-pre-line ${ui.cardInner}`}>
                {vistaPrevia.replace(/\*/g, '')}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
          <button type="button" onClick={restablecerTodo} className={ui.btnGhost}>
            <RotateCcw size={15} /> Restablecer
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onCerrar} className={ui.btnGhost}>Cancelar</button>
            <button type="button" onClick={guardar} className={ui.btnPrimary}>
              <Save size={15} /> Guardar cambios
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
