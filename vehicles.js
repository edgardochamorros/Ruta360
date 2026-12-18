/* RUTA 360 · Vehículos y mantenimiento preventivo */
document.addEventListener("DOMContentLoaded", () => {
  const db = window.RUTA360?.supabase;
  const content = document.getElementById("moduleContent");
  if (!db || !content) return;

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);

  const fmt = value => Number(value || 0).toLocaleString("es-CL");
  const serviceTypes = [
    "Cambio de aceite","Filtro de aceite","Filtro de aire","Bujías",
    "Cadena y lubricación","Kit de arrastre","Neumáticos","Pastillas de freno",
    "Líquido de frenos","Refrigerante","Batería","Revisión general","Otro"
  ];

  async function getUser() {
    const { data, error } = await db.auth.getUser();
    if (error || !data?.user) throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");
    return data.user;
  }

  async function loadVehicles() {
    content.innerHTML = '<div class="info-tile"><strong>MI GARAJE</strong><span>Cargando vehículos y mantenimientos...</span></div>';
    try {
      const user = await getUser();
      const { data, error } = await db.from("vehicles").select("*")
        .eq("user_id", user.id).order("created_at", { ascending:false });
      if (error) throw error;
      await renderVehicles(data || [], user);
    } catch (error) {
      content.innerHTML = '<p class="module-note">Error al cargar: '+esc(error.message)+'</p>';
    }
  }

  async function renderVehicles(vehicles, user) {
    content.innerHTML = `
      <h3>MI GARAJE</h3>
      <p>Registra tus vehículos y lleva el control de sus servicios y próximos mantenimientos.</p>
      <form id="vehicleForm" class="info-tile">
        <input type="hidden" id="vehicleId">
        <label>Tipo de vehículo</label>
        <select id="vehicleType" required>
          <option value="">Seleccionar tipo</option>
          <option>Motocicleta</option><option>Automóvil</option>
          <option>Camioneta</option><option>Camión</option><option>Otro</option>
        </select>
        <label>Marca</label><input id="vehicleBrand" required placeholder="Ej: BMW">
        <label>Modelo</label><input id="vehicleModel" required placeholder="Ej: F 700 GS">
        <label>Año</label><input id="vehicleYear" type="number" min="1900" max="2100" placeholder="Ej: 2014">
        <label>Patente</label><input id="vehiclePlate" placeholder="Ej: ABCD12">
        <label>Kilometraje actual</label><input id="vehicleMileage" type="number" min="0" value="0" required>
        <label>Combustible</label>
        <select id="vehicleFuel"><option value="">Seleccionar</option><option>Gasolina</option><option>Diésel</option><option>Eléctrico</option><option>Híbrido</option><option>Otro</option></select>
        <label>Observaciones</label><textarea id="vehicleNotes" placeholder="Detalles de tu vehículo"></textarea>
        <button class="primary-button" type="submit">GUARDAR VEHÍCULO</button>
        <button id="cancelVehicleEdit" class="secondary-button" type="button" hidden>CANCELAR EDICIÓN</button>
        <p id="vehicleMessage" class="feedback" role="status"></p>
      </form>
      <h3>VEHÍCULOS REGISTRADOS (${vehicles.length})</h3>
      <div id="vehicleList"></div>`;

    const list = document.getElementById("vehicleList");
    if (!vehicles.length) list.innerHTML = '<p class="module-note">Todavía no tienes vehículos registrados.</p>';
    for (const v of vehicles) {
      const { data: records, error } = await db.from("maintenance_records")
        .select("*").eq("vehicle_id", v.id).eq("user_id", user.id)
        .order("service_date", { ascending:false }).order("created_at", { ascending:false });
      if (error) {
        list.insertAdjacentHTML("beforeend", vehicleCard(v, [], error.message));
      } else {
        list.insertAdjacentHTML("beforeend", vehicleCard(v, records || []));
      }
    }

    document.getElementById("vehicleForm").addEventListener("submit", saveVehicle);
    document.getElementById("cancelVehicleEdit").addEventListener("click", loadVehicles);

    list.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => {
      const v = vehicles.find(item => item.id === button.dataset.edit);
      if (!v) return;
      $("vehicleId").value=v.id; $("vehicleType").value=v.vehicle_type||"";
      $("vehicleBrand").value=v.brand||""; $("vehicleModel").value=v.model||"";
      $("vehicleYear").value=v.vehicle_year||""; $("vehiclePlate").value=v.plate||"";
      $("vehicleMileage").value=v.mileage||0; $("vehicleFuel").value=v.fuel_type||"";
      $("vehicleNotes").value=v.notes||""; $("cancelVehicleEdit").hidden=false;
      $("vehicleForm").scrollIntoView({behavior:"smooth"});
    }));

    list.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", async () => {
      if (!confirm("¿Eliminar este vehículo y sus registros de mantenimiento?")) return;
      const { error } = await db.from("vehicles").delete()
        .eq("id",button.dataset.delete).eq("user_id",user.id);
      if (error) alert("No se pudo eliminar: "+error.message); else loadVehicles();
    }));

    list.querySelectorAll("[data-enable-maintenance-push]").forEach(button =>
      button.addEventListener("click", async () => {
        const status=button.parentElement.querySelector("[data-maintenance-push-status]");
        button.disabled=true; status.textContent="Activando notificaciones...";
        try {
          if(!window.RUTA360Push?.enable) throw new Error("No se pudo cargar el módulo de notificaciones. Recarga RUTA 360.");
          await window.RUTA360Push.enable();
          status.textContent="✅ Este teléfono quedó registrado para recibir alertas de mantenimiento.";
          button.textContent="NOTIFICACIONES ACTIVADAS";
        } catch(error) {
          status.textContent="No se pudo activar: "+error.message;
          button.disabled=false;
        }
      }));
    list.querySelectorAll("[data-maintenance-form]").forEach(form =>
      form.addEventListener("submit", saveMaintenance));
    list.querySelectorAll("[data-free-maintenance-form]").forEach(form =>
      form.addEventListener("submit", saveFreeMaintenance));
    list.querySelectorAll("[data-delete-service]").forEach(button =>
      button.addEventListener("click", deleteMaintenance));
  }

  function $(id) { return document.getElementById(id); }

  function vehicleCard(v, records, loadError) {
    const mileage = Number(v.mileage || 0);
    const latestByType = {};
    records.forEach(r => {
      if (!latestByType[r.service_type] ||
          Number(r.mileage) > Number(latestByType[r.service_type].mileage)) latestByType[r.service_type]=r;
    });
    const alerts = Object.values(latestByType).filter(r =>
      r.next_due_mileage !== null && r.next_due_mileage !== undefined &&
      Number(r.next_due_mileage)-mileage <= 500
    );
    return `
      <article class="info-tile vehicle-maintenance-card">
        <strong>${esc(v.brand)} ${esc(v.model)}</strong>
        <span>Tipo: ${esc(v.vehicle_type||"No indicado")} · Año: ${v.vehicle_year||"—"}</span>
        <span>Patente: ${esc(v.plate||"No indicada")}</span>
        <span>Kilometraje actual: <b>${fmt(mileage)} km</b></span>
        <span>Combustible: ${esc(v.fuel_type||"No indicado")}</span>
        <div class="vehicle-actions">
          <button type="button" class="secondary-button" data-edit="${esc(v.id)}">EDITAR</button>
          <button type="button" class="sos-button" data-delete="${esc(v.id)}">ELIMINAR</button>
        </div>
        <section class="maintenance-section">
          <h3>PLAN DE MANTENIMIENTO</h3>
          ${loadError ? '<p class="module-note">No se pudo cargar el historial: '+esc(loadError)+'. Revisa que hayas ejecutado la migración SQL de RUTA 360.</p>' : ''}
          ${alerts.map(r => {
            const left=Number(r.next_due_mileage)-mileage;
            return '<div class="maintenance-alert"><strong>'+(left<0?'MANTENIMIENTO VENCIDO':'MANTENIMIENTO PRÓXIMO')+'</strong><span>'+esc(r.service_type)+': '+(left<0?'atrasado '+fmt(Math.abs(left))+' km':'faltan '+fmt(left)+' km')+'</span></div>';
          }).join("")}
          <div class="maintenance-push-setup">
            <strong>🔔 ALERTAS DE MANTENIMIENTO</strong>
            <p>Activa las notificaciones en este teléfono para recibir el aviso del cambio de aceite.</p>
            <button type="button" class="secondary-button" data-enable-maintenance-push>ACTIVAR NOTIFICACIONES PUSH</button>
            <small data-maintenance-push-status role="status" aria-live="polite"></small>
          </div>
          <form class="data-form" data-maintenance-form data-vehicle-id="${esc(v.id)}">
            <h3>REGISTRAR SERVICIO</h3>
            <label>Tipo de mantenimiento</label>
            <select name="service_type" required>${serviceTypes.map(t=>'<option>'+esc(t)+'</option>').join("")}</select>
            <label>Fecha del servicio</label><input name="service_date" type="date" value="${new Date().toISOString().slice(0,10)}" required>
            <label>Kilometraje al realizarlo</label><input name="mileage" type="number" min="0" value="${mileage}" required>
            <label>Intervalo para el próximo servicio (km)</label><input name="interval_km" type="number" min="1" placeholder="Ej: 5000">
            <small>Configúralo según el manual del fabricante o las indicaciones de tu taller. No todos los vehículos usan el mismo intervalo.</small>
            <div class="oil-date-field">
              <label>Fecha límite del próximo cambio de aceite (solo para cambio de aceite)</label>
              <input name="next_due_date" type="date">
              <small>RUTA 360 enviará una notificación push 15 días antes, el día del límite y si queda atrasado. Debes activar las notificaciones en este teléfono.</small>
            </div>
            <label>Costo (CLP, opcional)</label><input name="cost" type="number" min="0" step="1" placeholder="Ej: 85000">
            <label>Detalle / repuestos / observaciones</label><textarea name="notes" maxlength="1500" placeholder="Marca del aceite, filtro utilizado, trabajo realizado..."></textarea>
            <button class="primary-button" type="submit">GUARDAR MANTENIMIENTO</button>
            <p class="module-note" data-maintenance-feedback role="status"></p>
          </form>
          <section class="free-maintenance-panel">
            <div class="free-maintenance-heading">
              <span class="free-maintenance-icon">🔧</span>
              <div><h3>MANTENIMIENTO LIBRE</h3><p>Registra cualquier trabajo o repuesto realizado, sin programar un próximo intervalo.</p></div>
            </div>
            <form class="data-form free-maintenance-form" data-free-maintenance-form data-vehicle-id="${esc(v.id)}">
              <label>Trabajo realizado</label>
              <select name="service_type" required>
                <option value="">Selecciona un trabajo</option>
                ${serviceTypes.map(t=>'<option>'+esc(t)+'</option>').join("")}
                <option>Reparación mecánica</option><option>Reparación eléctrica</option>
                <option>Accesorios / instalación</option><option>Lavado / detailing</option>
              </select>
              <label>O describe el trabajo</label><input name="custom_service" maxlength="100" placeholder="Ej: Cambio de rodamiento">
              <label>Fecha</label><input name="service_date" type="date" value="${new Date().toISOString().slice(0,10)}" required>
              <label>Kilometraje actual</label><input name="mileage" type="number" min="0" value="${mileage}" required>
              <label>Costo (CLP, opcional)</label><input name="cost" type="number" min="0" step="1" placeholder="Ej: 45000">
              <label>Observaciones / repuestos</label><textarea name="notes" maxlength="1500" placeholder="Marca, medidas, detalles del trabajo..."></textarea>
              <button class="primary-button" type="submit">GUARDAR TRABAJO REALIZADO</button>
              <p class="module-note" data-free-maintenance-feedback role="status"></p>
            </form>
          </section>
          <h3>HISTORIAL DE SERVICIOS (${records.length})</h3>
          ${records.length ? records.map(r => {
            const due=r.next_due_mileage==null ? "No definido" : fmt(r.next_due_mileage)+" km";
            const left=r.next_due_mileage==null ? null : Number(r.next_due_mileage)-mileage;
            return `<div class="maintenance-record">
              <strong>${esc(r.service_type)}</strong>
              <span>${esc(r.service_date)} · ${fmt(r.mileage)} km</span>
              <span>Próximo por kilometraje: ${due}${left===null?"":left<0?" · VENCIDO": " · Restan "+fmt(left)+" km"}</span>
              ${r.service_type==="Cambio de aceite" && r.next_due_date ? '<span>Fecha límite de aceite: '+esc(r.next_due_date)+' · '+(new Date(r.next_due_date+"T00:00:00")<new Date(new Date().toDateString())?"FECHA VENCIDA":"PROGRAMADA")+'</span>' : ""}
              <span>Costo: ${r.cost==null?"No indicado":"$"+fmt(r.cost)}</span>
              ${r.notes?'<small>'+esc(r.notes)+'</small>':""}
              <button type="button" class="sos-button" data-delete-service="${esc(r.id)}">ELIMINAR REGISTRO</button>
            </div>`;
          }).join("") : '<p class="module-note">Aún no hay mantenimientos registrados para este vehículo.</p>'}
        </section>
      </article>`;
  }

  async function saveVehicle(event) {
    event.preventDefault();
    const message=$("vehicleMessage"), id=$("vehicleId").value;
    try {
      const user=await getUser();
      const mileage=Number($("vehicleMileage").value);
      if (!Number.isFinite(mileage)||mileage<0) throw new Error("Ingresa un kilometraje válido.");
      const vehicle={
        user_id:user.id, vehicle_type:$("vehicleType").value,
        brand:$("vehicleBrand").value.trim(), model:$("vehicleModel").value.trim(),
        vehicle_year:Number($("vehicleYear").value)||null,
        plate:$("vehiclePlate").value.trim().toUpperCase(), mileage,
        fuel_type:$("vehicleFuel").value, notes:$("vehicleNotes").value.trim(),
        updated_at:new Date().toISOString()
      };
      message.textContent="Guardando en la nube...";
      let result=id ? await db.from("vehicles").update(vehicle).eq("id",id).eq("user_id",user.id)
        : await db.from("vehicles").insert(vehicle);
      if (result.error) throw result.error;
      await loadVehicles();
    } catch(error) { message.textContent="Error: "+error.message; }
  }

  async function saveMaintenance(event) {
    event.preventDefault();
    const form=event.currentTarget, feedback=form.querySelector("[data-maintenance-feedback]");
    const values=Object.fromEntries(new FormData(form).entries());
    try {
      feedback.textContent="Guardando servicio...";
      const user=await getUser();
      const serviceMileage=Number(values.mileage), interval=values.interval_km?Number(values.interval_km):null;
      const nextDueDate=values.service_type==="Cambio de aceite" && values.next_due_date ? values.next_due_date : null;
      if(values.service_type==="Cambio de aceite" && values.next_due_date && values.next_due_date<values.service_date)
        throw new Error("La fecha límite del próximo cambio no puede ser anterior al servicio.");
      if (!Number.isFinite(serviceMileage)||serviceMileage<0) throw new Error("Kilometraje inválido.");
      if (interval!==null&&(!Number.isFinite(interval)||interval<=0)) throw new Error("El intervalo debe ser mayor que cero.");
      const {data:vehicle,error:vehicleError}=await db.from("vehicles").select("mileage")
        .eq("id",form.dataset.vehicleId).eq("user_id",user.id).single();
      if(vehicleError) throw vehicleError;
      if(serviceMileage>Number(vehicle.mileage||0)) {
        const {error:updateError}=await db.from("vehicles").update({mileage:serviceMileage,updated_at:new Date().toISOString()})
          .eq("id",form.dataset.vehicleId).eq("user_id",user.id);
        if(updateError) throw updateError;
      }
      const {error}=await db.from("maintenance_records").insert({
        user_id:user.id,vehicle_id:form.dataset.vehicleId,service_type:values.service_type,
        service_date:values.service_date,mileage:serviceMileage,interval_km:interval,
        next_due_mileage:interval===null?null:serviceMileage+interval,
        next_due_date:nextDueDate,
        cost:values.cost===""?null:Number(values.cost),notes:values.notes.trim()
      });
      if(error) throw error;
      await loadVehicles();
    } catch(error) { feedback.textContent="No se pudo guardar: "+error.message; }
  }

  async function saveFreeMaintenance(event) {
    event.preventDefault();
    const form=event.currentTarget, feedback=form.querySelector("[data-free-maintenance-feedback]");
    const values=Object.fromEntries(new FormData(form).entries());
    try {
      feedback.textContent="Guardando trabajo realizado...";
      const user=await getUser();
      const serviceMileage=Number(values.mileage);
      const serviceType=(values.custom_service||"").trim() || values.service_type;
      if(!serviceType) throw new Error("Selecciona o escribe el trabajo realizado.");
      if(!Number.isFinite(serviceMileage)||serviceMileage<0) throw new Error("Kilometraje inválido.");
      const {data:vehicle,error:vehicleError}=await db.from("vehicles").select("mileage")
        .eq("id",form.dataset.vehicleId).eq("user_id",user.id).single();
      if(vehicleError) throw vehicleError;
      if(serviceMileage>Number(vehicle.mileage||0)) {
        const {error:updateError}=await db.from("vehicles").update({mileage:serviceMileage,updated_at:new Date().toISOString()})
          .eq("id",form.dataset.vehicleId).eq("user_id",user.id);
        if(updateError) throw updateError;
      }
      const {error}=await db.from("maintenance_records").insert({
        user_id:user.id,vehicle_id:form.dataset.vehicleId,service_type:serviceType,
        service_date:values.service_date,mileage:serviceMileage,interval_km:null,
        next_due_mileage:null,cost:values.cost===""?null:Number(values.cost),
        notes:values.notes.trim()
      });
      if(error) throw error;
      await loadVehicles();
    } catch(error) { feedback.textContent="No se pudo guardar: "+error.message; }
  }

  async function deleteMaintenance(event) {
    const id=event.currentTarget.dataset.deleteService;
    if(!confirm("¿Eliminar este registro del historial?")) return;
    try {
      const user=await getUser();
      const {error}=await db.from("maintenance_records").delete().eq("id",id).eq("user_id",user.id);
      if(error) throw error;
      await loadVehicles();
    } catch(error) { alert("No se pudo eliminar: "+error.message); }
  }

  document.addEventListener("click", event => {
    const card=event.target.closest(".menu-card[data-section='vehiculo']");
    if(card) setTimeout(loadVehicles,0);
  });
});
