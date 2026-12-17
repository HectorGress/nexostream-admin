'use client'

import { useEffect, useState } from 'react'
import { Award, Check, CheckCircle2, Gift, Loader2, Lock, Percent, Share2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase'
import { makeUi, Pill, toneClasses } from '@/lib/ui'
import { mesesDesde } from '@/lib/configExtra'
import { DIAS_PREMIO_REFERIDO } from '@/lib/config'
import {
  BENEFICIOS_LEALTAD_DEFECTO,
  DESCUENTOS_PLATAFORMAS_DEFECTO,
  descuentoPorCantidadPlataformas,
  obtenerConfigNegocioLocal,
  type DescuentosPlataformas,
  type NivelLealtad,
} from '@/lib/configNegocio'

type Props = {
  uid: string
  perfil?: any
  cuentas?: any[]
  dark: boolean
}

// Tarjeta unificada "Mis Beneficios": Descuento por volumen + Lealtad por antigüedad + Referidos
export default function NivelCliente({ uid, perfil, cuentas, dark }: Props) {
  const ui = makeUi(dark)
  const supabase = createClient()

  const [meses, setMeses] = useState<number | null>(null)
  const [totalCuentas, setTotalCuentas] = useState<number>(cuentas?.length || 0)
  const [niveles, setNiveles] = useState<NivelLealtad[]>(BENEFICIOS_LEALTAD_DEFECTO)
  const [descuentos, setDescuentos] = useState<DescuentosPlataformas>(DESCUENTOS_PLATAFORMAS_DEFECTO)
  const [nombreNegocio, setNombreNegocio] = useState('NexoStream')
  const [canjes, setCanjes] = useState<Record<number, boolean>>({})

  // Referidos
  const [invitados, setInvitados] = useState(0)
  const [premiados, setPremiados] = useState(0)
  const [yaInvitado, setYaInvitado] = useState(true)
  const [codigo, setCodigo] = useState('')
  const [msgRef, setMsgRef] = useState<{ ok: boolean; texto: string } | null>(null)
  const [guardandoRef, setGuardandoRef] = useState(false)
  const [copiadoRef, setCopiadoRef] = useState(false)

  useEffect(() => {
    const syncCfg = () => {
      const cfg = obtenerConfigNegocioLocal()
      setNiveles((cfg.beneficios_lealtad || BENEFICIOS_LEALTAD_DEFECTO).filter((n) => n.activo))
      setDescuentos(cfg.descuentos_plataformas || DESCUENTOS_PLATAFORMAS_DEFECTO)
      setNombreNegocio(cfg.nombre_plataforma || 'NexoStream')
    }
    syncCfg()
    window.addEventListener('nexo-config-actualizada', syncCfg)

    supabase
      .from('cuentas_clientes')
      .select('fecha_adquisicion')
      .eq('usuario_id', uid)
      .order('fecha_adquisicion', { ascending: true })
      .then(({ data }: any) => {
        const lista = data || []
        setTotalCuentas(lista.length)
        setMeses(lista[0]?.fecha_adquisicion ? mesesDesde(lista[0].fecha_adquisicion) : 0)
      })

    supabase
      .from('canjes_lealtad')
      .select('nivel_meses, canjeado')
      .eq('usuario_id', uid)
      .then(({ data }: any) => {
        const map: Record<number, boolean> = {}
        ;(data || []).forEach((r: any) => {
          if (r.canjeado) map[Number(r.nivel_meses)] = true
        })
        setCanjes(map)
      })

    Promise.all([
      supabase.from('referidos').select('estado').eq('referidor_uid', uid),
      supabase.from('referidos').select('id').eq('referido_uid', uid).maybeSingle(),
    ]).then(([mios, yo]: any[]) => {
      setInvitados((mios.data || []).length)
      setPremiados((mios.data || []).filter((r: any) => r.estado === 'premiado').length)
      setYaInvitado(!!yo.data)
    })

    return () => window.removeEventListener('nexo-config-actualizada', syncCfg)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  useEffect(() => {
    if (typeof cuentas?.length === 'number') setTotalCuentas(cuentas.length)
  }, [cuentas])

  if (meses === null) return null

  const ordenados = [...niveles].sort((a, b) => a.meses - b.meses)
  const desbloqueados = ordenados.filter((n) => meses >= n.meses)
  const actual = desbloqueados[desbloqueados.length - 1] || null
  const siguiente = ordenados.find((n) => meses < n.meses) || null

  const inicio = actual ? actual.meses : 0
  const meta = siguiente ? siguiente.meses : (ordenados[ordenados.length - 1]?.meses || 9)
  const avance = siguiente
    ? Math.min(100, Math.max(4, ((meses - inicio) / Math.max(1, meta - inicio)) * 100))
    : 100

  const pctVolumen = Math.round(descuentoPorCantidadPlataformas(Math.max(1, totalCuentas), descuentos) * 100)

  const miCodigo = perfil?.cliente_id as string | undefined
  const enlaceInvitar =
    typeof window !== 'undefined' && miCodigo
      ? `${window.location.origin}/login?ref=${encodeURIComponent(miCodigo)}`
      : ''
  const textoInvitar = `Te invito a ${nombreNegocio}. Usa mi código @${miCodigo} al entrar${enlaceInvitar ? `: ${enlaceInvitar}` : ''}`

  const compartir = async () => {
    if (!miCodigo) return
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ text: textoInvitar })
        return
      } catch { /* cancelado */ }
    }
    navigator.clipboard.writeText(textoInvitar)
    setCopiadoRef(true)
    toast.success('Código y enlace de referido copiados')
    setTimeout(() => setCopiadoRef(false), 2000)
  }

  const guardarCodigo = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsgRef(null)
    const limpio = codigo.trim().toLowerCase().replace(/^@/, '')
    if (!miCodigo) { setMsgRef({ ok: false, texto: 'Primero elige tu ID en "Mi perfil".' }); return }
    if (!limpio) return
    if (limpio === miCodigo) { setMsgRef({ ok: false, texto: 'No puedes usar tu propio ID.' }); return }

    setGuardandoRef(true)
    const { data: quien } = await supabase.from('profiles').select('id').eq('cliente_id', limpio).maybeSingle()
    if (!quien || quien.id === uid) {
      setMsgRef({ ok: false, texto: 'No encontramos ese ID. Revisa que esté bien escrito.' })
      setGuardandoRef(false)
      return
    }
    const { error } = await supabase.from('referidos').insert([{ referidor_uid: quien.id, referido_uid: uid }])
    if (error) {
      setMsgRef({ ok: false, texto: error.code === '23505' ? 'Ya registraste quién te invitó.' : error.message })
      setGuardandoRef(false)
      return
    }
    await supabase.from('profiles').update({ referido_por: limpio }).eq('id', uid)
    setMsgRef({ ok: true, texto: '¡Listo! Registramos quién te invitó.' })
    setYaInvitado(true)
    setGuardandoRef(false)
  }

  return (
    <section className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${ui.card}`}>
      {/* Encabezado: Título + Descuento por volumen */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
            <Award size={22} />
          </div>
          <div>
            <p className={`text-[11px] uppercase tracking-wide font-semibold ${ui.muted}`}>Mis Beneficios</p>
            <h2 className="text-xl font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
              {actual ? actual.nombre : 'Nivel Inicial'} · {meses} {meses === 1 ? 'mes' : 'meses'}
            </h2>
          </div>
        </div>

        {/* Bloque de Descuento por volumen */}
        <div className={`px-3.5 py-2.5 rounded-xl border flex items-center gap-3 ${ui.cardInner}`}>
          <div className="w-8 h-8 rounded-lg bg-[#ECF7F2] text-[#21865B] flex items-center justify-center shrink-0">
            <Percent size={15} />
          </div>
          <div>
            <p className="text-xs font-bold text-[#21865B]">
              {pctVolumen}% dto. por volumen ({Math.max(1, totalCuentas)} plat.)
            </p>
            <p className={`text-[11px] ${ui.muted}`}>
              1–2: {descuentos.rango_1_2}% · 3–4: {descuentos.rango_3_4}% · 5+: {descuentos.rango_5_mas}%
            </p>
          </div>
        </div>
      </div>

      {/* Barra de progreso de antigüedad */}
      {ordenados.length > 0 && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className={ui.muted}>
                {siguiente ? `Progreso hacia ${siguiente.nombre}` : '¡Alcanzaste todos los niveles de antigüedad!'}
              </span>
              <span className="font-semibold text-[var(--accent-primary)]">{Math.round(avance)}%</span>
            </div>
            <div className={`h-2 rounded-full overflow-hidden ${dark ? 'bg-[#39393C]' : 'bg-[#E9E7E5]'}`}>
              <div className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500" style={{ width: `${avance}%` }} />
            </div>
            {siguiente && (
              <p className={`text-xs ${ui.muted}`}>
                Te faltan <strong>{siguiente.meses - meses} mes(es)</strong> para desbloquear: <strong>{siguiente.beneficio}</strong>
              </p>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            {ordenados.map((n) => {
              const logrado = meses >= n.meses
              const canjeado = !!canjes[n.meses]
              return (
                <div
                  key={n.meses}
                  className={`p-3.5 rounded-xl border space-y-1.5 ${
                    logrado ? ui.cardInner : `${ui.cardInner} opacity-75`
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{n.nombre}</span>
                    {logrado ? (
                      canjeado ? (
                        <Pill dark={dark} tone="neutral">Canjeado</Pill>
                      ) : (
                        <Pill dark={dark} tone="success">
                          <CheckCircle2 size={11} /> Disponible
                        </Pill>
                      )
                    ) : (
                      <Pill dark={dark} tone="neutral">
                        <Lock size={11} /> {n.meses}m
                      </Pill>
                    )}
                  </div>
                  <p className="text-xs font-medium flex items-start gap-1.5">
                    <Sparkles size={13} className="text-[#C5A66A] shrink-0 mt-0.5" />
                    <span>{n.beneficio}</span>
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Bloque integrado de Referidos */}
      <div className={`pt-4 border-t ${ui.border} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gift size={18} className="text-[var(--accent-primary)] shrink-0" />
            <div>
              <p className="text-sm font-semibold">Invita y gana {DIAS_PREMIO_REFERIDO} días gratis</p>
              <p className={`text-xs ${ui.muted}`}>
                Amigos invitados: <strong>{invitados}</strong> · Premios ganados: <strong>{premiados}</strong>
              </p>
            </div>
          </div>

          {miCodigo ? (
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1.5 rounded-xl border font-mono text-xs font-bold ${ui.cardInner}`}>
                @{miCodigo}
              </span>
              <button type="button" onClick={compartir} className={ui.btnGhost}>
                {copiadoRef ? <Check size={14} className="text-[#21865B]" /> : <Share2 size={14} />}
                {copiadoRef ? 'Copiado' : 'Compartir enlace'}
              </button>
            </div>
          ) : (
            <span className={`text-xs ${ui.muted}`}>Elige tu ID en “Mi perfil” para generar tu código.</span>
          )}
        </div>

        {!yaInvitado && (
          <form onSubmit={guardarCodigo} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="¿Te invitaron? Escribe su @ID"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              className={`${ui.input} flex-1 min-w-[200px]`}
            />
            <button type="submit" disabled={guardandoRef} className={ui.btnPrimary}>
              {guardandoRef && <Loader2 size={14} className="animate-spin" />} Registrar código
            </button>
          </form>
        )}
        {msgRef && (
          <div className={`p-3 rounded-xl border text-xs ${toneClasses(dark, msgRef.ok ? 'success' : 'danger')}`}>
            {msgRef.texto}
          </div>
        )}
      </div>
    </section>
  )
}
