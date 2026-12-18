-- RUTA 360 · Fechas y control de avisos push para cambio de aceite
alter table public.maintenance_records
  add column if not exists next_due_date date,
  add column if not exists reminder_15_sent_at timestamptz,
  add column if not exists reminder_due_sent_at timestamptz,
  add column if not exists reminder_overdue_sent_at timestamptz;

create index if not exists maintenance_oil_due_date_idx
  on public.maintenance_records (next_due_date)
  where service_type = 'Cambio de aceite' and next_due_date is not null;

comment on column public.maintenance_records.next_due_date is
  'Fecha límite del próximo cambio de aceite, configurada por el conductor.';
