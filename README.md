🏍️ RUTA 360 — EN RUTA

Tu ruta. Tu seguridad. Tu universo.

RUTA 360 es una plataforma tecnológica integral diseñada para conductores de Chile. Su objetivo es reunir en una sola aplicación herramientas de seguridad vial, asistencia, gestión vehicular, comunicación y prevención de emergencias.

La aplicación busca acompañar al conductor antes, durante y después de cada viaje.

---

🌎 1. VISIÓN DEL PROYECTO

Crear una aplicación gratuita, pública y multiplataforma que permita a los conductores:

- Viajar con mayor seguridad.
- Gestionar sus vehículos.
- Registrar mantenimientos.
- Encontrar lugares seguros y servicios en carretera.
- Crear grupos de viaje.
- Comunicarse con otros conductores.
- Compartir información de emergencia.
- Recibir y comunicar alertas viales.
- Acceder rápidamente a herramientas de asistencia.

Objetivo: construir un ecosistema digital de seguridad y asistencia para todos los conductores de Chile.

---

🧭 2. MÓDULOS PRINCIPALES

1. Perfil del conductor

- Registro e inicio de sesión.
- Información personal.
- Fotografía de perfil.
- Datos de contacto.
- Configuración de privacidad.

2. Ficha médica y emergencia

- Grupo sanguíneo.
- Alergias.
- Enfermedades y antecedentes relevantes.
- Medicamentos importantes.
- Contacto de emergencia.
- Clasificación de información según gravedad.
- Acceso rápido a información prioritaria.

La información médica será voluntaria y deberá contar con protección de acceso y privacidad.

3. Gestión de vehículos

- Registro de automóviles y motocicletas.
- Marca, modelo y año.
- Patente.
- Número VIN cuando corresponda.
- Documentación del vehículo.
- Historial de uso y mantenimiento.

4. Mantenimiento

- Cambio de aceite.
- Filtros.
- Neumáticos.
- Frenos.
- Batería.
- Cadena y transmisión.
- Revisiones técnicas.
- Historial de servicios.
- Recordatorios por fecha o kilometraje.

5. Rutas y viajes

- Planificación de recorridos.
- Distancias y tiempos estimados.
- Paradas recomendadas.
- Lugares de descanso.
- Estaciones de servicio.
- Talleres y asistencia.
- Información útil para viajes largos.

6. Lugares seguros

- Puntos de descanso.
- Estaciones de combustible.
- Hospitales y centros médicos.
- Carabineros.
- Talleres mecánicos.
- Servicios de emergencia.
- Puntos de asistencia en carretera.

7. Comunidad y grupos

- Crear grupos de conductores.
- Unirse a grupos existentes.
- Organizar viajes.
- Compartir ubicaciones.
- Consultar integrantes.
- Coordinar salidas y recorridos.

8. Radio de ruta

- Comunicación grupal.
- Canales de comunicación.
- Sistema de comunicación estilo VHF.
- Coordinación durante viajes.
- Herramientas de comunicación en grupo.

9. Emergencias SOS

- Acceso rápido a emergencias.
- Compartir ubicación cuando esté autorizado.
- Mostrar información médica prioritaria.
- Contactar personas de emergencia.
- Facilitar la asistencia al conductor.

El botón SOS deberá contar con mecanismos para evitar activaciones accidentales.

10. Reportes y alertas

- Accidentes.
- Peligros en carretera.
- Obstáculos.
- Condiciones de tránsito.
- Alertas comunitarias.
- Información compartida entre conductores.

---

🎨 3. IDENTIDAD VISUAL

La aplicación utilizará una identidad tecnológica futurista.

Características:

- Azul noche y negro.
- Neón turquesa.
- Azul eléctrico.
- Paneles tipo cristal.
- Efectos luminosos.
- Iconografía propia.
- Botón SOS rojo.
- Diseño adaptable a teléfonos y computadores.

Identidad: EN RUTA — RUTA 360.

---

⚙️ 4. TECNOLOGÍAS

GitHub

Repositorio principal y almacenamiento del código fuente.

Vercel

Publicación y alojamiento de la aplicación.

Supabase

Backend de la plataforma:

- Base de datos PostgreSQL.
- Autenticación.
- Gestión de usuarios.
- Almacenamiento de archivos.
- Políticas de seguridad.
- Sincronización de información.

PWA

Aplicación web progresiva:

