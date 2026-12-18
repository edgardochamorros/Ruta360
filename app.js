
/* =====================================================
   RUTA 360 - MOTOR PRINCIPAL
   Version 1.0
   ===================================================== */

"use strict";

const RUTA360 = (() => {

  const VERSION = "1.0.0";
  const STORAGE_KEY = "ruta360_data_v1";

  const modulos = [
    { id: "inicio", nombre: "Inicio", icono: "🏠" },
    { id: "perfil", nombre: "Mi perfil", icono: "👤" },
    { id: "medico", nombre: "Ficha médica", icono: "🏥" },
    { id: "vehiculos", nombre: "Vehículos", icono: "🚘" },
    { id: "documentos", nombre: "Documentos", icono: "📄" },
    { id: "mantenimiento", nombre: "Mantenimiento", icono: "🔧" },
    { id: "viajes", nombre: "Viajes y rutas", icono: "🗺️" },
    { id: "alertas", nombre: "Alertas", icono: "🔔" },
    { id: "emergencias", nombre: "Emergencias", icono: "🆘" },
    { id: "historial", nombre: "Historial", icono: "📋" }
  ];

  let datos = cargarDatos();

  function cargarDatos() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
        perfil: {},
        fichaMedica: {},
        vehiculos: [],
        documentos: [],
        mantenimientos: [],
        viajes: [],
        alertas: [],
        historial: []
      };
    } catch {
      return {
        perfil: {},
        fichaMedica: {},
        vehiculos: [],
        documentos: [],
        mantenimientos: [],
        viajes: [],
        alertas: [],
        historial: []
      };
    }
  }

  function guardarDatos() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(datos));
      mostrarMensaje("Información guardada en este dispositivo.");
      return true;
    } catch (error) {
      console.error(error);
      mostrarMensaje("No se pudo guardar. Revisa el espacio disponible.");
      return false;
    }
  }

  function mostrarMensaje(mensaje) {
    let aviso = document.getElementById("ruta360-aviso");

    if (!aviso) {
      aviso = document.createElement("div");
      aviso.id = "ruta360-aviso";
      aviso.style.cssText = `
        position:fixed;
        top:15px;
        left:50%;
        transform:translateX(-50%);
        z-index:9999;
        background:#153b55;
        color:white;
        padding:14px 20px;
        border:1px solid #45d7ff;
        border-radius:12px;
        box-shadow:0 5px 20px #0008;
        max-width:90%;
        text-align:center;
      `;
      document.body.appendChild(aviso);
    }

    aviso.textContent = mensaje;
    aviso.style.display = "block";

    clearTimeout(aviso._timer);
    aviso._timer = setTimeout(() => {
      aviso.style.display = "none";
    }, 3000);
  }

  function crearId() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caracter => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[caracter]);
  }

  function obtenerElemento(id) {
    return document.getElementById(id);
  }

  function navegar(modulo) {
    const encontrado = modulos.find(m => m.id === modulo);

    if (!encontrado) return;

    const destino = obtenerElemento("inicio");

    if (modulo === "inicio") {
      destino.scrollIntoView({ behavior: "smooth" });
      return;
    }

    mostrarMensaje("Módulo " + encontrado.nombre + ": preparación de pantalla.");
  }

  function validarRUT(rut) {
    rut = String(rut || "")
      .replace(/\./g, "")
      .replace(/-/g, "")
      .toUpperCase();

    if (!/^\d{7,8}[0-9K]$/.test(rut)) return false;

    const cuerpo = rut.slice(0, -1);
    const dv = rut.slice(-1);

    let suma = 0;
    let multiplicador = 2;

    for (let i = cuerpo.length - 1; i >= 0; i--) {
      suma += Number(cuerpo[i]) * multiplicador;
      multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
    }

    const resto = 11 - (suma % 11);
    const esperado =
      resto === 11 ? "0" :
      resto === 10 ? "K" :
      String(resto);

    return dv === esperado;
  }

  function estadoLicencia(fecha) {
    if (!fecha) return {
      estado: "sin-fecha",
      mensaje: "Sin fecha registrada"
    };

    const vencimiento = new Date(fecha + "T23:59:59");
    if (Number.isNaN(vencimiento.getTime())) {
      return {
        estado: "sin-fecha",
        mensaje: "Fecha inválida"
      };
    }

    const hoy = new Date();
    const dias = Math.ceil(
      (vencimiento - hoy) / 86400000
    );

    if (dias < 0) return {
      estado: "rojo",
      dias,
      mensaje: "Licencia vencida hace " + Math.abs(dias) + " días"
    };

    if (dias <= 30) return {
      estado: "amarillo",
      dias,
      mensaje: "Licencia vence en " + dias + " días"
    };

    return {
      estado: "verde",
      dias,
      mensaje: "Licencia vigente. Restan " + dias + " días"
    };
  }

  function guardarPerfil(perfil) {
    if (perfil.rut && !validarRUT(perfil.rut)) {
      mostrarMensaje("El RUT ingresado no es válido.");
      return false;
    }

    datos.perfil = {
      ...datos.perfil,
      ...perfil,
      actualizado: new Date().toISOString()
    };

    guardarDatos();
    return true;
  }

  function obtenerPerfil() {
    return { ...datos.perfil };
  }

  function guardarFichaMedica(ficha) {
    datos.fichaMedica = {
      ...datos.fichaMedica,
      ...ficha,
      actualizado: new Date().toISOString()
    };

    guardarDatos();
  }

  function obtenerFichaMedica() {
    return { ...datos.fichaMedica };
  }

  function agregarVehiculo(vehiculo) {
    const nuevo = {
      id: crearId(),
      ...vehiculo,
      creado: new Date().toISOString()
    };

    datos.vehiculos.push(nuevo);
    guardarDatos();
    return nuevo;
  }

  function eliminarVehiculo(id) {
    datos.vehiculos = datos.vehiculos.filter(v => v.id !== id);
    guardarDatos();
  }

  function obtenerVehiculos() {
    return [...datos.vehiculos];
  }

  function agregarDocumento(documento) {
    const nuevo = {
      id: crearId(),
      ...documento,
      creado: new Date().toISOString()
    };

    datos.documentos.push(nuevo);
    guardarDatos();
    return nuevo;
  }

  function obtenerDocumentos() {
    return [...datos.documentos];
  }

  function agregarMantenimiento(mantenimiento) {
    const nuevo = {
      id: crearId(),
      ...mantenimiento,
      creado: new Date().toISOString()
    };

    datos.mantenimientos.push(nuevo);
    guardarDatos();
    return nuevo;
  }

  function agregarViaje(viaje) {
    const nuevo = {
      id: crearId(),
      ...viaje,
      creado: new Date().toISOString()
    };

    datos.viajes.push(nuevo);
    guardarDatos();
    return nuevo;
  }

  function agregarAlerta(alerta) {
    const nuevo = {
      id: crearId(),
      leida: false,
      fecha: new Date().toISOString(),
      ...alerta
    };

    datos.alertas.push(nuevo);
    guardarDatos();
    return nuevo;
  }

  function obtenerAlertas() {
    return [...datos.alertas];
  }

  function marcarAlertaLeida(id) {
    datos.alertas = datos.alertas.map(a =>
      a.id === id ? { ...a, leida: true } : a
    );
    guardarDatos();
  }

  function registrarHistorial(registro) {
    datos.historial.push({
      id: crearId(),
      fecha: new Date().toISOString(),
      ...registro
    });

    guardarDatos();
  }

  function obtenerResumen() {
    return {
      vehiculos: datos.vehiculos.length,
      documentos: datos.documentos.length,
      mantenimientos: datos.mantenimientos.length,
      viajes: datos.viajes.length,
      alertasPendientes: datos.alertas.filter(a => !a.leida).length,
      historial: datos.historial.length
    };
  }

  function iniciar() {
    console.info(
      "RUTA 360 iniciado. Versión " + VERSION
    );

    document.querySelectorAll("[data-modulo]").forEach(elemento => {
      elemento.addEventListener("click", () => {
        navegar(elemento.dataset.modulo);
      });
    });

    window.dispatchEvent(
      new CustomEvent("ruta360:iniciado")
    );
  }

  return {
    VERSION,
    iniciar,
    navegar,
    validarRUT,
    estadoLicencia,
    guardarPerfil,
    obtenerPerfil,
    guardarFichaMedica,
    obtenerFichaMedica,
    agregarVehiculo,
    eliminarVehiculo,
    obtenerVehiculos,
    agregarDocumento,
    obtenerDocumentos,
    agregarMantenimiento,
    agregarViaje,
    agregarAlerta,
    obtenerAlertas,
    marcarAlertaLeida,
    registrarHistorial,
    obtenerResumen,
    guardarDatos
  };

})();

document.addEventListener("DOMContentLoaded", () => {
  RUTA360.iniciar();
});

window.RUTA360 = RUTA360;
  
