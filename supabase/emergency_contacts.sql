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
