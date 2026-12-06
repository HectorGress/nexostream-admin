'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase'
import { notificarAdmins } from '@/lib/pushCliente'

type Props = { item: any; uid?: string; perfil: any; dark: boolean; etiquetaBoton?: string }

// Precio de un servicio o combo con botón para pedirlo en 1 clic
export default function PedirServicio({ item, uid, perfil, dark, etiquetaBoton = 'Pedir' }: Props) {
  const [estado, setEstado] = useState<'libre' | 'enviando' | 'listo'>('libre')

  const pedir = async () => {
    if (!uid) return
    if (!perfil?.cliente_id) { toast.error('Primero elige tu nombre e ID en "Mi perfil".'); return }
    setEstado('enviando')
    const supabase = createClient()
    const { error } = await supabase.from('pedidos_servicio').insert([{
      usuario_id: uid,
      cliente_nombre: perfil?.nombre || null,
      cliente_handle: perfil?.cliente_id || null,
      servicio: item.nombre,
      precio: Number(item.precio) || 0,
    }])
    if (error) { toast.error(`No se pudo enviar tu pedido: ${error.message}`); setEstado('libre'); return }
    notificarAdmins('pedido', `${perfil?.nombre || 'Cliente'} quiere ${item.nombre} ($${item.precio} MXN)`)
    toast.success(`Pedido enviado: ${item.nombre} ($${item.precio} MXN)`)
    setEstado('listo')
  }

  return (
    <span className="flex items-center gap-2 shrink-0">
      <span className={`font-bold ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>${item.precio} MXN</span>
      <button
        type="button"
        onClick={pedir}
        disabled={estado !== 'libre'}
        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition ${
          estado === 'listo'
            ? (dark ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-emerald-300 bg-emerald-50 text-emerald-700')
            : (dark ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25' : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100')
        }`}
      >
        {estado === 'listo' ? <><Check size={12} className="inline" /> Pedido</> : estado === 'enviando' ? '...' : etiquetaBoton}
      </button>
    </span>
  )
}
