# Configuración de Google Places para RUTA 360

El buscador muestra los establecimientos dentro de RUTA 360. Google Maps solo se abre cuando el usuario pulsa **CÓMO LLEGAR**.

## Secreto requerido en Vercel

Añadir **GOOGLE_PLACES_API_KEY** como variable de entorno tipo Secret. No escribir la clave en GitHub, HTML ni JavaScript del navegador.

https://vercel.com/edgardochamorros-2297/ruta360/settings/environment-variables

## Obtener una clave

Google permite probar Places API (New) con una Maps Demo Key sin configurar una cuenta de facturación, sujeta a límites diarios. Instrucciones:
https://developers.google.com/maps/documentation/places/web-service/get-api-key

Para uso de producción, Google exige un proyecto de Google Cloud, Places API (New) habilitada y una cuenta de facturación vinculada. No habilitar facturación ni contratar servicios sin autorización explícita.

## Control de consumo

- Una solicitud por búsqueda explícita del usuario.
- Máximo 10 resultados por solicitud.
- Solo se solicitan identificador, nombre, dirección, ubicación y tipo.
- Radio de preferencia de 5 km cuando hay GPS.
- No se almacenan ni se cachean resultados de Places.
- Configurar cuotas por día y alertas de presupuesto en Google Cloud. Las alertas notifican; no detienen por sí solas el gasto.

El endpoint `/api/places` usa exclusivamente la variable de entorno secreta del servidor.