/* RUTA 360 · Abrir SOS en WhatsApp Messenger (no Business) */
(() => {
  "use strict";
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a.sos-whatsapp-link");
    if (!link) return;

    // Solo Android permite dirigir el enlace a un paquete concreto.
    const isAndroid = /Android/i.test(navigator.userAgent);
    if (!isAndroid) return; // Conserva https://wa.me como alternativa multiplataforma.

    const match = link.href.match(/^https:\/\/wa\.me\/(\d+)\?text=([\s\S]*)$/);
    if (!match) return;

    event.preventDefault();
    const phone = match[1];
    const encodedText = match[2];
    const fallback = "https://wa.me/" + phone + "?text=" + encodedText;
    const intent = "intent://send?phone=" + phone + "&text=" + encodedText +
      "#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=" +
      encodeURIComponent(fallback) + ";end";

    // El paquete com.whatsapp abre WhatsApp Messenger, no WhatsApp Business.
    window.location.href = intent;
  }, true);
})();
