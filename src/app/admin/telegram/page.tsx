'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Loader2, ExternalLink, Trash2, Send } from 'lucide-react'
import { useAdminGuard } from '@/lib/useAdminGuard'
import { useTema } from '@/lib/useTema'
import { llamarApi } from '@/lib/apiCliente'
import { makeUi, toneClasses, Skeleton } from '@/lib/ui'

export default function TelegramPage() {
  const autorizado = useAdminGuard()
  const [darkMode] = useTema()
  const ui = makeUi(darkMode)
  const [estado, setEstado] = useState<any>(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)

  const cargar = async () => {
    try {
      setEstado(await llamarApi('/api/telegram/admin', { accion: 'estado' }))
      setError('')
    } catch (e: any) {
      setError(e?.message || 'No se pudo cargar el estado.')
    }
  }

  useEffect(() => {
    if (autorizado) cargar()
  }, [autorizado])

  const hacer = async (accion: string, extra: Record<string, unknown> = {}) => {
    setOcupado(accion)
    setAviso('')
    setError('')
    try {
      const j = await llamarApi('/api/telegram/admin', { accion, ...extra })
      if (accion === 'vincular' && j.enlace) {
        window.open(j.enlace, '_blank', 'noopener,noreferrer')
        setAviso('Se abrió Telegram. Toca "Iniciar" en el chat del bot (el enlace dura 15 minutos).')
      } else if (accion === 'configurar') {
        setAviso('Bot conectado a tu página.')
      } else if (accion === 'probar') {
        setAviso(j.total === 0 ? 'Todavía no hay nadie vinculado.' : `Mensaje enviado a ${j.enviados} de ${j.total}.`)
      }
      await cargar()
    } catch (e: any) {
      setError(e?.message || 'Algo salió mal.')
    }
    setOcupado(null)
  }

  if (!autorizado || (!estado && !error)) {
    return (
      <div className={`min-h-screen p-4 md:p-8 ${ui.page}`}>
        <div className="max-w-3xl mx-auto space-y-4">
          <Skeleton dark={darkMode} className="h-12 w-56" />
          <Skeleton dark={darkMode} className="h-40 w-full" />
        </div>
      </div>
    )
  }

  const Estado = ({ ok, texto }: { ok: boolean; texto: string }) => (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${ok ? (darkMode ? 'text-emerald-300' : 'text-emerald-700') : (darkMode ? 'text-rose-300' : 'text-rose-600')}`}>
      {ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />} {texto}
    </span>
  )

  const conectado = !!estado?.webhook?.url

  return (
    <div className={`min-h-screen transition-colors duration-200 p-4 md:p-8 ${ui.page}`}>
      <div className="max-w-3xl mx-auto space-y-6">
        <header>
          <h1 className="text-4xl">Telegram</h1>
          <p className={`text-sm ${ui.muted}`}>Recibe en tu Telegram las solicitudes con el comprobante, aprueba con un toque y consulta el día desde el celular.</p>
        </header>

        {error && <div role="alert" className={`p-3 rounded-xl border text-sm ${toneClasses(darkMode, 'danger')}`}>{error}</div>}
        {aviso && <div role="status" className={`p-3 rounded-xl border text-sm ${toneClasses(darkMode, 'success')}`}>{aviso}</div>}

        <section className={`p-5 border rounded-2xl space-y-3 ${ui.card}`}>
          <h2 className="text-base font-semibold">1. Crea tu bot</h2>
          <ol className={`text-sm space-y-1 list-decimal pl-5 ${ui.muted}`}>
            <li>En Telegram busca <strong>@BotFather</strong> y escríbele <code>/newbot</code>.</li>
            <li>Ponle un nombre y un usuario que termine en “bot”. Te da un <strong>token</strong>.</li>
            <li>
              En <code>.env.local</code> y en Vercel agrega estas variables (después publica de nuevo con <code>npx vercel --prod</code>):
              <pre className={`mt-2 p-3 rounded-lg text-xs overflow-x-auto ${ui.cardInner} border`}>{`TELEGRAM_BOT_TOKEN=el_token_de_botfather
TELEGRAM_WEBHOOK_SECRET=inventa_una_clave_de_letras_y_numeros
SUPABASE_SERVICE_ROLE_KEY=la_clave_service_role_de_supabase`}</pre>
            </li>
          </ol>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <Estado ok={!!estado?.tokenOk} texto="Token del bot" />
            <Estado ok={!!estado?.secretOk} texto="Clave del webhook" />
            <Estado ok={!!estado?.bot} texto={estado?.bot ? `Bot: @${estado.bot.username}` : 'Bot encontrado'} />
          </div>
          {estado?.errorToken && <p className="text-xs text-rose-600">{estado.errorToken}</p>}
        </section>

        <section className={`p-5 border rounded-2xl space-y-3 ${ui.card}`}>
          <h2 className="text-base font-semibold">2. Conecta el bot a tu página</h2>
          <p className={`text-sm ${ui.muted}`}>Hazlo desde tu página publicada (no desde localhost). Solo se hace una vez.</p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => hacer('configurar')} disabled={ocupado !== null || !estado?.tokenOk || !estado?.secretOk} className={ui.btnPrimary}>
              {ocupado === 'configurar' && <Loader2 size={16} className="animate-spin" />} {conectado ? 'Volver a conectar' : 'Conectar'}
            </button>
            <Estado ok={conectado} texto={conectado ? 'Conectado' : 'Sin conectar'} />
          </div>
          {conectado && <p className={`text-xs break-all ${ui.muted}`}>{estado.webhook.url}</p>}
          {estado?.webhook?.error && <p className="text-xs text-rose-600">Último error de Telegram: {estado.webhook.error}</p>}
        </section>

        <section className={`p-5 border rounded-2xl space-y-3 ${ui.card}`}>
          <h2 className="text-base font-semibold">3. Vincula tu Telegram</h2>
          <p className={`text-sm ${ui.muted}`}>Cada administrador lo hace desde su propia cuenta. Se abre Telegram y tocas “Iniciar”.</p>
          <button type="button" onClick={() => hacer('vincular')} disabled={ocupado !== null || !conectado} className={ui.btnPrimary}>
            {ocupado === 'vincular' ? <Loader2 size={16} className="animate-spin" /> : <ExternalLink size={16} />} Vincular mi cuenta
          </button>

          <div className="pt-2 space-y-2">
            <p className="text-sm font-semibold">Administradores vinculados</p>
            {(estado?.vinculados || []).length === 0 ? (
              <p className={`text-sm ${ui.muted}`}>Todavía no hay nadie.</p>
            ) : (
              estado.vinculados.map((v: any) => (
                <div key={v.chat_id} className={`flex items-center justify-between gap-3 p-3 border rounded-xl ${ui.cardInner}`}>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{v.nombre || 'Sin nombre'}</p>
                    <p className={`text-xs truncate ${ui.muted}`}>{v.email || ''}</p>
                  </div>
                  <button type="button" onClick={() => hacer('desvincular', { chat_id: v.chat_id })} className={`p-2 rounded-lg ${darkMode ? 'text-rose-300' : 'text-rose-600'}`} aria-label="Quitar">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
            <button type="button" onClick={() => hacer('probar')} disabled={ocupado !== null || (estado?.vinculados || []).length === 0} className={ui.btnGhost}>
              {ocupado === 'probar' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Enviar mensaje de prueba
            </button>
          </div>
        </section>

        <section className={`p-5 border rounded-2xl space-y-2 ${ui.card}`}>
          <h2 className="text-base font-semibold">Qué hace el bot</h2>
          <ul className={`text-sm space-y-1 list-disc pl-5 ${ui.muted}`}>
            <li>Cuando un cliente sube un comprobante, te llega la foto con botones <strong>Aprobar</strong> y <strong>Rechazar</strong>.</li>
            <li>Te avisa de reportes nuevos, mensajes, pedidos, personas interesadas y, cada mañana, de quién vence ese día.</li>
            <li><code>/hoy</code> resumen del día · <code>/pendientes</code> solicitudes por revisar · <code>/buscar texto</code> busca clientes y cuentas.</li>
            <li>Solo funciona con administradores vinculados; nadie más puede usarlo.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
