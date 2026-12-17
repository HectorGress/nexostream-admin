'use client'

import { useState } from 'react'
import { X, Copy, Check, MessageCircle, Bell, Send, Loader2, ShieldCheck } from 'lucide-react'
import { makeUi, toneClasses } from '@/lib/ui'
import { formatearFecha } from '@/lib/cuentas'
import { mensajeCambioClave, enlaceWhatsApp } from '@/lib/mensajeCliente'
import { notificarUsuario } from '@/lib/pushCliente'
import { llamarApi } from '@/lib/apiCliente'
import { toast } from 'sonner'

type Props = {
  madre: any
  clientes: any[]
  cambios: string[]
  pinGeneral?: string
  dark: boolean
  onClose: () => void
}

export default function NotificarCambioCuenta({ madre, clientes, cambios, pinGeneral, dark, onClose }: Props) {
  const ui = makeUi(dark)
  const [copiadoCreds, setCopiadoCreds] = useState(false)
  const [copiadoId, setCopiadoId] = useState<number | null>(null)
  const [enviandoPush, setEnviandoPush] = useState(false)
  const [pushEnviado, setPushEnviado] = useState(false)
  const [enviandoTg, setEnviandoTg] = useState(false)
  const [tgEnviado, setTgEnviado] = useState(false)

  const clientesConApp = clientes.filter((c) => !!c.usuario_id)

  const textoCredenciales =
    `🔄 *Actualización de ${madre.servicio || 'cuenta'}*\n` +
    `📧 Correo: ${madre.correo || '-'}\n` +
    `🔑 Contraseña: ${madre.contrasena || '-'}` +
    (pinGeneral ? `\n📌 PIN: ${pinGeneral}` : '') +
    `\n📅 Vencimiento: ${formatearFecha(madre.fecha_vencimiento)}`

  const copiarCredenciales = async () => {
    try {
      await navigator.clipboard.writeText(textoCredenciales)
      setCopiadoCreds(true)
      toast.success('Nuevas credenciales copiadas')
      setTimeout(() => setCopiadoCreds(false), 2000)
    } catch {
      toast.error('No se pudo copiar al portapapeles')
    }
  }

  const copiarParaCliente = async (c: any) => {
    try {
      const msg = mensajeCambioClave({
        ...c,
        servicio: madre.servicio || c.servicio,
        correo_cuenta: madre.correo || c.correo_cuenta,
        contrasena_cuenta: madre.contrasena || c.contrasena_cuenta,
        pin_perfil: pinGeneral || c.pin_perfil,
      })
      await navigator.clipboard.writeText(msg)
      setCopiadoId(c.id)
      toast.success(`Mensaje copiado para ${c.nombre_completo || 'cliente'}`)
      setTimeout(() => setCopiadoId(null), 2000)
    } catch {
      toast.error('No se pudo copiar el mensaje')
    }
  }

  const enviarPushTodos = async () => {
    const soloCredenciales = cambios.filter((c) => c === 'Correo' || c === 'Contraseña' || c === 'PIN')
    if (soloCredenciales.length === 0) {
      toast.info('Solo se enviaron cambios administrativos; no requiere Push.')
      return
    }
    if (clientesConApp.length === 0) {
      toast.info('Ningún cliente vinculado tiene sesión en la app.')
      return
    }
    setEnviandoPush(true)
    try {
      await Promise.all(
        clientesConApp.map((c) =>
          notificarUsuario(
            c.usuario_id,
            `Actualizamos tu cuenta de ${madre.servicio || 'streaming'} 🔄`,
            `Nuevas credenciales (${soloCredenciales.join(', ')}). Entra a Mis cuentas para ver tus datos.`
          )
        )
      )
      setPushEnviado(true)
      toast.success(`Aviso Push enviado a ${clientesConApp.length} cliente(s)`)
    } catch {
      toast.error('Ocurrió un error al enviar avisos Push')
    } finally {
      setEnviandoPush(false)
    }
  }

  const enviarAvisoTelegram = async () => {
    setEnviandoTg(true)
    try {
      const resumen =
        `🔄 <b>Cuenta madre actualizada</b>\n` +
        `📺 <b>Servicio:</b> ${madre.servicio || 'N/A'}\n` +
        `📧 <b>Correo:</b> ${madre.correo || 'N/A'}\n` +
        `📝 <b>Cambios:</b> ${cambios.join(', ')}\n` +
        `👥 <b>Perfiles sincronizados:</b> ${clientes.length}`
      const r = await llamarApi('/api/telegram/admin', { accion: 'notificar', mensaje: resumen })
      setTgEnviado(true)
      toast.success(`Aviso enviado por Telegram (${r.enviados || 0}/${r.total || 0})`)
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo enviar por Telegram')
    } finally {
      setEnviandoTg(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 z-[80] overflow-y-auto">
      <div className={`border w-full max-w-xl p-6 rounded-2xl shadow-2xl space-y-4 my-8 ${ui.modal}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-semibold text-lg flex items-center gap-2">
              <ShieldCheck size={19} className="text-emerald-500" />
              Perfiles sincronizados ({clientes.length})
            </h3>
            <p className={`text-xs ${ui.muted}`}>
              Los cambios en <strong>{madre.servicio}</strong> ({cambios.join(', ')}) ya se aplicaron en cascada a todos los clientes vinculados.
            </p>
          </div>
          <button type="button" onClick={onClose} className={ui.iconBtn} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className={`p-3.5 rounded-xl border text-xs font-mono space-y-1 ${ui.cardInner}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm font-sans">{madre.servicio || 'Cuenta madre'}</span>
            <button
              type="button"
              onClick={copiarCredenciales}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-sans font-semibold border transition ${
                copiadoCreds ? toneClasses(dark, 'success') : ui.btnGhost
              }`}
            >
              {copiadoCreds ? <Check size={13} /> : <Copy size={13} />}
              {copiadoCreds ? 'Copiado' : 'Copiar credenciales'}
            </button>
          </div>
          <p className="break-all">Correo: <strong>{madre.correo || '-'}</strong></p>
          <p className="break-all">Clave: <strong>{madre.contrasena || '-'}</strong>{pinGeneral ? ` · PIN: ${pinGeneral}` : ''}</p>
          <p>Vence: <strong>{formatearFecha(madre.fecha_vencimiento)}</strong></p>
        </div>

        {/* Acciones masivas en 1 clic */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={enviarPushTodos}
            disabled={enviandoPush || clientesConApp.length === 0}
            className={ui.btnPrimary}
          >
            {enviandoPush ? <Loader2 size={15} className="animate-spin" /> : pushEnviado ? <Check size={15} /> : <Bell size={15} />}
            {pushEnviado ? 'Push enviado' : `Avisar Push (${clientesConApp.length})`}
          </button>
          <button
            type="button"
            onClick={enviarAvisoTelegram}
            disabled={enviandoTg}
            className={ui.btnGhost}
          >
            {enviandoTg ? <Loader2 size={15} className="animate-spin" /> : tgEnviado ? <Check size={15} /> : <Send size={15} />}
            {tgEnviado ? 'Enviado a Telegram' : 'Resumen a Telegram'}
          </button>
        </div>

        {/* Lista de clientes vinculados para WhatsApp / copia individual */}
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Notificar por cliente</p>
          {clientes.map((c) => {
            const msg = mensajeCambioClave({
              ...c,
              servicio: madre.servicio || c.servicio,
              correo_cuenta: madre.correo || c.correo_cuenta,
              contrasena_cuenta: madre.contrasena || c.contrasena_cuenta,
              pin_perfil: pinGeneral || c.pin_perfil,
            })
            return (
              <div key={c.id} className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${ui.cardInner}`}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{c.nombre_completo || 'Cliente sin nombre'}</p>
                  <p className={`text-xs font-mono truncate ${ui.muted}`}>
                    {c.perfil_asignado || 'Sin perfil'} · PIN {pinGeneral || c.pin_perfil || 'S/N'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => copiarParaCliente(c)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      copiadoId === c.id ? toneClasses(dark, 'success') : ui.btnGhost
                    }`}
                    title="Copiar mensaje personalizado"
                  >
                    {copiadoId === c.id ? <Check size={13} /> : <Copy size={13} />}
                    {copiadoId === c.id ? 'Copiado' : 'Copiar'}
                  </button>
                  <a
                    href={enlaceWhatsApp(c.telefono, msg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition"
                    title="Enviar por WhatsApp"
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex justify-end pt-1">
          <button type="button" onClick={onClose} className={ui.btnGhost}>Listo</button>
        </div>
      </div>
    </div>
  )
}
