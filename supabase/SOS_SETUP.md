# RUTA 360 · Activación de notificaciones SOS

La aplicación ya contiene:
- Agenda privada de contactos con nombre, relación, teléfono y correo.
- Consentimiento confirmado por el usuario que registra cada contacto.
- Función Edge autenticada que consulta solo el evento SOS del usuario y envía SMS/correo.
- Envío de información médica únicamente cuando `driver_profiles.allow_sos_sharing` está activado.

## 1. Ejecutar el SQL de contactos

En Supabase → SQL Editor, ejecutar el contenido de `supabase/emergency_contacts.sql`.

No elimina ni modifica las tablas existentes.

## 2. Crear y verificar proveedores

Se requieren cuentas propias:
- Twilio: cuenta habilitada para enviar SMS a Chile, número remitente compatible y saldo/configuración vigente.
- Resend: dominio o remitente de correo verificado.

La disponibilidad, tarifas y restricciones de SMS dependen de los proveedores y del país.

## 3. Guardar secretos en Supabase

Nunca pegar estas claves en `app.js`, HTML, GitHub público ni variables visibles del navegador.

Desde la terminal con Supabase CLI vinculada al proyecto:

```sh
supabase secrets set TWILIO_ACCOUNT_SID=TU_ACCOUNT_SID
supabase secrets set TWILIO_AUTH_TOKEN=TU_AUTH_TOKEN
supabase secrets set TWILIO_FROM_NUMBER=+NUMERO_TWILIO
supabase secrets set RESEND_API_KEY=TU_RESEND_API_KEY
supabase secrets set SOS_FROM_EMAIL="RUTA 360 <alertas@tu-dominio-verificado.cl>"
```

Supabase ya proporciona `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` a las Edge Functions desplegadas. No crear variables públicas con la service role key.

## 4. Desplegar la función

Desde la raíz del repositorio, con Supabase CLI autenticada y el proyecto vinculado:

```sh
supabase functions deploy send-sos
```

El archivo `supabase/config.toml` exige JWT válido para invocar la función.

## 5. Probar de forma controlada

1. Agregar primero un contacto de prueba que haya aceptado recibir mensajes.
2. Verificar que teléfono y correo estén correctos.
3. No probar con números de emergencia ni enviar falsas alertas a servicios públicos.
4. Activar SOS en un lugar seguro y comprobar SMS, correo y ubicación recibida.
5. Confirmar también el caso de proveedor sin saldo, credenciales inválidas o falta de cobertura.

## Comportamiento y límites

- La app registra el evento GPS en `emergency_events` y solicita el envío automático.
- La función devuelve el resultado de cada canal; un envío aceptado por el proveedor no garantiza que el destinatario lo haya leído.
- La llamada telefónica directa sigue siendo una acción manual del usuario desde el botón LLAMAR.
- SMS y correo requieren internet en el teléfono al activar SOS y que la Edge Function esté desplegada.
- El SOS no reemplaza llamar a SAMU 131, Bomberos 132 o Carabineros 133 cuando corresponda.
