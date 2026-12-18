
/* =====================================
   EN RUTA - RUTA 360
   CONEXIÓN CON SUPABASE
===================================== */

// CONFIGURACIÓN DEL PROYECTO
const SUPABASE_URL = "https://https://ruta360-nu.vercel.app";

const SUPABASE_ANON_KEY = "sb_publishable_1W2q6dMTHd77Ux2xUU1c-Q_MVLXQav6"

// CLIENTE SUPABASE
const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// COMPROBAR CONEXIÓN
async function comprobarConexion() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    console.log("EN RUTA: conexión con Supabase preparada.");

    return true;

  } catch (error) {
    console.error("Error de conexión:", error.message);
    return false;
  }
}

// REGISTRAR USUARIO
async function registrarUsuario(email, password) {
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password
  });

  if (error) throw error;

  return data;
}

// INICIAR SESIÓN
async function iniciarSesion(email, password) {
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) throw error;

  return data;
}

// CERRAR SESIÓN
async function cerrarSesion() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) throw error;

  return true;
}

// OBTENER USUARIO ACTUAL
async function obtenerUsuario() {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error) throw error;

  return data.user;
}

// EXPORTAR FUNCIONES PARA LA APLICACIÓN
window.RUTA360 = {
  supabase: supabaseClient,
  comprobarConexion,
  registrarUsuario,
  iniciarSesion,
  cerrarSesion,
  obtenerUsuario
};

console.log("RUTA 360: módulo Supabase cargado.");
