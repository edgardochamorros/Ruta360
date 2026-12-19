/* RUTA 360 · Foto de perfil del conductor */
(() => {
  const KEY = "ruta360.driver.avatar.v1";
  const $ = (id) => document.getElementById(id);
  let userKey = "guest";

  function paintAvatar(src) {
    const button = $("driverAvatar");
    if (!button) return;
    button.replaceChildren();
    if (src) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "Foto del conductor";
      button.append(img);
      button.classList.add("has-photo");
    } else {
      button.textContent = "👤";
      button.classList.remove("has-photo");
    }
  }

  function storageKey() { return KEY + "." + userKey; }

  async function loadAvatar() {
    try {
      const client = window.RUTA360?.supabase;
      const { data } = client ? await client.auth.getUser() : { data: {} };
      userKey = data?.user?.id || "guest";
      const saved = localStorage.getItem(storageKey());
      paintAvatar(saved || data?.user?.user_metadata?.avatar_url || "");
    } catch (e) {
      paintAvatar("");
    }
  }

  function addProfilePicker() {
    const form = $("profileForm");
    if (!form || form.querySelector("#driverPhotoInput")) return;
    const wrap = document.createElement("div");
    wrap.className = "driver-photo-field";
    wrap.innerHTML = '<label for="driverPhotoInput">FOTO DE PERFIL</label><div class="driver-photo-row"><div class="driver-photo-preview" id="driverPhotoPreview">👤</div><div><input id="driverPhotoInput" type="file" accept="image/*"><small>Elige una foto desde tu teléfono. Se ajustará para que cargue rápido.</small></div></div><button class="secondary-button" id="removeDriverPhoto" type="button">QUITAR FOTO</button><p class="module-note" id="driverPhotoFeedback" role="status"></p>';
    const submit = form.querySelector('button[type="submit"]');
    form.insertBefore(wrap, submit);
    const input = $("driverPhotoInput");
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      const feedback = $("driverPhotoFeedback");
      if (!file.type.startsWith("image/")) { feedback.textContent = "Selecciona una imagen válida."; return; }
      if (file.size > 12 * 1024 * 1024) { feedback.textContent = "La imagen debe pesar menos de 12 MB."; return; }
      feedback.textContent = "Preparando foto...";
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
          reader.onload = () => {
            const image = new Image();
            image.onerror = () => reject(new Error("No se pudo abrir la imagen."));
            image.onload = () => {
              const canvas = document.createElement("canvas");
              const scale = Math.min(1, 480 / Math.max(image.width, image.height));
              canvas.width = Math.round(image.width * scale);
              canvas.height = Math.round(image.height * scale);
              canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
              resolve(canvas.toDataURL("image/jpeg", 0.78));
            };
            image.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
        localStorage.setItem(storageKey(), dataUrl);
        paintAvatar(dataUrl);
        const preview = $("driverPhotoPreview");
        preview.innerHTML = '<img alt="Vista previa de la foto" src="' + dataUrl + '">';
        feedback.textContent = "Foto guardada en este teléfono y navegador.";
      } catch (e) { feedback.textContent = "No se pudo guardar: " + e.message; }
    });
    $("removeDriverPhoto").addEventListener("click", () => {
      localStorage.removeItem(storageKey());
      paintAvatar("");
      $("driverPhotoPreview").textContent = "👤";
      input.value = "";
      $("driverPhotoFeedback").textContent = "Foto quitada de este dispositivo.";
    });
    const current = localStorage.getItem(storageKey());
    if (current) $("driverPhotoPreview").innerHTML = '<img alt="Vista previa de la foto" src="' + current + '">';
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadAvatar();
    const avatar = $("driverAvatar");
    avatar?.addEventListener("click", () => {
      const profile = document.querySelector('[data-section="perfil"]');
      if (profile) profile.click();
      else $("backHomeButton")?.click();
    });
    const observer = new MutationObserver(addProfilePicker);
    const content = $("moduleContent");
    if (content) observer.observe(content, { childList: true, subtree: true });
  });
  window.addEventListener("ruta360:profile-open", addProfilePicker);
})();
