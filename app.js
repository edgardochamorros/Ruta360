/* RUTA 360 · Autenticación y navegación */
document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);
  const authScreen = $("authScreen");
  const appScreen = $("appScreen");
  const authForm = $("authForm");
  const authMessage = $("authMessage");
  const authSubmit = $("authSubmit");
  const toggleAuthMode = $("toggleAuthMode");
  const forgotPassword = $("forgotPassword");
  const togglePasswordVisibility = $("togglePasswordVisibility");
  const authPassword = $("authPassword");
  let authMode = "login";
  let busy = false;
  let activeUserId = null;
  let restoredStateForUser = null;
  const APP_STATE_PREFIX = "ruta360:app-state:v1:";
  const RADIO_STATE_PREFIX = "ruta360:radio-state:v1:";
  function readLocalState(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (_) { return null; }
  }
  function writeLocalState(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {
      console.warn("RUTA 360: no se pudo guardar el estado local.", error);
    }
  }
  function saveAppState(extra = {}) {
    if (!activeUserId || appScreen.hidden) return;
    const moduleKey = $("moduleView")?.hidden ? null :
      Object.keys(modules).find(key => modules[key].title === $("moduleTitle")?.textContent) || null;
    const tripView = moduleKey === "viajes" && $("savedTripsScreen")
      ? ($("savedTripsScreen").hidden ? "manage" : "select") : "manage";
    writeLocalState(APP_STATE_PREFIX + activeUserId, {
      view: moduleKey ? "module" : "home",
      module: moduleKey,
      tripView,
      scrollY: window.scrollY || 0,
      updatedAt: Date.now(),
      ...extra
    });
  }
  function restoreAppState(user) {
    const saved = readLocalState(APP_STATE_PREFIX + user.id);
    if (!saved || !saved.module || !modules[saved.module] || saved.view !== "module") {
      showHome();
      return;
    }
    openModule(saved.module, saved.tripView === "select" ? "select" : "manage");
    const scrollY = Number(saved.scrollY) || 0;
    requestAnimationFrame(() => window.scrollTo({ top: scrollY, behavior: "instant" }));
  }
  // Brújula real del dispositivo: solo muestra rumbo cuando el sensor lo entrega.
  const compassRose = $("compassRose");
  const compassStatus = $("compassStatus");
  const compassDegrees = $("compassDegrees");
  const compassDirection = $("compassDirection");
  let compassListening = false;
  function renderCompassHeading(heading) {
    if (!Number.isFinite(heading)) return;
    const normalized = ((heading % 360) + 360) % 360;
    const labels = ["N","NE","E","SE","S","SO","O","NO"];
    const label = labels[Math.round(normalized / 45) % 8];
    if (compassRose) compassRose.style.transform = "rotate(" + (-normalized) + "deg)";
    if (compassDegrees) compassDegrees.textContent = String(Math.round(normalized)).padStart(3,"0") + "°";
    if (compassDirection) compassDirection.textContent = label;
    if (compassStatus) compassStatus.textContent = "BRÚJULA ACTIVA · RUMBO " + label + " · " + Math.round(normalized) + "°";
  }
  function handleCompassEvent(event) {
    let heading = Number.isFinite(event.webkitCompassHeading) ? event.webkitCompassHeading :
      (event.absolute === true && Number.isFinite(event.alpha) ? 360 - event.alpha : null);
    if (heading !== null) renderCompassHeading(heading);
  }
  function startCompass() {
    if (compassListening) return;
    window.addEventListener("deviceorientationabsolute", handleCompassEvent, true);
    window.addEventListener("deviceorientation", handleCompassEvent, true);
    compassListening = true;
    if (compassStatus) compassStatus.textContent = "BRÚJULA · BUSCANDO SENSOR DE ORIENTACIÓN";
    setTimeout(() => {
      if (compassStatus && compassStatus.textContent.includes("BUSCANDO")) {
        compassStatus.textContent = "SENSOR NO DISPONIBLE · REVISA PERMISOS Y CALIBRACIÓN DEL TELÉFONO";
      }
    }, 4500);
  }
  const compassButton = $("compassCalibrate");
  if (compassButton) compassButton.addEventListener("click", async () => {
    try {
      if (typeof DeviceOrientationEvent !== "undefined" &&
          typeof DeviceOrientationEvent.requestPermission === "function") {
        const permission = await DeviceOrientationEvent.requestPermission();
        if (permission !== "granted") {
          if (compassStatus) compassStatus.textContent = "PERMISO DE BRÚJULA NO CONCEDIDO";
          return;
        }
      }
      startCompass();
      if (compassStatus) compassStatus.textContent = "BRÚJULA ACTIVADA · MUEVE EL TELÉFONO EN FORMA DE OCHO PARA CALIBRAR";
    } catch (error) {
      if (compassStatus) compassStatus.textContent = "NO SE PUDO ACTIVAR EL SENSOR DE ORIENTACIÓN";
    }
  });
  startCompass();


  const modules = {
    viajes: { icon: "🧭", title: "Rutas y viajes", html: `
      <p>Crea y guarda aquí tus recorridos. Después, desde <strong>INICIAR VIAJE</strong>, podrás elegir uno de tus viajes guardados y comenzar la navegación.</p>
      <div id="tripsModule">
        <form id="tripForm" class="trip-form" hidden>
          <h3>PLANIFICAR UN VIAJE</h3>
          <section class="trip-ready-panel" aria-labelledby="tripReadyTitle">
            <div class="trip-ready-heading">
              <div><span class="trip-ready-kicker">RUTA 360 · MODO VIAJE</span><strong id="tripReadyTitle">ANTES DE SALIR</strong></div>
              <span id="tripReadyCount" class="trip-ready-count">0/6</span>
            </div>
            <div class="trip-ready-track" role="progressbar" aria-label="Preparación del viaje" aria-valuemin="0" aria-valuemax="6" aria-valuenow="0" id="tripReadyProgress"><span id="tripReadyBar"></span></div>
            <p id="tripReadySummary" class="trip-ready-summary" aria-live="polite">Marca lo que ya revisaste para preparar tu salida.</p>
            <div class="trip-ready-checklist">
              <label><input type="checkbox" data-trip-check="vehicle"> <span><strong>Vehículo revisado</strong><small>Neumáticos, frenos, luces y niveles.</small></span></label>
              <label><input type="checkbox" data-trip-check="fuel"> <span><strong>Combustible y autonomía</strong><small>Planifica dónde volverás a cargar.</small></span></label>
              <label><input type="checkbox" data-trip-check="documents"> <span><strong>Documentos vigentes</strong><small>Licencia, identificación y documentos del vehículo.</small></span></label>
              <label><input type="checkbox" data-trip-check="equipment"> <span><strong>Equipo de seguridad</strong><small>Casco, protección, botiquín y elementos reflectantes.</small></span></label>
              <label><input type="checkbox" data-trip-check="route"> <span><strong>Ruta y condiciones revisadas</strong><small>Consulta alertas, clima y estado del camino antes de partir.</small></span></label>
              <label><input type="checkbox" data-trip-check="contact"> <span><strong>Contacto informado</strong><small>Comparte tu destino y hora estimada con alguien de confianza.</small></span></label>
            </div>
            <button id="tripReadyReset" class="trip-ready-reset" type="button">RESTABLECER LISTA</button>
            <p class="trip-ready-disclaimer">La lista es una ayuda de preparación; no verifica automáticamente el estado del vehículo, clima ni carretera.</p>
          </section>
          <section class="offline-nav-panel" aria-labelledby="offlineNavTitle">
            <div class="offline-nav-heading"><div><span class="offline-nav-kicker">MODO VIAJE PROTEGIDO</span><strong id="offlineNavTitle">ÚLTIMO PUNTO CONOCIDO</strong></div><span class="offline-nav-signal">GPS · SIN INTERNET</span></div>
            <p class="offline-nav-intro">Registra el último punto GPS en este teléfono. La navegación sin conexión todavía no está activa: primero debes elegir una ruta real y guardar su trazado.</p>
            <div class="offline-nav-actions"><button id="offlineGpsStart" class="primary-button" type="button">ACTIVAR REGISTRO GPS</button><button id="offlineGpsStop" class="secondary-button" type="button" disabled>DETENER</button></div>
            <p id="offlineGpsStatus" class="module-note" role="status" aria-live="polite">Todavía no hay una posición guardada en este dispositivo.</p>
            <div class="offline-route-status" id="offlineRouteStatus" role="status" aria-live="polite">
              <strong>PROYECCIÓN POR RUTA: PENDIENTE</strong>
              <span>Primero debemos calcular las alternativas del recorrido, permitirte elegir una y guardar su trazado en el teléfono antes de salir.</span>
            </div>
            <p class="offline-nav-warning">Por seguridad, RUTA 360 no mostrará una posición futura calculada en línea recta. La estimación solo se habilitará cuando exista una ruta real seleccionada y almacenada sin conexión. Incluso entonces será una proyección, no una posición GPS confirmada.</p>
          </section>
          <label for="tripName">Nombre del viaje</label>
          <input id="tripName" maxlength="80" placeholder="Ej. Iquique a San Pedro" required>
          <label for="tripOrigin">Origen</label>
          <input id="tripOrigin" maxlength="120" placeholder="Ciudad o dirección de salida" required>
          <label for="tripDestination">Destino</label>
          <input id="tripDestination" maxlength="120" placeholder="Ciudad o dirección de llegada" required>
          <section class="route-prep-panel" aria-labelledby="routePrepTitle">
            <div class="route-prep-heading">
              <div><span class="route-prep-kicker">PLANIFICADOR DE RECORRIDO</span><strong id="routePrepTitle">ELEGIR RUTA Y PREPARAR SIN CONEXIÓN</strong></div>
              <span class="route-prep-badge">ETAPA 1</span>
            </div>
            <p class="route-prep-intro">Este será el flujo antes de iniciar tu viaje. RUTA 360 no marcará una ruta como descargada hasta guardar su trazado real en el dispositivo.</p>
            <ol class="route-prep-steps">
              <li class="route-prep-step is-current"><span class="route-prep-number">1</span><span><strong>Definir origen y destino</strong><small>Completa los campos de este viaje.</small></span><em>DATOS</em></li>
              <li class="route-prep-step is-pending"><span class="route-prep-number">2</span><span><strong>Calcular y elegir alternativa</strong><small>Comparar recorridos reales, distancia y duración.</small></span><em>PENDIENTE</em></li>
              <li class="route-prep-step is-pending"><span class="route-prep-number">3</span><span><strong>Guardar trazado en el teléfono</strong><small>Comprobar que la ruta quede disponible sin internet.</small></span><em>PENDIENTE</em></li>
            </ol>
            <p class="route-prep-safety">La proyección fuera de cobertura permanecerá desactivada hasta completar las etapas 2 y 3. El GPS local y una estimación de ruta nunca se mostrarán como si fueran lo mismo.</p>
          </section>
          <label for="tripDate">Fecha de salida (opcional)</label>
          <input id="tripDate" type="date">
          <section class="info-tile" style="margin:14px 0">
            <strong>RADIO DE ALERTAS DEL VIAJE</strong>
            <p>Elige cómo quieres recibir alertas cercanas antes de salir.</p>
            <label for="tripAlertRadiusMode">Modo de selección</label>
            <select id="tripAlertRadiusMode">
              <option value="auto">AUTOMÁTICO · según la zona</option>
              <option value="manual">MANUAL · yo elijo</option>
            </select>
            <label for="tripAlertRadiusManual">Radio manual</label>
            <select id="tripAlertRadiusManual">
              <option value="4">4 kilómetros</option>
              <option value="10">10 kilómetros</option>
            </select>
            <small id="tripAlertRadiusHelp">Automático: 4 km en zonas muy pobladas y 10 km en zonas abiertas o rurales.</small>
          </section>
          <label for="tripNotes">Notas y paradas (opcional)</label>
          <textarea id="tripNotes" rows="3" maxlength="1000" placeholder="Paradas, combustible, observaciones..."></textarea>
          <button class="primary-button" type="submit">GUARDAR VIAJE</button>
          <p id="tripFeedback" class="module-note" role="status" aria-live="polite"></p>
        </form>
        <div class="trips-list" id="savedTripsScreen">
          <h3>¿QUÉ VIAJE VAS A REALIZAR?</h3>
          <button class="secondary-button trips-refresh" type="button" data-refresh-trips>ACTUALIZAR VIAJES</button>
          <div id="tripsList"><p class="module-note">Cargando tus viajes...</p></div>
        </div>
      </div>` },
    vehiculo: { icon: "🚗", title: "Mi vehículo", html: `
      <p>Tu espacio para organizar los datos y el mantenimiento del vehículo.</p>
      <div class="module-grid">
        <article class="info-tile"><strong>Ficha del vehículo</strong><span>Marca, modelo, año, patente y kilometraje.</span></article>
        <article class="info-tile"><strong>Mantenimiento</strong><span>Registra cambios de aceite, neumáticos, frenos y revisiones.</span></article>
      </div><p class="module-note">Todavía no hay registros cargados en esta pantalla.</p>` },
    comunidad: { icon: "👥", title: "Comunidad", html: `
      <p>Organiza salidas, comparte un código de invitación y coordina a tus compañeros de ruta.</p>
      <section class="data-form community-groups"><h3>CREAR UN GRUPO DE RUTA</h3><label for="routeGroupName">Nombre del grupo</label><input id="routeGroupName" maxlength="60" placeholder="Ej. Ruta al altiplano"><button id="routeGroupCreate" class="primary-button" type="button">CREAR GRUPO</button><p id="routeGroupCreateFeedback" class="module-note" role="status"></p></section>
      <section class="data-form community-groups"><h3>UNIRME A UN GRUPO</h3><label for="routeGroupInvite">Código de invitación</label><input id="routeGroupInvite" maxlength="8" autocapitalize="characters" placeholder="Ej. K7M4P9Q2"><button id="routeGroupJoin" class="secondary-button" type="button">UNIRME AL GRUPO</button><p id="routeGroupJoinFeedback" class="module-note" role="status"></p></section>
      <section class="community-groups"><div class="alerts-feed-heading"><h3>MIS GRUPOS</h3><button id="routeGroupsRefresh" class="secondary-button" type="button">↻ ACTUALIZAR</button></div><div id="routeGroupsList" class="alerts-list"><p class="module-note">Cargando grupos...</p></div></section>
      <p class="module-note">Comparte el código solo con las personas que quieras invitar. La ubicación de cada integrante no se comparte automáticamente.</p>` },
    radio: { icon: "📡", title: "Radio de ruta", html: `
      <p>COMUNICADOR DE VOZ POR INTERNET (VoIP). Permite hablar con otros usuarios de RUTA 360 mediante el micrófono del teléfono. NO se conecta a radios VHF/UHF físicas ni transmite por frecuencias de radio.</p>
      <section class="radio-console">
        <div class="radio-console-top"><span class="radio-live-dot"></span><span id="radioStatus">RADIO DESCONECTADA</span><span class="radio-tech">EN RUTA · VOZ IP</span></div>
        <div class="radio-room-create">
          <label for="radioRoomCode">CÓDIGO DEL CANAL</label>
          <div class="radio-code-row"><input id="radioRoomCode" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="Ej. A7K9Q2"><button id="radioGenerate" class="secondary-button" type="button">GENERAR</button></div>
          <div class="radio-actions"><button id="radioJoin" class="primary-button" type="button">CONECTAR / UNIRME</button><button id="radioLeave" class="radio-leave" type="button" disabled>DESCONECTAR</button></div>
        </div>
        <div class="radio-transmit">
          <div><span class="radio-small-label">TRANSMISIÓN</span><strong id="radioMicState">MICRÓFONO EN SILENCIO</strong></div>
          <button id="radioTalk" class="radio-talk" type="button" disabled>🎙️ PULSAR PARA HABLAR</button>
          <p class="module-note">Activa el micrófono solo cuando vayas a transmitir. Usa auriculares para reducir el eco.</p>
        </div>
        <div class="radio-members"><h3>INTEGRANTES CONECTADOS <span id="radioMemberCount">0</span></h3><ul id="radioMemberList"><li>Conéctate a un canal para comenzar.</li></ul><div id="radioAudioPlayers" hidden></div></div>
        <p id="radioFeedback" class="module-note" role="status" aria-live="polite">Crea un canal o ingresa un código compartido.</p>
      </section>
      <div class="warning-panel"><strong>Importante para la seguridad</strong><span>Este módulo es VOZ IP, no VHF: necesita internet, HTTPS y permiso de micrófono. No incluye servidor TURN; algunas redes móviles, Wi-Fi corporativas o NAT restrictivos pueden impedir conectar el audio. El código del canal no es una contraseña ni garantiza privacidad: compártelo solo con tu grupo. El audio puede ser simultáneo entre integrantes; todavía no hay control inteligente de turno de palabra. No es un medio de emergencia y no lo manipules mientras conduces.</span></div>` },
    perfil: { icon: "👤", title: "Mi perfil de conductor", html: `
      <p>Administra tus datos personales y de contacto. Tu información queda privada en tu cuenta.</p>
      <form id="profileForm" class="data-form"><h3>DATOS DEL CONDUCTOR</h3><div class="profile-avatar-box"><img id="profileAvatarPreview" alt="Foto de perfil" hidden><div id="profileAvatarFallback" class="profile-avatar-fallback">👤</div><label for="profileAvatarFile">FOTOGRAFÍA DE PERFIL</label><input id="profileAvatarFile" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG o WEBP · máximo 5 MB. La foto se guarda de forma privada en tu cuenta.</small><p id="profileAvatarFeedback" class="module-note" role="status" aria-live="polite"></p></div><label for="profileName">Nombre completo</label><input id="profileName" maxlength="120"><label for="profilePhone">Teléfono</label><input id="profilePhone" type="tel" maxlength="30"><label for="profileCity">Ciudad o región</label><input id="profileCity" maxlength="100"><label for="profileEmergencyName">Contacto de emergencia</label><input id="profileEmergencyName" maxlength="120"><label for="profileEmergencyPhone">Teléfono del contacto</label><input id="profileEmergencyPhone" type="tel" maxlength="30"><button class="primary-button" type="submit">GUARDAR MI PERFIL</button><p id="profileFeedback" class="module-note" role="status"></p></form>` },
    emergencia: { icon: "🩺", title: "Mi perfil SOS y salud", html: `
      <div class="warning-panel"><strong>Ficha médica privada</strong><span>Solo tú puedes consultar y modificar estos datos desde tu cuenta. No se comparten automáticamente con otros conductores.</span></div><p>Registra voluntariamente información que podría ayudar en una emergencia.</p>
      <section class="sos-action-panel">
        <strong>ASISTENCIA SOS</strong>
        <p>Al activar SOS, RUTA 360 solicitará tu GPS, guardará un registro privado e intentará enviar una notificación push a los contactos que tengan su cuenta y dispositivo registrados. También podrás avisar manualmente por WhatsApp.</p>
        <button id="sendSosButton" class="sos-button" type="button">🆘 ACTIVAR SOS Y COMPARTIR UBICACIÓN</button>
        <p id="sosStatus" class="module-note" role="status" aria-live="polite">SOS sin activar.</p>
        <div id="sosShareTargets" class="sos-share-targets" aria-live="polite"></div>
      </section>
      <section class="data-form" aria-labelledby="sosContactsTitle">
        <h3 id="sosContactsTitle">CONTACTOS DE EMERGENCIA</h3>
        <p>Agrega personas que hayan aceptado recibir avisos si activas SOS. Sus datos quedan privados en tu cuenta. Para que reciban notificación push, escribe el mismo correo con el que usarán su cuenta RUTA 360; además deberán instalar o abrir la app y activar las notificaciones en su teléfono.</p>
        <form id="sosContactForm">
          <label for="sosContactName">Nombre</label><input id="sosContactName" maxlength="120" required placeholder="Nombre de la persona">
          <label for="sosContactRelation">Relación</label><input id="sosContactRelation" maxlength="60" placeholder="Ej. Pareja, familiar, amistad">
          <label for="sosContactPhone">Teléfono con código de país</label><input id="sosContactPhone" type="tel" maxlength="30" placeholder="+56912345678">
          <label for="sosContactEmail">Correo electrónico</label><input id="sosContactEmail" type="email" maxlength="254" placeholder="persona@correo.cl">
          <label class="check-row"><input id="sosContactConsent" type="checkbox" required> Confirmo que esta persona autorizó recibir avisos SOS en estos datos.</label>
          <button class="primary-button" type="submit">AGREGAR CONTACTO</button>
          <p id="sosContactsFeedback" class="module-note" role="status" aria-live="polite"></p>
        </form>
        <div id="sosContactsList" aria-live="polite"><p class="module-note">Cargando contactos...</p></div>
      </section>
      <form id="medicalForm" class="data-form"><h3>FICHA MÉDICA DE EMERGENCIA</h3><label for="bloodType">Grupo sanguíneo</label><select id="bloodType"><option value="">No informado</option><option>O+</option><option>O-</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>No lo sé</option></select><label for="medicalSeverity">Prioridad médica</label><select id="medicalSeverity"><option value="none">Sin prioridad indicada</option><option value="low">Verde · Antecedente relevante</option><option value="medium">Amarillo · Requiere atención</option><option value="high">Rojo · Condición crítica</option></select><label for="medicalConditions">Enfermedades o condiciones</label><textarea id="medicalConditions" rows="3" maxlength="2000" placeholder="Ej. diabetes, epilepsia, hipertensión, problemas cardíacos..."></textarea><label for="medicalAllergies">Alergias</label><textarea id="medicalAllergies" rows="2" maxlength="1500"></textarea><label for="medicalMedications">Medicamentos importantes</label><textarea id="medicalMedications" rows="2" maxlength="1500"></textarea><label for="medicalNotes">Otra información importante</label><textarea id="medicalNotes" rows="3" maxlength="2000"></textarea><label class="check-row"><input id="medicalShare" type="checkbox"> Autorizo incluir estos datos médicos en los avisos SOS enviados a mis contactos.</label><button class="primary-button" type="submit">GUARDAR FICHA MÉDICA</button><p id="medicalFeedback" class="module-note" role="status"></p></form><p class="module-note">Esta ficha no realiza diagnósticos ni sustituye atención profesional. Las notificaciones push dependen del permiso, la conexión y una suscripción activa en el dispositivo del contacto. WhatsApp se abre para que confirmes el envío.</p>` },
    asistencia: { icon: "🛠️", title: "Asistencia en ruta", html: `
      <p>Encuentra ayuda para tu vehículo y accede rápidamente a los teléfonos oficiales de emergencia en Chile.</p>
      <section class="assist-panel">
        <div class="assist-heading"><span>🧰</span><div><strong>ASISTENCIA MECÁNICA</strong><small>Talleres y servicios cerca de tu ubicación</small></div></div>
        <p id="assistLocationStatus" class="module-note">Puedes buscar por categoría usando tu ubicación actual o explorar el mapa manualmente.</p>
        <button id="assistUseLocation" class="primary-button" type="button">📍 USAR MI UBICACIÓN</button>
        <div class="assist-grid">
          <a class="assist-link" data-map="taller mecánico" href="https://www.google.com/maps/search/?api=1&query=taller+mecanico" target="_blank" rel="noopener">🔧 Taller mecánico</a>
          <a class="assist-link" data-map="vulcanización" href="https://www.google.com/maps/search/?api=1&query=vulcanizacion" target="_blank" rel="noopener">🛞 Vulcanización</a>
          <a class="assist-link" data-map="grúa" href="https://www.google.com/maps/search/?api=1&query=grua+asistencia+vehicular" target="_blank" rel="noopener">🚛 Grúas</a>
          <a class="assist-link" data-map="baterías automotrices" href="https://www.google.com/maps/search/?api=1&query=baterias+automotrices" target="_blank" rel="noopener">🔋 Baterías</a>
          <a class="assist-link" data-map="repuestos de motocicleta" href="https://www.google.com/maps/search/?api=1&query=repuestos+motocicleta" target="_blank" rel="noopener">🏍️ Repuestos moto</a>
          <a class="assist-link" data-map="estaciones de servicio" href="https://www.google.com/maps/search/?api=1&query=estaciones+de+servicio" target="_blank" rel="noopener">⛽ Combustible</a>
        </div>
      </section>
      <section class="assist-panel assist-emergency">
        <div class="assist-heading"><span>🆘</span><div><strong>EMERGENCIAS EN CHILE</strong><small>Teléfonos oficiales · toca para llamar</small></div></div>
        <div class="assist-number-grid">
          <a href="tel:131"><strong>131</strong><span>SAMU · Ambulancia</span></a>
          <a href="tel:132"><strong>132</strong><span>Bomberos</span></a>
          <a href="tel:133"><strong>133</strong><span>Carabineros</span></a>
          <a href="tel:134"><strong>134</strong><span>PDI</span></a>
          <a href="tel:130"><strong>130</strong><span>CONAF · Incendios forestales</span></a>
          <a href="tel:136"><strong>136</strong><span>Socorro Andino</span></a>
          <a href="tel:137"><strong>137</strong><span>Emergencia marítima</span></a>
          <a href="tel:138"><strong>138</strong><span>Rescate aéreo</span></a>
        </div>
        <p class="module-note">Si existe peligro inmediato para la vida, llama al servicio correspondiente. La disponibilidad de cada número puede variar según cobertura y zona.</p>
      </section>
      <p class="module-note">La ubicación se solicita solo cuando tocas “Usar mi ubicación”. RUTA 360 abre los resultados en Google Maps; no verifica disponibilidad ni calidad de los proveedores.</p>` },
    lugares: { icon: "📍", title: "Lugares seguros", html: `
      <p>Encuentra establecimientos y servicios de Google Maps sin salir de RUTA 360. Google Maps solo se abrirá cuando selecciones «Cómo llegar».</p>
      <section class="places-console">
        <div class="places-location-bar"><button id="placesLocate" class="primary-button" type="button">📍 BUSCAR CERCA DE MÍ</button><span id="placesStatus" class="module-note" role="status" aria-live="polite">Activa tu ubicación para descubrir lugares próximos.</span></div>
        <div class="places-search-row"><input id="placesManual" type="search" maxlength="120" placeholder="Buscar un lugar, ciudad o sector"><button id="placesManualSearch" class="secondary-button" type="button">BUSCAR</button></div>
        <div class="places-categories" role="group" aria-label="Categorías de lugares">
          <button class="place-filter is-active" data-place-category="all" type="button">Todos</button>
          <button class="place-filter" data-place-category="fuel" type="button">⛽ Combustible</button>
          <button class="place-filter" data-place-category="workshop" type="button">🔧 Talleres</button>
          <button class="place-filter" data-place-category="health" type="button">🏥 Salud</button>
          <button class="place-filter" data-place-category="pharmacy" type="button">💊 Farmacias</button>
          <button class="place-filter" data-place-category="rest" type="button">🅿️ Descanso</button>
          <button class="place-filter" data-place-category="emergency" type="button">🚨 Emergencia</button>
        </div>
        <div class="places-results-head"><strong id="placesCount">0 LUGARES</strong><span>ORDENADOS POR DISTANCIA</span></div>
        <div id="placesResults" class="places-results"><div class="places-empty">Pulsa “Buscar cerca de mí” para cargar lugares cercanos.</div></div>
        <p class="module-note">Fuente: Google Maps. La distancia es una estimación en línea recta desde tu GPS. Confirma horarios y disponibilidad. En una emergencia, llama a los servicios oficiales.</p>
      </section>` },
    reportes: { icon: "⚠️", title: "Alertas en carretera", html: `
      <p>Comparte información útil y consulta reportes recientes de la comunidad en todo Chile.</p>
      <section class="alerts-console">
        <div class="alerts-topline"><strong>RED DE ALERTAS RUTA 360</strong><span>COMUNIDAD · CHILE</span></div>
        <section class="official-live-console">
          <div class="official-live-heading"><div><h3>ALERTAS AUTOMÁTICAS OFICIALES</h3><p class="module-note">Emergencias viales informadas por el MOP · actualización automática cada 5 minutos mientras esta sección esté abierta.</p></div><button id="refreshOfficialAlerts" class="secondary-button" type="button">↻ ACTUALIZAR</button></div>
          <p id="officialAlertsStatus" class="module-note" role="status" aria-live="polite">Conectando con la fuente oficial del MOP...</p>
          <div id="officialRoadAlertsList" class="official-road-alerts-list"><div class="places-empty">Consultando emergencias viales oficiales...</div></div>
          <small class="road-report-disclaimer">Fuente: Dirección de Vialidad · MOP. La publicación y actualización dependen de la institución. Confirma siempre las condiciones antes de viajar.</small>
        </section>
                <form id="roadReportForm" class="data-form alerts-form">
          <h3>PUBLICAR UNA ALERTA</h3>
          <label for="reportCategory">Tipo de alerta</label>
          <select id="reportCategory" required>
            <option value="accident">🚑 Accidente / emergencia</option>
            <option value="hazard">⚠️ Peligro en la vía / objeto</option>
            <option value="vehicle">🚗 Vehículo detenido / panne</option>
            <option value="congestion">🚦 Congestión / tránsito lento</option>
            <option value="closure">⛔ Corte / camino cerrado</option>
            <option value="works">🚧 Trabajos / desvío</option>
            <option value="weather">🌧️ Clima / visibilidad / viento</option>
            <option value="road">🛣️ Daño en calzada / baches</option>
            <option value="services">⛽ Servicios / asistencia</option>
            <option value="police">🚓 Control policial / fiscalización reportada</option><option value="official">🛂 Aviso oficial de fiscalización o control</option>
            <option value="other">📢 Otro aviso vial</option>
          </select>
          <label for="reportRoad">Ruta, carretera o camino</label>
          <input id="reportRoad" maxlength="120" placeholder="Ej. Ruta 5 Norte, A-16, sector..." required>
          <label for="reportArea">Sector general / kilómetro aproximado</label>
          <input id="reportArea" maxlength="120" placeholder="Ej. sector Huara, km aproximado..." required>
          <label for="reportDescription">Descripción</label>
          <textarea id="reportDescription" rows="3" maxlength="700" placeholder="Describe qué ocurre y qué deben considerar otros conductores..." required></textarea>
          <div class="alerts-location-row"><button id="reportUseLocation" class="secondary-button" type="button">📍 AÑADIR UBICACIÓN GPS</button><span id="reportLocationStatus" class="module-note">El GPS se adjuntará automáticamente al publicar si autorizas el permiso. Los avisos oficiales no publican GPS; los reportes comunitarios de controles pueden incluir ubicación para alertas de proximidad.</span></div>
          <input id="reportLat" type="hidden"><input id="reportLon" type="hidden">
          <label class="check-row"><input id="reportConfirmAccuracy" type="checkbox" required> Confirmo que el aviso es de buena fe y corresponde a información que observé o a una fuente oficial.</label>
          <button class="primary-button" type="submit">PUBLICAR ALERTA</button>
          <p id="reportFeedback" class="module-note" role="status" aria-live="polite"></p>
        </form>
        <div class="alerts-feed">
          <div class="alerts-feed-heading"><div><h3>ALERTAS RECIENTES</h3><p class="module-note">Avisos comunitarios · ordenados por fecha</p></div><button id="refreshRoadReports" class="secondary-button" type="button">↻ ACTUALIZAR</button></div>
          <div class="alerts-filter-row">
            <select id="reportFilter"><option value="all">Todas las alertas</option><option value="accident">Accidentes</option><option value="hazard">Peligros</option><option value="vehicle">Vehículos detenidos</option><option value="congestion">Congestión</option><option value="closure">Cortes</option><option value="works">Trabajos y desvíos</option><option value="weather">Clima</option><option value="road">Estado de calzada</option><option value="services">Servicios</option><option value="police">Controles reportados</option><option value="official">Avisos oficiales de fiscalización</option><option value="other">Otros</option></select>
            <select id="reportTimeFilter"><option value="24">Últimas 24 horas</option><option value="72" selected>Últimas 72 horas</option><option value="168">Últimos 7 días</option><option value="all">Todo el historial</option></select>
          </div>
          <div id="roadReportsList" class="alerts-list"><div class="places-empty">Cargando alertas...</div></div>
        </div>
        <section class="official-alerts">
          <h3>FUENTES OFICIALES DE CHILE</h3>
          <p>Consulta avisos institucionales y verifica su vigencia antes de viajar.</p>
          <a href="https://rest-sit.mop.gob.cl/arcgis/rest/services/IDE_MOP/INFRA_MOP_ONEMI/MapServer/0" target="_blank" rel="noopener noreferrer">MOP · Emergencias viales georreferenciadas ↗</a>
          <a href="https://www.mop.gob.cl/" target="_blank" rel="noopener noreferrer">Ministerio de Obras Públicas ↗</a>
          <a href="https://www.conaset.gob.cl/" target="_blank" rel="noopener noreferrer">CONASET · Seguridad vial ↗</a>
          <a href="https://www.chileatiende.gob.cl/fichas/4426/1" target="_blank" rel="noopener noreferrer">TransporteInforma · Estado del tránsito ↗</a>
          <a href="https://www.carabineros.cl/" target="_blank" rel="noopener noreferrer">Carabineros de Chile ↗</a>
          <p class="module-note">RUTA 360 no representa a estas instituciones ni confirma automáticamente sus avisos. La información del MOP puede tener actualización diferida.</p>
        </section>
        <p class="module-note alerts-safety-note">Conduce atento y no manipules el teléfono al volante. Los controles comunitarios son avisos orientativos y no verificados, con vigencia máxima de 2 horas. Respeta siempre las indicaciones de Carabineros y la normativa vigente.</p>
      </section>` }
  };

  async function initializeCommunity() {
    const create=$("routeGroupCreate");
    if(!create||create.dataset.ready==="true")return;
    create.dataset.ready="true";
    const db=window.RUTA360.supabase,list=$("routeGroupsList");
    const feedback=(id,message)=>{const el=$(id);if(el)el.textContent=message;};
    const getUser=async()=>{const {data,error}=await db.auth.getUser();if(error)throw error;if(!data.user)throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");return data.user;};
    const load=async()=>{
      list.innerHTML='<p class="module-note">Cargando tus grupos...</p>';
      try{
        const me=await getUser();
        const {data,error}=await db.from("route_group_members").select("group_id,role,joined_at,route_groups(id,name,invite_code,owner_id,created_at)").eq("user_id",me.id).order("joined_at",{ascending:false});
        if(error)throw error;
        const groups=(data||[]).map(row=>row.route_groups).filter(Boolean);
        if(!groups.length){list.innerHTML='<p class="module-note">Todavía no perteneces a ningún grupo. Crea uno o ingresa un código.</p>';return;}
        list.innerHTML=groups.map(g=>'<article class="road-report-card"><div class="road-report-head"><strong>'+escapeTripText(g.name)+'</strong><span class="official-source-tag">GRUPO</span></div><p class="road-report-place">Código: <strong>'+escapeTripText(g.invite_code)+'</strong></p><div class="trip360-actions"><button class="secondary-button" type="button" data-copy-route-code="'+escapeTripText(g.invite_code)+'">COPIAR INVITACIÓN</button><button class="secondary-button" type="button" data-route-group-members="'+escapeTripText(g.id)+'">VER INTEGRANTES</button></div><div id="routeGroupMembers-'+escapeTripText(g.id)+'" class="module-note"></div></article>').join("");
      }catch(error){list.innerHTML='<p class="module-note">No se pudieron cargar grupos: '+escapeTripText(error.message||"Error")+'. Ejecuta la migración de grupos en Supabase.</p>';}
    };
    create.addEventListener("click",async()=>{
      const name=$("routeGroupName").value.trim();
      if(name.length<3){feedback("routeGroupCreateFeedback","Escribe un nombre de al menos 3 caracteres.");return;}
      create.disabled=true;feedback("routeGroupCreateFeedback","Creando grupo...");
      try{
        const me=await getUser(),chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",bytes=new Uint8Array(8);
        crypto.getRandomValues(bytes);
        const code=Array.from(bytes,b=>chars[b%chars.length]).join("");
        const {data:group,error}=await db.from("route_groups").insert({owner_id:me.id,name,invite_code:code}).select("id").single();
        if(error)throw error;
        const {error:memberError}=await db.from("route_group_members").insert({group_id:group.id,user_id:me.id,role:"owner"});
        if(memberError)throw memberError;
        $("routeGroupName").value="";
        feedback("routeGroupCreateFeedback","Grupo creado. Código de invitación: "+code);
        await load();
      }catch(error){feedback("routeGroupCreateFeedback","No se pudo crear: "+(error.message||"Error")+". Ejecuta supabase/migrations/20261219_route_groups_and_police_alerts.sql en Supabase.");}
      finally{create.disabled=false;}
    });
    $("routeGroupJoin").addEventListener("click",async()=>{
      const button=$("routeGroupJoin"),code=$("routeGroupInvite").value.trim().toUpperCase();
      if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code)){feedback("routeGroupJoinFeedback","Ingresa un código válido de 8 caracteres.");return;}
      button.disabled=true;feedback("routeGroupJoinFeedback","Validando invitación...");
      try{
        await getUser();
        const {error}=await db.rpc("join_route_group",{p_invite_code:code});
        if(error)throw error;
        $("routeGroupInvite").value="";
        feedback("routeGroupJoinFeedback","Te uniste al grupo correctamente.");
        await load();
      }catch(error){feedback("routeGroupJoinFeedback","No se pudo ingresar: "+(error.message||"Código inválido o grupo no disponible."));}
      finally{button.disabled=false;}
    });
    $("routeGroupsRefresh").addEventListener("click",load);
    list.addEventListener("click",async event=>{
      const copy=event.target.closest("[data-copy-route-code]");
      if(copy){try{await navigator.clipboard.writeText(copy.dataset.copyRouteCode);copy.textContent="COPIADO";}catch(error){prompt("Copia este código de invitación:",copy.dataset.copyRouteCode);}return;}
      const members=event.target.closest("[data-route-group-members]");
      if(members){
        const target=$("routeGroupMembers-"+members.dataset.routeGroupMembers);
        target.textContent="Consultando integrantes...";
        try{const {data,error}=await db.from("route_group_members").select("role,joined_at").eq("group_id",members.dataset.routeGroupMembers).order("joined_at",{ascending:true});if(error)throw error;target.textContent=(data||[]).length+" integrante(s) · "+(data||[]).map(x=>x.role==="owner"?"Administrador":"Conductor").join(" · ");}
        catch(error){target.textContent="No se pudieron consultar integrantes: "+error.message;}
      }
    });
    await load();
  }

  function initializeAssistance() {
    const button = $("assistUseLocation");
    if (!button || button.dataset.ready) return;
    button.dataset.ready = "1";
    const status = $("assistLocationStatus");
    button.addEventListener("click", () => {
      if (!navigator.geolocation) {
        status.textContent = "Este navegador no permite obtener la ubicación. Puedes abrir las categorías y buscar manualmente.";
        return;
      }
      button.disabled = true;
      status.textContent = "Solicitando permiso de ubicación...";
      navigator.geolocation.getCurrentPosition(position => {
        const { latitude, longitude } = position.coords;
        document.querySelectorAll("[data-map]").forEach(link => {
          const query = encodeURIComponent(link.dataset.map);
          link.href = "https://www.google.com/maps/search/?api=1&query=" + query + "%20cerca%20de%20" + latitude + "," + longitude;
        });
        status.textContent = "Ubicación obtenida. Abre una categoría para ver resultados cercanos en Google Maps.";
        button.textContent = "✓ UBICACIÓN LISTA";
        button.disabled = false;
      }, error => {
        status.textContent = error.code === 1
          ? "No autorizaste la ubicación. Puedes buscar manualmente en el mapa."
          : "No se pudo obtener la ubicación. Comprueba el GPS e inténtalo otra vez o busca manualmente.";
        button.disabled = false;
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    });
  }

  function escapeTripText(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  async function loadTrips() {
    const list = $("tripsList");
    if (!list) return;
    list.innerHTML = '<p class="module-note">Cargando tus viajes...</p>';
    try {
      const { data: userData, error: userError } = await window.RUTA360.supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) throw new Error("Tu sesión no está activa. Vuelve a iniciar sesión.");
      const { data, error } = await window.RUTA360.supabase
        .from("trips")
        .select("id, route_name, origin, destination, departure_date, notes, created_at")
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!data?.length) {
        list.innerHTML = '<p class="module-note">Todavía no tienes viajes guardados. Crea tu primer recorrido arriba.</p>';
        return;
      }
      list.innerHTML = data.map(trip => {
        const mapsUrl = "https://www.google.com/maps/dir/?api=1&origin=" +
          encodeURIComponent(trip.origin) + "&destination=" + encodeURIComponent(trip.destination);
        return `<article class="trip-card">
          <div class="trip-card-heading"><strong>${escapeTripText(trip.route_name)}</strong>
          <button class="trip-delete" type="button" data-delete-trip="${escapeTripText(trip.id)}" aria-label="Eliminar viaje">ELIMINAR</button></div>
          <p><span>ORIGEN</span>${escapeTripText(trip.origin)}</p>
          <p><span>DESTINO</span>${escapeTripText(trip.destination)}</p>
          ${trip.departure_date ? `<p><span>FECHA</span>${escapeTripText(trip.departure_date)}</p>` : ""}
          ${trip.notes ? `<p class="trip-notes">${escapeTripText(trip.notes)}</p>` : ""}
          <button class="primary-button trip-select-button" type="button" data-select-trip="${escapeTripText(trip.id)}">CARGAR EN INICIAR VIAJE</button>
          <a class="trip-map-link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">ABRIR TAMBIÉN EN GOOGLE MAPS ↗</a>
        </article>`;
      }).join("");
    } catch (error) {
      list.innerHTML = '<p class="module-note">No se pudieron cargar los viajes: ' +
        escapeTripText(error.message || "Error de conexión") +
        '. Si la tabla aún no existe, aplica la migración SQL del repositorio.</p>';
    }
  }

  function initializeTripReadiness() {
    const panel=$("tripForm");
    if(!panel||panel.dataset.readinessReady==="true")return;
    panel.dataset.readinessReady="true";
    const key="ruta360_trip_readiness_v1";
    const checks=[...panel.querySelectorAll("[data-trip-check]")];
    const count=$("tripReadyCount"),bar=$("tripReadyBar"),progress=$("tripReadyProgress"),summary=$("tripReadySummary");
    const read=()=>{try{return JSON.parse(localStorage.getItem(key)||"{}");}catch(error){return {};}};
    const saved=read();
    checks.forEach(input=>{input.checked=saved[input.dataset.tripCheck]===true;});
    const render=()=>{
      const done=checks.filter(input=>input.checked).length;
      if(count)count.textContent=done+"/"+checks.length;
      if(bar)bar.style.width=(done/checks.length*100)+"%";
      if(progress)progress.setAttribute("aria-valuenow",String(done));
      if(summary)summary.textContent=done===checks.length?"¡Preparación completada! Haz una última revisión y conduce con atención.":done===0?"Marca lo que ya revisaste para preparar tu salida.": "Llevas "+done+" de "+checks.length+" revisiones completadas.";
      const state={};checks.forEach(input=>state[input.dataset.tripCheck]=input.checked);
      try{localStorage.setItem(key,JSON.stringify(state));}catch(error){}
    };
    checks.forEach(input=>input.addEventListener("change",render));
    $("tripReadyReset")?.addEventListener("click",()=>{
      checks.forEach(input=>input.checked=false);
      render();
    });
    render();
  }

  function initializeOfflineNavigation() {
    const start=$("offlineGpsStart"),stop=$("offlineGpsStop"),status=$("offlineGpsStatus");
    if(!start||start.dataset.ready==="true")return;
    start.dataset.ready="true";
    const storageKey="ruta360_last_known_gps_v1";
    let watchId=null;
    const readLast=()=>{try{return JSON.parse(localStorage.getItem(storageKey)||"null");}catch(error){return null;}};
    const writeLast=value=>{try{localStorage.setItem(storageKey,JSON.stringify(value));}catch(error){if(status)status.textContent="No se pudo guardar la posición en este teléfono. Revisa el espacio disponible.";}};
    const last=readLast();
    const formatTime=value=>new Date(value).toLocaleString("es-CL",{dateStyle:"short",timeStyle:"short"});
    if(last&&Number.isFinite(last.lat)&&Number.isFinite(last.lon)){
      status.textContent="Último punto guardado en este teléfono: "+last.lat.toFixed(5)+", "+last.lon.toFixed(5)+" · "+formatTime(last.timestamp)+".";
    }
    start.addEventListener("click",()=>{
      if(!navigator.geolocation){status.textContent="Este navegador no ofrece geolocalización.";return;}
      if(watchId!==null)return;
      status.textContent="Solicitando GPS. Autoriza la ubicación para registrar el último punto...";
      watchId=navigator.geolocation.watchPosition(position=>{
        const c=position.coords,previous=readLast();
        const point={lat:c.latitude,lon:c.longitude,accuracy:Number.isFinite(c.accuracy)?c.accuracy:null,heading:Number.isFinite(c.heading)?c.heading:(previous?.heading??null),speedKmh:Number.isFinite(c.speed)&&c.speed>=0?c.speed*3.6:(previous?.speedKmh??null),timestamp:position.timestamp||Date.now()};
        writeLast(point);
        status.textContent="GPS registrado en este teléfono · "+point.lat.toFixed(5)+", "+point.lon.toFixed(5)+" · precisión aproximada "+(point.accuracy?Math.round(point.accuracy)+" m":"no informada")+" · "+formatTime(point.timestamp)+".";
      },error=>{
        const messages={1:"Permiso de ubicación denegado. Autoriza el GPS para usar esta función.",2:"No se pudo obtener señal GPS. Inténtalo en un lugar despejado.",3:"El GPS tardó demasiado. Puedes volver a intentarlo."};
        status.textContent=messages[error.code]||"No se pudo obtener la ubicación.";
        watchId=null;start.disabled=false;stop.disabled=true;
      },{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
      start.disabled=true;stop.disabled=false;
    });
    const stopWatch=()=>{if(watchId!==null){navigator.geolocation.clearWatch(watchId);watchId=null;}start.disabled=false;stop.disabled=true;status.textContent="Registro GPS detenido. El último punto permanece guardado en este teléfono.";};
    stop.addEventListener("click",stopWatch);
  }

  async function initializeTrips() {
    const form = $("tripForm");
    if (!form || form.dataset.ready === "true") return;
    form.dataset.ready = "true";
    const radiusMode=$("tripAlertRadiusMode"),radiusManual=$("tripAlertRadiusManual"),radiusHelp=$("tripAlertRadiusHelp");
    const savedRadius=getRoadAlertRadiusPreference();
    if(radiusMode)radiusMode.value=savedRadius.mode;
    if(radiusManual)radiusManual.value=String(savedRadius.manualKm);
    const updateRadiusChoice=()=>{
      const pref=saveRoadAlertRadiusPreference({mode:radiusMode?.value||"auto",manualKm:radiusManual?.value||4});
      if(radiusManual)radiusManual.disabled=pref.mode!=="manual";
      if(radiusHelp)radiusHelp.textContent=pref.mode==="auto"?"Automático: 4 km en zonas muy pobladas y 10 km en zonas abiertas o rurales.":"Modo manual: se utilizará el radio de "+pref.manualKm+" km en cualquier zona.";
      roadAlertsCenter=null;
    };
    radiusMode?.addEventListener("change",updateRadiusChoice);
    radiusManual?.addEventListener("change",updateRadiusChoice);
    updateRadiusChoice();
    initializeTripReadiness();
    initializeOfflineNavigation();
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const feedback = $("tripFeedback");
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      feedback.textContent = "Guardando viaje...";
      try {
        const { data: userData, error: userError } = await window.RUTA360.supabase.auth.getUser();
        if (userError) throw userError;
        if (!userData.user) throw new Error("Inicia sesión para guardar un viaje.");
        const trip = {
          user_id: userData.user.id,
          route_name: $("tripName").value.trim(),
          origin: $("tripOrigin").value.trim(),
          destination: $("tripDestination").value.trim(),
          departure_date: $("tripDate").value || null,
          notes: $("tripNotes").value.trim() || null
        };
        const { error } = await window.RUTA360.supabase.from("trips").insert(trip);
        if (error) throw error;
        form.reset();
        feedback.textContent = "¡Viaje guardado correctamente!";
        await loadTrips();
      } catch (error) {
        feedback.textContent = error.message || "No se pudo guardar el viaje.";
      } finally {
        submit.disabled = false;
      }
    });
    $("tripsList").addEventListener("click", async event => {
      if(event.target.closest("[data-refresh-trips]")){await loadTrips();return;}
      const selectButton = event.target.closest("[data-select-trip]");
      if (selectButton) {
        const tripId = selectButton.dataset.selectTrip;
        try {
          const { data: userData, error: userError } = await window.RUTA360.supabase.auth.getUser();
          if (userError) throw userError;
          if (!userData.user) throw new Error("Inicia sesión nuevamente.");
          const { data: trip, error } = await window.RUTA360.supabase
            .from("trips")
            .select("id, route_name, origin, destination, departure_date, notes")
            .eq("id", tripId).eq("user_id", userData.user.id).single();
          if (error) throw error;
          openModule("viajes", "start");
          const feedback=$("tripFeedback");
          if(feedback)feedback.textContent="Preparando tu viaje y cargando la navegación...";
          const form=$("tripForm"), savedScreen=$("savedTripsScreen");
          if(form)form.hidden=false;
          if(savedScreen)savedScreen.hidden=true;
          let attempts=0, loadingTripMode=false;
          const deliverTrip=()=>{
            const tripMode=window.RUTA360TripMode;
            if(tripMode && typeof tripMode.loadSavedTrip==="function"){
              tripMode.loadSavedTrip(trip).catch(error=>{
                if(feedback)feedback.textContent="El viaje se cargó, pero no se pudo calcular la ruta: "+(error.message||"comprueba tu conexión.");
              });
              return;
            }
            attempts++;
            if(attempts===6 && !loadingTripMode){
              loadingTripMode=true;
              const existing=document.querySelector('script[data-r360-trip-mode-retry]');
              if(!existing){
                const script=document.createElement("script");
                script.src="./trip-mode.js?v=20261219c";
                script.dataset.r360TripModeRetry="1";
                script.onload=()=>{loadingTripMode=false;setTimeout(deliverTrip,0);};
                script.onerror=()=>{
                  loadingTripMode=false;
                  if(feedback)feedback.textContent="No se pudo cargar el módulo de navegación. Comprueba tu conexión y vuelve a intentarlo.";
                };
                document.head.appendChild(script);
                return;
              }
            }
            if(attempts<45){setTimeout(deliverTrip,100);return;}
            if(feedback)feedback.textContent="El módulo de navegación no respondió. Recarga EN RUTA y vuelve a seleccionar el viaje.";
          };
          setTimeout(deliverTrip,0);
        } catch (error) {
          alert(error.message || "No se pudo cargar el viaje guardado.");
        }
        return;
      }
      const button = event.target.closest("[data-delete-trip]");
      if (!button) return;
      if (!confirm("¿Eliminar este viaje guardado?")) return;
      button.disabled = true;
      try {
        const { data: userData, error: userError } = await window.RUTA360.supabase.auth.getUser();
        if (userError) throw userError;
        if (!userData.user) throw new Error("Inicia sesión nuevamente.");
        const { error } = await window.RUTA360.supabase.from("trips")
          .delete().eq("id", button.dataset.deleteTrip).eq("user_id", userData.user.id);
        if (error) throw error;
        await loadTrips();
      } catch (error) {
        alert(error.message || "No se pudo eliminar el viaje.");
        button.disabled = false;
      }
    });
    await loadTrips();
  }


  async function readDriverProfile() {
    const { data: authData, error: authError } = await window.RUTA360.supabase.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) throw new Error("Sesión no activa. Vuelve a iniciar sesión.");
    const { data, error } = await window.RUTA360.supabase
      .from("driver_profiles")
      .select("*")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") {
        throw new Error("Falta crear la tabla driver_profiles en Supabase. Ejecuta el archivo supabase/driver_profiles.sql del repositorio.");
      }
      throw error;
    }
    return data || {};
  }
  async function writeDriverProfile(values) {
    const {data,error}=await window.RUTA360.supabase.auth.getUser();
    if(error) throw error; if(!data.user) throw new Error('Sesión no activa.');
    const result=await window.RUTA360.supabase.from('driver_profiles').upsert({user_id:data.user.id,...values},{onConflict:'user_id'});
    if(result.error) throw result.error;
  }
  async function updateHeaderDriverAvatar(user) {
    const avatar = $("headerDriverAvatar");
    const fallback = $("headerDriverAvatarFallback");
    if (!avatar || !fallback) return;
    const showFallback = () => {
      avatar.hidden = true;
      avatar.removeAttribute("src");
      fallback.hidden = false;
    };
    if (!user?.id || !window.RUTA360?.supabase) { showFallback(); return; }
    try {
      const { data, error } = await window.RUTA360.supabase.from("driver_profiles")
        .select("avatar_path").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      if (!data?.avatar_path) { showFallback(); return; }
      const { data: signed, error: signedError } = await window.RUTA360.supabase
        .storage.from("profile-avatars").createSignedUrl(data.avatar_path, 3600);
      if (signedError || !signed?.signedUrl) throw signedError || new Error("No se pudo obtener la fotografía.");
      avatar.onload = () => { avatar.hidden = false; fallback.hidden = true; };
      avatar.onerror = showFallback;
      avatar.src = signed.signedUrl;
    } catch (error) {
      console.warn("EN RUTA: no se pudo cargar la foto del conductor en la cabecera.", error);
      showFallback();
    }
  }

  async function initializeProfile() {
    const form=$('profileForm'); if(!form||form.dataset.ready) return; form.dataset.ready='1';
    const feedback=$('profileFeedback'), avatarInput=$('profileAvatarFile'), avatarPreview=$('profileAvatarPreview'), avatarFallback=$('profileAvatarFallback'), avatarFeedback=$('profileAvatarFeedback');
    let currentAvatarPath='';
    const showAvatar=async path=>{
      currentAvatarPath=path||'';
      if(!path){avatarPreview.hidden=true;avatarPreview.removeAttribute('src');avatarFallback.hidden=false;return;}
      const {data,error}=await window.RUTA360.supabase.storage.from('profile-avatars').createSignedUrl(path,3600);
      if(error) throw error;
      avatarPreview.src=data.signedUrl;avatarPreview.hidden=false;avatarFallback.hidden=true;
    };
    try {
      const d=await readDriverProfile();
      $('profileName').value=d.full_name||''; $('profilePhone').value=d.phone||''; $('profileCity').value=d.city||'';
      $('profileEmergencyName').value=d.emergency_contact_name||''; $('profileEmergencyPhone').value=d.emergency_contact_phone||'';
      await showAvatar(d.avatar_path||'');
    } catch(e) { feedback.textContent='Error al cargar: '+e.message; }
    avatarInput?.addEventListener('change',async()=>{
      const file=avatarInput.files?.[0]; if(!file)return;
      if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024){avatarFeedback.textContent='Elige una imagen JPG, PNG o WEBP de hasta 5 MB.';avatarInput.value='';return;}
      const user=await window.RUTA360.supabase.auth.getUser();
      if(user.error||!user.data.user){avatarFeedback.textContent='Tu sesión expiró. Inicia sesión nuevamente.';return;}
      const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
      const path=user.data.user.id+'/avatar-'+Date.now()+'.'+ext;
      avatarInput.disabled=true;avatarFeedback.textContent='Subiendo fotografía...';
      try{
        const {error:uploadError}=await window.RUTA360.supabase.storage.from('profile-avatars').upload(path,file,{contentType:file.type,upsert:true});
        if(uploadError)throw uploadError;
        await writeDriverProfile({avatar_path:path});
        await showAvatar(path);
        const currentUser = await window.RUTA360.supabase.auth.getUser();
        if (currentUser.data?.user) updateHeaderDriverAvatar(currentUser.data.user);
        if(currentAvatarPath&&currentAvatarPath!==path){/* la foto anterior se conserva como respaldo privado */}
        avatarFeedback.textContent='Fotografía de perfil actualizada.';
      }catch(e){avatarFeedback.textContent='No se pudo guardar la foto: '+e.message;}
      finally{avatarInput.disabled=false;}
    });
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();const b=form.querySelector('button[type=submit]');b.disabled=true;feedback.textContent='Guardando...';
      try{
        await writeDriverProfile({full_name:$('profileName').value.trim(),phone:$('profilePhone').value.trim(),city:$('profileCity').value.trim(),emergency_contact_name:$('profileEmergencyName').value.trim(),emergency_contact_phone:$('profileEmergencyPhone').value.trim()});
        feedback.textContent='Perfil guardado correctamente.';
      }catch(e){feedback.textContent='No se pudo guardar: '+e.message;}
      finally{b.disabled=false;}
    });
  }
  async function initializeMedical() {
    const form=$('medicalForm'); if(!form||form.dataset.ready) return; form.dataset.ready='1';
    const feedback=$('medicalFeedback');
    try { const d=await readDriverProfile(); $('bloodType').value=d.blood_type||''; $('medicalSeverity').value=d.medical_severity||'none'; $('medicalConditions').value=d.medical_conditions||''; $('medicalAllergies').value=d.allergies||''; $('medicalMedications').value=d.medications||''; $('medicalNotes').value=d.medical_notes||''; $('medicalShare').checked=!!d.allow_sos_sharing; } catch(e) { feedback.textContent='Error al cargar: '+e.message; }
    form.addEventListener('submit',async ev=>{ev.preventDefault();const b=form.querySelector('button[type=submit]');b.disabled=true;feedback.textContent='Guardando ficha...';try{await writeDriverProfile({blood_type:$('bloodType').value,medical_severity:$('medicalSeverity').value,medical_conditions:$('medicalConditions').value.trim(),allergies:$('medicalAllergies').value.trim(),medications:$('medicalMedications').value.trim(),medical_notes:$('medicalNotes').value.trim(),allow_sos_sharing:$('medicalShare').checked});feedback.textContent='Ficha médica guardada de forma privada.';}catch(e){feedback.textContent='No se pudo guardar: '+e.message;}finally{b.disabled=false;}});
    const contactsForm=$('sosContactForm'),contactsList=$('sosContactsList'),contactsFeedback=$('sosContactsFeedback');
    let sosContactsCount=0;
    async function loadSosContacts(){
      if(!contactsList)return;
      contactsList.textContent='Cargando contactos...';
      const {data,error}=await window.RUTA360.supabase.from('emergency_contacts').select('id,name,relationship,phone,email').order('created_at',{ascending:true});
      if(error)throw error;
      contactsList.replaceChildren();
      sosContactsCount=data?.length||0;
      const addButton=contactsForm?.querySelector('button[type=submit]');
      const remaining=Math.max(0,3-sosContactsCount);
      if(addButton){addButton.disabled=remaining===0;addButton.textContent=remaining===0?'LÍMITE DE 3 CONTACTOS ALCANZADO':'AGREGAR CONTACTO ('+remaining+' DISPONIBLES)';}
      if(!data?.length){const empty=document.createElement('p');empty.className='module-note';empty.textContent='Todavía no agregas contactos de emergencia. Puedes registrar hasta 3.';contactsList.append(empty);return;}
      const count=document.createElement('p');count.className='module-note';count.textContent=(data.length)+' de 3 contactos de emergencia registrados.';contactsList.append(count);
      data.forEach(contact=>{
        const card=document.createElement('article');card.className='info-tile';
        const title=document.createElement('strong');title.textContent=contact.name+(contact.relationship?' · '+contact.relationship:'');card.append(title);
        if(contact.phone){const phone=document.createElement('p');phone.textContent='Teléfono: '+contact.phone;card.append(phone);const call=document.createElement('a');call.href='tel:'+contact.phone.replace(/[^+0-9]/g,'');call.textContent='LLAMAR';call.className='assist-link';card.append(call);}
        if(contact.email){const email=document.createElement('p');email.textContent='Correo: '+contact.email;card.append(email);}
        const remove=document.createElement('button');remove.type='button';remove.className='secondary-button';remove.textContent='ELIMINAR';remove.addEventListener('click',async()=>{if(!confirm('¿Eliminar este contacto de emergencia?'))return;remove.disabled=true;try{const {error}=await window.RUTA360.supabase.from('emergency_contacts').delete().eq('id',contact.id);if(error)throw error;await loadSosContacts();}catch(e){remove.disabled=false;contactsFeedback.textContent='No se pudo eliminar: '+e.message;}});card.append(remove);contactsList.append(card);
      });
    }
    if(contactsForm&&!contactsForm.dataset.ready){
      contactsForm.dataset.ready='1';
      loadSosContacts().catch(e=>{contactsList.textContent='No se pudieron cargar los contactos: '+e.message+'. Ejecuta supabase/emergency_contacts.sql.';});
      contactsForm.addEventListener('submit',async ev=>{
        ev.preventDefault();const button=contactsForm.querySelector('button[type=submit]');button.disabled=true;contactsFeedback.textContent='Guardando contacto...';
        try{
          const name=$('sosContactName').value.trim(),phone=$('sosContactPhone').value.trim(),email=$('sosContactEmail').value.trim();
          if(!phone&&!email)throw new Error('Agrega al menos un teléfono o un correo.');
          const {data:authData,error:authError}=await window.RUTA360.supabase.auth.getUser();if(authError)throw authError;if(!authData.user)throw new Error('Tu sesión no está activa.');
          const {data:existing,error:countError}=await window.RUTA360.supabase.from('emergency_contacts').select('id').eq('user_id',authData.user.id);
          if(countError)throw countError;
          if((existing||[]).length>=3)throw new Error('Ya tienes 3 contactos registrados. Elimina uno si necesitas reemplazarlo.');
          const consent=$('sosContactConsent');
          if(!consent?.checked)throw new Error('Confirma que la persona autorizó recibir avisos SOS.');
          const {error}=await window.RUTA360.supabase.from('emergency_contacts').insert({user_id:authData.user.id,name,relationship:$('sosContactRelation').value.trim(),phone,email,consent_confirmed:true});
          if(error)throw error;contactsForm.reset();contactsFeedback.textContent='Contacto guardado. Recibirá push si su correo coincide con su cuenta RUTA 360 y activó notificaciones; también podrás avisarle por WhatsApp.';await loadSosContacts();
        }catch(e){contactsFeedback.textContent='No se pudo guardar: '+e.message;}finally{button.disabled=sosContactsCount>=3;}
      });
    }
    const sosButton=$('sendSosButton'),sosStatus=$('sosStatus'),sosShareTargets=$('sosShareTargets');
    sosButton?.addEventListener('click',async()=>{
      if(!navigator.geolocation){sosStatus.textContent='Este navegador no permite obtener GPS. Llama directamente a emergencias.';return;}
      sosButton.disabled=true;sosStatus.textContent='Solicitando ubicación GPS...';
      try{
        const auth=await window.RUTA360.supabase.auth.getUser();
        if(auth.error)throw auth.error;
        if(!auth.data.user)throw new Error('Tu sesión no está activa.');
        const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:20000,maximumAge:0}));
        const lat=position.coords.latitude,lon=position.coords.longitude,accuracy=position.coords.accuracy;
        const mapsUrl='https://maps.google.com/?q='+lat+','+lon;
        const {data:eventRow,error:insertError}=await window.RUTA360.supabase.from('emergency_events').insert({user_id:auth.data.user.id,latitude:lat,longitude:lon,accuracy_m:Math.round(accuracy),event_type:'sos'}).select('id').single();
        if(insertError)throw insertError;
        let profile={};let contacts=[];
        try{profile=await readDriverProfile();}catch(_){}
        try{const result=await window.RUTA360.supabase.from('emergency_contacts').select('name,relationship,phone,email').eq('consent_confirmed',true);if(result.error)throw result.error;contacts=result.data||[];}catch(contactError){console.warn('RUTA 360 contactos SOS:',contactError);}
        let message='🆘 ALERTA SOS · RUTA 360\nNecesito ayuda. Mi ubicación GPS: '+mapsUrl+'\nPrecisión aproximada: '+Math.round(accuracy)+' m.';
        if(profile.full_name)message+='\nConductor: '+profile.full_name;
        if(!contacts.length&&profile.emergency_contact_name)message+='\nContacto de emergencia: '+profile.emergency_contact_name;
        if(profile.allow_sos_sharing){
          const medical=[];
          if(profile.blood_type)medical.push('Grupo sanguíneo: '+profile.blood_type);
          if(profile.medical_conditions)medical.push('Condiciones: '+profile.medical_conditions);
          if(profile.allergies)medical.push('Alergias: '+profile.allergies);
          if(profile.medications)medical.push('Medicamentos: '+profile.medications);
          if(medical.length)message+='\nInformación médica compartida con tu autorización:\n'+medical.join('\n');
        }
        if(sosShareTargets)sosShareTargets.replaceChildren();
        const whatsappContacts=contacts.filter(c=>{
          if(!c.phone||!/^\+?[0-9\s().-]{8,30}$/.test(c.phone))return false;
          const phoneDigits=c.phone.replace(/\D/g,'');
          return phoneDigits.length>=10&&phoneDigits.length<=15;
        });
        if(contacts.length){
          const whatsappHeading=document.createElement('h3');whatsappHeading.textContent='🟢 AVISAR POR WHATSAPP';sosShareTargets?.append(whatsappHeading);
          whatsappContacts.forEach(contact=>{
            const digits=contact.phone.replace(/\D/g,'');
            const link=document.createElement('a');
            link.className='assist-link sos-whatsapp-link';
            link.href='https://wa.me/'+digits+'?text='+encodeURIComponent(message);
            link.target='_blank';link.rel='noopener noreferrer';
            link.textContent='WhatsApp · '+contact.name;
            sosShareTargets?.append(link);
          });
          const note=document.createElement('p');note.className='module-note';note.textContent='WhatsApp se abrirá con el mensaje preparado. Revisa la información y pulsa Enviar. La alerta push se intenta enviar por separado a los contactos con RUTA 360 y notificaciones activadas.';sosShareTargets?.append(note);
          sosStatus.textContent='SOS registrado. '+whatsappContacts.length+' contacto(s) disponible(s) para WhatsApp. Enviando aviso push a los dispositivos autorizados...';
        }else{
          sosStatus.textContent='SOS registrado. No hay teléfonos válidos para WhatsApp; se intentará la notificación push a las cuentas vinculadas.';
          if(sosShareTargets){const note=document.createElement('p');note.className='module-note';note.textContent='Agrega un teléfono con código de país para habilitar el aviso manual por WhatsApp. Para recibir push, el contacto debe registrar su cuenta RUTA 360 con el mismo correo que guardaste aquí.';sosShareTargets.append(note);}
        }
        try {
          const { data: pushData, error: pushError } = await window.RUTA360.supabase.functions.invoke('send-sos', { body: { event_id: eventRow.id } });
          if (pushError) throw pushError;
          const sent = Number(pushData?.sent || 0);
          sosStatus.textContent += sent > 0
            ? ' Notificación push enviada a '+sent+' dispositivo(s) de tus contactos registrados.'
            : ' No hay dispositivos de tus contactos con notificaciones push activadas.';
        } catch (pushError) {
          console.warn('RUTA 360: no se pudo enviar la notificación push:', pushError);
          sosStatus.textContent += ' Aviso push no disponible; revisa la configuración.';
        }
        try{await navigator.clipboard?.writeText(message);}catch(_){}
        if(profile.emergency_contact_phone){
          const fallback=document.createElement('a');fallback.className='assist-link';fallback.href='tel:'+profile.emergency_contact_phone.replace(/[^+0-9]/g,'');fallback.textContent='📞 LLAMAR A CONTACTO DE EMERGENCIA';sosShareTargets?.append(fallback);
        }
      }catch(error){
        if(error?.name==='AbortError'){sosStatus.textContent='El registro SOS quedó guardado, pero cancelaste el envío compartido.';}
        else if(error?.code===1)sosStatus.textContent='Permiso GPS denegado. No se compartió ubicación. Puedes llamar a emergencias desde Asistencia.';
        else if(error?.code===2||error?.code===3)sosStatus.textContent='No se pudo obtener GPS. Inténtalo en un lugar despejado o llama a emergencias.';
        else sosStatus.textContent='No se pudo completar el SOS: '+(error.message||'error desconocido')+'.';
      }finally{sosButton.disabled=false;}
    });
  }

  // RADIO DE RUTA: señalización Supabase Realtime + audio WebRTC entre pares.
  let radioState = null;
  const RADIO_MAX_PEERS = 5;
  function radioMessage(message) {
    const el = $("radioFeedback");
    if (el) el.textContent = message;
  }
  function radioSetStatus(message, connected = false) {
    const el = $("radioStatus");
    if (el) el.textContent = message;
    const dot = document.querySelector(".radio-live-dot");
    if (dot) dot.classList.toggle("is-live", connected);
  }
  function radioRenderMembers() {
    if (!radioState) return;
    const list = $("radioMemberList");
    const count = $("radioMemberCount");
    if (!list || !count) return;
    const members = Object.values(radioState.channel.presenceState()).flat().filter(Boolean);
    count.textContent = String(members.length);
    list.innerHTML = members.map(member => {
      const name = escapeTripText(member.name || "Conductor");
      const mine = member.user_id === radioState.userId;
      return '<li><span class="radio-member-dot"></span>' + name +
        (mine ? ' <small>(TÚ)</small>' : '') + '</li>';
    }).join("") || "<li>Esperando integrantes...</li>";
  }
  async function radioSendSignal(to, signal) {
    const state = radioState;
    if (!state?.channel) return;
    await state.channel.send({ type: "broadcast", event: "signal", payload: {
      from: state.userId, to, signal
    }});
  }
  async function radioFlushCandidates(peerId, pc) {
    const state = radioState;
    if (!state || !pc.remoteDescription) return;
    const queued = state.pendingCandidates.get(peerId) || [];
    state.pendingCandidates.set(peerId, []);
    for (const candidate of queued) {
      try { await pc.addIceCandidate(candidate); }
      catch (error) { console.warn("RUTA 360 ICE candidate:", error); }
    }
  }
  function radioCreatePeer(peerId) {
    if (radioState.peers.has(peerId)) return radioState.peers.get(peerId);
    const state = radioState;
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
    });
    state.peers.set(peerId, pc);
    state.stream.getTracks().forEach(track => pc.addTrack(track, state.stream));
    pc.onicecandidate = event => {
      if (event.candidate) radioSendSignal(peerId, { type: "candidate", candidate: event.candidate }).catch(() => {});
    };
    pc.ontrack = event => {
      let audio = document.getElementById("radio-audio-" + peerId);
      if (!audio) {
        audio = document.createElement("audio");
        audio.id = "radio-audio-" + peerId;
        audio.autoplay = true;
        audio.playsInline = true;
        audio.hidden = true;
        $("radioAudioPlayers")?.appendChild(audio);
      }
      audio.srcObject = event.streams[0];
      audio.play().catch(() => radioMessage("Toca la pantalla para habilitar el audio recibido."));
    };
    pc.onconnectionstatechange = () => {
      if (!radioState || radioState !== state) return;
      if (["failed", "closed"].includes(pc.connectionState)) {
        pc.close();
        state.peers.delete(peerId);
        state.pendingCandidates.delete(peerId);
        document.getElementById("radio-audio-" + peerId)?.remove();
        if (pc.connectionState === "failed") radioMessage("Se perdió la conexión de audio con un integrante. Puedes salir y volver a entrar al canal.");
      }
    };
    return pc;
  }
  async function radioMakeOffer(peerId) {
    const state = radioState;
    if (!state || state.peers.has(peerId)) return;
    const pc = radioCreatePeer(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await radioSendSignal(peerId, { type: "offer", description: pc.localDescription });
  }
  async function radioHandleSignal(payload) {
    const state = radioState;
    if (!state || payload.to !== state.userId || !payload.from) return;
    const peerId = payload.from;
    const signal = payload.signal;
    try {
      if (signal.type === "offer") {
        const pc = radioCreatePeer(peerId);
        await pc.setRemoteDescription(signal.description);
        await radioFlushCandidates(peerId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await radioSendSignal(peerId, { type: "answer", description: pc.localDescription });
      } else if (signal.type === "answer") {
        const pc = state.peers.get(peerId);
        if (pc && pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(signal.description);
          await radioFlushCandidates(peerId, pc);
        }
      } else if (signal.type === "candidate") {
        const pc = state.peers.get(peerId);
        // Los candidatos ICE pueden llegar antes que la oferta por la red.
        // Se guardan incluso si todavía no existe RTCPeerConnection para ese integrante.
        if (!pc || !pc.remoteDescription) {
          state.pendingCandidates.set(peerId, [...(state.pendingCandidates.get(peerId) || []), signal.candidate]);
          return;
        }
        await pc.addIceCandidate(signal.candidate);
      }
    } catch (error) {
      console.warn("RUTA 360 radio signaling:", error);
      radioMessage("No se pudo establecer el audio con un integrante. Comprueba la conexión.");
    }
  }
  function radioSetTransmit(active) {
    if (!radioState) return;
    const track = radioState.stream.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !!active;
    const talk = $("radioTalk");
    if (talk) {
      talk.classList.toggle("is-transmitting", !!active);
      talk.textContent = active ? "🔴 TRANSMITIENDO · SUELTA PARA SILENCIAR" : "🎙️ MANTÉN PARA HABLAR";
      talk.setAttribute("aria-pressed", active ? "true" : "false");
    }
    const mic = $("radioMicState");
    if (mic) mic.textContent = active ? "MICRÓFONO ABIERTO" : "MICRÓFONO EN SILENCIO";
    radioMessage(active ? "Estás transmitiendo. Suelta el botón para silenciar." : "Micrófono silenciado.");
  }
  async function radioDisconnect(silent = false) {
    if (!radioState) return;
    const current = radioState;
    radioState = null;
    const talk = $("radioTalk");
    if (talk) {
      talk.disabled = true;
      talk.classList.remove("is-transmitting");
      talk.textContent = "🎙️ MANTÉN PARA HABLAR";
      talk.setAttribute("aria-pressed", "false");
    }
    const leave = $("radioLeave");
    if (leave) leave.disabled = true;
    const join = $("radioJoin");
    if (join) join.disabled = false;
    const code = $("radioRoomCode");
    if (code) code.disabled = false;
    const mic = $("radioMicState");
    if (mic) mic.textContent = "MICRÓFONO EN SILENCIO";
    current.stream?.getTracks().forEach(track => track.stop());
    current.peers.forEach(pc => pc.close());
    document.querySelectorAll('[id^="radio-audio-"]').forEach(el => el.remove());
    try {
      if (current.channel) await window.RUTA360.supabase.removeChannel(current.channel);
    } catch (_) {}
    radioSetStatus("RADIO DESCONECTADA", false);
    radioRenderMembersSafe();
    if (!silent) radioMessage("Te has desconectado del canal.");
  }
  function radioRenderMembersSafe() {
    const list = $("radioMemberList");
    const count = $("radioMemberCount");
    if (list) list.innerHTML = "<li>Conéctate a un canal para comenzar.</li>";
    if (count) count.textContent = "0";
  }
  async function radioConnect() {
    if (radioState) return;
    const codeInput = $("radioRoomCode");
    const code = (codeInput?.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) { radioMessage("El código debe tener exactamente 6 letras o números."); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      radioMessage("Este navegador no admite llamadas de voz WebRTC. Actualiza Chrome e inténtalo nuevamente."); return;
    }
    const join = $("radioJoin");
    join.disabled = true;
    radioMessage("Solicitando permiso para usar el micrófono...");
    let stream;
    try {
      const { data, error } = await window.RUTA360.supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) throw new Error("Inicia sesión para utilizar la radio.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: true, noiseSuppression: true, autoGainControl: true
      }, video: false });
      stream.getAudioTracks().forEach(track => { track.enabled = false; });
      const name = (data.user.user_metadata?.full_name || data.user.email?.split("@")[0] || "Conductor").slice(0, 32);
      const channel = window.RUTA360.supabase.channel("ruta360-radio-" + code, {
        config: { broadcast: { self: false }, presence: { key: data.user.id } }
      });
      radioState = { userId: data.user.id, name, code, stream, channel, peers: new Map(), pendingCandidates: new Map() };
      channel.on("broadcast", { event: "signal" }, ({ payload }) => radioHandleSignal(payload));
      channel.on("presence", { event: "sync" }, async () => {
        if (!radioState || radioState.channel !== channel) return;
        radioRenderMembers();
        const members = Object.values(channel.presenceState()).flat();
        if (members.length > RADIO_MAX_PEERS + 1) {
          radioMessage("Este canal está pensado para un máximo de " + (RADIO_MAX_PEERS + 1) + " integrantes.");
          return;
        }
        for (const member of members) {
          if (member.user_id && member.user_id !== radioState.userId &&
              radioState.userId.localeCompare(member.user_id) < 0) {
            try { await radioMakeOffer(member.user_id); } catch (err) { console.warn(err); }
          }
        }
      });
      channel.subscribe(async status => {
        if (!radioState || radioState.channel !== channel) return;
        if (status === "SUBSCRIBED") {
          await channel.track({ user_id: data.user.id, name, joined_at: new Date().toISOString() });
          radioSetStatus("CONECTADO · CANAL " + code, true);
          $("radioTalk").disabled = false;
          $("radioTalk").textContent = "🎙️ MANTÉN PARA HABLAR";
          $("radioLeave").disabled = false;
          codeInput.disabled = true;
          radioMessage("Conectado. Comparte el código " + code + " con tu grupo para que se una.");
          radioRenderMembers();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          await radioDisconnect(true);
          radioMessage("No se pudo conectar a Supabase Realtime. Revisa tu internet e inténtalo otra vez.");
        } else if (status === "CLOSED") {
          radioSetStatus("CONEXIÓN INTERRUMPIDA", false);
          radioSetTransmit(false);
          radioMessage("Se interrumpió la señal de la radio. Comprueba internet y vuelve a conectar.");
        }
      });
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop());
      await radioDisconnect(true);
      join.disabled = false;
      radioMessage(error.name === "NotAllowedError"
        ? "Permiso de micrófono denegado. Autorízalo en los ajustes del navegador."
        : (error.message || "No se pudo iniciar la radio."));
    }
  }
  function initializeRadio() {
    if ($("radioJoin")?.dataset.ready || !$("radioJoin")) return;
    $("radioJoin").dataset.ready = "1";
    const radioCodeInput = $("radioRoomCode");
    const radioStorageKey = RADIO_STATE_PREFIX + activeUserId;
    const savedRadio = readLocalState(radioStorageKey);
    if (savedRadio?.code && radioCodeInput) {
      radioCodeInput.value = String(savedRadio.code).slice(0, 6).toUpperCase();
      radioMessage("Canal anterior recuperado: " + radioCodeInput.value + ". Pulsa CONECTAR para restablecer la radio.");
    }
    radioCodeInput?.addEventListener("input", () => {
      const code = radioCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      writeLocalState(radioStorageKey, { code, savedAt: Date.now() });
    });
    $("radioGenerate").addEventListener("click", () => {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      radioCodeInput.value = Array.from(bytes, byte => chars[byte % chars.length]).join("");
      radioCodeInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    $("radioJoin").addEventListener("click", radioConnect);
    $("radioLeave").addEventListener("click", () => radioDisconnect());
    const talk = $("radioTalk");
    // PTT real: mantener presionado transmite; soltar, cancelar o perder foco silencia.
    talk.addEventListener("pointerdown", event => {
      if (!radioState || talk.disabled || event.button !== 0) return;
      event.preventDefault();
      talk.setPointerCapture?.(event.pointerId);
      radioSetTransmit(true);
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(type =>
      talk.addEventListener(type, () => radioSetTransmit(false))
    );
    talk.addEventListener("contextmenu", event => event.preventDefault());
    talk.addEventListener("keydown", event => {
      if ((event.code === "Space" || event.code === "Enter") && !event.repeat) {
        event.preventDefault();
        radioSetTransmit(true);
      }
    });
    talk.addEventListener("keyup", event => {
      if (event.code === "Space" || event.code === "Enter") {
        event.preventDefault();
        radioSetTransmit(false);
      }
    });
    window.addEventListener("blur", () => radioSetTransmit(false));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) radioSetTransmit(false);
    });
    window.addEventListener("offline", () => {
      if (radioState) {
        radioSetTransmit(false);
        radioSetStatus("SIN CONEXIÓN A INTERNET", false);
        radioMessage("Sin internet. El micrófono quedó silenciado.");
      }
    });
    window.addEventListener("online", () => {
      if (radioState) radioMessage("Internet volvió. Si la radio no se recupera sola, desconéctate y vuelve a entrar.");
    });
  }

  const PLACE_CATEGORIES = {
    all: { label: "Lugares seguros", icon: "📍", query: "Carabineros de Chile, Bomberos, hospitales, urgencias, estaciones de servicio, talleres mecánicos, farmacias y áreas de descanso" },
    fuel: { label: "Combustible", icon: "⛽", query: "estaciones de servicio y combustible" },
    workshop: { label: "Talleres", icon: "🔧", query: "talleres mecánicos, talleres de motocicletas y vulcanización" },
    health: { label: "Salud", icon: "🏥", query: "hospitales, clínicas y centros de urgencia" },
    pharmacy: { label: "Farmacias", icon: "💊", query: "farmacias" },
    rest: { label: "Descanso", icon: "🅿️", query: "áreas de descanso, estacionamientos públicos y paradores" },
    emergency: { label: "Emergencias", icon: "🚨", query: "Carabineros de Chile, comisarías, Bomberos y servicios de urgencia" }
  };
  let placesActiveCategory = "all";
  let placesPosition = null;
  let placesFound = [];
  let placesBusy = false;
  function placesEscape(value) { return String(value || "").replace(/[&<>"\']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","\'":"&#39;"}[char])); }
  function placesDistanceKm(a, b) {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(b.latitude - a.latitude), dLng = rad(b.longitude - a.longitude);
    const x = Math.sin(dLat/2)**2 + Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dLng/2)**2;
    return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
  }
  function placesNavigationUrl(place) {
    const p = place.location || {}, params = new URLSearchParams({ api: "1", destination: p.latitude + "," + p.longitude, travelmode: "driving" });
    if (place.id) params.set("destination_place_id", place.id);
    return "https://www.google.com/maps/dir/?" + params.toString();
  }
  function placesRender() {
    const box = $("placesResults"), count = $("placesCount"); if (!box || !count) return;
    const category = PLACE_CATEGORIES[placesActiveCategory] || PLACE_CATEGORIES.all;
    count.textContent = placesBusy ? "BUSCANDO…" : placesFound.length + " RESULTADOS";
    if (placesBusy) { box.innerHTML = '<div class="places-empty"><span class="places-loading"></span>Consultando lugares cercanos…</div>'; return; }
    if (!placesFound.length) { box.innerHTML = '<div class="places-empty">Activa tu ubicación y pulsa «Buscar cerca de mí», o escribe una ciudad o sector.</div>'; return; }
    box.innerHTML = placesFound.map(place => {
      const name = place.displayName?.text || "Lugar sin nombre", address = place.formattedAddress || "Dirección no disponible";
      const type = place.primaryTypeDisplayName?.text || category.label;
      const km = placesPosition && place.location ? placesDistanceKm(placesPosition, place.location) : null;
      const distance = km === null ? "" : '<span class="place-distance">' + (km < 1 ? Math.round(km*1000) + " m" : km.toFixed(1).replace(".",",") + " km") + " de distancia</span>";
      return '<article class="place-result places-live-result"><div class="place-result-icon">' + category.icon + '</div><div class="place-result-main"><strong>' + placesEscape(name) + '</strong><span>' + placesEscape(address) + '</span><small>' + placesEscape(type) + '</small><div class="place-result-meta">' + distance + '<span class="places-source">DATOS: GOOGLE MAPS</span></div><div class="place-result-actions"><a class="place-directions" href="' + placesNavigationUrl(place) + '" target="_blank" rel="noopener noreferrer">CÓMO LLEGAR ↗</a></div></div></article>';
    }).join("");
  }
  async function placesSearch() {
    if (placesBusy) return;
    const category = PLACE_CATEGORIES[placesActiveCategory] || PLACE_CATEGORIES.all;
    const manual = $("placesManual")?.value.trim() || "", query = manual || category.query;
    if (!placesPosition && !manual) { $("placesStatus").textContent = "Activa tu ubicación GPS o escribe una ciudad o sector."; return; }
    placesBusy = true; placesFound = []; $("placesStatus").textContent = "Buscando lugares para mostrar resultados dentro de RUTA 360…"; placesRender();
    const locate = $("placesLocate"), search = $("placesManualSearch"); if (locate) locate.disabled = true; if (search) search.disabled = true;
    try {
      const response = await fetch("/api/places", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, latitude: placesPosition?.latitude ?? null, longitude: placesPosition?.longitude ?? null }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "No se pudo consultar Google Places.");
      placesFound = Array.isArray(data.places) ? data.places : [];
      if (placesPosition) placesFound.sort((a,b) => placesDistanceKm(placesPosition,a.location)-placesDistanceKm(placesPosition,b.location));
      $("placesStatus").textContent = placesFound.length ? placesFound.length + " lugares encontrados. Selecciona uno para iniciar la navegación." : "No encontramos lugares en este sector. Prueba otra categoría o ubicación.";
    } catch (error) { $("placesStatus").textContent = error.message || "No se pudo completar la búsqueda. Inténtalo nuevamente."; }
    finally { placesBusy = false; if (locate) locate.disabled = false; if (search) search.disabled = false; placesRender(); }
  }
  function initializePlaces() {
    const locate = $("placesLocate"); if (!locate || locate.dataset.ready) return; locate.dataset.ready = "1";
    locate.addEventListener("click", () => {
      if (!navigator.geolocation) { $("placesStatus").textContent = "Este navegador no permite acceder al GPS. Escribe una ciudad o sector."; return; }
      locate.disabled = true; $("placesStatus").textContent = "Solicitando tu ubicación GPS…";
      navigator.geolocation.getCurrentPosition(pos => { placesPosition = { latitude: pos.coords.latitude, longitude: pos.coords.longitude }; $("placesStatus").textContent = "Ubicación obtenida. Buscando lugares cercanos…"; placesSearch(); }, err => { locate.disabled = false; $("placesStatus").textContent = err.code === 1 ? "Permiso de ubicación denegado. Puedes escribir una ciudad o sector." : "No se pudo obtener tu ubicación. Activa el GPS e inténtalo nuevamente."; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
    $("placesManualSearch").addEventListener("click", () => { if (!$("placesManual").value.trim()) { $("placesManual").focus(); $("placesStatus").textContent = "Escribe una ciudad o un sector para buscar."; return; } placesSearch(); });
    $("placesManual").addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); $("placesManualSearch").click(); } });
    document.querySelectorAll("[data-place-category]").forEach(button => button.addEventListener("click", () => { placesActiveCategory = button.dataset.placeCategory in PLACE_CATEGORIES ? button.dataset.placeCategory : "all"; $("placesManual").value = ""; document.querySelectorAll("[data-place-category]").forEach(item => item.classList.toggle("is-active", item === button)); if (placesPosition) placesSearch(); else { placesFound = []; placesRender(); $("placesStatus").textContent = "Categoría seleccionada. Activa tu ubicación para buscar."; } }));
    placesRender();
  }
  // ALERTAS OFICIALES AUTOMÁTICAS · servicio público ArcGIS del MOP
  const MOP_ROAD_ALERTS_URL = "https://rest-sit.mop.gob.cl/arcgis/rest/services/IDE_MOP/INFRA_MOP_ONEMI/MapServer/0/query";
  function officialDate(value){
    if(value===null||value===undefined||value==="")return "Fecha no informada";
    const d=new Date(Number(value));return Number.isNaN(d.getTime())?"Fecha no informada":d.toLocaleString("es-CL",{dateStyle:"short",timeStyle:"short"});
  }
  let roadAlertsCenter=null;
  let roadAlertsLocationPromise=null;
  function roadAlertsDistanceKm(lat1,lon1,lat2,lon2){
    const rad=n=>n*Math.PI/180,dLat=rad(lat2-lat1),dLon=rad(lon2-lon1);
    const a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
    return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  }
  const ROAD_ALERT_RADIUS_PREF_KEY="ruta360_alert_radius_preference";
  function getRoadAlertRadiusPreference(){
    try{return JSON.parse(localStorage.getItem(ROAD_ALERT_RADIUS_PREF_KEY)||'{"mode":"auto","manualKm":4}');}
    catch(error){return {mode:"auto",manualKm:4};}
  }
  function saveRoadAlertRadiusPreference(pref){
    const clean={mode:pref.mode==="manual"?"manual":"auto",manualKm:Number(pref.manualKm)===10?10:4};
    try{localStorage.setItem(ROAD_ALERT_RADIUS_PREF_KEY,JSON.stringify(clean));}catch(error){}
    return clean;
  }
  function applyRoadAlertRadiusPreference(center){
    const pref=getRoadAlertRadiusPreference();
    if(pref.mode==="manual")return {...center,radiusKm:pref.manualKm,zoneLabel:"selección manual"};
    return center;
  }
  async function classifyRoadAlertsZone(lat,lon){
    const query='[out:json][timeout:12];nwr(around:1000,'+lat+','+lon+')["building"];out count;';
    try{
      const response=await fetch("https://overpass-api.de/api/interpreter?data="+encodeURIComponent(query),{cache:"no-store"});
      if(!response.ok)throw new Error("Densidad no disponible");
      const data=await response.json(),count=Number(data.elements?.[0]?.tags?.total||0);
      if(Number.isFinite(count)&&count>0)return count>=250?{radius:4,label:"zona muy poblada"}:{radius:10,label:"zona poco poblada o rural"};
    }catch(error){}
    try{
      const response=await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat="+lat+"&lon="+lon+"&zoom=14&addressdetails=1",{headers:{Accept:"application/json"},cache:"no-store"});
      if(response.ok){
        const a=(await response.json()).address||{};
        if(a.city||a.city_district||a.suburb)return {radius:4,label:"zona urbana"};
        if(a.village||a.hamlet||a.town||a.municipality||a.county)return {radius:10,label:"zona poco poblada o rural"};
      }
    }catch(error){}
    return {radius:4,label:"densidad no confirmada · radio preventivo"};
  }
  async function ensureRoadAlertsRadius(force=false){
    if(roadAlertsCenter&&!force&&Date.now()-roadAlertsCenter.timestamp<120000)return applyRoadAlertRadiusPreference(roadAlertsCenter);
    if(roadAlertsLocationPromise&&!force)return roadAlertsLocationPromise;
    roadAlertsLocationPromise=new Promise((resolve,reject)=>{
      if(!navigator.geolocation){reject(new Error("Tu navegador no permite obtener ubicación GPS."));return;}
      navigator.geolocation.getCurrentPosition(async pos=>{
        const zone=await classifyRoadAlertsZone(pos.coords.latitude,pos.coords.longitude);
        roadAlertsCenter={latitude:pos.coords.latitude,longitude:pos.coords.longitude,radiusKm:zone.radius,zoneLabel:zone.label,timestamp:Date.now()};
        resolve(applyRoadAlertRadiusPreference(roadAlertsCenter));
      },err=>reject(new Error(err.code===1?"Permiso de ubicación denegado. Activa el GPS para ver alertas cercanas.":"No se pudo obtener tu ubicación. Activa el GPS e inténtalo nuevamente.")),{enableHighAccuracy:true,timeout:15000,maximumAge:120000});
    }).finally(()=>{roadAlertsLocationPromise=null;});
    return roadAlertsLocationPromise;
  }
  function roadAlertIsNearby(lat,lon,center=roadAlertsCenter){
    if(!center||lat===null||lon===null||lat===undefined||lon===undefined)return false;
    const distance=roadAlertsDistanceKm(center.latitude,center.longitude,Number(lat),Number(lon));
    return Number.isFinite(distance)&&distance<=center.radiusKm;
  }
  function roadAlertDistanceLabel(lat,lon){
    if(!roadAlertsCenter)return "";
    const d=roadAlertsDistanceKm(roadAlertsCenter.latitude,roadAlertsCenter.longitude,Number(lat),Number(lon));
    return Number.isFinite(d)?"A "+d.toFixed(1)+" km de ti":"";
  }
  async function loadOfficialRoadAlerts(){
    const list=$("officialRoadAlertsList"),status=$("officialAlertsStatus"),button=$("refreshOfficialAlerts");
    if(!list||!status)return;
    if(button)button.disabled=true;
    status.textContent="Obteniendo ubicación y definiendo radio de alertas...";
    try{
      const center=await ensureRoadAlertsRadius();
      status.textContent="Buscando alertas oficiales · "+center.radiusKm+" km · "+center.zoneLabel+"...";
      const latDelta=center.radiusKm/111,lonDelta=center.radiusKm/(111*Math.max(0.2,Math.cos(center.latitude*Math.PI/180)));
      const searchEnvelope={xmin:center.longitude-lonDelta,ymin:center.latitude-latDelta,xmax:center.longitude+lonDelta,ymax:center.latitude+latDelta,spatialReference:{wkid:4326}};
      const params=new URLSearchParams({
        where:"1=1",
        geometry:JSON.stringify(searchEnvelope),geometryType:"esriGeometryEnvelope",spatialRel:"esriSpatialRelIntersects",
        outFields:"OBJECTID,ESTADO,DIRECCION,FECHA_INGRESO,FECHA_EMERGENCIA,RESUMEN_EMERGENCIA,NIVEL_DE_GRAVEDAD,DESCRIPCION_DETALLADA,CAMINO,NOMBRE_CAMINO,REGION,KM_INICIO_SEGMENTO,KM_FIN_SEGMENTO,TRANSITO,RESTRICCION",
        returnGeometry:"true",outSR:"4326",orderByFields:"FECHA_INGRESO DESC",resultRecordCount:"100",f:"json"
      });
      const response=await fetch(MOP_ROAD_ALERTS_URL+"?"+params.toString(),{method:"GET",cache:"no-store",headers:{Accept:"application/json"}});
      if(!response.ok)throw new Error("El servicio oficial respondió HTTP "+response.status);
      const data=await response.json();
      if(data.error)throw new Error(data.error.message||"Error del servicio geográfico del MOP");
      const features=Array.isArray(data.features)?data.features:[];
      const nearby=features.filter(feature=>{const g=feature.geometry||{};return roadAlertIsNearby(g.y,g.x,center);});
      if(!nearby.length){
        list.innerHTML='<div class="places-empty">No hay alertas oficiales del MOP dentro de '+center.radiusKm+' km de tu ubicación. Seguiremos consultando automáticamente.</div>';
        status.textContent="Radio activo: "+center.radiusKm+" km · "+center.zoneLabel+" · "+new Date().toLocaleTimeString("es-CL");return;
      }
      list.innerHTML=nearby.map(feature=>{
        const a=feature.attributes||{},g=feature.geometry||{};
        const title=a.RESUMEN_EMERGENCIA||"Emergencia vial reportada por MOP";
        const road=a.NOMBRE_CAMINO||a.CAMINO||"Camino no informado";
        const km=(a.KM_INICIO_SEGMENTO!==null&&a.KM_INICIO_SEGMENTO!==undefined)?" · Km "+a.KM_INICIO_SEGMENTO+(a.KM_FIN_SEGMENTO&&a.KM_FIN_SEGMENTO!==a.KM_INICIO_SEGMENTO?"–"+a.KM_FIN_SEGMENTO:""):"";
        const place=[road+km,a.REGION].filter(Boolean).join(" · ");
        const desc=a.DESCRIPCION_DETALLADA||a.TRANSITO||a.RESTRICCION||"La institución no publicó una descripción adicional.";
        const state=[a.ESTADO,a.NIVEL_DE_GRAVEDAD,a.TRANSITO,a.RESTRICCION].filter(Boolean).join(" · ");
        const x=Number(g.x),y=Number(g.y),map=(Number.isFinite(x)&&Number.isFinite(y))?"https://www.google.com/maps?q="+y+","+x:"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(road+" "+(a.REGION||"Chile"));
        return '<article class="road-report-card official-road-card"><div class="road-report-head"><span class="road-report-icon">🏛️</span><div><strong>'+escapeTripText(title)+'</strong><small>MOP · Emergencia oficial · '+officialDate(a.FECHA_EMERGENCIA||a.FECHA_INGRESO)+'</small></div><span class="official-source-tag">OFICIAL</span></div><p class="road-report-place">'+escapeTripText(place)+'</p><small class="road-report-disclaimer">'+roadAlertDistanceLabel(y,x)+'</small><p class="road-report-description">'+escapeTripText(desc)+'</p>'+(state?'<small class="road-report-disclaimer">'+escapeTripText(state)+'</small>':'')+'<a href="'+map+'" target="_blank" rel="noopener noreferrer">VER UBICACIÓN EN MAPA ↗</a></article>';
      }).join("");
      status.textContent=nearby.length+" alertas oficiales dentro de "+center.radiusKm+" km · "+center.zoneLabel+" · "+new Date().toLocaleTimeString("es-CL");
    }catch(error){
      list.innerHTML='<div class="places-empty">'+escapeTripText(error.message||"No fue posible consultar alertas cercanas.")+'</div>';
      status.textContent="Activa el GPS y permite la ubicación para filtrar alertas cercanas. Los reportes comunitarios siguen funcionando.";
    }finally{if(button)button.disabled=false;}
  }
  function initializeOfficialRoadAlerts(){
    const button=$("refreshOfficialAlerts");if(!button||button.dataset.ready)return;button.dataset.ready="1";
    button.addEventListener("click",()=>{ensureRoadAlertsRadius(true).then(loadOfficialRoadAlerts).catch(loadOfficialRoadAlerts);});
    if(window.__ruta360OfficialAlertsTimer)clearInterval(window.__ruta360OfficialAlertsTimer);
    loadOfficialRoadAlerts();
    window.__ruta360OfficialAlertsTimer=setInterval(()=>{if($("officialRoadAlertsList"))loadOfficialRoadAlerts();},5*60*1000);
  }

  // ALERTAS EN CARRETERA · reportes comunitarios en Supabase
  const REPORT_TYPES = {
    accident:["🚑","Accidente / emergencia"],hazard:["⚠️","Peligro en la vía"],vehicle:["🚗","Vehículo detenido"],congestion:["🚦","Congestión"],closure:["⛔","Corte / camino cerrado"],works:["🚧","Trabajos / desvío"],weather:["🌧️","Clima / visibilidad"],road:["🛣️","Daño en calzada"],services:["⛽","Servicios / asistencia"],police:["🚓","Control policial / fiscalización reportada"],official:["🛂","Aviso oficial de fiscalización"],other:["📢","Otro aviso vial"]
  };
  async function getRoadReportUser(){const {data,error}=await window.RUTA360.supabase.auth.getUser();if(error)throw error;if(!data.user)throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");return data.user;}
  function reportTimeLabel(value){const d=new Date(value);return Number.isNaN(d.getTime())?"Fecha no disponible":d.toLocaleString("es-CL",{dateStyle:"short",timeStyle:"short"});}
  async function loadRoadReports(){
    const list=$("roadReportsList");if(!list)return;
    list.innerHTML='<div class="places-empty">Actualizando alertas...</div>';
    try{
      await getRoadReportUser();
      const {data,error}=await window.RUTA360.supabase.from("road_reports").select("id,user_id,report_type,title,description,latitude,longitude,created_at").order("created_at",{ascending:false}).limit(250);
      if(error)throw error;
      const center=await ensureRoadAlertsRadius();
      const category=$("reportFilter")?.value||"all",hours=$("reportTimeFilter")?.value||"72",cutoff=hours==="all"?0:Date.now()-Number(hours)*3600000;
      const rows=(data||[]).filter(r=>(category==="all"||r.report_type===category)&&(!cutoff||new Date(r.created_at).getTime()>=cutoff)&&(r.report_type!=="police"||Date.now()-new Date(r.created_at).getTime()<=2*60*60*1000)&&roadAlertIsNearby(r.latitude,r.longitude,center));
      if(!rows.length){list.innerHTML='<div class="places-empty">No hay reportes con ubicación dentro de '+center.radiusKm+' km. Los avisos sin GPS no se pueden ubicar en el radio cercano.</div>';return;}
      const user=await getRoadReportUser();
      list.innerHTML=rows.map(r=>{
        const meta=REPORT_TYPES[r.report_type]||REPORT_TYPES.other;
        const mapUrl=(r.latitude!=null&&r.longitude!=null)?"https://www.google.com/maps?q="+r.latitude+","+r.longitude:"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(r.title||"Chile");
        const own=r.user_id===user.id;
        return '<article class="road-report-card"><div class="road-report-head"><span class="road-report-icon">'+meta[0]+'</span><div><strong>'+escapeTripText(meta[1])+'</strong><small>'+reportTimeLabel(r.created_at)+'</small></div>'+(own?'<button class="report-delete" type="button" data-delete-report="'+escapeTripText(r.id)+'">ELIMINAR</button>':'')+'</div><p class="road-report-place">'+escapeTripText(r.title||"Sector no especificado")+'</p><small class="road-report-disclaimer">'+roadAlertDistanceLabel(r.latitude,r.longitude)+'</small><p class="road-report-description">'+escapeTripText(r.description)+'</p><a href="'+mapUrl+'" target="_blank" rel="noopener noreferrer">VER SECTOR EN MAPA ↗</a><small class="road-report-disclaimer">Aviso comunitario no verificado</small></article>';
      }).join("");
    }catch(error){list.innerHTML='<div class="places-empty">No se pudieron cargar los reportes: '+escapeTripText(error.message||"Error de conexión")+'. Verifica que hayas ejecutado supabase/road_reports.sql en Supabase.</div>';}
  }
  function initializeRoadReports(){
    const form=$("roadReportForm");if(!form||form.dataset.ready)return;form.dataset.ready="1";
    const category=$("reportCategory"),lat=$("reportLat"),lon=$("reportLon"),locationStatus=$("reportLocationStatus");
    category.addEventListener("change",()=>{if(category.value==="official"){lat.value="";lon.value="";locationStatus.textContent="Por seguridad, este tipo de aviso no publica coordenadas GPS."; $("reportUseLocation").disabled=true;}else{$("reportUseLocation").disabled=false;locationStatus.textContent="El GPS se intentará añadir automáticamente al publicar."; }});
    $("reportUseLocation").addEventListener("click",()=>{
      if(category.value==="official"){locationStatus.textContent="No se adjunta GPS a avisos de fiscalización.";return;}
      if(!navigator.geolocation){locationStatus.textContent="Este navegador no permite obtener GPS.";return;}
      locationStatus.textContent="Solicitando ubicación...";
      navigator.geolocation.getCurrentPosition(pos=>{lat.value=pos.coords.latitude;lon.value=pos.coords.longitude;locationStatus.textContent="Ubicación añadida al aviso.";},err=>{locationStatus.textContent=err.code===1?"Permiso de ubicación denegado. Puedes publicar sin GPS.":"No se pudo obtener GPS. Puedes continuar sin ubicación.";},{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
    });
    form.addEventListener("submit",async event=>{
      event.preventDefault();const button=form.querySelector('button[type="submit"]'),feedback=$("reportFeedback");button.disabled=true;feedback.textContent="Publicando alerta...";
      try{
        const user=await getRoadReportUser(),type=category.value;
        // Captura automática al publicar si el conductor no añadió GPS manualmente.
        // Los avisos de fiscalización nunca guardan coordenadas precisas.
        if(type!=="official"&&(!lat.value||!lon.value)&&navigator.geolocation){
          locationStatus.textContent="Obteniendo tu ubicación automáticamente para adjuntarla al aviso...";
          try{
            const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000,maximumAge:30000}));
            lat.value=String(position.coords.latitude);
            lon.value=String(position.coords.longitude);
            locationStatus.textContent="✓ Ubicación GPS añadida automáticamente a esta alerta.";
          }catch(locationError){
            locationStatus.textContent=locationError.code===1?"No autorizaste el GPS. Puedes publicar indicando ruta y sector; el aviso no aparecerá en el filtro por cercanía.":"No se pudo obtener GPS ahora. Puedes publicar indicando ruta y sector; el aviso no aparecerá en el filtro por cercanía.";
          }
        }
        const payload={user_id:user.id,report_type:type,title:$("reportRoad").value.trim()+" · "+$("reportArea").value.trim(),description:$("reportDescription").value.trim(),latitude:type==="official"||!lat.value?null:Number(lat.value),longitude:type==="official"||!lon.value?null:Number(lon.value)};
        if(!$("reportRoad").value.trim()||!$("reportArea").value.trim()||!payload.description)throw new Error("Completa ruta, sector y descripción.");
        const {error}=await window.RUTA360.supabase.from("road_reports").insert(payload);if(error)throw error;
        form.reset();lat.value="";lon.value="";locationStatus.textContent="Ubicación GPS opcional.";feedback.textContent="Alerta publicada. Gracias por ayudar a la comunidad.";await loadRoadReports();
      }catch(error){feedback.textContent="No se pudo publicar: "+(error.message||"Error de conexión")+". Si falta la tabla, ejecuta el SQL indicado abajo.";}finally{button.disabled=false;}
    });
    $("refreshRoadReports").addEventListener("click",loadRoadReports);
    $("reportFilter").addEventListener("change",loadRoadReports);
    $("reportTimeFilter").addEventListener("change",loadRoadReports);
    $("roadReportsList").addEventListener("click",async event=>{
      const button=event.target.closest("[data-delete-report]");if(!button)return;
      if(!confirm("¿Eliminar definitivamente tu alerta?"))return;
      button.disabled=true;
      try{const user=await getRoadReportUser();const {error}=await window.RUTA360.supabase.from("road_reports").delete().eq("id",button.dataset.deleteReport).eq("user_id",user.id);if(error)throw error;await loadRoadReports();}
      catch(error){alert("No se pudo eliminar: "+(error.message||"Error"));button.disabled=false;}
    });
    loadRoadReports();
  }

  function showMessage(message, type = "") {
    authMessage.textContent = message;
    authMessage.className = `feedback ${type}`;
  }

  function setBusy(value) {
    busy = value;
    authSubmit.disabled = value;
    authSubmit.textContent = value ? "UN MOMENTO..." : (authMode === "login" ? "INICIAR SESIÓN" : "CREAR CUENTA");
  }

  function setAuthMode(mode) {
    authMode = mode;
    if (authPassword && togglePasswordVisibility) {
      authPassword.type = "password";
      togglePasswordVisibility.textContent = "👁";
      togglePasswordVisibility.setAttribute("aria-label", "Mostrar contraseña");
      togglePasswordVisibility.title = "Mostrar contraseña";
      togglePasswordVisibility.setAttribute("aria-pressed", "false");
    }
    $("authTitle").textContent = mode === "login" ? "Bienvenido de nuevo" : "Crea tu cuenta";
    $("authDescription").textContent = mode === "login"
      ? "Inicia sesión para entrar a tu centro de control."
      : "Regístrate con tu correo para comenzar a usar RUTA 360.";
    authSubmit.textContent = mode === "login" ? "INICIAR SESIÓN" : "CREAR CUENTA";
    $("authPassword").autocomplete = mode === "login" ? "current-password" : "new-password";
    toggleAuthMode.textContent = mode === "login" ? "CREAR UNA CUENTA" : "YA TENGO UNA CUENTA";
    forgotPassword.hidden = mode !== "login";
    showMessage("");
  }

  function updateConnectionIndicator(authenticated) {
    const light = document.querySelector(".top-header .status-light");
    if (!light) return;
    const connected = Boolean(authenticated && navigator.onLine);
    light.dataset.state = connected ? "online" : (authenticated ? "offline" : "signed-out");
    light.title = connected ? "Cuenta conectada · Internet disponible" :
      (authenticated ? "Sesión activa · Sin conexión a internet" : "Sesión no conectada");
    light.setAttribute("aria-label", light.title);
  }
  window.addEventListener("online", () => updateConnectionIndicator(!appScreen.hidden));
  window.addEventListener("offline", () => updateConnectionIndicator(!appScreen.hidden));
  window.addEventListener("pagehide", () => saveAppState({ scrollY: window.scrollY || 0 }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveAppState({ scrollY: window.scrollY || 0 });
  });

  function showApp(user) {
    if (!user?.id) return;
    // Evita que INITIAL_SESSION o una renovación de token reinicie la pantalla actual.
    if (activeUserId === user.id && !appScreen.hidden) {
      $("sessionStatus").textContent = user.email ? user.email.toUpperCase() : "SESIÓN ACTIVA";
      updateHeaderDriverAvatar(user);
      updateConnectionIndicator(true);
      return;
    }
    activeUserId = user.id;
    authScreen.hidden = true;
    appScreen.hidden = false;
    $("sessionStatus").textContent = user.email ? user.email.toUpperCase() : "SESIÓN ACTIVA";
    updateHeaderDriverAvatar(user);
    updateConnectionIndicator(true);
    restoreAppState(user);
    // Al tocar la notificación, volver directamente a la ficha SOS después de autenticar.
    if(new URLSearchParams(window.location.search).get("sosFicha")==="1"){
      openModule("emergencia");
      window.history.replaceState({},document.title,window.location.pathname);
    }
  }

  function showAuth() {
    activeUserId = null;
    restoredStateForUser = null;
    appScreen.hidden = true;
    authScreen.hidden = false;
    updateConnectionIndicator(false);
    setAuthMode("login");
  }

  function showHome() {
    $("homeView").hidden = false;
    $("moduleView").hidden = true;
    saveAppState({ view: "home", module: null, scrollY: 0 });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openModule(key, tripView = "manage") {
    const module = modules[key];
    if (!module) return;
    $("homeView").hidden = true;
    $("moduleView").hidden = false;
    $("moduleIcon").textContent = module.icon;
    $("moduleTitle").textContent = module.title;
    $("moduleContent").innerHTML = module.html;
    if (key === "viajes") {
      const form = $("tripForm");
      const savedScreen = $("savedTripsScreen");
      if (form) form.hidden = tripView !== "manage";
      if (savedScreen) savedScreen.hidden = tripView !== "select";
      initializeTrips();
    }
    if (key === "comunidad") initializeCommunity();
    if (key === "perfil") initializeProfile();
    if (key === "emergencia") initializeMedical();
    if (key === "radio") initializeRadio();
    if (key === "asistencia") initializeAssistance();
    if (key === "lugares") initializePlaces();
    if (key === "reportes") { initializeOfficialRoadAlerts(); initializeRoadReports(); }
    saveAppState({ view: "module", module: key, tripView });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  toggleAuthMode.addEventListener("click", () => setAuthMode(authMode === "login" ? "signup" : "login"));
  if (togglePasswordVisibility && authPassword) {
    togglePasswordVisibility.addEventListener("click", () => {
      const show = authPassword.type === "password";
      authPassword.type = show ? "text" : "password";
      togglePasswordVisibility.textContent = show ? "🙈" : "👁";
      togglePasswordVisibility.setAttribute("aria-label", show ? "Ocultar contraseña" : "Mostrar contraseña");
      togglePasswordVisibility.title = show ? "Ocultar contraseña" : "Mostrar contraseña";
      togglePasswordVisibility.setAttribute("aria-pressed", String(show));
    });
  }

  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!window.RUTA360) {
      showMessage("No se pudo cargar la conexión con Supabase. Recarga la página.", "error");
      return;
    }
    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    if (!email || !password) {
      showMessage("Ingresa tu correo y contraseña.", "error");
      return;
    }
    if (password.length < 6) {
      showMessage("La contraseña debe tener al menos 6 caracteres.", "error");
      return;
    }
    setBusy(true);
    showMessage(authMode === "login" ? "Verificando tus datos..." : "Creando tu cuenta...");
    try {
      if (authMode === "login") {
        const data = await window.RUTA360.iniciarSesion(email, password);
        showApp(data.user);
      } else {
        const data = await window.RUTA360.registrarUsuario(email, password);
        if (data.session && data.user) {
          showApp(data.user);
        } else {
          showMessage("Cuenta creada. Revisa tu correo para confirmar el registro y luego inicia sesión.", "success");
          setAuthMode("login");
        }
      }
    } catch (error) {
      const msg = error?.message || "No fue posible completar la operación.";
      showMessage(msg, "error");
    } finally {
      setBusy(false);
    }
  });

  forgotPassword.addEventListener("click", async () => {
    const email = $("authEmail").value.trim();
    if (!email) {
      showMessage("Escribe tu correo electrónico y vuelve a pulsar recuperar contraseña.", "error");
      $("authEmail").focus();
      return;
    }
    try {
      showMessage("Enviando enlace de recuperación...");
      await window.RUTA360.recuperarContrasena(email, window.location.origin);
      showMessage("Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Revisa también spam.", "success");
    } catch (error) {
      showMessage(error?.message || "No se pudo enviar el enlace de recuperación.", "error");
    }
  });

  $("logoutButton").addEventListener("click", async () => {
    if (!confirm("¿Quieres cerrar tu sesión?")) return;
    try {
      await window.RUTA360.cerrarSesion();
      showAuth();
    } catch (error) {
      alert(error?.message || "No se pudo cerrar la sesión.");
    }
  });

  document.querySelectorAll(".menu-card").forEach(card => {
    card.addEventListener("click", () => openModule(card.dataset.section));
  });
  $("startButton").addEventListener("click", () => openModule("viajes", "select"));
  $("sosButton").addEventListener("click", () => openModule("emergencia"));
  $("emergencyButton").addEventListener("click", () => openModule("emergencia"));
  $("backHomeButton").addEventListener("click", showHome);

  async function initialize() {
    if (!window.RUTA360) {
      showAuth();
      showMessage("No se pudo cargar Supabase. Comprueba la conexión e inténtalo de nuevo.", "error");
      return;
    }
    try {
      const { data, error } = await window.RUTA360.supabase.auth.getSession();
      if (error) throw error;
      if (data.session?.user) showApp(data.session.user);
      else showAuth();

      window.RUTA360.supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) showApp(session.user);
        else showAuth();
      });
    } catch (error) {
      showAuth();
      showMessage(error?.message || "No se pudo comprobar tu sesión.", "error");
    }
  }

  initialize();
});
