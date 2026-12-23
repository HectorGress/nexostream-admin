-- Blindaje estricto de Row Level Security (RLS) en Supabase
-- Nota: NexoStream autentica con Firebase Auth y realiza operaciones privilegiadas
-- desde rutas /api/* usando SUPABASE_SERVICE_ROLE_KEY tras validar el idToken y rol.

-- 1. public.configuracion_negocio: lectura pública, escritura solo vía API (service_role) o admin
alter table public.configuracion_negocio enable row level security;
drop policy if exists "configuracion_negocio_select_public" on public.configuracion_negocio;
create policy "configuracion_negocio_select_public"
  on public.configuracion_negocio for select using (true);

-- 2. public.recargas_saldo: cada cliente solo ve sus recargas; admins ven todas
alter table public.recargas_saldo enable row level security;
drop policy if exists "recargas_saldo_select_own_or_admin" on public.recargas_saldo;
create policy "recargas_saldo_select_own_or_admin"
  on public.recargas_saldo for select
  using (
    usuario_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = auth.uid()::text and p.rol = 'admin')
  );

-- 3. public.pedidos_servicio: solo dueño o admin
alter table public.pedidos_servicio enable row level security;
drop policy if exists "pedidos_servicio_select_own_or_admin" on public.pedidos_servicio;
create policy "pedidos_servicio_select_own_or_admin"
  on public.pedidos_servicio for select
  using (
    usuario_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = auth.uid()::text and p.rol = 'admin')
  );

-- 4. public.cuentas_clientes: solo dueño o admin
alter table public.cuentas_clientes enable row level security;
drop policy if exists "cuentas_clientes_select_own_or_admin" on public.cuentas_clientes;
create policy "cuentas_clientes_select_own_or_admin"
  on public.cuentas_clientes for select
  using (
    usuario_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = auth.uid()::text and p.rol = 'admin')
  );

-- 5. public.cuentas_madre: solo admins
alter table public.cuentas_madre enable row level security;
drop policy if exists "cuentas_madre_select_admin" on public.cuentas_madre;
create policy "cuentas_madre_select_admin"
  on public.cuentas_madre for select
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid()::text and p.rol = 'admin')
  );
