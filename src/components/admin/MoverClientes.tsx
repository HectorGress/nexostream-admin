'use client'

import { useMemo, useState } from 'react'
import { X, Loader2, ArrowRightLeft, MessageCircle, CheckCircle2, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase'
import { makeUi, toneClasses } from '@/lib/ui'
import { registrarBitacora, siguientePerfilLibre, perfilesPorDefecto } from '@/lib/extras'
import { notificarUsuario } from '@/lib/pushCliente'
import { claveServicio } from '@/lib/configPublico'
import ServicioPunto from '@/components/ServicioPunto'

type Props = {
  madre: any
  madres: any[]
  clientes: any[]
  dark: boolean
  onClose: () => void
  onDone: (texto: string) => void | Promise<void>
}

type MigradoResumen = {
  id: number
  nombre: string
  servicio: string
  telefono: string | null
  correo: string
  contrasena: string
  perfil: string
  pin: string
}

// Pasa clientes de una cuenta madre a otra (por ejemplo cuando una se cae)
export default function MoverClientes({ madre, madres, clientes, dark, onClose, onDone }: Props) {
  const ui = makeUi(dark)
  const supabase = createClient()

  const delOrigen = useMemo(() => clientes.filter((c) => c.cuenta_madre_id === madre.id), [clientes, madre.id])
  const [marcados, setMarcados] = useState<number[]>(delOrigen.map((c) => c.id))
  const [destinoId, setDestinoId] = useState<string>('')
  const [pinNuevo, setPinNuevo] = useState<string>('')
  const [avisar, setAvisar] = useState(true)
  const [moviendo, setMoviendo] = useState(false)
  const [error, setError] = useState('')
  const [migrados, setMigrados] = useState<MigradoResumen[] | null>(null)

  const ocupados = (id: number) => clientes.filter((c) => c.cuenta_madre_id === id).length
  const libres = (m: any) => (m.max_perfiles || perfilesPorDefecto(m.servicio)) - ocupados(m.id)

  const claveOrigen = claveServicio(madre.servicio)
  const posibles = madres.filter((m) => {
    if (m.id === madre.id) return false
    const cm = claveServicio(m.servicio)
    if (claveOrigen && cm) return claveOrigen === cm
    return (m.servicio || '').toLowerCase() === (madre.servicio || '').toLowerCase()
  })
  const destino = posibles.find((m) => String(m.id) === destinoId)

  const alternar = (id: number) => setMarcados(marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id])

  const mensajeWhatsapp = (m: MigradoResumen) =>
    `Hola ${m.nombre || ''}, actualizamos tu acceso de *${m.servicio}* por cambio de cuenta (tu fecha de vencimiento sigue igual):\n\n` +
    `📧 *Correo:* ${m.correo}\n` +
    `🔑 *Contraseña:* ${m.contrasena}\n` +
    `👤 *Perfil:* ${m.perfil}` +
    (m.pin ? `\n📌 *PIN:* ${m.pin}` : '') +
    `\n\nTambién ya puedes verlo actualizado en *Mis cuentas*.`

  const mover = async () => {
    setError('')
    if (!destino) { setError('Elige la cuenta madre de destino.'); return }
    if (marcados.length === 0) { setError('Marca al menos un cliente.'); return }
    if (marcados.length > libres(destino)) {
      setError(`La cuenta de destino solo tiene ${libres(destino)} perfil(es) libre(s).`)
      return
    }

    setMoviendo(true)
    const usados = clientes.filter((c) => c.cuenta_madre_id === destino.id).map((c) => c.perfil_asignado || '')
    const hechosList: MigradoResumen[] = []

    for (const c of delOrigen.filter((x) => marcados.includes(x.id))) {
      const perfilActual = (c.perfil_asignado || '').trim()
      const choca = perfilActual && usados.some((u: string) => u.trim().toLowerCase() === perfilActual.toLowerCase())
      const perfilNuevo = !perfilActual || choca ? siguientePerfilLibre(usados) : perfilActual
      usados.push(perfilNuevo)

      // Mantiene intactas fecha_vencimiento y fecha_adquisicion del cliente
      const patch: any = {
        cuenta_madre_id: destino.id,
        correo_cuenta: destino.correo,
        contrasena_cuenta: destino.contrasena,
        perfil_asignado: perfilNuevo,
        ...(destino.panel_url ? { panel_url: destino.panel_url } : {}),
        ...(destino.panel_usuario ? { panel_usuario: destino.panel_usuario } : {}),
        ...(destino.panel_id ? { panel_id: destino.panel_id } : {}),
      }
      if (pinNuevo.trim()) {
        patch.pin_perfil = pinNuevo.trim()
      }

      const { error: err } = await supabase
        .from('cuentas_clientes')
        .update(patch)
        .eq('id', c.id)
      if (err) {
        setError(`Se movieron ${hechosList.length}. Falló "${c.nombre_completo}": ${err.message}`)
        setMoviendo(false)
        return
      }
      hechosList.push({
        id: c.id,
        nombre: c.nombre_completo || 'Cliente',
        servicio: c.servicio || madre.servicio || 'Servicio',
        telefono: c.telefono || null,
        correo: destino.correo || '',
        contrasena: destino.contrasena || '',
        perfil: perfilNuevo,
        pin: pinNuevo.trim() || c.pin_perfil || '',
      })
      if (avisar && c.usuario_id) {
        notificarUsuario(
          c.usuario_id,
          `Actualización de acceso · ${c.servicio || 'Servicio'}`,
          `Tus datos de acceso fueron actualizados en Mis cuentas (nueva cuenta: ${destino.correo}). Tu vencimiento sigue intacto.`
        )
      }
    }

    await registrarBitacora('editar', 'cliente', `Migró ${hechosList.length} cliente(s) de ${madre.correo} a ${destino.correo} (${madre.servicio})`)
    setMoviendo(false)
    setMigrados(hechosList)
  }

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 z-50 overflow-y-auto">
      <div className={`border w-full max-w-lg p-6 rounded-2xl shadow-2xl space-y-4 my-8 ${ui.modal}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-lg flex items-center gap-2"><ArrowRightLeft size={18} /> Migrar clientes</h3>
            <p className={`text-xs flex items-center gap-1.5 ${ui.muted}`}><ServicioPunto servicio={madre.servicio} /> Desde {madre.correo}</p>
          </div>
          <button
            type="button"
            onClick={() => (migrados ? onDone(`Listo: ${migrados.length} cliente(s) migrados a ${destino?.correo || 'la nueva cuenta'}.`) : onClose())}
            className={ui.iconBtn}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {migrados ? (
          <div className="space-y-4">
            <div className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-sm ${toneClasses(dark, 'success')}`}>
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{migrados.length} cliente(s) migrado(s) correctamente</p>
                <p className="text-xs opacity-90">
                  Se actualizaron correo, contraseña y perfil manteniendo intacta su fecha de vencimiento y días restantes.
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {migrados.map((m) => (
                <div key={m.id} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${ui.cardInner}`}>
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{m.nombre}</p>
                    <p className={`font-mono truncate ${ui.muted}`}>
                      {m.perfil} · {m.correo}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(mensajeWhatsapp(m))
                        toast.success(`Aviso copiado para ${m.nombre}`)
                      }}
                      className={ui.btnGhost}
                      title="Copiar aviso"
                    >
                      <Copy size={13} /> Copiar
                    </button>
                    {m.telefono && (
                      <a
                        href={`https://wa.me/${m.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(mensajeWhatsapp(m))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold hover:opacity-90 transition"
                      >
                        <MessageCircle size={13} /> WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onDone(`Listo: ${migrados.length} cliente(s) pasaron a ${destino?.correo || 'la nueva cuenta'}.`)}
                className={ui.btnPrimary}
              >
                Listo
              </button>
            </div>
          </div>
        ) : delOrigen.length === 0 ? (
          <p className={`text-sm ${ui.muted}`}>Esta cuenta madre no tiene clientes que mover.</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold">1. ¿A quiénes?</p>
              {delOrigen.map((c) => (
                <label key={c.id} className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-sm ${ui.cardInner}`}>
                  <input type="checkbox" checked={marcados.includes(c.id)} onChange={() => alternar(c.id)} className="h-4 w-4 accent-[#C4123D]" />
                  <span className="flex-1 min-w-0 truncate">{c.nombre_completo || 'Sin nombre'}</span>
                  <span className={`font-mono text-xs ${ui.muted}`}>{c.perfil_asignado || '-'}</span>
                </label>
              ))}
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold">2. ¿A qué cuenta?</p>
              {posibles.length === 0 ? (
                <p className={`text-sm ${ui.muted}`}>No hay otra cuenta madre de {madre.servicio}. Registra una primero.</p>
              ) : (
                <select value={destinoId} onChange={(e) => setDestinoId(e.target.value)} className={ui.input}>
                  <option value="">Elige una cuenta madre</option>
                  {posibles.map((m) => (
                    <option key={m.id} value={m.id}>{m.correo} · {libres(m)} libre(s)</option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium block">PIN nuevo (opcional, déjalo vacío para conservar el actual)</label>
              <input
                type="text"
                placeholder="Ej. 1234"
                value={pinNuevo}
                onChange={(e) => setPinNuevo(e.target.value)}
                className={ui.input}
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} className="h-4 w-4 accent-[#C4123D]" />
              Avisarles en la app / celular que cambiaron sus datos
            </label>
            <p className={`text-xs ${ui.muted}`}>
              Se actualizan correo, contraseña y perfil (si choca en la nueva cuenta) manteniendo intacta su fecha de vencimiento.
            </p>
          </>
        )}

        {error && <div role="alert" className={`p-3 rounded-xl border text-sm ${toneClasses(dark, 'danger')}`}>{error}</div>}

        {!migrados && (
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={ui.btnGhost}>Cancelar</button>
            <button type="button" onClick={mover} disabled={moviendo || delOrigen.length === 0} className={ui.btnPrimary}>
              {moviendo && <Loader2 size={16} className="animate-spin" />} Migrar {marcados.length > 0 ? `(${marcados.length})` : ''}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
