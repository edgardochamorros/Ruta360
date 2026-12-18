/* RUTA 360 · Registro de notificaciones push en este dispositivo */
(() => {
  "use strict";
  const VAPID_PUBLIC_KEY = "BIUNjByEoV7e-lPstQglfF7RV91ckrTW1PEWg5EcGtb8tSMLStPCb7vw_IOmK1mpdNAce2Gwl0_sTc4qgGBbh-A";
  const decodeKey = value => {
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, char => char.charCodeAt(0));
  };
  function addSetupControl() {
    const panel = document.querySelector("#moduleContent .sos-action-panel");
    if (!panel || panel.querySelector("#enableSosPush")) return;
    const button = document.createElement("button");
    button.id = "enableSosPush"; button.type = "button";
    button.className = "secondary-button"; button.style.marginTop = "10px";
    button.textContent = "🔔 ACTIVAR NOTIFICACIONES EN ESTE TELÉFONO";
    const status = document.createElement("p");
    status.id = "sosPushStatus"; status.className = "module-note";
    status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    button.addEventListener("click", async () => {
      button.disabled = true; status.textContent = "Solicitando permiso y registrando este dispositivo...";
      try {
        if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window))
          throw new Error("Este navegador no admite push. Instala RUTA 360 desde Chrome y vuelve a intentarlo.");
        if (await Notification.requestPermission() !== "granted")
          throw new Error("Permiso denegado. Activa las notificaciones de RUTA 360 en Android.");
        const { data: sessionData, error: sessionError } = await window.RUTA360.supabase.auth.getSession();
        if (sessionError) throw sessionError;
        const user = sessionData?.session?.user;
        if (!user) throw new Error("Inicia sesión para registrar este dispositivo.");
        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true, applicationServerKey: decodeKey(VAPID_PUBLIC_KEY)
        });
        const json = subscription.toJSON();
        const { error } = await window.RUTA360.supabase.from("sos_push_subscriptions").upsert({
          user_id: user.id, endpoint: json.endpoint, p256dh: json.keys?.p256dh,
          auth: json.keys?.auth, updated_at: new Date().toISOString()
        }, { onConflict: "endpoint" });
        if (error) throw error;
        status.textContent = "✅ Este teléfono quedó registrado. Para recibir SOS, el correo de tu cuenta debe coincidir con el correo que tu contacto guardó en su lista de emergencia.";
        button.textContent = "🔔 NOTIFICACIONES ACTIVADAS";
      } catch (error) {
        status.textContent = "No se pudo activar: " + (error.message || "error desconocido");
        button.disabled = false;
      }
    });
    panel.append(button, status);
  }
  document.addEventListener("DOMContentLoaded", () => {
    const target = document.getElementById("moduleContent");
    if (target) new MutationObserver(addSetupControl).observe(target, { childList: true, subtree: true });
    addSetupControl();
  });
})();
