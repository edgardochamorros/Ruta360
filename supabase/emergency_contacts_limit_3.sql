-- RUTA 360 · Permitir hasta 3 contactos de emergencia por usuario
-- Conserva todos los contactos existentes. Ejecutar en Supabase SQL Editor.

do $$
declare
  c record;
  user_att smallint;
begin
  select attnum into user_att
  from pg_attribute
  where attrelid = 'public.emergency_contacts'::regclass
    and attname = 'user_id'
    and not attisdropped;

  -- Elimina restricciones UNIQUE antiguas que hacían único user_id.
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.emergency_contacts'::regclass
      and contype = 'u'
      and conkey = array[user_att]::smallint[]
  loop
    execute format('alter table public.emergency_contacts drop constraint %I', c.conname);
  end loop;

  -- Elimina índices UNIQUE independientes sobre user_id (no índices de PK/constraints).
  for c in
    select ns.nspname as schema_name, idx.relname as index_name
    from pg_index i
    join pg_class tbl on tbl.oid = i.indrelid
    join pg_class idx on idx.oid = i.indexrelid
    join pg_namespace ns on ns.oid = idx.relnamespace
    where i.indrelid = 'public.emergency_contacts'::regclass
      and i.indisunique
      and not i.indisprimary
      and i.indnkeyatts = 1
      and i.indkey[0] = user_att
      and not exists (
        select 1 from pg_constraint con where con.conindid = i.indexrelid
      )
  loop
    execute format('drop index %I.%I', c.schema_name, c.index_name);
  end loop;
end $$;

create or replace function public.ruta360_limit_emergency_contacts()
returns trigger
language plpgsql
as $$
declare
  current_count integer;
begin
  -- Serializa inserciones del mismo usuario para respetar el máximo.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select count(*) into current_count
  from public.emergency_contacts
  where user_id = new.user_id
    and (tg_op = 'INSERT' or id <> new.id);

  if current_count >= 3 then
    raise exception 'Cada usuario puede registrar como máximo 3 contactos de emergencia.';
  end if;

  return new;
end;
$$;

drop trigger if exists ruta360_max_three_emergency_contacts on public.emergency_contacts;
create trigger ruta360_max_three_emergency_contacts
before insert or update of user_id on public.emergency_contacts
for each row execute function public.ruta360_limit_emergency_contacts();

notify pgrst, 'reload schema';
