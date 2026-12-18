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
