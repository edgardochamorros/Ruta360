# RUTA 360 - Configuración opcional de alertas SOS push

## Qué hace
- Cada contacto que usa RUTA 360 puede activar notificaciones en su propio teléfono.
- Cuando el conductor activa SOS, la función segura notify-sos busca los contactos consentidos por correo y envía una notificación push a sus dispositivos registrados.
- WhatsApp y SMS se preparan directamente en el teléfono del conductor; el destinatario no necesita instalar RUTA 360 ni crear una cuenta. El conductor confirma cada envío.
- El SMS no genera cargos de RUTA 360, pero puede consumir el paquete de mensajes del operador o tener el costo habitual del plan.
- La notificación no expone datos médicos ni coordenadas en la pantalla bloqueada.

## Pasos obligatorios en Supabase
1. Ejecuta supabase/sos_push_notifications.sql en SQL Editor.
2. Despliega supabase/functions/notify-sos/index.ts como Edge Function notify-sos.
3. Configura estos Edge Function Secrets:
   - VAPID_PUBLIC_KEY: BIUNjByEoV7e-lPstQglfF7RV91ckrTW1PEWg5EcGtb8tSMLStPCb7vw_IOmK1mpdNAce2Gwl0_sTc4qgGBbh-A
   - VAPID_PRIVATE_KEY: añade la clave privada entregada al propietario; nunca la publiques en GitHub.
   - VAPID_SUBJECT: un correo real de soporte, en formato mailto:correo@dominio.cl
4. Supabase debe proporcionar SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY a la función.

## Cómo habilitarlo (opcional)
Este módulo push es un complemento para destinatarios que sí usan RUTA 360. No es necesario para recibir los avisos por WhatsApp o SMS.
1. Cada destinatario debe tener una cuenta RUTA 360 con el mismo correo que el conductor guarda en su contacto SOS.
2. Cada destinatario inicia sesión en su teléfono, abre Mi perfil SOS y pulsa ACTIVAR NOTIFICACIONES EN ESTE TELÉFONO.
3. El conductor guarda el correo del destinatario como contacto y confirma su consentimiento.
4. Al activar SOS, se intenta enviar push a los dispositivos registrados. WhatsApp y SMS permanecen disponibles sin que el destinatario instale la app.

## Límites
Push requiere internet, HTTPS y que el destinatario instale/configure RUTA 360. WhatsApp requiere confirmación del conductor. SMS abre la aplicación de mensajes con el texto preparado y también requiere que el conductor confirme el envío; el costo depende del plan móvil. Android puede silenciar notificaciones por permisos, No molestar o ahorro de batería. No reemplaza llamadas de emergencia ni garantiza entrega instantánea.
