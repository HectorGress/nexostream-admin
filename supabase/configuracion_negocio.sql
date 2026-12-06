-- Tabla de configuración global del negocio (singleton id = 1)
-- Ejecuta este script en Supabase -> SQL Editor

create table if not exists public.configuracion_negocio (
  id integer primary key default 1 check (id = 1),
  banco text not null default 'Klar',
  clabe text not null default '661180005957342832',
  numero_tarjeta text not null default '',
  beneficiario text not null default 'Hector Gress Angeles',
  instrucciones_transferencia text not null default 'Coloca tu ID o nombre en el concepto y sube tu comprobante desde tu panel.',
  nombre_plataforma text not null default 'NexoStream',
  logo_url text not null default '',
  color_principal text not null default '#b9441d',
  estilo_fondo text not null default 'crema' check (estilo_fondo in ('crema', 'blanco', 'oscuro')),
  plantillas jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.configuracion_negocio enable row level security;

-- Lectura pública para aplicar tema, marca y datos bancarios a todos los usuarios
drop policy if exists "configuracion_negocio_select_public" on public.configuracion_negocio;
create policy "configuracion_negocio_select_public"
  on public.configuracion_negocio
  for select
  using (true);

-- Escritura restringida solo a administradores
drop policy if exists "configuracion_negocio_write_admin" on public.configuracion_negocio;
create policy "configuracion_negocio_write_admin"
  on public.configuracion_negocio
  for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()::text and p.rol = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()::text and p.rol = 'admin'
    )
  );

-- Registro inicial
insert into public.configuracion_negocio (id)
values (1)
on conflict (id) do nothing;
