-- RUTA 360 · Programación diaria de avisos de cambio de aceite
-- Ejecutar UNA SOLA VEZ en Supabase > SQL Editor después de desplegar la función.
-- Antes: reemplaza ambos valores de ejemplo por tu URL de proyecto y un secreto largo propio.
-- El mismo secreto debe configurarse en Edge Function Secrets como MAINTENANCE_CRON_SECRET.
-- No compartas ese secreto públicamente.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Guarda la URL y el secreto en Supabase Vault (no en el código de la app).
select vault.create_secret(
  'https://TU-PROYECTO.supabase.co',
  'ruta360_project_url'
);

select vault.create_secret(
  'REEMPLAZA_POR_UN_SECRETO_LARGO_Y_ALEATORIO',
  'ruta360_maintenance_cron_secret'
);

-- Evita crear dos trabajos con el mismo nombre al volver a ejecutar esta sección.
select cron.unschedule(jobid)
from cron.job
where jobname = 'ruta360-oil-reminders';

select cron.schedule(
  'ruta360-oil-reminders',
  '0 12 * * *',
  $job$
  select net.http_post(
    url := (
      select decrypted_secret
      from vault.decrypted_secrets
      where name = 'ruta360_project_url'
      limit 1
    ) || '/functions/v1/maintenance-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'ruta360_maintenance_cron_secret'
        limit 1
      )
    ),
    body := '{}'::jsonb
  );
  $job$
);
