-- RUTA 360 · Perfil del conductor y ficha SOS
-- Ejecutar una sola vez en Supabase > SQL Editor > New query.
-- Esta migración crea únicamente driver_profiles; no elimina ni modifica otras tablas.

create table if not exists public.driver_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  city text not null default '',
  emergency_contact_name text not null default '',
  emergency_contact_phone text not null default '',
  blood_type text not null default '',
  medical_severity text not null default 'none'
    check (medical_severity in ('none', 'low', 'medium', 'high')),
  medical_conditions text not null default '',
  allergies text not null default '',
  medications text not null default '',
  medical_notes text not null default '',
  allow_sos_sharing boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Asegura que las columnas existan si la tabla ya había sido creada parcialmente.
alter table public.driver_profiles
  add column if not exists full_name text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists city text not null default '',
  add column if not exists emergency_contact_name text not null default '',
  add column if not exists emergency_contact_phone text not null default '',
  add column if not exists blood_type text not null default '',
  add column if not exists medical_severity text not null default 'none',
  add column if not exists medical_conditions text not null default '',
  add column if not exists allergies text not null default '',
  add column if not exists medications text not null default '',
  add column if not exists medical_notes text not null default '',
  add column if not exists allow_sos_sharing boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.driver_profiles enable row level security;

drop policy if exists "Users can view own driver profile" on public.driver_profiles;
create policy "Users can view own driver profile"
  on public.driver_profiles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own driver profile" on public.driver_profiles;
create policy "Users can insert own driver profile"
  on public.driver_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own driver profile" on public.driver_profiles;
create policy "Users can update own driver profile"
  on public.driver_profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.driver_profiles to authenticated;

-- Recarga la caché de esquema de PostgREST para que la app reconozca la tabla.
notify pgrst, 'reload schema';
