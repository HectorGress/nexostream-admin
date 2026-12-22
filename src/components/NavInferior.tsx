'use client'

import { Home, Tv, ShoppingBag, Receipt, LifeBuoy } from 'lucide-react'

const ITEMS = [
  { id: 'inicio', texto: 'Inicio', icono: Home },
  { id: 'tienda', texto: 'Tienda', icono: ShoppingBag },
  { id: 'cuentas', texto: 'Cuentas', icono: Tv },
  { id: 'pagos', texto: 'Pagos', icono: Receipt },
  { id: 'soporte', texto: 'Soporte', icono: LifeBuoy },
]

// Barra inferior del cliente en el celular
export default function NavInferior({ tab, setTab, dark }: { tab: string; setTab: (t: any) => void; dark: boolean }) {
  return (
    <nav
      className={`sm:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl grid grid-cols-5 pb-[env(safe-area-inset-bottom)] transition-colors ${
        dark ? 'bg-[#171719]/90 border-[#39393C]' : 'bg-[#F8F7F5]/90 border-[#E9E7E5]'
      }`}
    >
      {ITEMS.map((i) => {
        const activo = tab === i.id
        return (
          <button
            key={i.id}
            type="button"
            onClick={() => { setTab(i.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition duration-150 active:scale-[0.92] ${
              activo ? 'text-[#C4123D] font-semibold' : (dark ? 'text-[#B7B7B7]' : 'text-[#686868]')
            }`}
          >
            <i.icono size={19} className={activo ? 'stroke-[2.2]' : 'stroke-[1.8]'} />
            {i.texto}
          </button>
        )
      })}
    </nav>
  )
}
