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
