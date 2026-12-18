# RUTA 360 - Configuración de alertas SOS push

## Qué hace
- Cada contacto que usa RUTA 360 puede activar notificaciones en su propio teléfono.
- Cuando el conductor activa SOS, la función segura notify-sos busca los contactos consentidos por correo y envía una notificación push a sus dispositivos registrados.
- WhatsApp sigue como canal complementario y requiere confirmación manual.
- La notificación no expone datos médicos ni coordenadas en la pantalla bloqueada.

## Pasos obligatorios en Supabase
1. Ejecuta supabase/sos_push_notifications.sql en SQL Editor.
2. Despliega supabase/functions/notify-sos/index.ts como Edge Function notify-sos.
3. Configura estos Edge Function Secrets:
   - VAPID_PUBLIC_KEY: BGeYuoj6AZlWol66UNXty-vsqPBT9pIf2T-7psnzdTQEacCNSrLh_pk8mnoXXlvDoDUruEAwZ95HA8yxnLZIMdA
   - VAPID_PRIVATE_KEY: añade la clave privada entregada al propietario; nunca la publiques en GitHub.
   - VAPID_SUBJECT: un correo real de soporte, en formato mailto:correo@dominio.cl
4. Supabase debe proporcionar SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY a la función.

## Cómo habilitarlo
1. Cada destinatario debe tener una cuenta RUTA 360 con el mismo correo que el conductor guarda en su contacto SOS.
2. Cada destinatario inicia sesión en su teléfono, abre Mi perfil SOS y pulsa ACTIVAR NOTIFICACIONES EN ESTE TELÉFONO.
3. El conductor guarda el correo del destinatario como contacto y confirma su consentimiento.
4. Al activar SOS, se envía push a los dispositivos registrados. WhatsApp continúa como respaldo.

## Límites
Push requiere internet y HTTPS. Android puede silenciar notificaciones por permisos, No molestar o ahorro de batería. No reemplaza llamadas de emergencia ni garantiza entrega instantánea.
