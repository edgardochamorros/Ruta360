-- RUTA 360 · Alertas comunitarias en carretera
-- Ejecutar en Supabase > SQL Editor. No modifica ni elimina tablas existentes.
create extension if not exists pgcrypto;

create table if not exists public.road_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('accident','hazard','vehicle','congestion','closure','works','weather','road','services','official','other')),
  road text not null check (char_length(road) between 2 and 120),
  area text not null check (char_length(area) between 2 and 120),
  description text not null check (char_length(description) between 4 and 700),
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  constraint road_reports_latitude_range check (latitude is null or latitude between -56 and -17),
  constraint road_reports_longitude_range check (longitude is null or longitude between -110 and -66),
  constraint road_reports_coordinates_pair check ((latitude is null) = (longitude is null)),
  constraint road_reports_official_no_gps check (category <> 'official' or (latitude is null and longitude is null))
);

create index if not exists road_reports_created_at_idx on public.road_reports (created_at desc);
create index if not exists road_reports_category_created_idx on public.road_reports (category, created_at desc);
create index if not exists road_reports_user_id_idx on public.road_reports (user_id);

alter table public.road_reports enable row level security;
drop policy if exists "Authenticated users can read road reports" on public.road_reports;
create policy "Authenticated users can read road reports" on public.road_reports for select to authenticated using (true);
drop policy if exists "Users can publish own road reports" on public.road_reports;
create policy "Users can publish own road reports" on public.road_reports for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can delete own road reports" on public.road_reports;
create policy "Users can delete own road reports" on public.road_reports for delete to authenticated using (auth.uid() = user_id);

grant select, insert, delete on public.road_reports to authenticated;
notify pgrst, 'reload schema';
