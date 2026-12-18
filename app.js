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
      <p>Prepara tus próximos recorridos y mantén tu viaje organizado.</p>
      <div class="module-grid">
        <article class="info-tile"><strong>Planificación</strong><span>Define origen, destino y paradas de tu recorrido.</span></article>
        <article class="info-tile"><strong>Antes de salir</strong><span>Revisa combustible, documentación, clima y estado del vehículo.</span></article>
      </div>
      <p class="module-note">La planificación avanzada y el cálculo de rutas se integrarán en una siguiente etapa.</p>` },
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
    emergencia: { icon: "🩺", title: "Mi perfil SOS", html: `
      <div class="warning-panel"><strong>Información importante</strong><span>Este perfil todavía no está conectado al envío de alertas. Completarlo aquí no notifica automáticamente a tus contactos.</span></div>
      <div class="info-tile"><strong>Datos de emergencia</strong><span>Esta sección permitirá registrar contacto de emergencia, grupo sanguíneo y antecedentes relevantes que decidas compartir.</span></div>
      <p class="module-note">Si estás en una emergencia real, contacta directamente a los servicios de emergencia de tu zona.</p>` },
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
