/* RUTA 360 · RADIO PERSISTENTE
 * Recuerda el último canal en este dispositivo. Al volver a abrir la app,
 * permite retomarlo sin volver a escribir el código. La conexión de voz
 * siempre requiere que el conductor pulse RETOMAR y conceda micrófono.
 */
(() => {
  "use strict";
  const KEY = "ruta360.radio.lastChannel.v1";
  const clean = value => String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  let mounted = false;

  function mount() {
    const input = document.getElementById("radioRoomCode");
    const join = document.getElementById("radioJoin");
    const leave = document.getElementById("radioLeave");
    const actions = document.querySelector(".radio-room-create .radio-actions");
    if (!input || !join || !leave || !actions || actions.dataset.persistenceReady) return;
    actions.dataset.persistenceReady = "1";

    let saved = "";
    try { saved = clean(localStorage.getItem(KEY)); } catch (_) {}
    if (saved && !input.value) input.value = saved;

    const resume = document.createElement("button");
    resume.type = "button";
    resume.id = "radioResumeLast";
    resume.className = "secondary-button";
    resume.textContent = saved ? "↻ RETOMAR ÚLTIMO GRUPO · " + saved : "↻ RETOMAR ÚLTIMO GRUPO";
    resume.hidden = !saved;
    actions.appendChild(resume);

    join.addEventListener("click", () => {
      const code = clean(input.value);
      if (code.length === 6) {
        try { localStorage.setItem(KEY, code); } catch (_) {}
        resume.hidden = false;
        resume.textContent = "↻ RETOMAR ÚLTIMO GRUPO · " + code;
      }
    }, true);

    resume.addEventListener("click", () => {
      const code = clean(localStorage.getItem(KEY));
      if (code.length !== 6) {
        resume.hidden = true;
        return;
      }
      input.value = code;
      if (input.disabled) return;
      join.click();
    });

    leave.addEventListener("click", () => {
      try { localStorage.removeItem(KEY); } catch (_) {}
      resume.hidden = true;
      resume.textContent = "↻ RETOMAR ÚLTIMO GRUPO";
    }, true);

    input.addEventListener("input", () => {
      const current = clean(input.value);
      if (current.length === 6 && saved && current !== saved) {
        resume.textContent = "↻ RETOMAR ÚLTIMO GRUPO · " + saved;
      }
    });
    mounted = true;
  }

  const observer = new MutationObserver(mount);
  document.addEventListener("DOMContentLoaded", () => {
    observer.observe(document.getElementById("moduleContent") || document.body, { childList: true, subtree: true });
    mount();
  });
})();
