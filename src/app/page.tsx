// NEXO PÁGINA PÚBLICA
import type { Metadata } from 'next'
import PaginaPublica from '@/components/publico/PaginaPublica'

export const metadata: Metadata = {
  title: 'NexoStream · Tus plataformas favoritas, sin complicarte',
  description:
    'Perfiles de streaming y herramientas digitales con soporte real. Pides, pagas, recibes tus datos y renuevas desde tu panel.',
}

export default function Inicio() {
  return <PaginaPublica />
}