- Instalación en Android y dispositivos compatibles.
- Icono propio.
- Experiencia de aplicación.
- Caché de recursos.
- Preparación para funcionalidades sin conexión.

---

📁 5. ESTRUCTURA DEL PROYECTO

Ruta360/
│
├── index.html
├── style.css
├── app.js
├── manifest.json
├── sw.js
└── README.md

Función de cada archivo

Archivo| Función
index.html| Estructura principal
style.css| Diseño e interfaz
app.js| Lógica e interacciones
manifest.json| Configuración PWA
sw.js| Service Worker y caché
README.md| Documentación general

---

🔐 6. SEGURIDAD Y PRIVACIDAD

La plataforma deberá implementar:

- Autenticación segura.
- Protección de datos personales.
- Políticas RLS en Supabase.
- Acceso autorizado a fichas médicas.
- Protección de información de emergencia.
- Permisos de ubicación.
- Validación de datos.
- Control de acceso a grupos.
- Protección de archivos y documentos.

Los datos médicos y personales no deberán ser públicos por defecto.

---

📱 7. ACCESO Y DISPONIBILIDAD

RUTA 360 está proyectada como una aplicación gratuita y de acceso público.

Objetivos:

- Android.
- iPhone.
- Computadores.
- Instalación mediante navegador.
- Acceso desde cualquier región de Chile.

La disponibilidad de cada función dependerá de los servicios y permisos necesarios.

---

🛠️ 8. ESTADO DEL DESARROLLO

Primera etapa: estructura

- [x] Crear repositorio GitHub.
- [x] Crear index.html.
- [x] Crear style.css.
- [x] Crear app.js.
- [x] Crear manifest.json.
- [x] Crear sw.js.
- [x] Crear README.md.

Segunda etapa: infraestructura

- [ ] Configurar Vercel.
- [ ] Conectar Supabase.
- [ ] Configurar autenticación.
- [ ] Crear base de datos.
- [ ] Configurar políticas de seguridad.

Tercera etapa: funcionalidades

- [ ] Perfiles de conductores.
- [ ] Fichas médicas.
- [ ] Gestión vehicular.
- [ ] Mantenimiento.
- [ ] Rutas y mapas.
- [ ] Lugares seguros.
- [ ] Comunidad.
- [ ] Radio de ruta.
- [ ] Emergencias SOS.
- [ ] Reportes y alertas.

Cuarta etapa: publicación

- [ ] Pruebas en Android.
- [ ] Pruebas en iPhone.
- [ ] Pruebas de seguridad.
- [ ] Optimización.
- [ ] Publicación oficial.

---

🇨🇱 9. PROPÓSITO

RUTA 360 nace con una idea:

Que ningún conductor tenga que enfrentar solo una emergencia en carretera por falta de información, comunicación o asistencia.

Una comunidad conectada puede contribuir a viajes más seguros.

---

RUTA 360

EN RUTA — TECNOLOGÍA PARA CADA KILÓMETRO.

Proyecto de desarrollo independiente orientado al beneficio de los conductores de Chile.


---

## RADIO DE RUTA — versión inicial mejorada

El módulo utiliza Supabase Realtime para señalización/presencia y WebRTC para audio directo entre navegadores.

- El botón PTT transmite mientras se mantiene presionado y silencia al soltar, cancelar el toque, cambiar de aplicación o perder el foco.
- El micrófono comienza silenciado.
- Se encolan candidatos ICE que llegan antes de la descripción remota, para reducir fallos de negociación.
- Se muestra aviso cuando el navegador pierde internet o el canal se cierra. La recuperación completa puede requerir salir y volver a entrar.
- Está pensado para grupos pequeños (hasta 6 participantes), pero ese límite se informa y no constituye un control de acceso estricto.
- Requiere sesión, HTTPS, permiso de micrófono e internet.
- La conexión usa un servidor STUN público. No incluye TURN: algunas redes móviles, NAT o firewalls impedirán conectar audio hasta integrar un relay TURN.
- El código de seis caracteres sirve para encontrar el canal, pero **no es una contraseña ni una garantía de privacidad**. No compartas información sensible en esta versión.
- La radio depende de internet y no sustituye equipos VHF ni servicios oficiales de emergencia. No debe usarse como único medio para pedir ayuda ni manipularse mientras se conduce.

La comunicación todavía necesita pruebas entre dos o más teléfonos reales antes de considerarse operativa.
