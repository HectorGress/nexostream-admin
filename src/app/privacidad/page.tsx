import Link from 'next/link'
import LogoNexo from '@/components/LogoNexo'

export const metadata = {
  title: 'Política de Privacidad · NexoStream',
  description: 'Cómo recopilamos, protegemos y gestionamos tus datos personales en NexoStream.',
}

export default function PrivacidadPage() {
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
            <h1 className="text-3xl font-extrabold">Política de Privacidad</h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Última actualización: diciembre 2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">1. Datos que recopilamos</h2>
            <p>
              Para operar tu portal de cliente y gestionar tus suscripciones recopilamos únicamente tu correo electrónico,
              nombre o alias elegido, identificador de cliente y, cuando decides proporcionarlo, tu número de WhatsApp y comprobantes de pago.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">2. Uso de la información</h2>
            <p>
              Utilizamos tus datos exclusivamente para entregarte credenciales de acceso, notificarte antes del vencimiento de tus servicios,
              procesar renovaciones y brindarte soporte técnico dentro del panel. No vendemos ni compartimos tu información con terceros para fines publicitarios.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">3. Cookies y almacenamiento local</h2>
            <p>
              Usamos cookies esenciales y almacenamiento local (<code className="font-mono">localStorage</code>) para mantener tu sesión activa, recordar
              tu preferencia de modo claro u oscuro y respetar tu elección en el aviso de cookies.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">4. Notificaciones y eliminación de cuenta</h2>
            <p>
              Puedes desactivar las notificaciones push en cualquier momento desde tu panel de cliente o desde la configuración de tu navegador.
              También puedes solicitar la eliminación completa de tu cuenta y datos asociados desde la sección <strong>Mi perfil / Cuenta</strong> en{' '}
              <Link href="/cliente/dashboard" className="text-[var(--accent-primary)] underline">tu panel</Link>.
            </p>
          </section>
        </article>
      </div>
    </div>
  )
}
