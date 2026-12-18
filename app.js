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
  let authMode = "login";
  let busy = false;

  const modules = {
    viajes: { icon: "🧭", title: "Rutas y viajes", html: `
      <p>Planifica tus recorridos y guarda tus viajes en tu cuenta.</p>
      <div id="tripsModule">
        <form id="tripForm" class="trip-form">
          <h3>PLANIFICAR UN VIAJE</h3>
          <label for="tripName">Nombre del viaje</label>
          <input id="tripName" maxlength="80" placeholder="Ej. Iquique a San Pedro" required>
          <label for="tripOrigin">Origen</label>
          <input id="tripOrigin" maxlength="120" placeholder="Ciudad o dirección de salida" required>
          <label for="tripDestination">Destino</label>
          <input id="tripDestination" maxlength="120" placeholder="Ciudad o dirección de llegada" required>
          <label for="tripDate">Fecha de salida (opcional)</label>
          <input id="tripDate" type="date">
          <label for="tripNotes">Notas y paradas (opcional)</label>
          <textarea id="tripNotes" rows="3" maxlength="1000" placeholder="Paradas, combustible, observaciones..."></textarea>
          <button class="primary-button" type="submit">GUARDAR VIAJE</button>
          <p id="tripFeedback" class="module-note" role="status" aria-live="polite"></p>
        </form>
        <div class="trips-list">
          <h3>MIS VIAJES GUARDADOS</h3>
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
      <p>Conecta con otros conductores y organiza salidas en grupo.</p>
      <div class="info-tile"><strong>Grupos de ruta</strong><span>La creación de grupos y la invitación de participantes se implementarán en esta sección.</span></div>` },
    radio: { icon: "📡", title: "Radio de ruta", html: `
      <p>Comunicación de voz en tiempo real para coordinar viajes grupales. Funciona por internet; no reemplaza una radio VHF física ni las comunicaciones de emergencia.</p>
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
      <div class="warning-panel"><strong>Importante para la seguridad</strong><span>Requiere internet, HTTPS y permiso de micrófono. La conexión puede fallar con redes restrictivas porque esta primera versión no incluye un servidor TURN. El código no es una contraseña ni garantiza privacidad: compártelo solo con tu grupo. No la uses como único medio para pedir ayuda ni mientras conduces si distrae tu atención.</span></div>` },
    perfil: { icon: "👤", title: "Mi perfil de conductor", html: `
      <p>Administra tus datos personales y de contacto. Tu información queda privada en tu cuenta.</p>
      <form id="profileForm" class="data-form"><h3>DATOS DEL CONDUCTOR</h3><label for="profileName">Nombre completo</label><input id="profileName" maxlength="120"><label for="profilePhone">Teléfono</label><input id="profilePhone" type="tel" maxlength="30"><label for="profileCity">Ciudad o región</label><input id="profileCity" maxlength="100"><label for="profileEmergencyName">Contacto de emergencia</label><input id="profileEmergencyName" maxlength="120"><label for="profileEmergencyPhone">Teléfono del contacto</label><input id="profileEmergencyPhone" type="tel" maxlength="30"><button class="primary-button" type="submit">GUARDAR MI PERFIL</button><p id="profileFeedback" class="module-note" role="status"></p></form>` },
    emergencia: { icon: "🩺", title: "Mi perfil SOS y salud", html: `
      <div class="warning-panel"><strong>Ficha médica privada</strong><span>Solo tú puedes consultar y modificar estos datos desde tu cuenta. No se comparten automáticamente con otros conductores.</span></div><p>Registra voluntariamente información que podría ayudar en una emergencia.</p>
      <form id="medicalForm" class="data-form"><h3>FICHA MÉDICA DE EMERGENCIA</h3><label for="bloodType">Grupo sanguíneo</label><select id="bloodType"><option value="">No informado</option><option>O+</option><option>O-</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>No lo sé</option></select><label for="medicalSeverity">Prioridad médica</label><select id="medicalSeverity"><option value="none">Sin prioridad indicada</option><option value="low">Verde · Antecedente relevante</option><option value="medium">Amarillo · Requiere atención</option><option value="high">Rojo · Condición crítica</option></select><label for="medicalConditions">Enfermedades o condiciones</label><textarea id="medicalConditions" rows="3" maxlength="2000" placeholder="Ej. diabetes, epilepsia, hipertensión, problemas cardíacos..."></textarea><label for="medicalAllergies">Alergias</label><textarea id="medicalAllergies" rows="2" maxlength="1500"></textarea><label for="medicalMedications">Medicamentos importantes</label><textarea id="medicalMedications" rows="2" maxlength="1500"></textarea><label for="medicalNotes">Otra información importante</label><textarea id="medicalNotes" rows="3" maxlength="2000"></textarea><label class="check-row"><input id="medicalShare" type="checkbox"> Autorizo compartir estos datos en una futura función SOS.</label><button class="primary-button" type="submit">GUARDAR FICHA MÉDICA</button><p id="medicalFeedback" class="module-note" role="status"></p></form><p class="module-note">Esta ficha no realiza diagnósticos. El SOS todavía no envía alertas ni comparte ubicación.</p>` },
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
      <p>Sección destinada a encontrar paradas y servicios durante el trayecto.</p>
      <div class="info-tile"><strong>Paradas y servicios</strong><span>La búsqueda de estaciones, talleres, centros de salud y zonas de descanso se integrará aquí.</span></div>` },
    reportes: { icon: "⚠️", title: "Reportes", html: `
      <p>Consulta y comparte alertas relevantes para otros conductores.</p>
      <div class="info-tile"><strong>Alertas en carretera</strong><span>La publicación, consulta y eliminación de reportes todavía requiere conectar este módulo con la base de datos.</span></div>` }
  };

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
          <a class="trip-map-link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">ABRIR RECORRIDO EN MAPS ↗</a>
        </article>`;
      }).join("");
    } catch (error) {
      list.innerHTML = '<p class="module-note">No se pudieron cargar los viajes: ' +
        escapeTripText(error.message || "Error de conexión") +
        '. Si la tabla aún no existe, aplica la migración SQL del repositorio.</p>';
    }
  }

  async function initializeTrips() {
    const form = $("tripForm");
    if (!form || form.dataset.ready === "true") return;
    form.dataset.ready = "true";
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
  async function initializeProfile() {
    const form=$('profileForm'); if(!form||form.dataset.ready) return; form.dataset.ready='1';
    const feedback=$('profileFeedback');
    try { const d=await readDriverProfile(); $('profileName').value=d.full_name||''; $('profilePhone').value=d.phone||''; $('profileCity').value=d.city||''; $('profileEmergencyName').value=d.emergency_contact_name||''; $('profileEmergencyPhone').value=d.emergency_contact_phone||''; } catch(e) { feedback.textContent='Error al cargar: '+e.message; }
    form.addEventListener('submit',async ev=>{ev.preventDefault();const b=form.querySelector('button[type=submit]');b.disabled=true;feedback.textContent='Guardando...';try{await writeDriverProfile({full_name:$('profileName').value.trim(),phone:$('profilePhone').value.trim(),city:$('profileCity').value.trim(),emergency_contact_name:$('profileEmergencyName').value.trim(),emergency_contact_phone:$('profileEmergencyPhone').value.trim()});feedback.textContent='Perfil guardado correctamente.';}catch(e){feedback.textContent='No se pudo guardar: '+e.message;}finally{b.disabled=false;}});
  }
  async function initializeMedical() {
    const form=$('medicalForm'); if(!form||form.dataset.ready) return; form.dataset.ready='1';
    const feedback=$('medicalFeedback');
    try { const d=await readDriverProfile(); $('bloodType').value=d.blood_type||''; $('medicalSeverity').value=d.medical_severity||'none'; $('medicalConditions').value=d.medical_conditions||''; $('medicalAllergies').value=d.allergies||''; $('medicalMedications').value=d.medications||''; $('medicalNotes').value=d.medical_notes||''; $('medicalShare').checked=!!d.allow_sos_sharing; } catch(e) { feedback.textContent='Error al cargar: '+e.message; }
    form.addEventListener('submit',async ev=>{ev.preventDefault();const b=form.querySelector('button[type=submit]');b.disabled=true;feedback.textContent='Guardando ficha...';try{await writeDriverProfile({blood_type:$('bloodType').value,medical_severity:$('medicalSeverity').value,medical_conditions:$('medicalConditions').value.trim(),allergies:$('medicalAllergies').value.trim(),medications:$('medicalMedications').value.trim(),medical_notes:$('medicalNotes').value.trim(),allow_sos_sharing:$('medicalShare').checked});feedback.textContent='Ficha médica guardada de forma privada.';}catch(e){feedback.textContent='No se pudo guardar: '+e.message;}finally{b.disabled=false;}});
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
        if (!pc) return;
        if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
        else state.pendingCandidates.set(peerId, [...(state.pendingCandidates.get(peerId) || []), signal.candidate]);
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
    $("radioGenerate").addEventListener("click", () => {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      $("radioRoomCode").value = Array.from(bytes, byte => chars[byte % chars.length]).join("");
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

  function showApp(user) {
    authScreen.hidden = true;
    appScreen.hidden = false;
    $("sessionStatus").textContent = user?.email ? user.email.toUpperCase() : "SESIÓN ACTIVA";
    showHome();
  }

  function showAuth() {
    appScreen.hidden = true;
    authScreen.hidden = false;
    setAuthMode("login");
  }

  function showHome() {
    $("homeView").hidden = false;
    $("moduleView").hidden = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openModule(key) {
    const module = modules[key];
    if (!module) return;
    $("homeView").hidden = true;
    $("moduleView").hidden = false;
    $("moduleIcon").textContent = module.icon;
    $("moduleTitle").textContent = module.title;
    $("moduleContent").innerHTML = module.html;
    if (key === "viajes") initializeTrips();
    if (key === "perfil") initializeProfile();
    if (key === "emergencia") initializeMedical();
    if (key === "radio") initializeRadio();
    if (key === "asistencia") initializeAssistance();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  toggleAuthMode.addEventListener("click", () => setAuthMode(authMode === "login" ? "signup" : "login"));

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
  $("startButton").addEventListener("click", () => openModule("viajes"));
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
