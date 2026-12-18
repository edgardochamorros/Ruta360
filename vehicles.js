
/* RUTA 360 - Gestión de vehículos */
document.addEventListener("DOMContentLoaded", () => {
  const db = window.RUTA360?.supabase;
  const content = document.getElementById("moduleContent");

  if (!db || !content) return;

  // Cargar vehículos
  async function loadVehicles() {
    content.innerHTML = `
      <div class="info-tile">
        <strong>MIS VEHÍCULOS</strong>
        <span>Cargando tus vehículos...</span>
      </div>`;

    const { data, error } = await db
      .from("vehicles")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      content.innerHTML =
        `<p class="module-note">Error al cargar: ${escapeHTML(error.message)}</p>`;
      return;
    }

    renderVehicles(data || []);
  }

  // Evitar insertar HTML peligroso
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  // Mostrar formulario y vehículos
  function renderVehicles(vehicles) {
    content.innerHTML = `
      <h3>MI GARAJE</h3>
      <p>Registra tus vehículos y mantén sus datos organizados.</p>

      <form id="vehicleForm" class="info-tile">
        <input type="hidden" id="vehicleId">

        <label>Tipo de vehículo</label>
        <select id="vehicleType" required>
          <option value="">Seleccionar tipo</option>
          <option value="Motocicleta">Motocicleta</option>
          <option value="Automóvil">Automóvil</option>
          <option value="Camioneta">Camioneta</option>
          <option value="Camión">Camión</option>
          <option value="Otro">Otro</option>
        </select>

        <label>Marca</label>
        <input id="vehicleBrand" required placeholder="Ej: BMW">

        <label>Modelo</label>
        <input id="vehicleModel" required placeholder="Ej: F 700 GS">

        <label>Año</label>
        <input id="vehicleYear" type="number"
          min="1900" max="2100" placeholder="Ej: 2014">

        <label>Patente</label>
        <input id="vehiclePlate" placeholder="Ej: ABCD12">

        <label>Kilometraje</label>
        <input id="vehicleMileage" type="number" min="0" value="0">

        <label>Combustible</label>
        <select id="vehicleFuel">
          <option value="">Seleccionar</option>
          <option value="Gasolina">Gasolina</option>
          <option value="Diésel">Diésel</option>
          <option value="Eléctrico">Eléctrico</option>
          <option value="Híbrido">Híbrido</option>
          <option value="Otro">Otro</option>
        </select>

        <label>Observaciones</label>
        <textarea id="vehicleNotes"
          placeholder="Detalles de tu vehículo"></textarea>

        <button class="primary-button" type="submit">
          GUARDAR VEHÍCULO
        </button>

        <button id="cancelVehicleEdit"
          class="secondary-button" type="button" hidden>
          CANCELAR EDICIÓN
        </button>

        <p id="vehicleMessage" class="feedback" role="status"></p>
      </form>

      <h3>VEHÍCULOS REGISTRADOS (${vehicles.length})</h3>
      <div id="vehicleList"></div>
    `;

    const list = document.getElementById("vehicleList");

    if (!vehicles.length) {
      list.innerHTML =
        `<p class="module-note">Todavía no tienes vehículos registrados.</p>`;
    } else {
      list.innerHTML = vehicles.map(v => `
        <article class="info-tile">
          <strong>${escapeHTML(v.brand)} ${escapeHTML(v.model)}</strong>
          <span>Tipo: ${escapeHTML(v.vehicle_type || "No indicado")}</span>
          <span>Año: ${v.vehicle_year || "No indicado"}</span>
          <span>Patente: ${escapeHTML(v.plate || "No indicada")}</span>
          <span>Kilometraje:
            ${Number(v.mileage || 0).toLocaleString("es-CL")} km
          </span>
          <span>Combustible:
            ${escapeHTML(v.fuel_type || "No indicado")}
          </span>
          <span>${escapeHTML(v.notes || "")}</span>

          <div class="vehicle-actions">
            <button type="button" class="secondary-button"
              data-edit="${escapeHTML(v.id)}">EDITAR</button>

            <button type="button" class="sos-button"
              data-delete="${escapeHTML(v.id)}">ELIMINAR</button>
          </div>
        </article>
      `).join("");
    }

    document.getElementById("vehicleForm")
      .addEventListener("submit", saveVehicle);

    document.getElementById("cancelVehicleEdit")
      .addEventListener("click", loadVehicles);

    // Editar vehículo
    list.querySelectorAll("[data-edit]").forEach(button => {
      button.addEventListener("click", () => {
        const v = vehicles.find(
          item => item.id === button.dataset.edit
        );

        if (!v) return;

        document.getElementById("vehicleId").value = v.id;
        document.getElementById("vehicleType").value = v.vehicle_type || "";
        document.getElementById("vehicleBrand").value = v.brand || "";
        document.getElementById("vehicleModel").value = v.model || "";
        document.getElementById("vehicleYear").value = v.vehicle_year || "";
        document.getElementById("vehiclePlate").value = v.plate || "";
        document.getElementById("vehicleMileage").value = v.mileage || 0;
        document.getElementById("vehicleFuel").value = v.fuel_type || "";
        document.getElementById("vehicleNotes").value = v.notes || "";

        document.getElementById("cancelVehicleEdit").hidden = false;

        document.getElementById("vehicleForm").scrollIntoView({
          behavior: "smooth"
        });
      });
    });

    // Eliminar vehículo
    list.querySelectorAll("[data-delete]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!confirm("¿Eliminar este vehículo?")) return;

        const { data: authData, error: authError } =
          await db.auth.getUser();

        if (authError || !authData.user) {
          alert("Debes iniciar sesión nuevamente.");
          return;
        }

        const { error } = await db
          .from("vehicles")
          .delete()
          .eq("id", button.dataset.delete)
          .eq("user_id", authData.user.id);

        if (error) {
          alert("No se pudo eliminar: " + error.message);
          return;
        }

        await loadVehicles();
      });
    });
  }

  // Guardar vehículo
  async function saveVehicle(event) {
    event.preventDefault();

    const message = document.getElementById("vehicleMessage");
    const id = document.getElementById("vehicleId").value;

    message.textContent = "Verificando usuario...";

    const { data: authData, error: authError } =
      await db.auth.getUser();

    if (authError || !authData.user) {
      message.textContent =
        "Error: debes iniciar sesión nuevamente.";
      return;
    }

    const user = authData.user;

    const vehicle = {
      user_id: user.id,
      vehicle_type: document.getElementById("vehicleType").value,
      brand: document.getElementById("vehicleBrand").value.trim(),
      model: document.getElementById("vehicleModel").value.trim(),
      vehicle_year:
        Number(document.getElementById("vehicleYear").value) || null,
      plate: document.getElementById("vehiclePlate")
        .value.trim().toUpperCase(),
      mileage:
        Number(document.getElementById("vehicleMileage").value) || 0,
      fuel_type: document.getElementById("vehicleFuel").value,
      notes: document.getElementById("vehicleNotes").value.trim(),
      updated_at: new Date().toISOString()
    };

    message.textContent = "Guardando en la nube...";

    let result;

    if (id) {
      result = await db
        .from("vehicles")
        .update(vehicle)
        .eq("id", id)
        .eq("user_id", user.id);
    } else {
      result = await db
        .from("vehicles")
        .insert(vehicle);
    }

    if (result.error) {
      message.textContent = "Error: " + result.error.message;
      return;
    }

    await loadVehicles();
  }

  // Abrir módulo de vehículos
  document.addEventListener("click", event => {
    const card = event.target.closest(
      ".menu-card[data-section='vehiculo']"
    );

    // El botón INICIAR VIAJE debe abrir Rutas y viajes.
    // Este módulo solo se carga al seleccionar explícitamente MI VEHÍCULO.
    if (card) {
      setTimeout(loadVehicles, 0);
    }
  });

});
