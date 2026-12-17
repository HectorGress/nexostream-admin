import Link from 'next/link'
import LogoNexo from '@/components/LogoNexo'

export const metadata = {
  title: 'Términos y Condiciones · NexoStream',
  description: 'Términos de uso del servicio, renovaciones, precios en MXN y soporte de NexoStream.',
}

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] px-5 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoNexo size={32} />
            <span className="font-bold text-base" style={{ fontFamily: 'var(--font-display)' }}>NexoStream</span>
          </Link>
          <Link href="/" className="text-sm font-medium text-[var(--accent-primary)] hover:underline">
            Volver al inicio
          </Link>
        </header>

        <article className="bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold">Términos y Condiciones</h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Última actualización: diciembre 2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">1. Descripción del servicio</h2>
            <p>
              NexoStream facilita el acceso gestionado a perfiles individuales, cuentas completas y paquetes digitales por periodos mensuales,
              trimestrales o anuales. Todos los precios publicados se expresan como <strong>precio total final en MXN</strong>, sin cargos ocultos.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">2. Uso correcto de perfiles</h2>
            <p>
              Los perfiles compartidos están asignados a un solo dispositivo simultáneo salvo que se indique lo contrario.
              Para preservar la estabilidad de la cuenta y la garantía, el cliente no debe modificar la contraseña general ni los datos de facturación de la cuenta madre.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">3. Garantía y soporte</h2>
            <p>
              Todas las suscripciones vigentes cuentan con soporte directo dentro del panel. En caso de caída o solicitud de código/PIN de verificación,
              el equipo de soporte restablecerá el acceso o reubicará el perfil en otra cuenta activa sin costo adicional durante tu periodo contratado.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">4. Renovaciones y beneficios de lealtad</h2>
            <p>
              Las renovaciones se procesan al validar el comprobante de transferencia bancaria en el panel. Los descuentos por cantidad de plataformas
              y los beneficios por antigüedad se aplican de forma transparente antes de confirmar tu pago.
            </p>
          </section>
        </article>
      </div>
    </div>
  )
}
