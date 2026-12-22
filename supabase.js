/* EN RUTA - RUTA 360 · Supabase */
const SUPABASE_URL = "https://pmhrctvhglccrveascde.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_1W2q6dMTHd77Ux2xUU1c-Q_MVLXQav6";

if (!window.supabase?.createClient) {
  console.error("No se pudo cargar la biblioteca de Supabase.");
} else {
  const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      // Sesión persistente gratuita en el almacenamiento local del dispositivo.
      storage: window.localStorage,
      storageKey: "sb-pmhrctvhglccrveascde-auth-token",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  async function comprobarConexion() {
    const { error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    return true;
  }

  async function registrarUsuario(email, password) {
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) throw error;
    return data;
  }

  async function iniciarSesion(email, password) {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function cerrarSesion() {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
  }

  async function obtenerUsuario() {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error) throw error;
    return data.user;
  }

  async function recuperarContrasena(email, redirectBase) {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: `${redirectBase}/`
    });
    if (error) throw error;
  }

  window.RUTA360 = {
    supabase: supabaseClient,
    comprobarConexion,
    registrarUsuario,
    iniciarSesion,
    cerrarSesion,
    obtenerUsuario,
    recuperarContrasena
  };
  console.log("RUTA 360: Supabase inicializado.");
}
