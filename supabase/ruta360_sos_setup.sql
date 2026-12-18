-- RUTA 360 · Configuración de perfil, contactos y eventos SOS
-- Ejecuta este archivo completo en Supabase > SQL Editor > New query.
-- Script idempotente: crea o completa las tablas necesarias; no elimina registros.


-- =====================================================
-- supabase/driver_profiles.sql
-- =====================================================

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



-- =====================================================
-- supabase/emergency_contacts.sql
-- =====================================================

-- RUTA 360 · Contactos privados de emergencia
-- Ejecutar en Supabase SQL Editor. No elimina ni modifica tablas existentes.
create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  relationship text not null default '' check (char_length(relationship) <= 60),
  phone text not null default '' check (char_length(phone) <= 30),
  email text not null default '' check (char_length(email) <= 254),
  consent_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  constraint emergency_contact_has_destination check (phone <> '' or email <> '')
);
create index if not exists emergency_contacts_user_idx
  on public.emergency_contacts(user_id, created_at);
alter table public.emergency_contacts enable row level security;
drop policy if exists "Users can manage own emergency contacts" on public.emergency_contacts;
create policy "Users can manage own emergency contacts"
  on public.emergency_contacts for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
grant select, insert, update, delete on public.emergency_contacts to authenticated;
notify pgrst, 'reload schema';



-- =====================================================
-- supabase/emergency_events.sql
-- =====================================================

-- RUTA 360 · Registro privado de activaciones SOS
-- Ejecutar en Supabase SQL Editor. No elimina ni modifica otras tablas.
create table if not exists public.emergency_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null default 'sos' check (event_type = 'sos'),
  latitude double precision not null check (latitude between -56 and -17),
  longitude double precision not null check (longitude between -110 and -66),
  accuracy_m integer check (accuracy_m is null or accuracy_m >= 0),
  created_at timestamptz not null default now()
);
create index if not exists emergency_events_user_created_idx
  on public.emergency_events(user_id, created_at desc);
alter table public.emergency_events enable row level security;
drop policy if exists "Users can create own SOS events" on public.emergency_events;
create policy "Users can create own SOS events"
  on public.emergency_events for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Users can view own SOS events" on public.emergency_events;
create policy "Users can view own SOS events"
  on public.emergency_events for select to authenticated
  using (auth.uid() = user_id);
grant insert, select on public.emergency_events to authenticated;
notify pgrst, 'reload schema';


-- =====================================================
-- supabase/sos_push_setup.sql
-- =====================================================

-- RUTA 360 · Destinatarios reales de notificaciones push SOS
-- Ejecutar en Supabase SQL Editor. No elimina ni modifica registros existentes.
create table if not exists public.sos_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  updated_at timestamptz not null default now()
);
create index if not exists sos_push_subscriptions_user_idx
  on public.sos_push_subscriptions(user_id);
alter table public.sos_push_subscriptions enable row level security;
drop policy if exists "Users manage own SOS push subscriptions" on public.sos_push_subscriptions;
create policy "Users manage own SOS push subscriptions"
  on public.sos_push_subscriptions for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
grant select, insert, update, delete on public.sos_push_subscriptions to authenticated;

-- El servidor solo obtiene suscripciones de cuentas cuyo correo coincide
-- con un contacto SOS confirmado por el propietario del evento.
create or replace function public.get_sos_push_targets(p_owner_id uuid)
returns table(endpoint text, p256dh text, auth text)
language sql
security definer
set search_path = public, auth
stable
as $$
  select distinct s.endpoint, s.p256dh, s.auth
  from public.emergency_contacts c
  join auth.users u
    on lower(trim(u.email)) = lower(trim(c.email))
  join public.sos_push_subscriptions s
    on s.user_id = u.id
  where c.user_id = p_owner_id
    and c.consent_confirmed = true
    and coalesce(trim(c.email), '') <> ''
    and u.id <> p_owner_id;
$$;
revoke all on function public.get_sos_push_targets(uuid) from public, anon, authenticated;
grant execute on function public.get_sos_push_targets(uuid) to service_role;
notify pgrst, 'reload schema';
