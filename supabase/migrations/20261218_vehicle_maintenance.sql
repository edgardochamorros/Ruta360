-- RUTA 360 · Historial y mantenimiento preventivo de vehículos
-- Ejecutar una sola vez en Supabase > SQL Editor.

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  service_type text not null,
  service_date date not null default current_date,
  mileage bigint not null check (mileage >= 0),
  interval_km bigint null check (interval_km is null or interval_km > 0),
  next_due_mileage bigint null,
  cost numeric(12,2) null check (cost is null or cost >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint maintenance_next_due_check
    check (next_due_mileage is null or next_due_mileage >= mileage)
);

create index if not exists maintenance_records_vehicle_date_idx
  on public.maintenance_records (vehicle_id, service_date desc);
create index if not exists maintenance_records_user_idx
  on public.maintenance_records (user_id);

alter table public.maintenance_records enable row level security;

drop policy if exists "Users can view own maintenance records" on public.maintenance_records;
create policy "Users can view own maintenance records"
  on public.maintenance_records for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own maintenance records" on public.maintenance_records;
create policy "Users can insert own maintenance records"
  on public.maintenance_records for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and v.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own maintenance records" on public.maintenance_records;
create policy "Users can update own maintenance records"
  on public.maintenance_records for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own maintenance records" on public.maintenance_records;
create policy "Users can delete own maintenance records"
  on public.maintenance_records for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.maintenance_records to authenticated;
