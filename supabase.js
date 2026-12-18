
/* =====================================
   EN RUTA - RUTA 360
   CONEXIÓN SUPABASE
===================================== */

const SUPABASE_URL = "https://pmhrctvhglccrveascde.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_1W2q6dMTHd77Ux2xUU1c-Q_MVLXQav6";

// Crear cliente
const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// Comprobar conexión
async function comprobarConexion() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    console.log("EN RUTA: Supabase conectado correctamente.");

    return true;
  } catch (error) {
    console.error("Error Supabase:", error.message);
    return false;
  }
}

// Registrar usuario
async function registrarUsuario(email, password) {
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password
  });

  if (error) throw error;
  return data;
}

// Iniciar sesión
async function iniciarSesion(email, password) {
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) throw error;
  return data;
}

// Cerrar sesión
async function cerrarSesion() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) throw error;
}

// Obtener usuario
async function obtenerUsuario() {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error) throw error;
  return data.user;
}

// Acceso global
window.RUTA360 = {
  supabase: supabaseClient,
  comprobarConexion,
  registrarUsuario,
  iniciarSesion,
  cerrarSesion,
  obtenerUsuario
};

console.log("EN RUTA: módulo Supabase cargado.");
