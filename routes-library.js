/* RUTA 360 · Biblioteca de rutas: búsqueda e intercambio de viajes guardados.
   Extensión aditiva: no reemplaza el guardado ni la navegación existentes. */
(() => {
  "use strict";
  const style = document.createElement("style");
  style.textContent = `
    .routes-library-tools{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin:12px 0 16px;padding:14px;border:1px solid rgba(33,214,223,.22);border-radius:16px;background:linear-gradient(135deg,rgba(8,24,43,.92),rgba(9,38,57,.72));}
    .routes-library-tools label{display:block;grid-column:1/-1;color:#8feaf0;font-size:.72rem;font-weight:800;letter-spacing:.12em}
    .routes-library-tools input{width:100%;min-width:0;padding:12px 14px;border:1px solid rgba(95,220,230,.28);border-radius:10px;background:#071321;color:#eafcff;outline:none}
    .routes-library-tools input:focus{border-color:#21d6df;box-shadow:0 0 0 3px rgba(33,214,223,.12)}
    .routes-library-count{color:#a8cbd5;font-size:.78rem;white-space:nowrap}
    .trip-share-button{margin-top:10px!important;border:1px solid rgba(33,214,223,.5)!important;background:rgba(33,214,223,.09)!important;color:#b9fbff!important}
    .routes-library-status{grid-column:1/-1;min-height:1em;margin:0;color:#8feaf0;font-size:.78rem}
    @media(max-width:520px){.routes-library-tools{grid-template-columns:1fr}.routes-library-count{white-space:normal}}
  `;
  document.head.appendChild(style);

  const textOf = (element) => (element?.textContent || "").trim();
  const field = (card, label) => {
    for (const p of card.querySelectorAll(":scope > p")) {
      const key = textOf(p.querySelector("span")).replace(/\s+/g, "").toUpperCase();
      if (key === label) return textOf(p).replace(textOf(p.querySelector("span")), "").trim();
    }
    return "";
  };
  const fallbackCopy = async (value) => {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
    const area = document.createElement("textarea");
    area.value = value; area.setAttribute("readonly", "");
    area.style.position = "fixed"; area.style.opacity = "0";
    document.body.appendChild(area); area.select();
    const ok = document.execCommand("copy"); area.remove();
    if (!ok) throw new Error("No se pudo copiar el enlace.");
  };

  function mount() {
    const list = document.getElementById("tripsList");
    const screen = document.getElementById("savedTripsScreen");
    if (!list || !screen) return;
    let tools = screen.querySelector(".routes-library-tools");
    if (!tools) {
      tools = document.createElement("section");
      tools.className = "routes-library-tools";
      tools.innerHTML = '<label for="routesLibrarySearch">BUSCAR EN MIS VIAJES</label><input id="routesLibrarySearch" type="search" placeholder="Filtrar por nombre, origen o destino..." autocomplete="off"><span class="routes-library-count" id="routesLibraryCount">0 viajes</span><p class="routes-library-status" id="routesLibraryStatus" role="status" aria-live="polite"></p>';
      screen.insertBefore(tools, list);
      tools.querySelector("input").addEventListener("input", filterCards);
    }
    enhanceCards();
    filterCards();
  }

  function enhanceCards() {
    const list = document.getElementById("tripsList");
    if (!list) return;
    list.querySelectorAll(".trip-card").forEach(card => {
      if (card.querySelector(".trip-share-button")) return;
      const title = textOf(card.querySelector(".trip-card-heading strong")) || "Viaje RUTA 360";
      const origin = field(card, "ORIGEN");
      const destination = field(card, "DESTINO");
      const date = field(card, "FECHA");
      const mapLink = card.querySelector(".trip-map-link")?.href ||
        "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(origin) + "&destination=" + encodeURIComponent(destination);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary-button trip-share-button";
      button.textContent = "↗ COMPARTIR VIAJE";
      button.addEventListener("click", async () => {
        const status = document.getElementById("routesLibraryStatus");
        const shareText = [title, "Origen: " + origin, "Destino: " + destination, date ? "Salida: " + date : "", "Ruta en Google Maps: " + mapLink, "Compartido desde RUTA 360"].filter(Boolean).join("\n");
        const payload = { title: "RUTA 360 · " + title, text: shareText, url: mapLink };
        button.disabled = true;
        try {
          if (navigator.share) await navigator.share(payload);
          else { await fallbackCopy(shareText); if (status) status.textContent = "Datos del viaje copiados. Ya puedes pegarlos en WhatsApp u otra aplicación."; }
        } catch (error) {
          if (error?.name !== "AbortError" && status) status.textContent = error.message || "No se pudo compartir este viaje.";
        } finally { button.disabled = false; }
      });
      card.appendChild(button);
    });
  }

  function filterCards() {
    const list = document.getElementById("tripsList");
    const input = document.getElementById("routesLibrarySearch");
    if (!list || !input) return;
    const query = input.value.trim().toLocaleLowerCase("es");
    const cards = [...list.querySelectorAll(".trip-card")];
    let visible = 0;
    cards.forEach(card => {
      const match = !query || card.textContent.toLocaleLowerCase("es").includes(query);
      card.hidden = !match;
      if (match) visible++;
    });
    const count = document.getElementById("routesLibraryCount");
    if (count) count.textContent = visible + (visible === 1 ? " viaje" : " viajes");
  }

  const start = () => {
    const target = document.getElementById("moduleContent") || document.body;
    new MutationObserver(mount).observe(target, { childList: true, subtree: true });
    mount();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
