-- RUTA 360 | Rutas y viajes
-- Ejecutar una sola vez en Supabase > SQL Editor.
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  route_name text not null check (char_length(route_name) between 1 and 80),
  origin text not null check (char_length(origin) between 1 and 120),
  destination text not null check (char_length(destination) between 1 and 120),
  departure_date date,
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists trips_user_created_at_idx
  on public.trips (user_id, created_at desc);

alter table public.trips enable row level security;

drop policy if exists "Users can view their own trips" on public.trips;
create policy "Users can view their own trips"
  on public.trips for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own trips" on public.trips;
create policy "Users can create their own trips"
  on public.trips for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own trips" on public.trips;
create policy "Users can delete their own trips"
  on public.trips for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.trips to authenticated;
