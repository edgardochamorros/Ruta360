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
      <p>Espacio destinado a la comunicación entre integrantes de un grupo.</p>
      <div class="info-tile"><strong>Comunicación grupal</strong><span>La radio/VHF por internet requiere integrar un servicio de comunicación en tiempo real. No está activa todavía.</span></div>` },
    perfil: { icon: "👤", title: "Mi perfil de conductor", html: `
      <p>Administra tus datos personales y de contacto. Tu información queda privada en tu cuenta.</p>
      <form id="profileForm" class="data-form"><h3>DATOS DEL CONDUCTOR</h3><label for="profileName">Nombre completo</label><input id="profileName" maxlength="120"><label for="profilePhone">Teléfono</label><input id="profilePhone" type="tel" maxlength="30"><label for="profileCity">Ciudad o región</label><input id="profileCity" maxlength="100"><label for="profileEmergencyName">Contacto de emergencia</label><input id="profileEmergencyName" maxlength="120"><label for="profileEmergencyPhone">Teléfono del contacto</label><input id="profileEmergencyPhone" type="tel" maxlength="30"><button class="primary-button" type="submit">GUARDAR MI PERFIL</button><p id="profileFeedback" class="module-note" role="status"></p></form>` },
    emergencia: { icon: "🩺", title: "Mi perfil SOS y salud", html: `
      <div class="warning-panel"><strong>Ficha médica privada</strong><span>Solo tú puedes consultar y modificar estos datos desde tu cuenta. No se comparten automáticamente con otros conductores.</span></div><p>Registra voluntariamente información que podría ayudar en una emergencia.</p>
      <form id="medicalForm" class="data-form"><h3>FICHA MÉDICA DE EMERGENCIA</h3><label for="bloodType">Grupo sanguíneo</label><select id="bloodType"><option value="">No informado</option><option>O+</option><option>O-</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>No lo sé</option></select><label for="medicalSeverity">Prioridad médica</label><select id="medicalSeverity"><option value="none">Sin prioridad indicada</option><option value="low">Verde · Antecedente relevante</option><option value="medium">Amarillo · Requiere atención</option><option value="high">Rojo · Condición crítica</option></select><label for="medicalConditions">Enfermedades o condiciones</label><textarea id="medicalConditions" rows="3" maxlength="2000" placeholder="Ej. diabetes, epilepsia, hipertensión, problemas cardíacos..."></textarea><label for="medicalAllergies">Alergias</label><textarea id="medicalAllergies" rows="2" maxlength="1500"></textarea><label for="medicalMedications">Medicamentos importantes</label><textarea id="medicalMedications" rows="2" maxlength="1500"></textarea><label for="medicalNotes">Otra información importante</label><textarea id="medicalNotes" rows="3" maxlength="2000"></textarea><label class="check-row"><input id="medicalShare" type="checkbox"> Autorizo compartir estos datos en una futura función SOS.</label><button class="primary-button" type="submit">GUARDAR FICHA MÉDICA</button><p id="medicalFeedback" class="module-note" role="status"></p></form><p class="module-note">Esta ficha no realiza diagnósticos. El SOS todavía no envía alertas ni comparte ubicación.</p>` },
    asistencia: { icon: "🛠️", title: "Asistencia", html: `
      <p>Acceso a información útil cuando tengas un inconveniente en carretera.</p>
      <div class="module-grid">
        <article class="info-tile"><strong>Asistencia mecánica</strong><span>Directorio de ayuda y servicios.</span></article>
        <article class="info-tile"><strong>Emergencia</strong><span>Ten a mano los números oficiales de asistencia de tu ubicación.</span></article>
      </div>` },
    lugares: { icon: "📍", title: "Lugares seguros", html: `
      <p>Sección destinada a encontrar paradas y servicios durante el trayecto.</p>
      <div class="info-tile"><strong>Paradas y servicios</strong><span>La búsqueda de estaciones, talleres, centros de salud y zonas de descanso se integrará aquí.</span></div>` },
    reportes: { icon: "⚠️", title: "Reportes", html: `
      <p>Consulta y comparte alertas relevantes para otros conductores.</p>
      <div class="info-tile"><strong>Alertas en carretera</strong><span>La publicación, consulta y eliminación de reportes todavía requiere conectar este módulo con la base de datos.</span></div>` }
  };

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
    const {data,error}=await window.RUTA360.supabase.from('driver_profiles').select('*').maybeSingle();
    if(error) throw error; return data||{};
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
