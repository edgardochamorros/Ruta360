create table if not exists public.driver_profiles (user_id uuid primary key references auth.users(id) on delete cascade, full_name text not null default '', phone text not null default '', city text not null default '', emergency_contact_name text not null default '', emergency_contact_phone text not null default '', blood_type text not null default '', medical_severity text not null default 'none' check (medical_severity in ('none','low','medium','high')), medical_conditions text not null default '', allergies text not null default '', medications text not null default '', medical_notes text not null default '', allow_sos_sharing boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.driver_profiles enable row level security;
drop policy if exists driver_profiles_select_own on public.driver_profiles;
create policy driver_profiles_select_own on public.driver_profiles for select to authenticated using (auth.uid() = user_id);
drop policy if exists driver_profiles_insert_own on public.driver_profiles;
create policy driver_profiles_insert_own on public.driver_profiles for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists driver_profiles_update_own on public.driver_profiles;
create policy driver_profiles_update_own on public.driver_profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.driver_profiles to authenticated;