-- EN RUTA 360 · Grupos de ruta e invitaciones + controles comunitarios
-- Ejecutar una vez en Supabase SQL Editor. No elimina ni modifica registros existentes.
create extension if not exists pgcrypto;

create table if not exists public.route_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 60),
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);
create table if not exists public.route_group_members (
  group_id uuid not null references public.route_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (group_id,user_id)
);
create index if not exists route_group_members_user_idx on public.route_group_members(user_id);

create or replace function public.is_route_group_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.route_group_members m where m.group_id=p_group_id and m.user_id=auth.uid()); $$;
revoke all on function public.is_route_group_member(uuid) from public;
grant execute on function public.is_route_group_member(uuid) to authenticated;

alter table public.route_groups enable row level security;
alter table public.route_group_members enable row level security;
drop policy if exists "route groups visible to members" on public.route_groups;
create policy "route groups visible to members" on public.route_groups for select to authenticated
using (owner_id=auth.uid() or public.is_route_group_member(id));
drop policy if exists "users create own route groups" on public.route_groups;
create policy "users create own route groups" on public.route_groups for insert to authenticated with check (owner_id=auth.uid());
drop policy if exists "owners update route groups" on public.route_groups;
create policy "owners update route groups" on public.route_groups for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
drop policy if exists "owners delete route groups" on public.route_groups;
create policy "owners delete route groups" on public.route_groups for delete to authenticated using (owner_id=auth.uid());

drop policy if exists "members can view group roster" on public.route_group_members;
create policy "members can view group roster" on public.route_group_members for select to authenticated
using (public.is_route_group_member(group_id));
drop policy if exists "group owners add themselves" on public.route_group_members;
create policy "group owners add themselves" on public.route_group_members for insert to authenticated
with check (user_id=auth.uid() and role='owner' and exists(select 1 from public.route_groups g where g.id=group_id and g.owner_id=auth.uid()));

create or replace function public.join_route_group(p_invite_code text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_group_id uuid;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión.'; end if;
  select id into v_group_id from public.route_groups where invite_code=upper(trim(p_invite_code));
  if v_group_id is null then raise exception 'Código de invitación no válido.'; end if;
  insert into public.route_group_members(group_id,user_id,role)
  values(v_group_id,auth.uid(),'member')
  on conflict(group_id,user_id) do nothing;
  return v_group_id;
end;
$$;
revoke all on function public.join_route_group(text) from public;
grant execute on function public.join_route_group(text) to authenticated;
grant select,insert,update,delete on public.route_groups to authenticated;
grant select,insert on public.route_group_members to authenticated;

-- Añade el nuevo tipo de reporte sin borrar alertas anteriores.
alter table public.road_reports drop constraint if exists road_reports_category_check;
alter table public.road_reports add constraint road_reports_category_check
check (category in ('accident','hazard','vehicle','congestion','closure','works','weather','road','services','official','police','other'));

notify pgrst, 'reload schema';
